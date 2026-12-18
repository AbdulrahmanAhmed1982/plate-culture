# إدارة الأرقام | Managing numbers

كل الأرقام موجودة في ملف واحد: **`src/data/numbers.json`**. أي تعديل فيه يظهر تلقائياً في الرئيسية والكتالوج وصفحة الرقم والأرقام المشابهة وخريطة الموقع.

## حقول الرقم

```json
{
  "id": "pc-024",
  "code": "A",
  "number": "4444",
  "emirate": "dubai",
  "category": "repeated",
  "price": 30000,
  "negotiable": true,
  "status": "available",
  "featured": false,
  "verified": false,
  "ownerConsent": true,
  "addedAt": "2027-01-05",
  "updatedAt": "2027-01-05",
  "description": {
    "en": "Short English marketing description.",
    "ar": "وصف تسويقي مختصر بالعربية."
  }
}
```

| الحقل | القيم المسموحة | ملاحظات |
|---|---|---|
| `id` | `pc-` + 3 أرقام | يصبح الرابط `/numbers/pc-024` والمرجع `PC-024`. لا تغيّره بعد النشر حتى لا تنكسر الروابط المشتركة |
| `code` | نص | رمز/حرف اللوحة كما هو (A, AA, 7 …). يمكن تركه `""` |
| `number` | 1–5 أرقام كنص | يُكتب بين علامتي تنصيص |
| `emirate` | `dubai`, `abu-dhabi`, `sharjah`, `ajman`, `ras-al-khaimah`, `fujairah`, `umm-al-quwain` | |
| `category` | `repeated`, `short`, `pattern`, `classic`, `personal`, `smart-deal` | |
| `price` | رقم بالدرهم بدون فواصل | |
| `negotiable` | `true` / `false` | |
| `status` | `available` (متاح)، `under-negotiation` (قيد التفاوض)، `sold` (تم البيع)، `pending-review` (قيد المراجعة) | `pending-review` **لا يظهر أبداً** في الموقع ولا في خريطة الموقع. الرقم المباع يبقى ظاهراً بدون زر واتساب ولا يدخل في المطابقة |
| `verified` | `true` / `false` | اتركه `false` حتى يتم تحقق **حقيقي** من الملكية؛ عندها فقط تظهر شارة «تم التحقق»، وإلا تظهر «بانتظار التحقق» |
| `ownerConsent` | `true` / `false` | موافقة المالك على النشر. إذا كانت `false` لا يُنشر الإعلان |
| `featured` | `true` / `false` | يظهر في "أرقام مميزة" |
| `addedAt` / `updatedAt` | `YYYY-MM-DD` | الأول للترتيب "الأحدث"، والثاني يظهر كـ"آخر تحديث" |
| `description` | نص عربي وإنجليزي | |

## الخطوات

1. افتح `src/data/numbers.json` وأضف/عدّل/احذف عنصراً داخل `"numbers": [ ... ]` (انتبه للفاصلة بين العناصر).
2. شغّل `npm test` — يتحقق من صحة الحقول (يفترض الاختبار حالياً وجود 23 سجلاً تجريبياً منها 22 منشوراً؛ عند استبدال البيانات الحقيقية عدّل أو احذف اختبار "demo data" في `tests/logic.test.ts`).
3. شغّل `npm run build` ثم انشر.

## قبل نشر أي رقم حقيقي

- موافقة مكتوبة من المالك على التسويق.
- التحقق من الملكية والتفويض وإمكانية النقل عبر القنوات الرسمية.
- عدم إدراج أي بيانات شخصية للمالك في هذا الملف — الملف عام ويظهر في كود الموقع.
- عند الانتقال للبيانات الحقيقية: `demoMode: false` في `src/config/site.ts`.

## إضافة إمارة أو فئة جديدة

أضف المعرف إلى `EmirateId`/`CategoryId` في `src/data/types.ts` وإلى المصفوفة في `src/data/catalog.ts`، ثم أضف ترجمته في `src/i18n/ar.ts` و`src/i18n/en.ts` (سيرفض TypeScript البناء إذا نقصت ترجمة).

## الانتقال لاحقاً إلى قاعدة بيانات

جميع الصفحات تقرأ من `src/data/catalog.ts` فقط. لربط API لاحقاً يكفي استبدال مصدر `NUMBERS` هناك (مثلاً جلبه من Supabase/Firebase/API خاص) دون تعديل مكونات التصميم.

## الطلبات النموذجية (الأرقام المطلوبة)

الملف **`src/data/wanted.json`**. لا يحتوي أي بيانات تواصل — التواصل يتم دائماً عبر PLATE CULTURE.

| الحقل | القيم |
|---|---|
| `id` | `wr-` + 3 أرقام (المرجع `WR-001`) |
| `displayName` | `{ "en": "...", "ar": "..." }` الاسم المعروض فقط |
| `emirate` | معرف إمارة أو `any` |
| `code` | كود محدد أو `""` لأي كود |
| `pattern` | أرقام، `?` لأي رقم، وحروف للشكل (`AABB`, `ABBA`, `XYZ`) — أو `""` لأي رقم. 5 خانات كحد أقصى |
| `budgetMin` / `budgetMax` | رقم أو `null` |
| `status` | `open` · `fulfilled` · `pending-review` (لا يُعرض) |

قواعد المطابقة في `src/utils/matching.ts`: الإمارة والكود والنمط شروط إلزامية عند تحديدها، والسعر ضمن الميزانية أو أعلى منها حتى 15%.
