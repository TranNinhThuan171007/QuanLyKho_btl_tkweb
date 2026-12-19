// Biểu đồ SVG thuần không phụ thuộc thư viện ngoài — tải tức thì & tự đổi màu theo Dark/Light Mode
export function renderInventoryChart(container, transactions) {
  if (!container) return;

  const days = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(Date.now() - i * 86400000);
    const key = d.toISOString().slice(0, 10);
    const label = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
    days.push({ key, label, importCount: 0, exportCount: 0 });
  }

  transactions.forEach((tx) => {
    const key = (tx.createdAt || '').slice(0, 10);
    const bucket = days.find((d) => d.key === key);
    if (!bucket) return;
    if (tx.type === 'import') bucket.importCount += Math.abs(tx.qtyChange);
    if (tx.type === 'export') bucket.exportCount += Math.abs(tx.qtyChange);
  });

  const maxVal = Math.max(10, ...days.map((d) => Math.max(d.importCount, d.exportCount)));
  const chartW = 560;
  const chartH = 210;
  const padL = 36;
  const padB = 28;
  const plotH = chartH - padB - 16;
  const groupW = (chartW - padL - 12) / days.length;

  const bars = days
    .map((d, idx) => {
      const x = padL + idx * groupW + 10;
      const bw = Math.max(10, (groupW - 26) / 2);
      const hIn = Math.round((d.importCount / maxVal) * plotH);
      const hOut = Math.round((d.exportCount / maxVal) * plotH);
      const yIn = chartH - padB - hIn;
      const yOut = chartH - padB - hOut;
      return `
        <g>
          <rect x="${x}" y="${yIn}" width="${bw}" height="${Math.max(2, hIn)}" rx="3" fill="#10b981">
            <title>${d.label}: Nhập ${d.importCount}</title>
          </rect>
          <rect x="${x + bw + 4}" y="${yOut}" width="${bw}" height="${Math.max(2, hOut)}" rx="3" fill="#f59e0b">
            <title>${d.label}: Xuất ${d.exportCount}</title>
          </rect>
          <text x="${x + bw + 2}" y="${chartH - 8}" text-anchor="middle" font-size="11" fill="currentColor" opacity="0.7">${d.label}</text>
        </g>`;
    })
    .join('');

  container.innerHTML = `
    <div class="flex items-center justify-between gap-4 mb-3 text-xs">
      <span style="color: var(--text-muted)">Tổng sản lượng 7 ngày gần nhất</span>
      <div class="flex items-center gap-3">
        <span class="inline-flex items-center gap-1.5"><span style="width:10px;height:10px;border-radius:2px;background:#10b981;display:inline-block"></span>Nhập kho</span>
        <span class="inline-flex items-center gap-1.5"><span style="width:10px;height:10px;border-radius:2px;background:#f59e0b;display:inline-block"></span>Xuất kho</span>
      </div>
    </div>
    <svg viewBox="0 0 ${chartW} ${chartH}" class="w-full h-auto" role="img" aria-label="Biểu đồ nhập xuất kho 7 ngày">
      <line x1="${padL}" y1="16" x2="${padL}" y2="${chartH - padB}" stroke="currentColor" stroke-opacity="0.2"/>
      <line x1="${padL}" y1="${chartH - padB}" x2="${chartW - 8}" y2="${chartH - padB}" stroke="currentColor" stroke-opacity="0.2"/>
      <text x="${padL - 6}" y="22" text-anchor="end" font-size="10" fill="currentColor" opacity="0.6">${maxVal}</text>
      <text x="${padL - 6}" y="${chartH - padB}" text-anchor="end" font-size="10" fill="currentColor" opacity="0.6">0</text>
      ${bars}
    </svg>`;
}
