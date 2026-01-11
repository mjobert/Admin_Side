import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getFirestore, collection, getDocs, doc, getDoc, updateDoc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { 
  getAuth, 
  onAuthStateChanged, 
  signOut, 
  updateEmail, 
  updatePassword,
  reauthenticateWithCredential,
  EmailAuthProvider 
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";

import { getStorage, ref, uploadBytes, getDownloadURL } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-storage.js";

/* ========================================================================== */
/*                            FIREBASE CONFIGURATION                          */
/* ========================================================================== */

const firebaseConfig = {
  apiKey: "AIzaSyBXGeHoQyXdoubD-a4Xfj-qXhfkpIY9dmk",
  authDomain: "mentalhealthgame-f2b03.firebaseapp.com",
  projectId: "mentalhealthgame-f2b03",
  storageBucket: "mentalhealthgame-f2b03.firebasestorage.app",
  messagingSenderId: "10088498967",
  appId: "1:10088498967:web:7da35e4f505858f7f4d952"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);
const storage = getStorage(app);

/* ========================================================================== */
/*                         LOAD LOGGED-IN ADMIN PROFILE                       */
/* ========================================================================== */

let authChecked = false;

onAuthStateChanged(auth, async (user) => {
  // Prevent premature redirect
  if (!authChecked) {
    authChecked = true;
  }

  if (!user) {
    console.log("🚫 No admin logged in. Redirecting...");
    window.location.href = "index.html"; // use SAME login page as auth.js
    return;
  }

  console.log("✅ Admin logged in:", user.uid);

  try {
    const adminRef = doc(db, "admins", user.uid);
    const adminSnap = await getDoc(adminRef);

    if (!adminSnap.exists()) {
      console.warn("⚠️ Authenticated but not an admin");
      await signOut(auth);
      window.location.href = "index.html";
      return;
    }

    const adminData = adminSnap.data();

    // Fill modal fields
    document.getElementById("adminName").value = adminData.fullName || "";
    document.getElementById("adminEmail").value = adminData.email || "";
    document.getElementById("adminContact").value = adminData.contactNumber || "";
    document.getElementById("adminRole").value = adminData.role || "Administrator";

    // Update header & sidebar
    document.getElementById("sidebarProfileName").textContent = adminData.fullName || "Admin";
    document.getElementById("headerProfileName").textContent = adminData.fullName || "Admin";

  } catch (error) {
    console.error("❌ Error loading admin profile:", error);
    window.location.href = "index.html";
  }
});


// onAuthStateChanged(auth, async (user) => {
//   if (user) {
//     console.log("✅ Admin logged in:", user.uid);

//     try {
//       const adminRef = doc(db, "admins", user.uid);
//       const adminSnap = await getDoc(adminRef);

//       if (adminSnap.exists()) {
//         const adminData = adminSnap.data();

//         console.log("📋 Admin Firestore data:", adminData);

//         // Fill modal fields
//         document.getElementById("adminName").value = adminData.fullName || "";
//         document.getElementById("adminEmail").value = adminData.email || "";
//         document.getElementById("adminContact").value = adminData.contactNumber || "";
//         document.getElementById("adminRole").value = adminData.role || "Administrator";

//         // Update header & sidebar
//         document.getElementById("sidebarProfileName").textContent = adminData.fullName || "Admin";
//         document.getElementById("headerProfileName").textContent = adminData.fullName || "Admin";

//         // Optional: cache locally
//         localStorage.setItem("adminProfile", JSON.stringify(adminData));

        
//       } else {
//         console.warn("⚠️ No admin data found for this user UID in Firestore.");
//       }

//     } catch (error) {
//       console.error("❌ Error fetching admin profile:", error);
//     }
//   } else {
//     console.log("🚫 No admin is logged in. Redirecting to login page...");
//     window.location.href = "login.html"; // redirect if not logged in
//   }
// });


/* ========================================================================== */
/*                          PROFILE DROPDOWN TOGGLE                           */
/* ========================================================================== */

function initProfileDropdown() {
  const profileDropdown = document.querySelector('.profile-dropdown');
  const profileMenu = document.querySelector('.profile-menu');
  
  if (profileDropdown && profileMenu) {
    // Toggle dropdown on click
    profileDropdown.addEventListener('click', function(e) {
      e.stopPropagation();
      profileMenu.classList.toggle('active');
    });
    
    // Close dropdown when clicking outside
    document.addEventListener('click', function(e) {
      if (!profileDropdown.contains(e.target)) {
        profileMenu.classList.remove('active');
      }
    });
    
    // Close dropdown when clicking menu items
    const menuItems = profileMenu.querySelectorAll('.profile-menu-item');
    menuItems.forEach(item => {
      item.addEventListener('click', function() {
        setTimeout(() => {
          profileMenu.classList.remove('active');
        }, 100);
      });
    });
  }
}

/* ========================================================================== */
/*                          LOAD DASHBOARD DATA                               */
/* ========================================================================== */

document.addEventListener("DOMContentLoaded", async () => {
  // Initialize profile dropdown
  initProfileDropdown();

  

  try {
    // Fetch all students
    const studentsSnapshot = await getDocs(collection(db, "students"));
    document.getElementById("totalStudents").textContent = studentsSnapshot.size;

    // Fetch all results
    const resultsSnapshot = await getDocs(collection(db, "results"));
    document.getElementById("gamesPlayed").textContent = resultsSnapshot.size;

    // Fetch all parents
    const parentsSnapshot = await getDocs(collection(db, "parents"));
    document.getElementById("totalParents").textContent = parentsSnapshot.size;

    /* ======================================================================
       📊 Monthly Comparison Chart by Disorder
       ====================================================================== */
    const disorders = ["Anxiety", "Depression", "ADHD", "ASD"];
    const monthlyDisorderCounts = {};
    disorders.forEach(d => monthlyDisorderCounts[d] = Array(12).fill(0));

    resultsSnapshot.forEach(doc => {
      const data = doc.data();

      if (data.timestamp && data.predictedDisorder && data.scores) {
        const date = data.timestamp.toDate();
        const month = date.getMonth(); // 0 = Jan, 11 = Dec
        const disorder = data.predictedDisorder;

        // Make sure disorder exists in scores and check >40
        if (data.scores[disorder] && data.scores[disorder] > 40) {
          monthlyDisorderCounts[disorder][month] += 1;
        }
      }
    });

    // Chart labels
    const labels = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", 
                    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

    const ctxBar = document.getElementById("monthlyBarChart").getContext("2d");

    new Chart(ctxBar, {
      type: "bar",
      data: {
        labels: labels,
        datasets: [
          {
            label: "Anxiety",
            data: monthlyDisorderCounts["Anxiety"],
            backgroundColor: "rgba(255, 99, 132, 0.7)"
          },
          {
            label: "Depression",
            data: monthlyDisorderCounts["Depression"],
            backgroundColor: "rgba(54, 162, 235, 0.7)"
          },
          {
            label: "ADHD",
            data: monthlyDisorderCounts["ADHD"],
            backgroundColor: "rgba(255, 206, 86, 0.7)"
          },
          {
            label: "ASD",
            data: monthlyDisorderCounts["ASD"],
            backgroundColor: "rgba(75, 192, 192, 0.7)"
          }
        ]
      },
      options: {
        responsive: true,
        plugins: {
          legend: { display: true },
          tooltip: {
            callbacks: {
              label: function(context) {
                return `${context.dataset.label}: ${context.raw} students`;
              }
            }
          },
          title: {
            display: true,
            text: "📊 Monthly Comparison of Students with High Disorder Scores (>40)"
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            max: 100,
            title: { display: true, text: "Number of Students" }
          },
          x: {
            title: { display: true, text: "Months" }
          }
        }
      }
    });

  } catch (error) {
    console.error("Error loading dashboard data:", error);
  }
});
/* ========================================================================== */
/*                            USER INFO MODAL LOGIC                           */
/* ========================================================================== */

document.addEventListener("DOMContentLoaded", () => {
  const modal = document.getElementById("infoModal");
  const closeBtn = document.getElementById("closeInfoModal");
  const editBtn = document.getElementById("editInfoBtn");
  const saveBtn = document.getElementById("saveInfoBtn");
  const formFields = document.querySelectorAll(".info-field");

  // Show modal with student info
  window.showStudentInfo = (studentData) => {
    modal.classList.add("show");
    document.getElementById("studentName").value = studentData.name || "";
    document.getElementById("studentGrade").value = studentData.grade || "";
    document.getElementById("studentSection").value = studentData.section || "";
    document.getElementById("studentParent").value = studentData.parentName || "";
  };

  // Close modal
  closeBtn.addEventListener("click", () => modal.classList.remove("show"));
  window.addEventListener("click", (e) => {
    if (e.target === modal) modal.classList.remove("show");
  });

  // Edit mode toggle
  editBtn.addEventListener("click", () => {
    formFields.forEach(f => f.removeAttribute("readonly"));
    saveBtn.style.display = "inline-block";
    editBtn.style.display = "none";
  });

  // Save changes (update Firestore)
  saveBtn.addEventListener("click", async () => {
    const updatedData = {
      name: document.getElementById("studentName").value,
      grade: document.getElementById("studentGrade").value,
      section: document.getElementById("studentSection").value,
      parentName: document.getElementById("studentParent").value
    };

    try {
      const docId = document.getElementById("studentId").value;
      await updateDoc(doc(db, "students", docId), updatedData);

      alert("Student information updated successfully!");
      modal.classList.remove("show");
    } catch (error) {
      console.error("Error updating student:", error);
      alert("Failed to update information.");
    }
  });
});

