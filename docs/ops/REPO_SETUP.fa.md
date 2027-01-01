# استانداردسازی مخزن GitHub — راهنمای کلیک‌به‌کلیک

> مخزن `GamePars/Haftkhan` **عمومی** است؛ همهٔ امکانات زیر روی مخزن عمومی **رایگان** است (روی مخزن خصوصی، Environments/Code Scanning به پلن Pro/Team نیاز دارد).

## ۱) محافظت از `main` (مهم‌ترین قدم)

**Settings → Rules → Rulesets → New branch ruleset** (روش جدیدِ گیت‌هاب، جایگزین Branch protection rules):

- Ruleset name: `protect-main`
- Enforcement status: **Active**
- Target branches: `Add a target` → `Branch name` → `main`
- قوانین (Rules):
  - ✅ **Require a pull request before merging** → Required approvals: `1` (چون اغلب خودتان author هستید، تیک **Allow specified actors to bypass** را روی خودتان بگذارید یا از «Merge without approval» از راه Admin merge استفاده کنید؛ گزینهٔ `Bypass pull request requirements` را برای خودتان فعال کنید)
  - ✅ **Require status checks to pass** → بعد از اولین اجرای CI، نام چک را اضافه کنید: `CI and Android debug APK / verify-and-build`
  - ✅ **Block force pushes** و ✅ **Restriction: block deletions**
- Create → Apply.

> مسیر قدیمی: `Settings → Branches → Add branch protection rule` هنوز کار می‌کند؛ rulesets انعطاف بیشتری دارد.

## ۲) تنظیمات Actions

`Settings → Actions → General`:
- **Workflow permissions** → «Read repository contents and packages permissions» (حداقل‌دسترسی؛ workflowهایی که نیاز به نوشتن دارند در خود فایل `permissions:` می‌نویسند — `release.yml` همین کار را می‌کند).
- Artifact and log retention: `30 days`.
- Advanced → هم‌زمانی: همان `concurrency` داخل workflow کافی است.

## ۳) Environment برای تولید (قلب استراتژی ریلز)

`Settings → Environments → New environment` → نام `production`:
- **Required reviewers**: خودتان (تا یک نفر).
- **Deployment branches and tags** → فقط **Selected tags** → الگوی `v*` (deploy فقط از تگ ریلز، نه از شاخه).
- (اختیاری) **Wait timer**: ۵ دقیقه.
- سپس `Settings → Secrets and variables → Actions → Secrets` تب `production` → اینها را بعداً اضافه کنید:
  - `ARVAN_SSH_KEY` (کلید خصوصی deploy)، `ARVAN_HOST`، `ARVAN_USER`
  - `ANDROID_KEYSTORE_B64`، `ANDROID_KEYSTORE_PASS`، `ANDROID_KEY_ALIAS`، `ANDROID_KEY_PASS`
  - بقیهٔ اسرار (JWT/Kavenegar/Zarinpal) **روی سرور** در `.env` می‌مانند و به CI داده نمی‌شوند.

همچنین Environment دوم به نام `staging` برای محیط آزمون سرور.

## ۴) امنیت مخزن (رایگان برای مخزن عمومی)

- `Settings → Advanced Security` (یا Security tab) → **Secret scanning + Push protection**: فعال (جلوگیری از commit شدن کلید).
- **Code scanning → Default setup**: فعال‌سازی با یک کلیک (CodeQL؛ برای JS/TS مناسب).
- `Settings → Security → Code security and analysis` → **Dependabot alerts** + `security_updates` (فایل `.github/dependabot.yml` هم اضافه شده است).
- اگر مخزن را خصوصی کنید این سه‌گانه به GitHub Advanced Security (پولی) نیاز دارد — در آن حالت حداقل Secret scanning + Push protection را با پلن Team نگه دارید.

## ۵) گزارش کار و انتشار

- `CODEOWNERS`، `PULL_REQUEST_TEMPLATE.md` و دو قالب Issue (باگ/قابلیت) در پوشهٔ `.github/` اضافه شده‌اند.
- **Releases**: بعد از هر تگ، از `Releases → Draft a new release` یا خودکارِ `release.yml` استفاده کنید؛ چنج‌لاگ فارسی (`CHANGELOG-*.fa.md`) را در توضیح ریلز بگذارید.
- **Projects**: `Projects → New project` → برد Task ساده (Backlog/In progress/In review/Done) برای نقشهٔ راه.
- **Settings → General**: تیک «Automatically delete head branches» را فعال کنید؛ Merge method: `Merge commits` + `Squash` را بگذارید، `Rebase` دلخواه.

## ۶) لایسنس و مالکیت

بازی تجاری است؛ لایسنس متن‌باز نگذارید. در `README.md` یک خط «© GamePars — تمام حقوق محفوظ است» کافی است؛ فونت‌ها OFL هستند و استفادهٔ تجاری آزاد است (نام فونت را در بخش «درباره» نگه دارید).
