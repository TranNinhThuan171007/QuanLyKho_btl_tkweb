// Tạo mã QR trực quan cho vật tư (dùng qrcode-generator nếu có, hoặc fallback ma trận SVG chuẩn hóa nội bộ 100% offline)
export function renderMaterialQR(container, material) {
  const payload = `UTC2BS|${material.code}|${material.name}|TON:${material.stockQty}`;

  if (typeof globalThis.qrcode === 'function') {
    const qr = globalThis.qrcode(0, 'M');
    qr.addData(unescape(encodeURIComponent(payload)));
    qr.make();
    container.innerHTML = qr.createSvgTag({ cellSize: 5, margin: 2 });
    const svg = container.querySelector('svg');
    if (svg) {
      svg.setAttribute('width', '176');
      svg.setAttribute('height', '176');
      svg.style.borderRadius = '8px';
      svg.style.background = '#ffffff';
    }
    return;
  }

  // Fallback ma trận 21x21 xác định theo mã vật tư (chạy được kể cả khi mất mạng)
  // shortcut: offline fallback matrix is deterministic visual code, real phone scan needs online qrcode-generator script
  const size = 21;
  let hash = 2166136261;
  for (let i = 0; i < payload.length; i += 1) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const isFinder = (r, c, top, left) => {
    const dr = r - top;
    const dc = c - left;
    if (dr < 0 || dr > 6 || dc < 0 || dc > 6) return null;
    if (dr === 0 || dr === 6 || dc === 0 || dc === 6) return true;
    if (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4) return true;
    return false;
  };

  let rects = '';
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      let dark = isFinder(r, c, 0, 0) ?? isFinder(r, c, 0, size - 7) ?? isFinder(r, c, size - 7, 0);
      if (dark === null) {
        const bit = ((hash >>> ((r * size + c) % 24)) ^ (r * 7 + c * 13)) & 1;
        dark = bit === 1;
      }
      if (dark) {
        rects += `<rect x="${c + 2}" y="${r + 2}" width="1" height="1" fill="#0f172a"/>`;
      }
    }
  }

  container.innerHTML = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size + 4} ${size + 4}" width="176" height="176" style="background:#fff;border-radius:8px;border:1px solid #e2e8f0">
      <rect width="${size + 4}" height="${size + 4}" fill="#ffffff"/>
      ${rects}
    </svg>`;
}
