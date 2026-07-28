# الأمان / Security

## ⚠️ إجراء عاجل مطلوب / Immediate action required

مفتاح حساب الخدمة `sheets-sync@elamar-equipment.iam.gserviceaccount.com` كان موجوداً بالكامل
(private key) داخل `index.html` و `src/index.html` وهو موجود في تاريخ Git.
حذفه من الكود **لا يكفي** — يجب:

1. حذف/إبطال المفتاح من Google Cloud:
   `IAM & Admin → Service Accounts → sheets-sync@elamar-equipment → Keys → Delete key`
   (أو `gcloud iam service-accounts keys delete <KEY_ID> --iam-account=sheets-sync@elamar-equipment.iam.gserviceaccount.com`)
2. مراجعة سجلات الوصول للشيت (Audit Logs) للتأكد من عدم وجود استخدام غير مصرّح به.
3. إنشاء مفتاح جديد وتخزينه على السيرفر فقط (Secret Manager / متغيرات بيئة)، لا في كود الواجهة.

The service-account private key was committed to the repository, so it must be
considered compromised even after this change: **revoke it**.

## مزامنة Google Sheets بعد التعديل / New Sheets sync contract

الواجهة لم تعد تحمل أي بيانات اعتماد. المزامنة تمر عبر endpoint على السيرفر:

```
POST <PROXY>/sheets/export   Authorization: Bearer <Firebase ID token>   body: {"values": [[...], ...]}
GET  <PROXY>/sheets/import   Authorization: Bearer <Firebase ID token>   -> {"values": [[...], ...]}
```

الإعداد في الواجهة:

```js
window.ELAMAR_SHEETS_PROXY = 'https://<region>-<project>.cloudfunctions.net/sheets';
// أو: localStorage.setItem('elamar_sheets_proxy', 'https://...')
```

على السيرفر يجب أن يقوم الـ endpoint بالآتي:

1. التحقق من `Authorization` عبر `admin.auth().verifyIdToken(...)`.
2. التحقق من أن دور المستخدم `admin` (أو من يُسمح له بالمزامنة) من قاعدة البيانات.
3. استخدام حساب الخدمة (المخزن كسر على السيرفر) للقراءة/الكتابة في الشيت
   `SPREADSHEET_ID` عبر Sheets API.

مثال مختصر (Firebase Cloud Function):

```js
const admin = require('firebase-admin');
const { google } = require('googleapis');
admin.initializeApp();

async function requireAdmin(req) {
  const m = /^Bearer (.+)$/.exec(req.get('Authorization') || '');
  if (!m) throw Object.assign(new Error('unauthenticated'), { code: 401 });
  const { uid } = await admin.auth().verifyIdToken(m[1]);
  const role = (await admin.database().ref(`users/${uid}/role`).get()).val();
  if (role !== 'admin') throw Object.assign(new Error('forbidden'), { code: 403 });
}
```

## ما تم إصلاحه في هذا التعديل / Fixed here

| # | المشكلة | الخطورة | الإصلاح |
|---|---------|---------|---------|
| 1 | مفتاح حساب خدمة Google (private key) مكتوب داخل صفحة HTML تُحمّل لكل مستخدم، مع توقيع JWT في المتصفح | حرجة | حُذف المفتاح، والمزامنة تمر عبر خادم وسيط يتحقق من الهوية والصلاحية |
| 2 | حقن HTML/JS (Stored XSS) عبر `innerHTML`: الاسم/البريد/الهاتف الذي يسجّله أي مستخدم، وبيانات السجلات، وبيانات Google Sheets، تُدرج بدون تهريب. مستخدم بصلاحية `viewer` كان يمكنه تنفيذ كود في متصفح المدير ورفع صلاحياته | حرجة | دالة `esc()` + `num()`/`key()` مطبقة على كل القيم القادمة من المستخدمين/قاعدة البيانات، ونقل قيم الـ `onclick` إلى `data-*` |
| 3 | التحقق من الصلاحيات (admin/editor/viewer) كان في المتصفح فقط (`window._PERMS`) بدون قواعد على السيرفر — أي مستخدم يستطيع تعديل `window._role` أو استدعاء RTDB مباشرة | حرجة | `database.rules.json`: القراءة/الكتابة والأدوار تُفرَض على السيرفر (تسجيل مستخدم جديد يحصل على `viewer` فقط، وتغيير الأدوار للمدير فقط) |
| 4 | Electron بـ `webSecurity:false` (تعطيل same-origin/CORS بالكامل) وبدون `sandbox` أو تقييد التنقل | عالية | بروتوكول `app://` بأصل آمن، `webSecurity:true`، `sandbox:true`، منع التنقل الخارجي وفتح الروابط في المتصفح |
| 5 | لا يوجد Content-Security-Policy | متوسطة | `<meta http-equiv="Content-Security-Policy">` يقيّد المصادر ونقاط الاتصال |
| 6 | `firebase.js` به `export const app` مكرر (خطأ تشغيل) و`getAuth/getFirestore` غير مستوردين؛ `login.js` يسجّل UID/الدور في الـ console | متوسطة | تصحيح الاستيرادات وحذف تسجيل البيانات الحساسة |
| 7 | Electron 28 (نسخة غير مدعومة، ثغرات معروفة في Chromium) | عالية | ترقية إلى Electron 41 و electron-builder 26 |
| 8 | `syncFromSheets` بدون تحقق من صلاحية `canSync` | منخفضة | إضافة التحقق (مع فرض الصلاحية على السيرفر أيضاً) |

## ما يجب متابعته / Still open (يحتاج قراراً منك)

- **نشر القواعد**: `firebase deploy --only database` بعد مراجعة `database.rules.json`.
  القواعد الحالية على المشروع (لو كانت `.read/.write: true`) تسمح لأي شخص بقراءة/تعديل كل البيانات.
- **بناء الخادم الوسيط** للمزامنة (النموذج أعلاه) — المزامنة معطّلة حتى يُضبط `ELAMAR_SHEETS_PROXY`.
- **مفاتيح EmailJS** في `_sendNotif` ما زالت قيماً وهمية (`YOUR_EMAILJS_*`). لا تضع مفتاح EmailJS
  الخاص في الواجهة إن كان يسمح بإرسال رسائل غير محدود؛ الأفضل إرسال الإشعار من الخادم الوسيط.
- **بيانات المستخدمين الحقيقية**: البريد/الهاتف مخزنة بدون تشفير في RTDB؛ راجع من له صلاحية القراءة.
- **`index.html` و `src/index.html` نسختان متطابقتان تقريباً** من نفس التطبيق؛ أي إصلاح أمني يجب
  تطبيقه على الاثنين (الأفضل توحيدهما في ملف واحد).
- **تنبيهات `npm audit`**: تبقى تحذيرات high في أدوات البناء فقط (`electron-builder` → `brace-expansion`
  DoS) ولا تؤثر على التطبيق المنشور؛ لا يوجد إصلاح غير كاسر حتى الآن.
- **بناء GitHub Actions** يستخدم Node 22 الآن (مطلوب لـ Electron 41).
