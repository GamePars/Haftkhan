# بنچمارک‌های ژانر Endless Runner — گزارش پژوهش برای «هفت‌خان»

**تاریخ:** 2026-12-31 | **نسخه:** 1.0 | **دامنه:** ژانر و رقبا، Retention، Monetization، UX، استانداردهای فنی، بازار ایران

> **روش‌شناسی و محدودیت‌ها:** پشت هر عدد یا ادعای کلیدی لینک منبع آمده است. در جریان پژوهش، ابزار Web Search پس از چند فراخوانی با محدودیت سرویس روبه‌رو شد و موتورهای جست‌وجو در دسترس نبودند؛ بنابراین بیشتر منابع مستقیماً از سایت‌های اصلی (Wikipedia، Google Play، GameAnalytics، PubMed/Crossref، Myket، Cafe Bazaar) بازیابی شدند. هرجا منبع معتبر در دسترس نبود، موضوع با برچسب **[تأییدنشده]** علامت خورده و عددی برای آن گزارش نمی‌شود. اگر یک منبع عددی را از منبع دیگری نقل کرده باشد، با «ثانویه» مشخص شده است. اعداد پیشنهادیِ خودِ ما «هدف پیشنهادی» یا «تخمین» نامیده می‌شوند و بنچمارک نیستند.

---

## ۰. خلاصه مدیریتی

- **بازار ایران بزرگ و موبایل‌محور است:** ایران در سال ۲۰۲۲ حدود ۳۴ میلیون گیمر از جمعیت ۸۴ میلیونی داشته، ۹۶٪ گیمرها با گوشی موبایل بازی می‌کنند و ۵۶٪ هر روز بازی می‌کنند ([Wikipedia](https://en.wikipedia.org/wiki/Video_games_in_Iran)). کافه‌بازار در گزارش سال ۱۴۰۱ خود ۱.۸ میلیارد نصب و ۸۸۴ میلیون جست‌وجوی بازی در آن سال را اعلام کرد ([Cafe Bazaar](https://cafebazaar.ir/about?l=fa)).
- **برندگان ژانر با یک حلقه ساده و لایه‌های متا ساخته شده‌اند:** Subway Surfers با swipe چهارجهته، مأموریت روزانه، Season Hunt و مجموعه کاراکتر به بیش از ۴ میلیارد دانلود رسیده است ([PocketGamer.biz](https://www.pocketgamer.biz/subway-surfers-hits-4bn-downloads)، [Wikipedia](https://en.wikipedia.org/wiki/Subway_Surfers)).
- **Retention در کل بازار ضعیف است:** در داده سال ۲۰۲۴، چارک بالای D1 حدود ۲۶–۲۸٪، میانه D7 فقط ۳.۴–۳.۹٪ و ۷۵٪ بازی‌ها زیر ۳٪ در روز ۲۸ هستند ([GameAnalytics](https://www.gameanalytics.com/reports/2025-mobile-gaming-benchmarks)).
- **Sessionها کوتاه شده‌اند:** میانه طول Session در Benchmarks Hub سال ۲۰۲۶ حدود ۳.۱۴ دقیقه است، در برابر ۵–۶ دقیقه در داده ۲۰۲۴ ([GameAnalytics Blog](https://www.gameanalytics.com/blog/mobile-playtime-decline-session-length-not-frequency)).
- **Monetization ترکیبی (Ads + IAP) استاندارد ژانر است:** هر هفت رقیب بررسی‌شده در Google Play هم «Contains ads» و هم «In-app purchases» دارند (جدول ۱.۲).
- **Motion sickness در بازی‌های صفحه‌نمایش هم رخ می‌دهد:** ۴۲٪ تا ۵۶٪ شرکت‌کنندگان یک مطالعه هنگام بازی کنسولی دچار motion sickness شدند ([PubMed](https://pubmed.ncbi.nlm.nih.gov/18516842/))؛ بنابراین طراحی دوربین و بافت زمین برای «هفت‌خان» یک تصمیم محصول است، نه جزئیات گرافیکی.

---

## ۱. چشم‌انداز ژانر و رقبای اصلی

### ۱.۱ جدول مقایسه‌ای

| بازی | سازنده / سال | کنترل | Meta-progression | Monetization | چه چیزی بازیکن را نگه می‌دارد | ضعف |
|---|---|---|---|---|---|---|
| **Subway Surfers** | Kiloo و SYBO، ۲۰۱۲، موتور Unity | Swipe به چهار جهت؛ Hoverboard با Double-tap | Daily Challenge («Word hunt»)، Season Hunt، Missions، تا ۱۸ کاراکتر با حداکثر ۲ Outfit، تا ۱۷ Hoverboard، رویدادهای خاص | Ads + IAP؛ کاراکتر با Coins، Keys یا IAP باز می‌شود | محتوای تازه، چالش روزانه، مجموعه‌سازی | دنیای یکنواخت و کنترل گاهی بی‌پاسخ؛ Metacritic 71/100 |
| **Temple Run 2** | Imangi، ۲۰۱۳ | Swipe | کاراکترهای قابل بازکردن و خرید؛ Power-upها با Energy bar که با جمع‌کردن Coin پر می‌شود | Ads + IAP؛ Gem برای «Save Me» | «Save Me» در لحظه مرگ | تبدیل لحظه شکست به فشار خرید |
| **Jetpack Joyride** | Halfbrick، ۲۰۱۱ | One-touch؛ نگه‌داشتن انگشت باعث بالا رفتن می‌شود | سه Mission هم‌زمان با ۱ تا ۳ ستاره، سطح XP، Gadget، Vehicle، فروشگاه The Stash | Ads + IAP؛ Cosmetic، Gadget و ارتقا | سیستم سه‌مأموریتی که حس «یک دست دیگر» می‌سازد | عمق متای کمتر نسبت به رقبای سه‌بعدی |
| **Sonic Dash** | Hardlight / Sega، ۲۰۱۳ | Swipe | Mission mode، Leaderboard، کاراکتر با Red Star Ring، Boss battle | ابتدا Paid، یک ماه بعد F2P؛ Ads + IAP | برند Sonic، رقابت در Leaderboard | درآمد کم نسبت به دانلود |
| **Talking Tom Gold Run** | Outfit7، ۲۰۱۶ | [تأییدنشده] | [تأییدنشده] | Ads + IAP | برند Talking Tom | [تأییدنشده] |
| **Alto's Adventure / Alto's Odyssey** | Team Alto / Snowman، ۲۰۱۵ و ۲۰۱۸ | Side-scrolling | Challengeها برای Level-up و بازکردن کاراکتر؛ Workshop برای ارتقای Power-up | نسخه Odyssey در iOS با قیمت ۴.۹۹ دلار؛ Android به‌صورت F2P | زیبایی‌شناسی و آرامش؛ Apple Design Award | درآمد ناامیدکننده نسخه Premium روی Android |
| **Blades of Brim** | SYBO Games | [تأییدنشده] | [تأییدنشده] | Ads + IAP | هم‌سازنده Subway Surfers | [تأییدنشده] |
| **Fun Run** | Dirtybit (نروژ)، ۲۰۱۲ تا ۲۰۲۳ | [تأییدنشده] | چهار نسخه: ۲۰۱۲، ۲۰۱۴، ۲۰۱۶، ۲۰۲۳ | [تأییدنشده] | مسابقه‌ی Multiplayer و Power-up برای کند کردن حریف | [تأییدنشده] |
| **Despicable Me: Minion Rush** | [تأییدنشده] | [تأییدنشده] | [تأییدنشده] | [تأییدنشده] | [تأییدنشده] | [تأییدنشده] |

**منابع ردیف‌ها:** Subway Surfers: [Wikipedia](https://en.wikipedia.org/wiki/Subway_Surfers). Temple Run 2: [Wikipedia](https://en.wikipedia.org/wiki/Temple_Run_2). Jetpack Joyride: [Wikipedia](https://en.wikipedia.org/wiki/Jetpack_Joyride). Sonic Dash: [Wikipedia](https://en.wikipedia.org/wiki/Sonic_Dash). Talking Tom Gold Run: [Wikipedia](https://en.wikipedia.org/wiki/Talking_Tom_Gold_Run). Alto's Odyssey: [Wikipedia](https://en.wikipedia.org/wiki/Alto%27s_Odyssey). Blades of Brim: [Google Play](https://play.google.com/store/apps/details?id=com.sybogames.brim&hl=en_US). Fun Run: [Wikipedia](https://en.wikipedia.org/wiki/Fun_Run_(video_game)).

### ۱.۲ آمار دانلود و مدل درآمدی در Google Play

اعداد این جدول در تاریخ 2026-12-31 از صفحه Google Play هر بازی خوانده شده‌اند.

| بازی | دانلود | امتیاز | Ads | IAP | منبع |
|---|---|---|---|---|---|
| Subway Surfers | بیش از ۱ میلیارد | ۴.۴ | دارد | دارد | [Google Play](https://play.google.com/store/apps/details?id=com.kiloo.subwaysurf&hl=en_US) |
| Temple Run 2 | بیش از ۱ میلیارد | ۳.۹ | دارد | دارد | [Google Play](https://play.google.com/store/apps/details?id=com.imangi.templerun2&hl=en_US) |
| Sonic Dash | بیش از ۵۰۰ میلیون | ۴.۶ | دارد | دارد | [Google Play](https://play.google.com/store/apps/details?id=com.sega.sonicdash&hl=en_US) |
| Talking Tom Gold Run | بیش از ۵۰۰ میلیون | ۴.۵ | دارد | دارد | [Google Play](https://play.google.com/store/apps/details?id=com.outfit7.talkingtomgoldrun&hl=en_US) |
| Jetpack Joyride | بیش از ۱۰۰ میلیون | ۴.۰ | دارد | دارد | [Google Play](https://play.google.com/store/apps/details?id=com.halfbrick.jetpackjoyride&hl=en_US) |
| Alto's Odyssey | بیش از ۱۰ میلیون | ۴.۵ | دارد | دارد | [Google Play](https://play.google.com/store/apps/details?id=com.noodlecake.altosodyssey&hl=en_US) |
| Blades of Brim | بیش از ۱۰ میلیون | ۴.۳ | دارد | دارد | [Google Play](https://play.google.com/store/apps/details?id=com.sybogames.brim&hl=en_US) |

نکات تکمیلی:

- Subway Surfers در مارس ۲۰۱۸ اولین بازی Google Play با بیش از ۱ میلیارد دانلود شد، در دسامبر ۲۰۱۹ از ۲.۷ میلیارد گذشت و پردانلودترین بازی موبایلی دهه ۲۰۱۲ تا ۲۰۱۹ بود ([Wikipedia](https://en.wikipedia.org/wiki/Subway_Surfers)). در مارس ۲۰۲۳ از ۴ میلیارد دانلود، بیش از ۲۰ میلیون DAU و ۱۵۰ میلیون MAU خبر داده شد ([PocketGamer.biz](https://www.pocketgamer.biz/subway-surfers-hits-4bn-downloads)، [9to5Mac](https://9to5mac.com/2023/03/20/ios-subway-surfers-4-billion-worldwide-downloads)).
- مجموعه Temple Run در سال ۲۰۱۴ از ۱ میلیارد دانلود گذشت و ویژگی «Save Me» ۱۴۰ میلیارد بار استفاده شد ([TIME](https://time.com/2822645/temple-run-one-billion-downloads)). Temple Run 2 به‌تنهایی در ژانویه ۲۰۱۸ از ۵۰۰ میلیون دانلود در Google Play گذشت ([Wikipedia](https://en.wikipedia.org/wiki/Temple_Run_2)).
- Sonic Dash در سپتامبر ۲۰۲۱ به ۵۰۰ میلیون دانلود رسید، اما در فوریه ۲۰۲۰ با بیش از ۳۵۰ میلیون دانلود فقط بیش از ۱۰.۱ میلیون دلار درآمد داشته است ([Wikipedia](https://en.wikipedia.org/wiki/Sonic_Dash)).
- Alto's Odyssey در فوریه ۲۰۱۸ برای iOS با قیمت ۴.۹۹ دلار عرضه شد و جایزه Apple Design Award گرفت، اما نسخه Android در ژوئیه ۲۰۱۸ به‌صورت F2P منتشر شد؛ تیم سازنده دلیل را درآمد ناامیدکننده بازی‌های Premium روی Android اعلام کرد ([Wikipedia](https://en.wikipedia.org/wiki/Alto%27s_Odyssey)).
- Fun Run در سه نسخه اول تا سال ۲۰۱۹ در مجموع ۱۲۰ میلیون دانلود داشته است ([Wikipedia](https://en.wikipedia.org/wiki/Fun_Run_(video_game))).

### ۱.۳ بازی‌های سوارکاری و اسب‌سواری

برای Rodeo Stampede، Horse Riding Tales و بازی‌های مشابه هیچ صفحه Wikipedia یا Google Play معتبری در این پژوهش بازیابی نشد؛ بنابراین هیچ عددی برای آنها گزارش نمی‌شود **[تأییدنشده]**. پیام عملی: «هفت‌خان» در زیرشاخه سوارکاری رقیب غول‌آسایی با داده عمومی ندارد و می‌تواند از تازگی تم سوار شدن روی رخش استفاده کند، اما نباید صرفاً روی «بی‌رقب بودن» حساب کند.

### ۱.۴ درس‌ها برای «هفت‌خان»

1. **هسته را ساده نگه دارید و عمق را در متا بسازید.** بازی‌های شناخته‌شده جدول با یک ورودی لمسی ساده شروع می‌شوند و عمق را با Mission، کاراکتر و ارتقا می‌سازند.
2. **در لحظه مرگ گزینه ادامه بدهید.** Temple Run 2 پنجره کوتاهی برای «Save Me» با Gem باز می‌کند ([Wikipedia](https://en.wikipedia.org/wiki/Temple_Run_2)).
3. **روی Android مدل Premium را کنار بگذارید.** تجربه Alto's Odyssey نشان می‌دهد نسخه Premium روی Android درآمد رضایت‌بخشی نداشته است ([Wikipedia](https://en.wikipedia.org/wiki/Alto%27s_Odyssey)).
4. **دانلود زیاد به معنی درآمد زیاد نیست.** Sonic Dash با صدها میلیون دانلود درآمد نسبتاً کمی داشته است؛ اقتصاد بازی باید از اولین روز طراحی شود ([Wikipedia](https://en.wikipedia.org/wiki/Sonic_Dash)).
---

## ۲. بنچمارک‌های Retention و Monetization

### ۲.۱ Retention

| سنجه | مقدار | منبع |
|---|---|---|
| D1 چارک بالا (۲۰۲۴) | ۲۶.۴۸٪ تا ۲۷.۶۹٪ (در ۲۰۲۳ حدود ۲۸–۲۹٪ بود) | [GameAnalytics](https://www.gameanalytics.com/reports/2025-mobile-gaming-benchmarks) |
| D1 چارک پایین (۲۰۲۴) | ۱۰٪ تا ۱۱.۵٪ | همان منبع |
| D7 میانه | ۳.۴۲٪ تا ۳.۹۴٪ (در ۲۰۲۳ حدود ۴–۵٪ بود) | همان منبع |
| D28 | ۷۵٪ بازی‌ها از ۳٪ فراتر نمی‌روند | همان منبع |
| D1 چارک بالا، بر اساس پلتفرم | iOS: ۳۱–۳۳٪؛ Android: ۲۵–۲۷٪ | همان منبع |
| میانه خاورمیانه | D1: ۲۲.۶۴٪؛ D7: ۴.۹۱٪؛ D28: ۱.۴۹٪ (بالاترین بین همه مناطق) | همان منبع |
| ژانر Arcade | D1 بسیار خوب، اما افت بلندمدت | همان منبع |
| D1 بازی‌های Hypercasual برتر | ۳۸٪ تا ۴۰٪ (ثانویه، نقل از Sensor Tower) | [AppAgent](https://www.appagent.com/blog/mobile-game-retention-benchmarks) |
| Mid-core | D1: ۴۴–۴۵٪؛ D7: ۲۰–۲۱٪؛ D30: ۱۱–۱۲٪ (ثانویه، نقل از Sensor Tower) | همان منبع |

نمونه GameAnalytics شامل ۱۱٬۶۰۰ بازی، ۱.۴۸ میلیارد MAU، ۹ منطقه و ۱۶ ژانر است و داده‌ها مربوط به سال ۲۰۲۴ هستند ([GameAnalytics](https://www.gameanalytics.com/reports/2025-mobile-gaming-benchmarks)). دو نکته مهم:

- **هر بازه Retention یک مشکل متفاوت را نشان می‌دهد:** D1 ضعیف معمولاً نشانه مشکل Onboarding است، افت در D7 نشانه شکل نگرفتن عادت، و D30 ضعیف نشانه کمبود عمق و Live-ops ([AppAgent](https://www.appagent.com/blog/mobile-game-retention-benchmarks)).
- **میانه‌ها از بازی‌های تجاری کوچک‌تر هم آمده‌اند.** یک بازی برای بازار ایران باید خودش را با میانه خاورمیانه (D1 حدود ۲۲.۶٪) و چارک بالای Android (D1 حدود ۲۵–۲۷٪) مقایسه کند، نه با عدد عمومی iOS.

**هدف پیشنهادی برای «هفت‌خان» (تخمین، نه بنچمارک):** D1 بالای ۳۰٪، D7 بالای ۸٪ و D30 بالای ۴٪ برای کاربران ارگانیک ایران. این اعداد بالاتر از چارک بالای بازار جهانی در ۲۰۲۴ هستند و باید پس از اولین Soft launch بازبینی شوند.

### ۲.۲ Engagement

| سنجه | داده ۲۰۲۴ | Benchmarks Hub، اکتبر ۲۰۲۶ | منبع |
|---|---|---|---|
| طول Session میانه | ۵ تا ۶ دقیقه (چارک بالا: ۸ تا ۹ دقیقه) | ۳.۱۴ دقیقه (مارس ۲۰۲۶: ۲.۹۷ دقیقه) | [گزارش ۲۰۲۵](https://www.gameanalytics.com/reports/2025-mobile-gaming-benchmarks)، [Blog](https://www.gameanalytics.com/blog/mobile-playtime-decline-session-length-not-frequency) |
| تعداد Session در روز | ۴ | ۴.۵۱ | همان منابع |
| زمان بازی روزانه | حدود ۲۲ دقیقه | حدود ۱۳ دقیقه (روش اندازه‌گیری تغییر کرده است) | همان منابع |
| خاورمیانه | حدود ۲۳ دقیقه بازی روزانه؛ ۴.۷۱ Session در روز | — | [گزارش ۲۰۲۵](https://www.gameanalytics.com/reports/2025-mobile-gaming-benchmarks) |

نتیجه طراحی: Sessionها کوتاه‌تر شده‌اند اما تعداد آنها ثابت مانده است؛ پس «عمق در هر لحظه» مهم‌تر از کش دادن زمان بازی است ([GameAnalytics Blog](https://www.gameanalytics.com/blog/mobile-playtime-decline-session-length-not-frequency)).

### ۲.۳ Monetization

| سنجه | مقدار | منبع |
|---|---|---|
| Ad ARPDAU میانه (۱۲ ماه تا ۲۰۲۶) | ۰.۰۲۹ دلار به ۰.۰۳۲ دلار | [GameAnalytics](https://www.gameanalytics.com/blog/ad-arpdau-is-rising-2026) |
| Ad ARPDAU صدک ۷۵ | ۰.۰۸۹ دلار به ۰.۱۱۱ دلار | همان منبع |
| Ad ARPDAU صدک ۹۵ | ۰.۲۰۸ دلار به ۰.۳۲۱ دلار (رشد ۵۴٪) | همان منبع |
| ARPDAU ترکیبی Hyper-casual | ۰.۰۲ تا ۰.۰۸ دلار؛ تقریباً همه از Ads | [AppAgent](https://www.appagent.com/blog/mobile-game-ad-monetization) |
| ARPDAU ترکیبی Hybrid-casual | ۰.۱۰ تا ۰.۲۰ دلار؛ فقط Ads: ۰.۰۵ تا ۰.۱۵ دلار | همان منبع |
| ARPDAU ترکیبی Casual | ۰.۱۰ تا ۰.۱۵ دلار؛ فقط Ads: ۰.۰۴ تا ۰.۱۲ دلار | همان منبع |
| تبدیل به Payer | ۱.۶٪ تا ۲٪ (به‌طور کلی کمتر از ۵٪) | همان منبع |
| سهم Whaleها | ۱٪ تا ۲٪ بازیکنان، ۵۰٪ تا ۷۰٪ درآمد IAP | [AppAgent](https://www.appagent.com/blog/mobile-game-retention-benchmarks) |
| سهم عناوین تبلیغ‌محور از دانلودها | ۸۴٪ (ثانویه، نقل از Sensor Tower) | [GameAnalytics](https://www.gameanalytics.com/blog/ad-arpdau-is-rising-2026) |
| سهم بازی‌هایی که Ads دارند | از ۴۵٪ در میانه ۲۰۲۱ به ۵۶٪ در مه ۲۰۲۶ (ثانویه) | همان منبع |
| سهم Rewarded video از درآمد Ads | حدود ۶۲٪ با نرخ تعامل ۴۵–۶۰٪ (ثانویه) | همان منبع |
| eCPM Rewarded video، Android آمریکا | ۱۳ تا ۲۰ دلار | [AppAgent](https://www.appagent.com/blog/mobile-game-ad-monetization) |
| eCPM Interstitial، بازارهای Tier 1 | ۵ تا ۱۲ دلار (در آمریکا تا ۱۵ دلار) | همان منبع |
| eCPM Banner / Native | ۰.۵۰ تا ۲ دلار / ۲.۵۰ تا ۴ دلار | همان منبع |

هیچ داده عمومی برای eCPM در ایران پیدا نشد **[تأییدنشده]**. اعداد بالا مربوط به بازارهای غربی هستند و نباید مستقیماً به کاربر ایرانی تعمیم داده شوند.

### ۲.۴ نکات بازار ایران

- تحریم‌ها دسترسی ایرانیان به فروشگاه‌های بزرگ و کارت اعتباری را محدود کرده و مجوز موتورهای بازی را برای توسعه‌دهندگان سخت کرده است ([Wikipedia](https://en.wikipedia.org/wiki/Video_games_in_Iran)). نتیجه عملی: درآمدزایی باید از مجاری داخلی (کافه‌بازار، مایکت، شبکه‌های تبلیغاتی ایرانی) باشد.
- گردش مالی صنعت بازی ایران در پایان سال ۱۴۰۰ بیش از ۱۹ هزار میلیارد تومان اعلام شده است ([ویکی‌پدیای فارسی](https://fa.wikipedia.org/wiki/صنعت_بازی_ویدئویی)).
- درآمد IAP ژانر Hybrid-casual در سال ۲۰۲۵ حدود ۲۰٪ و در نیمه اول ۲۰۲۶ حدود ۲۳٪ رشد کرده است (ثانویه، نقل در [GameAnalytics](https://www.gameanalytics.com/blog/ad-arpdau-is-rising-2026)).

---

## ۳. ویژگی‌هایی که Retention را بالا می‌برند

| ویژگی | در بازی‌های پیشرو چگونه است | چرا کار می‌کند | دام‌ها |
|---|---|---|---|
| **Daily Mission / Quest** | Subway Surfers: Daily Challenge که در آن بازیکن حروف یک کلمه را جمع می‌کند، به‌علاوه Missions جداگانه. Jetpack Joyride: سه Mission هم‌زمان با ۱ تا ۳ ستاره که به سطح XP اضافه می‌شود. Sonic Dash: Mission mode. | هدف کوتاه روزانه، شکل‌گیری عادت، حس پیشرفت | مأموریت‌های تکراری یا طولانی که به «کار» تبدیل می‌شوند |
| **کاراکتر و Skin** | Subway Surfers: تا ۱۸ کاراکتر با حداکثر ۲ Outfit. Temple Run 2: کاراکترهای قابل بازکردن و کاراکترهای موقت مانند Usain Bolt. | مجموعه‌سازی، تنوع بصری، هویت بازیکن | کاراکترهای قوی‌تر که به Pay-to-win تبدیل می‌شوند |
| **Season / Battle Pass** | Subway Surfers: Season Hunt و رویدادهای فصلی. Battle pass عموماً دو مسیر رایگان و Premium دارد و از Dota 2 در سال ۲۰۱۳ سرچشمه گرفته است. | بازگشت برای تکمیل مسیر، درآمد قابل پیش‌بینی | پاداش‌های بی‌ارزش یا زمان‌بندی بیش از حد سخت‌گیرانه |
| **Daily Login و Streak** | الگوی رایج بازی‌های موبایلی؛ جزئیات دقیق رقبا [تأییدنشده] | Loss aversion: از دست دادن یک Streak حدوداً دو برابر یک پاداش هم‌اندازه آزاردهنده است | پاداش‌هایی که پس از یک غیبت کاملاً از بین می‌روند و انگیزه را می‌شکنند |
| **رویداد محدود (Limited-time Event)** | Subway Surfers: رویداد تولد بازی، Super Runner Challenge و Rivals Challenge. | کمیابی و فوریت | رویداد بدون محتوای واقعی |
| **Leaderboard و امکانات اجتماعی** | Sonic Dash: Leaderboard و اشتراک رتبه. Fun Run: مسابقه چندنفره هم‌زمان. الگوی «Crews» در Subway Surfers [تأییدنشده] | رقابت اجتماعی، حس تعلق | Leaderboard جهانی که بازیکن معمولی را ناامید می‌کند |
| **Achievement** | سیستم ستاره و سطح XP در Jetpack Joyride | بازخورد پیشرفت | Achievementهای پنهان و بی‌معنا |
| **Save Me / Revive** | Temple Run 2: پنجره کوتاه برای ادامه با Gem | ادامه در لحظه اوج، کاهش حس باخت | قیمت‌های صعودی که حس استثمار می‌دهد |
| **Progression Map و World** | نمونه مستندشده در رقبای این پژوهش [تأییدنشده] | حس سفر و پیشرفت داستانی | مناطقی که فقط ظاهرشان فرق می‌کند |

منابع ردیف‌ها: Subway Surfers ([Wikipedia](https://en.wikipedia.org/wiki/Subway_Surfers))، Jetpack Joyride ([Wikipedia](https://en.wikipedia.org/wiki/Jetpack_Joyride))، Sonic Dash ([Wikipedia](https://en.wikipedia.org/wiki/Sonic_Dash))، Temple Run 2 ([Wikipedia](https://en.wikipedia.org/wiki/Temple_Run_2))، Fun Run ([Wikipedia](https://en.wikipedia.org/wiki/Fun_Run_(video_game)))، Battle pass ([Wikipedia](https://en.wikipedia.org/wiki/Battle_pass))، Loss aversion ([Wikipedia](https://en.wikipedia.org/wiki/Loss_aversion)).

دو نکته تکمیلی:

- منتقدان سیستم سه‌مأموریتی Jetpack Joyride را دلیل اصلی حس «یک دست دیگر» دانسته‌اند ([Wikipedia، نقل از IGN](https://en.wikipedia.org/wiki/Jetpack_Joyride)).
- در بازار ایران هم الگوی گروه‌های اجتماعی سابقه دارد: بازی ایرانی پرسیتی امکان ساخت گروه («خاندان») و رقابت‌های گروهی روزانه را می‌دهد ([ویکی‌پدیای فارسی](https://fa.wikipedia.org/wiki/پرسیتی)). این یک الگوی بومی برای بخش اجتماعی «هفت‌خان» است.

### ۳.۱ پیشنهاد ساختار روزانه و فصلی برای «هفت‌خان» (طرح پیشنهادی)

- **هر روز:** سه Mission کوتاه (الگوی Jetpack Joyride) به‌علاوه یک Word-hunt روزانه با کلمات شاهنامه‌ای.
- **هر فصل (مثلاً چهار هفته):** یک «خان» به‌عنوان Season Hunt با مسیر رایگان و Premium؛ هفت خان به‌ترتیب هفت‌خانِ رستم.
- **هر هفته:** یک رویداد کوتاه با کاراکتر یا Skin موقت (الگوی کاراکترهای موقت Temple Run 2).
---

## ۴. طراحی Monetization برای «هفت‌خان»

### ۴.۱ جایگذاری‌های Rewarded video که بازیکن می‌پذیرد

- **Revive:** ادامه پس از مرگ با تماشای ویدیو. الگوی مرجع، «Save Me» در Temple Run 2 است که با Gem کار می‌کند و همان لحظه منوی خرید باز می‌شود ([Wikipedia](https://en.wikipedia.org/wiki/Temple_Run_2)، [ABC News](http://abcnews.com/blogs/technology/2013/01/app-of-the-week-temple-run-2)).
- **x2 Coins** در پایان دست و **Daily Bonus** رایگان روزانه.
- **آیتم رایگان:** مثلاً یک پر سیمرغ یا یک Gem روزانه در ازای تماشای ویدیو.
- Rewarded video پذیرفته‌ترین قالب تبلیغ است، چون بازیکن خودش انتخاب می‌کند و بالاترین eCPM را دارد ([AppAgent](https://www.appagent.com/blog/mobile-game-ad-monetization)). این قالب حدود ۶۲٪ درآمد تبلیغات را می‌سازد و نرخ تعامل آن ۴۵ تا ۶۰٪ گزارش شده است (ثانویه، نقل در [GameAnalytics](https://www.gameanalytics.com/blog/ad-arpdau-is-rising-2026)).
- در یک مطالعه قدیمی، کاربرانی که با Rewarded ads تعامل داشتند ۴.۵ برابر بیشتر احتمال خرید درون‌برنامه‌ای داشته‌اند؛ منبع تأکید می‌کند این رابط correlation است و causality نیست (مطالعه Tapjoy، نقل در [AppAgent](https://www.appagent.com/blog/mobile-game-ad-monetization)).

### ۴.۲ Interstitial

- Interstitial فقط در نقاط طبیعی توقف: پایان دست یا بازگشت به منو. هرگز در شروع Session و هرگز در میانه بازی ([AppAgent](https://www.appagent.com/blog/mobile-game-ad-monetization)).
- اولین تبلیغ را عقب بیندازید؛ ۱۰ تا ۱۵ دقیقه بازی یا رسیدن به یک Milestone مشخص نقطه شروع خوبی است، هرچند نقطه دقیق باید با تست پیدا شود ([AppAgent](https://www.appagent.com/blog/mobile-game-ad-monetization)).
- Frequency cap بگذارید و D1 و D7 را به‌عنوان محافظ نظارت کنید ([AppAgent](https://www.appagent.com/blog/mobile-game-ad-monetization)).
- حدود یک‌پنجم بازیکنان در یک نظرسنجی به‌خاطر تبلیغات بی‌کیفیت بازی را رها کرده‌اند (ثانویه، مطالعه Deloitte و Google AdMob در ۲۰۲۵، نقل در [AppAgent](https://www.appagent.com/blog/mobile-game-ad-monetization)).
- چون Sessionها کوتاه شده‌اند اما تعدادشان ثابت مانده، تعداد Impression بیشتر به تعداد باز شدن بازی وابسته است تا به طول هر Session ([GameAnalytics Blog](https://www.gameanalytics.com/blog/ad-arpdau-is-rising-2026)).

### ۴.۳ IAP و پرهیز از Pay-to-win

- هر هفت رقیب بررسی‌شده IAP دارند (جدول ۱.۲)، اما تبدیل به Payer فقط ۱.۶ تا ۲٪ است؛ پس Ads درآمد پایه و IAP لایه بالای آن است ([AppAgent](https://www.appagent.com/blog/mobile-game-ad-monetization)).
- یک بسته شروع ارزان، چند بسته Coin، گزینه حذف تبلیغات و بسته کاراکتر، الگوی رایج این ژانر است؛ قیمت دقیق بسته‌های رقبا در این پژوهش [تأییدنشده] است و باید مستقیماً از صفحه کافه‌بازار و Google Play خوانده شود.
- تراکنش معمول Whaleها حدود ۲۰ دلار است و بیش از نیمی از آنها هرگز خریدی بالای ۵۰ دلار انجام نمی‌دهند ([AppAgent](https://www.appagent.com/blog/mobile-game-retention-benchmarks)).
- کاراکترها و Power-upها باید Cosmetic یا جانبی (Side-grade) باشند تا Leaderboard عادلانه بماند؛ این یک توصیه طراحی است، نه عدد گزارش‌شده.

### ۴.۴ روند Hybrid-casual در ۲۰۲۴ تا ۲۰۲۶

- عناوین تبلیغ‌محور ۸۴٪ دانلودهای بازی‌های موبایلی را می‌سازند و سهم بازی‌هایی که Ads دارند از ۴۵٪ به ۵۶٪ رسیده است (ثانویه، نقل از Sensor Tower در [GameAnalytics](https://www.gameanalytics.com/blog/ad-arpdau-is-rising-2026)).
- حدود ۷۲٪ توسعه‌دهندگان Monetization ترکیبی را اتخاذ کرده‌اند یا برنامه اتخاذ دارند (ثانویه، نقل در همان منبع).
- درآمد IAP ژانر Hybrid-casual در ۲۰۲۵ حدود ۲۰٪ و در نیمه اول ۲۰۲۶ حدود ۲۳٪ رشد کرده و این تنها بخش Casual بوده که در هر دو دوره رشد درآمد داشته است (ثانویه، همان منبع).
- میانگین CPM بازی‌های موبایلی در ۲۰۲۵ از ۳.۶۳ به ۴.۳۴ دلار رسیده است (ثانویه، نقل از Adjust در همان منبع).

### ۴.۵ ملاحظات ویژه ایران

- تحریم‌ها دسترسی به فروشگاه‌های بین‌المللی و کارت اعتباری را محدود کرده است ([Wikipedia](https://en.wikipedia.org/wiki/Video_games_in_Iran))؛ بنابراین IAP باید از طریق کافه‌بازار و مایکت و Ads از شبکه‌های داخلی باشد.
- تپسل یک شبکه تبلیغاتی ایرانی است که تبلیغات ویدیویی، تبلیغات درون‌برنامه‌ای، تبلیغات نصب اپلیکیشن و جایگذاری در کافه‌بازار را ارائه می‌دهد ([tapsell.ir](https://tapsell.ir/)). قبل از انتخاب، سازگاری SDKهای شبکه‌های داخلی با بسته‌بندی WebView سه‌بعدی باید آزمایش شود (یادداشت مهندسی).

---

## ۵. استانداردهای UX و Accessibility

### ۵.۱ Onboarding

- Subway Surfers با یک ضربه روی صفحه شروع می‌شود و بلافاصله تعقیب آغاز می‌شود؛ بازیکن کنترل‌ها را در حین بازی یاد می‌گیرد ([Wikipedia](https://en.wikipedia.org/wiki/Subway_Surfers)).
- D1 ضعیف معمولاً نشانه مشکل Onboarding است ([AppAgent](https://www.appagent.com/blog/mobile-game-retention-benchmarks)).
- GameAnalytics FTUE بی‌اصطکاک، Tutorial روشن و پاداش زودهنگام را برای نگه‌داشتن بازیکن در روز اول توصیه می‌کند ([GameAnalytics](https://www.gameanalytics.com/reports/2025-mobile-gaming-benchmarks)).
- توصیه طراحی برای «هفت‌خان»: بازی در پنج ثانیه اول شروع شود، هر حرکت با یک مانع واقعی آموزش داده شود و اولین پاداش در دقیقه اول داده شود.

### ۵.۲ کنترل یک‌انگشتی

- Subway Surfers و Temple Run 2 با Swipe و Jetpack Joyride با One-touch کنترل می‌شوند ([Wikipedia – Subway Surfers](https://en.wikipedia.org/wiki/Subway_Surfers)، [Wikipedia – Jetpack Joyride](https://en.wikipedia.org/wiki/Jetpack_Joyride)).
- در یک آزمایش با بازی روی تبلت، میزان motion sickness در حالتی که دستگاه ثابت بود و کنترل فقط با لمس بود، بیشتر از حالتی بود که بازیکن دستگاه را برای کنترل حرکت می‌داد ([PubMed](https://pubmed.ncbi.nlm.nih.gov/24504199/)). این یافته یک نکته آزمایشگاهی است و به‌معنی الزام به کنترل ژیروسکوپی نیست.

### ۵.۳ هدف طول Session

- میانه طول Session در Benchmarks Hub سال ۲۰۲۶ حدود ۳.۱۴ دقیقه و در داده ۲۰۲۴ بین ۵ تا ۶ دقیقه بوده است؛ چارک بالای ۲۰۲۴ بین ۸ تا ۹ دقیقه ([GameAnalytics Blog](https://www.gameanalytics.com/blog/mobile-playtime-decline-session-length-not-frequency)، [گزارش ۲۰۲۵](https://www.gameanalytics.com/reports/2025-mobile-gaming-benchmarks)).
- تعداد Session روزانه حدود ۴ تا ۴.۵ است (همان منابع). هدف پیشنهادی: هر دست ۶۰ تا ۱۲۰ ثانیه در سطح مبتدی و بالای چهار Session در روز.

### ۵.۴ منحنی سختی و Flow

- Flow حالتی ذهنی است که در آن تعادل بین مهارت و چالش برقرار است ([Wikipedia – Flow](https://en.wikipedia.org/wiki/Flow_(psychology))).
- GameAnalytics گزارش می‌دهد ژانر Arcade بازیکن را در روز اول خوب نگه می‌دارد اما بلندمدت از دستش می‌دهد؛ این نشانه ضعف Pacing و پیشرفت است ([GameAnalytics](https://www.gameanalytics.com/reports/2025-mobile-gaming-benchmarks)).
- راهنمای Accessibility مایکروسافت چند سطح سختی، امکان تغییر سختی در هر لحظه بدون از دست رفتن پیشرفت و Assists تنظیم‌پذیر را توصیه می‌کند ([Microsoft XAG 108](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/108)).
- توصیه طراحی: افزایش تدریجی سرعت، شکستن ریتم با Power-up، و نرم‌کردن سختی پس از چند شکست پیاپی.

### ۵.۵ زمان بازی روزانه و Notification

- زمان بازی روزانه در خاورمیانه حدود ۲۳ دقیقه با ۴.۷۱ Session است ([GameAnalytics](https://www.gameanalytics.com/reports/2025-mobile-gaming-benchmarks)). یعنی بازگشت چندباره در روز الگوی طبیعی این بازار است.
- بنچمارک عمومی برای نرخ Opt-in یا اثر Notification پیدا نشد **[تأییدنشده]**. توصیه‌های زیر عمل خوب رایج است، نه عدد گزارش‌شده: Notification را به یک رویداد واقعی گره بزنید (ریست مأموریت روزانه، خطر شکستن Streak، پایان فصل)، تعداد آن را محدود کنید، مستقیم به پاداش لینک بدهید و نرخ Opt-in و Uninstall را بسنجید.

### ۵.۶ Motion sickness: شواهد و راهکارها

شواهد پژوهشی:

- در یک مطالعه با ۴۰ دانشجو، ۴۲ تا ۵۶٪ شرکت‌کنندگان هنگام بازی با یک بازی کنسولی معمولی دچار motion sickness شدند ([PubMed 18516842](https://pubmed.ncbi.nlm.nih.gov/18516842/)). در مطالعه‌ای دیگر این میزان ۶۷٪ بزرگسال و ۵۶٪ کودکان بود ([PubMed 22210118](https://pubmed.ncbi.nlm.nih.gov/22210118/)). این آزمایش‌ها بازی پیوسته تا ۵۰ دقیقه را اندازه‌گیری کردند؛ Sessionهای واقعی Runner کوتاه‌ترند، بنابراین بروز واقعی احتمالاً کمتر است (تفسیر ما).
- نوسان صحنه حول محورهای pitch، yaw یا roll، تهوع و نمره پرسشنامه بیماری را به‌طور معناداری بالا برد ([PubMed 11209825](https://pubmed.ncbi.nlm.nih.gov/11209825/)).
- قدرت vection با افزایش luminance contrast، روشنایی متوسط و spatial frequency محرک بیشتر می‌شود ([PubMed 34529107](https://pubmed.ncbi.nlm.nih.gov/34529107/)).
- sensory mismatch و حرکت درک‌شده از علل اصلی cybersickness هستند ([DOI](https://doi.org/10.1007/s10055-021-00513-6)).
- کنترل مهم است: کسانی که وسیله را هدایت می‌کردند کمتر از بینندگان منفعل motion sickness گزارش کردند ([PubMed 21604911](https://pubmed.ncbi.nlm.nih.gov/21604911/)).
- نوع محتوا، locomotion و مدت مواجهه بر بیماری اثر دارند ([PubMed 32300295](https://pubmed.ncbi.nlm.nih.gov/32300295/)).

راهکارها برای «هفت‌خان»:

| علت | راهکار مشخص در بازی |
|---|---|
| نوسان دوربین | دوربین را پشت سر رستم ثابت نگه دارید؛ Camera bob و roll را حذف یا با یک Toggle خاموش‌کردنی کنید |
| بافت پرکنتراست زمین | زمین را کم‌کنتراست و یکدست طراحی کنید؛ از کاشی‌ها و خطوط پرتکرار پرکنتراست که به سمت دوربین می‌آیند پرهیز کنید |
| تناقض حرکتی | همه نشانه‌های حرکت (زمین، اجسام کنار مسیر، آسمان) هم‌جهت و هم‌سرعت حرکت کنند؛ بافت‌های پس‌رونده‌ای که با حرکت اجسام نمی‌خوانند حذف شوند |
| پمپاژ FOV | FOV را ثابت نگه دارید؛ تغییر FOV برای حس سرعت را ظریف و قابل خاموش‌کردن کنید (پژوهش کاهش پویا FOV برای VR: [DOI](https://doi.org/10.1109/3dui.2016.7460053)) |
| کاهش کنترل بازیکن | بخش‌های خودکار (مثل پرواز با سیمرغ) ورودی بازیکن را حفظ کنند |
| مدت مواجهه | دست‌های کوتاه با وقفه طبیعی بین آنها |
| تنظیمات راحتی | گزینه Reduced motion (حذف Camera shake و افکت‌های سرعت) در منوی تنظیمات (دسته‌بندی راهکارها: [DOI](https://doi.org/10.3389/frvir.2023.1027552)) |
---

## ۶. استانداردهای فنی برای Runner سه‌بعدی موبایل

| موضوع | استاندارد یا داده مستند | منبع |
|---|---|---|
| Frame rate | برای ۶۰ فریم بر ثانیه هر فریم باید زیر ۱۶ میلی‌ثانیه رندر شود؛ برای ۹۰ فریم این پنجره ۱۱ میلی‌ثانیه است | [Android Developers](https://developer.android.com/topic/performance/vitals/render) |
| Frozen frame | فریمی که بیش از ۷۰۰ میلی‌ثانیه طول بکشد frozen محسوب می‌شود و جداگانه اندازه‌گیری می‌شود | همان منبع |
| هزینه CPU رندر | بیشترین سهم CPU رندر، هزینه فرستادن دستورهای رسم به GPU است؛ Draw callها و تغییر وضعیت GPU. Batching تعداد این دستورها را کم می‌کند | [Unity – Optimizing graphics performance](https://docs.unity3d.com/Manual/OptimizingGraphicsPerformance.html) |
| اولویت‌بندی بهینه‌سازی | قبل از هر تغییری پروفایل بگیرید؛ مشکل ممکن است از CPU یا GPU (مثلاً Fill rate) باشد و راه‌حل‌ها متفاوت‌اند | همان منبع |
| حجم نصب در Google Play | سقف دانلود Base module: ۵۰۰ مگابایت؛ بالای ۲۰۰ مگابایت برای کاربر با اینترنت همراه یک هشدار نمایش داده می‌شود؛ APKهای قدیمی حداکثر ۱۰۰ مگابایت | [Google Play Help](https://support.google.com/googleplay/android-developer/answer/9859372?hl=en) |
| حجم نصب در کافه‌بازار | حد رسمی از صفحه مستندات بازیابی نشد **[تأییدنشده]** | — |

توصیه‌های مهندسی (تخمین و عمل رایج، نه بنچمارک گزارش‌شده):

- **Frame rate:** هدف ۶۰ فریم با امکان سقف ۳۰ فریم روی دستگاه‌های ضعیف؛ هیچ فریمی نباید به ۷۰۰ میلی‌ثانیه برسد (آستانه frozen در اندروید).
- **Draw call و Triangle:** بودجه را با پروفایل روی یک دستگاه مرجع ارزان تعیین کنید. به‌عنوان نقطه شروع تخمینی: زیر ۱۰۰ Draw call و زیر ۱۵۰ هزار Triangle در هر فریم برای دستگاه ضعیف. این اعداد بنچمارک نیستند.
- **Texture:** اندازه‌های توان دو و فشرده‌سازی مخصوص GPU موبایل؛ برای دستگاه ضعیف حداکثر ۵۱۲×۵۱۲ برای بافت‌های محیطی (تخمین).
- **حجم نصب:** هدف زیر ۱۰۰ مگابایت، تا با سقف APKهای قدیمی Google Play هم سازگار بماند و در کافه‌بازار نیز محافظه‌کارانه باشد.
- **Offline-first:** تحریم‌ها دسترسی به سرویس‌های بین‌المللی را محدود کرده است ([Wikipedia](https://en.wikipedia.org/wiki/Video_games_in_Iran))؛ بازی باید بدون اینترنت اجرا شود، پیشرفت را محلی ذخیره کند و همگام‌سازی ابری اختیاری باشد.

---

## ۷. بازی‌های ایرانی موفق و بازی‌های شاهنامه‌ای

### ۷.۱ بازی‌های ایرانی

| بازی | دستاورد مستند | منبع |
|---|---|---|
| Quiz of Kings | بیش از ۹ میلیون دانلود در مایکت؛ بازی فکری پرسش‌وپاسخ | [Myket](https://myket.ir/app/co.palang.QuizOfKings) |
| شب‌های مافیا (آنلاین) | بیش از ۵ میلیون دانلود در مایکت | [Myket](https://myket.ir/app/com.filimo.mafia) |
| پرسیتی | بازی شهرسازی منتشرشده در کافه‌بازار در سال ۱۳۹۶ با بیش از ۳ میلیون ثبت‌نام؛ برنده جشنواره ایران‌ساخت؛ امکان گروه («خاندان») و رقابت‌های گروهی روزانه | [ویکی‌پدیای فارسی](https://fa.wikipedia.org/wiki/پرسیتی) |
| فروت کرفت | بازی کارتی آنلاین استودیو تاد (۱۳۹۳)؛ پرفروش‌ترین بازی موبایلی کافه‌بازار در سال ۱۳۹۳ | [ویکی‌پدیای فارسی](https://fa.wikipedia.org/wiki/فروت_کرفت) |
| تاراج | ۲۰۰ هزار دانلود در مایکت؛ بازی استراتژی آنلاین | [Myket](https://myket.ir/app/com.CoreeGame.ThousandThieves) |

اعداد مایکت فقط دانلود از همان فروشگاه را نشان می‌دهند و کل کاربران این بازی‌ها نیستند.

**آنچه این بازی‌ها درست انجام داده‌اند (تحلیل ما بر اساس ویژگی‌های مستندشده، نه گزارش منبع):**

1. **اجتماعی و آنلاین بودن:** شب‌های مافیا، فروت کرفت و تاراج آنلاین‌اند و پرسیتی رقابت گروهی روزانه دارد ([Myket](https://myket.ir/app/com.filimo.mafia)، [ویکی‌پدیای فارسی](https://fa.wikipedia.org/wiki/فروت_کرفت)، [ویکی‌پدیای فارسی](https://fa.wikipedia.org/wiki/پرسیتی)).
2. **انتشار در پلتفرم‌های داخلی و زبان فارسی:** همه این بازی‌ها در کافه‌بازار یا مایکت در دسترس‌اند.
3. **تناسب با بازار موبایل‌محور:** ۹۶٪ گیمرهای ایرانی با گوشی بازی می‌کنند ([Wikipedia](https://en.wikipedia.org/wiki/Video_games_in_Iran)).

### ۷.۲ بازی‌های مبتنی بر شاهنامه و اساطیر ایران

- **عصر پهلوانان (Age of Heroes):** بازی ایرانی سال ۲۰۰۹ ساخته مرکز صنایع مدرن؛ داستان آن از شاهنامه گرفته شده و درباره آتار، فرزند پیشاد و فرمانده سیستان، در نبرد با دیوان است. Ras Games و بنیاد ملی بازی‌های رایانه‌ای آن را با حمایت بنیاد فردوسی منتشر کردند و مجله emag آن را بهترین بازی ایرانی نامید ([Wikipedia](https://en.wikipedia.org/wiki/Age_of_Paladins)).
- **Prince of Persia:** مفاهیم شخصیت اصلی از اساطیر خاور نزدیک، از جمله هزارویک‌شب و شاهنامه، الهام گرفته شده است ([Wikipedia](https://en.wikipedia.org/wiki/Prince_(Prince_of_Persia))) **[محتوای این صفحه فقط از خلاصه جست‌وجوی Wikipedia دیده شد؛ متن کامل تأیید نشده]**.
- **Orient: A Hero's Heritage:** بازی مستقل مبتنی بر تاریخ ایران باستان و نمادهای شاهنامه **[تأییدنشده؛ صفحه مربوطه بازیابی نشد]**.

جمع‌بندی: هیچ Runner سه‌بعدی موبایلی شناخته‌شده‌ای بر اساس هفت‌خان رستم در این پژوهش پیدا نشد **[تأییدنشده به‌معنای نبود منبع، نه نبود بازی]**. این خلأ، فرصت تماتیک «هفت‌خان» است.

---

## ۸. منابع

**بنچمارک و Monetization**
- GameAnalytics، 2025 Mobile Gaming Benchmarks: https://www.gameanalytics.com/reports/2025-mobile-gaming-benchmarks
- GameAnalytics Blog، Mobile playtime per DAU is down: https://www.gameanalytics.com/blog/mobile-playtime-decline-session-length-not-frequency
- GameAnalytics Blog، Ad ARPDAU is rising: https://www.gameanalytics.com/blog/ad-arpdau-is-rising-2026
- AppAgent، Mobile Game Retention Benchmarks: https://www.appagent.com/blog/mobile-game-retention-benchmarks
- AppAgent، Mobile Game Ad Monetization: https://www.appagent.com/blog/mobile-game-ad-monetization

**رقبا**
- Wikipedia: Subway Surfers، Temple Run 2، Jetpack Joyride، Sonic Dash، Alto's Odyssey، Talking Tom Gold Run، Fun Run
- PocketGamer.biz، Subway Surfers hits 4bn downloads: https://www.pocketgamer.biz/subway-surfers-hits-4bn-downloads
- TIME، Temple Run Scampers Past One Billion Downloads: https://time.com/2822645/temple-run-one-billion-downloads
- Google Play listingهای هفت رقیب (جدول ۱.۲)
- سرنخ برای ادامه پژوهش: Deconstructor of Fun مقاله‌ای با عنوان «Monetizing an Infinite Runner» درباره Subway Surfers دارد که متن کامل آن در این پژوهش باز نشد: https://www.deconstructoroffun.com/search?q=subway+surfers

**Motion sickness**
- PubMed: 18516842، 22210118، 24504199، 21604911، 11209825، 34529107، 32300295
- DOI: 10.1109/3dui.2016.7460053؛ 10.1007/s00221-021-06214-5؛ 10.3389/frvir.2023.1027552؛ 10.1007/s10055-021-00513-6
- Microsoft XAG 108، Game difficulty options: https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/108

**فنی**
- Android Developers، Slow rendering: https://developer.android.com/topic/performance/vitals/render
- Google Play Help، App size limits: https://support.google.com/googleplay/android-developer/answer/9859372?hl=en
- Unity Manual، Optimizing graphics performance: https://docs.unity3d.com/Manual/OptimizingGraphicsPerformance.html

**ایران**
- Wikipedia، Video games in Iran: https://en.wikipedia.org/wiki/Video_games_in_Iran
- Cafe Bazaar، درباره بازار: https://cafebazaar.ir/about?l=fa
- ویکی‌پدیای فارسی: پرسیتی، فروت کرفت، صنعت بازی‌های ویدئویی
- Myket: Quiz of Kings، شب‌های مافیا، تاراج
- Tapsell: https://tapsell.ir/
