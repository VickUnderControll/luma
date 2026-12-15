// Plantillas de misiones de Órbita (escalan sin fin con el nivel de cada plantilla).
const steps = (arr, extra) => (l) => (l < arr.length ? arr[l] : arr[arr.length - 1] + extra * (l - arr.length + 1));
const reward = (l) => Math.min(200, 30 + l * 15);

export const MISSIONS = [
  { id: 'score', stat: 'score', mode: 'best', target: steps([15, 30, 50, 80, 120, 170, 230], 60), reward },
  { id: 'combo', stat: 'combo', mode: 'best', target: steps([3, 5, 7, 9, 12, 15], 3), reward },
  { id: 'gems', stat: 'gems', mode: 'sum', target: steps([25, 60, 120, 200, 300], 120), reward },
  { id: 'planets', stat: 'planets', mode: 'sum', target: steps([40, 100, 200, 350, 500], 200), reward },
  { id: 'sector', stat: 'sector', mode: 'best', target: steps([2, 3, 4, 5, 6, 7, 8], 1), reward: (l) => reward(l) + 20 },
  { id: 'near', stat: 'near', mode: 'sum', target: steps([3, 8, 15, 25], 10), reward },
  { id: 'runs', stat: 'runs', mode: 'sum', target: steps([3, 6, 10, 15], 5), reward: (l) => Math.min(120, 25 + l * 10) },
  { id: 'double', stat: 'double', mode: 'sum', target: steps([2, 4, 6, 10], 5), reward },
  { id: 'gold', stat: 'gold', mode: 'sum', target: steps([2, 3, 5, 8], 4), reward },
];

export const DAILY_REWARDS = [20, 30, 40, 60, 80, 100, 200];
