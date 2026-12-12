import { createStore as createPlanStore } from '../../plan/store.js';
import { memoryAdapter as planMemory } from '../../plan/db.js';
import { createStore as createChiStore } from '../../finance/store.js';
import { memoryAdapter as chiMemory } from '../../finance/db.js';
import * as af from '../../plan/autofill.js';

export const T = '2026-12-09';

export async function mkPlanStore() { const s = createPlanStore(planMemory()); await s.load(); return s; }
export async function mkChiStore() { const s = createChiStore(chiMemory()); await s.load(); return s; }

export function seedPlan(s, today = T) {
  s.saveLife({ vision: 'Sống khỏe', areas: [{ name: 'Sức khỏe' }] });
  const cy = s.createCycle({ name: 'Chu kỳ 1', start: '2026-12-07' });
  const g1 = s.saveGoal({ cycleId: cy.id, group: 'company', name: 'Dự án A' }), g2 = s.saveGoal({ cycleId: cy.id, group: 'personal', name: 'Khỏe', areaId: s.life().areas[0].id });
  s.saveTask12({ goalId: g1.id, kind: 'weekly', name: 'Viết đặc tả', days: [1, 2, 3, 4, 5], sessions: 3, start: '08:30', end: '10:30', fromWeek: 1, toWeek: 2 });
  s.saveTask12({ goalId: g2.id, kind: 'habit', name: 'Ngồi thiền', days: [1, 2, 3, 4, 5, 6, 7], start: '21:00', end: '21:30' });
  af.fillToday(s, today); return { cy, g1, g2 };
}
