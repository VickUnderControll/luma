import { makeSectors } from '@luma/run';
import { THEME } from './theme.js';

export const SECTOR_LEN = THEME.sectorLen;
export const { sectorInfo, difficulty, params } = makeSectors(THEME);
