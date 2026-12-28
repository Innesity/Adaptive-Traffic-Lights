import { directionNames, directions } from '../labels';
import type { TrafficState } from '../types';

const FULL_BAR = 30; // vehicule la care bara este plină

export function Queues({ state }: { state: TrafficState | null }) {
  return directions.map(direction => {
    // Calculat la fiecare desenare din stare; nu are nevoie de un useState propriu.
    const percent = state ? Math.min(100, (state.queues[direction] / FULL_BAR) * 100) : 0;
    return (
      <div key={direction} className="my-[19px] grid grid-cols-[60px_1fr_auto] items-center gap-3">
        <span>{directionNames[direction]}</span>
        <div className="h-[7px] overflow-hidden rounded-[5px] bg-track">
          <i className="block h-full bg-mint transition-[width] duration-500" style={{ width: `${percent}%` }} />
        </div>
        <span className="whitespace-nowrap text-right text-[13px]">
          {state ? `${state.queues[direction]} auto / ${state.lengths[direction]} m` : '—'}
        </span>
      </div>
    );
  });
}
