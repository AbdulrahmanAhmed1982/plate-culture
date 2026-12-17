# إدارة الأرقام | Managing numbers

كل الأرقام موجودة في ملف واحد: **`src/data/numbers.json`**. أي تعديل فيه يظهر تلقائياً في الرئيسية والكتالوج وصفحة الرقم والأرقام المشابهة وخريطة الموقع.

## حقول الرقم

```json
{
  "id": "pc-021",
  "code": "A",
  "number": "4444",
  "emirate": "dubai",
  "category": "repeated",
  "price": 30000,
  "negotiable": true,
  "status": "available",
  "featured": false,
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
| `id` | `pc-` + 3 أرقام | يصبح الرابط `/numbers/pc-021` والمرجع `PC-021`. لا تغيّره بعد النشر حتى لا تنكسر الروابط المشتركة |
| `code` | نص | رمز/حرف اللوحة كما هو (A, AA, 7 …). يمكن تركه `""` |
| `number` | 1–5 أرقام كنص | يُكتب بين علامتي تنصيص |
| `emirate` | `dubai`, `abu-dhabi`, `sharjah`, `ajman`, `ras-al-khaimah`, `fujairah`, `umm-al-quwain` | |
| `category` | `repeated`, `short`, `pattern`, `classic`, `personal`, `smart-deal` | |
| `price` | رقم بالدرهم بدون فواصل | |
| `negotiable` | `true` / `false` | |
| `status` | `available` (متاح)، `under-review` (قيد التحقق)، `reserved` (محجوز)، `sold` (تم البيع) | الرقم المباع يبقى ظاهراً بدون زر واتساب ولا يظهر في الرئيسية أو الأرقام المشابهة |
| `featured` | `true` / `false` | يظهر في "أرقام مميزة" |
| `addedAt` / `updatedAt` | `YYYY-MM-DD` | الأول للترتيب "الأحدث"، والثاني يظهر كـ"آخر تحديث" |
| `description` | نص عربي وإنجليزي | |

## الخطوات

1. افتح `src/data/numbers.json` وأضف/عدّل/احذف عنصراً داخل `"numbers": [ ... ]` (انتبه للفاصلة بين العناصر).
2. شغّل `npm test` — يتحقق من صحة الحقول (يفترض الاختبار حالياً وجود 20 رقماً تجريبياً؛ عند استبدال البيانات الحقيقية عدّل أو احذف اختبار "demo data" في `tests/logic.test.ts`).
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
