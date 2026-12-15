// Plantillas de misiones (escalan sin fin). Cada 3 misiones reclamadas sube el multiplicador de puntos.
const steps = (arr, extra) => (l) => (l < arr.length ? arr[l] : arr[arr.length - 1] + extra * (l - arr.length + 1));
const reward = (l) => Math.min(220, 35 + l * 15);

export const MISSIONS = [
  { id: 'score', stat: 'score', mode: 'best', target: steps([400, 900, 1800, 3000, 4500, 6500, 9000], 3000), reward },
  { id: 'meters', stat: 'meters', mode: 'sum', target: steps([500, 1500, 3000, 5000, 8000], 3000), reward },
  { id: 'gems', stat: 'gems', mode: 'sum', target: steps([50, 120, 250, 450, 700], 300), reward },
  { id: 'combo', stat: 'combo', mode: 'best', target: steps([10, 20, 30, 45, 60, 80], 20), reward },
  { id: 'sector', stat: 'sector', mode: 'best', target: steps([2, 3, 4, 5, 6, 7, 8], 1), reward: (l) => reward(l) + 20 },
  { id: 'near', stat: 'near', mode: 'sum', target: steps([3, 8, 15, 25], 10), reward },
  { id: 'runs', stat: 'runs', mode: 'sum', target: steps([3, 6, 10, 15], 5), reward: (l) => Math.min(120, 25 + l * 10) },
  { id: 'jumpover', stat: 'jumpover', mode: 'sum', target: steps([10, 25, 50, 90], 40), reward },
  { id: 'slideunder', stat: 'slideunder', mode: 'sum', target: steps([10, 25, 50, 90], 40), reward },
  { id: 'turns', stat: 'turns', mode: 'sum', target: steps([10, 30, 60, 100], 50), reward },
  { id: 'ramps', stat: 'ramps', mode: 'sum', target: steps([3, 8, 15, 25], 10), reward },
  { id: 'powers', stat: 'powers', mode: 'sum', target: steps([3, 8, 15, 25], 10), reward },
];

export const DAILY_REWARDS = [20, 30, 40, 60, 80, 100, 200];
// Mejoras de potenciadores (duración +). Coste por nivel 1..5
export const UPGRADE_COST = [150, 350, 700, 1200, 2000];
export const UPGRADE_MAX = 5;
