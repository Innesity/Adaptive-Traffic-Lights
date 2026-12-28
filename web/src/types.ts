// Forma datelor schimbate cu serverul. Sursa: Controller.snapshot() și command() din controller.js.
// Nu există un test care să le compare: dacă se schimbă acolo, trebuie schimbate și aici.

export type Direction = 'N' | 'S' | 'E' | 'W';
export type Phase =
  | 'NS_GREEN' | 'NS_YELLOW' | 'ALL_RED_EW'
  | 'EW_GREEN' | 'EW_YELLOW' | 'ALL_RED_NS'
  | 'FLASH';
export type CarLight = 'red' | 'yellow' | 'green' | 'off';
export type PedestrianLight = 'red' | 'green' | 'off';
export type Mode = 'simulation' | 'hardware';
export type ManualTarget = 'auto' | 'allRed' | 'flash' | 'NS' | 'EW';
export type Queues = Record<Direction, number>;

export interface HistoryPoint extends Queues {
  t: number;
}

export interface Config {
  minGreen: number;
  maxGreen: number;
  yellow: number;
  allRed: number;
  secondsPerCar: number;
  sensorTimeout: number;
}

export interface TrafficState {
  time: string;
  mode: Mode;
  manual: ManualTarget;
  held: boolean; // starea manuală cerută a fost atinsă și este menținută
  phase: Phase;
  remaining: number;
  queues: Queues;
  lengths: Queues; // metri
  lights: Record<Direction, CarLight>;
  pedestrians: Record<Direction, PedestrianLight>;
  pedestriansBlink: boolean; // verdele pietonilor clipește (cât mașinile au galben)
  config: Config;
  greenNS: number;
  greenEW: number;
  cycle: number;
  passed: number;
  fault: string | null;
  history: HistoryPoint[];
}

// Uniune discriminată: valoarea lui `action` hotărăște ce alte câmpuri sunt permise.
export type Command =
  | { action: 'queues'; queues: Queues }
  | { action: 'mode'; mode: Mode }
  | { action: 'manual'; target: ManualTarget }
  | { action: 'config'; config: Partial<Config> };
