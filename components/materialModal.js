import { renderMaterialQR } from '../js/qr.js';
import { escapeHtml } from './theme.js';

// Modal xem chi tiết vật tư & mã QR
export function openQRModal(material, warehouseName) {
  const backdrop = document.getElementById('modal-backdrop');
  const content = document.getElementById('modal-content');
  if (!backdrop || !content) return;

  const isLow = material.stockQty <= material.minThreshold;
  const statusClass = material.stockQty === 0 ? 'status-pill--danger' : isLow ? 'status-pill--low' : 'status-pill--ok';
  const statusText = material.stockQty === 0 ? 'Hết hàng' : isLow ? 'Tồn thấp' : 'Đủ hàng';

  content.innerHTML = `
    <div class="flex items-start justify-between gap-4 pb-3 border-b" style="border-color: var(--border-color)">
      <div>
        <span class="font-mono-code text-xs px-2 py-0.5 rounded" style="background: var(--bg-elevated)">${escapeHtml(material.code)}</span>
        <h3 class="text-lg font-bold mt-1">${escapeHtml(material.name)}</h3>
      </div>
      <button type="button" class="btn btn--ghost btn--sm" id="close-modal-btn" aria-label="Đóng">✕</button>
    </div>
    <div class="grid md:grid-cols-2 gap-5 items-center py-4">
      <div class="flex flex-col items-center justify-center p-4 surface-elevated">
        <div id="qr-render-target"></div>
        <p class="text-xs mt-2 font-mono-code" style="color: var(--text-muted)">UTC2BS-${escapeHtml(material.code)}</p>
      </div>
      <div class="space-y-2.5 text-sm">
        <div class="flex justify-between"><span style="color: var(--text-muted)">Danh mục:</span><strong>${escapeHtml(material.category)}</strong></div>
        <div class="flex justify-between"><span style="color: var(--text-muted)">Kho lưu trữ:</span><strong>${escapeHtml(warehouseName || 'Kho Trung Tâm')}</strong></div>
        <div class="flex justify-between"><span style="color: var(--text-muted)">Tồn kho hiện tại:</span><strong class="font-mono-code">${material.stockQty} ${escapeHtml(material.unit)}</strong></div>
        <div class="flex justify-between"><span style="color: var(--text-muted)">Ngưỡng tối thiểu:</span><strong class="font-mono-code">${material.minThreshold} ${escapeHtml(material.unit)}</strong></div>
        <div class="flex justify-between items-center"><span style="color: var(--text-muted)">Trạng thái:</span><span class="status-pill ${statusClass}">${statusText}</span></div>
      </div>
    </div>
    <div class="flex justify-end gap-2 pt-3 border-t" style="border-color: var(--border-color)">
      <button type="button" class="btn btn--ghost" id="close-modal-btn-2">Đóng</button>
      <button type="button" class="btn btn--primary" id="print-qr-btn">In tem QR vật tư</button>
    </div>
  `;

  backdrop.classList.remove('is-hidden');
  renderMaterialQR(document.getElementById('qr-render-target'), material);

  const close = () => backdrop.classList.add('is-hidden');
  document.getElementById('close-modal-btn')?.addEventListener('click', close);
  document.getElementById('close-modal-btn-2')?.addEventListener('click', close);
  document.getElementById('print-qr-btn')?.addEventListener('click', () => {
    const printRoot = document.getElementById('print-slip-root');
    if (!printRoot) return;
    printRoot.innerHTML = `
      <div style="border:2px dashed #0f172a;padding:24px;width:320px;margin:0 auto;text-align:center;font-family:sans-serif">
        <h2 style="margin:0 0 8px">UTC2 BUILD STOCK</h2>
        <div id="print-qr-copy" style="display:flex;justify-content:center;margin:12px 0"></div>
        <div style="font-family:monospace;font-weight:bold;font-size:16px">${escapeHtml(material.code)}</div>
        <div style="margin-top:4px;font-size:14px">${escapeHtml(material.name)}</div>
        <div style="margin-top:4px;font-size:12px;color:#475569">ĐVT: ${escapeHtml(material.unit)} • Kho: ${escapeHtml(warehouseName || '')}</div>
      </div>`;
    renderMaterialQR(document.getElementById('print-qr-copy'), material);
    window.print();
  });
}
