 HEAD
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

## چه چیزی در ۲٫۳ جدید است

- **سیستم طراحی و UI**: ریشه‌یابی و بازطراحی نوار پایین صفحهٔ اصلی (دوبار حساب‌شدن ناحیهٔ امن)، توکن‌های تایپ/فاصله/سطح،
  خانوادهٔ آیکون یکدست با هویت ایرانی، حذف متن‌های ریز، ممیزی خودکار چیدمان ۳۰ صفحه، صفحهٔ پایان سفر با نمایش پلکانی،
  خط تولید لوگو (`scripts/build_logo.py`) و چهار لغزندهٔ صدا. سند: `docs/design/DESIGN_SYSTEM_2.3.fa.md`.
- **شاهنامه‌نامهٔ مستقل**: دانشنامهٔ ۹ بخش (هفت‌خان، پهلوانان، موجودات، داستان‌ها، نمادها، ارزش‌ها، سرزمین‌ها، دانستنی‌ها،
  گنجینه) با «معنی و توضیح» جدا از ابیات و منبع گنجور برای هر مدخل (۱۱۶ بیت تأییدشده حرف‌به‌حرف)؛ دشمن‌نامه فقط فرهنگی؛
  گنجینه به‌صورت قفسهٔ هفت‌سکویی با داستان هر یادگار. سند: `docs/design/CODEX_2.3.fa.md`.
- **گیم‌پلی**: زنجیرهٔ کامل بازخورد ضربه (حرکت رستم، پرتابه، برخورد، شمارهٔ آسیب، نوار سلامت باس، توقف لحظه‌ای) برای هر
  تعامل آزمون‌ها، سه فاز برای هر باس با پایان‌بندی نمایشی، مأموریت فرعی و رویداد محیطی و معما و جمع‌کردنی در هر خان،
  مدت کمپین +۵۷٪، برکت‌ها و توانایی‌ها و مزیت یادگارهای تازه. سند: `docs/design/GAMEPLAY_2.3.md`.
- **صدا**: میکسر چهارباسی (موسیقی/جلوه/محیط/منو)، صدای سکهٔ نرم و محدود‌شده، رنگ اختصاصی هر باس، stingerها، صداهای محیطی،
  توقف/ادامهٔ بدون بریدگی. سند: `docs/design/AUDIO_2.3.md`.
- تصاویر قبل و بعد: `docs/design/CHANGES-2.3.0.fa.md`. جزئیات و محدودیت‌های صادقانه: `CHANGELOG-2.3.0.fa.md`.

## چه چیزی در ۲٫۲ جدید است

- **UI/UX بازطراحی‌شده**: سیستم طراحی + ۵ فونت فارسی (لاله‌زار، استعداد، وزیرمتن، مرکزی، نستعلیق)، آیکون‌های SVG، همهٔ صفحه‌ها (خانه، نقشهٔ خان‌ها، برکت، توقف، نتایج، رستم‌نامه، فروشگاه، تنظیمات، …) و چیدمان landscape/تبلت. `src/ui/`
- **HUD آرام و صف پیام**: در هر لحظه یک متن، نشانه‌های لاین روی جاده، کارت‌های آموزش با تندِ حرکت، بازشدن‌ها در فید نتایج. `src/ui/notify-queue.js`, `src/ui/hud.js`, `src/ui/notify.js`
- **سه‌بعدی با Blender**: رستم و رخش و ۹ کاراکتر rigged (`assets/models/characters/`, `blender/characters/`)، ۶۷ مدل محیط و مانع، رگِ نور هر خان، آسمان، سنگ‌فرش (`assets/models/props/`, `blender/world/`).
- **صدا**: موتور موسیقی مولّد روی مقام‌های ایرانی با سوئیت هر خان و سبک تصادفی/حماسی/آرام (`src/core/audio/`).
- جزئیات و محدودیت‌ها: `CHANGELOG-2.2.0.fa.md` و سند طراحی `docs/design/ART_UX_BIBLE_2.2.md` و `docs/design/AUDIO_2.2.md`.

## چه چیزی در ۲٫۱ جدید است

- **کمپین و بی‌پایان**: هفت خان به‌ترتیب با ایست بازرسی، نقشهٔ خان‌ها، و حالت بی‌پایان با چرخه.
- **هفت آزمون واقعی**: هر خان مکانیک، فازها، پنجرهٔ زمانی و حد زمانی خود را دارد (`src/game/boss-rules.js`, `src/game/encounters.js`)؛ برد خودکار وجود ندارد.
- **روگلایت**: ۱۲ برکت، پیشنهاد میانهٔ سفر، پیوند رخش ۰–۵ با ۶ مهارت (`src/game/run-systems.js`).
- **نتیجهٔ سفر** با علت مرگ/نکته/کمبو/شمارش دقیق کنش‌ها، دشمن‌نامه، گنجینه، تنظیمات دسترسی.
- جزئیات: `CHANGELOG-2.1.0.fa.md` و `docs/implementation/PRD-2.1-implementation-report.fa.md`.

## آزمون

```bash
cd game && node --test test/*.test.js             # ۵۲ تست واحد (منطق خالص + صف پیام + موتور صدا)
# سناریوهای مرورگر بدون‌سر (نیاز به بیلد وب سرو‌شده؛ اینجا http://127.0.0.1:8765 — یک بیلد بگیرید و با scripts/qa/serve.py سرو کنید):
python3 scripts/qa/hk_harness.py --url http://127.0.0.1:8765/index.html --js-file scripts/qa/t_e2e.js            # ۵۸ بررسی سرتاسری
python3 scripts/qa/hk_harness.py --url http://127.0.0.1:8765/index.html --js-file scripts/qa/t_hud.js            # ۲۶ بررسی HUD و پیام‌رسانی
python3 scripts/qa/hk_harness.py --url http://127.0.0.1:8765/index.html --js-file scripts/qa/t_audio_smoke.js   # ۲۲ بررسی سیم‌کشی صدا
python3 scripts/qa/hk_harness.py --url http://127.0.0.1:8765/index.html --js-file scripts/qa/t_traffic4.js      # انصاف ترافیک، هر خان ۶۰ ثانیه
python3 scripts/qa/hk_harness.py --url http://127.0.0.1:8765/index.html --js-file scripts/qa/t_soak.js --init "window.__soakMinutes=4"
python3 scripts/qa/hk_harness.py --url http://127.0.0.1:8765/index.html --js-file scripts/qa/t_budget.js          # فراخوانی‌های رسم و مثلث‌ها
python3 scripts/qa/hk_harness.py --url http://127.0.0.1:8765/index.html --js-file scripts/qa/t_shots_screens.js --shots-dir /tmp/shots   # اسکرین‌شات صفحه‌ها
python3 scripts/qa/hk_harness.py --url http://127.0.0.1:8765/index.html --js-file scripts/qa/t_shots_run.js --shots-dir /tmp/shots      # اسکرین‌شات HUD
# مدل‌های Blender: python3 blender/characters/build_all.py [hero lion …] · python3 blender/world/build_all.py
# پیش‌نمایش GLB درون‌موتور: python3 scripts/preview_glb.py --glb game/src/assets/models/characters/hero.glb --port 5199 --out /tmp/prev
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

## مخزن و CI

- سورس کامل (۲٫۲٫۰) در شاخهٔ `main` است؛ تاریخچهٔ ساخت در شاخه‌های `ui-screens`, `characters-3d`, `world-3d`, `audio` هم پوشش داده شده است.
- خط لولهٔ `.github/workflows/ci-android.yml`: build وب، آزمون بک‌اند، و APK دیباگ (artifact هفتخان-android-debug). اجرا با push روی `main` یا دستی (workflow_dispatch).
- نسخهٔ فعلی: `2.3.0` (versionCode 4). جزئیات: `CHANGELOG-2.3.0.fa.md`؛ نسخهٔ پیشین: `CHANGELOG-2.2.0.fa.md`.
- امنیت: هرگز `.env`، کلیدهای API، رمز پایگاه داده یا کلید امضای Android را commit نکنید (نمونه‌ها فقط `.env.example`).
