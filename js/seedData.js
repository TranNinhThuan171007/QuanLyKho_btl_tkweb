// Dữ liệu khởi tạo mặc định cho UTC2 Build Stock
export const ROLE_META = {
  admin: {
    label: 'Quản trị viên (Admin)',
    shortLabel: 'Admin',
    desc: 'Quản lý tài khoản, phân quyền, danh mục vật tư/kho/công trình và báo cáo thống kê.'
  },
  storekeeper: {
    label: 'Thủ kho',
    shortLabel: 'Thủ kho',
    desc: 'Quản lý nhập kho, xuất kho, cập nhật tồn, kiểm kê và theo dõi lịch sử nhập/xuất.'
  },
  site_manager: {
    label: 'Quản lý công trình',
    shortLabel: 'QL Công trình',
    desc: 'Xem tình trạng vật tư công trình, duyệt & lập yêu cầu cấp vật tư, theo dõi sử dụng.'
  },
  technician: {
    label: 'Nhân viên / Kỹ thuật viên',
    shortLabel: 'Kỹ thuật viên',
    desc: 'Xem danh sách vật tư, gửi yêu cầu phục vụ thi công, cập nhật tình trạng sử dụng.'
  }
};

export function createSeedData() {
  const now = Date.now();
  const day = 86400000;

  return {
    users: [
      { id: 'u1', name: 'Huỳnh Văn Lĩnh', studentId: 'NV-1039', email: 'admin@utc2.edu.vn', password: '123456', role: 'admin', siteId: '', active: true },
      { id: 'u2', name: 'Trần Ninh Thuận', studentId: 'NV-1073', email: 'thukho@utc2.edu.vn', password: '123456', role: 'storekeeper', siteId: '', active: true },
      { id: 'u3', name: 'Phạm Đức Cường', studentId: 'NV-1007', email: 'quanly@utc2.edu.vn', password: '123456', role: 'site_manager', siteId: 's1', active: true },
      { id: 'u4', name: 'Phan Thế Hiệp', studentId: 'NV-1023', email: 'kythuat@utc2.edu.vn', password: '123456', role: 'technician', siteId: 's1', active: true },
      { id: 'u5', name: 'Nguyễn Đào Anh Hào', studentId: 'NV-1018', email: 'kythuat2@utc2.edu.vn', password: '123456', role: 'technician', siteId: 's2', active: true }
    ],
    warehouses: [
      { id: 'w1', code: 'KHO-TT', name: 'Kho Trung Tâm UTC2', location: '450 Lê Văn Việt, Thủ Đức' },
      { id: 'w2', code: 'KHO-KB', name: 'Kho Phụ Công Trình B', location: 'Phân khu Thực hành B' }
    ],
    sites: [
      { id: 's1', code: 'CT-H1', name: 'Nhà học Thực hành H1', managerName: 'Phạm Đức Cường', progress: 68, status: 'Đang thi công' },
      { id: 's2', code: 'CT-KTX', name: 'Cải tạo Ký túc xá Khu B', managerName: 'Phạm Đức Cường', progress: 42, status: 'Đang thi công' },
      { id: 's3', code: 'CT-SVD', name: 'Hạ tầng Sân vận động', managerName: 'Huỳnh Văn Lĩnh', progress: 85, status: 'Hoàn thiện' }
    ],
    materials: [
      { id: 'm1', code: 'VT-XM01', name: 'Xi măng Hà Tiên PCB40', category: 'Kết cấu', unit: 'Bao (50kg)', stockQty: 420, minThreshold: 150, warehouseId: 'w1', unitPrice: 92000, image: 'assets/images/cement.jpg' },
      { id: 'm2', code: 'VT-TH02', name: 'Thép cuộn Hòa Phát Ø8', category: 'Thép', unit: 'Kg', stockQty: 1250, minThreshold: 500, warehouseId: 'w1', unitPrice: 16500, image: 'assets/images/steel_coil.jpg' },
      { id: 'm3', code: 'VT-TH03', name: 'Thép cây Việt Nhật D16', category: 'Thép', unit: 'Cây (11.7m)', stockQty: 85, minThreshold: 120, warehouseId: 'w1', unitPrice: 245000, image: 'assets/images/steel_rebar.jpg' },
      { id: 'm4', code: 'VT-GA04', name: 'Gạch ống 4 lỗ Tuynel', category: 'Xây thô', unit: 'Viên', stockQty: 6500, minThreshold: 3000, warehouseId: 'w2', unitPrice: 1350, image: 'assets/images/brick.jpg' },
      { id: 'm5', code: 'VT-CA05', name: 'Cát vàng xây tô loại 1', category: 'Vật liệu rời', unit: 'm³', stockQty: 18, minThreshold: 25, warehouseId: 'w2', unitPrice: 380000, image: 'assets/images/sand.jpg' },
      { id: 'm6', code: 'VT-DA06', name: 'Đá dăm 1x2 Đồng Nai', category: 'Vật liệu rời', unit: 'm³', stockQty: 44, minThreshold: 20, warehouseId: 'w2', unitPrice: 410000, image: 'assets/images/gravel.jpg' },
      { id: 'm7', code: 'VT-ON07', name: 'Ống nhựa Bình Minh Ø60', category: 'Điện nước', unit: 'Cây (4m)', stockQty: 12, minThreshold: 30, warehouseId: 'w1', unitPrice: 148000, image: 'assets/images/pipe.jpg' },
      { id: 'm8', code: 'VT-SO08', name: 'Sơn ngoại thất Jotun 17L', category: 'Hoàn thiện', unit: 'Thùng', stockQty: 36, minThreshold: 15, warehouseId: 'w1', unitPrice: 1650000, image: 'assets/images/paint.jpg' }
    ],
    requests: [
      {
        id: 'REQ-001',
        materialId: 'm1',
        qty: 60,
        siteId: 's1',
        requestedBy: 'u4',
        approvedBy: 'u3',
        status: 'approved_by_manager',
        usageStatus: 'Chờ xuất kho',
        usedQty: 0,
        note: 'Đổ bê tông dầm sàn tầng 3 Nhà H1',
        createdAt: new Date(now - 1 * day).toISOString()
      },
      {
        id: 'REQ-002',
        materialId: 'm3',
        qty: 30,
        siteId: 's1',
        requestedBy: 'u4',
        approvedBy: '',
        status: 'pending_manager',
        usageStatus: 'Chờ duyệt',
        usedQty: 0,
        note: 'Gia cố cột trục B2-B5',
        createdAt: new Date(now - 5 * 3600000).toISOString()
      },
      {
        id: 'REQ-003',
        materialId: 'm4',
        qty: 2000,
        siteId: 's2',
        requestedBy: 'u5',
        approvedBy: 'u3',
        status: 'fulfilled',
        usageStatus: 'Đang sử dụng (1400/2000)',
        usedQty: 1400,
        note: 'Xây tường ngăn phòng KTX tầng 2',
        createdAt: new Date(now - 3 * day).toISOString()
      }
    ],
    transactions: [
      { id: 'TX-1001', type: 'import', materialId: 'm1', qtyChange: 200, prevQty: 220, newQty: 420, warehouseId: 'w1', siteId: '', actorId: 'u2', note: 'Nhập lô xi măng đợt 2', createdAt: new Date(now - 6 * day).toISOString() },
      { id: 'TX-1002', type: 'export', materialId: 'm4', qtyChange: -2000, prevQty: 8500, newQty: 6500, warehouseId: 'w2', siteId: 's2', actorId: 'u2', note: 'Xuất cho REQ-003 KTX Khu B', createdAt: new Date(now - 4 * day).toISOString() },
      { id: 'TX-1003', type: 'import', materialId: 'm2', qtyChange: 500, prevQty: 750, newQty: 1250, warehouseId: 'w1', siteId: '', actorId: 'u2', note: 'Nhập bổ sung thép cuộn Ø8', createdAt: new Date(now - 3 * day).toISOString() },
      { id: 'TX-1004', type: 'export', materialId: 'm5', qtyChange: -12, prevQty: 30, newQty: 18, warehouseId: 'w2', siteId: 's1', actorId: 'u2', note: 'Xuất cát tô trát Nhà H1', createdAt: new Date(now - 2 * day).toISOString() },
      { id: 'TX-1005', type: 'audit', materialId: 'm7', qtyChange: -3, prevQty: 15, newQty: 12, warehouseId: 'w1', siteId: '', actorId: 'u2', note: 'Kiểm kê định kỳ: hao hụt 3 cây gãy đầu', createdAt: new Date(now - 1 * day).toISOString() }
    ]
  };
}
