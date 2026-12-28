import { directionNames, directions, phaseNames } from '../labels';
import type { CarLight, Direction, PedestrianLight, TrafficState } from '../types';
import { Lamp } from './Lamp';

const signalPosition: Record<Direction, string> = {
  N: 'top-3 left-[38%]',
  S: 'bottom-3 left-[38%]',
  E: 'right-2 top-[44%] flex-col',
  W: 'left-2 top-[44%] flex-col',
};

const pedestrianSignals: { direction: Direction; letter: string; position: string }[] = [
  { direction: 'W', letter: 'V', position: 'left-2 bottom-[52px]' },
  { direction: 'E', letter: 'E', position: 'right-2 bottom-[52px]' },
  { direction: 'N', letter: 'N', position: 'left-2 top-3' },
  { direction: 'S', letter: 'S', position: 'left-2 bottom-3' },
];

const lightNames: Record<CarLight, string> = { red: 'roșu', yellow: 'galben', green: 'verde', off: 'stins' };

interface IntersectionProps {
  state: TrafficState | null; // null = încă nu am primit nimic de la server
  offline: boolean;
}

export function Intersection({ state, offline }: IntersectionProps) {
  const flashing = state?.phase === 'FLASH' && !state.fault;
  const held = state !== null && state.held && !state.fault;

  return (
    <div className="road-cross relative h-[320px] overflow-hidden rounded-xl md:h-[380px]">
      <div className="absolute inset-[37%] grid place-content-center text-center">
        <small>{phaseLabel(state)}</small>
        <div className="text-[43px] font-bold">{offline ? '—' : counter(state)}</div>
        <small>{held ? 'menținut manual' : 'secunde rămase'}</small>
      </div>
      {directions.map(direction => (
        <CarSignal
          key={direction}
          direction={direction}
          // La avarie serverul alternează galben și stins; aici rămâne galben, iar clipirea o face CSS-ul.
          light={flashing ? 'yellow' : state?.lights[direction] ?? 'off'}
          blink={flashing}
        />
      ))}
      {pedestrianSignals.map(({ direction, letter, position }) => (
        <PedestrianSignal
          key={direction}
          direction={direction}
          letter={letter}
          position={position}
          light={state?.pedestrians[direction] ?? 'off'}
          blink={state?.pedestriansBlink ?? false}
        />
      ))}
    </div>
  );
}

function phaseLabel(state: TrafficState | null) {
  if (!state || state.fault) return 'ROȘU TOTAL';
  return phaseNames[state.phase];
}

function counter(state: TrafficState | null) {
  if (!state) return '—';
  if (state.fault) return '!';
  if (state.held) return 'M';
  return state.remaining;
}

interface CarSignalProps {
  direction: Direction;
  light: CarLight;
  blink: boolean;
}

function CarSignal({ direction, light, blink }: CarSignalProps) {
  const name = directionNames[direction];
  return (
    <div
      role="img"
      aria-label={`Semafor ${name}: ${blink ? 'galben intermitent' : lightNames[light]}`}
      className={`absolute flex items-center gap-2 rounded-[10px] bg-ink px-3 py-2 text-xs ${signalPosition[direction]}`}
    >
      <b>{name}</b>
      <Lamp color="red" on={light === 'red'} />
      <Lamp color="yellow" on={light === 'yellow'} blink={blink} />
      <Lamp color="green" on={light === 'green'} />
    </div>
  );
}

interface PedestrianSignalProps {
  direction: Direction;
  letter: string;
  position: string;
  light: PedestrianLight;
  blink: boolean;
}

function PedestrianSignal({ direction, letter, position, light, blink }: PedestrianSignalProps) {
  // Clipește doar perechea care are verde; cealaltă rămâne pe roșu.
  const greenBlinks = blink && light === 'green';
  const title = `Semafor pietoni ${directionNames[direction]}`;
  return (
    <div
      role="img"
      title={title}
      aria-label={`${title}: ${greenBlinks ? 'verde intermitent' : lightNames[light]}`}
      className={`absolute flex items-center gap-1.5 rounded-[10px] bg-ink px-[9px] py-1.5 text-xs ${position}`}
    >
      <small>Pietoni {letter}</small>
      <Lamp color="red" on={light === 'red'} />
      <Lamp color="green" on={light === 'green'} blink={greenBlinks} />
    </div>
  );
}
