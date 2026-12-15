// LUMA · Cumbre — carrera infinita por crestas nevadas (motor @luma/run + tema propio).
import { RunnerGame } from '@luma/run';
import { THEME } from './theme.js';

export class Game extends RunnerGame {
  constructor(canvas, opts) { super(canvas, { ...opts, theme: THEME }); }
}
