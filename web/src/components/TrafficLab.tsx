import { useState } from 'react';
import type { Command, Queues } from '../types';

const scenarios: { label: string; queues: Queues }[] = [
  { label: 'Aglomerat N–S', queues: { N: 20, S: 16, E: 3, W: 2 } },
  { label: 'Aglomerat E–V', queues: { N: 3, S: 2, E: 20, W: 16 } },
  { label: 'Echilibrat', queues: { N: 8, S: 8, E: 8, W: 8 } },
];

interface TrafficLabProps {
  message: string;
  onCommand: (command: Command) => void;
}

export function TrafficLab({ message, onCommand }: TrafficLabProps) {
  // Câmpuri controlate: textul stă în starea React, iar câmpul doar îl afișează.
  // Îl păstrăm ca text, altfel un câmp golit ar deveni imediat 0.
  const [minGreen, setMinGreen] = useState('8');
  const [maxGreen, setMaxGreen] = useState('30');

  function applyConfig() {
    // Limitele le verifică serverul, același pentru toate aplicațiile.
    onCommand({ action: 'config', config: { minGreen: Number(minGreen), maxGreen: Number(maxGreen) } });
  }

  return (
    <>
      <p className="my-4 text-muted">Schimbă aglomerația și observă durata următoarei faze verzi.</p>
      <div className="flex flex-wrap gap-2">
        {scenarios.map(({ label, queues }) => (
          <button key={label} type="button" onClick={() => onCommand({ action: 'queues', queues })}>
            {label}
          </button>
        ))}
      </div>
      <details className="mt-5">
        <summary className="cursor-pointer">Configurare și hardware</summary>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => onCommand({ action: 'mode', mode: 'simulation' })}>Simulare</button>
          <button type="button" onClick={() => onCommand({ action: 'mode', mode: 'hardware' })}>Senzori Arduino</button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <NumberField label="Verde minim (s)" min={5} max={60} value={minGreen} onChange={setMinGreen} />
          <NumberField label="Verde maxim (s)" min={5} max={90} value={maxGreen} onChange={setMaxGreen} />
        </div>
        <button type="button" className="bg-go" onClick={applyConfig}>Aplică parametrii</button>
      </details>
      <p role="status" className="my-4 min-h-5 text-[13px] text-warn">{message}</p>
    </>
  );
}

interface NumberFieldProps {
  label: string;
  min: number;
  max: number;
  value: string;
  onChange: (value: string) => void;
}

function NumberField({ label, min, max, value, onChange }: NumberFieldProps) {
  return (
    <label className="my-3 block text-[13px] text-[#a8bfd4]">
      {label}
      <input
        type="number"
        className="mt-[5px] w-full"
        min={min}
        max={max}
        value={value}
        onChange={event => onChange(event.target.value)}
      />
    </label>
  );
}
