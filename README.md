# أطلس أفريقيا — Africa Atlas

> النسخة العربية أولًا، ثم الإنجليزية في القسم الثاني.

---

## 1. ما هذا

أطلس تفاعلي لأفريقيا على مستوى الدولة، مبني بالكامل من بيانات عامة نُزّلت فعليًا وقت البناء:
حدود الدول من Natural Earth، و12 مؤشرًا من البنك الدولي، وأسماء الدول
والعواصم والمدن بإحدى عشرة لغة من Wikidata.

**56 شكلًا** على الخريطة: الدول الأعضاء في الأمم المتحدة وعددها 54، مع الصحراء الغربية
وأرض الصومال (بلا قيم مؤشرات، لأنهما بلا سلاسل في البنك الدولي).

- **السكان:** 1,546,877,498 في 2025 (مجموع 54 دولة).
- **الناتج المحلي:** 3146 مليار دولار في 2025 (مجموع 52 دولة).
- **المساحة:** 29,988,372 كم² مقيسة من أشكال الحدود، مقابل 30,114,442 كم² من البنك الدولي.
- **تاريخ البيانات:** 2026-12-13 · **تاريخ البناء:** 2026-12-13.

## 2. كيف تشغّله

**أسرع طريقة:** افتح الملف `dist/africa-atlas.html` بالنقر المزدوج. ملف واحد مستقل
(حوالي 836 كيلوبايت) يحتوي البيانات والترجمات كلها داخله: بلا سيرفر، بلا إنترنت، بلا تثبيت.

**نسخة التطوير:**

```bash
node scripts/serve.mjs      # ثم افتح http://localhost:5173/
```

**إعادة البناء من المصادر:**

```bash
npm run fetch     # ينزّل كل الملفات العامة إلى data/raw/ ويسجّل رابط كل ملف وبصمته
npm run build     # يحوّلها إلى data/*.json و data/*.geojson
npm run verify    # 17 فحصًا على الأرقام والمصادر والترجمات
npm run bundle    # يبني dist/africa-atlas.html
```

أو الأمر الواحد `npm run all`. يتطلب Node 18 أو أحدث، وبلا أي حزمة خارجية (لا `npm install`،
لا CDN، لا خطوط من الإنترنت).

## 3. ما يعمل

- **خريطة 56 شكلًا** بحدود حقيقية من Natural Earth 1:50m، مع تكبير وتحريك بالسحب والعجلة، ومقياس رسم بالكيلومتر.
- **شبكة سداسية** بنمط ألعاب الحضارات، تُلوَّن بنفس متغير الخريطة.
- **12 متغير تلوين:** السكان، الكثافة، الناتج المحلي، الناتج للفرد، متوقع العمر، سكان الحضر، النمو، الكهرباء، الإنترنت، وفيات الأطفال، الغابات.
- **شريط زمني** للسكان: 1960 · 1970 · 1980 · 1990 · 2000 · 2010 · 2020 · 2025.
- **طبقات:** العواصم، المدن الكبرى، الموانئ، المطارات، الأنهار، البحيرات، الحدود، الأسماء، الشبكة السداسية.
- **لوحة تفاصيل** لكل دولة: بطاقات أرقام، جدول قيم مع سنة كل قيمة، رسم لسكان الدولة من 1960، ورسم للناتج للفرد، وروابط المصادر.
- **لوحة تفاصيل لكل نقطة** (عاصمة، مدينة، ميناء، مطار).
- **ترتيب الدول** في قائمة قابلة للنقر تحدّد الدولة على الخريطة.
- **بحث** يتقبّل اختلاف الهمزات والتاء المربوطة والتشكيل والحروف اللاتينية المشكولة.
- **جدول بيانات كامل** قابل للترتيب من أي عمود، مع صف إجماليات.
- **تصدير:** جدول الدول CSV، كل النقاط CSV، كل البيانات JSON (بترميز UTF-8 مع BOM ليفتح في Excel بعربية سليمة).
- **إحدى عشرة لغة** مع اتجاه RTL/LTR تلقائي، ومُحدِّد لغة، ولغة افتراضية قابلة للضبط وتُحفظ.
- **نافذة المصادر** داخل التطبيق: كل مصدر برابطه وترخيصه وتاريخه وحالته، وقائمة الفجوات، وجدول كل ملف منزّل ببصمة SHA-256.

## 4. اللغات

العربية، English، Français، Português، Español، Kiswahili، አማርኛ، Hausa، Yorùbá، isiZulu، Soomaali.

كل لغة في ملف مستقل سهل التصحيح: `src/i18n/<code>.json`، و154 مفتاحًا لكل لغة،
وبنية مسطّحة `"key": "text"`. لإصلاح صياغة: عدّل الملف، ثم `npm run bundle`.

**تنبيه مهم:** العربية والإنجليزية كُتبتا مع التطبيق. الترجمات التسع الأخرى (الفرنسية، البرتغالية،
الإسبانية، السواحيلية، الأمهرية، الهوسا، اليوروبا، الزولو، الصومالية) أُنتجت أثناء البناء **ولم يراجعها
متحدث أصلي**، وقد تحتوي على أخطاء في الصياغة أو المصطلح. لا تُعامَل كترجمات معتمدة. التنبيه نفسه
مكتوب داخل التطبيق في نافذة «عن الأطلس»، وكل لغة غير مراجعة معلَّمة بنجمة في قائمة اللغة الافتراضية.

أسماء الدول والعواصم والمدن مترجمة من تسميات Wikidata لكل لغة، وليست من معجم رسمي.

## 5. المصادر

كل رقم في التطبيق مأخوذ من أحد هذه الملفات، وقد نُزّل فعلًا في 2026-12-13:

| # | الطبقة | المصدر | الرابط | الترخيص | تاريخ البيانات |
|---|---|---|---|---|---|
| 1 | حدود الدول — Natural Earth 1:50m Admin 0 | Natural Earth | <https://www.naturalearthdata.com/downloads/50m-cultural-vectors/50m-admin-0-countries-2/> | Public domain (naturalearthdata.com/about/terms-of-use) | natural-earth-vector master (GitHub) |
| 2 | المدن والعواصم — Natural Earth 1:10m Populated Places | Natural Earth | <https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-populated-places/> | Public domain (naturalearthdata.com/about/terms-of-use) | natural-earth-vector master (GitHub) |
| 3 | الأنهار — Natural Earth 1:50m Rivers + Lake Centerlines | Natural Earth | <https://www.naturalearthdata.com/downloads/50m-physical-vectors/50m-rivers-lake-centerlines/> | Public domain (naturalearthdata.com/about/terms-of-use) | natural-earth-vector master (GitHub) |
| 4 | البحيرات — Natural Earth 1:50m Lakes | Natural Earth | <https://www.naturalearthdata.com/downloads/50m-physical-vectors/50m-lakes/> | Public domain (naturalearthdata.com/about/terms-of-use) | natural-earth-vector master (GitHub) |
| 5 | الموانئ — Natural Earth 1:10m Ports | Natural Earth | <https://www.naturalearthdata.com/downloads/10m-cultural-vectors/ports/> | Public domain (naturalearthdata.com/about/terms-of-use) | natural-earth-vector master (GitHub) |
| 6 | المطارات — Natural Earth 1:10m Airports | Natural Earth | <https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-airports/> | Public domain (naturalearthdata.com/about/terms-of-use) | natural-earth-vector master (GitHub) |
| 7 | Population, total | World Population Prospects, United Nations (UN) | <https://data.worldbank.org/indicator/SP.POP.TOTL> | CC BY 4.0 | 1960–2025 · World Bank API, last updated 2026-11-11 |
| 8 | Population density (people per sq. km of land area) | FAO population estimates, Food and Agriculture Organization of the United Nations (FAO), publisher: Food and Agriculture Organization of the United Nations (FAO) | <https://data.worldbank.org/indicator/EN.POP.DNST> | CC BY 4.0 | 1960–2025 · World Bank API, last updated 2026-11-11 |
| 9 | GDP (current US$) | Country official statistics, National Statistical Organizations and/or Central Banks | <https://data.worldbank.org/indicator/NY.GDP.MKTP.CD> | CC BY 4.0 | 1960–2025 · World Bank API, last updated 2026-11-11 |
| 10 | GDP per capita (current US$) | Country official statistics, National Statistical Organizations and/or Central Banks | <https://data.worldbank.org/indicator/NY.GDP.PCAP.CD> | CC BY 4.0 | 1960–2025 · World Bank API, last updated 2026-11-11 |
| 11 | Life expectancy at birth, total (years) | World Population Prospects, United Nations (UN) | <https://data.worldbank.org/indicator/SP.DYN.LE00.IN> | CC BY 4.0 | 1960–2025 · World Bank API, last updated 2026-11-11 |
| 12 | Urban population (% of total population) | World Urbanization Prospects, United Nations (UN) | <https://data.worldbank.org/indicator/SP.URB.TOTL.IN.ZS> | CC BY 4.0 | 1960–2025 · World Bank API, last updated 2026-11-11 |
| 13 | Population growth (annual %) | World Population Prospects, United Nations (UN), note: Derived from total population, publisher: UN Population Division | <https://data.worldbank.org/indicator/SP.POP.GROW> | CC BY 4.0 | 1960–2025 · World Bank API, last updated 2026-11-11 |
| 14 | Access to electricity (% of population) | SDG 7.1.1 Electrification Dataset, World Bank (WB) | <https://data.worldbank.org/indicator/EG.ELC.ACCS.ZS> | CC BY 4.0 | 1960–2025 · World Bank API, last updated 2026-11-11 |
| 15 | Individuals using the Internet (% of population) | World Telecommunication/ICT Indicators Database, International Telecommunication Union (ITU) | <https://data.worldbank.org/indicator/IT.NET.USER.ZS> | CC BY 4.0 | 1960–2025 · World Bank API, last updated 2026-11-11 |
| 16 | Mortality rate, under-5 (per 1,000 live births) | UN Inter-agency Group for Child Mortality Estimation, UN Children's Fund (UNICEF) | <https://data.worldbank.org/indicator/SH.DYN.MORT> | CC BY 4.0 | 1960–2025 · World Bank API, last updated 2026-11-11 |
| 17 | Forest area (% of land area) | FAOSTAT, Food and Agriculture Organization of the United Nations (FAO) | <https://data.worldbank.org/indicator/AG.LND.FRST.ZS> | CC BY 4.0 | 1960–2025 · World Bank API, last updated 2026-11-11 |
| 18 | Surface area (sq. km) | FAO electronic files and web site, Food and Agriculture Organization of the United Nations (FAO), publisher: Food and Agriculture Organization of the United Nations (FAO) | <https://data.worldbank.org/indicator/AG.SRF.TOTL.K2> | CC BY 4.0 | 1960–2025 · World Bank API, last updated 2026-11-11 |
| 19 | أسماء الدول والعواصم — Wikidata | Wikidata (Wikimedia Foundation) | <https://query.wikidata.org/> | CC0 1.0 | queried at build time |

كل ملف منزّل مع بصمته في `data/raw/manifest.json`، ومعروض داخل التطبيق:

| الملف | الرابط | بايت | SHA-256 |
|---|---|---|---|
| `ne_50m_admin_0_countries.geojson` | <https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson> | 3083490 | `3e458fc036ad0a66…` |
| `ne_10m_populated_places.geojson` | <https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_populated_places.geojson> | 19359003 | `9b8e3de09048ef00…` |
| `ne_50m_rivers_lake_centerlines.geojson` | <https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_rivers_lake_centerlines.geojson> | 827318 | `f286e0ce978fde99…` |
| `ne_50m_lakes.geojson` | <https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_lakes.geojson> | 876018 | `d350b75978b26fe8…` |
| `ne_10m_ports.geojson` | <https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_ports.geojson> | 279075 | `c5a5028f5187a5e1…` |
| `ne_10m_airports.geojson` | <https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_airports.geojson> | 1217477 | `28892a892f670f1c…` |
| `worldbank/SP.POP.TOTL.json` | <https://api.worldbank.org/v2/country/AGO;BDI;BEN;BFA;BWA;CAF;CIV;CMR;COD;COG;COM;CPV;DJI;DZA;EGY;ERI;ETH;GAB;GHA;GIN;GMB;GNB;GNQ;KEN;LBR;LBY;LSO;MAR;MDG;MLI;MOZ;MRT;MUS;MWI;NAM;NER;NGA;RWA;SDN;SEN;SLE;SOM;SSD;STP;SWZ;SYC;TCD;TGO;TUN;TZA;UGA;ZAF;ZMB;ZWE/indicator/SP.POP.TOTL?format=json&per_page=20000&date=1960:2025> | 702658 | `9ea2e98bd3cc260e…` |
| `worldbank/EN.POP.DNST.json` | <https://api.worldbank.org/v2/country/AGO;BDI;BEN;BFA;BWA;CAF;CIV;CMR;COD;COG;COM;CPV;DJI;DZA;EGY;ERI;ETH;GAB;GHA;GIN;GMB;GNB;GNQ;KEN;LBR;LBY;LSO;MAR;MDG;MLI;MOZ;MRT;MUS;MWI;NAM;NER;NGA;RWA;SDN;SEN;SLE;SOM;SSD;STP;SWZ;SYC;TCD;TGO;TUN;TZA;UGA;ZAF;ZMB;ZWE/indicator/EN.POP.DNST?format=json&per_page=20000&date=1960:2025> | 851196 | `d5d29d7f963e6796…` |
| `worldbank/NY.GDP.MKTP.CD.json` | <https://api.worldbank.org/v2/country/AGO;BDI;BEN;BFA;BWA;CAF;CIV;CMR;COD;COG;COM;CPV;DJI;DZA;EGY;ERI;ETH;GAB;GHA;GIN;GMB;GNB;GNQ;KEN;LBR;LBY;LSO;MAR;MDG;MLI;MOZ;MRT;MUS;MWI;NAM;NER;NGA;RWA;SDN;SEN;SLE;SOM;SSD;STP;SWZ;SYC;TCD;TGO;TUN;TZA;UGA;ZAF;ZMB;ZWE/indicator/NY.GDP.MKTP.CD?format=json&per_page=20000&date=1960:2025> | 739865 | `0ee7b0b5fc8988e2…` |
| `worldbank/NY.GDP.PCAP.CD.json` | <https://api.worldbank.org/v2/country/AGO;BDI;BEN;BFA;BWA;CAF;CIV;CMR;COD;COG;COM;CPV;DJI;DZA;EGY;ERI;ETH;GAB;GHA;GIN;GMB;GNB;GNQ;KEN;LBR;LBY;LSO;MAR;MDG;MLI;MOZ;MRT;MUS;MWI;NAM;NER;NGA;RWA;SDN;SEN;SLE;SOM;SSD;STP;SWZ;SYC;TCD;TGO;TUN;TZA;UGA;ZAF;ZMB;ZWE/indicator/NY.GDP.PCAP.CD?format=json&per_page=20000&date=1960:2025> | 779795 | `f5d18af066c11f9b…` |
| `worldbank/SP.DYN.LE00.IN.json` | <https://api.worldbank.org/v2/country/AGO;BDI;BEN;BFA;BWA;CAF;CIV;CMR;COD;COG;COM;CPV;DJI;DZA;EGY;ERI;ETH;GAB;GHA;GIN;GMB;GNB;GNQ;KEN;LBR;LBY;LSO;MAR;MDG;MLI;MOZ;MRT;MUS;MWI;NAM;NER;NGA;RWA;SDN;SEN;SLE;SOM;SSD;STP;SWZ;SYC;TCD;TGO;TUN;TZA;UGA;ZAF;ZMB;ZWE/indicator/SP.DYN.LE00.IN?format=json&per_page=20000&date=1960:2025> | 788252 | `fb703fe58b7ef393…` |
| `worldbank/SP.URB.TOTL.IN.ZS.json` | <https://api.worldbank.org/v2/country/AGO;BDI;BEN;BFA;BWA;CAF;CIV;CMR;COD;COG;COM;CPV;DJI;DZA;EGY;ERI;ETH;GAB;GHA;GIN;GMB;GNB;GNQ;KEN;LBR;LBY;LSO;MAR;MDG;MLI;MOZ;MRT;MUS;MWI;NAM;NER;NGA;RWA;SDN;SEN;SLE;SOM;SSD;STP;SWZ;SYC;TCD;TGO;TUN;TZA;UGA;ZAF;ZMB;ZWE/indicator/SP.URB.TOTL.IN.ZS?format=json&per_page=20000&date=1960:2025> | 836837 | `a13d262463644842…` |
| `worldbank/SP.POP.GROW.json` | <https://api.worldbank.org/v2/country/AGO;BDI;BEN;BFA;BWA;CAF;CIV;CMR;COD;COG;COM;CPV;DJI;DZA;EGY;ERI;ETH;GAB;GHA;GIN;GMB;GNB;GNQ;KEN;LBR;LBY;LSO;MAR;MDG;MLI;MOZ;MRT;MUS;MWI;NAM;NER;NGA;RWA;SDN;SEN;SLE;SOM;SSD;STP;SWZ;SYC;TCD;TGO;TUN;TZA;UGA;ZAF;ZMB;ZWE/indicator/SP.POP.GROW?format=json&per_page=20000&date=1960:2025> | 772479 | `8d1324ff41cad94f…` |
| `worldbank/EG.ELC.ACCS.ZS.json` | <https://api.worldbank.org/v2/country/AGO;BDI;BEN;BFA;BWA;CAF;CIV;CMR;COD;COG;COM;CPV;DJI;DZA;EGY;ERI;ETH;GAB;GHA;GIN;GMB;GNB;GNQ;KEN;LBR;LBY;LSO;MAR;MDG;MLI;MOZ;MRT;MUS;MWI;NAM;NER;NGA;RWA;SDN;SEN;SLE;SOM;SSD;STP;SWZ;SYC;TCD;TGO;TUN;TZA;UGA;ZAF;ZMB;ZWE/indicator/EG.ELC.ACCS.ZS?format=json&per_page=20000&date=1960:2025> | 781699 | `46dd3ac33f697a14…` |
| `worldbank/IT.NET.USER.ZS.json` | <https://api.worldbank.org/v2/country/AGO;BDI;BEN;BFA;BWA;CAF;CIV;CMR;COD;COG;COM;CPV;DJI;DZA;EGY;ERI;ETH;GAB;GHA;GIN;GMB;GNB;GNQ;KEN;LBR;LBY;LSO;MAR;MDG;MLI;MOZ;MRT;MUS;MWI;NAM;NER;NGA;RWA;SDN;SEN;SLE;SOM;SSD;STP;SWZ;SYC;TCD;TGO;TUN;TZA;UGA;ZAF;ZMB;ZWE/indicator/IT.NET.USER.ZS?format=json&per_page=20000&date=1960:2025> | 821414 | `a64e40202b923b87…` |
| `worldbank/SH.DYN.MORT.json` | <https://api.worldbank.org/v2/country/AGO;BDI;BEN;BFA;BWA;CAF;CIV;CMR;COD;COG;COM;CPV;DJI;DZA;EGY;ERI;ETH;GAB;GHA;GIN;GMB;GNB;GNQ;KEN;LBR;LBY;LSO;MAR;MDG;MLI;MOZ;MRT;MUS;MWI;NAM;NER;NGA;RWA;SDN;SEN;SLE;SOM;SSD;STP;SWZ;SYC;TCD;TGO;TUN;TZA;UGA;ZAF;ZMB;ZWE/indicator/SH.DYN.MORT?format=json&per_page=20000&date=1960:2025> | 799479 | `66f5ce6c83cbe343…` |
| `worldbank/AG.LND.FRST.ZS.json` | <https://api.worldbank.org/v2/country/AGO;BDI;BEN;BFA;BWA;CAF;CIV;CMR;COD;COG;COM;CPV;DJI;DZA;EGY;ERI;ETH;GAB;GHA;GIN;GMB;GNB;GNQ;KEN;LBR;LBY;LSO;MAR;MDG;MLI;MOZ;MRT;MUS;MWI;NAM;NER;NGA;RWA;SDN;SEN;SLE;SOM;SSD;STP;SWZ;SYC;TCD;TGO;TUN;TZA;UGA;ZAF;ZMB;ZWE/indicator/AG.LND.FRST.ZS?format=json&per_page=20000&date=1960:2025> | 762906 | `572023caed121bf8…` |
| `worldbank/AG.SRF.TOTL.K2.json` | <https://api.worldbank.org/v2/country/AGO;BDI;BEN;BFA;BWA;CAF;CIV;CMR;COD;COG;COM;CPV;DJI;DZA;EGY;ERI;ETH;GAB;GHA;GIN;GMB;GNB;GNQ;KEN;LBR;LBY;LSO;MAR;MDG;MLI;MOZ;MRT;MUS;MWI;NAM;NER;NGA;RWA;SDN;SEN;SLE;SOM;SSD;STP;SWZ;SYC;TCD;TGO;TUN;TZA;UGA;ZAF;ZMB;ZWE/indicator/AG.SRF.TOTL.K2?format=json&per_page=20000&date=1960:2025> | 722352 | `f543097ab231f86a…` |
| `worldbank/meta-SP.POP.TOTL.json` | <https://api.worldbank.org/v2/indicator/SP.POP.TOTL?format=json> | 1099 | `2f8491efc00bf2c0…` |
| `worldbank/meta-EN.POP.DNST.json` | <https://api.worldbank.org/v2/indicator/EN.POP.DNST?format=json> | 1134 | `c5df1b392124d911…` |
| `worldbank/meta-NY.GDP.MKTP.CD.json` | <https://api.worldbank.org/v2/indicator/NY.GDP.MKTP.CD?format=json> | 938 | `51cec1e144a5bad8…` |
| `worldbank/meta-NY.GDP.PCAP.CD.json` | <https://api.worldbank.org/v2/indicator/NY.GDP.PCAP.CD?format=json> | 1044 | `96520c3a22b1f9da…` |
| `worldbank/meta-SP.DYN.LE00.IN.json` | <https://api.worldbank.org/v2/indicator/SP.DYN.LE00.IN?format=json> | 969 | `a39cb6fddfbbb953…` |
| `worldbank/meta-SP.URB.TOTL.IN.ZS.json` | <https://api.worldbank.org/v2/indicator/SP.URB.TOTL.IN.ZS?format=json> | 719 | `ada77d666a1469f6…` |
| `worldbank/meta-SP.POP.GROW.json` | <https://api.worldbank.org/v2/indicator/SP.POP.GROW?format=json> | 1081 | `410c9806e450f676…` |
| `worldbank/meta-EG.ELC.ACCS.ZS.json` | <https://api.worldbank.org/v2/indicator/EG.ELC.ACCS.ZS?format=json> | 812 | `b97baf3b8af89e75…` |
| `worldbank/meta-IT.NET.USER.ZS.json` | <https://api.worldbank.org/v2/indicator/IT.NET.USER.ZS?format=json> | 629 | `6e6fc76f94bda17b…` |
| `worldbank/meta-SH.DYN.MORT.json` | <https://api.worldbank.org/v2/indicator/SH.DYN.MORT?format=json> | 1099 | `d6b4f172d2c2b361…` |
| `worldbank/meta-AG.LND.FRST.ZS.json` | <https://api.worldbank.org/v2/indicator/AG.LND.FRST.ZS?format=json> | 879 | `706587ee22b05b93…` |
| `worldbank/meta-AG.SRF.TOTL.K2.json` | <https://api.worldbank.org/v2/indicator/AG.SRF.TOTL.K2?format=json> | 596 | `0b359a437f7bc650…` |
| `wikidata/country-labels.json` | <https://query.wikidata.org/sparql> | 164192 | `75134a47e709f572…` |
| `wikidata/capital-labels.json` | <https://query.wikidata.org/sparql> | 233994 | `1347850079f3fda9…` |
| `wikidata/city-labels.json` | <https://query.wikidata.org/sparql> | 337707 | `9cac3dc5eae155f6…` |
| `wikidata/territory-labels.json` | <https://query.wikidata.org/sparql> | 6892 | `0bc3529153c425a5…` |

## 6. ما لم نتحقق منه (الفجوات)

هذه القائمة نفسها معروضة داخل التطبيق في نافذة «المصادر والتحقق»:

1. تُرسم الخريطة 56 شكلًا: الدول الأعضاء في الأمم المتحدة وعددها 54، مع الصحراء الغربية وأرض الصومال. الصحراء الغربية وأرض الصومال ليس لهما سلاسل في البنك الدولي، فتُرسمان بلا قيم مؤشرات.
2. الأطلس على مستوى الدولة فقط: لا توجد بيانات على مستوى المحافظات، لأنه لا توجد قاعدة بيانات عامة واحدة متسقة تغطي الدول الـ54.
3. لكل قيمة سنتها. أحدث سنة تختلف حسب المؤشر وحسب الدولة، فقد تعرض دولتان متجاورتان سنتين مختلفتين.
4. إجمالي الناتج المحلي للقارة يجمع الدول التي أبلغت عن قيمة في تلك السنة فقط، فهو حد أدنى وليس إجمالًا كاملًا.
5. تُعرض مساحتان: المقيسة من شكل الحدود، ومساحة سطح البنك الدولي. تختلفان حين تشمل المساحة الرسمية مياهًا أو جزرًا بعيدة.
6. سكان المدن هو POP_MAX في Natural Earth، أي أقصى رقم عبر سنوات مصادره، وليس رقم تعداد لسنة محددة.
7. الموانئ والمطارات من طبقات Natural Earth النقطية: المرافق الصغيرة والخاصة والجديدة ليست كلها موجودة.
8. أسماء الدول والعواصم والمدن بالإحدى عشرة لغة مأخوذة من تسميات Wikidata، وليست من معجم رسمي.
9. الكثافة السكانية هي رقم البنك الدولي (نسمة لكل كم² من مساحة الأرض)، فلا تطابق السكان مقسومًا على مساحة الحدود المعروضة هنا.
10. الترجمات التسع بخلاف العربية والإنجليزية لم يراجعها متحدثون أصليون.

## 7. الفحص

`npm run verify` يشغّل 19 فحصًا، منها: وجود كل الدول الأعضاء الـ54، واسم كل دولة في اللغات الإحدى عشرة،
ومطابقة إجمالي السكان وإجمالي الناتج لمجموع الدول التي أبلغت، وتقارب مساحة الشكل مع مساحة البنك الدولي،
ووجود كل نقطة داخل دولة، ووجود بصمة SHA-256 لكل ملف، وتطابق مفاتيح ملفات الترجمة.

**صورة التطبيق:** `docs/screenshot.png` (مولّدة بـ `npm run shot` من الملف النهائي نفسه).

## 8. نسخة أندرويد (APK)

التطبيق غلاف WebView رقيق حول ملف الأطلس نفسه: صفحة `assets/atlas.html` داخل الحزمة، و`MainActivity`
بسيطة، و**بلا أي صلاحية في البيان** (لا `INTERNET` أصلًا، فالادعاء بأنه يعمل بلا إنترنت بنيوي لا وعد فقط).
ملء الشاشة، وزر الرجوع في النظام يغلق النافذة المفتوحة أو يلغي التحديد أولًا ثم يخرج من التطبيق.

- الملف: `africa-atlas.apk` — **285 كيلوبايت**، منشور في مجلد Drive باسم «أطلس أفريقيا» وليس داخل المستودع:
  https://drive.google.com/drive/folders/1TH1sbKEQUmPiOw5LyWzm8owws-i14pi0
- الصلاحيات: **لا شيء**.
- `minSdk 21` و`targetSdk 34`، الحزمة `com.younus.africaatlas`.
- البناء من المصدر: `cd android && ANDROID_HOME=~/android ./build.sh` (aapt2 + javac + d8 + apksigner، بلا Gradle).
- موقّع بمفتاح تطوير ذاتي (`android/debug.keystore`) — يصلح للتجربة والتوزيع المباشر، وليس للنشر على Google Play.


---

## English

### What this is

A country-level interactive atlas of Africa, built entirely from public data that the build
scripts actually downloaded: Natural Earth boundaries, 12 World Bank indicators,
and country, capital and city names in eleven languages from Wikidata.

**56 shapes**: the 54 African member states of the United Nations, plus Western Sahara and
Somaliland (drawn without indicator values, because neither has a World Bank series).

- **Population:** 1,546,877,498 in 2025 (sum of 54 countries).
- **GDP:** $3146B in 2025 (sum of 52 countries).
- **Area:** 29,988,372 km² measured from the drawn boundaries, against 30,114,442 km² from the World Bank.
- **Data fetched:** 2026-12-13 · **Built:** 2026-12-13.

### Run it

Fastest: open `dist/africa-atlas.html` by double-clicking. One self-contained file (about 836 KB)
with the data and all translations inlined: no server, no network, no install.

Development copy: `node scripts/serve.mjs`, then http://localhost:5173/.

Rebuild from the sources: `npm run fetch && npm run build && npm run verify && npm run bundle`
(or `npm run all`). Node 18 or newer, no external packages at all.

### What it does

- A 56-shape map drawn from Natural Earth 1:50m boundaries, with drag and wheel zoom and a kilometre scale bar.
- A hex grid in the Civilisation style, coloured by the same variable as the map.
- 12 choropleth variables: population, density, GDP, GDP per capita, life expectancy, urban population, growth, electricity access, internet users, under-5 mortality, forest area.
- A population time strip: 1960 · 1970 · 1980 · 1990 · 2000 · 2010 · 2020 · 2025.
- Layers: capitals, major cities, ports, airports, rivers, lakes, borders, names, hex grid.
- A per-country panel: figure tiles, a value table with the year of every value, a population chart from 1960, a GDP-per-capita chart, and source chips.
- A panel for every point (capital, city, port, airport).
- A ranked country list that selects a country on the map.
- Search that tolerates Arabic spelling variants and Latin accents.
- A sortable data table with a totals row.
- Exports: countries CSV, all points CSV, all data JSON (UTF-8 with BOM so Excel opens Arabic correctly).
- Eleven languages with automatic RTL/LTR, a language picker, and a configurable, persisted default language.
- A sources dialog listing every source with its URL, licence, vintage and status, the explicit gap list, and every fetched file with its SHA-256.

### Languages

Arabic, English, French, Portuguese, Spanish, Swahili, Amharic, Hausa, Yoruba, Zulu, Somali.
One file per language at `src/i18n/<code>.json`, 154 keys each, flat `"key": "text"`.
Edit the file, then `npm run bundle`.

**Important:** Arabic and English were written with the app. The other nine translations were produced
during the build and **have not been reviewed by a native speaker**; they may contain wording or
terminology errors and should not be treated as authoritative. The same warning appears in the app's
About dialog, and every unreviewed language is marked with an asterisk in the default-language picker.
Country, capital and city names come from Wikidata labels, not from an official gazetteer.

### Sources

| # | Layer | Source | URL | Licence | Vintage |
|---|---|---|---|---|---|
| 1 | Country boundaries — Natural Earth 1:50m Admin 0 | Natural Earth | <https://www.naturalearthdata.com/downloads/50m-cultural-vectors/50m-admin-0-countries-2/> | Public domain (naturalearthdata.com/about/terms-of-use) | natural-earth-vector master (GitHub) |
| 2 | Cities and capitals — Natural Earth 1:10m Populated Places | Natural Earth | <https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-populated-places/> | Public domain (naturalearthdata.com/about/terms-of-use) | natural-earth-vector master (GitHub) |
| 3 | Rivers — Natural Earth 1:50m Rivers + Lake Centerlines | Natural Earth | <https://www.naturalearthdata.com/downloads/50m-physical-vectors/50m-rivers-lake-centerlines/> | Public domain (naturalearthdata.com/about/terms-of-use) | natural-earth-vector master (GitHub) |
| 4 | Lakes — Natural Earth 1:50m Lakes | Natural Earth | <https://www.naturalearthdata.com/downloads/50m-physical-vectors/50m-lakes/> | Public domain (naturalearthdata.com/about/terms-of-use) | natural-earth-vector master (GitHub) |
| 5 | Ports — Natural Earth 1:10m Ports | Natural Earth | <https://www.naturalearthdata.com/downloads/10m-cultural-vectors/ports/> | Public domain (naturalearthdata.com/about/terms-of-use) | natural-earth-vector master (GitHub) |
| 6 | Airports — Natural Earth 1:10m Airports | Natural Earth | <https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-airports/> | Public domain (naturalearthdata.com/about/terms-of-use) | natural-earth-vector master (GitHub) |
| 7 | Population, total | World Population Prospects, United Nations (UN) | <https://data.worldbank.org/indicator/SP.POP.TOTL> | CC BY 4.0 | 1960–2025 · World Bank API, last updated 2026-11-11 |
| 8 | Population density (people per sq. km of land area) | FAO population estimates, Food and Agriculture Organization of the United Nations (FAO), publisher: Food and Agriculture Organization of the United Nations (FAO) | <https://data.worldbank.org/indicator/EN.POP.DNST> | CC BY 4.0 | 1960–2025 · World Bank API, last updated 2026-11-11 |
| 9 | GDP (current US$) | Country official statistics, National Statistical Organizations and/or Central Banks | <https://data.worldbank.org/indicator/NY.GDP.MKTP.CD> | CC BY 4.0 | 1960–2025 · World Bank API, last updated 2026-11-11 |
| 10 | GDP per capita (current US$) | Country official statistics, National Statistical Organizations and/or Central Banks | <https://data.worldbank.org/indicator/NY.GDP.PCAP.CD> | CC BY 4.0 | 1960–2025 · World Bank API, last updated 2026-11-11 |
| 11 | Life expectancy at birth, total (years) | World Population Prospects, United Nations (UN) | <https://data.worldbank.org/indicator/SP.DYN.LE00.IN> | CC BY 4.0 | 1960–2025 · World Bank API, last updated 2026-11-11 |
| 12 | Urban population (% of total population) | World Urbanization Prospects, United Nations (UN) | <https://data.worldbank.org/indicator/SP.URB.TOTL.IN.ZS> | CC BY 4.0 | 1960–2025 · World Bank API, last updated 2026-11-11 |
| 13 | Population growth (annual %) | World Population Prospects, United Nations (UN), note: Derived from total population, publisher: UN Population Division | <https://data.worldbank.org/indicator/SP.POP.GROW> | CC BY 4.0 | 1960–2025 · World Bank API, last updated 2026-11-11 |
| 14 | Access to electricity (% of population) | SDG 7.1.1 Electrification Dataset, World Bank (WB) | <https://data.worldbank.org/indicator/EG.ELC.ACCS.ZS> | CC BY 4.0 | 1960–2025 · World Bank API, last updated 2026-11-11 |
| 15 | Individuals using the Internet (% of population) | World Telecommunication/ICT Indicators Database, International Telecommunication Union (ITU) | <https://data.worldbank.org/indicator/IT.NET.USER.ZS> | CC BY 4.0 | 1960–2025 · World Bank API, last updated 2026-11-11 |
| 16 | Mortality rate, under-5 (per 1,000 live births) | UN Inter-agency Group for Child Mortality Estimation, UN Children's Fund (UNICEF) | <https://data.worldbank.org/indicator/SH.DYN.MORT> | CC BY 4.0 | 1960–2025 · World Bank API, last updated 2026-11-11 |
| 17 | Forest area (% of land area) | FAOSTAT, Food and Agriculture Organization of the United Nations (FAO) | <https://data.worldbank.org/indicator/AG.LND.FRST.ZS> | CC BY 4.0 | 1960–2025 · World Bank API, last updated 2026-11-11 |
| 18 | Surface area (sq. km) | FAO electronic files and web site, Food and Agriculture Organization of the United Nations (FAO), publisher: Food and Agriculture Organization of the United Nations (FAO) | <https://data.worldbank.org/indicator/AG.SRF.TOTL.K2> | CC BY 4.0 | 1960–2025 · World Bank API, last updated 2026-11-11 |
| 19 | Country and capital names — Wikidata | Wikidata (Wikimedia Foundation) | <https://query.wikidata.org/> | CC0 1.0 | queried at build time |

Every fetched file, with its hash, is recorded in `data/raw/manifest.json` and shown in the app:

| File | URL | Bytes | SHA-256 |
|---|---|---|---|
| `ne_50m_admin_0_countries.geojson` | <https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson> | 3083490 | `3e458fc036ad0a66…` |
| `ne_10m_populated_places.geojson` | <https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_populated_places.geojson> | 19359003 | `9b8e3de09048ef00…` |
| `ne_50m_rivers_lake_centerlines.geojson` | <https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_rivers_lake_centerlines.geojson> | 827318 | `f286e0ce978fde99…` |
| `ne_50m_lakes.geojson` | <https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_lakes.geojson> | 876018 | `d350b75978b26fe8…` |
| `ne_10m_ports.geojson` | <https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_ports.geojson> | 279075 | `c5a5028f5187a5e1…` |
| `ne_10m_airports.geojson` | <https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_airports.geojson> | 1217477 | `28892a892f670f1c…` |
| `worldbank/SP.POP.TOTL.json` | <https://api.worldbank.org/v2/country/AGO;BDI;BEN;BFA;BWA;CAF;CIV;CMR;COD;COG;COM;CPV;DJI;DZA;EGY;ERI;ETH;GAB;GHA;GIN;GMB;GNB;GNQ;KEN;LBR;LBY;LSO;MAR;MDG;MLI;MOZ;MRT;MUS;MWI;NAM;NER;NGA;RWA;SDN;SEN;SLE;SOM;SSD;STP;SWZ;SYC;TCD;TGO;TUN;TZA;UGA;ZAF;ZMB;ZWE/indicator/SP.POP.TOTL?format=json&per_page=20000&date=1960:2025> | 702658 | `9ea2e98bd3cc260e…` |
| `worldbank/EN.POP.DNST.json` | <https://api.worldbank.org/v2/country/AGO;BDI;BEN;BFA;BWA;CAF;CIV;CMR;COD;COG;COM;CPV;DJI;DZA;EGY;ERI;ETH;GAB;GHA;GIN;GMB;GNB;GNQ;KEN;LBR;LBY;LSO;MAR;MDG;MLI;MOZ;MRT;MUS;MWI;NAM;NER;NGA;RWA;SDN;SEN;SLE;SOM;SSD;STP;SWZ;SYC;TCD;TGO;TUN;TZA;UGA;ZAF;ZMB;ZWE/indicator/EN.POP.DNST?format=json&per_page=20000&date=1960:2025> | 851196 | `d5d29d7f963e6796…` |
| `worldbank/NY.GDP.MKTP.CD.json` | <https://api.worldbank.org/v2/country/AGO;BDI;BEN;BFA;BWA;CAF;CIV;CMR;COD;COG;COM;CPV;DJI;DZA;EGY;ERI;ETH;GAB;GHA;GIN;GMB;GNB;GNQ;KEN;LBR;LBY;LSO;MAR;MDG;MLI;MOZ;MRT;MUS;MWI;NAM;NER;NGA;RWA;SDN;SEN;SLE;SOM;SSD;STP;SWZ;SYC;TCD;TGO;TUN;TZA;UGA;ZAF;ZMB;ZWE/indicator/NY.GDP.MKTP.CD?format=json&per_page=20000&date=1960:2025> | 739865 | `0ee7b0b5fc8988e2…` |
| `worldbank/NY.GDP.PCAP.CD.json` | <https://api.worldbank.org/v2/country/AGO;BDI;BEN;BFA;BWA;CAF;CIV;CMR;COD;COG;COM;CPV;DJI;DZA;EGY;ERI;ETH;GAB;GHA;GIN;GMB;GNB;GNQ;KEN;LBR;LBY;LSO;MAR;MDG;MLI;MOZ;MRT;MUS;MWI;NAM;NER;NGA;RWA;SDN;SEN;SLE;SOM;SSD;STP;SWZ;SYC;TCD;TGO;TUN;TZA;UGA;ZAF;ZMB;ZWE/indicator/NY.GDP.PCAP.CD?format=json&per_page=20000&date=1960:2025> | 779795 | `f5d18af066c11f9b…` |
| `worldbank/SP.DYN.LE00.IN.json` | <https://api.worldbank.org/v2/country/AGO;BDI;BEN;BFA;BWA;CAF;CIV;CMR;COD;COG;COM;CPV;DJI;DZA;EGY;ERI;ETH;GAB;GHA;GIN;GMB;GNB;GNQ;KEN;LBR;LBY;LSO;MAR;MDG;MLI;MOZ;MRT;MUS;MWI;NAM;NER;NGA;RWA;SDN;SEN;SLE;SOM;SSD;STP;SWZ;SYC;TCD;TGO;TUN;TZA;UGA;ZAF;ZMB;ZWE/indicator/SP.DYN.LE00.IN?format=json&per_page=20000&date=1960:2025> | 788252 | `fb703fe58b7ef393…` |
| `worldbank/SP.URB.TOTL.IN.ZS.json` | <https://api.worldbank.org/v2/country/AGO;BDI;BEN;BFA;BWA;CAF;CIV;CMR;COD;COG;COM;CPV;DJI;DZA;EGY;ERI;ETH;GAB;GHA;GIN;GMB;GNB;GNQ;KEN;LBR;LBY;LSO;MAR;MDG;MLI;MOZ;MRT;MUS;MWI;NAM;NER;NGA;RWA;SDN;SEN;SLE;SOM;SSD;STP;SWZ;SYC;TCD;TGO;TUN;TZA;UGA;ZAF;ZMB;ZWE/indicator/SP.URB.TOTL.IN.ZS?format=json&per_page=20000&date=1960:2025> | 836837 | `a13d262463644842…` |
| `worldbank/SP.POP.GROW.json` | <https://api.worldbank.org/v2/country/AGO;BDI;BEN;BFA;BWA;CAF;CIV;CMR;COD;COG;COM;CPV;DJI;DZA;EGY;ERI;ETH;GAB;GHA;GIN;GMB;GNB;GNQ;KEN;LBR;LBY;LSO;MAR;MDG;MLI;MOZ;MRT;MUS;MWI;NAM;NER;NGA;RWA;SDN;SEN;SLE;SOM;SSD;STP;SWZ;SYC;TCD;TGO;TUN;TZA;UGA;ZAF;ZMB;ZWE/indicator/SP.POP.GROW?format=json&per_page=20000&date=1960:2025> | 772479 | `8d1324ff41cad94f…` |
| `worldbank/EG.ELC.ACCS.ZS.json` | <https://api.worldbank.org/v2/country/AGO;BDI;BEN;BFA;BWA;CAF;CIV;CMR;COD;COG;COM;CPV;DJI;DZA;EGY;ERI;ETH;GAB;GHA;GIN;GMB;GNB;GNQ;KEN;LBR;LBY;LSO;MAR;MDG;MLI;MOZ;MRT;MUS;MWI;NAM;NER;NGA;RWA;SDN;SEN;SLE;SOM;SSD;STP;SWZ;SYC;TCD;TGO;TUN;TZA;UGA;ZAF;ZMB;ZWE/indicator/EG.ELC.ACCS.ZS?format=json&per_page=20000&date=1960:2025> | 781699 | `46dd3ac33f697a14…` |
| `worldbank/IT.NET.USER.ZS.json` | <https://api.worldbank.org/v2/country/AGO;BDI;BEN;BFA;BWA;CAF;CIV;CMR;COD;COG;COM;CPV;DJI;DZA;EGY;ERI;ETH;GAB;GHA;GIN;GMB;GNB;GNQ;KEN;LBR;LBY;LSO;MAR;MDG;MLI;MOZ;MRT;MUS;MWI;NAM;NER;NGA;RWA;SDN;SEN;SLE;SOM;SSD;STP;SWZ;SYC;TCD;TGO;TUN;TZA;UGA;ZAF;ZMB;ZWE/indicator/IT.NET.USER.ZS?format=json&per_page=20000&date=1960:2025> | 821414 | `a64e40202b923b87…` |
| `worldbank/SH.DYN.MORT.json` | <https://api.worldbank.org/v2/country/AGO;BDI;BEN;BFA;BWA;CAF;CIV;CMR;COD;COG;COM;CPV;DJI;DZA;EGY;ERI;ETH;GAB;GHA;GIN;GMB;GNB;GNQ;KEN;LBR;LBY;LSO;MAR;MDG;MLI;MOZ;MRT;MUS;MWI;NAM;NER;NGA;RWA;SDN;SEN;SLE;SOM;SSD;STP;SWZ;SYC;TCD;TGO;TUN;TZA;UGA;ZAF;ZMB;ZWE/indicator/SH.DYN.MORT?format=json&per_page=20000&date=1960:2025> | 799479 | `66f5ce6c83cbe343…` |
| `worldbank/AG.LND.FRST.ZS.json` | <https://api.worldbank.org/v2/country/AGO;BDI;BEN;BFA;BWA;CAF;CIV;CMR;COD;COG;COM;CPV;DJI;DZA;EGY;ERI;ETH;GAB;GHA;GIN;GMB;GNB;GNQ;KEN;LBR;LBY;LSO;MAR;MDG;MLI;MOZ;MRT;MUS;MWI;NAM;NER;NGA;RWA;SDN;SEN;SLE;SOM;SSD;STP;SWZ;SYC;TCD;TGO;TUN;TZA;UGA;ZAF;ZMB;ZWE/indicator/AG.LND.FRST.ZS?format=json&per_page=20000&date=1960:2025> | 762906 | `572023caed121bf8…` |
| `worldbank/AG.SRF.TOTL.K2.json` | <https://api.worldbank.org/v2/country/AGO;BDI;BEN;BFA;BWA;CAF;CIV;CMR;COD;COG;COM;CPV;DJI;DZA;EGY;ERI;ETH;GAB;GHA;GIN;GMB;GNB;GNQ;KEN;LBR;LBY;LSO;MAR;MDG;MLI;MOZ;MRT;MUS;MWI;NAM;NER;NGA;RWA;SDN;SEN;SLE;SOM;SSD;STP;SWZ;SYC;TCD;TGO;TUN;TZA;UGA;ZAF;ZMB;ZWE/indicator/AG.SRF.TOTL.K2?format=json&per_page=20000&date=1960:2025> | 722352 | `f543097ab231f86a…` |
| `worldbank/meta-SP.POP.TOTL.json` | <https://api.worldbank.org/v2/indicator/SP.POP.TOTL?format=json> | 1099 | `2f8491efc00bf2c0…` |
| `worldbank/meta-EN.POP.DNST.json` | <https://api.worldbank.org/v2/indicator/EN.POP.DNST?format=json> | 1134 | `c5df1b392124d911…` |
| `worldbank/meta-NY.GDP.MKTP.CD.json` | <https://api.worldbank.org/v2/indicator/NY.GDP.MKTP.CD?format=json> | 938 | `51cec1e144a5bad8…` |
| `worldbank/meta-NY.GDP.PCAP.CD.json` | <https://api.worldbank.org/v2/indicator/NY.GDP.PCAP.CD?format=json> | 1044 | `96520c3a22b1f9da…` |
| `worldbank/meta-SP.DYN.LE00.IN.json` | <https://api.worldbank.org/v2/indicator/SP.DYN.LE00.IN?format=json> | 969 | `a39cb6fddfbbb953…` |
| `worldbank/meta-SP.URB.TOTL.IN.ZS.json` | <https://api.worldbank.org/v2/indicator/SP.URB.TOTL.IN.ZS?format=json> | 719 | `ada77d666a1469f6…` |
| `worldbank/meta-SP.POP.GROW.json` | <https://api.worldbank.org/v2/indicator/SP.POP.GROW?format=json> | 1081 | `410c9806e450f676…` |
| `worldbank/meta-EG.ELC.ACCS.ZS.json` | <https://api.worldbank.org/v2/indicator/EG.ELC.ACCS.ZS?format=json> | 812 | `b97baf3b8af89e75…` |
| `worldbank/meta-IT.NET.USER.ZS.json` | <https://api.worldbank.org/v2/indicator/IT.NET.USER.ZS?format=json> | 629 | `6e6fc76f94bda17b…` |
| `worldbank/meta-SH.DYN.MORT.json` | <https://api.worldbank.org/v2/indicator/SH.DYN.MORT?format=json> | 1099 | `d6b4f172d2c2b361…` |
| `worldbank/meta-AG.LND.FRST.ZS.json` | <https://api.worldbank.org/v2/indicator/AG.LND.FRST.ZS?format=json> | 879 | `706587ee22b05b93…` |
| `worldbank/meta-AG.SRF.TOTL.K2.json` | <https://api.worldbank.org/v2/indicator/AG.SRF.TOTL.K2?format=json> | 596 | `0b359a437f7bc650…` |
| `wikidata/country-labels.json` | <https://query.wikidata.org/sparql> | 164192 | `75134a47e709f572…` |
| `wikidata/capital-labels.json` | <https://query.wikidata.org/sparql> | 233994 | `1347850079f3fda9…` |
| `wikidata/city-labels.json` | <https://query.wikidata.org/sparql> | 337707 | `9cac3dc5eae155f6…` |
| `wikidata/territory-labels.json` | <https://query.wikidata.org/sparql> | 6892 | `0bc3529153c425a5…` |

### What is missing or not verified

1. The map draws 56 shapes: the 54 African member states of the United Nations, plus Western Sahara and Somaliland. Western Sahara and Somaliland have no World Bank series, so they carry no indicator values.
2. The atlas is country-level only: no province-level data is included, because no single consistent public dataset covers all 54 countries.
3. Every value carries its own year. The latest year differs by indicator and by country, so two countries side by side can show different years.
4. The continent GDP total adds up only the countries that reported a value for that year, so it is a floor, not a complete total.
5. Two areas are shown: the one measured from the drawn boundary and the World Bank surface area. They differ where an official area includes water or distant islands.
6. City populations are Natural Earth's POP_MAX, a maximum across its source years, not a census figure for a stated year.
7. Ports and airports come from Natural Earth point layers: small, private and new facilities are not all present.
8. Country, capital and city names in the eleven languages come from Wikidata labels, not from an official gazetteer.
9. Population density is the World Bank figure, people per km² of land area, so it does not match population divided by the boundary area shown here.
10. The nine translations other than Arabic and English have not been reviewed by native speakers.

### Checks

`npm run verify` runs 19 checks, including: all 54 UN member states present, every country named in
all eleven languages, the population and GDP totals equal to the sum of the reporting countries,
geometry area close to the World Bank surface area, every point inside a country, a SHA-256 for every
fetched file, and identical key sets across the translation files.

**Screenshot:** `docs/screenshot.png`, produced by `npm run shot` from the built file itself.

### Android app (APK)

A thin WebView shell around the same atlas file: `assets/atlas.html` inside the package, a minimal
`MainActivity`, and **no permission at all in the manifest** (no `INTERNET`), so "works offline" is
structural rather than a promise. Fullscreen, and the system back button closes an open dialog or
clears the selection first, then leaves the app.

- File: `africa-atlas.apk` — **285 KB**, published in the Drive folder "أطلس أفريقيا" (not committed to this repository):
  https://drive.google.com/drive/folders/1TH1sbKEQUmPiOw5LyWzm8owws-i14pi0
- Permissions: **none**.
- `minSdk 21`, `targetSdk 34`, package `com.younus.africaatlas`.
- Build from source: `cd android && ANDROID_HOME=~/android ./build.sh` (aapt2 + javac + d8 + apksigner, no Gradle).
- Signed with a self-generated debug key (`android/debug.keystore`): fine for testing and direct install, not for Google Play.
- Not run on a device or emulator in this environment: see "what was tested" below.

