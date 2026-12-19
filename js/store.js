// Lớp quản lý dữ liệu không cần Database (localStorage Store + Nghiệp vụ 4 vai trò)
import { createSeedData } from './seedData.js';

const STORAGE_KEY = 'utc2_build_stock_v1';
const SESSION_KEY = 'utc2_build_stock_session_v1';

function getStorage(customStorage) {
  if (customStorage) return customStorage;
  if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
    return globalThis.localStorage;
  }
  throw new Error('localStorage không khả dụng trong môi trường hiện tại.');
}

export function initStore(customStorage) {
  const storage = getStorage(customStorage);
  const raw = storage.getItem(STORAGE_KEY);
  if (!raw) {
    const seed = createSeedData();
    storage.setItem(STORAGE_KEY, JSON.stringify(seed));
    return seed;
  }
  try {
    const state = JSON.parse(raw);
    if (Array.isArray(state?.materials) && state.materials.some((m) => typeof m.image === 'string' && m.image.endsWith('.svg'))) {
      const seedImages = new Map(createSeedData().materials.map((m) => [m.id, m.image]));
      state.materials.forEach((m) => {
        if (seedImages.has(m.id) && m.image?.endsWith('.svg')) m.image = seedImages.get(m.id);
      });
      storage.setItem(STORAGE_KEY, JSON.stringify(state));
    }
    return state;
  } catch {
    // Khôi phục dữ liệu mẫu nếu JSON trong localStorage bị hỏng
    const seed = createSeedData();
    storage.setItem(STORAGE_KEY, JSON.stringify(seed));
    return seed;
  }
}

export function saveState(state, customStorage) {
  const storage = getStorage(customStorage);
  storage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function resetStore(customStorage) {
  const storage = getStorage(customStorage);
  const seed = createSeedData();
  storage.setItem(STORAGE_KEY, JSON.stringify(seed));
  return seed;
}

export function login(email, password, customStorage) {
  const state = initStore(customStorage);
  const storage = getStorage(customStorage);
  const user = state.users.find(
    (u) => u.email.toLowerCase() === email.trim().toLowerCase() && u.password === password
  );
  if (!user) throw new Error('Sai email hoặc mật khẩu.');
  if (!user.active) throw new Error('Tài khoản này đang bị tạm khóa bởi Quản trị viên.');
  storage.setItem(SESSION_KEY, user.id);
  return user;
}

export function register({ name, email, password }, customStorage) {
  const state = initStore(customStorage);
  const storage = getStorage(customStorage);
  const normalizedEmail = email.trim().toLowerCase();
  if (state.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    throw new Error('Email này đã được đăng ký.');
  }
  const user = {
    id: `u${Date.now().toString().slice(-5)}`,
    name: name.trim(),
    studentId: `NV-${Math.floor(1000 + Math.random() * 9000)}`,
    email: normalizedEmail,
    password,
    role: 'technician',
    siteId: 's1',
    active: true
  };
  state.users.push(user);
  saveState(state, customStorage);
  storage.setItem(SESSION_KEY, user.id);
  return user;
}

export function loginAsRole(role, customStorage) {
  const state = initStore(customStorage);
  const storage = getStorage(customStorage);
  const user = state.users.find((u) => u.role === role && u.active);
  if (!user) throw new Error(`Không tìm thấy tài khoản khả dụng cho vai trò ${role}.`);
  storage.setItem(SESSION_KEY, user.id);
  return user;
}

export function getCurrentUser(customStorage) {
  const state = initStore(customStorage);
  const storage = getStorage(customStorage);
  const userId = storage.getItem(SESSION_KEY);
  return state.users.find((u) => u.id === userId && u.active) || null;
}

export function logout(customStorage) {
  const storage = getStorage(customStorage);
  storage.removeItem(SESSION_KEY);
}

// Nghiệp vụ Thủ kho: Nhập kho / Xuất kho / Kiểm kê (cập nhật tồn kho nguyên tử trên localStorage)
export function createStockTransaction(payload, actorId, customStorage) {
  const state = initStore(customStorage);
  const material = state.materials.find((m) => m.id === payload.materialId);
  if (!material) throw new Error('Không tìm thấy vật tư.');

  const qty = Number(payload.qty);
  if (Number.isNaN(qty)) throw new Error('Số lượng không hợp lệ.');

  const prevQty = material.stockQty;
  let newQty = prevQty;
  let qtyChange = 0;

  if (payload.type === 'import') {
    if (qty <= 0) throw new Error('Số lượng nhập kho phải > 0.');
    newQty = prevQty + qty;
    qtyChange = qty;
  } else if (payload.type === 'export') {
    if (qty <= 0) throw new Error('Số lượng xuất kho phải > 0.');
    if (qty > prevQty) throw new Error(`Tồn kho "${material.name}" không đủ (còn ${prevQty}).`);
    if (!payload.siteId) throw new Error('Xuất kho bắt buộc phải chọn công trình nhận.');
    newQty = prevQty - qty;
    qtyChange = -qty;
  } else if (payload.type === 'audit') {
    if (qty < 0) throw new Error('Số lượng kiểm kê thực tế không thể âm.');
    newQty = qty;
    qtyChange = qty - prevQty;
  } else {
    throw new Error('Loại giao dịch kho không hợp lệ.');
  }

  material.stockQty = newQty;

  const tx = {
    id: `TX-${Date.now().toString().slice(-6)}`,
    type: payload.type,
    materialId: material.id,
    qtyChange,
    prevQty,
    newQty,
    warehouseId: payload.warehouseId || material.warehouseId,
    siteId: payload.siteId || '',
    actorId: actorId || 'u2',
    note: (payload.note || '').trim() || 'Cập nhật tồn kho',
    createdAt: new Date().toISOString()
  };

  state.transactions.unshift(tx);

  // Nếu xuất kho theo yêu cầu đã duyệt -> chuyển trạng thái yêu cầu thành đã xuất kho
  if (payload.type === 'export' && payload.requestId) {
    const req = state.requests.find((r) => r.id === payload.requestId);
    if (req) {
      req.status = 'fulfilled';
      req.usageStatus = `Đã nhận tại công trình (${qty} ${material.unit})`;
    }
  }

  saveState(state, customStorage);
  return { tx, material, state };
}

// Nghiệp vụ Kỹ thuật viên & Quản lý công trình: Tạo & duyệt yêu cầu vật tư
export function createMaterialRequest({ materialId, qty, siteId, note }, actor, customStorage) {
  const state = initStore(customStorage);
  const numQty = Number(qty);
  if (!materialId || !siteId || !numQty || numQty <= 0) {
    throw new Error('Thông tin yêu cầu vật tư chưa hợp lệ.');
  }
  const isManager = actor?.role === 'site_manager' || actor?.role === 'admin';
  const req = {
    id: `REQ-${String(state.requests.length + 1).padStart(3, '0')}`,
    materialId,
    qty: numQty,
    siteId,
    requestedBy: actor?.id || 'u4',
    approvedBy: isManager ? actor.id : '',
    status: isManager ? 'approved_by_manager' : 'pending_manager',
    usageStatus: isManager ? 'Chờ xuất kho' : 'Chờ quản lý duyệt',
    usedQty: 0,
    note: (note || '').trim(),
    createdAt: new Date().toISOString()
  };
  state.requests.unshift(req);
  saveState(state, customStorage);
  return req;
}

export function reviewMaterialRequest(requestId, action, managerId, customStorage) {
  const state = initStore(customStorage);
  const req = state.requests.find((r) => r.id === requestId);
  if (!req) throw new Error('Không tìm thấy yêu cầu.');
  if (req.status !== 'pending_manager') throw new Error('Yêu cầu này đã được xử lý trước đó.');

  if (action === 'approve') {
    req.status = 'approved_by_manager';
    req.approvedBy = managerId;
    req.usageStatus = 'Chờ Thủ kho xuất';
  } else {
    req.status = 'rejected';
    req.approvedBy = managerId;
    req.usageStatus = 'Đã từ chối';
  }
  saveState(state, customStorage);
  return req;
}

export function updateRequestUsage(requestId, usedQty, usageStatus, customStorage) {
  const state = initStore(customStorage);
  const req = state.requests.find((r) => r.id === requestId);
  if (!req) throw new Error('Không tìm thấy phiếu yêu cầu.');
  const qtyNum = Number(usedQty);
  if (Number.isNaN(qtyNum) || qtyNum < 0 || qtyNum > req.qty) {
    throw new Error(`Số lượng đã dùng phải từ 0 đến ${req.qty}.`);
  }
  req.usedQty = qtyNum;
  req.usageStatus = usageStatus?.trim() || `Đã dùng ${qtyNum}/${req.qty}`;
  saveState(state, customStorage);
  return req;
}

// Nghiệp vụ Admin: CRUD Vật tư, Kho, Công trình, Phân quyền tài khoản
export function upsertMaterial(data, customStorage) {
  const state = initStore(customStorage);
  if (data.id) {
    const idx = state.materials.findIndex((m) => m.id === data.id);
    if (idx === -1) throw new Error('Vật tư không tồn tại.');
    state.materials[idx] = { ...state.materials[idx], ...data, stockQty: Number(data.stockQty), minThreshold: Number(data.minThreshold), unitPrice: Number(data.unitPrice || 0) };
  } else {
    state.materials.unshift({
      ...data,
      id: `m${Date.now().toString().slice(-5)}`,
      stockQty: Number(data.stockQty),
      minThreshold: Number(data.minThreshold),
      unitPrice: Number(data.unitPrice || 0),
      image: data.image || 'assets/images/cement.jpg'
    });
  }
  saveState(state, customStorage);
  return state;
}

export function deleteMaterial(materialId, customStorage) {
  const state = initStore(customStorage);
  state.materials = state.materials.filter((m) => m.id !== materialId);
  saveState(state, customStorage);
  return state;
}

export function updateUserAccess(userId, patch, customStorage) {
  const state = initStore(customStorage);
  const user = state.users.find((u) => u.id === userId);
  if (!user) throw new Error('Không tìm thấy tài khoản.');
  Object.assign(user, patch);
  saveState(state, customStorage);
  return user;
}

export function addWarehouse(payload, customStorage) {
  const state = initStore(customStorage);
  state.warehouses.push({ id: `w${Date.now().toString().slice(-4)}`, ...payload });
  saveState(state, customStorage);
  return state;
}

export function addSite(payload, customStorage) {
  const state = initStore(customStorage);
  state.sites.push({ id: `s${Date.now().toString().slice(-4)}`, progress: Number(payload.progress || 0), ...payload });
  saveState(state, customStorage);
  return state;
}

export function materialsToCSV(materials) {
  const header = ['MaVT', 'TenVatTu', 'DanhMuc', 'DonVi', 'TonKho', 'NguongToiThieu', 'TrangThai'];
  const rows = materials.map((m) => {
    const status = m.stockQty === 0 ? 'Het hang' : m.stockQty <= m.minThreshold ? 'Ton thap' : 'Du hang';
    return [m.code, `"${m.name.replace(/"/g, '""')}"`, m.category, m.unit, m.stockQty, m.minThreshold, status].join(',');
  });
  return '\uFEFF' + [header.join(','), ...rows].join('\n');
}
