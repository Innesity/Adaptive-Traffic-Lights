import type { ManualTarget } from '../types';

const targets: { target: ManualTarget; label: string }[] = [
  { target: 'auto', label: 'Automat' },
  { target: 'allRed', label: 'Roșu total' },
  { target: 'flash', label: 'Avarie' },
  { target: 'NS', label: 'Verde N–S' },
  { target: 'EW', label: 'Verde E–V' },
];

interface ManualControlProps {
  active: ManualTarget | undefined; // ce spune serverul, nu ultimul buton apăsat
  message: string;
  onSelect: (target: ManualTarget) => void;
}

export function ManualControl({ active, message, onSelect }: ManualControlProps) {
  return (
    <>
      <p className="my-4 text-muted">
        Forțează starea semafoarelor. Schimbările trec mereu prin galben și roșu total; un defect de senzori are
        prioritate și impune roșu total.
      </p>
      <div className="flex flex-wrap gap-2">
        {targets.map(({ target, label }) => (
          <button
            key={target}
            type="button"
            aria-pressed={target === active}
            className={target === active ? 'border-mint bg-go' : ''}
            onClick={() => onSelect(target)}
          >
            {label}
          </button>
        ))}
      </div>
      <p role="status" className="my-4 min-h-5 text-[13px] text-warn">{message}</p>
    </>
  );
}
