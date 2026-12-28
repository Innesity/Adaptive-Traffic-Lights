import { useState } from 'react';
import { sendCommand } from './api';
import { Card } from './components/Card';
import { HistoryChart } from './components/HistoryChart';
import { Intersection } from './components/Intersection';
import { ManualControl } from './components/ManualControl';
import { Metric } from './components/Metric';
import { Queues } from './components/Queues';
import { StatusBadge } from './components/StatusBadge';
import { TrafficLab } from './components/TrafficLab';
import type { Command, TrafficState } from './types';
import { useTrafficState, type Connection } from './useTrafficState';

export function App() {
  const { state, connection, refresh } = useTrafficState();
  const [manualMessage, setManualMessage] = useState('');
  const [labMessage, setLabMessage] = useState('');

  // Trimite comanda și arată rezultatul. Nu schimbăm noi starea: o citim din nou de la server.
  async function run(command: Command, success: string, showMessage: (message: string) => void) {
    try {
      await sendCommand(command);
      showMessage(success);
    } catch (error) {
      showMessage(error instanceof Error ? error.message : String(error));
    }
    // Și după o eroare: la timeout, comanda poate să fi fost totuși aplicată.
    refresh();
  }

  return (
    <main className="mx-auto max-w-[1200px] p-4 md:p-[30px]">
      <header className="mb-7 flex items-start justify-between md:items-center">
        <div>
          <div className="text-[11px] tracking-[2px] text-mint">SMIOTI / PROIECT 04</div>
          <h1 className="my-2 text-[23px] font-bold md:text-[30px]">Intersecție adaptivă</h1>
          <small>Control de trafic · Node-RED · OPC UA</small>
        </div>
        <StatusBadge state={state} connection={connection} />
      </header>
      <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-[1.4fr_1fr]">
        <Card title="Intersecție în timp real">
          <Intersection state={state} offline={connection === 'offline'} />
          <div className="mt-[18px] grid grid-cols-3 gap-2.5">
            <Metric label="Verde N–S estimat" value={state ? `${state.greenNS} s` : '—'} />
            <Metric label="Verde E–V estimat" value={state ? `${state.greenEW} s` : '—'} />
            <Metric label="Cicluri începute" value={state ? state.cycle : '—'} />
          </div>
        </Card>
        <div>
          <Card title="Lungimea coloanelor">
            <Queues state={state} />
            <small>Estimare: 6 m / vehicul, inclusiv distanța dintre mașini.</small>
            <HistoryChart history={state?.history ?? []} />
            <small>Evoluție cozi · ultimele 5 minute</small>
          </Card>
          <Card title="Control manual semafoare">
            <ManualControl
              active={state?.manual}
              message={manualMessage}
              onSelect={target => run(
                { action: 'manual', target },
                'Comandă trimisă. Tranziția se face prin galben și roșu total.',
                setManualMessage,
              )}
            />
          </Card>
          <Card title="Laborator de trafic">
            <TrafficLab
              message={labMessage}
              onCommand={command => run(
                command,
                'Actualizat. Parametrii se aplică fazelor următoare.',
                setLabMessage,
              )}
            />
          </Card>
        </div>
      </div>
      <footer className="mt-5 text-xs text-muted">
        Model didactic cu două faze • cu semafoare de pietoni • fără viraje conflictuale •{' '}
        <a href="/red/" className="text-mint underline">Deschide editorul Node-RED pe PC</a>
        <p className="my-3">{updatedText(state, connection)}</p>
      </footer>
    </main>
  );
}

function updatedText(state: TrafficState | null, connection: Connection) {
  if (connection === 'offline') return 'Datele afișate sunt vechi. Verifică serverul.';
  if (!state) return '';
  const time = new Date(state.time).toLocaleTimeString('ro-RO');
  return `${state.fault ? `${state.fault} · ` : ''}Actualizat: ${time}`;
}
