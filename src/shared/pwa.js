'use strict';

// ── متغيرات PWA ──────────────────────────────────────────────
let _deferredPrompt = null;   // حدث تثبيت Android Chrome
let _pwaShown = false;        // هل تم عرض البانر؟

// ── تسجيل Service Worker ─────────────────────────────────────
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' })
      .then(reg => {
        console.log('✅ SW registered');
        // تحقق من تحديثات
        reg.addEventListener('updatefound', () => {
          const newWorker = reg.installing;
          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              // يوجد تحديث - يمكن إشعار المستخدم
              console.log('🔄 Update available');
            }
          });
        });
      })
      .catch(err => console.log('SW error:', err));
  });
}

// ── Android Chrome: اعتراض حدث التثبيت ──────────────────────
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  _deferredPrompt = e;
  
  // عرض البانر بعد 4 ثواني إذا لم يُرفض من قبل
  if (!localStorage.getItem('pwa_dismissed') && !_pwaShown) {
    setTimeout(showPWABanner, 4000);
  }
});

// ── عرض بانر التثبيت ─────────────────────────────────────────
function showPWABanner() {
  if (_pwaShown) return;
  
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const isInStandalone = window.matchMedia('(display-mode: standalone)').matches 
                      || window.navigator.standalone;
  
  // لا تعرض البانر إذا كان التطبيق مثبّتاً بالفعل
  if (isInStandalone) return;
  
  const btn = el('pwa-install-btn');

  if (isIOS) {
    // تعليمات خاصة بـ iPhone/iPad (Safari لا يدعم beforeinstallprompt)
    setText('pwa-title', L('Install ELAMAR on iPhone/iPad','ثبّت ELAMAR على iPhone/iPad'));
    setHTML('pwa-sub', L(
      '📱 Tap <strong>Share</strong> <span style="font-size:16px;">⎙</span> then <strong>"Add to Home Screen"</strong>',
      '📱 اضغط <strong>مشاركة</strong> <span style="font-size:16px;">⎙</span> ثم <strong>"إضافة للشاشة الرئيسية"</strong>'));
    if (btn) {
      setText('pwa-install-txt', L('Got it ✓','فهمت ✓'));
      btn.onclick = dismissPWA;
    }
  } else {
    // Android / Desktop
    setText('pwa-title', L('Install ELAMAR App','ثبّت تطبيق ELAMAR'));
    setText('pwa-sub', L('Works offline as a real native app','يعمل بدون إنترنت كتطبيق حقيقي على هاتفك'));
  }

  setText('pwa-later-btn', L('Later','لاحقاً'));
  show('pwa-banner','block');
  _pwaShown = true;
}

// ── تثبيت التطبيق (Android Chrome) ──────────────────────────
async function installPWA() {
  if (_deferredPrompt) {
    // عرض حوار التثبيت الرسمي من Android
    _deferredPrompt.prompt();
    const { outcome } = await _deferredPrompt.userChoice;
    console.log('PWA install outcome:', outcome);
    _deferredPrompt = null;
  }
  
  dismissPWA();
}

// ── رفض عرض التثبيت ─────────────────────────────────────────
function dismissPWA() {
  const banner = el('pwa-banner');
  if (banner) {
    banner.style.animation = 'none';
    banner.style.transition = 'opacity .3s, transform .3s';
    banner.style.opacity = '0';
    banner.style.transform = 'translateY(20px)';
    setTimeout(() => banner.style.display = 'none', 300);
  }
  localStorage.setItem('pwa_dismissed', Date.now().toString());
}

// ── تطبيق مثبّت بالفعل ──────────────────────────────────────
window.addEventListener('appinstalled', () => {
  show('pwa-banner','none');
  _deferredPrompt = null;
  console.log('✅ PWA installed!');
  // مبروك! يمكن عرض رسالة
  setTimeout(() => {
    if (typeof toast === 'function') {
      toast(L('🎉 App installed successfully!','🎉 تم تثبيت التطبيق بنجاح!'));
    }
  }, 1000);
});

// ── إظهار البانر عند تغيير اللغة ────────────────────────────
const _origToggleLang = window.toggleLang;
if (typeof _origToggleLang === 'function') {
  window.toggleLang = function() {
    _origToggleLang();
    // تحديث نص البانر إذا كان مرئياً
    const banner = el('pwa-banner');
    if (banner && banner.style.display !== 'none') {
      _pwaShown = false;
      showPWABanner();
    }
  };
}

// ── إعادة ضبط رفض التثبيت بعد 7 أيام ────────────────────────
const dismissed = localStorage.getItem('pwa_dismissed');
if (dismissed) {
  const daysSince = (Date.now() - parseInt(dismissed)) / (1000 * 60 * 60 * 24);
  if (daysSince > 7) {
    localStorage.removeItem('pwa_dismissed');
  }
}
