# النشر | Deployment

الموقع ثابت بالكامل (Static) — أي استضافة مجانية للملفات الثابتة تكفي. مجلد النشر: `dist/`.

## الخيار 1: GitHub Pages (موصى به — مجاني)

يحتوي المشروع على Workflow جاهز: `.github/workflows/deploy.yml`.

1. أنشئ مستودعاً على GitHub (مثلاً `plate-culture`) وارفع ملفات المشروع إلى فرع `main`
   (بدون `node_modules` و`dist` — موجودان في `.gitignore`).
   ```bash
   git init && git add . && git commit -m "PLATE CULTURE v0.1"
   git branch -M main
   git remote add origin https://github.com/<USER>/plate-culture.git
   git push -u origin main
   ```
2. في المستودع: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. (اختياري) **Settings → Secrets and variables → Actions → Variables**:
   - `WHATSAPP_NUMBER` = الرقم الرسمي بصيغة دولية (9715XXXXXXXX)
   - `SUBMISSIONS_ENDPOINT` = رابط استقبال النماذج
4. كل `push` إلى `main` يبني ويختبر وينشر تلقائياً على:
   `https://<USER>.github.io/plate-culture/`

يضبط الـ Workflow تلقائياً `BASE_PATH=/<اسم المستودع>/`. يُولّد البناء ملف HTML حقيقياً لكل صفحة (فتعمل الروابط المباشرة مثل `/numbers/pc-001` دون أخطاء 404) و`404.html` للروابط غير المعروفة.

### نطاق خاص (Custom domain)
في `deploy.yml` غيّر: `BASE_PATH: /` و`SITE_URL`/`VITE_SITE_URL` إلى نطاقك، وأضف النطاق في Settings → Pages، وأضف ملف `public/CNAME` يحتوي النطاق.

## الخيار 2: Netlify أو Cloudflare Pages (مجاني)
- Build command: `npm run build`
- Output directory: `dist`
- Environment variables: `SITE_URL`, `VITE_SITE_URL`, و(اختياري) `VITE_WHATSAPP_NUMBER`, `VITE_SUBMISSIONS_ENDPOINT`
- `BASE_PATH` غير مطلوب (الافتراضي `/`).

## النشر اليدوي
```bash
SITE_URL=https://your-domain BASE_PATH=/ npm run build
# ثم ارفع محتوى dist/ إلى أي استضافة ملفات ثابتة
```

## قائمة ما قبل الإطلاق الفعلي
- [ ] استبدال البيانات التجريبية بأرقام موثقة وبموافقة أصحابها، و`demoMode: false`.
- [ ] رقم واتساب وبريد وحسابات تواصل حقيقية.
- [ ] ربط النماذج بخادم (وإلا فلن تصل الطلبات للفريق).
- [ ] مراجعة قانونية لنص إخلاء المسؤولية والخصوصية ومتطلبات الترخيص في كل إمارة قبل أي نشاط وساطة.
- [ ] صورة مشاركة (`public/og-image.png`) نهائية بالهوية المعتمدة.
