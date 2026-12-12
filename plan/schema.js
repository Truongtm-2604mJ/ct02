// Hằng số và quy tắc dữ liệu của app Quản lý (phần Kế hoạch).
/** Số phiên bản hiển thị trong Cài đặt; khớp versionName của app Android. */
export const APP_VERSION = '1.0';
/** Số bản dựng (tăng mỗi lần sửa), hiện cạnh phiên bản để biết máy đang chạy bản nào. */
export const APP_BUILD = 41;
export const WEEKS = 12;                  // 12 tuần; tổng kết ở cuối tuần 12
export const MAX_SLOTS = 10;              // số vòng tròn tối đa trên một dòng việc ngày
export const GROUPS = { company: 'Công ty', personal: 'Cá nhân' };
export const GROUP_KEYS = Object.keys(GROUPS);
export const PERCENTS = [0, 25, 50, 75, 100];
/** Mức độ ưu tiên: 1 cao, 2 vừa (mặc định), 3 thấp. Số nhỏ = quan trọng hơn. */
export const PRIORITY = { 1: 'Cao', 2: 'Vừa', 3: 'Thấp' };
export const KINDS = { habit: 'Thói quen hằng ngày', weekly: 'Theo tuần' };
export const STORES = ['cycles', 'goals', 'tasks12', 'tasksWeek', 'tasksDay', 'notes', 'reviews', 'diary', 'blocks', 'meta'];
// Khối thời gian tự đặt tên (theo từng tuần). Tên gợi ý lấy từ 12 Week Year; người dùng tự đặt tên khác tùy ý.
export const BLOCK_COLORS = { green: '#2f7d57', blue: '#2b6cb0', orange: '#c26a1b', purple: '#7b4ab5', pink: '#c0457a', teal: '#1f8a8a', gray: '#6b7280', red: '#b83a3a' };
export const BLOCK_SUGGEST = [['Strategic', 'Khối liền mạch cho việc quan trọng nhất của kế hoạch'], ['Buffer', 'Khối cho email, tin nhắn, việc vặt phát sinh'], ['Breakout', 'Thời gian cá nhân, nghỉ ngơi, nạp lại năng lượng']];
export const BLOCK_NAME_MAX = 60;
export const DIARY_MAX_TITLE = 120, DIARY_MAX_BODY = 10000;   // một bài nhật ký mỗi ngày
export const FORMAT = 'quan-ly-ke-hoach/1';

export const DEFAULT_SETTINGS = {
  id: 'settings',
  slotMinutes: 30,
  companyDays: [1, 2, 3, 4, 5],                                   // Thứ 2 đến Thứ 6
  companyHours: [['08:30', '12:00'], ['13:30', '17:30']],
  defaultFreeFrom: '21:00',
  thresholds: { company: 0.85, personal: 0.85 },
  remindersOn: false
};
export const DEFAULT_LIFE = { id: 'life', vision: '', areas: [] };

export class QuanLyError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}
export const fail = (code, message) => { throw new QuanLyError(code, message); };
