# هفت‌خان — رستم و رخش در راه مازندران

بازی موبایلی دوندهٔ بی‌پایان سه‌بعدی بر پایهٔ هفت‌خان رستم در شاهنامهٔ فردوسی؛ ساخته‌شده با three.js، بسته‌بندی‌شده با Capacitor برای اندروید، با بک‌اند Fastify/PostgreSQL برای حساب کاربری، ذخیرهٔ ابری، جدول امتیاز و پرداخت به تومان.

## ساختار

| پوشه | توضیح |
|---|---|
| `game/` | بازی (Vite + three.js r170). `npm run dev`، `npm run build` → تک‌فایل `dist/index.html` |
| `game/android/` | پروژهٔ Capacitor 9 (appId `ir.haftkhan.app`) + پل `AdBridgePlugin` |
| `backend/` | API (TypeScript/Fastify 5) + migrations + ۱۴ آزمون + Dockerfile/docker-compose |
| `docs/` | سند محصول (docx)، معماری و مرجع API، راهنمای انتشار اندروید، پژوهش‌ها |
| `scripts/` | ساخت APK، ساخت سند و QA؛ `scripts/qa/` هارنس مرورگر بدون‌سرور و سناریوهای ۲٫۱ |

## شروع سریع

```bash
# بازی (وب)
cd game && npm install && npm run dev          # http://localhost:5173

# بک‌اند (بدون نصب PostgreSQL؛ PGlite)
cd backend && npm install && cp .env.example .env   # JWT_SECRET/OTP_SECRET را عوض کنید
npm run build && npm run seed:products && npm start  # http://localhost:8787

# اتصال بازی به بک‌اند توسعه (در کنسول مرورگر):
localStorage.setItem('hk_api_base', 'http://localhost:8787')
```

## چه چیزی در ۲٫۱ جدید است

- **کمپین و بی‌پایان**: هفت خان به‌ترتیب با ایست بازرسی، نقشهٔ خان‌ها، و حالت بی‌پایان با چرخه.
- **هفت آزمون واقعی**: هر خان مکانیک، فازها، پنجرهٔ زمانی و حد زمانی خود را دارد (`src/game/boss-rules.js`, `src/game/encounters.js`)؛ برد خودکار وجود ندارد.
- **روگلایت**: ۱۲ برکت، پیشنهاد میانهٔ سفر، پیوند رخش ۰–۵ با ۶ مهارت (`src/game/run-systems.js`).
- **نتیجهٔ سفر** با علت مرگ/نکته/کمبو/شمارش دقیق کنش‌ها، دشمن‌نامه، گنجینه، تنظیمات دسترسی.
- جزئیات: `CHANGELOG-2.1.0.fa.md` و `docs/implementation/PRD-2.1-implementation-report.fa.md`.

## آزمون

```bash
cd game && node --test test/*.test.js             # ۳۴ تست واحد منطق خالص
# سناریوهای سرتاسری مرورگر بدون‌سرور (نیاز به بیلد وب سرو‌شده روی http://127.0.0.1:8765):
python3 scripts/qa/hk_harness.py --url http://127.0.0.1:8765/index.html --js-file scripts/qa/t_e2e.js          # ۶۴ بررسی
python3 scripts/qa/hk_harness.py --url http://127.0.0.1:8765/index.html --js-file scripts/qa/t_traffic4.js     # انصاف ترافیک، هر خان ۶۰ ثانیه
python3 scripts/qa/hk_harness.py --url http://127.0.0.1:8765/index.html --js-file scripts/qa/t_soak.js --init "window.__soakMinutes=4"
python3 scripts/qa/hk_harness.py --url http://127.0.0.1:8765/index.html --js-file scripts/qa/t_shots.js --shots-dir /tmp/shots
```

```bash
cd backend && npm test                                   # ۱۴ آزمون API
python3 scripts/verify_scroll.py                         # همهٔ سطوح به سمت دوربین اسکرول می‌کنند
python3 scripts/soak_test.py --minutes 4                 # بازی خودکار بدون استثنا
python3 scripts/integration_test.py                      # بازی ↔ سرور (نیاز به هر دو سرور)
python3 scripts/shots.py --out work/shots                # اسکرین‌شات همهٔ حالت‌ها
```

## اندروید

```bash
bash scripts/build-android.sh        # APK دیباگ (نیاز به JDK 17+؛ SDK را خودکار دانلود می‌کند)
# انتشار: docs/android-publishing.md
```

## اصلاحات کلیدی نسخهٔ ۲٫۰ نسبت به نمونهٔ اول

- **حرکت معکوس زمین** (خطای دید/سرگیجه): همهٔ سطوح با یک مدل حرکتی واحد؛ تأیید با تحلیل جریان نوری.
- **سکه‌های آسمانی پس از فرود**: ارتفاع سکه‌ها از پیش‌بینی ارتفاع رستم در لحظهٔ رسیدن سکه؛ حلقه‌های سکه در طول پرواز.
- **خم شدن**: رخش به حالت نشسته می‌رود و رستم بر گردن او؛ بدون فرو رفتن سر در اسب.
- **ظاهر**: مدل‌های بازسازی‌شدهٔ رستم/رخش با خط دور، هفت ناحیهٔ بافت/پالت اختصاصی، آسمان نقاشی‌شده، دروازه‌های ایرانی، دوربین سه‌ربع.
- **محتوا**: هفت نبرد پایانی، مأموریت‌های روزانه و سفرنامه، ۱۶ دستاورد، ۶ نیروی ارتقا، شاهنامه‌نامه با ابیات تأییدشده، جایزهٔ روزانه، جامه‌ها، تنظیمات کاهش حرکت.
- **زیرساخت**: بک‌اند کامل با OTP، ذخیرهٔ ابری، ضدتقلب، زرین‌پال و تأیید خرید بازار.

## مجوز و محتوا

متن‌های شاهنامه از گنجور (ganjoor.net) و تأییدشده در `docs/research/haft-khan-shahnameh.md`؛ سه‌بعدی‌ها و بافت‌ها کاملاً رویه‌ای و بدون فایل تصویری بیرونی‌اند؛ فونت وزیرمتن (OFL).
