// Hằng số và quy tắc dữ liệu của app Quản lý (phần Kế hoạch).
export const WEEKS = 12;                  // 12 tuần; tổng kết ở cuối tuần 12
export const MAX_SLOTS = 10;              // số vòng tròn tối đa trên một dòng việc ngày
export const GROUPS = { company: 'Công ty', personal: 'Cá nhân' };
export const GROUP_KEYS = Object.keys(GROUPS);
export const PERCENTS = [0, 25, 50, 75, 100];
export const KINDS = { habit: 'Thói quen hằng ngày', weekly: 'Theo tuần' };
export const STORES = ['cycles', 'goals', 'tasks12', 'tasksWeek', 'tasksDay', 'notes', 'reviews', 'diary', 'meta'];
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
