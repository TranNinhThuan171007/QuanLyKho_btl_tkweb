import assert from 'node:assert/strict';
import {
  initStore,
  resetStore,
  login,
  register,
  loginAsRole,
  createStockTransaction,
  createMaterialRequest,
  reviewMaterialRequest,
  updateRequestUsage,
  materialsToCSV
} from '../js/store.js';
import { validateStockTx, validateLogin, validateRegister } from '../js/validators.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
}

const storage = createMemoryStorage();
const initial = initStore(storage);
assert.equal(initial.users.length, 5);
assert.equal(initial.materials.length, 8);

// 1. Auth & Register checks
const admin = login('admin@utc2.edu.vn', '123456', storage);
assert.equal(admin.role, 'admin');
assert.throws(() => login('admin@utc2.edu.vn', 'wrong', storage));
assert.equal(Object.keys(validateLogin('bad-email', '12')).length, 2);

assert.equal(Object.keys(validateRegister({ name: 'A', email: 'bad', password: '12', confirmPassword: '34' })).length, 4);
const newUser = register({ name: 'Nguyễn Văn Test', email: 'test@utc2.edu.vn', password: '123456' }, storage);
assert.equal(newUser.role, 'technician');
assert.equal(login('test@utc2.edu.vn', '123456', storage).id, newUser.id);
assert.throws(() => register({ name: 'Dup', email: 'test@utc2.edu.vn', password: '123456' }, storage));

// 2. Import increases stock, export decreases stock, over-export blocked
const prevM1 = initStore(storage).materials.find((m) => m.id === 'm1').stockQty;
createStockTransaction({ type: 'import', materialId: 'm1', qty: 80, note: 'Test import' }, 'u2', storage);
assert.equal(initStore(storage).materials.find((m) => m.id === 'm1').stockQty, prevM1 + 80);

assert.throws(() =>
  createStockTransaction({ type: 'export', materialId: 'm1', qty: 99999, siteId: 's1' }, 'u2', storage)
);
const txErr = validateStockTx({ type: 'export', materialId: 'm1', qty: 99999, siteId: 's1', currentStock: 500 });
assert.ok(txErr.qty.includes('Không đủ tồn kho'));

// 3. Full 4-role request -> approve -> fulfill -> update usage flow
const tech = loginAsRole('technician', storage);
const req = createMaterialRequest({ materialId: 'm1', qty: 20, siteId: 's1', note: 'Đổ cột' }, tech, storage);
assert.equal(req.status, 'pending_manager');

const mgr = loginAsRole('site_manager', storage);
const approved = reviewMaterialRequest(req.id, 'approve', mgr.id, storage);
assert.equal(approved.status, 'approved_by_manager');

const storekeeper = loginAsRole('storekeeper', storage);
const beforeFulfill = initStore(storage).materials.find((m) => m.id === 'm1').stockQty;
createStockTransaction({ type: 'export', materialId: 'm1', qty: 20, siteId: 's1', requestId: req.id }, storekeeper.id, storage);
const afterFulfillState = initStore(storage);
assert.equal(afterFulfillState.materials.find((m) => m.id === 'm1').stockQty, beforeFulfill - 20);
assert.equal(afterFulfillState.requests.find((r) => r.id === req.id).status, 'fulfilled');

const updatedReq = updateRequestUsage(req.id, 15, 'Đã dùng 15/20 bao', storage);
assert.equal(updatedReq.usedQty, 15);

// 4. Audit & CSV & Reset
createStockTransaction({ type: 'audit', materialId: 'm1', qty: 400, note: 'Kiểm kê cuối tháng' }, storekeeper.id, storage);
assert.equal(initStore(storage).materials.find((m) => m.id === 'm1').stockQty, 400);

const csv = materialsToCSV(initStore(storage).materials);
assert.ok(csv.includes('VT-XM01'));

const reset = resetStore(storage);
assert.equal(reset.materials.find((m) => m.id === 'm1').stockQty, 420);

console.log('PASS: All UTC2 Build Stock store & validator assertions passed.');
