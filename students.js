// js/students.js
import { db } from "./firebaseConfig.js";
import {
  collection,
  onSnapshot,
  setDoc,
  doc,
  getDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  query,
  where,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";



/* ========================================================================== */
/*                              HELPER FUNCTIONS                              */
/* ========================================================================== */

// Password hashing function (same as in Unity)
function hashPassword(password) {
  return CryptoJS.SHA256(password).toString();
}

/* ========================================================================== */
/*                            DOM ELEMENT REFERENCES                          */
/* ========================================================================== */

const studentsCol = collection(db, "students");
const responsesCol = collection(db, "responses");
const resultsCol = collection(db, "results");

// Table elements
const tableBody = document.querySelector("#studentsTable tbody");
const gradeFilter = document.getElementById("gradeFilter");
const searchInput = document.getElementById("searchInput");

// Modal elements
const studentModal = document.getElementById("studentModal");
const studentModalTitle = document.getElementById("studentModalTitle");
const closeStudentModalBtn = document.getElementById("closeStudentModal");
const cancelStudentModalBtn = document.getElementById("cancelStudentModal");
const studentForm = document.getElementById("studentForm");

// Form inputs
const studentIdInput = document.getElementById("studentId");
const studentNameInput = document.getElementById("studentName");
const studentGradeInput = document.getElementById("studentGrade");
const studentSectionInput = document.getElementById("studentSection");
const studentGenderInput = document.getElementById("studentGender");
const studentUsernameInput = document.getElementById("studentUsername");
const studentPasswordInput = document.getElementById("studentPassword");

// Pagination elements
const prevPageBtn = document.getElementById("prevPage");
const nextPageBtn = document.getElementById("nextPage");
const pageInfo = document.getElementById("pageInfo");

// Sidebar toggle
const menuToggle = document.querySelector(".menu-toggle");
const sidebar = document.querySelector(".sidebar");
const mainContent = document.querySelector(".main-content");

/* ========================================================================== */
/*                           PAGINATION VARIABLES                             */
/* ========================================================================== */

let latestSnapshot = null;
let filteredStudents = [];
let currentPage = 1;
const rowsPerPage = 10;

/* ========================================================================== */
/*                          FILTER & RENDER FUNCTIONS                         */
/* ========================================================================== */

function applyFiltersAndSearch() {
  if (!latestSnapshot) {
    filteredStudents = [];
    return;
  }

  const gradeValue = gradeFilter.value;
  const searchValue = searchInput.value.toLowerCase().trim();

  filteredStudents = latestSnapshot.docs
    .map(docSnap => ({ id: docSnap.id, data: docSnap.data() }))
    .filter(student => {
      const s = student.data;
      const fullName = s.FullName || "";
      const gradeLevel = String(s.GradeLevel || "");
      const section = s.Section || "";
      const gender = s.Gender || "";
      const username = s.UserName || "";

      const matchesGrade = gradeValue === "all" || gradeLevel === gradeValue;
      const matchesSearch =
        fullName.toLowerCase().includes(searchValue) ||
        username.toLowerCase().includes(searchValue) ||
        gradeLevel.toLowerCase().includes(searchValue) ||
        section.toLowerCase().includes(searchValue) ||
        gender.toLowerCase().includes(searchValue);

      return matchesGrade && matchesSearch;
    });

      // ⬇️ NEW: SORT ALPHABETICALLY (A → Z)
  filteredStudents.sort((a, b) => {
    const nameA = (a.data.FullName || "").toLowerCase();
    const nameB = (b.data.FullName || "").toLowerCase();
    return nameA.localeCompare(nameB);
  });

  currentPage = 1;
  renderCurrentPage();
}

function renderCurrentPage() {
  tableBody.innerHTML = "";

  const totalPages = Math.ceil(filteredStudents.length / rowsPerPage);
  const startIndex = (currentPage - 1) * rowsPerPage;
  const endIndex = startIndex + rowsPerPage;
  const studentsToShow = filteredStudents.slice(startIndex, endIndex);

  studentsToShow.forEach(student => {
    const s = student.data;
    const fullName = s.FullName || "";
    const gradeLevel = s.GradeLevel || "";
    const section = s.Section || "";
    const gender = s.Gender || "";
    const username = s.UserName || "";

    const row = document.createElement("tr");
    row.innerHTML = `
      <td>
        <div class="student-info">
          <div class="student-avatar">${fullName.charAt(0).toUpperCase() || ""}</div>
          <div class="student-name">${fullName}</div>
        </div>
      </td>
      <td>${username}</td>
      <td>${gradeLevel ? `Grade ${gradeLevel}` : ""}</td>
      <td>${section}</td>
      <td>${gender}</td>
      <td class="action-buttons">
        <button class="btn-icon edit" onclick="editStudent('${student.id}')">✏</button>
        <button class="btn-icon archive" onclick="archiveStudent('${student.id}')">📦</button>
      </td>
    `;
    tableBody.appendChild(row);
  });

  updatePaginationControls(totalPages);
}

function updatePaginationControls(totalPages) {
  if (totalPages === 0) {
    pageInfo.textContent = "No students found";
    prevPageBtn.disabled = true;
    nextPageBtn.disabled = true;
  } else {
    pageInfo.textContent = `Page ${currentPage} of ${totalPages}`;
    prevPageBtn.disabled = currentPage === 1;
    nextPageBtn.disabled = currentPage === totalPages;
  }
}

/* ========================================================================== */
/*                           REAL-TIME LISTENER                               */
/* ========================================================================== */

onSnapshot(studentsCol, (snapshot) => {
  latestSnapshot = snapshot;
  applyFiltersAndSearch();
});

/* ========================================================================== */
/*                          PAGINATION EVENT HANDLERS                         */
/* ========================================================================== */

prevPageBtn.addEventListener("click", () => {
  if (currentPage > 1) {
    currentPage--;
    renderCurrentPage();
  }
});

nextPageBtn.addEventListener("click", () => {
  const totalPages = Math.ceil(filteredStudents.length / rowsPerPage);
  if (currentPage < totalPages) {
    currentPage++;
    renderCurrentPage();
  }
});

/* ========================================================================== */
/*                         FILTER & SEARCH HANDLERS                           */
/* ========================================================================== */

gradeFilter.addEventListener("change", applyFiltersAndSearch);
searchInput.addEventListener("input", applyFiltersAndSearch);

/* ========================================================================== */
/*                           MODAL CONTROL FUNCTIONS                          */
/* ========================================================================== */

function openStudentModal() {
  studentModal.classList.add("show");
}

function closeStudentModal() {
  studentModal.classList.remove("show");
}

closeStudentModalBtn.addEventListener("click", closeStudentModal);
cancelStudentModalBtn.addEventListener("click", closeStudentModal);

/* ========================================================================== */
/*                           ADD STUDENT FUNCTION                             */
/* ========================================================================== */

window.addStudent = function () {
  studentModalTitle.textContent = "Add Student";
  studentForm.reset();
  studentIdInput.value = "";
  studentPasswordInput.required = true;
  openStudentModal();
};

/* ========================================================================== */
/*                           EDIT STUDENT FUNCTION                            */
/* ========================================================================== */

window.editStudent = async function (id) {
  try {
    const docRef = doc(db, "students", id);
    const snap = await getDoc(docRef);
    if (!snap.exists()) {
      alert("Student not found.");
      return;
    }

    const s = snap.data();
    studentModalTitle.textContent = "Edit Student";
    studentIdInput.value = id;
    studentNameInput.value = s.FullName || "";
    studentGradeInput.value = s.GradeLevel || "";
    studentSectionInput.value = s.Section || "";
    studentGenderInput.value = s.Gender || "";
    studentUsernameInput.value = s.UserName || id;
    studentPasswordInput.value = "";
    studentPasswordInput.required = false;

    openStudentModal();
  } catch (err) {
    console.error("Error editing student:", err);
    alert("Failed to open student form.");
  }
};

/* ========================================================================== */
/*                         SAVE STUDENT (ADD/UPDATE)                          */
/* ========================================================================== */

studentForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const id = studentIdInput.value.trim();
  const name = studentNameInput.value.trim();
  const grade = studentGradeInput.value.trim();
  const section = studentSectionInput.value.trim();
  const gender = studentGenderInput.value;
  const username = studentUsernameInput.value.trim();
  const password = studentPasswordInput.value.trim();

  if (!name || !grade || !section || !gender || !username) {
    alert("Please fill in all required fields.");
    return;
  }

  try {
    if (id) {
      const updateData = {
        FullName: name,
        GradeLevel: grade,
        Section: section,
        Gender: gender,
        UserName: username,
      };
      if (password) updateData.Password = hashPassword(password);
      await updateDoc(doc(db, "students", id), updateData);
      alert("Student updated successfully.");
    } else {
      if (!password) {
        alert("Password is required for new students.");
        return;
      }
      await setDoc(doc(db, "students", username), {
        FullName: name,
        UserName: username,
        Password: hashPassword(password),
        GradeLevel: grade,
        Section: section,
        Gender: gender,
      });
      alert("Student added successfully.");
    }
    closeStudentModal();
  } catch (err) {
    console.error("Save error:", err);
    alert("Failed to save student.");
  }
});

/* ========================================================================== */
/*                         ARCHIVE STUDENT FUNCTION                           */
/* ========================================================================== */

window.archiveStudent = async function (id) {
  if (!confirm("Archive this student? Their responses and results will also be archived.")) return;

  try {
    // 1️⃣ Fetch student document
    const studentRef = doc(db, "students", id);
    const studentSnap = await getDoc(studentRef);
    if (!studentSnap.exists()) {
      alert("Student not found.");
      return;
    }

    const studentData = studentSnap.data();
    const fullName = (studentData.FullName || "").trim();

    // 2️⃣ Move student to archived_students
    await setDoc(doc(db, "archived_students", id), {
      ...studentData,
      archivedAt: new Date(),
    });

    // 3️⃣ Archive responses by fullName
    const respQuery = query(responsesCol, where("fullName", "==", fullName));
    const respSnap = await getDocs(respQuery);
    for (const resp of respSnap.docs) {
      await setDoc(doc(db, "archived_responses", resp.id), {
        ...resp.data(),
        archivedAt: new Date(),
      });
      await deleteDoc(resp.ref);
    }

    // 4️⃣ Archive results by fullName
    const resultQuery = query(resultsCol, where("fullName", "==", fullName));
    const resultSnap = await getDocs(resultQuery);
    for (const result of resultSnap.docs) {
      await setDoc(doc(db, "archived_results", result.id), {
        ...result.data(),
        archivedAt: new Date(),
      });
      await deleteDoc(result.ref);
    }

    // 5️⃣ Delete student from active collection
    await deleteDoc(studentRef);

    alert("✅ Student and related data archived successfully!");
  } catch (err) {
    console.error("Archive error:", err);
    alert("❌ Failed to archive student.");
  }
};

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