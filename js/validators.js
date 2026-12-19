// Bộ kiểm tra dữ liệu đầu vào (Form Validation)
export function validateLogin(email, password) {
  const errors = {};
  if (!email || !email.trim()) {
    errors.email = 'Vui lòng nhập email đăng nhập.';
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    errors.email = 'Email chưa đúng định dạng (vd: thukho@utc2.edu.vn).';
  }
  if (!password || password.length < 4) {
    errors.password = 'Mật khẩu phải có ít nhất 4 ký tự.';
  }
  return errors;
}

export function validateRegister({ name, email, password, confirmPassword }) {
  const errors = validateLogin(email, password);
  if (!name || name.trim().length < 2) {
    errors.name = 'Vui lòng nhập họ tên (ít nhất 2 ký tự).';
  }
  if (password && confirmPassword !== password) {
    errors.confirmPassword = 'Mật khẩu xác nhận không khớp.';
  }
  return errors;
}

export function validateContactForm({ name, email, message }) {
  const errors = {};
  if (!name || name.trim().length < 2) errors.name = 'Vui lòng nhập họ tên (ít nhất 2 ký tự).';
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errors.email = 'Email không hợp lệ.';
  if (!message || message.trim().length < 8) errors.message = 'Nội dung cần ít nhất 8 ký tự.';
  return errors;
}

export function validateStockTx({ type, materialId, qty, siteId, currentStock }) {
  const errors = {};
  const numQty = Number(qty);
  if (!materialId) errors.materialId = 'Vui lòng chọn vật tư.';
  if (Number.isNaN(numQty)) {
    errors.qty = 'Số lượng phải là số hợp lệ.';
  } else if (type === 'audit') {
    if (numQty < 0) errors.qty = 'Số lượng kiểm kê thực tế không thể âm.';
  } else {
    if (numQty <= 0) errors.qty = 'Số lượng nhập/xuất phải lớn hơn 0.';
    if (type === 'export' && typeof currentStock === 'number' && numQty > currentStock) {
      errors.qty = `Không đủ tồn kho (hiện còn ${currentStock}).`;
    }
  }
  if (type === 'export' && !siteId) {
    errors.siteId = 'Xuất kho bắt buộc phải chọn công trình nhận.';
  }
  return errors;
}

export function validateMaterialForm({ code, name, unit, stockQty, minThreshold }) {
  const errors = {};
  if (!code || code.trim().length < 3) errors.code = 'Mã vật tư tối thiểu 3 ký tự.';
  if (!name || name.trim().length < 2) errors.name = 'Tên vật tư không được để trống.';
  if (!unit || !unit.trim()) errors.unit = 'Vui lòng nhập đơn vị tính.';
  if (Number(stockQty) < 0 || Number.isNaN(Number(stockQty))) errors.stockQty = 'Tồn kho ban đầu không hợp lệ.';
  if (Number(minThreshold) < 0 || Number.isNaN(Number(minThreshold))) errors.minThreshold = 'Ngưỡng cảnh báo không hợp lệ.';
  return errors;
}

export function validateRequestForm({ materialId, qty, siteId }) {
  const errors = {};
  if (!materialId) errors.materialId = 'Vui lòng chọn vật tư cần cấp.';
  if (!siteId) errors.siteId = 'Vui lòng chọn công trình.';
  if (!Number(qty) || Number(qty) <= 0) errors.qty = 'Số lượng yêu cầu phải lớn hơn 0.';
  return errors;
}
