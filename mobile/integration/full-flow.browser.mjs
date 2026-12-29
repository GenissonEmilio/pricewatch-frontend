// Expo Web em modo mock em 8092; Chrome com perfil isolado e CDP em 9224.
// Executa o Router real. Viewports e árvore AX web não comprovam Android/TalkBack.
import assert from 'node:assert/strict';

const base = process.env.FE022_APP_URL ?? 'http://localhost:8092';
const debug = process.env.FE022_CDP_URL ?? 'http://localhost:9224';
const tabs = await (await fetch(`${debug}/json`)).json();
const tab = tabs.find(item => item.type === 'page');
assert.ok(tab?.webSocketDebuggerUrl, 'Abra uma aba do Chrome com CDP.');
const socket = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  socket.addEventListener('open', resolve, { once: true });
  socket.addEventListener('error', reject, { once: true });
});
let sequence = 0;
const pending = new Map();
socket.addEventListener('message', ({ data }) => {
  const message = JSON.parse(data);
  const request = pending.get(message.id);
  if (!request) return;
  clearTimeout(request.timer);
  pending.delete(message.id);
  if (message.error) request.reject(new Error(JSON.stringify(message.error)));
  else request.resolve(message.result);
});
function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error(`CDP expirou: ${method}`));
    }, method === 'Page.navigate' ? 60000 : 15000);
    pending.set(id, { resolve, reject, timer });
    socket.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  assert.ok(!result.exceptionDetails, JSON.stringify(result.exceptionDetails));
  return result.result.value;
}
async function until(expression, message) {
  const started = performance.now();
  while (performance.now() - started < 15000) {
    if (await evaluate(expression)) return;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error(`Não apareceu: ${message}`);
}
const textExpression = text => `Boolean(document.body?.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}))`;
const wait = text => until(textExpression(text), text);
const control = name => `[...document.querySelectorAll('a,button,[role="button"],[role="tab"]')].find(e => !e.closest('[aria-hidden="true"]') && e.getBoundingClientRect().width > 0 && ((e.getAttribute('aria-label') || e.textContent).trim().toLowerCase() === ${JSON.stringify(name.toLowerCase())} || (e.getAttribute('role') === 'tab' && e.textContent.trim().toLowerCase().endsWith(${JSON.stringify(name.toLowerCase())}))))`;
async function click(name) {
  await until(`Boolean(${control(name)})`, name);
  const point = await evaluate(`(() => {
    const e = ${control(name)}; e.scrollIntoView({block:'center'});
    const r = e.getBoundingClientRect(); return { x:r.x+r.width/2, y:r.y+r.height/2 };
  })()`);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...point, button: 'left', clickCount: 1 });
}
async function input(label, value) {
  assert.equal(await evaluate(`(() => {
    const e = document.querySelector('input[aria-label=${JSON.stringify(label)}]');
    if (!e) return false; e.scrollIntoView({block:'center'}); e.focus(); e.select(); return true;
  })()`), true, label);
  await send('Input.insertText', { text: value });
}
async function route(path) {
  await until(`location.pathname === ${JSON.stringify(path)}`, path);
}
async function layout(label) {
  const failures = await evaluate(`(() => {
    const root = document.body;
    return [...root.querySelectorAll('input, [role="button"], a[aria-label]')].filter(e => {
      if (e.closest('[aria-hidden="true"]')) return false;
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && (r.left < -1 || r.right > innerWidth+1 || e.scrollWidth > e.clientWidth+2);
    }).map(e => e.getAttribute('aria-label') || e.textContent);
  })()`);
  assert.deepEqual(failures, [], `${label}: controles não podem ultrapassar a largura`);
}
async function measure(results, label, action, ready) {
  const start = performance.now();
  await action();
  await ready();
  const ms = Math.round(performance.now() - start);
  assert.ok(ms < 15000, `${label}: limite local de 15 s`);
  results[label] = ms;
  await layout(label);
}

try {
  await send('Page.enable');
  await send('Accessibility.enable');
  for (const [width, height] of [[360, 640], [412, 915]]) {
    const results = {};
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    // Recarregar cria uma sessão e um transporte simulado novos para cada tamanho.
    await send('Page.navigate', { url: `${base}/catalogo` });
    await wait('Dados simulados de desenvolvimento');
    await wait('Telefone Exemplo 256 GB');
    assert.equal(await evaluate('innerWidth'), width);
    await layout('catálogo');
    assert.equal(await evaluate(`document.querySelectorAll('a[href^="/produtos/"]').length`), 2);
    await measure(results, 'pagina2', () => click('Carregar mais'), () => wait('Você chegou ao fim da lista.'));
    assert.equal(await evaluate(`document.querySelectorAll('a[href^="/produtos/"]').length`), 4);
    await input('Buscar produtos', '256');
    await until(`!${textExpression('Telefone Exemplo 128 GB usado')} && ${textExpression('Você chegou ao fim da lista.')}`, 'busca filtrada');
    assert.equal(await evaluate(`document.querySelectorAll('a[href^="/produtos/"]').length`), 1);
    await click('Monitorar Telefone Exemplo 256 GB');
    await route('/login');
    await click('Entrar');
    await wait('Informe um e-mail válido.');
    await click('Usar conta fictícia');
    await measure(results, 'login', () => click('Entrar'), () => wait('Atualizar conta'));
    await evaluate('history.back()');
    await route('/catalogo');
    await wait('Telefone Exemplo 256 GB');
    await measure(results, 'produto', () => click('Ver ofertas de Telefone Exemplo 256 GB'), () => wait('Onde comprar'));
    await route('/produtos/a0000000-0000-4000-8000-000000000002');
    await wait('Armazenamento: 256 GB');
    await measure(results, 'historico', () => click('Ver histórico de preços'), () => wait('Uma captura registrada; sem curva de tendência.'));
    await until(`document.querySelectorAll('[data-testid^="history-point-"]').length === 1`, 'um ponto no gráfico');
    await click('60 dias');
    await until(`Boolean(${control('60 dias selecionado')})`, '60 dias selecionado');
    await wait('Uma captura registrada; sem curva de tendência.');
    const { nodes } = await send('Accessibility.getFullAXTree');
    const selected = nodes.find(node => !node.ignored && node.name?.value === '60 dias selecionado');
    assert.ok(selected, 'Período selecionado precisa estar na árvore de acessibilidade web.');
    assert.equal(await evaluate(`(${control('60 dias selecionado')}).getBoundingClientRect().height >= 48`), true);
    await click('Voltar ao produto');
    await wait('Onde comprar');
    await click('Monitorar Telefone Exemplo 256 GB');
    await wait('Quanto você quer pagar?');
    await click('Criar alerta');
    await wait('Informe um valor de R$ 0,01');
    await input('Preço-alvo (R$)', '230000');
    // Entrada e Tab/Enter reais via CDP, sem chamar handlers React diretamente.
    // O Tab passa pelas três sugestões de desconto antes do botão.
    const focused = [];
    for (let step = 0; step < 4; step++) {
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
      focused.push(await evaluate(`document.activeElement.getAttribute('aria-label')`));
    }
    assert.deepEqual(focused, ['5% abaixo do preço atual', '10% abaixo do preço atual', '15% abaixo do preço atual', 'Criar alerta']);
    await measure(results, 'criarAlerta', async () => {
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
    }, () => wait('Alerta criado.'));
    await measure(results, 'monitoramento', () => click('Voltar ao Monitoramento'), () => wait('Alertas ativos ('));
    await wait('Telefone Exemplo 256 GB');
    await wait('2.300,00');
    await measure(results, 'notificacoes', () => click('Notificações'), async () => {
      await route('/notificacoes');
      await wait('Preço-alvo atingido');
      await wait('Loja: Loja Exemplo');
    });
    await click('Simular falha na próxima leitura');
    await click('Marcar como lida');
    await wait('Não foi possível confirmar a leitura. Tente novamente.');
    await wait('Não lida');
    await click('Marcar como lida');
    await until(`!${textExpression('Não lida')} && !(${control('Marcar como lida')})`, 'leitura confirmada');
    // A notificação é a fixture de 128 GB, não o alerta de 256 GB criado acima.
    await click('Ver produto da notificação');
    await route('/produtos/a0000000-0000-4000-8000-000000000001');
    await wait('Armazenamento: 128 GB');
    await layout('produto da notificação');
    console.log(JSON.stringify({ viewport: `${width}x${height}`, status: 'PASS', ms: results, catalogItems: [2, 4, 1], historyPoints: 1 }));
  }
} finally {
  for (const request of pending.values()) clearTimeout(request.timer);
  socket.close();
}
