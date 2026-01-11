// ================= FIREBASE IMPORTS =================
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-app.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut
} from "https://www.gstatic.com/firebasejs/10.13.0/firebase-auth.js";
import {
  getFirestore,
  doc,
  setDoc,
  getDoc
} from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";

// ================= FIREBASE CONFIG =================
const firebaseConfig = {
  apiKey: "AIzaSyBXGeHoQyXdoubD-a4Xfj-qXhfkpIY9dmk",
  authDomain: "mentalhealthgame-f2b03.firebaseapp.com",
  projectId: "mentalhealthgame-f2b03",
  storageBucket: "mentalhealthgame-f2b03.firebasestorage.app",
  messagingSenderId: "10088498967",
  appId: "1:10088498967:web:7da35e4f505858f7f4d952"
};

// ================= INITIALIZE =================
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// ===================================================
// ============ STRONG PASSWORD VALIDATOR =============
// ===================================================
function isStrongPassword(password) {
  return (
    password.length >= 12 &&
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /[0-9]/.test(password) &&
    /[^A-Za-z0-9]/.test(password) &&
    !/\s/.test(password)
  );
}

// ===================================================
// ============ ANTI-BRUTEFORCE CONFIG =================
// ===================================================
const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_DURATION = 10 * 60 * 1000; // 10 minutes

function getLoginAttempts() {
  return JSON.parse(localStorage.getItem("loginAttempts")) || {
    count: 0,
    lastAttempt: 0
  };
}

function setLoginAttempts(data) {
  localStorage.setItem("loginAttempts", JSON.stringify(data));
}

function resetLoginAttempts() {
  localStorage.removeItem("loginAttempts");
}

// ===================================================
// ===================== LOGIN =======================
// ===================================================
const loginForm = document.getElementById("loginForm");

if (loginForm) {
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const email = document.getElementById("username").value.trim();
    const password = document.getElementById("password").value.trim();

    // 🔐 Anti-bruteforce check
    const attempts = getLoginAttempts();
    if (
      attempts.count >= MAX_LOGIN_ATTEMPTS &&
      Date.now() - attempts.lastAttempt < LOCKOUT_DURATION
    ) {
      alert("❌ Too many failed attempts. Try again in 10 minutes.");
      return;
    }

    try {
      // 🔐 Firebase login
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      console.log("✅ Auth success UID:", user.uid);

      // 🔒 Admin check
      const adminRef = doc(db, "admins", user.uid);
      const adminSnap = await getDoc(adminRef);

      console.log("📄 Admin doc exists:", adminSnap.exists());

      if (!adminSnap.exists()) {
        alert("❌ Access denied. This account is not an admin.");
        await signOut(auth);
        return;
      }

      // ✅ SUCCESS → reset attempts
      resetLoginAttempts();

      alert("✅ Login successful!");
      localStorage.setItem("currentAdmin", user.email);
      window.location.href = "dashboard.html";

    } catch (error) {
      console.error("Login error:", error);

      // ❌ FAILED → increase attempts
      const attempts = getLoginAttempts();
      attempts.count += 1;
      attempts.lastAttempt = Date.now();
      setLoginAttempts(attempts);

      alert(`❌ Login failed (${attempts.count}/${MAX_LOGIN_ATTEMPTS})`);
    }
  });
}

// ===================================================
// =================== REGISTER ======================
// ===================================================
const registerForm = document.getElementById("registerForm");

if (registerForm) {
  registerForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const fullName = document.getElementById("fullName").value.trim();
    const contactNumber = document.getElementById("contactNumber").value.trim();
    const role = document.getElementById("role").value.trim();
    const email = document.getElementById("regUsername").value.trim();
    const password = document.getElementById("regPassword").value.trim();

    // 🔐 STRONG PASSWORD CHECK
    if (!isStrongPassword(password)) {
      alert(
        "❌ Weak Password\n\n" +
        "Password must have:\n" +
        "• 12+ characters\n" +
        "• Uppercase letter\n" +
        "• Lowercase letter\n" +
        "• Number\n" +
        "• Special character\n" +
        "• No spaces"
      );
      return;
    }

    try {
      // 🔐 Create auth account
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );

      const user = userCredential.user;

      console.log("🆕 Registered UID:", user.uid);

      // 🗂️ Create admin Firestore record
      await setDoc(doc(db, "admins", user.uid), {
        fullName,
        contactNumber,
        role,
        email,
        isAdmin: true,
        createdAt: new Date()
      });

      alert("✅ Admin registered successfully!");

      await signOut(auth);
      window.location.href = "index.html";

    } catch (error) {
      console.error("Registration error:", error);
      alert("❌ Registration failed: " + error.message);
    }
  });
}
