import type { HistoryPoint } from '../types';

// Serverul păstrează 60 de puncte, câte unul la 5 secunde: ultimele 5 minute.
const MAX_POINTS = 60;
const WIDTH = 500;
const HEIGHT = 100;

export function HistoryChart({ history }: { history: HistoryPoint[] }) {
  const totals = history.map(point => point.N + point.S + point.E + point.W);
  // Scara ajunge cel puțin la 10, ca un trafic redus să nu pară aglomerat.
  const max = Math.max(10, ...totals);
  // În SVG, y crește în jos, de aceea valoarea se scade din 95.
  const points = totals
    .map((total, i) => `${(i * WIDTH) / (MAX_POINTS - 1)},${95 - (total / max) * 90}`)
    .join(' ');

  return (
    <svg
      className="mt-[15px] h-[100px] w-full"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="none"
      role="img"
      aria-label="Evoluția numărului total de vehicule"
    >
      <polyline points={points} fill="none" stroke="var(--color-mint)" strokeWidth="2" />
    </svg>
  );
}
