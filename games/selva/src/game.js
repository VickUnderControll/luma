// LUMA · Selva — carrera infinita por pasarelas entre árboles gigantes (motor @luma/run + tema propio).
import { RunnerGame } from '@luma/run';
import { THEME } from './theme.js';

export class Game extends RunnerGame {
  constructor(canvas, opts) { super(canvas, { ...opts, theme: THEME }); }
}
