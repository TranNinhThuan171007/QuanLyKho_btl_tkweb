import {
  initStore,
  resetStore,
  getCurrentUser,
  logout,
  createStockTransaction,
  createMaterialRequest,
  reviewMaterialRequest,
  updateRequestUsage,
  upsertMaterial,
  deleteMaterial,
  updateUserAccess,
  addWarehouse,
  addSite,
  materialsToCSV
} from './store.js';
import { ROLE_META } from './seedData.js';
import { validateStockTx, validateMaterialForm, validateRequestForm } from './validators.js';
import { renderInventoryChart } from './charts.js';
import { initTheme, toggleTheme, showToast, escapeHtml } from '../components/theme.js';
import { openQRModal } from '../components/materialModal.js';
import { openPrintSlip } from '../components/printSlip.js';

let state = initStore();
let currentUser = getCurrentUser();
if (!currentUser) {
  window.location.replace('login.html');
}

const ui = {
  activeTab: 'overview',
  search: '',
  categoryFilter: 'ALL',
  stockFilter: 'ALL'
};

const NAV_ITEMS = [
  { id: 'overview', label: 'Tổng quan & Thống kê', roles: ['admin', 'storekeeper', 'site_manager', 'technician'] },
  { id: 'materials', label: 'Danh mục vật tư', roles: ['admin', 'storekeeper', 'site_manager', 'technician'] },
  { id: 'warehouse_ops', label: 'Nhập / Xuất & Kiểm kê', roles: ['admin', 'storekeeper'] },
  { id: 'requests', label: 'Yêu cầu & Thi công', roles: ['admin', 'storekeeper', 'site_manager', 'technician'] },
  { id: 'sites_warehouses', label: 'Công trình & Kho', roles: ['admin', 'site_manager', 'storekeeper'] },
  { id: 'users', label: 'Tài khoản & Phân quyền', roles: ['admin'] }
];

const REQUEST_STATUS_MAP = {
  pending_manager: { text: 'Chờ QL duyệt', cls: 'status-pill--low' },
  approved_by_manager: { text: 'Đã duyệt - Chờ xuất', cls: 'status-pill--info' },
  fulfilled: { text: 'Đã xuất kho', cls: 'status-pill--ok' },
  rejected: { text: 'Từ chối', cls: 'status-pill--danger' }
};

function syncThemeIcon(theme) {
  const btn = document.getElementById('theme-toggle-btn');
  if (btn) btn.textContent = theme === 'dark' ? '☀️' : '🌙';
}

syncThemeIcon(initTheme());
document.getElementById('theme-toggle-btn')?.addEventListener('click', () => syncThemeIcon(toggleTheme()));

function refresh() {
  state = initStore();
  currentUser = getCurrentUser();
  if (!currentUser) {
    window.location.replace('login.html');
    return;
  }

  const allowedTabs = NAV_ITEMS.filter((item) => item.roles.includes(currentUser.role));
  if (!allowedTabs.some((t) => t.id === ui.activeTab)) {
    ui.activeTab = allowedTabs[0].id;
  }

  renderChrome(allowedTabs);
  renderActiveTab();
}

function renderChrome(allowedTabs) {
  const roleMeta = ROLE_META[currentUser.role];
  document.getElementById('sidebar-role-badge').textContent = roleMeta.shortLabel;
  document.getElementById('sidebar-user-name').textContent = currentUser.name;
  document.getElementById('sidebar-user-email').textContent = currentUser.email;

  const lowCount = state.materials.filter((m) => m.stockQty <= m.minThreshold).length;
  const pendingReq = state.requests.filter((r) => r.status === 'pending_manager').length;
  document.getElementById('low-alert-count').textContent = String(lowCount);

  const nav = document.getElementById('sidebar-nav');
  nav.innerHTML = allowedTabs
    .map((item) => {
      const badge = item.id === 'requests' && pendingReq > 0 ? `<span class="px-1.5 py-0.5 text-[11px] rounded-full bg-amber-500 text-slate-900 font-bold">${pendingReq}</span>` : '';
      return `<button type="button" data-tab="${item.id}" class="app-sidebar__nav-item ${ui.activeTab === item.id ? 'is-active' : ''}"><span>${item.label}</span>${badge}</button>`;
    })
    .join('');
}

function renderActiveTab() {
  const root = document.getElementById('workspace-root');
  if (ui.activeTab === 'overview') return renderOverview(root);
  if (ui.activeTab === 'materials') return renderMaterialsTab(root);
  if (ui.activeTab === 'warehouse_ops') return renderWarehouseOpsTab(root);
  if (ui.activeTab === 'requests') return renderRequestsTab(root);
  if (ui.activeTab === 'sites_warehouses') return renderSitesWarehousesTab(root);
  if (ui.activeTab === 'users') return renderUsersTab(root);
}

function getStockBadge(m) {
  if (m.stockQty === 0) return '<span class="status-pill status-pill--danger">Hết hàng</span>';
  if (m.stockQty <= m.minThreshold) return '<span class="status-pill status-pill--low">Tồn thấp</span>';
  return '<span class="status-pill status-pill--ok">Đủ hàng</span>';
}

function formatMoney(n) {
  return new Intl.NumberFormat('vi-VN').format(n) + ' đ';
}

// 1. TAB TỔNG QUAN
function renderOverview(root) {
  const lowMaterials = state.materials.filter((m) => m.stockQty <= m.minThreshold);
  const totalValue = state.materials.reduce((acc, m) => acc + m.stockQty * (m.unitPrice || 0), 0);
  const openRequests = state.requests.filter((r) => r.status === 'pending_manager' || r.status === 'approved_by_manager').length;

  root.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-xl md:text-2xl font-extrabold">Tổng quan tồn kho — ${ROLE_META[currentUser.role].label}</h1>
        <p class="text-xs mt-0.5" style="color: var(--text-muted)">${ROLE_META[currentUser.role].desc}</p>
      </div>
      <div class="flex gap-2">
        <button type="button" id="ov-export-csv" class="btn btn--ghost btn--sm">⬇ Xuất CSV Tồn kho</button>
        <button type="button" id="ov-export-json" class="btn btn--ghost btn--sm">⬇ Sao lưu JSON</button>
      </div>
    </div>

    <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
      <div class="surface-card p-4">
        <div class="text-xs" style="color: var(--text-muted)">Tổng mã vật tư</div>
        <div class="text-2xl font-extrabold font-mono-code mt-1">${state.materials.length}</div>
      </div>
      <div class="surface-card p-4">
        <div class="text-xs" style="color: var(--text-muted)">Cảnh báo tồn thấp</div>
        <div class="text-2xl font-extrabold font-mono-code mt-1 text-amber-500">${lowMaterials.length}</div>
      </div>
      <div class="surface-card p-4">
        <div class="text-xs" style="color: var(--text-muted)">Yêu cầu đang xử lý</div>
        <div class="text-2xl font-extrabold font-mono-code mt-1 text-sky-500">${openRequests}</div>
      </div>
      <div class="surface-card p-4">
        <div class="text-xs" style="color: var(--text-muted)">Giá trị tồn ước tính</div>
        <div class="text-lg md:text-xl font-extrabold font-mono-code mt-1 text-emerald-500">${formatMoney(totalValue)}</div>
      </div>
    </div>

    <div class="grid lg:grid-cols-12 gap-4">
      <section class="surface-card p-4 md:p-5 lg:col-span-7">
        <h2 class="font-bold text-base mb-2">Biểu đồ Nhập – Xuất kho 7 ngày</h2>
        <div id="overview-chart-box"></div>
      </section>

      <section class="surface-card p-4 md:p-5 lg:col-span-5 flex flex-col justify-between">
        <div>
          <div class="flex items-center justify-between mb-3">
            <h2 class="font-bold text-base">Cảnh báo vật tư dưới ngưỡng</h2>
            <span class="status-pill status-pill--low">${lowMaterials.length} mã</span>
          </div>
          <div class="space-y-2.5 max-h-60 overflow-y-auto">
            ${
              lowMaterials.length === 0
                ? '<p class="text-sm" style="color: var(--text-muted)">Tất cả vật tư đều đang ở mức an toàn.</p>'
                : lowMaterials
                    .map(
                      (m) => `
                  <div class="surface-elevated p-2.5 flex items-center justify-between gap-2 text-sm">
                    <div class="min-w-0">
                      <div class="font-semibold truncate">${escapeHtml(m.name)}</div>
                      <div class="text-xs font-mono-code" style="color: var(--text-muted)">${escapeHtml(m.code)} • Tồn ${m.stockQty}/${m.minThreshold} ${escapeHtml(m.unit)}</div>
                    </div>
                    ${
                      currentUser.role === 'storekeeper' || currentUser.role === 'admin'
                        ? `<button type="button" data-quick-import="${m.id}" class="btn btn--primary btn--sm shrink-0">+ Nhập</button>`
                        : `<span class="status-pill status-pill--low shrink-0">Thiếu</span>`
                    }
                  </div>`
                    )
                    .join('')
            }
          </div>
        </div>
      </section>
    </div>
  `;

  renderInventoryChart(document.getElementById('overview-chart-box'), state.transactions);

  document.getElementById('ov-export-csv')?.addEventListener('click', () => downloadFile('utc2-ton-kho.csv', materialsToCSV(state.materials), 'text/csv;charset=utf-8;'));
  document.getElementById('ov-export-json')?.addEventListener('click', () => downloadFile('utc2-backup.json', JSON.stringify(state, null, 2), 'application/json'));
  root.querySelectorAll('[data-quick-import]').forEach((btn) =>
    btn.addEventListener('click', () => {
      ui.activeTab = 'warehouse_ops';
      refresh();
      const sel = document.getElementById('tx-material');
      if (sel) sel.value = btn.dataset.quickImport;
    })
  );
}

// 2. TAB DANH MỤC VẬT TƯ
function renderMaterialsTab(root) {
  const canEdit = currentUser.role === 'admin';
  const categories = ['ALL', ...new Set(state.materials.map((m) => m.category))];
  const keyword = ui.search.trim().toLowerCase();

  const filtered = state.materials.filter((m) => {
    const matchText = !keyword || m.code.toLowerCase().includes(keyword) || m.name.toLowerCase().includes(keyword);
    const matchCat = ui.categoryFilter === 'ALL' || m.category === ui.categoryFilter;
    const matchStock = ui.stockFilter === 'ALL' || (ui.stockFilter === 'LOW' && m.stockQty <= m.minThreshold);
    return matchText && matchCat && matchStock;
  });

  root.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-xl font-extrabold">Danh mục vật tư &amp; Tồn kho hiện tại</h1>
        <p class="text-xs" style="color: var(--text-muted)">Nhấn biểu tượng QR để xem tem vật tư; dữ liệu tự động đồng bộ sau mỗi phiếu nhập/xuất.</p>
      </div>
      <div class="flex flex-wrap gap-2">
        <select id="mat-cat-filter" class="form-field__select text-xs w-auto">
          ${categories.map((c) => `<option value="${escapeHtml(c)}" ${ui.categoryFilter === c ? 'selected' : ''}>${c === 'ALL' ? 'Tất cả danh mục' : escapeHtml(c)}</option>`).join('')}
        </select>
        <select id="mat-stock-filter" class="form-field__select text-xs w-auto">
          <option value="ALL" ${ui.stockFilter === 'ALL' ? 'selected' : ''}>Mọi trạng thái</option>
          <option value="LOW" ${ui.stockFilter === 'LOW' ? 'selected' : ''}>Chỉ vật tư tồn thấp</option>
        </select>
        ${canEdit ? `<button type="button" id="add-material-btn" class="btn btn--primary btn--sm">+ Thêm vật tư</button>` : ''}
      </div>
    </div>

    <div class="surface-card p-3 md:p-4 table-wrap">
      <table class="data-table data-table--responsive">
        <thead>
          <tr>
            <th>Mã &amp; Tên vật tư</th>
            <th>Danh mục</th>
            <th>Kho</th>
            <th>Tồn kho</th>
            <th>Ngưỡng</th>
            <th>Trạng thái</th>
            <th>Thao tác</th>
          </tr>
        </thead>
        <tbody>
          ${
            filtered.length === 0
              ? `<tr><td colspan="7" class="text-center py-6" style="color: var(--text-muted)">Không tìm thấy vật tư phù hợp.</td></tr>`
              : filtered
                  .map((m) => {
                    const wh = state.warehouses.find((w) => w.id === m.warehouseId);
                    return `
                    <tr>
                      <td data-label="Vật tư">
                        <div class="flex items-center gap-2.5">
                          <img src="${escapeHtml(m.image)}" alt="${escapeHtml(m.name)}" width="40" height="40" loading="lazy" class="w-10 h-10 rounded-lg object-cover hidden sm:block shrink-0" />
                          <div>
                            <div class="font-bold">${escapeHtml(m.name)}</div>
                            <div class="font-mono-code text-xs" style="color: var(--text-muted)">${escapeHtml(m.code)}</div>
                          </div>
                        </div>
                      </td>
                      <td data-label="Danh mục">${escapeHtml(m.category)}</td>
                      <td data-label="Kho">${escapeHtml(wh?.name || 'Kho TT')}</td>
                      <td data-label="Tồn kho" class="font-mono-code font-bold">${m.stockQty} ${escapeHtml(m.unit)}</td>
                      <td data-label="Ngưỡng" class="font-mono-code">${m.minThreshold}</td>
                      <td data-label="Trạng thái">${getStockBadge(m)}</td>
                      <td data-label="Thao tác">
                        <div class="flex items-center gap-1.5 justify-end sm:justify-start">
                          <button type="button" data-qr-id="${m.id}" class="btn btn--ghost btn--sm" title="Xem mã QR">QR</button>
                          ${
                            canEdit
                              ? `<button type="button" data-edit-mat="${m.id}" class="btn btn--ghost btn--sm">Sửa</button>
                                 <button type="button" data-del-mat="${m.id}" class="btn btn--danger btn--sm">Xóa</button>`
                              : ''
                          }
                        </div>
                      </td>
                    </tr>`;
                  })
                  .join('')
          }
        </tbody>
      </table>
    </div>
  `;

  document.getElementById('mat-cat-filter')?.addEventListener('change', (e) => {
    ui.categoryFilter = e.target.value;
    renderMaterialsTab(root);
  });
  document.getElementById('mat-stock-filter')?.addEventListener('change', (e) => {
    ui.stockFilter = e.target.value;
    renderMaterialsTab(root);
  });
  document.getElementById('add-material-btn')?.addEventListener('click', () => openMaterialFormModal(null));

  root.querySelectorAll('[data-qr-id]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const m = state.materials.find((item) => item.id === btn.dataset.qrId);
      const wh = state.warehouses.find((w) => w.id === m?.warehouseId);
      if (m) openQRModal(m, wh?.name);
    })
  );
  root.querySelectorAll('[data-edit-mat]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const m = state.materials.find((item) => item.id === btn.dataset.editMat);
      if (m) openMaterialFormModal(m);
    })
  );
  root.querySelectorAll('[data-del-mat]').forEach((btn) =>
    btn.addEventListener('click', () => {
      deleteMaterial(btn.dataset.delMat);
      showToast('Đã xóa vật tư khỏi danh mục.', 'success');
      refresh();
    })
  );
}

// 3. TAB THỦ KHO: NHẬP / XUẤT / KIỂM KÊ & LỊCH SỬ + IN PHIẾU A4
function renderWarehouseOpsTab(root) {
  const approvedReqs = state.requests.filter((r) => r.status === 'approved_by_manager');

  root.innerHTML = `
    <h1 class="text-xl font-extrabold">Quản lý Nhập / Xuất kho &amp; Kiểm kê vật tư</h1>

    <div class="grid lg:grid-cols-12 gap-5">
      <form id="stock-tx-form" class="surface-card p-5 lg:col-span-5 space-y-3" novalidate>
        <h2 class="font-bold text-base">Lập phiếu Nhập / Xuất / Kiểm kê</h2>
        <div class="form-field">
          <label for="tx-type" class="form-field__label">Nghiệp vụ</label>
          <select id="tx-type" class="form-field__select">
            <option value="import">Nhập kho (+)</option>
            <option value="export">Xuất kho ra công trình (-)</option>
            <option value="audit">Kiểm kê thực tế (Cập nhật số tồn)</option>
          </select>
        </div>
        <div class="form-field">
          <label for="tx-material" class="form-field__label">Vật tư</label>
          <select id="tx-material" class="form-field__select">
            ${state.materials.map((m) => `<option value="${m.id}">${escapeHtml(m.code)} — ${escapeHtml(m.name)} (Tồn: ${m.stockQty} ${escapeHtml(m.unit)})</option>`).join('')}
          </select>
          <span id="err-tx-materialId" class="form-field__error"></span>
        </div>
        <div class="grid sm:grid-cols-2 gap-3">
          <div class="form-field">
            <label for="tx-qty" class="form-field__label" id="tx-qty-label">Số lượng</label>
            <input id="tx-qty" type="number" min="0" class="form-field__input" placeholder="Nhập số lượng" />
            <span id="err-tx-qty" class="form-field__error"></span>
          </div>
          <div class="form-field">
            <label for="tx-warehouse" class="form-field__label">Kho thực hiện</label>
            <select id="tx-warehouse" class="form-field__select">
              ${state.warehouses.map((w) => `<option value="${w.id}">${escapeHtml(w.name)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="form-field" id="tx-site-wrap" style="display:none">
          <label for="tx-site" class="form-field__label">Công trình nhận vật tư</label>
          <select id="tx-site" class="form-field__select">
            <option value="">-- Chọn công trình --</option>
            ${state.sites.map((s) => `<option value="${s.id}">${escapeHtml(s.name)} (${escapeHtml(s.code)})</option>`).join('')}
          </select>
          <span id="err-tx-siteId" class="form-field__error"></span>
        </div>
        <div class="form-field">
          <label for="tx-note" class="form-field__label">Ghi chú / Lý do</label>
          <input id="tx-note" type="text" class="form-field__input" placeholder="VD: Nhập từ nhà cung cấp / Xuất đổ sàn tầng 3..." />
        </div>
        <button type="submit" class="btn btn--primary w-full">Xác nhận &amp; Cập nhật tồn kho</button>
      </form>

      <div class="lg:col-span-7 space-y-4">
        <div class="surface-card p-5">
          <div class="flex items-center justify-between mb-3">
            <h2 class="font-bold text-base">Yêu cầu đã duyệt chờ xuất kho</h2>
            <span class="status-pill status-pill--info">${approvedReqs.length} phiếu</span>
          </div>
          ${
            approvedReqs.length === 0
              ? '<p class="text-sm" style="color: var(--text-muted)">Hiện không có yêu cầu nào đang chờ xuất kho.</p>'
              : `<div class="space-y-2">${approvedReqs
                  .map((r) => {
                    const m = state.materials.find((x) => x.id === r.materialId);
                    const s = state.sites.find((x) => x.id === r.siteId);
                    return `
                    <div class="surface-elevated p-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                      <div>
                        <span class="font-mono-code font-bold">${escapeHtml(r.id)}</span> • <strong>${escapeHtml(m?.name || '')}</strong> (${r.qty} ${escapeHtml(m?.unit || '')})
                        <div class="text-xs" style="color: var(--text-muted)">Công trình: ${escapeHtml(s?.name || '')} — ${escapeHtml(r.note)}</div>
                      </div>
                      <button type="button" data-fulfill-req="${r.id}" class="btn btn--primary btn--sm">Xuất kho ngay</button>
                    </div>`;
                  })
                  .join('')}</div>`
          }
        </div>

        <div class="surface-card p-4 table-wrap">
          <h2 class="font-bold text-base mb-3">Lịch sử Nhập / Xuất / Kiểm kê</h2>
          <table class="data-table data-table--responsive">
            <thead>
              <tr>
                <th>Mã phiếu</th>
                <th>Loại</th>
                <th>Vật tư</th>
                <th>Biến động</th>
                <th>Tồn sau</th>
                <th>In phiếu</th>
              </tr>
            </thead>
            <tbody>
              ${state.transactions
                .slice(0, 12)
                .map((tx) => {
                  const m = state.materials.find((x) => x.id === tx.materialId);
                  const badge =
                    tx.type === 'import'
                      ? '<span class="status-pill status-pill--ok">Nhập</span>'
                      : tx.type === 'export'
                        ? '<span class="status-pill status-pill--low">Xuất</span>'
                        : '<span class="status-pill status-pill--info">Kiểm kê</span>';
                  return `
                  <tr>
                    <td data-label="Mã phiếu" class="font-mono-code text-xs">${escapeHtml(tx.id)}</td>
                    <td data-label="Loại">${badge}</td>
                    <td data-label="Vật tư">${escapeHtml(m?.name || 'N/A')}</td>
                    <td data-label="Biến động" class="font-mono-code font-bold">${tx.qtyChange > 0 ? `+${tx.qtyChange}` : tx.qtyChange}</td>
                    <td data-label="Tồn sau" class="font-mono-code">${tx.newQty}</td>
                    <td data-label="In phiếu"><button type="button" data-print-tx="${tx.id}" class="btn btn--ghost btn--sm">🖨️ A4</button></td>
                  </tr>`;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  const typeSelect = document.getElementById('tx-type');
  const siteWrap = document.getElementById('tx-site-wrap');
  const qtyLabel = document.getElementById('tx-qty-label');
  const syncTxUI = () => {
    siteWrap.style.display = typeSelect.value === 'export' ? 'flex' : 'none';
    qtyLabel.textContent = typeSelect.value === 'audit' ? 'Số lượng thực tế sau kiểm kê' : 'Số lượng';
  };
  typeSelect.addEventListener('change', syncTxUI);

  document.getElementById('stock-tx-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const type = typeSelect.value;
    const materialId = document.getElementById('tx-material').value;
    const qty = document.getElementById('tx-qty').value;
    const warehouseId = document.getElementById('tx-warehouse').value;
    const siteId = document.getElementById('tx-site').value;
    const note = document.getElementById('tx-note').value;
    const mat = state.materials.find((m) => m.id === materialId);

    const errors = validateStockTx({ type, materialId, qty, siteId, currentStock: mat?.stockQty });
    ['materialId', 'qty', 'siteId'].forEach((f) => {
      const el = document.getElementById(`err-tx-${f}`);
      if (el) el.textContent = errors[f] || '';
    });
    if (Object.keys(errors).length > 0) return;

    try {
      const { tx } = createStockTransaction({ type, materialId, qty, warehouseId, siteId, note }, currentUser.id);
      showToast(`Đã lập phiếu ${tx.id} và cập nhật tồn kho thành công!`, 'success');
      refresh();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  root.querySelectorAll('[data-fulfill-req]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const req = state.requests.find((r) => r.id === btn.dataset.fulfillReq);
      if (!req) return;
      try {
        const { tx } = createStockTransaction(
          { type: 'export', materialId: req.materialId, qty: req.qty, siteId: req.siteId, requestId: req.id, note: `Xuất theo yêu cầu ${req.id}: ${req.note}` },
          currentUser.id
        );
        showToast(`Đã xuất kho theo ${req.id} (Mã phiếu ${tx.id})!`, 'success');
        refresh();
      } catch (err) {
        showToast(err.message, 'error');
      }
    })
  );

  root.querySelectorAll('[data-print-tx]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const tx = state.transactions.find((t) => t.id === btn.dataset.printTx);
      if (tx) openPrintSlip(tx, state);
    })
  );
}

// 4. TAB YÊU CẦU CẤP VẬT TƯ & TÌNH TRẠNG SỬ DỤNG THI CÔNG
function renderRequestsTab(root) {
  const canCreate = ['technician', 'site_manager', 'admin'].includes(currentUser.role);
  const canApprove = ['site_manager', 'admin'].includes(currentUser.role);
  const canUpdateUsage = ['technician', 'site_manager', 'admin'].includes(currentUser.role);
  const keyword = ui.search.trim().toLowerCase();

  const filteredReqs = state.requests.filter((r) => {
    const m = state.materials.find((x) => x.id === r.materialId);
    const s = state.sites.find((x) => x.id === r.siteId);
    return !keyword || r.id.toLowerCase().includes(keyword) || (m?.name || '').toLowerCase().includes(keyword) || (s?.name || '').toLowerCase().includes(keyword);
  });

  root.innerHTML = `
    <h1 class="text-xl font-extrabold">Yêu cầu cấp vật tư &amp; Theo dõi sử dụng tại công trình</h1>
    <div class="grid lg:grid-cols-12 gap-5">
      ${
        canCreate
          ? `
        <form id="req-create-form" class="surface-card p-5 lg:col-span-4 space-y-3" novalidate>
          <h2 class="font-bold text-base">${currentUser.role === 'site_manager' ? 'Lập yêu cầu cấp vật tư (Tự duyệt)' : 'Gửi yêu cầu vật tư thi công'}</h2>
          <div class="form-field">
            <label for="req-mat" class="form-field__label">Vật tư cần cấp</label>
            <select id="req-mat" class="form-field__select">
              ${state.materials.map((m) => `<option value="${m.id}">${escapeHtml(m.name)} (Tồn: ${m.stockQty} ${escapeHtml(m.unit)})</option>`).join('')}
            </select>
            <span id="err-req-materialId" class="form-field__error"></span>
          </div>
          <div class="form-field">
            <label for="req-site" class="form-field__label">Công trình</label>
            <select id="req-site" class="form-field__select">
              ${state.sites.map((s) => `<option value="${s.id}" ${currentUser.siteId === s.id ? 'selected' : ''}>${escapeHtml(s.name)}</option>`).join('')}
            </select>
            <span id="err-req-siteId" class="form-field__error"></span>
          </div>
          <div class="form-field">
            <label for="req-qty" class="form-field__label">Số lượng yêu cầu</label>
            <input id="req-qty" type="number" min="1" class="form-field__input" placeholder="VD: 50" />
            <span id="err-req-qty" class="form-field__error"></span>
          </div>
          <div class="form-field">
            <label for="req-note" class="form-field__label">Hạng mục thi công</label>
            <input id="req-note" type="text" class="form-field__input" placeholder="VD: Đổ cột tầng 2" />
          </div>
          <button type="submit" class="btn btn--primary w-full">Gửi yêu cầu</button>
        </form>`
          : ''
      }

      <div class="surface-card p-4 table-wrap ${canCreate ? 'lg:col-span-8' : 'lg:col-span-12'}">
        <h2 class="font-bold text-base mb-3">Danh sách yêu cầu &amp; Tình trạng sử dụng</h2>
        <table class="data-table data-table--responsive">
          <thead>
            <tr>
              <th>Mã</th>
              <th>Vật tư &amp; SL</th>
              <th>Công trình</th>
              <th>Trạng thái duyệt</th>
              <th>Sử dụng thực tế</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            ${filteredReqs
              .map((r) => {
                const m = state.materials.find((x) => x.id === r.materialId);
                const s = state.sites.find((x) => x.id === r.siteId);
                const st = REQUEST_STATUS_MAP[r.status] || REQUEST_STATUS_MAP.pending_manager;
                return `
                <tr>
                  <td data-label="Mã" class="font-mono-code text-xs font-bold">${escapeHtml(r.id)}</td>
                  <td data-label="Vật tư">
                    <div class="font-semibold">${escapeHtml(m?.name || 'N/A')}</div>
                    <div class="text-xs font-mono-code" style="color: var(--text-muted)">${r.qty} ${escapeHtml(m?.unit || '')}</div>
                  </td>
                  <td data-label="Công trình">
                    <div>${escapeHtml(s?.name || '')}</div>
                    <div class="text-xs" style="color: var(--text-muted)">${escapeHtml(r.note)}</div>
                  </td>
                  <td data-label="Trạng thái"><span class="status-pill ${st.cls}">${st.text}</span></td>
                  <td data-label="Sử dụng" class="text-xs">${escapeHtml(r.usageStatus)}</td>
                  <td data-label="Thao tác">
                    <div class="flex flex-wrap gap-1.5 justify-end sm:justify-start">
                      ${
                        canApprove && r.status === 'pending_manager'
                          ? `<button type="button" data-approve-req="${r.id}" class="btn btn--primary btn--sm">Duyệt</button>
                             <button type="button" data-reject-req="${r.id}" class="btn btn--danger btn--sm">Từ chối</button>`
                          : ''
                      }
                      ${
                        canUpdateUsage && r.status === 'fulfilled'
                          ? `<button type="button" data-usage-req="${r.id}" class="btn btn--ghost btn--sm">Cập nhật dùng</button>`
                          : ''
                      }
                      ${
                        currentUser.role === 'storekeeper' && r.status === 'approved_by_manager'
                          ? `<button type="button" data-go-export="${r.id}" class="btn btn--primary btn--sm">Xuất kho</button>`
                          : ''
                      }
                    </div>
                  </td>
                </tr>`;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  document.getElementById('req-create-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const payload = {
      materialId: document.getElementById('req-mat').value,
      siteId: document.getElementById('req-site').value,
      qty: document.getElementById('req-qty').value,
      note: document.getElementById('req-note').value
    };
    const errors = validateRequestForm(payload);
    ['materialId', 'siteId', 'qty'].forEach((f) => {
      const el = document.getElementById(`err-req-${f}`);
      if (el) el.textContent = errors[f] || '';
    });
    if (Object.keys(errors).length > 0) return;

    createMaterialRequest(payload, currentUser);
    showToast('Đã gửi yêu cầu cấp vật tư!', 'success');
    refresh();
  });

  root.querySelectorAll('[data-approve-req]').forEach((b) =>
    b.addEventListener('click', () => {
      reviewMaterialRequest(b.dataset.approveReq, 'approve', currentUser.id);
      showToast(`Đã duyệt yêu cầu ${b.dataset.approveReq} chuyển sang Thủ kho.`, 'success');
      refresh();
    })
  );
  root.querySelectorAll('[data-reject-req]').forEach((b) =>
    b.addEventListener('click', () => {
      reviewMaterialRequest(b.dataset.rejectReq, 'reject', currentUser.id);
      showToast(`Đã từ chối yêu cầu ${b.dataset.rejectReq}.`, 'info');
      refresh();
    })
  );
  root.querySelectorAll('[data-usage-req]').forEach((b) =>
    b.addEventListener('click', () => openUsageModal(b.dataset.usageReq))
  );
  root.querySelectorAll('[data-go-export]').forEach((b) =>
    b.addEventListener('click', () => {
      const req = state.requests.find((r) => r.id === b.dataset.goExport);
      if (!req) return;
      try {
        createStockTransaction({ type: 'export', materialId: req.materialId, qty: req.qty, siteId: req.siteId, requestId: req.id, note: `Xuất theo ${req.id}` }, currentUser.id);
        showToast(`Đã xuất kho cho ${req.id}!`, 'success');
        refresh();
      } catch (err) {
        showToast(err.message, 'error');
      }
    })
  );
}

// 5. TAB CÔNG TRÌNH & KHO
function renderSitesWarehousesTab(root) {
  const isAdmin = currentUser.role === 'admin';
  root.innerHTML = `
    <h1 class="text-xl font-extrabold">Tình trạng Công trình &amp; Hệ thống Kho</h1>

    <div class="grid lg:grid-cols-2 gap-5">
      <section class="surface-card p-5 space-y-4">
        <div class="flex items-center justify-between">
          <h2 class="font-bold text-base">Danh sách Công trình (${state.sites.length})</h2>
          ${isAdmin ? `<button type="button" id="add-site-btn" class="btn btn--primary btn--sm">+ Thêm công trình</button>` : ''}
        </div>
        <div class="space-y-3">
          ${state.sites
            .map((s) => {
              const siteReqs = state.requests.filter((r) => r.siteId === s.id);
              const receivedCount = siteReqs.filter((r) => r.status === 'fulfilled').length;
              return `
              <div class="surface-elevated p-3.5 space-y-2">
                <div class="flex items-center justify-between">
                  <div>
                    <span class="font-mono-code text-xs px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-600 font-bold">${escapeHtml(s.code)}</span>
                    <strong class="ml-1.5">${escapeHtml(s.name)}</strong>
                  </div>
                  <span class="status-pill status-pill--info">${escapeHtml(s.status)}</span>
                </div>
                <div class="text-xs flex flex-wrap justify-between gap-2" style="color: var(--text-muted)">
                  <span>Phụ trách: ${escapeHtml(s.managerName)}</span>
                  <span>Phiếu đã nhận vật tư: <strong>${receivedCount}</strong> / ${siteReqs.length}</span>
                </div>
                <div class="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                  <div class="h-full bg-amber-500" style="width:${s.progress}%"></div>
                </div>
              </div>`;
            })
            .join('')}
        </div>
      </section>

      <section class="surface-card p-5 space-y-4">
        <div class="flex items-center justify-between">
          <h2 class="font-bold text-base">Hệ thống Kho lưu trữ (${state.warehouses.length})</h2>
          ${isAdmin ? `<button type="button" id="add-wh-btn" class="btn btn--primary btn--sm">+ Thêm kho</button>` : ''}
        </div>
        <div class="space-y-3">
          ${state.warehouses
            .map((w) => {
              const count = state.materials.filter((m) => m.warehouseId === w.id).length;
              return `
              <div class="surface-elevated p-3.5 flex items-center justify-between gap-3">
                <div>
                  <div class="font-bold">${escapeHtml(w.name)} <span class="font-mono-code text-xs" style="color: var(--text-muted)">(${escapeHtml(w.code)})</span></div>
                  <div class="text-xs mt-1" style="color: var(--text-muted)">Địa chỉ: ${escapeHtml(w.location)}</div>
                </div>
                <span class="status-pill status-pill--ok">${count} mặt hàng</span>
              </div>`;
            })
            .join('')}
        </div>
      </section>
    </div>
  `;

  document.getElementById('add-site-btn')?.addEventListener('click', openAddSiteModal);
  document.getElementById('add-wh-btn')?.addEventListener('click', openAddWarehouseModal);
}

// 6. TAB ADMIN: TÀI KHOẢN & PHÂN QUYỀN
function renderUsersTab(root) {
  root.innerHTML = `
    <h1 class="text-xl font-extrabold">Quản lý Tài khoản &amp; Phân quyền</h1>
    <div class="surface-card p-4 table-wrap">
      <table class="data-table data-table--responsive">
        <thead>
          <tr>
            <th>Nhân sự</th>
            <th>Mã NV</th>
            <th>Email</th>
            <th>Vai trò phân quyền</th>
            <th>Trạng thái</th>
          </tr>
        </thead>
        <tbody>
          ${state.users
            .map(
              (u) => `
            <tr>
              <td data-label="Nhân sự" class="font-bold">${escapeHtml(u.name)}</td>
              <td data-label="Mã NV" class="font-mono-code">${escapeHtml(u.studentId || '-')}</td>
              <td data-label="Email">${escapeHtml(u.email)}</td>
              <td data-label="Vai trò">
                <select data-user-role="${u.id}" class="form-field__select text-xs w-auto" ${u.id === currentUser.id ? 'disabled' : ''}>
                  ${Object.entries(ROLE_META)
                    .map(([k, m]) => `<option value="${k}" ${u.role === k ? 'selected' : ''}>${m.shortLabel}</option>`)
                    .join('')}
                </select>
              </td>
              <td data-label="Trạng thái">
                <button type="button" data-toggle-user="${u.id}" class="btn btn--sm ${u.active ? 'btn--ghost' : 'btn--danger'}" ${u.id === currentUser.id ? 'disabled' : ''}>
                  ${u.active ? 'Đang hoạt động' : 'Đã khóa'}
                </button>
              </td>
            </tr>`
            )
            .join('')}
        </tbody>
      </table>
    </div>
  `;

  root.querySelectorAll('[data-user-role]').forEach((sel) =>
    sel.addEventListener('change', () => {
      updateUserAccess(sel.dataset.userRole, { role: sel.value });
      showToast('Đã cập nhật phân quyền tài khoản.', 'success');
      refresh();
    })
  );
  root.querySelectorAll('[data-toggle-user]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const target = state.users.find((u) => u.id === btn.dataset.toggleUser);
      if (!target) return;
      updateUserAccess(target.id, { active: !target.active });
      showToast(target.active ? 'Đã mở khóa tài khoản.' : 'Đã khóa tài khoản.', 'info');
      refresh();
    })
  );
}

// MODALS HELPERS
function openModal(html) {
  const backdrop = document.getElementById('modal-backdrop');
  const content = document.getElementById('modal-content');
  content.innerHTML = html;
  backdrop.classList.remove('is-hidden');
  content.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', () => backdrop.classList.add('is-hidden')));
}

function openMaterialFormModal(mat) {
  openModal(`
    <div class="flex justify-between items-center pb-3 mb-3 border-b" style="border-color: var(--border-color)">
      <h3 class="font-bold text-lg">${mat ? 'Cập nhật vật tư' : 'Thêm vật tư mới'}</h3>
      <button type="button" data-close-modal class="btn btn--ghost btn--sm">✕</button>
    </div>
    <form id="mat-modal-form" class="space-y-3" novalidate>
      <div class="grid sm:grid-cols-2 gap-3">
        <div class="form-field"><label class="form-field__label">Mã vật tư</label><input id="mm-code" class="form-field__input" value="${escapeHtml(mat?.code || '')}" placeholder="VT-NEW01" /><span id="err-mm-code" class="form-field__error"></span></div>
        <div class="form-field"><label class="form-field__label">Danh mục</label><input id="mm-cat" class="form-field__input" value="${escapeHtml(mat?.category || 'Kết cấu')}" /></div>
      </div>
      <div class="form-field"><label class="form-field__label">Tên vật tư</label><input id="mm-name" class="form-field__input" value="${escapeHtml(mat?.name || '')}" /><span id="err-mm-name" class="form-field__error"></span></div>
      <div class="grid sm:grid-cols-3 gap-3">
        <div class="form-field"><label class="form-field__label">Đơn vị tính</label><input id="mm-unit" class="form-field__input" value="${escapeHtml(mat?.unit || 'Bao')}" /><span id="err-mm-unit" class="form-field__error"></span></div>
        <div class="form-field"><label class="form-field__label">Tồn kho</label><input id="mm-stock" type="number" class="form-field__input" value="${mat?.stockQty ?? 0}" /><span id="err-mm-stockQty" class="form-field__error"></span></div>
        <div class="form-field"><label class="form-field__label">Ngưỡng cảnh báo</label><input id="mm-min" type="number" class="form-field__input" value="${mat?.minThreshold ?? 20}" /><span id="err-mm-minThreshold" class="form-field__error"></span></div>
      </div>
      <div class="form-field"><label class="form-field__label">Kho lưu trữ</label>
        <select id="mm-wh" class="form-field__select">${state.warehouses.map((w) => `<option value="${w.id}" ${mat?.warehouseId === w.id ? 'selected' : ''}>${escapeHtml(w.name)}</option>`).join('')}</select>
      </div>
      <div class="flex justify-end gap-2 pt-2">
        <button type="button" data-close-modal class="btn btn--ghost">Hủy</button>
        <button type="submit" class="btn btn--primary">Lưu vật tư</button>
      </div>
    </form>
  `);

  document.getElementById('mat-modal-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const payload = {
      id: mat?.id,
      code: document.getElementById('mm-code').value.trim(),
      category: document.getElementById('mm-cat').value.trim() || 'Khác',
      name: document.getElementById('mm-name').value.trim(),
      unit: document.getElementById('mm-unit').value.trim(),
      stockQty: document.getElementById('mm-stock').value,
      minThreshold: document.getElementById('mm-min').value,
      warehouseId: document.getElementById('mm-wh').value,
      unitPrice: mat?.unitPrice || 100000
    };
    const errors = validateMaterialForm(payload);
    ['code', 'name', 'unit', 'stockQty', 'minThreshold'].forEach((f) => {
      const el = document.getElementById(`err-mm-${f}`);
      if (el) el.textContent = errors[f] || '';
    });
    if (Object.keys(errors).length > 0) return;

    upsertMaterial(payload);
    document.getElementById('modal-backdrop').classList.add('is-hidden');
    showToast('Đã lưu danh mục vật tư.', 'success');
    refresh();
  });
}

function openUsageModal(requestId) {
  const req = state.requests.find((r) => r.id === requestId);
  if (!req) return;
  openModal(`
    <div class="flex justify-between items-center pb-3 mb-3 border-b" style="border-color: var(--border-color)">
      <h3 class="font-bold">Cập nhật sử dụng vật tư — ${escapeHtml(req.id)}</h3>
      <button type="button" data-close-modal class="btn btn--ghost btn--sm">✕</button>
    </div>
    <form id="usage-form" class="space-y-3">
      <div class="form-field">
        <label class="form-field__label">Số lượng đã dùng (Tối đa ${req.qty})</label>
        <input id="us-qty" type="number" min="0" max="${req.qty}" class="form-field__input" value="${req.usedQty || 0}" required />
      </div>
      <div class="form-field">
        <label class="form-field__label">Tình trạng thi công</label>
        <input id="us-status" class="form-field__input" value="${escapeHtml(req.usageStatus)}" placeholder="VD: Đã dùng xong cho tầng 2" />
      </div>
      <div class="flex justify-end gap-2">
        <button type="button" data-close-modal class="btn btn--ghost">Hủy</button>
        <button type="submit" class="btn btn--primary">Cập nhật</button>
      </div>
    </form>
  `);

  document.getElementById('usage-form').addEventListener('submit', (e) => {
    e.preventDefault();
    try {
      updateRequestUsage(req.id, document.getElementById('us-qty').value, document.getElementById('us-status').value);
      document.getElementById('modal-backdrop').classList.add('is-hidden');
      showToast('Đã cập nhật tình trạng sử dụng tại công trình.', 'success');
      refresh();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

function openAddSiteModal() {
  openModal(`
    <div class="flex justify-between items-center pb-3 mb-3 border-b" style="border-color: var(--border-color)">
      <h3 class="font-bold">Thêm công trình mới</h3>
      <button type="button" data-close-modal class="btn btn--ghost btn--sm">✕</button>
    </div>
    <form id="site-add-form" class="space-y-3">
      <div class="form-field"><label class="form-field__label">Mã công trình</label><input id="sa-code" class="form-field__input" placeholder="CT-NEW" required /></div>
      <div class="form-field"><label class="form-field__label">Tên công trình</label><input id="sa-name" class="form-field__input" placeholder="Xây dựng Thư viện số" required /></div>
      <div class="form-field"><label class="form-field__label">Quản lý phụ trách</label><input id="sa-mgr" class="form-field__input" value="Phạm Đức Cường" required /></div>
      <div class="flex justify-end gap-2"><button type="button" data-close-modal class="btn btn--ghost">Hủy</button><button type="submit" class="btn btn--primary">Thêm</button></div>
    </form>
  `);
  document.getElementById('site-add-form').addEventListener('submit', (e) => {
    e.preventDefault();
    addSite({ code: document.getElementById('sa-code').value.trim(), name: document.getElementById('sa-name').value.trim(), managerName: document.getElementById('sa-mgr').value.trim(), progress: 10, status: 'Mới khởi công' });
    document.getElementById('modal-backdrop').classList.add('is-hidden');
    showToast('Đã thêm công trình mới.', 'success');
    refresh();
  });
}

function openAddWarehouseModal() {
  openModal(`
    <div class="flex justify-between items-center pb-3 mb-3 border-b" style="border-color: var(--border-color)">
      <h3 class="font-bold">Thêm kho mới</h3>
      <button type="button" data-close-modal class="btn btn--ghost btn--sm">✕</button>
    </div>
    <form id="wh-add-form" class="space-y-3">
      <div class="form-field"><label class="form-field__label">Mã kho</label><input id="wa-code" class="form-field__input" placeholder="KHO-C" required /></div>
      <div class="form-field"><label class="form-field__label">Tên kho</label><input id="wa-name" class="form-field__input" placeholder="Kho Vật tư Khu C" required /></div>
      <div class="form-field"><label class="form-field__label">Vị trí</label><input id="wa-loc" class="form-field__input" placeholder="Khuôn viên UTC2" required /></div>
      <div class="flex justify-end gap-2"><button type="button" data-close-modal class="btn btn--ghost">Hủy</button><button type="submit" class="btn btn--primary">Thêm</button></div>
    </form>
  `);
  document.getElementById('wh-add-form').addEventListener('submit', (e) => {
    e.preventDefault();
    addWarehouse({ code: document.getElementById('wa-code').value.trim(), name: document.getElementById('wa-name').value.trim(), location: document.getElementById('wa-loc').value.trim() });
    document.getElementById('modal-backdrop').classList.add('is-hidden');
    showToast('Đã thêm kho mới.', 'success');
    refresh();
  });
}

function downloadFile(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// GLOBAL EVENT LISTENERS
const sidebar = document.getElementById('app-sidebar');
document.getElementById('open-sidebar-btn')?.addEventListener('click', () => sidebar.classList.add('is-open'));
document.getElementById('close-sidebar-btn')?.addEventListener('click', () => sidebar.classList.remove('is-open'));

document.getElementById('sidebar-nav')?.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-tab]');
  if (!btn) return;
  ui.activeTab = btn.dataset.tab;
  sidebar.classList.remove('is-open');
  refresh();
});

document.getElementById('global-search')?.addEventListener('input', (e) => {
  ui.search = e.target.value;
  if (ui.activeTab !== 'materials' && ui.activeTab !== 'requests') {
    ui.activeTab = 'materials';
    renderChrome(NAV_ITEMS.filter((item) => item.roles.includes(currentUser.role)));
  }
  renderActiveTab();
});

document.getElementById('low-alert-btn')?.addEventListener('click', () => {
  ui.activeTab = 'materials';
  ui.stockFilter = 'LOW';
  refresh();
});

document.getElementById('reset-demo-btn')?.addEventListener('click', () => {
  resetStore();
  showToast('Đã khôi phục toàn bộ dữ liệu mẫu ban đầu!', 'success');
  refresh();
});

document.getElementById('logout-btn')?.addEventListener('click', () => {
  logout();
  window.location.href = 'login.html';
});

document.getElementById('modal-backdrop')?.addEventListener('click', (e) => {
  if (e.target.id === 'modal-backdrop') e.target.classList.add('is-hidden');
});

refresh();
