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

function monyzQuickEntry() {
  var url = null;
  try { url = ScriptApp.getService().getUrl(); } catch (e) {}
  monyz.quickEntryFromMenu(url);
}

// --- Nhập nhanh (T216): Web App + các hàm trang gọi qua google.script.run (chỉ gọi được hàm của file này)

function doGet(e) {
  return monyz.dashboardPage();
}

function qeBootstrap() {
  return monyz.qeBootstrap();
}

function qeSubmit(p) {
  return monyz.qeSubmit(p);
}

function qeUndo(u) {
  return monyz.qeUndo(u);
}
