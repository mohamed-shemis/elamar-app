import { auth, db } from "./firebase.js";
import { signInWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

const errText = e => (e && (e.message || e.code)) || String(e || "Unknown error");

document.getElementById("loginBtn").onclick = async () => {

  const email = document.getElementById("email").value;
  const password = document.getElementById("password").value;

  let userCred;
  try {
    userCred = await signInWithEmailAndPassword(auth, email, password);
  } catch (error) {
    console.error("Login failed:", error);
    alert(error.code === "auth/invalid-credential" ? "Wrong email or password" : errText(error));
    return;
  }

  const user = userCred.user;

  let snap;
  try {
    snap = await getDoc(doc(db, "users", user.uid));
  } catch (error) {
    console.error("Could not read user profile:", error);
    alert("Could not load your profile: " + errText(error));
    return;
  }

  if (!snap.exists()) {
    console.error("No profile document for uid", user.uid);
    alert("User not found in database");
    return;
  }

  window.location.href = "dashboard.html";
};
