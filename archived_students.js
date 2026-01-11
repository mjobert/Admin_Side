// js/archived_students.js
import { db } from "./firebaseConfig.js";
import {
  collection,
  onSnapshot,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  query,
  where,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

/* ========================================================================== */
/*                          DOM ELEMENT REFERENCES                            */
/* ========================================================================== */

const tableBody = document.getElementById("archivedStudentsTable");
const searchInput = document.getElementById("searchInput");
const menuToggle = document.querySelector(".menu-toggle");
const sidebar = document.querySelector(".sidebar");
const mainContent = document.querySelector(".main-content");

const archivedStudentsCol = collection(db, "archived_students");
const archivedResponsesCol = collection(db, "archived_responses");
const archivedResultsCol = collection(db, "archived_results");
const responsesCol = collection(db, "responses");
const resultsCol = collection(db, "results");

/* ========================================================================== */
/*                            REAL-TIME LISTENER                              */
/* ========================================================================== */

let archivedStudents = [];

onSnapshot(archivedStudentsCol, (snapshot) => {
  archivedStudents = snapshot.docs.map((docSnap) => ({
    id: docSnap.id,
    data: docSnap.data(),
  }));
  renderTable(archivedStudents);
});

/* ========================================================================== */
/*                            RENDER FUNCTION                                 */
/* ========================================================================== */

function renderTable(students) {
  tableBody.innerHTML = "";

  if (!students.length) {
    tableBody.innerHTML = `<tr><td colspan="6" style="text-align:center;">No archived students found</td></tr>`;
    return;
  }

  students.forEach((student) => {
    const s = student.data;
    const fullName = s.FullName || "Unknown";
    const grade = s.GradeLevel ? `Grade ${s.GradeLevel}` : "N/A";
    const section = s.Section || "N/A";
    const archivedDate = s.archivedAt
      ? new Date(s.archivedAt.seconds * 1000).toLocaleDateString()
      : "N/A";

    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${student.id}</td>
      <td>${fullName}</td>
      <td>${grade}</td>
      <td>${section}</td>
      <td>${archivedDate}</td>
      <td>
        <button class="btn-restore" data-id="${student.id}">Restore</button>
        <button class="btn-delete" data-id="${student.id}">Delete</button>
      </td>
    `;
    tableBody.appendChild(row);
  });
}

/* ========================================================================== */
/*                            SEARCH FUNCTION                                 */
/* ========================================================================== */

searchInput.addEventListener("input", (e) => {
  const searchValue = e.target.value.toLowerCase();
  const filtered = archivedStudents.filter((s) => {
    const data = s.data;
    const fullName = (data.FullName || "").toLowerCase();
    const id = (s.id || "").toLowerCase();
    return fullName.includes(searchValue) || id.includes(searchValue);
  });
  renderTable(filtered);
});

/* ========================================================================== */
/*                            ACTION BUTTONS                                  */
/* ========================================================================== */

tableBody.addEventListener("click", async (e) => {
  const id = e.target.dataset.id;
  if (!id) return;

  // ✅ Restore student
  if (e.target.classList.contains("btn-restore")) {
    if (!confirm(`Restore student ${id}?`)) return;

    try {
      const archivedRef = doc(db, "archived_students", id);
      const snap = await getDoc(archivedRef);
      if (!snap.exists()) {
        alert("Student not found in archive.");
        return;
      }

      const data = snap.data();
      const fullName = (data.FullName || "").trim();

      // 1️⃣ Move student back to active "students"
      await setDoc(doc(db, "students", id), {
        ...data,
        restoredAt: new Date(),
      });

      // 2️⃣ Restore responses from archived_responses
      const respQuery = query(archivedResponsesCol, where("fullName", "==", fullName));
      const respSnap = await getDocs(respQuery);
      for (const resp of respSnap.docs) {
        await setDoc(doc(responsesCol, resp.id), {
          ...resp.data(),
          restoredAt: new Date(),
        });
        await deleteDoc(resp.ref);
      }

      // 3️⃣ Restore results from archived_results
      const resultQuery = query(archivedResultsCol, where("fullName", "==", fullName));
      const resultSnap = await getDocs(resultQuery);
      for (const result of resultSnap.docs) {
        await setDoc(doc(resultsCol, result.id), {
          ...result.data(),
          restoredAt: new Date(),
        });
        await deleteDoc(result.ref);
      }

      // 4️⃣ Delete from archived_students
      await deleteDoc(archivedRef);

      alert("✅ Student, responses, and results restored successfully!");
    } catch (err) {
      console.error("Restore error:", err);
      alert("❌ Failed to restore student.");
    }
  }

  // 🗑️ Permanently delete student
  if (e.target.classList.contains("btn-delete")) {
    if (!confirm(`Permanently delete student ${id}? This cannot be undone.`))
      return;
    try {
      await deleteDoc(doc(db, "archived_students", id));
      alert("🗑️ Student permanently deleted.");
    } catch (err) {
      console.error("Delete error:", err);
      alert("❌ Failed to delete student.");
    }
  }
});

/* ========================================================================== */
/*                          SIDEBAR TOGGLE HANDLER                            */
/* ========================================================================== */

menuToggle.addEventListener("click", () => {
  sidebar.classList.toggle("open");
  mainContent.classList.toggle("sidebar-open");
});
// ==========================================================================
// PROFILE DROPDOWN TOGGLE (shared for all pages)
// ==========================================================================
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

document.addEventListener("DOMContentLoaded", () => {
  initProfileDropdown();
});
