/** checking: ainda sem aviso na tela. starting: o servidor está subindo. offline: a conexão falhou. */
export type ServerStatus = 'checking' | 'starting' | 'offline' | 'ready' | 'failed';
export type ServerCheck = (signal: AbortSignal) => Promise<unknown>;

// Com a API ativa a resposta chega antes deste prazo e a tela de espera nem aparece.
export const SHOW_AFTER_MS = 2_000;
const RETRY_EVERY_MS = 2_000;
// No plano gratuito do Render a API levou de 1 a 2 minutos para subir; o limite dá folga.
const GIVE_UP_AFTER_MS = 4 * 60_000;

function pause(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => {
      clearTimeout(timer);
      resolve();
    }, { once: true });
  });
}

/** Repete a consulta de saúde até a API responder, o prazo acabar ou a espera ser cancelada. */
export async function waitForServer(
  check: ServerCheck,
  onStatus: (status: ServerStatus) => void,
  signal: AbortSignal,
) {
  const startedAt = Date.now();
  let status: ServerStatus = 'starting';
  let visible = false;
  const showTimer = setTimeout(() => {
    visible = true;
    if (!signal.aborted) onStatus(status);
  }, SHOW_AFTER_MS);

  try {
    while (!signal.aborted) {
      try {
        await check(signal);
        if (!signal.aborted) onStatus('ready');
        return;
      } catch (error) {
        if (signal.aborted) return;
        if (Date.now() - startedAt >= GIVE_UP_AFTER_MS) {
          onStatus('failed');
          return;
        }
        // O fetch lança TypeError quando não consegue conectar, como no celular sem internet.
        status = error instanceof TypeError ? 'offline' : 'starting';
        if (visible) onStatus(status);
      }
      await pause(RETRY_EVERY_MS, signal);
    }
  } finally {
    clearTimeout(showTimer);
  }
}
