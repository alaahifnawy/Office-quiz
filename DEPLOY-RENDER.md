# النشر على Render — خطوة بخطوة

## قبل ما تبدأ
محتاج حساب **GitHub** (مجاني) لأن Render بياخد الكود من ريبو على GitHub.
الأسهل والأسرع: من كمبيوتر. لو معاك موبايل بس، فيه طريقة في آخر الملف.

## 1) حط الكود على GitHub
1. افتح github.com واعمل Sign up لو مفيش حساب.
2. اضغط **+** فوق يمين → **New repository**.
   الاسم: `office-quiz` — اختر **Public** — ما تعملش علامة على README — **Create repository**.
3. في الصفحة اللي هتفتح: اضغط **uploading an existing file**.
4. فك ضغط `office-quiz.zip` على جهازك، وارفع **اللي جوه المجلد** (مش المجلد نفسه):
   `server.js`, `package.json`, `public`, `games` وباقي الملفات.
5. تحت: **Commit changes**.

## 2) اعمل الخدمة على Render
1. dashboard.render.com → **New +** → **Web Service**.
2. **Connect GitHub** → اختار ريبو `office-quiz` → **Connect**.
3. املأ كده بالظبط:
   - **Name**: `office-quiz`
   - **Region**: `Frankfurt` (أقرب لمصر)
   - **Branch**: `main`
   - **Root Directory**: سيبها فاضية
   - **Language / Runtime**: `Node`
   - **Build Command**: `npm install --omit=dev`
   - **Start Command**: `node server.js`
   - **Instance Type**: `Free`
4. **Environment Variables**: مفيش حاجة مطلوبة. (اختياري: `NODE_VERSION` = `20`)
5. **Port**: ما تحطش بورت. Render بيحدده وبيبعته للتطبيق في متغير `PORT`، والتطبيق بيقراه لوحده.
6. **Create Web Service**.

## 3) بعد النشر
- استنى اللوج لحد ما يقول **Your service is live**.
- اللينك هيكون شكله: `https://office-quiz-xxxx.onrender.com`
- الخطة المجانية بتنام بعد 15 دقيقة بدون زيارات، وأول فتحة بعد النوم بتاخد حوالي 50 ثانية.
  افتح اللينك مرة قبل الجلسة بدقيقة عشان يكون صاحي.

## اللي بيضيع مع الريستارت
- الغرف (بما فيها غرفة العرض) والصور المرفوعة بتتخزن على ديسك مؤقت.
  أي نشر جديد أو ريستارت للخدمة بيمسحهم.
- لجلسة كويز واحدة ده مش مشكلة: الريستارت مش بيحصل في نص الجلسة.
- بعد أي نشر: اعمل غرفة جديدة من صفحة الهوست، والغرف القديمة بتختفي.

## من الموبايل بس
1. نزّل `office-quiz.zip` على الموبايل.
2. افتحه من تطبيق الملفات: iOS اضغط عليه → Extract، وأندرويد Files → Extract.
3. في متصفح الموبايل افتح github.com → نفس خطوات القسم 1.
   في الخطوة 4: **Add files → Upload files** واختار الملفات من تطبيق الملفات.
   (شغال، بس اختيار ملفات كتير من الموبايل متعب شوية — الكمبيوتر أسهل.)
