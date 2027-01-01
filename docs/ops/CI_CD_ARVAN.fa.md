# CI/CD و ریلز تولیدی — با سرور آروان

## تصویر کلی

```
push/PR ──► CI (GitHub Actions، رانر ابری)          ← تست، build، APK دیباگ (artifact)
   │
tag v* ──► Release pipeline:
            1) build وب + بک‌اند تست
            2) job «apk-release»  → environment: production (تأیید انسانی) → APK امضاشده
            3) GitHub Release (APK + باندل وب) با خودکارِ چنج‌لاگ
            4) job «deploy-backend» → environment: production → SSH به سرور آروان
```

اصل طلایی: **بیلد یک‌بار، انتشار همان آرتیفکت**؛ تگ `vX.Y.Z` = نسخهٔ دقیق بازی + بک‌اند + APK.

## نقش سرور آروان (پیشنهاد معماری)

| سرویس آروان | کاربرد |
|---|---|
| سرور ابری (Ubuntu 24.04، ۲–۴ گیگ RAM برای شروع) | اجرای `docker compose`: backend (Fastify) + Caddy/nginx برای TLS |
| دیتابیس ابری (DBaaS) آروان | PostgreSQL مدیریت‌شده + بکاپ خودکار (یا فعلاً Postgres داخل compose با بکاپ دستی شبانه) |
| مخزن ایمیج داکر آروان | نگهداری ایمیج بک‌اند هر تگ برای rollback سریع |
| Object storage آروان | بکاپ‌های dump دیتابیس و آرشیو APKها |
| CDN آروان | اگر بعداً نسخهٔ وب بازی را عمومی کردید (خود بازی به‌صورت تک‌فایل است؛ CDN کش میدهد) |

## دو راه اتصال CI به سرور (روی هر دو حساب کنید)

رانرهای GitHub در خارج از ایران‌اند و خروجی SSH به IP ایران از برخی شبکه‌ها مسدود می‌شود:

1. **SSH از Actions** (ساده‌تر): `appleboy/ssh-action` با `ARVAN_SSH_KEY/ARVAN_HOST`. اول تستش کنید؛ کار نکرد = راه ۲.
2. **Self-hosted runner روی خود سرور آروان** (مطمئن‌ترین): روی VM یک runner ثبت کنید (`Settings → Actions → Runners → New self-hosted runner`؛ خروجی HTTPS از ایران به GitHub کار می‌کند) و در `release.yml` به job استقرار برچسب `[self-hosted, production]` بدهید. job با «گرفتن» از صف گیت‌هاب، خودش deploy را از داخل ایران اجرا می‌کند.

## استقرار روی VM (سکریپت `deploy/deploy.sh` اضافه شده)

```bash
# یک‌بار: روی VM با docker compose — backend + postgres + caddy
# هر ریلز (از داخل VM):
cd /opt/haftkhan && git fetch --tags && git checkout vX.Y.Z
deploy/deploy.sh            # compose build → migrate → up → healthcheck
```

Rollback: `git checkout <تگ قبلی> && deploy/deploy.sh` (و اگر ایمیج دارید `docker compose pull` نسخهٔ قبلی). به همین دلیل هر تگ قبل از ریلز در مخزن ایمیج آروان push می‌شود.

## مراحل حساس تولید (چک‌لیست ریلز)

1. PRها ادغام، CI سبز، چنج‌لاگ فارسی کامل، `versionName/versionCode` و `package.json` bump شده.
2. `git tag vX.Y.Z && git push origin vX.Y.Z` → pipeline ریلز.
3. **تأیید انسانی** در environment `production` (Required reviewers) — بدون تأیید، امضا و deploy اجرا نمی‌شود.
4. APK امضاشده از artifact/Release دانلود، روی یک گوشی واقعی نصب و smoke (ورود، خرید آزمایشی بazaar، جدول امتیاز).
5. فقط بعد از آن انتشار در کافه‌بازار (پنل بازار؛ خودکار نیست).
6. Post-Deploy: `/v1/health` سبز، لاگ‌ها بدون خطا، ثبت نسخه در Issue ریلز.

## جداسازی محیط‌ها

| | staging | production |
|---|---|---|
| تریگر | push به `main` (خودکار) | فقط تگ `v*` با تأیید انسانی |
| دیتابیس | DBaaS/Compose جدا، دادهٔ ساختگی | DBaaS اصلی؛ مهاجرت‌ها با `npm run migrate` قبل از up |
| اسرار | Environment secret های `staging` | Environment secret های `production` (کلید امضا، SSH) |
| دادهٔ واقعی کاربران | هرگز | فقط اینجا |

## قوانین امنیتی ثابت

- کلید امضای Android فقط به‌صورت `ANDROID_KEYSTORE_B64` در Secret محیط production؛ **هیچ‌وقت** در مخزن.
- اسرار سرویس (JWT/Kavenegar/Zarinpal/BAZAAR) فقط در `.env` روی سرور (خارج از git)؛ الگو: `backend/.env.example`.
- کلید SSH مخصوص deploy با محدودیت `command=`/`from=` در `authorized_keys` سرور.
- Push protection روشن بماند تا کلیدی commit نشود.
