import { initializeApp } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-app.js";
import { getFirestore, collection, getDocs, doc, getDoc } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";
import { 
  getAuth, 
  onAuthStateChanged 
} from "https://www.gstatic.com/firebasejs/10.13.0/firebase-auth.js";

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

/* ========================================================================== */
/*                            DOM ELEMENT REFERENCES                          */
/* ========================================================================== */

const resultsTableBody = document.querySelector("#resultsTable tbody");

// Modal elements
const resultModal = document.getElementById("resultModal");
const closeModalBtn = document.getElementById("closeResultModal");

// Pagination elements
const prevPageBtn = document.getElementById("prevPage");
const nextPageBtn = document.getElementById("nextPage");
const pageInfo = document.getElementById("pageInfo");

/* ========================================================================== */
/*                     LOAD LOGGED-IN ADMIN PROFILE                           */
/* ========================================================================== */

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    console.log("🚫 No admin logged in. Redirecting to login...");
    window.location.href = "login.html";
    return;
  }

  try {
    const adminRef = doc(db, "admins", user.uid);
    const adminSnap = await getDoc(adminRef);

    if (!adminSnap.exists()) {
      console.warn("⚠️ Admin document not found.");
      return;
    }

    const adminData = adminSnap.data();

    // Update sidebar & header names
    const sidebarName = document.getElementById("sidebarProfileName");
    const headerName = document.getElementById("headerProfileName");

    if (sidebarName) {
      sidebarName.textContent = adminData.fullName || "Admin";
    }

    if (headerName) {
      headerName.textContent = adminData.fullName || "Admin";
    }

    console.log("✅ Admin loaded:", adminData.fullName);

  } catch (error) {
    console.error("❌ Error loading admin profile:", error);
  }
});


/* ========================================================================== */
/*                           PAGINATION VARIABLES                             */
/* ========================================================================== */

let resultsData = [];
let currentPage = 1;
const rowsPerPage = 10;

// Keep chart instance globally
let resultsChart = null;

/* ========================================================================== */
/*                           MODAL CONTROL FUNCTIONS                          */
/* ========================================================================== */

function openModal() {
  resultModal.classList.add("show");
}

function closeModal() {
  resultModal.classList.remove("show");
  if (resultsChart instanceof Chart) {
    resultsChart.destroy();
    resultsChart = null;
  }
}

if (closeModalBtn) {
  closeModalBtn.addEventListener("click", closeModal);
}

window.addEventListener("click", (e) => {
  if (e.target === resultModal) {
    closeModal();
  }
});

/* ========================================================================== */
/*                          FETCH RESULTS FROM FIREBASE                       */
/* ========================================================================== */

async function fetchResults() {
  resultsData = [];
  
  try {
    const querySnapshot = await getDocs(collection(db, "results"));
    querySnapshot.forEach(doc => {
      const data = doc.data();
      const docId = doc.id;
      const predictedDisorder = data.predictedDisorder || "N/A";
      const scores = data.scores || {};

      // Use stored timestamp OR Firestore server timestamp
      let timestamp = null;
      let timestampDisplay = "N/A";
      if (data.timestamp && data.timestamp.toDate) {
        timestamp = data.timestamp.toDate();
        timestampDisplay = timestamp.toLocaleDateString();
      }

      resultsData.push({
        id: docId,
        timestamp,
        timestampDisplay,
        predictedDisorder,
        scores
      });
    });

      // ⬇️ NEW: Sort by timestamp (latest first)
    resultsData.sort((a, b) => {
      if (!a.timestamp) return 1;
      if (!b.timestamp) return -1;
      return b.timestamp - a.timestamp;
    });

    // Reset to page 1 and render
    currentPage = 1;
    renderCurrentPage();
  } catch (error) {
    console.error("Error fetching results:", error);
    alert("Failed to load results. Please try again.");
  }
}

/* ========================================================================== */
/*                        RENDER CURRENT PAGE FUNCTION                        */
/* ========================================================================== */

function renderCurrentPage() {
  resultsTableBody.innerHTML = "";

  const totalPages = Math.ceil(resultsData.length / rowsPerPage);
  const startIndex = (currentPage - 1) * rowsPerPage;
  const endIndex = startIndex + rowsPerPage;
  const resultsToShow = resultsData.slice(startIndex, endIndex);

  // Render rows for current page
  resultsToShow.forEach(result => {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${result.id}</td>
      <td>${result.timestampDisplay}</td>
      <td>
        <button class="viewResultsBtn btn-primary-sm" 
                data-id="${result.id}" 
                data-scores='${JSON.stringify(result.scores)}' 
                data-predicted="${result.predictedDisorder}"
                data-timestamp="${result.timestampDisplay}">
          View Results
        </button>
      </td>
    `;
    resultsTableBody.appendChild(row);
  });

  // Attach event listeners to view buttons
  document.querySelectorAll(".viewResultsBtn").forEach(button => {
    button.addEventListener("click", (e) => {
      const scores = JSON.parse(e.target.getAttribute("data-scores"));
      const predicted = e.target.getAttribute("data-predicted");
      const timestamp = e.target.getAttribute("data-timestamp");
      openModal();
      showChart(scores, predicted, timestamp);
    });
  });

  // Update pagination controls
  updatePaginationControls(totalPages);
}

/* ========================================================================== */
/*                      UPDATE PAGINATION CONTROLS                            */
/* ========================================================================== */

function updatePaginationControls(totalPages) {
  if (totalPages === 0) {
    pageInfo.textContent = "No results found";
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
  const totalPages = Math.ceil(resultsData.length / rowsPerPage);
  if (currentPage < totalPages) {
    currentPage++;
    renderCurrentPage();
  }
});

/* ========================================================================== */
/*                            SHOW CHART FUNCTION                             */
/* ========================================================================== */

function showChart(scores, predictedDisorder, timestamp) {
  const ctx = document.getElementById("resultsChart").getContext("2d");

  if (resultsChart instanceof Chart) {
    resultsChart.destroy();
  }

  resultsChart = new Chart(ctx, {
    type: "pie",
    data: {
      labels: ["Anxiety", "Depression", "ADHD", "ASD"],
      datasets: [{
        data: [
          scores.Anxiety || 0,
          scores.Depression || 0,
          scores.ADHD || 0,
          scores.ASD || 0
        ],
        backgroundColor: ["#36A2EB", "#FF6384", "#FFCE56", "#4BC0C0"],
        borderColor: ["#2a6ebd", "#cc2f5b", "#d4aa00", "#2f8888"],
        borderWidth: 1
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: "bottom" },
        title: {
          display: true,
          text: `Predicted Disorder: ${predictedDisorder} (${timestamp})`
        },
        datalabels: {
          color: "#fff",
          font: { weight: "bold", size: 14 },
          formatter: (value) => value + "%"
        }
      }
    },
    plugins: [ChartDataLabels]
  });
}

/* ========================================================================== */
/*                          HELPER FUNCTIONS                                  */
/* ========================================================================== */

// Convert <select> value to a 0-based month index (or null for "all")
function monthValueToIndex(v) {
  if (v === "" || v == null) return null;
  const n = parseInt(v, 10);
  if (isNaN(n)) return null;
  if (n >= 0 && n <= 11) return n;
  if (n >= 1 && n <= 12) return n - 1;
  return null;
}

/* ========================================================================== */
/*                        GENERATE PDF REPORT FUNCTION                        */
/* ========================================================================== */

window.generateReport = async function () {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();

  /* ===================== MONTH FILTER ===================== */
  const monthEl = document.getElementById("reportMonth");
  const selectedMonthIndex = monthEl ? monthValueToIndex(monthEl.value) : null;

  /* ===================== YEAR FILTER ===================== */
  const yearEl = document.getElementById("reportYear");
  const selectedYear =
    yearEl && yearEl.value !== "" ? parseInt(yearEl.value, 10) : null;

  const displayYear = selectedYear ?? "All Years";

  const monthLabel =
    selectedMonthIndex == null
      ? `All Months ${displayYear}`
      : `${new Date(0, selectedMonthIndex).toLocaleString("default", {
          month: "long"
        })} ${displayYear}`;

  /* ===================== STEP 1: FETCH STUDENTS ===================== */
  const studentsSnapshot = await getDocs(collection(db, "students"));
  const studentsMap = {};

  studentsSnapshot.forEach(docSnap => {
    const s = docSnap.data();
    if (s.FullName) {
      studentsMap[s.FullName.trim().toLowerCase()] = s;
    }
  });

  /* ===================== STEP 2: FETCH RESULTS ===================== */
  const resultsSnapshot = await getDocs(collection(db, "results"));

  const reportGradeEl = document.getElementById("reportGrade");
  const selectedGrade = reportGradeEl ? reportGradeEl.value : "all";

  const maleGrouped = {};
  const femaleGrouped = {};

  resultsSnapshot.forEach(docSnap => {
    const data = docSnap.data();
    if (!data.timestamp || !data.timestamp.toDate) return;

    const date = data.timestamp.toDate();
    const m = date.getMonth();
    const yYear = date.getFullYear();

    /* ===================== ✅ FIXED FILTER LOGIC ===================== */
    if (
      (selectedMonthIndex == null || m === selectedMonthIndex) &&
      (selectedYear == null || yYear === selectedYear)
    ) {
      const fullNameKey = (data.fullName || "").trim().toLowerCase();
      const studentInfo = studentsMap[fullNameKey] || {};

      const gender = (studentInfo.Gender || "").toLowerCase();
      const gradeLevel = studentInfo.GradeLevel || "Unknown Grade";
      const section = studentInfo.Section || "No Section";

      // Grade filter
      if (selectedGrade !== "all" && String(gradeLevel) !== selectedGrade) return;

      const resultData = {
        id: docSnap.id,
        date,
        predicted: data.predictedDisorder || "N/A",
        scores: {
          Anxiety: data.scores?.Anxiety || 0,
          Depression: data.scores?.Depression || 0,
          ADHD: data.scores?.ADHD || 0,
          ASD: data.scores?.ASD || 0
        },
        recommendation: data.Recommendation || "No recommendation available",
        fullName: data.fullName || "Unknown Student"
      };

      const groupTarget =
        gender === "male"
          ? maleGrouped
          : gender === "female"
          ? femaleGrouped
          : null;

      if (!groupTarget) return;

      if (!groupTarget[gradeLevel]) groupTarget[gradeLevel] = {};
      if (!groupTarget[gradeLevel][section])
        groupTarget[gradeLevel][section] = [];

      groupTarget[gradeLevel][section].push(resultData);
    }
  });

  /* ===================== STEP 3: BUILD PDF ===================== */
  let y = 20;
  doc.setFontSize(16);
  doc.text(`Monthly Report (${monthLabel})`, 14, y);
  y += 15;

  function addSection(title, groupedData) {
    doc.setFontSize(14);
    doc.text(title, 14, y);
    y += 12;

    const gradeLevels = Object.keys(groupedData).sort();

    if (gradeLevels.length === 0) {
      doc.setFontSize(12);
      doc.text("No records found.", 20, y);
      y += 10;
      return;
    }

    gradeLevels.forEach(grade => {
      doc.setFontSize(13);
      doc.text(`Grade ${grade}`, 18, y);
      y += 10;

      const sections = Object.keys(groupedData[grade]).sort();

      sections.forEach(section => {
        doc.setFontSize(12);
        doc.text(`Section: ${section}`, 22, y);
        y += 9;

        groupedData[grade][section].forEach(r => {
          doc.setFontSize(11);

          doc.text(`ID: ${r.id}`, 26, y); y += 7;
          doc.text(`Date: ${r.date.toLocaleDateString()}`, 26, y); y += 7;
          doc.text(`Predicted: ${r.predicted}`, 26, y); y += 7;

          doc.text(`Scores:`, 26, y); y += 7;
          doc.text(`Anxiety: ${r.scores.Anxiety}`, 30, y); y += 6;
          doc.text(`Depression: ${r.scores.Depression}`, 30, y); y += 6;
          doc.text(`ADHD: ${r.scores.ADHD}`, 30, y); y += 6;
          doc.text(`ASD: ${r.scores.ASD}`, 30, y); y += 10;

          doc.text("Recommendation:", 26, y);
          y += 6;

          const recLines = doc.splitTextToSize(r.recommendation, 160);
          doc.text(recLines, 30, y);
          y += recLines.length * 6 + 4;

          if (y > 265) {
            doc.addPage();
            y = 20;
          }
        });
      });
    });
  }

  addSection("Male Results", maleGrouped);
  doc.addPage(); y = 20;
  addSection("Female Results", femaleGrouped);

  const fileName =
    selectedMonthIndex == null
      ? `Report_AllMonths_${displayYear}.pdf`
      : `Report_${new Date(0, selectedMonthIndex).toLocaleString(
          "default",
          { month: "long" }
        )}_${displayYear}.pdf`;

  doc.save(fileName);
};

/* ========================================================================== */
/*                              INITIALIZE APP                                */
/* ========================================================================== */

fetchResults();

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