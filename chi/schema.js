// Chi tiêu (bản lưu trong máy): hằng số dùng chung. Đơn vị tiền: nghìn đồng. Chi là số âm, thu là số dương.
export const CATS = ['Ăn sáng', 'Ăn trưa', 'Ăn tối', 'Nước', 'Cầu lông', 'Nhà', 'TD', 'GD', 'Linh tinh'];
export const INCOME = 'Lương';
export const TRANSFER = 'Chuyển khoản';
export const ALL_CATS = CATS.concat([INCOME, TRANSFER]);
export const ACCOUNTS = ['VTM', 'VCB'];
/** Tài khoản mặc định theo mục (giống sheet cũ: TD, GD ở VCB; còn lại và lương ở VTM). */
export const defAcct = (cat) => (cat === 'TD' || cat === 'GD' ? 'VCB' : 'VTM');
/** 5 lọ. Lọ 4 (DH) không có mục chi nào: là phần để dành. */
export const JARS = [{ k: 1, name: 'Cần thiết' }, { k: 2, name: 'Tự do' }, { k: 3, name: 'Giáo dục' }, { k: 4, name: 'DH' }, { k: 5, name: 'GT' }];
export const JARMAP = { 'Ăn sáng': 1, 'Ăn trưa': 1, 'Ăn tối': 1, 'Nhà': 1, 'TD': 2, 'GD': 3, 'Nước': 5, 'Cầu lông': 5, 'Linh tinh': 5 };
export const STORES = ['entries', 'periods', 'accounts', 'funds', 'fundRows', 'meta'];
export const FORMAT = 'quanly-chitieu-1';
export const NOTE_MAX = 200;
export function fail(code, msg) { const e = new Error(msg); e.code = code; throw e; }
