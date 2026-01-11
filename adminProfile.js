/* ================= FIREBASE SETUP ================= */

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  updatePassword,
  reauthenticateWithCredential,
  EmailAuthProvider,
  verifyBeforeUpdateEmail
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";

import {
  getFirestore,
  doc,
  getDoc,
  updateDoc
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBXGeHoQyXdoubD-a4Xfj-qXhfkpIY9dmk",
  authDomain: "mentalhealthgame-f2b03.firebaseapp.com",
  projectId: "mentalhealthgame-f2b03",
  storageBucket: "mentalhealthgame-f2b03.firebasestorage.app",
  messagingSenderId: "10088498967",
  appId: "1:10088498967:web:7da35e4f505858f7f4d952"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

/* ========================================================================== */
/*                          ADMIN PROFILE MODAL                               */
/* ========================================================================== */

document.addEventListener("DOMContentLoaded", () => {
  const adminModal = document.getElementById("adminModal");
  const closeAdminModal = document.getElementById("closeAdminModal");
  const editAdminBtn = document.getElementById("editAdminBtn");
  const saveAdminBtn = document.getElementById("saveAdminBtn");
  const profileImg = document.getElementById("adminProfilePic");
  const profileInput = document.getElementById("profileImageInput");

  let uploadedImageBase64 = null;

  /* ================= LOAD PROFILE ================= */

  function loadAdminProfile() {
    const savedProfile = localStorage.getItem("adminProfile");
    if (!savedProfile) return;

    const data = JSON.parse(savedProfile);

    adminName.value = data.fullName || "";
    adminEmail.value = data.email || "";
    adminContact.value = data.contactNumber || "";
    adminRole.value = data.role || "Administrator";

    if (data.profileImage) updateAllProfileImages(data.profileImage);
  }

  /* ================= UI HELPERS ================= */

  function updateAllProfileImages(src) {
    [
      document.querySelector(".sidebar-profile .profile-img"),
      document.querySelector(".header-profile-img"),
      document.getElementById("adminProfilePic")
    ].forEach(img => img && (img.src = src));
  }

  function resetEditMode() {
    document.querySelectorAll(".admin-field").forEach(f =>
      f.setAttribute("readonly", "readonly")
    );

    saveAdminBtn.style.display = "none";
    editAdminBtn.style.display = "inline-block";
    profileInput.style.display = "none";
    uploadedImageBase64 = null;
  }

  /* ================= MODAL CONTROLS ================= */

  window.showAdminProfile = () => {
    adminModal.classList.add("show");
  };

  closeAdminModal.addEventListener("click", () => {
    adminModal.classList.remove("show");
    resetEditMode();
  });

  window.addEventListener("click", e => {
    if (e.target === adminModal) {
      adminModal.classList.remove("show");
      resetEditMode();
    }
  });

  editAdminBtn.addEventListener("click", () => {
    document.querySelectorAll(".admin-field").forEach(f =>
      f.removeAttribute("readonly")
    );
    saveAdminBtn.style.display = "inline-block";
    editAdminBtn.style.display = "none";
    profileInput.style.display = "block";
  });

  /* ================= IMAGE UPLOAD ================= */

  profileImg.addEventListener("click", () => {
    if (profileInput.style.display === "block") profileInput.click();
  });

  profileInput.addEventListener("change", e => {
    const file = e.target.files[0];
    if (!file || !file.type.startsWith("image/")) return;

    const reader = new FileReader();
    reader.onload = ev => {
      uploadedImageBase64 = ev.target.result;
      updateAllProfileImages(uploadedImageBase64);
      alert("Image selected. Click Save.");
    };
    reader.readAsDataURL(file);
  });

  /* ================= SAVE PROFILE ================= */

  saveAdminBtn.addEventListener("click", async () => {
    const user = auth.currentUser;
    if (!user) return alert("Session expired.");

    const fullName = adminName.value.trim();
    const email = adminEmail.value.trim();
    const contactNumber = adminContact.value.trim();
    const role = adminRole.value.trim();

    const currentPassword = prompt("Enter CURRENT password:");
    if (!currentPassword) return;

    try {
      /* 🔐 REAUTHENTICATE */
      const credential = EmailAuthProvider.credential(
        user.email,
        currentPassword
      );
      await reauthenticateWithCredential(user, credential);

      /* 🔑 UPDATE PASSWORD FIRST */
      const newPassword = prompt("New password (optional):");
      if (newPassword && newPassword.length >= 6) {
        await updatePassword(user, newPassword);
      }

      /* 📧 EMAIL CHANGE (VERIFICATION REQUIRED) */
      let pendingEmail = null;
      if (email && email !== user.email) {
        await verifyBeforeUpdateEmail(user, email);
        pendingEmail = email;
        alert("📧 Verification email sent to the NEW address.");
      }

      /* 🧾 FIRESTORE UPDATE */
      await updateDoc(doc(db, "admins", user.uid), {
        fullName,
        contactNumber,
        role,
        pendingEmail,
        updatedAt: new Date()
      });

      alert("✅ Profile updated successfully");
      resetEditMode();
      adminModal.classList.remove("show");

    } catch (err) {
      console.error(err.code, err.message);
      alert(`${err.code}\n${err.message}`);
    }
  });

  loadAdminProfile();
});

/* ========================================================================== */
/*             AUTH → FIRESTORE EMAIL SYNC                                    */
/* ========================================================================== */

onAuthStateChanged(auth, async (user) => {
  if (!user) return;

  const adminRef = doc(db, "admins", user.uid);
  const snap = await getDoc(adminRef);
  if (!snap.exists()) return;

  const data = snap.data();

  if (
    user.emailVerified &&
    data.pendingEmail &&
    user.email === data.pendingEmail
  ) {
    await updateDoc(adminRef, {
      email: user.email,
      pendingEmail: null
    });
  }
});

/* ========================================================================== */
/*             UPDATE SIDEBAR AND HEADER WITH ADMIN INFO                      */
/* ========================================================================== */

function loadSidebarAdminProfile() {
  const sidebarName = document.getElementById("sidebarProfileName");
  const headerName = document.getElementById("headerProfileName");
  const sidebarPic = document.getElementById("sidebarProfilePic");
  const headerPic = document.getElementById("headerProfilePic");

  onAuthStateChanged(auth, async (user) => {
    if (!user) return (window.location.href = "login.html");

    try {
      const adminRef = doc(db, "admins", user.uid);
      const adminSnap = await getDoc(adminRef);
      if (!adminSnap.exists()) return;

      const data = adminSnap.data();

      if (sidebarName) sidebarName.textContent = data.fullName || "Admin";
      if (headerName) headerName.textContent = data.fullName || "Admin";
      if (sidebarPic && data.profileImage) sidebarPic.src = data.profileImage;
      if (headerPic && data.profileImage) headerPic.src = data.profileImage;

      localStorage.setItem("adminProfile", JSON.stringify(data));
    } catch (err) {
      console.error("Sidebar profile load failed:", err);
    }
  });
}

document.addEventListener("DOMContentLoaded", loadSidebarAdminProfile);
