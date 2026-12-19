import { initStore } from './store.js';
import { ROLE_META } from './seedData.js';
import { validateContactForm } from './validators.js';
import { initTheme, toggleTheme, showToast, escapeHtml } from '../components/theme.js';

function updateThemeButton(btn, theme) {
  if (!btn) return;
  btn.textContent = theme === 'dark' ? '☀️ Sáng' : '🌙 Tối';
}

const currentTheme = initTheme();
const themeBtn = document.getElementById('theme-toggle-btn');
updateThemeButton(themeBtn, currentTheme);
themeBtn?.addEventListener('click', () => updateThemeButton(themeBtn, toggleTheme()));

const state = initStore();
const lowCount = state.materials.filter((m) => m.stockQty <= m.minThreshold).length;
const pendingCount = state.requests.filter((r) => r.status === 'pending_manager').length;

// Render Hero KPI Snapshot
const heroKpi = document.getElementById('hero-kpi-preview');
if (heroKpi) {
  const kpis = [
    { label: 'Danh mục vật tư', value: state.materials.length, tone: '#f8fafc' },
    { label: 'Cảnh báo tồn thấp', value: lowCount, tone: '#fbbf24' },
    { label: 'Công trình hoạt động', value: state.sites.length, tone: '#38bdf8' },
    { label: 'Yêu cầu chờ duyệt', value: pendingCount, tone: '#34d399' }
  ];
  heroKpi.innerHTML = kpis
    .map(
      (k) => `
      <div class="p-3 rounded-xl bg-slate-800/80 border border-slate-700">
        <div class="text-xs text-slate-400">${k.label}</div>
        <div class="text-2xl font-extrabold font-mono-code mt-1" style="color:${k.tone}">${k.value}</div>
      </div>`
    )
    .join('');
}

// Render Material Slider
const slider = document.getElementById('material-slider');
if (slider) {
  slider.innerHTML = state.materials
    .map((m) => {
      const isLow = m.stockQty <= m.minThreshold;
      return `
      <article class="surface-card p-4 flex flex-col justify-between gap-3">
        <div class="flex items-start gap-3">
          <img src="${escapeHtml(m.image)}" alt="${escapeHtml(m.name)}" width="56" height="56" loading="lazy" class="w-14 h-14 rounded-lg shrink-0" />
          <div class="min-w-0">
            <span class="font-mono-code text-xs px-1.5 py-0.5 rounded" style="background: var(--bg-elevated)">${escapeHtml(m.code)}</span>
            <h3 class="font-bold text-sm mt-1 truncate">${escapeHtml(m.name)}</h3>
            <div class="text-xs" style="color: var(--text-muted)">${escapeHtml(m.category)}</div>
          </div>
        </div>
        <div class="flex items-center justify-between pt-2 border-t" style="border-color: var(--border-color)">
          <div>
            <div class="text-xs" style="color: var(--text-muted)">Tồn kho</div>
            <div class="font-mono-code font-bold text-sm">${m.stockQty} ${escapeHtml(m.unit)}</div>
          </div>
          <span class="status-pill ${isLow ? 'status-pill--low' : 'status-pill--ok'}">${isLow ? 'Tồn thấp' : 'Đủ hàng'}</span>
        </div>
      </article>`;
    })
    .join('');

  document.getElementById('slider-prev')?.addEventListener('click', () => slider.scrollBy({ left: -300, behavior: 'smooth' }));
  document.getElementById('slider-next')?.addEventListener('click', () => slider.scrollBy({ left: 300, behavior: 'smooth' }));
}

// Render 4 Roles Grid
const rolesGrid = document.getElementById('roles-grid');
if (rolesGrid) {
  const icons = { admin: '🛡️', storekeeper: '📦', site_manager: '🏗️', technician: '👷' };
  rolesGrid.innerHTML = Object.entries(ROLE_META)
    .map(
      ([roleKey, meta]) => `
      <div class="surface-card p-5 flex flex-col justify-between gap-4">
        <div>
          <div class="text-2xl mb-2">${icons[roleKey]}</div>
          <h3 class="font-bold text-base">${meta.label}</h3>
          <p class="text-xs mt-1.5 leading-relaxed" style="color: var(--text-secondary)">${meta.desc}</p>
        </div>
        <a href="login.html" class="btn btn--ghost btn--sm w-full">Đăng nhập phân hệ →</a>
      </div>`
    )
    .join('');
}

// Contact Form Validation
const contactForm = document.getElementById('contact-form');
contactForm?.addEventListener('submit', (e) => {
  e.preventDefault();
  const payload = {
    name: document.getElementById('c-name').value,
    email: document.getElementById('c-email').value,
    message: document.getElementById('c-message').value
  };
  const errors = validateContactForm(payload);
  ['name', 'email', 'message'].forEach((field) => {
    const errEl = document.getElementById(`err-c-${field}`);
    if (errEl) errEl.textContent = errors[field] || '';
  });
  if (Object.keys(errors).length > 0) return;
  contactForm.reset();
  showToast('Đã tiếp nhận yêu cầu của bạn. Bộ phận hỗ trợ sẽ phản hồi sớm nhất.', 'success');
});
