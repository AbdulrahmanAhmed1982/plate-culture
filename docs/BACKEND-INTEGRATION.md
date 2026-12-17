# ربط النماذج | Connecting the forms

النموذجان (اعرض رقمك، تواصل معنا) يستدعيان فقط `submit()` في `src/services/submissions.ts`.

## الوضع الحالي (اختبار)
- لا يوجد خادم. تُحفظ الطلبات في `localStorage` لمتصفح الزائر تحت المفتاح `pc.submissions.v1`.
- رسالة النجاح تقول صراحة إن الطلب **حُفظ على هذا الجهاز فقط ولم يُرسل إلى الفريق**.
- لمراجعة الطلبات: افتح `/demo/submissions` على نفس المتصفح (تصدير JSON/CSV متاح).

## الربط بخادم أو خدمة
عيّن متغير البيئة ثم أعد البناء:

```
VITE_SUBMISSIONS_ENDPOINT=https://your-endpoint.example/submit
```

سيُرسل كل طلب كـ `POST` بصيغة JSON:

```json
{
  "id": "LST-M5X2K9-AB12",
  "kind": "listing",            // أو "contact"
  "createdAt": "2026-12-17T18:00:00.000Z",
  "lang": "ar",
  "delivery": "local-only",
  "data": { "fullName": "...", "mobile": "...", "whatsapp": "...", "plateCode": "A", "plateNumber": "7777",
            "emirate": "dubai", "category": "repeated", "expectedPrice": 48000, "negotiable": true,
            "additionalDetails": "", "preferredContact": "whatsapp", "email": "",
            "confirmedAuthority": true, "consentToContact": true }
}
```

عند نجاح الاستجابة (2xx) تتغير رسالة النجاح إلى "تم إرسال طلبك إلى فريقنا". عند الفشل تظهر رسالة خطأ ولا يُدّعى الإرسال.

خيارات مجانية مناسبة (تحقق من شروط الخطة المجانية وقت التنفيذ):
- **Google Apps Script + Google Sheets** (Web App يستقبل POST ويضيف صفاً).
- **Cloudflare Workers / Pages Functions** مع D1 أو إرسال بريد.
- **Supabase** (جدول + Edge Function).
- Webhook مباشر لأي CRM يدعم استقبال JSON.

> ملاحظة CORS: يجب أن يسمح الخادم بطلبات `POST` من نطاق الموقع ويقبل `Content-Type: application/json`.

## الخصوصية
- لا يطلب النموذج الهوية أو مستندات المرور.
- خزّن الطلبات في مكان محمي فقط، وحدّد مدة الاحتفاظ، وأتح للمستخدم طلب الحذف (وفق قانون حماية البيانات الشخصية الإماراتي).
