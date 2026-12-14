import type { ApiOperations } from './contract.generated';
import { operations } from './operations.generated.ts';
import { parseSessionTokens, type createSessionClient } from './session-client.ts';

type SessionClient = ReturnType<typeof createSessionClient>;
type OperationName = keyof ApiOperations;
type Input<K extends OperationName> = ApiOperations[K]['input'];
type Args<K extends OperationName> = {} extends Input<K> ? [input?: Input<K>] : [input: Input<K>];

type WireInput = {
  path?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  headers?: Record<string, string>;
  body?: unknown;
  signal?: AbortSignal;
};

/** Mesmo adapter e serialização para transporte real e simulado. */
export function createApiAdapter(client: SessionClient) {
  async function call<K extends OperationName>(
    operationId: K,
    ...args: Args<K>
  ): Promise<ApiOperations[K]['output']> {
    const operation = operations[operationId];
    const input = (args[0] ?? {}) as WireInput;
    const path = operation.path.replace(/\{(\w+)\}/g, (_, name: string) => {
      const value = input.path?.[name];
      if (!value) throw new Error(`Parâmetro de rota obrigatório: ${name}.`);
      return encodeURIComponent(value);
    }) as `/${string}`;

    const payload = await client.request(path, {
      method: operation.method,
      query: input.query,
      headers: input.headers,
      body: input.body,
      expectedStatus: operation.success,
      authenticated: operation.authenticated,
      signal: input.signal,
    });

    // Os tipos descrevem o JSON do contrato; os testes validam sua forma real.
    return payload as ApiOperations[K]['output'];
  }

  return {
    call,
    async login(input: Input<'login'>['body'], signal?: AbortSignal) {
      const response = await call('login', { body: input, signal });
      const tokens = parseSessionTokens(response.data);
      if (!tokens) throw new Error('Resposta de login incompatível com o contrato.');
      await client.setSession(tokens);
      return response;
    },
    logout: client.logout,
  };
}