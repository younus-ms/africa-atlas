<div dir="rtl">

# أطلس أفريقيا

</div>

# Africa Atlas

> **أطلس تفاعلي لسكان أفريقيا عبر ستة عقود، عربي وإنجليزي.**
>
> An interactive atlas of Africa's population across six decades, in Arabic and English.

<div dir="rtl">

## عن المشروع

أطلس تفاعلي بيوضّح سكان كل دولة أفريقية من ١٩٦٠ لحد ٢٠٢٥ على خريطة واحدة. البيانات مبنية من Natural Earth وWorld Bank وWikidata، وفيه جدول بيانات كامل ومصادر موثّقة وتصدير. اتعمل للمدرسين والصحفيين وأي حد عايز يشوف الصورة الكبيرة بدل أرقام متفرقة. فيه نسخة ويب ملف واحد ونسخة أندرويد.

</div>

## About

An interactive atlas that shows the population of every African country from 1960 to 2025 on a single map. Data is built from Natural Earth, the World Bank and Wikidata, with a full data table, documented sources and export. It is made for teachers, journalists and anyone who needs the big picture instead of scattered numbers. Ships as a single-file web build and an Android app.

<div dir="rtl">

## لقطات من التطبيق

</div>

<table>
<tr><td align="center"><img src="docs/screenshots/01-map.png" width="440" alt="Map and time slices"><br><sub>الخريطة والشرائح الزمنية · Map and time slices</sub></td><td align="center"><img src="docs/screenshots/02-table.png" width="440" alt="Data table"><br><sub>جدول البيانات · Data table</sub></td></tr>
<tr><td align="center"><img src="docs/screenshots/03-sources.png" width="440" alt="Sources and verification"><br><sub>المصادر والتحقق · Sources and verification</sub></td><td align="center"><img src="docs/screenshots/04-about.png" width="440" alt="About the atlas"><br><sub>عن الأطلس · About the atlas</sub></td></tr>
<tr><td align="center"><img src="docs/screenshots/05-mobile.png" width="440" alt="Mobile view"><br><sub>على الموبايل · Mobile view</sub></td><td></td></tr>
</table>

<div dir="rtl">

## المزايا

- خريطة تفاعلية بتلوين نسبي لكل دولة مع شرائح زمنية من ١٩٦٠ لـ٢٠٢٥
- جدول بيانات كامل قابل للفرز والبحث لكل سنة
- صفحة مصادر وتحقق تشرح من أين جاء كل رقم
- تصدير البيانات لملف
- واجهة عربي/إنجليزي كاملة مع دعم RTL
- نسخة أندرويد من نفس المحتوى

</div>

## Features

- Interactive map with relative shading per country and time slices from 1960 to 2025
- Full sortable, searchable data table for every year
- A sources and verification page explaining where each figure comes from
- Data export
- Complete Arabic/English UI with RTL support
- An Android build of the same content

<div dir="rtl">

## التشغيل

</div>

```bash
npm install
npm run all      # fetch sources, build data, verify, bundle
npm run serve    # or open dist/africa-atlas.html directly
```

<div dir="rtl">

النسخة المبنية موجودة في `dist/africa-atlas.html` وتشتغل بدون سيرفر.

</div>

The built app lives in `dist/africa-atlas.html` and runs without a server.

## Tech stack

HTML/CSS/JavaScript (vanilla), Node.js build scripts, Android WebView

---

<div dir="rtl">

التوثيق التفصيلي السابق (واجهات API، الأمان، تفاصيل البناء) محفوظ كما هو في [`docs/README-full.md`](docs/README-full.md).

</div>

**Full previous documentation** (API, security notes, build details) is preserved in [`docs/README-full.md`](docs/README-full.md).

---

<div dir="rtl">

الملفات التنفيذية الجاهزة (APK / HTML مبني / ZIP) تُطلب من صاحب المشروع.

</div>
