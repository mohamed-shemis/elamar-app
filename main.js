/*
=============================================================================
  main.js – نقطة دخول Electron
=============================================================================
  هذا الملف هو المتحكم الرئيسي لتطبيق Electron على سطح المكتب
  Electron = إطار عمل يحول صفحات الويب لتطبيقات سطح مكتب حقيقية

  ما يفعله:
  1. ينشئ نافذة تطبيق Windows
  2. يفتح ملف src/index.html داخل النافذة
  3. يخفي شريط القوائم الافتراضي
  4. يدير دورة حياة التطبيق (فتح/إغلاق)

  لتغيير حجم النافذة: غيّر width و height
  لتغيير عنوان النافذة: غيّر title
=============================================================================
*/
const { app, BrowserWindow, Menu, protocol, net, shell } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');

// جذر ملفات الواجهة
const SRC_DIR = path.join(__dirname, 'src');

/*
  بروتوكول app:// – يقدّم ملفات src من أصل (origin) آمن.
  بدون هذا كان لازم webSecurity:false لتشغيل Firebase من file://
  وهو ما يلغي حماية المتصفح بالكامل (CORS / same-origin).
*/
protocol.registerSchemesAsPrivileged([{
  scheme: 'app',
  privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true },
}]);

function registerAppProtocol() {
  protocol.handle('app', request => {
    const { pathname } = new URL(request.url);
    const rel = decodeURIComponent(pathname === '/' ? '/index.html' : pathname);
    const filePath = path.join(SRC_DIR, path.normalize(rel));
    // منع الخروج من مجلد src (path traversal)
    if (!filePath.startsWith(SRC_DIR + path.sep)) return new Response('Forbidden', { status: 403 });
    return net.fetch(pathToFileURL(filePath).toString());
  });
}

// دالة إنشاء نافذة التطبيق الرئيسية
function createWindow() {
  const win = new BrowserWindow({
    width: 1280,          // عرض النافذة بالبكسل
    height: 820,          // ارتفاع النافذة بالبكسل
    minWidth: 400,        // أقل عرض مسموح
    minHeight: 600,       // أقل ارتفاع مسموح
    title: 'ELAMAR – Equipment Management', // عنوان شريط العنوان
    icon: path.join(__dirname, 'src', 'icon.png'), // أيقونة التطبيق
    webPreferences: {
      nodeIntegration: false,    // تعطيل Node.js في الصفحة (أمان)
      contextIsolation: true,    // عزل السياق (أمان)
      sandbox: true,             // تشغيل الصفحة في صندوق معزول (أمان)
      webSecurity: true,         // تفعيل حماية المتصفح (same-origin/CORS)
      preload: path.join(__dirname, 'preload.js'),
    },
    backgroundColor: '#0f172a', // لون خلفية النافذة قبل التحميل
    autoHideMenuBar: true,       // إخفاء شريط القوائم تلقائياً
  });

  Menu.setApplicationMenu(null); // إزالة قائمة التطبيق الافتراضية

  // فتح أي رابط خارجي في المتصفح، لا داخل نافذة التطبيق
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  // منع تنقل الصفحة لأي أصل خارج التطبيق
  win.webContents.on('will-navigate', (e, url) => {
    if (new URL(url).origin !== 'app://elamar') e.preventDefault();
  });

  win.loadURL('app://elamar/index.html'); // تحميل التطبيق
}

// عند جهوزية Electron: أنشئ النافذة
app.whenReady().then(() => {
  registerAppProtocol();
  createWindow();
  // على macOS: أعد فتح النافذة إذا ضغط على أيقونة Dock
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

// عند إغلاق كل النوافذ: أغلق التطبيق (إلا على macOS)
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
