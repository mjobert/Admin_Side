// js/parent.js
import { db } from "./firebaseConfig.js";
import {
  collection, addDoc, getDocs, query, where,
  doc, updateDoc, deleteDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

/* ========================================================================== */
/*                            DOM ELEMENT REFERENCES                          */
/* ========================================================================== */

const addParentBtn     = document.getElementById("addParentBtn");
const parentModal      = document.getElementById("parentModal");
const parentForm       = document.getElementById("parentForm");
const parentTableBody  = document.getElementById("parentTableBody");
const closeModalBtn    = document.getElementById("closeModal");
const cancelModalBtn   = document.getElementById("cancelModal");
const modalTitle       = document.getElementById("modalTitle");

// Pagination elements
const prevPageBtn = document.getElementById("prevPage");
const nextPageBtn = document.getElementById("nextPage");
const pageInfo = document.getElementById("pageInfo");

// Firestore collection refs
const parentsCol  = collection(db, "parents");
const studentsCol = collection(db, "students");

/* ========================================================================== */
/*                           PAGINATION VARIABLES                             */
/* ========================================================================== */

let parentsData = [];
let currentPage = 1;
const rowsPerPage = 10;

/* ========================================================================== */
/*                           MODAL CONTROL FUNCTIONS                          */
/* ========================================================================== */

// Add dynamic children fields
function addChildField(name = "", grade = "", section = "") {
  const container = document.createElement("div");
  container.classList.add("child-group");
  container.innerHTML = `
    <div class="form-group">
      <label>Child Name</label>
      <input type="text" class="child-name" value="${name}" required />
    </div>
    <div class="child-actions">
      <button type="button" class="btn btn-danger-sm remove-child">Remove</button>
    </div>
    <hr/>
  `;
  document.getElementById("childrenContainer").appendChild(container);

  container.querySelector(".remove-child").addEventListener("click", () => {
    container.remove();
  });
}

// Open modal (Add)
addParentBtn.addEventListener("click", () => {
  modalTitle.textContent = "Add Parent";
  parentForm.reset();
  document.getElementById("parentId").value = "";
  document.getElementById("childrenContainer").innerHTML = "";
  addChildField(); // start with one child input
  parentModal.classList.add("show");
});

// Close modal
function closeModal() {
  parentModal.classList.remove("show");
}
closeModalBtn.addEventListener("click", closeModal);
cancelModalBtn.addEventListener("click", closeModal);

// Add child button listener
document.addEventListener("click", (e) => {
  if (e.target && e.target.id === "addChildBtn") {
    addChildField();
  }
});

/* ========================================================================== */
/*                          HELPER FUNCTIONS                                  */
/* ========================================================================== */

async function hashPassword(plain) {
  const enc = new TextEncoder().encode(plain);
  const buf = await crypto.subtle.digest("SHA-256", enc);
  return [...new Uint8Array(buf)]
    .map(b => b.toString(16).padStart(2, "0"))
    .join("");
}

/* ========================================================================== */
/*                         LOAD PARENTS FROM FIREBASE                         */
/* ========================================================================== */

async function loadParents() {
  parentsData = [];

  try {
    const qs = await getDocs(parentsCol);

    if (qs.empty) {
      currentPage = 1;
      renderCurrentPage();
      return;
    }

    qs.forEach((snap) => {
      const d = snap.data();
      parentsData.push({
        id: snap.id,
        parentName: d.parentName || "",
        username: d.username || "",
        children: d.children || [] // store array of children
      });
    });

    currentPage = 1;
    renderCurrentPage();
  } catch (err) {
    console.error("Load error:", err);
    parentTableBody.innerHTML = `<tr><td colspan="6">Failed to load parents.</td></tr>`;
  }
}

/* ========================================================================== */
/*                        RENDER CURRENT PAGE FUNCTION                        */
/* ========================================================================== */

function renderCurrentPage() {
  parentTableBody.innerHTML = "";

  if (parentsData.length === 0) {
    parentTableBody.innerHTML = `<tr><td colspan="6">No parents found.</td></tr>`;
    updatePaginationControls(0);
    return;
  }

  const totalPages = Math.ceil(parentsData.length / rowsPerPage);
  const startIndex = (currentPage - 1) * rowsPerPage;
  const endIndex = startIndex + rowsPerPage;
  const parentsToShow = parentsData.slice(startIndex, endIndex);

  parentsToShow.forEach(parent => {
    const childNames = parent.children.map(c => c.name).join(", ");
    const childGrades = parent.children.map(c => c.grade).join(", ");
    const childSections = parent.children.map(c => c.section).join(", ");

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${parent.parentName}</td>
      <td>${parent.username}</td>
      <td>${childNames}</td>
      <td>${childGrades}</td>
      <td>${childSections}</td>
      <td class="action-buttons">
        <button class="btn btn-primary-sm btn-edit" data-id="${parent.id}">Edit</button>
        <button class="btn btn-secondary btn-delete" data-id="${parent.id}">Delete</button>
      </td>
    `;

    parentTableBody.appendChild(tr);
  });

  updatePaginationControls(totalPages);
}

/* ========================================================================== */
/*                      UPDATE PAGINATION CONTROLS                            */
/* ========================================================================== */

function updatePaginationControls(totalPages) {
  if (totalPages === 0) {
    pageInfo.textContent = "No parents found";
    prevPageBtn.disabled = true;
    nextPageBtn.disabled = true;
  } else {
    pageInfo.textContent = `Page ${currentPage} of ${totalPages}`;
    prevPageBtn.disabled = currentPage === 1;
    nextPageBtn.disabled = currentPage === totalPages;
  }
}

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
  const totalPages = Math.ceil(parentsData.length / rowsPerPage);
  if (currentPage < totalPages) {
    currentPage++;
    renderCurrentPage();
  }
});

/* ========================================================================== */
/*                         SUBMIT FORM (ADD/EDIT PARENT)                      */
/* ========================================================================== */

parentForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const id          = document.getElementById("parentId").value;
  const parentName  = document.getElementById("parentName").value.trim();
  const username    = document.getElementById("username").value.trim();
  const passwordRaw = document.getElementById("password").value;

  if (!parentName || !username || !passwordRaw) {
    alert("Please fill in all parent fields.");
    return;
  }

  const childInputs = document.querySelectorAll(".child-name");
  if (childInputs.length === 0) {
    alert("Please add at least one child.");
    return;
  }

  const children = [];
  for (const input of childInputs) {
    const childName = input.value.trim();
    if (!childName) continue;

    const q = query(studentsCol, where("FullName", "==", childName));
    const qs = await getDocs(q);

    if (qs.empty) {
      alert(`❌ Child "${childName}" not found in students collection.`);
      return;
    }

    let gradeLevel = "";
    let section = "";
    qs.forEach((docSnap) => {
      gradeLevel = docSnap.data().GradeLevel || "";
      section = docSnap.data().Section || "";
    });

    children.push({ name: childName, grade: gradeLevel, section });
  }

  const password = await hashPassword(passwordRaw);
  const payload = {
    parentName,
    username,
    password,
    children,
    createdAt: serverTimestamp()
  };

  try {
    if (id) {
      await updateDoc(doc(db, "parents", id), payload);
      alert("Parent updated successfully.");
    } else {
      await addDoc(parentsCol, payload);
      alert("Parent added successfully.");
    }

    closeModal();
    await loadParents();
  } catch (err) {
    console.error("Save error:", err);
    alert("Failed to save parent. Check console for details.");
  }
});

/* ========================================================================== */
/*                         EVENT DELEGATION FOR EDIT/DELETE                   */
/* ========================================================================== */

parentTableBody.addEventListener("click", async (e) => {
  const editBtn = e.target.closest(".btn-edit");
  const delBtn  = e.target.closest(".btn-delete");

  if (editBtn) {
    const parent = parentsData.find(p => p.id === editBtn.dataset.id);
    if (!parent) return;

    modalTitle.textContent = "Edit Parent";
    document.getElementById("parentId").value   = parent.id;
    document.getElementById("parentName").value = parent.parentName;
    document.getElementById("username").value   = parent.username;
    document.getElementById("password").value   = "";
    document.getElementById("childrenContainer").innerHTML = "";

    parent.children.forEach(c => addChildField(c.name, c.grade, c.section));
    parentModal.classList.add("show");
  }

  if (delBtn) {
    const id = delBtn.dataset.id;
    const ok = confirm("Delete this parent? This action cannot be undone.");
    if (!ok) return;

    try {
      await deleteDoc(doc(db, "parents", id));
      alert("Parent deleted successfully.");
      await loadParents();
    } catch (err) {
      console.error("Delete error:", err);
      alert("Failed to delete parent.");
    }
  }
});

/* ========================================================================== */
/*                              INITIALIZE APP                                */
/* ========================================================================== */

loadParents();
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