// Sidebar toggle
document.addEventListener("DOMContentLoaded", () => {
  const sidebar = document.querySelector(".sidebar");
  const mainContent = document.querySelector(".main-content");
  const toggle = document.querySelector(".menu-toggle");

  if (toggle) {
    toggle.addEventListener("click", () => {
      sidebar.classList.toggle("open");
      mainContent.classList.toggle("sidebar-open");
    });
  }

  // Check authentication on page load (protect pages)
  const currentAdmin = localStorage.getItem("currentAdmin");
  if (!currentAdmin) {
    // Redirect to login if not logged in
    window.location.href = "index.html";
  }
});

// Logout function with confirmation
function logout() {
  const confirmLogout = confirm("Are you sure you want to log out?");
  if (confirmLogout) {
    localStorage.removeItem("currentAdmin"); // End session
    window.location.href = "index.html"; // Redirect to login
  }
}



