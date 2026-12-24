import type { ApiOperations, ErrorEnvelope, Pagination, Session, User } from '../api/contract.generated';
import type { HttpTransport } from '../api/client';
import { operations } from '../api/operations.generated.ts';
import { createFixtures, MOCK_NOW, mockCredentials, mockId } from './fixtures.ts';
import type { MockScenario } from './fixtures';
import { coerceQuery, validate } from './validation.ts';

type Failure = { kind: 'network' } | { kind: 'http'; status: number };
type Operation = {
  path: string; method: string; authenticated: boolean;
  parameters: readonly { in: string; name: string; required?: boolean; schema: object }[];
  body: object | null;
  errors: Record<string, ErrorEnvelope>;
};
type Family = { current: Session; revoked: boolean };

function json(status: number, body?: unknown, headers?: Record<string, string>) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status, headers: { 'Content-Type': 'application/json', 'X-PriceWatch-Simulation': 'true', ...headers },
  });
}
function error(status: number, code: string, message: string, fields?: ErrorEnvelope['error']['fields']) {
  return json(status, { error: { code, message, ...(fields?.length ? { fields } : {}) } });
}
const notFound = () => error(404, 'NOT_FOUND', 'Recurso não encontrado.');
const invalid = (field: string, message: string) => error(400, 'VALIDATION_ERROR', 'Revise os dados enviados.', [{ field, message }]);
const normalize = (value: string) => value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Simulação em memória, sem rede, banco, coletor ou aprovação de integração real. */
export function createMockApi({ scenario = 'default', latencyMs = 0 }: { scenario?: MockScenario; latencyMs?: number } = {}) {
  if (
    process.env.NODE_ENV !== 'test' &&
    !(typeof __DEV__ !== 'undefined' && __DEV__) &&
    process.env.EXPO_PUBLIC_API_TRANSPORT !== 'internal-mock'
  ) {
    throw new Error('Mocks permitidos somente em desenvolvimento ou testes explícitos.');
  }

  let state = createFixtures(scenario);
  let sequence = 10;
  let clock = Date.parse(MOCK_NOW);
  let failure: Failure | undefined;
  let users = [{ user: state.user, password: mockCredentials.password }];
  const access = new Map<string, { user: User; expiresAt: number; family: Family }>();
  const refresh = new Map<string, Family>();
  const devices = new Map<string, { id: string; family: Family }>();
  let alerts = state.alerts.map((value) => ({ owner: state.user.id, value }));
  let notifications = state.notifications.map((value) => ({ owner: state.user.id, value }));
  const timestamp = () => new Date(clock).toISOString();
  const available = (family: Family) => !family.revoked
    && Date.parse(family.current.refreshExpiresAt) > clock;

  function issueSession(user: User, family?: Family): Session {
    sequence += 1;
    const session: Session = {
      user, accessToken: `access_ficticio_${sequence}`, refreshToken: `refresh_ficticio_desenvolvimento_${sequence}`,
      tokenType: 'Bearer', expiresIn: 900,
      refreshExpiresAt: family?.current.refreshExpiresAt ?? new Date(clock + 30 * 86400000).toISOString(),
    };
    const active = family ?? { current: session, revoked: false };
    access.set(session.accessToken, { user, expiresAt: clock + 900000, family: active });
    active.current = session;
    refresh.set(session.refreshToken, active);
    return session;
  }

  function paginate<T>(items: T[], query: Record<string, unknown>): { data: T[]; meta: Pagination } {
    const page = (query.page as number | undefined) ?? 1;
    const pageSize = (query.pageSize as number | undefined) ?? 20;
    return { data: items.slice((page - 1) * pageSize, page * pageSize), meta: { page, pageSize, total: items.length } };
  }

  function updatePrices() {
    for (const offer of state.offers) {
      offer.freshness = clock < Date.parse(offer.validUntil) ? 'fresh' : 'expired';
      offer.eligible = offer.freshness === 'fresh' && offer.latest.availability === 'in_stock'
        && offer.latest.currency === 'BRL' && offer.latest.priceCents !== null;
    }
    for (const product of state.products) {
      const offer = state.offers.filter((item) => item.productId === product.id && item.eligible)
        .sort((a, b) => a.latest.priceCents! - b.latest.priceCents! || a.id.localeCompare(b.id))[0];
      product.lowestEligiblePrice = offer ? {
        offerId: offer.id, priceCents: offer.latest.priceCents!, currency: 'BRL',
        observedAt: offer.latest.observedAt, validUntil: offer.validUntil,
      } : null;
    }
  }

  const transport: HttpTransport = async (rawUrl, options) => {
    if (options.signal?.aborted) throw new Error('Requisição cancelada.');
    const url = new URL(rawUrl);
    const path = url.pathname.slice('/api/v1'.length);
    const matched = url.pathname.startsWith('/api/v1/') && Object.entries(operations).find(([, operation]) =>
      operation.method === (options.method ?? 'GET')
        && new RegExp(`^${operation.path.replace('{id}', '([^/]+)')}$`).test(path));
    if (!matched) return notFound();
    const [operationId, definition] = matched;
    const operation = definition as Operation;

    // Reserve a falha para esta chamada antes da espera simulada.
    const next = failure;
    failure = undefined;

    if (latencyMs) await new Promise<void>((resolve) => setTimeout(resolve, latencyMs));
    if (options.signal?.aborted) throw new Error('Requisição cancelada.');

    if (next) {
      if (next.kind === 'network') throw new TypeError('Falha de rede simulada.');
      const response = operation.errors[next.status];
      if (!response) throw new Error(`HTTP ${next.status} não contratado para ${operationId}.`);
      return json(next.status, response, next.status === 429 ? { 'Retry-After': '60' } : undefined);
    }

    const headers = new Headers(options.headers);
    const token = headers.get('Authorization')?.match(/^Bearer (\S+)$/)?.[1];
    const account = token ? access.get(token) : undefined;
    const user = account && account.expiresAt > clock ? account.user : undefined;
    if (operation.authenticated && !user) return error(401, 'UNAUTHORIZED', 'Autenticação necessária.');
    if (operationId === 'createPriceSnapshot') return error(403, 'FORBIDDEN', 'Acesso negado.');

    let body: unknown;
    if (options.body !== undefined && options.body !== null) {
      try { body = JSON.parse(String(options.body)); }
      catch { return invalid('body', 'JSON inválido.'); }
    }
    if (body && typeof body === 'object' && ['register', 'login'].includes(operationId)) {
      body = { ...body };
      const record = body as Record<string, unknown>;
      if (typeof record.email === 'string') record.email = record.email.trim().toLowerCase();
      if (typeof record.name === 'string') record.name = record.name.trim();
    }
    if (operation.body) {
      if (headers.get('Content-Type') !== 'application/json') return invalid('body', 'Use application/json.');
      const fields = validate(operation.body, body);
      if (fields) return error(400, 'VALIDATION_ERROR', 'Revise os dados enviados.', fields);
    } else if (body !== undefined) return invalid('body', 'Esta operação não recebe corpo.');

    const idIndex = operation.path.split('/').indexOf('{id}');
    const id = idIndex < 0 ? undefined : decodeURIComponent(path.split('/')[idIndex]);
    const query: Record<string, unknown> = {};
    for (const [name, raw] of url.searchParams) {
      const parameter = operation.parameters.find((item) => item.in === 'query' && item.name === name);
      if (!parameter || name in query) return invalid(name, 'Parâmetro desconhecido ou repetido.');
      query[name] = coerceQuery(parameter.schema, name === 'q' ? raw.trim() : raw);
    }
    for (const parameter of operation.parameters) {
      const value = parameter.in === 'path' ? id : parameter.in === 'header' ? headers.get(parameter.name) ?? undefined : query[parameter.name];
      if (value === undefined && !parameter.required) continue;
      const fields = validate(parameter.schema, value, parameter.name);
      if (fields) return error(400, 'VALIDATION_ERROR', 'Revise os dados enviados.', fields);
    }

    updatePrices();
    switch (operationId) {
      case 'getHealth': return json(200, { data: { status: 'ok' } });
      case 'getReadiness': return json(200, { data: { status: 'ready' } });
      case 'register': {
        const input = body as ApiOperations['register']['input']['body'];
        if (users.some((item) => item.user.email === input.email)) return error(409, 'EMAIL_ALREADY_REGISTERED', 'E-mail já cadastrado.');
        const registered: User = { id: mockId('d', ++sequence), name: input.name, email: input.email, role: 'consumer' };
        users.push({ user: registered, password: input.password });
        return json(201, { data: registered });
      }
      case 'login': {
        const input = body as ApiOperations['login']['input']['body'];
        const found = users.find((item) => item.user.email === input.email && item.password === input.password);
        return found ? json(200, { data: issueSession(found.user) }) : error(401, 'INVALID_CREDENTIALS', 'E-mail ou senha inválidos.');
      }
      case 'refreshSession':
      case 'logout': {
        const input = body as ApiOperations['refreshSession']['input']['body'];
        const family = refresh.get(input.refreshToken);
        if (operationId === 'logout') {
          if (family) family.revoked = true;
          return json(204);
        }
        if (!family || family.revoked || family.current.refreshToken !== input.refreshToken || Date.parse(family.current.refreshExpiresAt) <= clock) {
          if (family) family.revoked = true;
          return error(401, 'INVALID_REFRESH_TOKEN', 'Sessão inválida. Faça login novamente.');
        }
        return json(200, { data: issueSession(family.current.user, family) });
      }
      case 'getCurrentUser': return json(200, { data: user });
      case 'registerPushDevice':
      case 'removePushDevice': {
        if (!account || !available(account.family)) return error(401, 'UNAUTHORIZED', 'Autenticação necessária.');
        if (operationId === 'removePushDevice') {
          for (const [key, device] of devices) {
            if (device.id === id && device.family === account.family) devices.delete(key);
          }
          return json(204);
        }
        const input = body as ApiOperations['registerPushDevice']['input']['body'];
        const key = input.expoPushToken.replace(/^ExpoPushToken/, 'ExponentPushToken');
        const current = devices.get(key);
        if (current && available(current.family) && current.family !== account.family) {
          return error(409, 'CONFLICT', 'A operação conflita com o estado atual.');
        }
        const device = current?.family === account.family ? current : {
          id: mockId('f', ++sequence), family: account.family,
        };
        devices.set(key, device);
        return json(200, { data: { id: device.id } });
      }
      case 'listCategories': return json(200, paginate([...state.categories].sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id)), query));
      case 'listProducts': {
        const { q, categoryId, minPriceCents: min, maxPriceCents: max } = query as NonNullable<ApiOperations['listProducts']['input']['query']>;
        if (min !== undefined && max !== undefined && min > max) return invalid('minPriceCents', 'O mínimo deve ser menor ou igual ao máximo.');
        const products = state.products.filter((product) => {
          const price = product.lowestEligiblePrice?.priceCents;
          return (!q || normalize(product.name).includes(normalize(q))) && (!categoryId || categoryId === product.categoryId)
            && (min === undefined || (price !== undefined && price >= min))
            && (max === undefined || (price !== undefined && price <= max));
        }).sort((a, b) => (a.lowestEligiblePrice?.priceCents ?? Infinity) - (b.lowestEligiblePrice?.priceCents ?? Infinity) || a.id.localeCompare(b.id));
        return json(200, paginate(products, query));
      }
      case 'getProduct':
      case 'listProductOffers':
      case 'listPriceHistory': {
        const product = state.products.find((item) => item.id === id);
        if (!product) return notFound();
        if (operationId === 'getProduct') return json(200, { data: product });
        const offers = state.offers.filter((item) => item.productId === id);
        if (operationId === 'listProductOffers') {
          offers.sort((a, b) => Number(b.eligible) - Number(a.eligible)
            || (a.eligible && b.eligible ? a.latest.priceCents! - b.latest.priceCents! : 0) || a.id.localeCompare(b.id));
          return json(200, paginate(offers, query));
        }
        if (query.offerId && !offers.some((offer) => offer.id === query.offerId)) return notFound();
        const since = clock - ((query.days as number | undefined) ?? 30) * 86400000;
        const snapshots = state.snapshots.filter((item) => offers.some((offer) => offer.id === item.offerId)
          && (!query.offerId || item.offerId === query.offerId)
          && Date.parse(item.observation.observedAt) >= since && Date.parse(item.observation.observedAt) <= clock)
          .sort((a, b) => b.observation.observedAt.localeCompare(a.observation.observedAt) || b.id.localeCompare(a.id));
        return json(200, paginate(snapshots, query));
      }
      case 'listAlerts': return json(200, paginate(alerts.filter((item) => item.owner === user!.id && (!query.status || item.value.status === query.status))
        .map((item) => item.value).sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id)), query));
      case 'createAlert': {
        const input = body as ApiOperations['createAlert']['input']['body'];
        if (!state.products.some((product) => product.id === input.productId)) return notFound();
        if (alerts.some((item) => item.owner === user!.id && item.value.productId === input.productId)) return error(409, 'ALERT_ALREADY_EXISTS', 'Já existe um alerta para este produto.');
        const alert = { id: mockId('e', ++sequence), ...input, currency: 'BRL' as const, status: 'active' as const, lastTriggeredAt: null, createdAt: timestamp(), updatedAt: timestamp() };
        alerts.push({ owner: user!.id, value: alert });
        return json(201, { data: alert });
      }
      case 'getAlert':
      case 'updateAlert':
      case 'deleteAlert': {
        const owned = alerts.find((item) => item.owner === user!.id && item.value.id === id);
        if (!owned) return notFound();
        if (operationId === 'deleteAlert') {
          alerts = alerts.filter((item) => item !== owned);
          return json(204);
        }
        if (operationId === 'updateAlert') {
          const input = body as ApiOperations['updateAlert']['input']['body'];
          if ((input.status !== undefined && input.status !== owned.value.status)
            || (input.targetPriceCents !== undefined && input.targetPriceCents !== owned.value.targetPriceCents)) {
            Object.assign(owned.value, input, { updatedAt: timestamp() });
          }
        }
        return json(200, { data: owned.value });
      }
      case 'listNotifications': return json(200, paginate(notifications.filter((item) => item.owner === user!.id
        && (query.read === undefined || (item.value.readAt !== null) === query.read))
        .map((item) => item.value).sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id)), query));
      case 'markNotificationRead': {
        const owned = notifications.find((item) => item.owner === user!.id && item.value.id === id);
        if (!owned) return notFound();
        owned.value.readAt ??= timestamp();
        return json(200, { data: owned.value });
      }
      default: throw new Error(`Operação sem simulação: ${operationId}.`);
    }
  };

  return {
    transport,
    credentials: { ...mockCredentials },
    observePrice(offerId: string, priceCents: number) {
      const offer = state.offers.find(item => item.id === offerId);
      if (!offer || !Number.isSafeInteger(priceCents) || priceCents <= 0 || priceCents > 2147483647) throw new Error('Observação simulada inválida.');
      offer.latest = { ...offer.latest, priceCents, currency: 'BRL', availability: 'in_stock', shipping: { status: 'unknown' }, observedAt: timestamp(), fetchedAt: timestamp() };
      offer.validUntil = new Date(clock + 6 * 3600000).toISOString();
      state.snapshots.push({ id: mockId('a', 1000 + ++sequence), offerId, seller: { ...offer.seller }, source: { ...offer.source }, observation: { ...offer.latest } });
      updatePrices();
    },
    failNext(next: Failure = { kind: 'network' }) { failure = next; },
    advanceTime(milliseconds: number) {
      if (!Number.isFinite(milliseconds) || milliseconds < 0) throw new Error('Avanço de tempo inválido.');
      clock += milliseconds;
    },
    reset(next: MockScenario = 'default') {
      state = createFixtures(next);
      sequence = 10;
      clock = Date.parse(MOCK_NOW);
      failure = undefined;
      users = [{ user: state.user, password: mockCredentials.password }];
      access.clear();
      refresh.clear();
      devices.clear();
      alerts = state.alerts.map((value) => ({ owner: state.user.id, value }));
      notifications = state.notifications.map((value) => ({ owner: state.user.id, value }));
    },
  };
}
