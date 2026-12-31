# زیرساخت بازار ایران برای «هفت‌خان» — فروشگاه‌ها، پرداخت، OTP، تبلیغات، هاستینگ و حقوق

**تاریخ:** 2026-12-31 | **نسخه:** 1.0 | **دامنه:** Cafe Bazaar / Myket / IranApps، Poolakey و بازارپی، درگاه‌های پرداخت (Zarinpal، IDPay، Zibal)، SMS/OTP (Kavenegar و دیگران)، تبلیغات Rewarded (Tapsell و دیگران)، هاستینگ و الزامات حقوقی، توزیع APK، قیمت‌گذاری

> **روش‌شناسی و سطح اطمینان:** ابزار Web Search/Web Fetch در میانه پژوهش با محدودیت سرویس مواجه شد؛ بنابراین بیشتر منابع مستقیماً با `curl` از سایت‌های رسمی گرفته شد: مستندات کافه‌بازار (سایت WordPress، واکشی متن قوانین با REST)، مخزن Poolakey در GitHub، مستندات زرین‌پال (www.zarinpal.com/docs)، SDK رسمی `zarinpal-node-sdk`، مستندات Tapsell (developer.tapsell.ir)، مستندات Kavenegar (kavenegar.com/rest.html) و راهنمای Google Play. **چند سایت ایرانی از این سندباکس در دسترس نبودند** (idpay.ir، zibal.ir، ghasedak.io، ippanel.com، iranapps.ir، enamad.ir، پنل Myket به‌صورت کامل)؛ برای آن‌ها فقط URL رسمی و آنچه از SDK‌های جامعه (npm) قابل استخراج بود آمده و با برچسب **[نیاز به تأیید]** مشخص شده است. هیچ Endpoint، قیمت یا قانونی از حافظه اضافه نشده؛ هرجا عدد یا قانونی آمده، منبع آن لینک داده شده است. تاریخ «آخرین ویرایش» مستندات را هم هرجا مهم بود آورده‌ایم، چون قوانین بازار تغییر می‌کند.

---

## ۰. خلاصه مدیریتی (به ترتیب اهمیت برای تصمیم معماری)

1. **فروش هر کالای دیجیتال داخل اپ، فقط از طریق پرداخت درون‌برنامه‌ای بازار مجاز است و «هیچ کانال جایگزین یا موازی پذیرفته نیست».** زرین‌پال/آیدی‌پی را نباید داخل اپ برای سکه یا حذف تبلیغ به کار ببرید ([قوانین پرداخت بازار](https://developers.cafebazaar.ir/fa/rule/rules/payment/)).
2. **دو مسیر رسمی برای IAP وجود دارد:** (الف) SDK پولکی (Poolakey) برای اپ نیتیو اندروید، و (ب) **بازارپی (BazaarPay)** با REST API برای برنامه‌هایی که از فناوری TWA/وب ساخته شده‌اند و امکان استفاده از پولکی را ندارند ([مستند بازارپی](https://developers.cafebazaar.ir/fa/document/in-app-billing/implementation/bazaarpay/)). برای «هفت‌خان» (three.js + Capacitor) هر دو مسیر باز است؛ در بخش ۲.۹ توصیه شده است.
3. **تأیید سمت سرور خریدهای بازار API رسمی دارد** (`pardakht.cafebazaar.ir/devapi/v2/api/validate/...`) با توکن اختصاصی هر برنامه در هدر `CAFEBAZAAR-PISHKHAN-API-SECRET` و سقف ۵۰ هزار درخواست در روز ([ارسال درخواست به API بازار](https://developers.cafebazaar.ir/fa/document/in-app-billing/api/postman-and-bazaar-api-new/)).
4. **زرین‌پال REST v4 برای وب/پنل کاربری کاملاً مستند است:** Sandbox در `https://sandbox.zarinpal.com`، واحد پیش‌فرض **ریال (IRR)** و برای تومان باید `currency: "IRT"` ارسال شود ([واحد پولی زرین‌پال](https://www.zarinpal.com/docs/paymentGateway/moreFeatures/currency.html)).
5. **Kavenegar برای OTP یک Endpoint دارد:** `https://api.kavenegar.com/v1/{API-KEY}/verify/lookup.json` با پارامترهای `receptor`، `token`، `template` ([Kavenegar REST](https://kavenegar.com/rest.html)). همچنین بازار «ورود با بازار در وب» (OAuth2) را ارائه می‌کند که نیاز به پیامک را حذف می‌کند ([ورود با بازار در وب](https://developers.cafebazaar.ir/fa/document/feature/bazaar-login/web/)).
6. **Tapsell Mediation SDK نسخه ۱.۴.۰ (انتشار ۲۰۲۶-۱۲-۰۷) Rewarded دارد** اما «از Cordova به‌طور رسمی پشتیبانی نمی‌کند»؛ پلاگین رسمی قدیمی `tapsell-v3-cordova-plugin` (SDK نسخه ۳) هنوز در npm به‌روزرسانی می‌شود ([Compatibility/Cordova](https://developer.tapsell.ir/docs/sdk/platforms/cordova/)، [npm](https://www.npmjs.com/package/tapsell-v3-cordova-plugin)).
7. **قانون بازار: ایجاد مشوق برای نصب برنامه‌ها خلاف قوانین است.** Rewarded Video برای «تماشا» مجاز است، اما پاداش دادن برای «نصب» نه ([قوانین تبلیغات](https://developers.cafebazaar.ir/fa/rule/rules/ads/)).
8. **ایران در فهرست «مکان‌های پشتیبانی‌شده برای ثبت‌نام توسعه‌دهنده» Google Play نیست**؛ بنابراین مسیر گوگل (Play و در نتیجه AdMob) برای ناشر ایرانی عملاً بسته است و AdMob فقط به‌عنوان شبکه واسط در Tapsell Mediation دیده می‌شود ([Play Console Help](https://support.google.com/googleplay/android-developer/answer/9306917?hl=en)، [Tapsell Ad Networks](https://developer.tapsell.ir/docs/sdk/platforms/android/adnetworks)). وضعیت رسمی AdMob برای ایران جداگانه تأیید نشد — **[نیاز به تأیید]**.

---

## ۱. فروشگاه‌های اپلیکیشن در ایران

### ۱.۱ Cafe Bazaar (کافه‌بازار) — ثبت‌نام توسعه‌دهنده

منبع اصلی: پیشخان توسعه‌دهندگان `pishkhan.cafebazaar.ir` و مستندات `developers.cafebazaar.ir`.

| موضوع | واقعیت مستند | منبع |
|---|---|---|
| ساخت حساب | ایمیل + رمز (حداقل ۸ کاراکتر، یک حرف بزرگ انگلیسی و یک رقم)، تأیید ایمیل (لینک فقط ۱ ساعت معتبر)، انتخاب نوع حساب **شخص/شرکت** که «قابل تغییر، حذف و تبدیل نخواهد بود» | [ثبت‌نام و ساخت حساب](https://developers.cafebazaar.ir/fa/guidelines/getting-started/sign-up) |
| مدارک حساب حقیقی | نام مطابق کارت ملی، کد ملی، کدپستی ۱۰ رقمی، تصویر رنگی کارت ملی یا صفحه اول شناسنامه جدید، آدرس کامل | همان منبع |
| مدارک حساب حقوقی | ایمیل شرکتی (ایمیل شخصی ممکن نیست)، شماره ثبت و شناسه ملی، کد اقتصادی (= شناسه ملی برای شرکت‌های جدید)، کارت ملی مدیرعامل یا صاحب امضا | همان منبع + [قدم‌به‌قدم انتشار](https://developers.cafebazaar.ir/fa/document/developers-panel/app-release/) |
| قید یکتایی | «کد ملی یا شناسه ملی ثبت‌نامی، پیش‌تر نباید در بازار به عنوان توسعه‌دهنده ثبت شده باشد»؛ شماره موبایل باید به نام همان کد ملی باشد | [قدم‌به‌قدم انتشار](https://developers.cafebazaar.ir/fa/document/developers-panel/app-release/) |
| تأیید اطلاعات ناشر | «نهایتا تا ۱۲ ساعت پس از اعمال تغییرات بررسی» می‌شود | همان منبع |
| **هزینه** | اشتراک سالانه پیشخان **۴۰۰٬۰۰۰ ریال (= ۴۰٬۰۰۰ تومان)** | همان منبع + [FAQ](https://developers.cafebazaar.ir/fa/faq/%da%86%d8%b1%d8%a7-%d8%a8%d8%b1%d8%a7%db%8c-%d8%a7%d9%86%d8%aa%d8%b4%d8%a7%d8%b1-%d8%a8%d8%b1%d9%86%d8%a7%d9%85%d9%87-%d8%a8%d8%a7%db%8c%d8%af-%db%b4%db%b0-%d9%87%d8%b2%d8%a7%d8%b1-%d8%aa%d9%88%d9%85/) |
| **زمان بررسی اپ** | «حداکثر سه روز کاری» پس از ثبت درخواست انتشار؛ پس از تأیید، همگام‌سازی روی سرورها «تا ۴ ساعت» | [قدم‌به‌قدم انتشار](https://developers.cafebazaar.ir/fa/document/developers-panel/app-release/)، [FAQ review time](https://developers.cafebazaar.ir/faq/when-i-upload-an-app-on-the-developers-panel-how-long-does-app-review-take-2/) |
| فرمت فایل | فقط APK یا AAB (AAB باید با «Bundle Signer» بازار رمزنگاری و فایل `.bin` بارگذاری شود) | همان منبع |
| لوازم صفحه اپ | آیکون PNG مربع ۱:1، حداقل ۵۱۲×۵۱۲، حداکثر ۳MB؛ اسکرین‌شات حداکثر ۱MB، تا ۱۲ عدد؛ نام تا ۱۰۰ کاراکتر؛ توضیح کوتاه تا ۶۰ کاراکتر؛ **ایمیل پشتیبانی الزامی** | همان منبع |
| شبا (IBAN) | برای تصفیه‌حساب، شماره شبا باید «متعلق به شخص حقیقی/حقوقی» صاحب حساب باشد وگرنه «رد شده» می‌شود | [فرآیند تصفیه‌حساب](https://developers.cafebazaar.ir/fa/document/financial/financial-settlement-bazaar/) |
| اتباع خارجی | مقیم ایران: با کارت اقامت؛ غیرمقیم: با پاسپورت؛ تصفیه‌حساب غیرمقیم‌ها «به دلیل متغیر بودن شرایط» از طریق ایمیل توسعه‌دهندگان | [ثبت‌نام توسعه‌دهندگان خارجی](https://developers.cafebazaar.ir/fa/document/getting-started/registration/) |

**نکته:** این مستندات در تاریخ ۲۰۲۴-۱۲-۱۷ (قدم‌به‌قدم) به‌روز شده‌اند؛ مبلغ اشتراک و زمان‌ها را پیش از ثبت‌نام نهایی دوباره بررسی کنید.

### ۱.۲ قوانین انتشار بازار — موارد کلیدی برای یک بازی

**پرداخت ([منبع](https://developers.cafebazaar.ir/fa/rule/rules/payment/)):**
- «فعال‌سازی امکانات و ابزارهای موجود در برنامه، دسترسی کامل به محتوا، دریافت اعتبار و دیگر موارد **تنها باید از کانال پرداخت بازار انجام شود و هیچ کانال جایگزین یا موازی دیگری پذیرفته نیست**. برنامه‌ها نباید از ساز و کارهای دیگری برای فروش محتوای دیجیتال در برنامه خود استفاده کنند.»
- «برنامه‌های منتشر شده در بازار که اشتراک یا محصولات دیجیتال می‌فروشند بایستی از سرویس پرداخت بازار برای مدیریت تراکنش‌ها استفاده کنند و **نباید لینک‌هایی به خارج از برنامه بازار (مانند یک وب‌سایت) برای خرید ارائه کنند**.»
- «در صورتی که یک محصول از جایی خارج از برنامه نیز قابل خرید باشد (سایت برنامه)، همان محصول می‌بایست با قیمت مساوی یا کمتر در داخل برنامه و از طریق بازار قابل خرید باشد.»
- پاداش برای کاربر در قبال پرداخت باید «شفاف» توضیح داده شود؛ قیمت در UI برنامه باید با قیمت کلاینت پرداخت بازار برابر باشد؛ بخشی از برنامه باید رایگان باشد (یا دوره آزمایشی).
- غیرمجاز: فروش کالای فیزیکی، خدمات فیزیکی، خدمات بانکی، پرداخت همتا به همتا با IAP بازار.
- نمی‌توان برنامه غیررایگان را همزمان با IAP منتشر کرد (استثناها با درخواست به بررسی‌کننده).
- **قیمت‌گذاری IAP در پنل:** طبق FAQ انگلیسی (ویرایش ۲۰۲۱) بین ۱٬۰۰۰ تا ۱٬۰۰۰٬۰۰۰ ریال؛ بالاتر با ایمیل به `developers@cafebazaar.ir` — **[نیاز به تأیید]** چون مستند قدیمی است ([FAQ](https://developers.cafebazaar.ir/document/in-app-billing/faq/)).

**محتوا ([منبع](https://developers.cafebazaar.ir/fa/rule/rules/content/)):** ممنوعیت محتوای مجرمانه (مصادیق ماده ۷۴۹ قانون مجازات)، آموزش VPN/عبور از فیلترینگ، قمار و شرط‌بندی، محتوای خشونت‌آمیز و… . **برای بازی:** «در صورتی که بازی‌های ترسناک نیاز به رده‌بندی سنی داشته باشند، توسعه‌دهنده موظف است در بخش توضیحات برنامه به این موضوع اشاره کند و نسبت به دریافت رده‌بندی سنی از «بنیاد ملی بازی‌های رایانه‌ای» اقدام نماید.» مستند مستقل «راهنمای رده‌بندی سنی بازی‌ها» در فهرست مستندات هست ولی صفحه آن در زمان پژوهش ۴۰۴ بود — **[نیاز به تأیید]** برای جزئیات.

**تبلیغات ([منبع](https://developers.cafebazaar.ir/fa/rule/rules/ads/)):** تبلیغات داخل اپ باید متناسب با گروه سنی باشد؛ Pop-up خارج از محیط برنامه مجاز نیست؛ تبلیغ در Notification مجاز نیست؛ «ایجاد مشوق برای نصب برنامه‌ها، خلاف قوانین است… (مانند اهدای سکه و …)». بازار از نسخه ۱۷.۰.۰ به‌طور سیستمی SDKهای تبلیغاتی را تحلیل و برچسب «حاوی تبلیغات» می‌گذارد.

**حریم خصوصی ([منبع](https://developers.cafebazaar.ir/fa/rule/rules/privacy/)):** «برنامه‌هایی که اقدام به ثبت اطلاعات کاربران مانند شماره تلفن یا مشخصات فردی و مواردی مشابه می‌کنند، باید متن حریم خصوصی را در برنامه خود قرار دهند.» اگر ورود بدون ثبت‌نام ممکن است، متن باید در دسترس باشد؛ اگر ثبت‌نام اجباری است، «در اولین مرحله ثبت‌نام» باید شفاف باشد. «حتما در صورت استفاده از اطلاعات حساس کاربران، رضایت آن‌ها را نیز پیش از دریافت اطلاعات، دریافت کنید»؛ انتقال داده با «رمزنگاری مدرن (HTTPS)»؛ شماره همراه فقط برای همان منظوری که توضیح داده شده. راهنمای عملی: [راهنمای حفظ حریم خصوصی](https://developers.cafebazaar.ir/fa/rule/academy/privacypolicy/) — «اگر ورود به برنامه با ثبت‌نام انجام می‌شود، لازم است توافق‌نامه حریم خصوصی را پیش از دریافت شماره همراه… در صفحه ثبت‌نام قرار دهید». الزام «ثبت URL سیاست حریم خصوصی در پیشخان» در متن قوانین صریح نیامده؛ در پنل فیلدی برای «وب‌سایت» و «ایمیل پشتیبانی» هست — **[نیاز به تأیید]** که فیلد URL privacy در فرم انتشار اجباری است یا اختیاری.

**امنیت ([منبع](https://developers.cafebazaar.ir/fa/rule/rules/security/)):** WebView باز کردن سایت‌های غیرمرتبط که داده شخصی می‌گیرند، نیازمند اجازه است یا باید به مرورگر منتقل شود.

**اجرای قوانین ([منبع](https://developers.cafebazaar.ir/fa/app-publish-guidelines)):** تخلف می‌تواند به «تعلیق» یا «حذف» برنامه منجر شود؛ حذف «تصمیم قطعی است». تماس: `developers@cafebazaar.ir`، ۰۲۱-۹۱۰۰۹۷۹۸.

### ۱.۳ مالی بازار (برای مدل درآمدی)

- **سهم توسعه‌دهنده:** ۸۵٪ برای فروش کمتر از ۱ میلیارد تومان در سال، ۷۰٪ بیشتر از آن؛ ابتدا **مالیات بر ارزش افزوده (۱۰٪ از ابتدای ۱۴۰۳)** از قیمت کسر، سپس سهم محاسبه، سپس «کارمزد تراکنش» کسر می‌شود. نمونه رسمی: محصول ۱٬۰۰۰ تومان → ۹۱ تومان VAT، کارمزد ۱۲۰ تومان، سهم توسعه‌دهنده ۶۵۳ تومان ([محاسبه سهم توسعه‌دهنده](https://developers.cafebazaar.ir/fa/document/financial/developers-share/)).
- **کارمزد شاپرک:** تراکنش کمتر از ۶۰۰ هزار تومان: ۱۲۰ تومان؛ بین ۶۰۰ هزار تا ۲۰ میلیون: ۰.۰۲٪؛ بالای ۲۰ میلیون: ۴٬۰۰۰ تومان. «در خریدهایی که کاربر از طریق سرویس پرداخت مستقیم بازار… کارمزد شاپرکی رایگان می‌باشد» ([کارمزد شاپرک](https://developers.cafebazaar.ir/fa/document/financial/calculate-shaparak-fee/)).
- **تصفیه‌حساب:** ماهانه، ۵ روز کاری اول هر ماه؛ حداقل مبلغ قابل تصفیه ۵۰٬۰۰۰ تومان؛ «تصفیه‌حساب خودکار» باید فعال و شبا ثبت شده باشد؛ حقوقی‌ها باید تا ۲۱ هر ماه فاکتور را در «سامانه مودیان» ثبت کنند ([فرآیند تصفیه‌حساب](https://developers.cafebazaar.ir/fa/document/financial/financial-settlement-bazaar/)).

### ۱.۴ Myket (مایکت) و IranApps (ایران‌اپس)

- **Myket:** پنل توسعه‌دهندگان در `https://developer.myket.ir/` (انتقال از `myket.ir/developers`). محتوای پنل به‌صورت SPA (Angular) بارگذاری می‌شود و از این سندباکس قابل استخراج نبود؛ بنابراین **مدارک، هزینه، زمان بررسی و قواعد IAP مایکت: [نیاز به تأیید]** از مستندات رسمی همان پنل.
- **IranApps:** `https://iranapps.ir` از این سندباکس پاسخ نداد؛ **همه موارد: [نیاز به تأیید]**.
- توصیه: انتشار اول فقط روی کافه‌بازار (بزرگ‌ترین و کامل‌ترین مستندات) و افزودن Myket پس از تأیید قواعد آن. توجه: قاعده بازار درباره «قیمت مساوی یا کمتر داخل اپ» یعنی اگر همان SKU روی Myket با قیمت دیگری فروخته شود، باید قیمت بازار کمتر یا مساوی باشد.

---

## ۲. پرداخت درون‌برنامه‌ای کافه‌بازار (Bazaar In-App Billing)

### ۲.۱ معماری

- سرویس پرداخت در **اپ بازار** با package `com.farsitel.bazaar` (و `com.farsitel.bazaar.tv` برای Android TV) اجرا می‌شود؛ اپ شما با Action `ir.cafebazaar.pardakht.InAppBillingService.BIND` به کلاس `com.farsitel.bazaar.inappbilling.service.InAppBillingService` bind می‌کند ([Const.kt در Poolakey](https://github.com/cafebazaar/Poolakey/blob/master/poolakey/src/main/java/ir/cafebazaar/poolakey/constant/Const.kt)).
- Poolakey امضای APK بازار را با هش‌های گواهی جاسازی‌شده چک می‌کند تا برنامه جعلی «بازار» شناسایی شود ([Security.kt](https://github.com/cafebazaar/Poolakey/blob/master/poolakey/src/main/java/ir/cafebazaar/poolakey/security/Security.kt)).
- سه نوع محصول: **Consumable** (سکه)، **Non‑Consumable** (حذف تبلیغ، دائمی)، **Subscription** (هفتگی/ماهانه/سالانه با تمدید خودکار) ([قوانین پرداخت](https://developers.cafebazaar.ir/fa/rule/rules/payment/)).

### ۲.۲ Poolakey — نسخه و راه‌اندازی

آخرین نسخه: **2.3.0** (فایل `version-manager.gradle`؛ minSdk 14) ([مخزن](https://github.com/cafebazaar/Poolakey)). نصب:

```groovy
repositories { google(); mavenCentral(); maven { url 'https://jitpack.io' } }
dependencies {
    implementation "com.github.cafebazaar.Poolakey:poolakey:[latest_version]"
    // اختیاری: "com.github.cafebazaar.Poolakey:poolakey-rx3:[latest_version]"
}
```

ساخت و اتصال ([ویکی: Construction and Connection](https://github.com/cafebazaar/Poolakey/wiki/2.-Construction-and-Connection)):

```kotlin
val securityCheck = SecurityCheck.Enable(rsaPublicKey = "PUBLIC RSA KEY OF YOUR APP")
val paymentConfig = PaymentConfiguration(localSecurityCheck = securityCheck)
val payment = Payment(context = context, config = paymentConfig)

payment.connect {
    connectionSucceed { /* ... */ }
    connectionFailed { throwable -> /* ... */ }
    disconnected { /* ... */ }
}
```

> «You can also disable local security checks, **only if you're using Bazaar's REST API** by passing `SecurityCheck.Disable`» — و در خود SDK توصیه شده «highly recommended to disable local security checks and use Bazaar's REST API» ([SecurityCheck.kt](https://github.com/cafebazaar/Poolakey/blob/master/poolakey/src/main/java/ir/cafebazaar/poolakey/config/SecurityCheck.kt)). کلید RSA عمومی از پیشخان، تب «پرداخت درون‌برنامه‌ای» گرفته می‌شود: `https://pishkhan.cafebazaar.ir/apps/YOUR_APPS_PACKAGE_NAME/in-app-billing`.

خرید مصرفی و اشتراک ([Purchasing a Product](https://github.com/cafebazaar/Poolakey/wiki/3.-Purchasing-a-Product)، [Subscribing](https://github.com/cafebazaar/Poolakey/wiki/4.-Subscribing-a-Product)):

```kotlin
val purchaseRequest = PurchaseRequest(productId = "coinBoxProduct", requestCode = 123, payload = "", dynamicPriceToken = null)
payment.purchaseProduct(registry = activityResultRegistry, request = purchaseRequest) {
    purchaseFlowBegan { }
    failedToBeginFlow { throwable -> }
    purchaseSucceed { purchaseEntity -> /* ... */ }
    purchaseCanceled { }
    purchaseFailed { throwable -> }
}
// اشتراک: payment.subscribeProduct(registry, request) { ... }
```

مصرف و پرس‌وجو ([Consume](https://github.com/cafebazaar/Poolakey/wiki/5.-Consume-a-Purchased-Product)، [Query](https://github.com/cafebazaar/Poolakey/wiki/6.-Query-User%27s-Purchased-Products)):

```kotlin
payment.consumeProduct(purchaseToken = "THE ACTUAL PURCHASE TOKEN") { consumeSucceed { }; consumeFailed { } }
payment.getPurchasedProducts { querySucceed { purchasedProducts -> }; queryFailed { } }
payment.getSubscribedProducts { querySucceed { }; queryFailed { } }
```

شیء نتیجه خرید ([PurchaseInfo.kt](https://github.com/cafebazaar/Poolakey/blob/master/poolakey/src/main/java/ir/cafebazaar/poolakey/entity/PurchaseInfo.kt)):

```kotlin
data class PurchaseInfo(
    val orderId: String, val purchaseToken: String, val payload: String, val packageName: String,
    val purchaseState: PurchaseState, /* PURCHASED | REFUNDED */
    val purchaseTime: Long, val productId: String, val originalJson: String, val dataSignature: String
)
```

### ۲.۳ تأیید RSA امضای خرید (سمت کلاینت)

پاسخ خرید شامل `INAPP_PURCHASE_DATA` (JSON) و `INAPP_DATA_SIGNATURE` است؛ امضا «with the private key of the developer» و کلاینت با **کلید عمومی RSA** تأیید می‌کند ([Reference](https://developers.cafebazaar.ir/document/in-app-billing/reference/)). فیلدهای JSON: `orderId, packageName, productId, purchaseTime, purchaseState (0 purchased, 1 canceled, 2 refunded), developerPayload, purchaseToken`. کدهای پاسخ: `0 OK, 1 USER_CANCELED, 3 BILLING_UNAVAILABLE, 4 ITEM_UNAVAILABLE, 5 DEVELOPER_ERROR, 6 ERROR, 7 ITEM_ALREADY_OWNED, 8 ITEM_NOT_OWNED`.

**توصیه رسمی:** «Perform signature verification tasks on a server»، «Set the developer payload string» با شناسه یکتای کاربر، «Protect your Bazaar public key» (نه به‌صورت literal string) ([Security Notes](https://developers.cafebazaar.ir/document/in-app-billing/security/)).

### ۲.۴ تأیید سمت سرور — Developer API v2 (روش جدید)

توکن هر برنامه از «پیشخان ← برنامه ← API پیشخان بازار ← دریافت توکن جدید» و ارسال در هدر `CAFEBAZAAR-PISHKHAN-API-SECRET` ([راه‌اندازی API روش جدید](https://developers.cafebazaar.ir/fa/document/in-app-billing/api/setting-up-new/)). روش قدیم OAuth2 (`/devapi/v2/auth/authorize/` و `/auth/token/` با `grant_type=authorization_code`) هم مستند است ([روش قدیمی](https://developers.cafebazaar.ir/fa/document/in-app-billing/api/postman-and-bazaar-api/)).

```http
GET https://pardakht.cafebazaar.ir/devapi/v2/api/validate/<package_name>/inapp/<product_id>/purchases/<purchase_token>/
CAFEBAZAAR-PISHKHAN-API-SECRET: <token>
```

```json
{
   "consumptionState": 1,
   "purchaseState": 0,
   "kind": "androidpublisher#inappPurchase",
   "developerPayload": "something",
   "purchaseTime": 1414181378566
}
```

`consumptionState`: ۰ = مصرف‌شده، ۱ = مصرف‌نشده. `purchaseState`: ۰ عادی، ۱ بازگشت خرید. خطا: `{"error": "not_found", "error_description": "The requested purchase is not found!"}` با ۴۰۴ — «تنها اگر error برابر not_found باشد، خرید انجام نشده (ممکن است جعل باشد)» ([بررسی وضعیت خرید](https://developers.cafebazaar.ir/fa/document/in-app-billing/api/validation/)).

دیگر متدها:

| کار | متد | منبع |
|---|---|---|
| مصرف از سرور | `POST /devapi/v2/api/consume/<package_name>/purchases/` با body `{"token": "<purchase_token>"}` → ۲۰۰ | [مصرف خرید](https://developers.cafebazaar.ir/fa/document/in-app-billing/api/consume/) |
| اشتراک فعال | `GET /devapi/v2/api/applications/<package_name>/active-subscriptions/<token>/` → `validUntilTimestampMsec`، `autoRenewing`، `sku` | [اشتراک فعال](https://developers.cafebazaar.ir/fa/document/in-app-billing/api/active-subscription/) |
| لغو اشتراک | `.../applications/<package_name>/subscriptions/1/purchases/<subscription_token>/cancel/` → `{}` | [API بازار](https://developers.cafebazaar.ir/fa/document/in-app-billing/api/postman-and-bazaar-api-new/) |
| استرداد | `POST /devapi/v2/api/refund/<package_name>/purchases/<purchase_token>/` | [عودت خرید](https://developers.cafebazaar.ir/fa/document/in-app-billing/api/refund/) |

سقف: «هر توسعه‌دهنده می‌تواند در روز ۵۰ هزار درخواست از API داشته باشد». دقت: این API «only for reviewing the purchases and subscriptions» است و برای خرید نیست ([FAQ](https://developers.cafebazaar.ir/document/in-app-billing/faq/)).

### ۲.۵ تست (Sandbox / حساب تست)

بازار «حساب تست» جداگانه مستند نکرده است. روش رسمی: «در پنل پرداخت، محصولات را تعریف کنید و برای تست **قیمت را صفر ریال** بگذارید»؛ «نمی‌توانید آیتم‌های IAP را حذف یا شناسه‌شان را تغییر دهید، فقط می‌توانید غیرفعال کنید»؛ «نمی‌توان پرداخت را انجام داد مگر برنامه در پنل بارگذاری شده باشد» ([FAQ](https://developers.cafebazaar.ir/document/in-app-billing/faq/)). یعنی فرآیند: بارگذاری APK در پنل (بدون انتشار) → تعریف SKU با قیمت صفر → تست روی دستگاه با اپ بازار نصب‌شده و حساب کاربری بازار → تغییر قیمت به مقدار واقعی پیش از انتشار. **[نیاز به تأیید]** که آیا حالت «رهانش آلفا» برای تست IAP با قیمت واقعی هم وجود دارد (مستند [رهانش آلفا](https://developers.cafebazaar.ir/fa/document/feature/alpha-release/) در فهرست هست ولی بررسی نشد).

### ۲.۶ بازارپی (BazaarPay) — مسیر REST برای برنامه‌های وب/TWA

«برخی از برنامه‌ها به دلیل محدودیت‌های فنی، امکان استفاده از SDK پولکی را ندارند. برای مثال برنامه‌هایی که با TWA توسعه داده شده‌اند… می‌توانند از بازارپی استفاده کنند. در مقابل، برنامه‌های نیتیو اندروید برای پیاده‌سازی پرداخت درون‌برنامه‌ای باید از SDK پولکی استفاده کنند» ([مستند بازارپی، ویرایش ۲۰۲۶-۱۲-۰۶](https://developers.cafebazaar.ir/fa/document/in-app-billing/implementation/bazaarpay/)). Destination Token با تیکت پشتیبانی گرفته می‌شود؛ برای تست `destination = "developers"`.

```http
POST https://api.bazaar-pay.ir/badje/v1/checkout/init/
Content-Type: application/json

{ "amount": 50000, "destination": "developers", "service_name": "product 1" }
```

```json
{ "checkout_token": "0123456789", "payment_url": "https://app.bazaar-pay.ir/payment?token=0123456789" }
```

هدایت کاربر: `https://app.bazaar-pay.ir/payment?token=3258455376&phone=09123456789&redirect_url=https%3A%2F%2Fbazaar-pay.ir` (کاربر با OTP بازارپی وارد می‌شود). سپس:

```http
POST https://api.bazaar-pay.ir/badje/v1/commit/      {"checkout_token": "some_token"}   → 204
POST https://api.bazaar-pay.ir/badje/v1/trace/       {"checkout_token": "some_token"}   → {"status": "paid_committed"}
POST https://api.bazaar-pay.ir/badje/v1/refund/      {"checkout_token": "...", "amount": ...} → 204 (Authorization: Token ...)
```

وضعیت‌های `trace`: `invalid_token, unpaid, paid_not_committed, paid_not_committed_refunded, paid_committed, refunded, timed_out`. «در صورت ارسال نشدن درخواست Commit، مبلغ تراکنش پس از چند دقیقه به‌صورت خودکار به کیف پول کاربر بازگردانده می‌شود.» محدوده `amount`: ۰ تا ۱٬۰۰۰٬۰۰۰٬۰۰۰؛ **واحد مبلغ (تومان/ریال) در مستند ذکر نشده — [نیاز به تأیید]** (در «تخفیف پویا» قیمت JWT صریحاً «به ریال» است: [تخفیف پویا](https://developers.cafebazaar.ir/fa/document/in-app-billing/dynamic-discount/)).

### ۲.۷ وضعیت پلاگین‌های Capacitor / Cordova / React Native

| پکیج | نگهدارنده | وضعیت | منبع |
|---|---|---|---|
| `@cafebazaar/react-native-poolakey` 3.1.2 | رسمی (cafebazaar) | RN؛ API: `connect`, `purchaseProduct`, `subscribeProduct`, `consumeProduct`, `getPurchasedProducts`, `getInAppSkuDetails` | [مستند رسمی](https://developers.cafebazaar.ir/fa/document/in-app-billing/implementation/react-native/)، [npm](https://www.npmjs.com/package/@cafebazaar/react-native-poolakey) |
| `capacitor-poolakey` 8.0.0 | جامعه (mhzendehpey) | Capacitor 8؛ داخلش Poolakey **2.2.0**؛ متدها: `connectPayment(rsaPublicKey)`, `purchaseProduct(productId, payload?, dynamicPriceToken?)`, `subscribeProduct`, `consumeProduct(purchaseToken)`, `getPurchasedProducts`, `getSubscribedProducts`, `getInAppSkuDetails(productIdsJson)`؛ خرید از طریق یک `PaymentActivity` کمکی (تم Translucent) اجرا می‌شود و نتیجه به‌صورت Promise برمی‌گردد | [GitHub](https://github.com/mhzendehpey/capacitor-poolakey)، [npm](https://www.npmjs.com/package/capacitor-poolakey) |
| `@salarizadi/capacitor-cafebazaar-poolakey` 1.1.0 | جامعه | Capacitor | [npm](https://www.npmjs.com/package/@salarizadi/capacitor-cafebazaar-poolakey) |
| `cafebazaar-purchase-validator` 1.0.10 | جامعه | اعتبارسنجی سمت سرور Node (ویرایش ۲۰۲۲) | [npm](https://www.npmjs.com/package/cafebazaar-purchase-validator) |
| `expo-cafebazaar-billing` 1.0.4 | جامعه | Expo | [npm](https://www.npmjs.com/package/expo-cafebazaar-billing) |
| پلاگین رسمی Capacitor برای پولکی | — | **وجود ندارد** | جست‌وجوی npm در این پژوهش |

نکته: `capacitor-poolakey` به Poolakey 2.2.0 وابسته است و از `dataSignature` در JS برمی‌گرداند؛ می‌توان پس از نصب، نسخه را در `build.gradle` به 2.3.0 ارتقا داد — **[نیاز به تأیید]** با تست.

### ۲.۸ الگوی پیشنهادی IAP برای «هفت‌خان»

1. کلاینت (Capacitor) → `purchaseProduct(sku, payload = userId|nonce)` → دریافت `purchaseToken`.
2. کلاینت `purchaseToken` + `productId` + `signature/originalJson` را به بک‌اند می‌فرستد.
3. بک‌اند `GET /devapi/v2/api/validate/.../purchases/<token>/` را صدا می‌زند: `purchaseState == 0`، `productId` درست، `developerPayload` مطابق؛ برای سکه: `POST /consume/` سپس اعتبار در PostgreSQL با idempotency روی `orderId`.
4. برای Non‑Consumable (حذف تبلیغ): `consumptionState == 1` را نگه دارید و در هر ورود `getPurchasedProducts`/validate کنید؛ «برای غیرمصرفی‌ها داده در بازار ذخیره می‌شود و پس از نصب دوباره نیاز به خرید مجدد نیست» ([FAQ](https://developers.cafebazaar.ir/document/in-app-billing/faq/)).
5. برای اشتراک: `active-subscriptions` را هنگام ورود چک و `validUntilTimestampMsec` را با زمان فعلی مقایسه کنید.

### ۲.۹ انتخاب مسیر: Poolakey یا بازارپی؟

- اپ «هفت‌خان» یک بسته Capacitor است (WebView + پلاگین نیتیو)، پس از نظر بازار «نیتیو اندروید» حساب می‌شود و مسیر مجاز و مستند برایش **Poolakey** است؛ بازارپی برای «برنامه‌هایی که امکان استفاده از SDK پولکی را ندارند» توصیه شده است.
- اگر بعداً نسخه TWA/PWA روی بازار بخواهید، بازارپی تنها مسیر رسمی است (TWA از پرداخت درون‌برنامه‌ای با «روش پرداخت بازارپی» پشتیبانی می‌کند: [TWA FAQ 16](https://developers.cafebazaar.ir/fa/document/feature/trusted-web-application/)).

---

## ۳. درگاه‌های پرداخت ایرانی برای پرداخت وب/API (تومان)

> هشدار: طبق بخش ۱.۲، این درگاه‌ها فقط برای وب‌سایت/پنل (مثلاً فروش فیزیکی یا شارژ کیف‌پول بیرون از اپ) مجازند؛ داخل اپ بازار ممنوع است.

### ۳.۱ Zarinpal (زرین‌پال) — REST API v4

- **Production:** `https://payment.zarinpal.com` — **Sandbox:** `https://sandbox.zarinpal.com` («تمام authorityهای سندباکس با حرف S شروع می‌شوند»؛ «برای مرچنت آیدی یک رشته UUID دلخواه وارد نمایید») ([Sandbox](https://www.zarinpal.com/docs/paymentGateway/sandBox.html)).
- **واحد پول:** پیش‌فرض **ریال (IRR)**؛ با `currency: "IRT"` مقدار `amount` تومان تفسیر می‌شود. حداقل ۱۰٬۰۰۰ ریال در request (SDK docs) — در صفحه کارمزد «حداقل ۱۰۰۰ ریال» آمده؛ حداکثر ۱۰۰ میلیون تومان ([Node SDK request](https://www.zarinpal.com/docs/sdk/nodejs/method/request.html)، [لیست خطاها](https://www.zarinpal.com/docs/paymentGateway/errorList.html)).

درخواست پرداخت ([راهنمای اتصال](https://www.zarinpal.com/docs/paymentGateway/connectToGateway.html)):

```http
POST https://payment.zarinpal.com/pg/v4/payment/request.json
accept: application/json
content-type: application/json

{
  "merchant_id": "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx",
  "currency": "IRT",
  "amount": 10000,
  "callback_url": "https://example.com/verify",
  "description": "افزایش اعتبار کاربر شماره ۱۱۳۴۶۲۹",
  "metadata": {"mobile": "09121234567", "email": "info.test@gmail.com", "order_id": "..." }
}
```

```json
{ "data": { "code": 100, "message": "Success", "authority": "A0000000000000000000000000000wwOGXpd", "fee_type": "Merchant", "fee": 100 }, "errors": [] }
```

هدایت: `https://payment.zarinpal.com/pg/StartPay/{authority}` (در Sandbox: `https://sandbox.zarinpal.com/pg/StartPay/{authority}`). بازگشت: `https://yoursite.ir/verify?Authority=A000...&Status=OK` (`NOK` = لغو/ناموفق).

تأیید:

```http
POST https://payment.zarinpal.com/pg/v4/payment/verify.json
content-type: application/json

{ "merchant_id": "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx", "amount": 10000, "authority": "A0000000000000000000000000000wwOGXpd" }
```

```json
{ "data": { "code": 100, "message": "Verified", "card_hash": "1EBE...", "card_pan": "502229******5995", "ref_id": 201, "fee_type": "Merchant", "fee": 0 }, "errors": [] }
```

- `code=100` موفق؛ `code=101` «تراکنش موفق بوده و یک‌بار قبلاً verify شده» (idempotent). `-50` مبلغ verify با مبلغ پرداخت‌شده یکی نیست، `-51` پرداخت ناموفق، `-54` authority نامعتبر، `-11` مرچنت فعال نیست، `-14` دامنه callback با دامنه ثبت‌شده مغایرت دارد ([لیست خطاها](https://www.zarinpal.com/docs/paymentGateway/errorList.html)).
- متدهای دیگر: `unVerified.json` (۱۰۰ تراکنش آخر)، `inquiry.json`، `reverse.json` (۳۰ دقیقه)، `feeCalculation.json`. نمونه رسمی کارمزد: `amount: 100000` ریال → `fee: 4200` با `fee_type: Merchant` ([محاسبه کارمزد](https://www.zarinpal.com/docs/paymentGateway/otherMethods/feeCalculation.html)). **درصد دقیق کارمزد به «تنظیمات ترمینال» وابسته است و در مستند عدد ثابت ندارد — [نیاز به تأیید]**.
- SDK رسمی Node: `zarinpal-node-sdk` 2.2.0 (`npm`) که همان مسیرها را صدا می‌زند و `merchant_id` را خودش اضافه می‌کند ([منبع در پکیج](https://www.npmjs.com/package/zarinpal-node-sdk)).
- شرایط افتتاح حساب (اینماد، وب‌سایت، مدارک): صفحه رسمی از این سندباکس قابل استخراج نبود — **[نیاز به تأیید]**. خطای `-14` و `-16/-17` (سطح نقره‌ای/آبی پذیرنده) نشان می‌دهد «سطح تأیید پذیرنده» در زرین‌پال وجود دارد.

### ۳.۲ IDPay (آیدی‌پی) — API v1.1 **[نیاز به تأیید — سایت رسمی در دسترس نبود]**

آنچه از SDK جامعه (`idpay-ts`) و مستند رسمی `https://idpay.ir/web-service/` نقل شده:

```http
POST https://api.idpay.ir/v1.1/payment
X-API-KEY: <uuid 36 chars>
X-SANDBOX: 1            (0 در production)
Content-Type: application/json

{ "order_id": "ORDER-1", "amount": 10000, "phone": "09123456789", "callback": "https://example.com/cb",
  "name": "...", "mail": "...", "desc": "..." }
→ { "id": "<transaction id>", "link": "https://idpay.ir/p/<id>" }

POST https://api.idpay.ir/v1.1/payment/verify
{ "id": "<id>", "order_id": "ORDER-1" }
→ { "status": <int>, "track_id": "...", "id": "...", "order_id": "...", "amount": "...", "date": "...", "payment": { "track_id", "amount", "card_no", "hash" } }
```

`amount` به **ریال**، بازه ۱٬۰۰۰ تا ۵۰۰٬۰۰۰٬۰۰۰؛ خطاها به شکل `{"error_code": ..., "error_message": ...}` ([منبع npm](https://www.npmjs.com/package/idpay-ts)). **معنای عددی فیلد `status` در پاسخ verify در این پژوهش از منبع رسمی تأیید نشد و در این گزارش نقل نمی‌شود؛ آن را از `https://idpay.ir/web-service/` بردارید.**

### ۳.3 Zibal (زیبال) **[نیاز به تأیید — سایت رسمی در دسترس نبود]**

مستند رسمی: `https://help.zibal.ir/ipg/`. از SDK جامعه: ریشه API `https://gateway.zibal.ir/`، جریان `request` → `trackId` → redirect → `verify` با `trackId`؛ «برای sandbox merchant را صریحاً برابر `zibal` قرار دهید»؛ «زیبال اکنون هدر Referer معتبر می‌خواهد» ([منبع npm](https://www.npmjs.com/package/zibal)). سایر موارد (پرداخت امن بانکی، شاپرک به‌عنوان شبکه مبادله‌ای نه درگاه مستقل) — **[نیاز به تأیید]**.

### ۳.4 مالیات بر ارزش افزوده (VAT) برای کالای دیجیتال

منبع قابل تأیید: مستند مالی بازار — نرخ ۱۰٪ «از ابتدای سال ۱۴۰۳ بر اساس ماده ۷ قوانین مالیاتی» (۹٪ پیش از آن)، که بازار هنگام تصفیه خودش محاسبه و برای اشخاص حقوقی «سهم ارزش افزوده» را پس از ثبت صورتحساب در سامانه مودیان پرداخت می‌کند ([سهم توسعه‌دهنده](https://developers.cafebazaar.ir/fa/document/financial/developers-share/)، [تصفیه‌حساب](https://developers.cafebazaar.ir/fa/document/financial/financial-settlement-bazaar/)). متن قانون مالیات بر ارزش افزوده (مصوب ۱۴۰۰) و ماده ۱۶۹ ق.م.م از این سندباکس قابل واکشی نبود — **[نیاز به تأیید]** برای متن دقیق.

---

## ۴. SMS / OTP در ایران

### ۴.1 Kavenegar (کاوه‌نگار) — دقیق

- احراز هویت: «API-KEY» در مسیر URL؛ «فراخوانی متدها از طریق لایه SSL»؛ فرمت: `https://api.kavenegar.com/v1/{API-KEY}/Scope/MethodName.OutputFormat` ([Kavenegar REST](https://kavenegar.com/rest.html)).
- ساختار پاسخ: `{ "return": { "status": 200, "message": "تایید شد" }, "entries": [ { "messageid", "message", "status", "statustext", "sender", "receptor", "date", "cost" } ] }`. کدهای خطای عمومی: ۴۰۰ پارامترها ناقص، ۴۰۲ عملیات ناموفق، ۴۰۴ متد پیدا نشد، ۴۰۵ متد Get/Post اشتباه، ۴۰۹ سرور قادر به پاسخ نیست؛ ۴۰۱ حساب غیرفعال، ۴۰۳ API-Key اشتباه، ۴۱۴ بیش از ۲۰۰ گیرنده، ۴۱۸ اعتبار ناکافی.
- ارسال ساده:

```http
GET/POST https://api.kavenegar.com/v1/{API-KEY}/sms/send.json?receptor=0912xxxxxxx&sender=10004346&message=<urlencoded>
```

- **OTP با قالب (Lookup):**

```http
GET/POST https://api.kavenegar.com/v1/{API-KEY}/verify/lookup.json?receptor=09xxxxxxxxx&token=852596&template=myverification
```

پارامترها: `receptor` (اجباری؛ بین‌المللی با دو صفر و کد کشور)، `token` (اجباری، حداکثر ۱۰۰ کاراکتر، بدون فاصله)، `token2`, `token3`, `token10`, `token20` (اختیاری)، `template` (اجباری؛ نام الگوی تعریف‌شده در پنل)، `type` (اختیاری؛ `sms` پیش‌فرض یا صوتی). الگو باید شامل `%token` باشد و در پنل تأیید شود (`approvalStatus: PendingReview → Approved`؛ `sourceType`: ۰ وب‌سایت، ۱ اپلیکیشن). نمونه پاسخ: `"status": 5, "statustext": "ارسال به مخابرات", "cost": 120`.
- وضعیت‌ها: `1 در صف ارسال`، `5 ارسال به مخابرات`، …، `رسیده به گیرنده`، `نرسیده به گیرنده`.
- قیمت‌گذاری: در مستند عددی نیست؛ «۵۰٬۰۰۰ ریال اعتبار هدیه» هنگام ثبت‌نام؛ `cost` در پاسخ هر پیام برمی‌گردد. **تعرفه فعلی هر پیامک/پیامک صوتی: [نیاز به تأیید]** از صفحه تعرفه کاوه‌نگار.

### ۴.2 Ghasedak (قاصدک) **[نیاز به تأیید]**

از SDK جامعه `ghasedak-node`: `POST https://api.ghasedak.io/v2/sms/send/simple` (body: `message, receptor, linenumber`)، **`POST https://api.ghasedak.io/v2/verification/send/simple`** (اجباری: `param1, receptor, template, type`)، `POST /v2/sms/status`؛ احراز هویت با هدر `apikey` ([npm](https://www.npmjs.com/package/ghasedak-node)). مستند رسمی: `https://ghasedak.io/docs`.

### ۴.3 IPPanel و Farapayamak **[نیاز به تأیید]**

- IPPanel: ریشه `https://edge.ippanel.com/v1/api`، ارسال با «pattern code» (`sendPattern(patternCode, sender, recipient, params)`)، کلید API ([npm](https://www.npmjs.com/package/ippanel-node-sdk)).
- Farapayamak: SOAP و REST با نام کاربری/رمز؛ `SendSMS(to, from, text, isFlash)` ([npm](https://www.npmjs.com/package/farapayamak)، [سایت](https://farapayamak.ir/)).

### ۴.۴ نکات OTP (توصیه مهندسی — نه قانون مستند)

- **نرمال‌سازی شماره:** `receptor` را به قالب `09xxxxxxxxx` تبدیل کنید و ورودی را با regex ایرانی اعتبارسنجی کنید. تحویل پیامک به شماره‌های خارج از ایران و شماره‌های مجازی توسط اپراتورهای ایرانی معمولاً انجام نمی‌شود؛ نرخ دقیق تحویل در این پژوهش منبع رسمی ندارد — **[نیاز به تأیید]**. برای کاربران خارج از کشور، «ورود با بازار در وب» را به‌عنوان مسیر جایگزین در نظر بگیرید.
- **Rate limit و محدودیت تلاش (پیشنهاد):** حداکثر ۳ ارسال به هر شماره در ۱۰ دقیقه و ۱۰ در روز؛ حداکثر ۵ بار تلاش برای هر کد؛ انقضای کد ۲ دقیقه؛ هش کردن کد در PostgreSQL؛ قفل موقت پس از خطاهای متوالی به ازای IP و شماره. این اعداد پیشنهادی خود ما هستند و از منبعی نقل نشده‌اند.
- **جلوگیری از هزینه بی‌مورد:** «ورود با بازار در وب» (OAuth2) نیاز به پیامک را حذف می‌کند: `https://cafebazaar.ir/user/oauth?redirect_url=<REDIRECT_URL>&client_id=<CLIENT_ID>&state=<STATE>` → `POST https://account.cafebazaar.ir/api/v0/tokens` با `grant_type=authorization_code&code=...&client_id=...&client_secret=...` → `GET /api/v0/userinfo` با `Authorization: Bearer <ACCESS_TOKEN>`؛ refresh: `POST /api/v0/tokens/refresh` ([ورود با بازار در وب](https://developers.cafebazaar.ir/fa/document/feature/bazaar-login/web/)). یک «user Id یکتا و پایدار» برای هر کاربر می‌دهد.

---

## ۵. تبلیغات موبایلی با Rewarded Video در ایران

### ۵.1 Tapsell (تپسل)

- **Mediation SDK 1.4.0** (انتشار ۲۰۲۶-۱۲-۰۷)، Android: MinSdk 21، CompileSdk 36، AGP 7.4.2+، مخزن `maven.tapsell.ir`، `implementation("ir.tapsell:tapsell:$tapsellVersion")` و `implementation("ir.tapsell.mediation.adapter:legacy:$tapsellVersion")`؛ App Key با `TapsellMediationAppKey` manifest placeholder ([Quick Start](https://developer.tapsell.ir/docs/sdk/platforms/android/quick-start)، [Changelog](https://developer.tapsell.ir/docs/sdk/changelog)).
- **Rewarded API:** `Tapsell.requestRewardedAd(zoneId, RequestResultListener{onSuccess(adId), onFailure(message)})` و `Tapsell.showRewardedAd(adId, activity, AdStateListener.Rewarded{onAdImpression, onAdClicked, onClosed(completionState), onRewarded, onAdFailed})` با `AdShowCompletionState { COMPLETED, SKIPPED, UNKNOWN }` ([Rewarded](https://developer.tapsell.ir/docs/sdk/platforms/android/ad-formats/rewarded)).
- **تست:** App Key تست `76798342-99a7-4a5f-bf5a-60a088d5dcfb`؛ Zone ID تست Rewarded `1d710cc7-5e96-46ac-a3e9-8463300333e6` (همه شبکه‌ها)، `63b92f04-3d0f-4805-84a4-abeccf4edc18` (Legacy) ([Testing Ads](https://developer.tapsell.ir/docs/sdk/platforms/android/test)).
- شبکه‌های Mediation: Tapsell Legacy، Admob، Yandex، Mintegral، Liftoff، IronSource، Applovin، Fyber، UnityAds، ChartBoost، Wortise ([Ad Networks](https://developer.tapsell.ir/docs/sdk/platforms/android/adnetworks)).
- **Cordova:** «Tapsell Mediation SDK does not officially support Cordova yet» ([Cordova](https://developer.tapsell.ir/docs/sdk/platforms/cordova/)). پلاگین رسمی قدیمی `tapsell-v3-cordova-plugin` 3.1.18 (ویرایش ۲۰۲۶-۱۲-۰۹) با API جاوااسکریپت `tapsell.initialize(appKey)`, `tapsell.requestAd(zoneId, cached, cb)`, `tapsell.showAd(adId, ...)` با actionهای `onAdAvailable/onNoAdAvailable/onNoNetwork/onError/onExpiring` و `onOpened/onClosed` ([GitHub](https://github.com/tapsellorg/TapsellSDK-CordovaPlugin)).
- **Web/TWA:** `tapsell-sdk-js` 0.1.4 فقط **Native Banner** برای PWA/TWA/WebView است (نه Rewarded) ([PWA SDK](https://developer.tapsell.ir/docs/web-sdk/pwa-sdk)).
- eCPM عمومی منتشرشده: یافت نشد — **[نیاز به تأیید]**.

### ۵.2 Yektanet Ads، Anetwork، Adad، «Iran Ad Network / A One» **[نیاز به تأیید]**

هیچ‌کدام در این پژوهش قابل واکشی نبودند؛ وجود SDK یا Rewarded برایشان تأیید نشد (در npm فقط پکیج‌های ESLint داخلی Yektanet دیده شد).

### ۵.3 Google AdMob و ایران

- Google Play: ایران در فهرست «Supported locations for developer and merchant registration» نیست ([Play Console Help](https://support.google.com/googleplay/android-developer/answer/9306917?hl=en))؛ بنابراین حساب توسعه‌دهنده/پرداخت گوگل برای ایران قابل افتتاح نیست.
- Tapsell خودش در Mediation از Admob به‌عنوان یک شبکه استفاده می‌کند ([Ad Networks](https://developer.tapsell.ir/docs/sdk/platforms/android/adnetworks))؛ اما برای ناشر ایرانی، دریافت درآمد مستقیم از AdMob مستلزم حساب AdSense/پرداخت مجاز است — **[نیاز به تأیید]** برای جزئیات تحریم در AdMob (صفحه رسمی در دسترس نبود).

---

## ۶. هاستینگ و الزامات حقوقی

### ۶.1 میزبانی داخل ایران یا خارج؟

| گزینه | واقعیت‌های تأییدشده | ملاحظات |
|---|---|---|
| داخل ایران | «پارس‌پک» (`parspack.com`)، «لیارا» (`liara.ir`، PaaS با استقرار Node/PostgreSQL — **[نیاز به تأیید]** جزئیات سرویس)، «آروان» (`arvancloud.ir`)، «هاست‌ایران» (`hostiran.net`) در این پژوهش در دسترس بودند؛ پارس‌گام بررسی نشد | تأخیر کم برای کاربران ایران؛ دسترسی مستقیم به درگاه‌ها و SMS؛ نیاز به مجوز/دامنه `.ir` — **[نیاز به تأیید]** |
| خارج از ایران | — | ریسک تحریم/تعلیق سرویس (AWS/GCP/Cloudflare برای ایران) و تأخیر شبکه؛ درگاه‌های ایرانی معمولاً IP سرور پذیرنده را ثبت می‌کنند («آدرس IP پذیرنده… باید به زرین‌پال اعلام کند»: [معرفی درگاه زرین‌پال](https://www.zarinpal.com/docs/paymentGateway/index.html)) |

**نتیجه:** بک‌اند Node/PostgreSQL را داخل ایران میزبانی کنید تا هم تأخیر بهینه باشد و هم IP ثابت برای درگاه قابل ثبت باشد. این یک توصیه مهندسی است، نه الزام قانونی مستند.

### ۶.2 الزامات حقوقی برای ذخیره شماره تلفن

- **قانون تجارت الکترونیکی (۱۳۸۲)** مواد ۵۸ و ۵۹ (حفظ داده‌پیام‌های شخصی، ممنوعیت دسترسی بدون رضایت) و **«آیین‌نامه حفاظت از داده‌های شخصی» (۱۳۹۷، وزارت ارتباطات)** — متن این دو از این سندباکس قابل واکشی نبود؛ جزئیات را باید در پرتال national law (qavanin.ir / rc.majlis.ir / ict.gov.ir) بررسی کرد — **[نیاز به تأیید]**. الزام «data localization» (نگهداری داده ایرانی فقط داخل کشور) در این دو سند به‌طور صریح برای بازی‌ها تأیید نشد.
- **قواعد بازار (تأییدشده):** متن حریم خصوصی داخل اپ و پیش از ثبت‌نام؛ رضایت پیش از دریافت داده حساس؛ HTTPS؛ افشا نکردن داده؛ فروش داده ممنوع ([حریم خصوصی](https://developers.cafebazaar.ir/fa/rule/rules/privacy/)).
- **زرین‌پال:** callback باید روی دامنه ثبت‌شده ترمینال باشد (خطای `-14`)، IP سرور پذیرنده ثبت می‌شود ([خطاها](https://www.zarinpal.com/docs/paymentGateway/errorList.html)).

---

## ۷. توزیع APK مستقیم (بیرون از فروشگاه)

- هیچ منبع رسمی درباره «رایج بودن» توزیع APK مستقیم در ایران در این پژوهش یافت نشد — **[نیاز به تأیید]**. آنچه قابل استنباط است: بازار در کنار کشف، **IAP، «ورود با بازار»، نصب از بازار تجمعی و «Blocked by Play Protect»** را فراهم می‌کند و SDK پولکی فقط با اپ بازار نصب‌شده کار می‌کند؛ پس APK مستقیم عملاً پرداخت درون‌برنامه‌ای ندارد.
- مزایا: بدون کارمزد/اشتراک سالانه و بدون بررسی. معایب: بدون IAP رسمی، بدون به‌روزرسانی خودکار (می‌توان از BazaarUpdater SDK استفاده کرد: [BazaarUpdater](https://developers.cafebazaar.ir/fa/document/feature/bazaarupdater-sdk/))، بدون اعتماد کاربر و «Blocked by Play Protect» برای منابع ناشناخته ([راهنما](https://developers.cafebazaar.ir/fa/rule/academy/blocked-play-protect/)).

---

## ۸. Monetization و نقاط قیمتی

- **قیمت‌های رایج IAP بازی‌های ایرانی (پکیج سکه، حذف تبلیغ):** داده عمومی معتبری در این پژوهش به دست نیامد؛ بنابراین هیچ عددی گزارش نمی‌شود — **[نیاز به تأیید]** با بررسی صفحات بازی‌های مشابه در بازار/مایکت.
- **کرانه‌های مستند:** حداقل/حداکثر SKU در پنل بازار ۱٬۰۰۰ تا ۱٬۰۰۰٬۰۰۰ ریال (FAQ ۲۰۲۱ — **[نیاز به تأیید]** فعلی بودن)؛ حداکثر تراکنش زرین‌پال ۱۰۰ میلیون تومان.
- **محاسبه درآمد خالص برای هر SKU (فرمول مستند):** `خالص = (قیمت − VAT ۱۰٪) × ۸۵٪ − کارمزد تراکنش`؛ برای خرید با «پرداخت مستقیم بازار» کارمزد شاپرک صفر است. مثال رسمی برای ۱٬۰۰۰ تومان: ۶۵۳ تومان به توسعه‌دهنده ([سهم توسعه‌دهنده](https://developers.cafebazaar.ir/fa/document/financial/developers-share/)).
- **UX پرداخت:** کاربر در کلاینت پرداخت بازار (کیف‌پول بازار / پرداخت مستقیم) پرداخت می‌کند؛ در بازارپی کاربر با OTP بازارپی وارد و «روش پرداخت موردنظر را انتخاب» می‌کند ([بازارپی](https://developers.cafebazaar.ir/fa/document/in-app-billing/implementation/bazaarpay/)، [تمدید خودکار و پرداخت سریع](https://developers.cafebazaar.ir/fa/document/in-app-billing/subscription/fast-payment/)). USSD/SMS-pay در مستندات بازار و زرین‌پال به‌عنوان روش IAP دیده نشد — **[نیاز به تأیید]**.

---

## ۹. چک‌لیست اقدام برای «هفت‌خان»

1. ثبت‌نام توسعه‌دهنده در `pishkhan.cafebazaar.ir` (حقیقی با کارت ملی + شماره به نام همان کد ملی + شبا)؛ پرداخت ۴۰۰٬۰۰۰ ریال؛ بارگذاری APK/AAB.
2. تعریف SKUها: `coins_small/medium/large` (Consumable)، `remove_ads` (Non‑Consumable)، در صورت نیاز `pass_monthly` (Subscription)؛ قیمت صفر برای تست.
3. پلاگین Capacitor برای Poolakey (`capacitor-poolakey` یا پلاگین اختصاصی با Poolakey 2.3.0)؛ `payload` = شناسه یکتای کاربر.
4. بک‌اند: Endpoint تأیید خرید با `devapi/v2` (هدر `CAFEBAZAAR-PISHKHAN-API-SECRET`)؛ idempotency روی `orderId`؛ consume سمت سرور برای سکه.
5. OTP با Kavenegar Lookup + قالب تأییدشده در پنل؛ «ورود با بازار» به‌عنوان گزینه دوم.
6. زرین‌پال فقط برای وب (شارژ کیف‌پول بیرون از اپ، فروش فیزیکی)؛ `currency: "IRT"`.
7. تبلیغات: Tapsell Rewarded از طریق پلاگین نیتیو (پلاگین Cordova قدیمی یا پلاگین Capacitor اختصاصی روی Mediation 1.4.0)؛ هیچ پاداشی برای «نصب» ندهید.
8. صفحه حریم خصوصی داخل بازی (پیش از ثبت‌نام)، رضایت صریح، HTTPS، ذخیره حداقلی داده.
9. هاست داخل ایران با IP ثابت و ثبت آن در پنل زرین‌پال.

---

## ۱۰. فهرست منابع

**Cafe Bazaar** — [قوانین انتشار](https://developers.cafebazaar.ir/fa/app-publish-guidelines) · [پرداخت](https://developers.cafebazaar.ir/fa/rule/rules/payment/) · [محتوا](https://developers.cafebazaar.ir/fa/rule/rules/content/) · [تبلیغات](https://developers.cafebazaar.ir/fa/rule/rules/ads/) · [حریم خصوصی](https://developers.cafebazaar.ir/fa/rule/rules/privacy/) · [امنیت](https://developers.cafebazaar.ir/fa/rule/rules/security/) · [ثبت‌نام](https://developers.cafebazaar.ir/fa/guidelines/getting-started/sign-up) · [قدم‌به‌قدم انتشار](https://developers.cafebazaar.ir/fa/document/developers-panel/app-release/) · [قرارداد توسعه‌دهندگان](https://developers.cafebazaar.ir/document/getting-started/contract/) · [سهم توسعه‌دهنده](https://developers.cafebazaar.ir/fa/document/financial/developers-share/) · [تصفیه‌حساب](https://developers.cafebazaar.ir/fa/document/financial/financial-settlement-bazaar/) · [کارمزد شاپرک](https://developers.cafebazaar.ir/fa/document/financial/calculate-shaparak-fee/) · [بازارپی](https://developers.cafebazaar.ir/fa/document/in-app-billing/implementation/bazaarpay/) · [API بازار (روش جدید)](https://developers.cafebazaar.ir/fa/document/in-app-billing/api/postman-and-bazaar-api-new/) · [اعتبارسنجی خرید](https://developers.cafebazaar.ir/fa/document/in-app-billing/api/validation/) · [مصرف خرید](https://developers.cafebazaar.ir/fa/document/in-app-billing/api/consume/) · [اشتراک فعال](https://developers.cafebazaar.ir/fa/document/in-app-billing/api/active-subscription/) · [TWA](https://developers.cafebazaar.ir/fa/document/feature/trusted-web-application/) · [ورود با بازار در وب](https://developers.cafebazaar.ir/fa/document/feature/bazaar-login/web/)

**Poolakey** — [مخزن](https://github.com/cafebazaar/Poolakey) · [ویکی](https://github.com/cafebazaar/Poolakey/wiki) · [SecurityCheck.kt](https://github.com/cafebazaar/Poolakey/blob/master/poolakey/src/main/java/ir/cafebazaar/poolakey/config/SecurityCheck.kt) · [PurchaseInfo.kt](https://github.com/cafebazaar/Poolakey/blob/master/poolakey/src/main/java/ir/cafebazaar/poolakey/entity/PurchaseInfo.kt)

**Zarinpal** — [درگاه پرداخت](https://www.zarinpal.com/docs/paymentGateway/index.html) · [راهنمای اتصال](https://www.zarinpal.com/docs/paymentGateway/connectToGateway.html) · [Sandbox](https://www.zarinpal.com/docs/paymentGateway/sandBox.html) · [واحد پولی](https://www.zarinpal.com/docs/paymentGateway/moreFeatures/currency.html) · [لیست خطاها](https://www.zarinpal.com/docs/paymentGateway/errorList.html) · [کارمزد](https://www.zarinpal.com/docs/paymentGateway/otherMethods/feeCalculation.html)

**Kavenegar** — [REST](https://kavenegar.com/rest.html)

**Tapsell** — [Android Quick Start](https://developer.tapsell.ir/docs/sdk/platforms/android/quick-start) · [Rewarded](https://developer.tapsell.ir/docs/sdk/platforms/android/ad-formats/rewarded) · [Test](https://developer.tapsell.ir/docs/sdk/platforms/android/test) · [Cordova](https://developer.tapsell.ir/docs/sdk/platforms/cordova/) · [PWA SDK](https://developer.tapsell.ir/docs/web-sdk/pwa-sdk) · [npm tapsell-v3-cordova-plugin](https://www.npmjs.com/package/tapsell-v3-cordova-plugin)

**Google** — [Supported locations](https://support.google.com/googleplay/android-developer/answer/9306917?hl=en)

**Community npm** — [capacitor-poolakey](https://www.npmjs.com/package/capacitor-poolakey) · [@cafebazaar/react-native-poolakey](https://www.npmjs.com/package/@cafebazaar/react-native-poolakey) · [zarinpal-node-sdk](https://www.npmjs.com/package/zarinpal-node-sdk) · [idpay-ts](https://www.npmjs.com/package/idpay-ts) · [zibal](https://www.npmjs.com/package/zibal) · [ghasedak-node](https://www.npmjs.com/package/ghasedak-node) · [ippanel-node-sdk](https://www.npmjs.com/package/ippanel-node-sdk) · [farapayamak](https://www.npmjs.com/package/farapayamak)

**Community GitHub** — [capacitor-poolakey](https://github.com/mhzendehpey/capacitor-poolakey) · [TapsellSDK-CordovaPlugin](https://github.com/tapsellorg/TapsellSDK-CordovaPlugin)
