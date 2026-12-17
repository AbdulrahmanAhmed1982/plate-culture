# PLATE CULTURE

**YOUR NUMBER. YOUR IDENTITY.** — A Smarter Way to Discover Exclusive Numbers.

منصة ثنائية اللغة (العربية افتراضياً + الإنجليزية) لاكتشاف وتسويق أرقام لوحات السيارات المميزة في الإمارات، بنموذج **عرض واستفسار وربط** بين المالكين والمشترين.

> ⚠️ **جميع الأرقام والأسعار والحالات في هذا المشروع افتراضية (Demo).** يظهر شريط "نسخة تجريبية" وعلامة DEMO على كل لوحة حتى يتم إيقافها من ملف الإعدادات.

---

## التشغيل السريع

المتطلبات: Node.js 20 أو أحدث (تم الاختبار على Node 22).

```bash
npm install
npm run dev          # بيئة التطوير: http://localhost:5173
```

أوامر أخرى:

| الأمر | الوظيفة |
|---|---|
| `npm run build` | فحص TypeScript + بناء الإنتاج في `dist/` + توليد صفحات HTML لكل رابط، `sitemap.xml`، `robots.txt`، `404.html` |
| `npm run preview` | تشغيل نسخة الإنتاج محلياً: http://localhost:4173 |
| `npm test` | اختبارات الوحدة (البيانات، البحث، الفلاتر، الترتيب، التحقق من المدخلات، تطابق الترجمات) |
| `npm run e2e` | اختبار المتصفح الشامل (يتطلب تشغيل `npm run preview` ووجود Chrome؛ حدّد المسار عبر `CHROME_PATH`) |

## الصفحات

| الرابط | الصفحة |
|---|---|
| `/` | الرئيسية: Hero، أرقام مميزة، أُضيفت حديثاً، حسب الإمارة، حسب النوع، كيف نعمل، لماذا نحن، CTA |
| `/numbers` | الكتالوج: بحث كامل/جزئي (يدعم الأرقام العربية ٠-٩ والرمز والمرجع)، فلاتر الإمارة والنوع والسعر وعدد الخانات والحالة والمميزة، ترتيب. الفلاتر محفوظة في الرابط وقابلة للمشاركة |
| `/numbers/pc-001` … `/numbers/pc-020` | صفحة مستقلة لكل رقم: اللوحة، الإمارة، الفئة، السعر، الحالة، الوصف، المرجع، آخر تحديث، واتساب، مشاركة، أرقام مشابهة |
| `/list-your-number` | نموذج تسجيل أصحاب الأرقام (12 حقلاً مع التحقق) |
| `/how-it-works` | Discover → Explore → Enquire → Verify → Complete Transfer |
| `/about` · `/contact` · `/legal` | من نحن، تواصل معنا (واتساب، بريد، نموذج، تواصل اجتماعي)، إخلاء المسؤولية والخصوصية |
| `/demo/submissions` | عارض الطلبات التجريبية المحفوظة محلياً (غير مفهرس، مع تصدير JSON/CSV) |

## بنية المشروع

```
src/
  config/site.ts          ← كل الإعدادات القابلة للتغيير: واتساب، البريد، الروابط الاجتماعية، وضع Demo
  data/numbers.json       ← قاعدة بيانات الأرقام (مصدر واحد لكل الصفحات)
  data/types.ts           ← تعريف حقول الرقم
  data/catalog.ts         ← قراءة البيانات وقوائم الإمارات/الفئات/الحالات
  i18n/ar.ts, en.ts       ← جميع النصوص بالعربية والإنجليزية (يتم التحقق آلياً من تطابق المفاتيح)
  i18n/index.tsx          ← تبديل اللغة، RTL/LTR، حفظ اللغة المختارة
  components/             ← Header, Footer, Plate, NumberCard, WhatsAppButton, ShareButton …
  pages/                  ← صفحة لكل مسار
  services/submissions.ts ← حفظ النماذج (محلي الآن، وقابل للربط بـ API/بريد/CRM)
  utils/                  ← البحث والفلاتر، التحقق من المدخلات، التنسيق، روابط واتساب
  styles/                 ← tokens (الهوية)، base، components، pages
scripts/postbuild.mjs     ← SEO: صفحات HTML مسبقة لكل رابط + sitemap + robots
scripts/e2e.mjs           ← اختبار المتصفح
tests/logic.test.ts       ← اختبارات الوحدة
docs/                     ← أدلة الإدارة والنشر والربط وتقرير الاختبار
```

## الإعدادات المهمة قبل الإطلاق

1. **رقم واتساب الرسمي**: `VITE_WHATSAPP_NUMBER` (أو `whatsappNumber` في `src/config/site.ts`). طالما هو فارغ، يفتح الزر واتساب مع الرسالة جاهزة دون رقم مستلم، ويظهر تنبيه بأن الرقم الرسمي لم يُفعّل.
2. **البريد**: `email` في `src/config/site.ts` (حالياً `hello@plateculture.example` وهو نطاق محجوز غير حقيقي) ثم `emailIsPlaceholder: false`.
3. **روابط التواصل الاجتماعي**: مصفوفة `social` (الفارغ يظهر "قريباً" دون رابط).
4. **رابط الموقع**: `SITE_URL` / `VITE_SITE_URL`.
5. **البيانات الحقيقية**: استبدل `src/data/numbers.json` ثم اجعل `demoMode: false`.
6. **استقبال الطلبات**: `VITE_SUBMISSIONS_ENDPOINT` — انظر [docs/BACKEND-INTEGRATION.md](docs/BACKEND-INTEGRATION.md).

## الأدلة

- [إدارة الأرقام (إضافة/تعديل/حذف)](docs/MANAGING-NUMBERS.md)
- [النشر على GitHub Pages أو Netlify أو Cloudflare Pages](docs/DEPLOYMENT.md)
- [ربط النماذج بقاعدة بيانات أو بريد أو CRM](docs/BACKEND-INTEGRATION.md)
- [تقرير الاختبار](docs/TEST-REPORT.md)

## التقنيات

React 18 · Vite 5 · TypeScript · React Router · CSS مخصص (متغيرات وخصائص منطقية لدعم RTL) · خطوط IBM Plex Sans Arabic وManrope مستضافة محلياً · بدون أي خدمة مدفوعة أو اشتراك.
