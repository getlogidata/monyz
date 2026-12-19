/**
 * Shim của file Sheets monyz: KHÔNG chứa logic, chỉ chuyển tiếp sang thư viện `monyz`.
 * File này được copy y nguyên vào mọi bản sao (Tạo bản sao từ template), nên giữ càng ít càng tốt.
 */

function onOpen(e) {
  monyz.onOpen(e);
}

function onEdit(e) {
  monyz.onEdit(e);
}

function monyzSetup() {
  monyz.setupFromMenu();
}

function monyzRefreshReports() {
  monyz.refreshReportsFromMenu();
}

function monyzCheckData() {
  monyz.checkDataFromMenu();
}

function monyzUpgradeSchema() {
  monyz.upgradeSchemaFromMenu();
}

function monyzShowVersion() {
  monyz.showVersion();
}

function monyzDashboard() {
  monyz.dashboardFromMenu();
}

// Dashboard (T310): nút "Tải lại" của trang gọi qua google.script.run (chỉ gọi được hàm của file này)
function dashboardData(id) {
  return monyz.dashboardData(id);
}

// --- Web App của chính file (ít dùng: Web App chung của thư viện mới là đường chính)

function doGet(e) {
  return monyz.dashboardPage();
}
