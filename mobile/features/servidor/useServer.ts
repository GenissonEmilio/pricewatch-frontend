import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { waitForServer, type ServerCheck, type ServerStatus } from './waitForServer';

/**
 * Consulta a API ao abrir o app e sempre que ele volta do segundo plano.
 * Sem `check` (modo simulado ou API não configurada) não há o que esperar.
 */
export function useServer(check?: ServerCheck) {
  const [status, setStatus] = useState<ServerStatus>(check ? 'checking' : 'ready');
  const waiting = useRef<AbortController | undefined>(undefined);

  const start = useCallback(() => {
    if (!check) return;
    // Recomeça a contagem: em segundo plano o tempo passa sem que as tentativas aconteçam.
    waiting.current?.abort();
    waiting.current = new AbortController();
    void waitForServer(check, setStatus, waiting.current.signal);
  }, [check]);

  useEffect(() => {
    start();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') start();
    });
    return () => {
      subscription.remove();
      waiting.current?.abort();
    };
  }, [start]);

  function retry() {
    setStatus('starting');
    start();
  }

  return { status, retry };
}
