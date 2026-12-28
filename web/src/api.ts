import type { Command, TrafficState } from './types';

const TIMEOUT_MS = 3000;

/** Citește starea. `signal` permite apelantului să renunțe la cerere. */
export async function fetchState(signal: AbortSignal): Promise<TrafficState> {
  const response = await fetch('/api/state', {
    // Cererea se oprește la primul dintre cele două semnale: renunțare sau timeout.
    signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]),
  });
  return readState(response);
}

/** Trimite o comandă. Eroarea aruncată are un mesaj care poate fi afișat direct. */
export async function sendCommand(command: Command): Promise<TrafficState> {
  try {
    const response = await fetch('/api/control', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(command),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return await readState(response);
  } catch (error) {
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      throw new Error('Serverul nu a răspuns la timp. Comanda poate să fi fost aplicată.');
    }
    throw error;
  }
}

async function readState(response: Response): Promise<TrafficState> {
  // fetch nu consideră 400 sau 500 o eroare, deci verificăm noi.
  if (!response.ok) throw new Error(await errorMessage(response));
  return response.json();
}

async function errorMessage(response: Response): Promise<string> {
  const fallback = `HTTP ${response.status}`;
  try {
    const body: { error?: string } = await response.json();
    return body.error ?? fallback;
  } catch {
    return fallback; // răspunsul nu este JSON
  }
}
