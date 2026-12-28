import type { TrafficState } from '../types';
import type { Connection } from '../useTrafficState';

const colors = {
  ok: 'bg-[#16382f] text-[#80edcc]',
  manual: 'bg-[#3d3214] text-warn',
  error: 'bg-[#3a1d25] text-err',
};

interface StatusBadgeProps {
  state: TrafficState | null;
  connection: Connection;
}

export function StatusBadge({ state, connection }: StatusBadgeProps) {
  const { text, color } = status(state, connection);
  return (
    <span className={`rounded-full px-3.5 py-[9px] text-[11px] md:text-[13px] ${colors[color]}`}>
      {text}
    </span>
  );
}

// Ordinea contează: prima situație care se potrivește este cea afișată.
function status(state: TrafficState | null, connection: Connection): { text: string; color: keyof typeof colors } {
  if (connection === 'offline') return { text: 'DECONECTAT', color: 'error' };
  if (!state) return { text: 'Se conectează…', color: 'ok' };
  if (state.fault) return { text: 'PROTECȚIE · ROȘU TOTAL', color: 'error' };
  if (state.manual !== 'auto') return { text: '● CONTROL MANUAL', color: 'manual' };
  if (state.mode === 'simulation') return { text: '● SIMULARE LIVE', color: 'ok' };
  return { text: '● SENZORI LIVE', color: 'ok' };
}
