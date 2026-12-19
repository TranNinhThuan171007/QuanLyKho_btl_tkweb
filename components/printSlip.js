import { escapeHtml } from './theme.js';

// Hiển thị & In phiếu Nhập / Xuất / Kiểm kê chuẩn A4
export function openPrintSlip(tx, state) {
  const mat = state.materials.find((m) => m.id === tx.materialId);
  const wh = state.warehouses.find((w) => w.id === tx.warehouseId);
  const site = state.sites.find((s) => s.id === tx.siteId);
  const actor = state.users.find((u) => u.id === tx.actorId);

  const typeTitle =
    tx.type === 'import' ? 'PHIẾU NHẬP KHO VẬT TƯ' : tx.type === 'export' ? 'PHIẾU XUẤT KHO VẬT TƯ' : 'BIÊN BẢN KIỂM KÊ VẬT TƯ';

  const slipHtml = `
    <div style="font-family:sans-serif;color:#0f172a;background:#fff;padding:20px;border:1px solid #cbd5e1;border-radius:8px">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #0f172a;padding-bottom:12px;margin-bottom:16px">
        <div>
          <div style="font-weight:800;font-size:18px">UTC2 BUILD STOCK</div>
          <div style="font-size:12px;color:#475569">Hệ thống quản lý tồn kho &amp; điều phối vật tư công trình</div>
        </div>
        <div style="text-align:right;font-size:12px">
          <div>Mã phiếu: <strong style="font-family:monospace">${escapeHtml(tx.id)}</strong></div>
          <div>Ngày lập: ${new Date(tx.createdAt).toLocaleString('vi-VN')}</div>
        </div>
      </div>
      <h2 style="text-align:center;font-size:18px;font-weight:800;margin:0 0 14px">${typeTitle}</h2>
      <div style="font-size:13px;line-height:1.7;margin-bottom:14px">
        <div><strong>Kho:</strong> ${escapeHtml(wh ? `${wh.name} (${wh.code})` : 'Kho Trung Tâm')}</div>
        ${site ? `<div><strong>Công trình nhận:</strong> ${escapeHtml(site.name)} (${escapeHtml(site.code)})</div>` : ''}
        <div><strong>Người lập phiếu:</strong> ${escapeHtml(actor ? actor.name : 'Thủ kho')}</div>
        <div><strong>Diễn giải:</strong> ${escapeHtml(tx.note)}</div>
      </div>
      <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:24px">
        <thead>
          <tr style="background:#f1f5f9">
            <th style="border:1px solid #cbd5e1;padding:8px;text-align:left">Mã VT</th>
            <th style="border:1px solid #cbd5e1;padding:8px;text-align:left">Tên vật tư</th>
            <th style="border:1px solid #cbd5e1;padding:8px;text-align:center">ĐVT</th>
            <th style="border:1px solid #cbd5e1;padding:8px;text-align:right">Tồn trước</th>
            <th style="border:1px solid #cbd5e1;padding:8px;text-align:right">Biến động</th>
            <th style="border:1px solid #cbd5e1;padding:8px;text-align:right">Tồn sau</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="border:1px solid #cbd5e1;padding:8px;font-family:monospace">${escapeHtml(mat?.code || '')}</td>
            <td style="border:1px solid #cbd5e1;padding:8px">${escapeHtml(mat?.name || 'Vật tư đã xóa')}</td>
            <td style="border:1px solid #cbd5e1;padding:8px;text-align:center">${escapeHtml(mat?.unit || '')}</td>
            <td style="border:1px solid #cbd5e1;padding:8px;text-align:right;font-family:monospace">${tx.prevQty}</td>
            <td style="border:1px solid #cbd5e1;padding:8px;text-align:right;font-family:monospace;font-weight:bold">${tx.qtyChange > 0 ? `+${tx.qtyChange}` : tx.qtyChange}</td>
            <td style="border:1px solid #cbd5e1;padding:8px;text-align:right;font-family:monospace">${tx.newQty}</td>
          </tr>
        </tbody>
      </table>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;text-align:center;font-size:12px;margin-top:24px">
        <div><strong>Người lập phiếu</strong><div style="margin-top:42px;color:#64748b">(Ký, ghi rõ họ tên)</div></div>
        <div><strong>Thủ kho</strong><div style="margin-top:42px;color:#64748b">(Ký, ghi rõ họ tên)</div></div>
        <div><strong>Quản lý công trình</strong><div style="margin-top:42px;color:#64748b">(Ký, ghi rõ họ tên)</div></div>
      </div>
    </div>`;

  const backdrop = document.getElementById('modal-backdrop');
  const content = document.getElementById('modal-content');
  const printRoot = document.getElementById('print-slip-root');
  if (!backdrop || !content || !printRoot) return;

  printRoot.innerHTML = slipHtml;
  content.innerHTML = `
    <div class="flex items-center justify-between pb-3 mb-3 border-b" style="border-color: var(--border-color)">
      <h3 class="font-bold">Xem trước Phiếu in chuẩn A4</h3>
      <button type="button" class="btn btn--ghost btn--sm" id="close-print-modal">✕</button>
    </div>
    ${slipHtml}
    <div class="flex justify-end gap-2 mt-4">
      <button type="button" class="btn btn--ghost" id="close-print-modal-2">Đóng</button>
      <button type="button" class="btn btn--primary" id="trigger-print-btn">🖨️ In phiếu (A4 / PDF)</button>
    </div>`;

  backdrop.classList.remove('is-hidden');
  const close = () => backdrop.classList.add('is-hidden');
  document.getElementById('close-print-modal')?.addEventListener('click', close);
  document.getElementById('close-print-modal-2')?.addEventListener('click', close);
  document.getElementById('trigger-print-btn')?.addEventListener('click', () => window.print());
}
