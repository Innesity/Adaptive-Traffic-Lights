import type { Direction, Phase } from './types';

export const directions: Direction[] = ['N', 'S', 'E', 'W'];

export const directionNames: Record<Direction, string> = {
  N: 'Nord', S: 'Sud', E: 'Est', W: 'Vest',
};

export const phaseNames: Record<Phase, string> = {
  NS_GREEN: 'VERDE N–S',
  NS_YELLOW: 'GALBEN N–S',
  EW_GREEN: 'VERDE E–V',
  EW_YELLOW: 'GALBEN E–V',
  ALL_RED_NS: 'ROȘU TOTAL',
  ALL_RED_EW: 'ROȘU TOTAL',
  FLASH: 'AVARIE · GALBEN INTERMITENT',
};
