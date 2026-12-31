# راهنمای انتشار اندروید — هفت‌خان در کافه‌بازار و مایکت

هدف این راهنما این است که بتوانید از سورس فعلی تا برنامهٔ منتشرشده در فروشگاه‌های ایرانی، گام‌به‌گام پیش بروید. هرجا عدد یا قاعده‌ای نیاز به تأیید دارد با «نیاز به تأیید» علامت‌گذاری شده است؛ منابع در `docs/research/iran-market-infrastructure.md` آمده‌اند.

## ۱. پیش‌نیازها

| مورد | توضیح |
|---|---|
| حساب توسعه‌دهندهٔ کافه‌بازار | از pishkhan.cafebazaar.ir با کارت ملی و شمارهٔ شبا ثبت‌نام کنید؛ هزینهٔ سالانهٔ ثبت‌نام حدود ۴۰۰٬۰۰۰ ریال گزارش شده (نیاز به تأیید). تأیید تا چند روز کاری طول می‌کشد. |
| JDK 17 یا 21، Node.js 20+، Android Studio (Latest) | برای ساخت APK/AAB. اسکریپت `scripts/build-android.sh` بدون Android Studio هم APK دیباگ می‌سازد. |
| دامنهٔ API + سرور در ایران | بک‌اند را روی سروری داخل ایران (برای تأخیر کم و دسترسی پایدار) با TLS اجرا کنید؛ `docs/architecture.md` بخش ۹. |
| حساب زرین‌پال (برای پرداخت وب) و کاوه‌نگار (SMS) | فقط برای وب/نسخهٔ خارج از فروشگاه. داخل برنامهٔ بازار، پرداخت **فقط** از محل خرید درون‌برنامه‌ای بازار انجام می‌شود. |
| حساب تپسل | برای ویدیوی جایزه‌دار؛ شناسهٔ zona (محتوا) را از پنل بگیرید. |

## ۲. پیکربندی پیش از ساخت

1. **آدرس API**: در `game/src/config.js` مقدار `API_BASE` را روی دامنهٔ بک‌اند بگذارید (مثلاً `https://api.haftkhan.ir`). اگر بک‌اند و بازی روی یک دامنه سرو شوند، خالی بگذارید.
2. **نام بسته**: `ir.haftkhan.app` در `game/capacitor.config.json`، `game/android/app/build.gradle` و پنل بازار باید **یکسان** باشند.
3. **بک‌اند production**: در `backend/.env` مقادیر `NODE_ENV=production`، `DATABASE_URL`، `JWT_SECRET`، `OTP_SECRET`، `CORS_ORIGINS` (دقیق)، `SMS_PROVIDER=kavenegar`، `ZARINPAL_SANDBOX=false`، `BAZAAR_PACKAGE` و `BAZAAR_API_SECRET` (از پنل بازار) را بگذارید. `config.ts` در production مقادیر ناامن (CORS `*`، SMS کنسول، رازهای پیش‌فرض) را رد می‌کند.
4. **محصولات**: SKUها را در `backend/src/cli/seedProducts.ts` با پنل بازار هماهنگ کنید و `npm run seed:products` را بزنید.

## ۳. ساخت برنامه

```bash
cd game
npm install
npm run build              # خروجی تک‌فایل در dist/
npx cap sync android       # کپی وب‌درون‌برنامه و هم‌گام‌سازی پلاگین‌ها
```

سپس یکی از دو راه:

- **Android Studio**: `game/android` را باز کنید → *Build → Generate Signed Bundle / APK* → با keystore انتشار، فایل AAB یا APK امضا کنید.
- **خط فرمان (APK دیباگ برای تست)**: `bash scripts/build-android.sh` → خروجی در `game/android/app/build/outputs/apk/debug/app-debug.apk`. APK دیباگ برای انتشار مناسب نیست (امضای دیباگ دارد).

**Keystore انتشار** (فقط یک بار بسازید و برای همیشه نگه دارید؛ گم کردن آن یعنی نمی‌توانید برنامه را به‌روز کنید):

```bash
keytool -genkeypair -v -keystore haftkhan-release.jks -alias haftkhan -keyalg RSA -keysize 2048 -validity 10000
```

و در `game/android/app/build.gradle` مسیر و گذرواژه را از `gradle.properties` (که در `.gitignore` است) بخوانید؛ هرگز keystore یا گذرواژه را commit نکنید.

## ۴. اتصال SDKها (پل AdBridge)

پل `game/android/app/src/main/java/ir/haftkhan/app/AdBridgePlugin.java` همین حالا کامپایل می‌شود و در نبود SDK، ویدیوی جایزه‌دار را شبیه‌سازی می‌کند و خرید را «not_configured» برمی‌گرداند. برای انتشار واقعی:

**۴٫۱. ویدیوی جایزه‌دار تپسل** — وابستگی را به `android/app/build.gradle` اضافه کنید و در `showRewarded` درخواست و نمایش بدهید. نام متدها بر پایهٔ مستندات تپسل v3 است؛ پیش از انتشار با مستندات رسمی تطبیق دهید:

```java
// build.gradle (app)
implementation 'ir.tapsell.sdk:tapsell-sdk-android:3.1.18'   // نیاز به تأیید نسخه از مستندات تپسل

// در AdBridgePlugin.showRewarded
Tapsell.requestRewardedVideoAd(getContext(), ZONE_ID, new TapsellAdRequestListener() {
  @Override public void onResponse(String[] zoneIds) { Tapsell.showRewardedVideoAd(getContext(), ZONE_ID, new TapsellShowListener() {
    @Override public void onOpened() {}
    @Override public void onClosed() { resolve(false); }
    @Override public void onRewarded() { resolve(true); }   // فقط اینجا پاداش بدهید
  }); }
  @Override public void onFailure() { resolve(false); }
});
```

**۴٫۲. خرید درون‌برنامه‌ای بازار (Poolakee)** — وابستگی و کد را جای TODO در `purchase` بگذارید؛ پس از موفقیت، `token` را به کلاینت بدهید تا `POST /v1/shop/verify-bazaar` را بزند (تأیید سمت سرور الزامی است):

```java
// build.gradle (app)
implementation 'ir.cafebazaar:poolakey:2.3.0'   // نیاز به تأیید نسخه از مخزن Poolakee

PaymentConfiguration config = new PaymentConfiguration(ctx, BAZAAR_PUBLIC_KEY)
    .setLicenseCheckerListener(...);
Payment.connect(ctx, config, new PaymentConnectionListener() {
  @Override public void onConnected() {
    Payment.purchaseProduct(ctx, sku, null, null, SKUType.IN_APP, new PurchaseListener() {
      @Override public void onPurchaseFailed(String reason) { ret.put("ok", false); ret.put("error", reason); call.resolve(ret); }
      @Override public void onPurchaseSucceed(PurchaseInfo info) { ret.put("ok", true); ret.put("token", info.getPurchaseToken()); call.resolve(ret); }
    });
  }
  @Override public void onDisconnected() { ret.put("ok", false); call.resolve(ret); }
});
```

قواعد بازار: کالای دیجیتال فقط از کانال بازار؛ لینک به صفحهٔ پرداخت بیرونی در برنامه مجاز نیست؛ پاداش برای «نصب برنامه» ممنوع است، پاداش برای تماشای ویدیو مجاز است.

## ۵. تنظیمات در پنل کافه‌بازار

- **محصولات درون‌برنامه‌ای**: برای هر SKU یک محصول بسازید (نوع: مصرف‌شدنی برای سکه/گوهر، غیرمصرف‌شدنی برای «حذف تبلیغات»). قیمت‌ها به تومان.
- **API اعتبارسنجی**: «کلید API پشخان» را به `BAZAAR_API_SECRET` بدهید؛ سرور خریدها را با `pardakht.cafebazaar.ir/devapi/v2/...` تأیید می‌کند.
- **تست خرید**: طبق پژوهش، قیمت محصول را موقتاً ۰ ریال بگذارید (برنامه باید در پنل بارگذاری شده باشد). حساب sandbox جداگانه در مستندات نیامده است (نیاز به تأیید).

## ۶. صفحهٔ محصول (Listing)

- **نام**: هفت‌خان — رستم و رخش
- **توضیح کوتاه**: «رستم بر رخش در راه مازندران؛ از بیشهٔ شیر تا غار دیو سپید. دوندهٔ بی‌پایان بر پایهٔ شاهنامه.»
- **توضیح کامل**: معرفی هفت خان و نبردهای پایانی، نیروها (پر سیمرغ، گرز گاوسر، جام جم)، رستم‌نامه و ارتقاها، مأموریت‌های روزانه، شاهنامه‌نامه با متن شاهنامه، بازی آفلاین، مناسب ۱۰ سال به بالا؛ و سیاست حریم خصوصی.
- **اسکرین‌شات‌ها**: حداقل ۴ تصویر از گوشی (390×844 یا مشابه) و تصاویر تبلت (قواعد اندازه در پنل)؛ از حالت‌های جذاب: منو با رستم، نبرد اژدها، پرواز با سیمرغ، شاهنامه‌نامه.
- **آیکون** ۵۱۲×۵۱۲ (در `game/assets/icon-only.png`)، تصویر ویژه (feature graphic) طبق اندازهٔ پنل.
- **رده‌بندی محتوا**: مناسب نوجوانان و بالاتر؛ بدون خشونت واقع‌گرا.
- **دسته**: آرکید / اکشن.
- **پشتیبانی**: ایمیل پاسخ‌گو؛ زمان پاسخ به نظرها را در نظر بگیرید.

## ۷. بازبینی و انتشار

بازبینی بازار تا ۳ روز کاری گزارش شده است (نیاز به تأیید). دلایل رایج رد: نبود سیاست حریم خصوصی، لینک پرداخت بیرونی، crash در startup روی برخی دستگاه‌ها، عملکرد ضعیف. پس از تأیید می‌توانید انتشار تدریجی (staged) داشته باشید.

**مایکت و ایران‌اپس**: همان APK امضاشده را می‌توان بارگذاری کرد. خرید درون‌برنامه‌ای مایکت سیستم جداگانه دارد؛ در نسخهٔ نخست برای مایکت، خرید را غیرفعال کنید (`hasRewarded`/`purchase` را به «غیرفعال» بگذارید) یا SDK مایکت را جداگانه اضافه کنید.

## ۸. پس از انتشار

- نسخه‌بندی: `versionCode` را با هر انتشار افزایش دهید؛ `APP_VERSION` در `config.js` را هم هماهنگ کنید.
- پایش: `/health`، لاگ بک‌اند، جدول `telemetry` (run_start/end، powerup، revive، purchase)، نرخ خطای Android vitals در پنل.
- به‌روزرسانی محتوایی بدون انتشار: قیمت‌ها و محصولات در پایگاه‌داده‌اند؛ متن شاهنامه‌نامه در کلاینت است (برای تغییر، انتشار جدید لازم است).
- پشتیبان‌گیری روزانهٔ PostgreSQL.

## ۹. سیاست حریم خصوصی (نمونهٔ فارسی برای صفحهٔ محصول)

> **سیاست حریم خصوصی — هفت‌خان**
> این برنامه برای ارائهٔ سرویس‌های اختیاری (ذخیرهٔ ابری، جدول امتیاز، خرید) شمارهٔ موبایل شما را دریافت و برای ارسال کد یک‌بارمصرف نگه می‌دارد. کدها هش‌شده و پس از دو دقیقه بی‌اعتبار می‌شوند. اطلاعات بازی (پیشرفت، امتیاز، خریدها) روی سرورهای ما در ایران نگهداری می‌شود و با شخص ثالثی به‌جز ارائه‌دهندهٔ پیامک و درگاه پرداخت (فقط برای انجام همان تراکنش) به اشتراک گذاشته نمی‌شود. بازی بدون ورود نیز کامل قابل استفاده است و در این حالت داده‌ای ارسال نمی‌شود مگر امتیازهای ناشناس (در صورت اتصال). می‌توانید از بخش «حساب کاربری» حساب خود را حذف کنید؛ در این صورت شمارهٔ موبایل، دستگاه‌ها و ذخیرهٔ شما فوراً پاک می‌شود. تبلیغات از طریق شبکهٔ تپسل نمایش داده می‌شود و اطلاعات دستگاه (نوع، نسخهٔ سیستم) تنها برای نمایش تبلیغ استفاده می‌شود. برای هرگونه سؤال با [ایمیل پشتیبانی] تماس بگیرید.

این متن نمونه است و باید با شرایط واقعی سرویس شما و نظر حقوق‌دان بازبینی شود.
