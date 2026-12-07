# نشر المتجر مجانًا 100% ومن الهاتف

الحزمة المجانية: **GitHub** (الكود) + **Neon** (قاعدة البيانات) + **Render** (الاستضافة) + **UptimeRobot** (منع النوم). كلها بلا بطاقة بنكية.
> لا تستخدم Vercel المجاني: شروطه تمنع المتاجر والمشاريع التجارية.

## 1) قاعدة البيانات (Neon)
1. neon.tech ← Sign up (بحساب Google أو GitHub) ← Create project.
2. انسخ **Connection string** (الاتصال المباشر، ينتهي بـ `sslmode=require`) واحفظه في ملاحظات هاتفك. هذا هو `DATABASE_URL`.

## 2) رفع الكود إلى GitHub من الهاتف
GitHub من الهاتف لا يفك ملفات zip، لذلك نستخدم Codespaces (طرفية مجانية داخل المتصفح بحصة شهرية):
1. github.com ← New repository ← الاسم `hadaf-store` ← **Private** ← Add a README ← Create.
2. افتح المتصفح على "Desktop site"، ثم من المستودع: Code ← Codespaces ← Create codespace.
3. من قائمة الملفات (يسار) اضغط مطولًا/زر الفأرة الأيمن ← **Upload** ← اختر `HADAF_Digital_Store_v4.zip`.
4. في الطرفية (Terminal) اكتب:
```
unzip -o HADAF_Digital_Store_v4.zip
cp -r hadaf-store/. .
rm -rf hadaf-store HADAF_Digital_Store_v4.zip
git add -A && git commit -m "HADAF store" && git push
```
(بديل لأندرويد: تطبيق Termux من F-Droid، ثم `pkg install git unzip` واستخدم نفس الأوامر مع رمز وصول GitHub.)

## 3) الاستضافة (Render)
1. render.com ← Sign up بحساب GitHub ← **New + ← Blueprint** ← اختر المستودع (يقرأ `render.yaml` ويختار الخطة المجانية).
2. املأ المتغيرات:
   - `DATABASE_URL` = رابط Neon
   - `CRYPTO_WALLET_ADDRESS` = عنوان USDT على **TRC20** من Binance (يبدأ بحرف T)
   - `ADMIN_EMAIL` و`ADMIN_PASSWORD` = بريدك وكلمة مرور قوية 12+ حرفًا (يُنشأ بهما حساب المدير تلقائيًا)
   - `NEXT_PUBLIC_STORE_URL` = اتركه فارغًا الآن
3. اضغط Apply وانتظر الانتهاء (5–10 دقائق). سيعطيك رابطًا مثل `https://hadaf-store.onrender.com`.
4. ارجع إلى Environment وضع الرابط في `NEXT_PUBLIC_STORE_URL` ثم **Manual Deploy**.
5. افتح الرابط ← `/login` بحساب المدير ← `/admin`. بعد أول دخول احذف `ADMIN_PASSWORD` من المتغيرات.

## 4) منع نوم الموقع (UptimeRobot)
Render المجاني ينام بعد 15 دقيقة من عدم الزيارة (أول زائر ينتظر نحو دقيقة).
uptimerobot.com ← Add monitor ← HTTP(s) ← الرابط `https://رابطك/api/health` ← كل 5 دقائق. مجاني.

## 5) رفع المنتج
`/admin` ← products ← Edit ← ارفع ملف المنتج (حتى 8MB) وصورته (حتى 2MB) ← Save. الملفات تُحفظ في قاعدة البيانات فلا تضيع مع إعادة النشر.

## 6) التسليم والمساعدة بلا بريد
البريد التلقائي يحتاج دومينًا موثقًا (غير مجاني)، لذلك مجانًا: بعد **Confirm paid** تنسخ رابط التحميل من اللوحة وترسله للعميل على تيليجرام/واتساب. ولنسيان كلمة المرور: `/admin` ← settings ← Customer password reset ← أرسل الرابط للعميل.

## حدود المجاني (بصراحة)
- Render تنصح بعدم استخدام الخطة المجانية للإنتاج الكبير؛ تكفي للبداية. الترقية لاحقًا 7$/شهر تقريبًا.
- Neon المجانية نحو 0.5–1GB وتنام بعد 5 دقائق ثم تستيقظ عند أول طلب.
- العنوان سيكون `.onrender.com`؛ الدومين المخصص يُشترى بمقابل.
