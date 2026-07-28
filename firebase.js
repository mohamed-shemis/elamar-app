// تهيئة Firebase – يُستخدم من login.js وباقي الصفحات
// ملاحظة: إعدادات Firebase للويب (apiKey/appId) ليست أسراراً، فهي تُرسل للمتصفح دائماً.
// الحماية الحقيقية تأتي من قواعد الأمان (Security Rules) على السيرفر – راجع database.rules.json
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyDWN6XcR4pVu4KO7YHWKvSC3F3oMdfPd30",
  authDomain: "elamar-erp.firebaseapp.com",
  projectId: "elamar-erp",
  storageBucket: "elamar-erp.firebasestorage.app",
  messagingSenderId: "802572455002",
  appId: "1:802572455002:web:0d67fecc8024127f889c63"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
