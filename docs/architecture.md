# معماری فنی و مرجع API — هفت‌خان

این سند برای توسعه‌دهندگان است: ساختار کل سیستم، طرح پایگاه‌داده، تمام endpoint‌ها، جریان‌های احراز هویت و پرداخت، اقدامات امنیتی، راه‌اندازی و آزمون.

## ۱. نمای کلی

```
┌──────────────────────────┐        HTTPS        ┌───────────────────────────────┐
│  بازی (three.js + Vite)  │ ──────────────────▶ │  بک‌اند Node.js / Fastify 5     │
│  - وب: تک‌فایل HTML       │   /v1/auth/*        │  - احراز هویت OTP (Kavenegar)   │
│  - اندروید: Capacitor 9  │   /v1/me/save       │  - JWT + refresh چرخشی          │
│  - پل AdBridge (Java)    │   /v1/scores        │  - ضدتقلب (اعتبارسنجی سفر)      │
└───────────┬──────────────┘   /v1/shop/*        │  - فروشگاه و پرداخت            │
            │                  /v1/telemetry     │    ├ زرین‌پال REST v4 (تومان)   │
            │ rewarded / IAP                     │    └ اعتبارسنجی خرید کافه‌بازار │
            ▼                                     └───────────────┬───────────────┘
   Tapsell (ویدیوی جایزه‌دار)                                   PostgreSQL 16 (یا PGlite در توسعه)
   Poolakee / BazaarPay (خرید درون‌برنامه‌ای)
```

اصول طراحی:
- **Offline-first**: بازی بدون سرور کامل قابل بازی است؛ کلاینت هر تغییر را در `localStorage` نگه می‌دارد و در صورت آنلاین بودن با ابر هم‌گام می‌شود.
- **کلاینت غیرقابل اعتماد**: امتیاز، خرید و ارز ممتاز فقط با تأیید سرور معتبرند.
- **یک مدل حرکتی** برای همهٔ سطوح (جاده، حاشیه‌ها، زمین) — رفع باگ «حرکت معکوس زمین» و پیش‌شرط راحتی کاربر.

## ۲. ساختار پوشه‌ها

| مسیر | توضیح |
|---|---|
| `game/src/core` | ابزارها، ذخیرهٔ محلی نسخه‌دار (`storage.js`)، موتور صدا |
| `game/src/gfx` | بافت‌های رویه‌ای (`textures.js`)، متریال‌های toon و خطوط دور (`materials.js`)، آسمان (`sky.js`) |
| `game/src/world` | دادهٔ هفت خان (`zones.js`)، محیط و اسکرول یکپارچه (`world.js`)، تزیینات و دروازه‌ها (`deco.js`) |
| `game/src/entities` | رستم و رخش (`hero.js`)، سپید دیو و سیمرغ (`actors.js`)، موانع و نیروها (`obstacles.js`)، باس‌ها (`bosses.js`) |
| `game/src/game` | حلقهٔ اصلی (`game.js`)، تولید الگو با تضمین انصاف و پیش‌بینی ارتفاع سکه (`spawner.js`)، پیشرفت/مأموریت/دستاورد (`progression.js`) |
| `game/src/ui` | HUD و صفحه‌ها (`ui.js`)، محتوای شاهنامه‌نامه (`content.js`)، پوسته (`style.css`) |
| `game/src/platform` | پل Capacitor (`platform.js`) و کلاینت API آفلاین-اول (`api.js`) |
| `game/android` | پروژهٔ Capacitor (Java)، پل `AdBridgePlugin` |
| `backend/src` | `config.ts`، `db.ts`، `http/app.ts`، `services/{auth,sms,payments,anticheat}.ts` |
| `backend/migrations` | اسکریپت‌های SQL (یک‌بار اجرا می‌شوند) |
| `backend/test` | آزمون‌های یکپارچه با PGlite و `app.inject` |
| `scripts/` | ابزارهای QA: اسکرین‌شات، تأیید جهت اسکرول، soak test، آزمون یکپارچه، ساخت APK |

## ۳. طرح پایگاه‌داده (PostgreSQL)

| جدول | کاربرد | نکته |
|---|---|---|
| `users` | حساب‌ها؛ `phone` یکتا و nullable (مهمان) | `banned_until`، `strikes` برای ضدتقلب؛ `deleted_at` برای حذف نرم |
| `devices` | دستگاه‌های هر کاربر (`device_id` از کلاینت) | یکتا روی (user, device) |
| `otp_codes` | کدهای OTP به‌صورت **هش** (`HMAC-SHA256(phone:code)`) | `attempts`، `expires_at`، `consumed_at` |
| `refresh_tokens` | توکن‌های تازه‌سازی (هش‌شده) | چرخش؛ استفادهٔ مجدد → ابطال کل زنجیره |
| `saves` | ذخیرهٔ ابری (`data jsonb`) | `revision` برای حل تعارض (409 در نسخهٔ کهنه‌تر) |
| `scores` | هر سفر ارسالی | `validated`، `reject_reason`، `week` برای جدول هفتگی |
| `products` | کاتالوگ فروشگاه (SKU، نوع، مقدار، قیمت تومان) | با `npm run seed:products` |
| `orders` | سفارش‌های پرداخت وب | `authority` یکتا (زرین‌پال)، `status` |
| `purchases` | خرید تأییدشده (زرین‌پال/بازار) | `token` یکتا → **idempotent** |
| `wallet_ledger` | دفتر ارز ممتاز (gems/coins) | فقط با خرید/پاداش سرور؛ مجموع = موجودی |
| `telemetry` | رویدادهای تحلیلی | بدون دادهٔ شخصی |
| `anti_cheat_events` | سفرهای ردشده | سه تخلف → تعلیق ۲۴ ساعته |

## ۴. احراز هویت

1. **مهمان**: `POST /v1/auth/guest {deviceId}` → توکن‌ها. کلاینت در نخستین اجرا (آنلاین) خودکار انجام می‌دهد تا ذخیرهٔ ابری و جدول امتیاز از همان ابتدا کار کند.
2. **OTP**: `POST /v1/auth/otp/request {phone}` → کد ۶ رقمی، هش‌شده، اعتبار ۲ دقیقه، حداکثر ۱ درخواست در دقیقه و ۵ در روز برای هر شماره، ۵ تلاش برای ورود. شماره‌ها به E.164 (`+989…`) نرمال می‌شوند (ارقام فارسی هم پذیرفته است).
3. **ارتقای مهمان به حساب موبایلی**: اگر توکن مهمان همراه باشد، دستگاه‌ها، ذخیره، امتیازها و دفتر ارز به حساب موبایلی منتقل و حساب مهمان حذف می‌شود.
4. **توکن‌ها**: access (HS256، ۱۵ دقیقه) و refresh (۳۰ روز، هش‌شده، چرخشی). سرقت توکن با کشف استفادهٔ مجدد ابطال می‌شود.
5. **حذف حساب**: `DELETE /v1/me` → شماره، دستگاه‌ها، ذخیره و کدها پاک؛ سوابق مالی برای حسابرش می‌مانند (بدون دادهٔ شخصی).

## ۵. مرجع API

همهٔ پاسخ‌ها JSON هستند. خطاها: `{ error, message? }` با کد ۴۰۰ (اعتبارسنجی)، ۴۰۱، ۴۰۳، ۴۰۹، ۴۱۳، ۴۲۲، ۴۲۹، ۵۰۰.

| متد و مسیر | احراز | بدنه / پارامتر | پاسخ |
|---|---|---|---|
| `GET /health` | — | — | `{ ok, ts }` |
| `GET /ready` | — | — | `{ ok, db }` |
| `POST /v1/auth/guest` | — | `{ deviceId? }` | `{ accessToken, refreshToken, expiresIn, user }` |
| `POST /v1/auth/otp/request` | — | `{ phone }` | `{ ok }` (در dev: `{ devCode }`) یا `{ ok:false, error: too_fast, retryAfterSec }` |
| `POST /v1/auth/otp/verify` | اختیاری (مهمان) | `{ phone, code, deviceId?, name? }` | توکن‌ها + `user`؛ خطا: `bad_code`, `expired`, `too_many_attempts` |
| `POST /v1/auth/refresh` | — | `{ refreshToken }` | توکن‌های تازه یا ۴۰۱ |
| `POST /v1/auth/logout` | Bearer | — | ابطال همهٔ refreshها |
| `GET /v1/me` | Bearer | — | `{ id, name, phone, guest, wallet:{gems,coins} }` |
| `DELETE /v1/me` | Bearer | — | حذف دادهٔ شخصی |
| `PUT /v1/me/save` | Bearer | `{ revision, save }` (≤ ۲۰۰KB) | `{ ok, revision }` یا ۴۰۹ `{ serverRevision }` |
| `GET /v1/me/save` | Bearer | — | `{ save, revision, updatedAt }` |
| `POST /v1/scores` | Bearer | `{ score, dist, khan, coins, duration_s, won, lap, inputs:{jumps,ducks,powerups,smashed} }` | `{ ok }` یا ۴۲۲ `{ error:'run_rejected', reason }` یا ۴۰۳ (تعلیق) |
| `GET /v1/leaderboard?scope=weekly\|all&limit=25` | اختیاری | — | `{ rows:[{rank,score,user_id,name}], me }` |
| `GET /v1/shop/products` | — | — | `{ currency:'IRT', products:[{sku,kind,title,amount,currency,price_toman}] }` |
| `POST /v1/shop/order` | Bearer | `{ sku, provider:'zarinpal', idempotencyKey? }` | `{ ok, orderId, url }` (صفحهٔ پرداخت زرین‌پال) |
| `GET /v1/payments/zarinpal/callback` | — | `?Authority=&Status=OK` | verify → ثبت خرید → redirect به `PAYMENT_RESULT_URL` |
| `GET /v1/shop/orders/:id` | Bearer | — | وضعیت سفارش |
| `POST /v1/shop/verify-bazaar` | Bearer | `{ sku, token }` | تأیید با API بازار → `{ ok }` (idempotent) |
| `POST /v1/telemetry` | Bearer | `{ events:[{name,data?,t?}] }` (≤۵۰) | `{ ok, accepted }` |

## ۶. جریان پرداخت

**زرین‌پال (وب)**: `order` → `request.json` (amount به تومان با `currency:"IRT"`) → کاربر به `/pg/StartPay/{authority}` → بازگشت با `Status=OK` → سرور `verify.json` می‌زند (کد ۱۰۰ یا ۱۰۱) → در یک تراکنش: درج `purchases` (یکتا) + `wallet_ledger` + `orders.paid`. callback تکراری پاداش تکراری نمی‌دهد.

**کافه‌بازار (اندروید)**: خرید با Poolakee در برنامه → `token` → `POST /v1/shop/verify-bazaar` → سرور `GET {BAZAAR_VALIDATE_URL}/{pkg}/inapp/{sku}/purchases/{token}/` با هدر `CAFEBAZAAR-PISHKHAN-API-SECRET` → درج یکتا → `consume`. قانون بازار: کالای دیجیتال فقط از کانال بازار.

**Sandbox**: `ZARINPAL_SANDBOX=true` و هر UUID به‌عنوان merchant؛ پیش از انتشار روی `false` و merchant واقعی.

## ۷. ضدتقلب (اعتبارسنجی سفر)

سرور با قواعد بازی هر سفر را می‌سنجد (`services/anticheat.ts`): سقف مسافت `34 × duration + 60`، رسیدن به خان نیازمند مسافت (`320 × (khan−1) × 0.8`)، سکه حداکثر `dist/4`، امتیاز حداکثر `dist + coins×5×1.3 + پاداش‌ها`، پیروزی نیازمند ۷ خان، ورودی‌ها معقول. رد شدن → ثبت در `anti_cheat_events`، `strikes+1`؛ سه تخلف → ۲۴ ساعت تعلیق از جدول.

## ۸. امنیت

- ورودی‌ها با `zod`؛ SQL فقط پارامتری؛ `helmet`؛ محدودیت نرخ سراسری و per-route؛ `bodyLimit` ۲۵۶KB؛ CORS صریح در production (`*` رد می‌شود).
- رازها فقط از محیط (`JWT_SECRET`, `OTP_SECRET`, کلید کاوه‌نگار، merchant زرین‌پال، `BAZAAR_API_SECRET`)؛ `config.ts` در production مقادیر ناامن را رد می‌کند.
- لاگ‌ها `authorization` را redact می‌کنند؛ URL کاوه‌نگار (که کلید در مسیر آن است) هرگز لاگ نمی‌شود.
- `trustProxy` پشت Nginx/Caddy؛ TLS روی پروکسی؛ `usesCleartextTraffic=false` در اندروید.

## ۹. راه‌اندازی

```bash
# توسعهٔ محلی (بدون نصب PostgreSQL؛ PGlite)
cd backend && npm install
cp .env.example .env            # JWT_SECRET و OTP_SECRET را عوض کنید
npm run build && npm run seed:products
npm start                       # http://localhost:8787  (PGlite در ./.data/pglite)

# یا با Docker + PostgreSQL
docker compose up -d --build    # نیاز به JWT_SECRET، OTP_SECRET، CORS_ORIGINS، POSTGRES_PASSWORD

# بازی
cd game && npm install && npm run dev      # http://localhost:5173
# اتصال بازی به بک‌اند توسعه: localStorage.setItem('hk_api_base','http://localhost:8787')
# در production: API_BASE در game/src/config.js را به دامنهٔ API تنظیم کنید (یا بک‌اند را پشت همان origin قرار دهید).
```

## ۱۰. آزمون

| آزمون | فرمان | چه چیزی را می‌سنجد |
|---|---|---|
| بک‌اند (۱۴ آزمون) | `cd backend && npm test` | OTP، چرخش توکن، ذخیرهٔ ابری، ضدتقلب، جدول، پرداخت (با gateway شبیه‌سازی‌شده)، CORS، حذف حساب |
| جهت اسکرول زمین | `python3 scripts/verify_scroll.py` | جریان نوری همهٔ سطوح به سمت دوربین |
| Soak بازی | `python3 scripts/soak_test.py --minutes 4` | ۴ دقیقه بازی خودکار در همهٔ خان‌ها بدون استثنا |
| یکپارچه | `python3 scripts/integration_test.py` | بازی↔سرور: نشست مهمان، انتشار امتیاز، ذخیرهٔ ابری |
| اسکرین‌شات‌ها | `python3 scripts/shots.py --out work/shots` | بازبینی بصری همهٔ حالت‌ها |

## ۱۱. عملیات

- پشتیبان‌گیری روزانه از PostgreSQL (`pg_dump`) و نگهداری ۳۰ روز؛ `saves` و `wallet_ledger` حیاتی‌اند.
- `/health` و `/ready` برای پروب؛ لاگ JSON با pino → جمع‌آوری مرکزی.
- مهاجرت‌ها فقط append می‌شوند (`migrations/00X_*.sql`)؛ در startup خودکار اعمال می‌شوند.
- مقیاس: نمونهٔ تک‌نود تا ~۵۰ هزار کاربر فعال روزانه کافی است؛ پس از آن پشت load balancer با `pg` مشترک.
