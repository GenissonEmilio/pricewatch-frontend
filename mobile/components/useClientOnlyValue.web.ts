import { useSyncExternalStore } from 'react';

// Não existe uma fonte externa que precise notificar alterações.
const subscribe = () => () => {};

// Durante SSR e hidratação, retorna server.
// Depois da hidratação, retorna client.
export function useClientOnlyValue<S, C>(server: S, client: C): S | C {
  return useSyncExternalStore<S | C>(
    subscribe,
    () => client,
    () => server
  );
}
