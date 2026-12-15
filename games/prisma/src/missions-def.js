// Plantillas de misiones de Prisma (escalan sin fin con el nivel de cada plantilla).
const steps = (arr, extra) => (l) => (l < arr.length ? arr[l] : arr[arr.length - 1] + extra * (l - arr.length + 1));
const reward = (l) => Math.min(200, 30 + l * 15);

export const MISSIONS = [
  { id: 'score', stat: 'score', mode: 'best', target: steps([20, 40, 70, 110, 160, 220, 300], 80), reward },
  { id: 'combo', stat: 'combo', mode: 'best', target: steps([10, 20, 30, 45, 60, 80], 20), reward },
  { id: 'gems', stat: 'gems', mode: 'sum', target: steps([10, 25, 50, 90, 140], 60), reward },
  { id: 'shards', stat: 'shards', mode: 'sum', target: steps([40, 100, 200, 350, 500], 200), reward },
  { id: 'sector', stat: 'sector', mode: 'best', target: steps([2, 3, 4, 5, 6, 7, 8], 1), reward: (l) => reward(l) + 20 },
  { id: 'just', stat: 'just', mode: 'sum', target: steps([3, 8, 15, 25], 10), reward },
  { id: 'runs', stat: 'runs', mode: 'sum', target: steps([3, 6, 10, 15], 5), reward: (l) => Math.min(120, 25 + l * 10) },
  { id: 'turns', stat: 'turns', mode: 'sum', target: steps([50, 120, 250, 400], 200), reward },
  { id: 'gold', stat: 'gold', mode: 'sum', target: steps([2, 3, 5, 8], 4), reward },
];

export const DAILY_REWARDS = [20, 30, 40, 60, 80, 100, 200];
