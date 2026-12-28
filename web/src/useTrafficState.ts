import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchState } from './api';
import type { TrafficState } from './types';

const POLL_MS = 1000;

export type Connection = 'connecting' | 'online' | 'offline';

/** Citește starea intersecției în continuu, cât timp componenta este pe ecran. */
export function useTrafficState() {
  // useState: valori care se văd pe ecran. Când se schimbă, React redesenează componenta.
  const [state, setState] = useState<TrafficState | null>(null);
  const [connection, setConnection] = useState<Connection>('connecting');

  // useRef: valori de lucru. Se păstrează între desenări, dar schimbarea lor nu redesenează nimic.
  const mounted = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const request = useRef<AbortController | null>(null);

  // Citește acum și programează citirea următoare. Orice apel îl înlocuiește pe cel dinainte,
  // deci există mereu o singură cerere și un singur temporizator.
  const refresh = useCallback(async () => {
    if (!mounted.current) return;
    window.clearTimeout(timer.current);
    request.current?.abort();
    const own = new AbortController();
    request.current = own;

    try {
      const next = await fetchState(own.signal);
      if (own.signal.aborted) return; // între timp a pornit altă citire
      setState(next);
      setConnection('online');
    } catch {
      if (own.signal.aborted) return; // am renunțat noi la cerere: nu este o deconectare
      setConnection('offline'); // ultima stare rămâne pe ecran
    }
    timer.current = window.setTimeout(refresh, POLL_MS);
  }, []);

  // useEffect: pornește citirea când componenta apare. Funcția returnată o oprește când dispare.
  useEffect(() => {
    mounted.current = true;
    refresh();
    return () => {
      mounted.current = false;
      window.clearTimeout(timer.current);
      request.current?.abort();
    };
  }, [refresh]);

  return { state, connection, refresh };
}
