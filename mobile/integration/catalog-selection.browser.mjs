// Smoke opcional: Expo em modo mock (8091) e Chrome com CDP (9223).
// Não integra test:http: exige navegador e servidor Expo em execução.
import assert from 'node:assert/strict';

const [tab] = await (await fetch('http://localhost:9223/json')).json();
assert.ok(tab?.webSocketDebuggerUrl, 'Abra uma aba do Chrome com depuração na porta 9223');
const socket = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise(resolve => socket.addEventListener('open', resolve, { once: true }));
let sequence = 0;
const pending = new Map();
socket.addEventListener('message', ({ data }) => {
  const message = JSON.parse(data);
  if (message.id) {
    pending.get(message.id)?.(message);
    pending.delete(message.id);
  }
});
function send(method, params = {}) {
  return new Promise(resolve => {
    const id = ++sequence;
    pending.set(id, resolve);
    socket.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(expression) {
  const message = await send('Runtime.evaluate', { expression, returnByValue: true });
  assert.ok(!message.error, JSON.stringify(message.error));
  assert.ok(!message.result.exceptionDetails, JSON.stringify(message.result.exceptionDetails));
  return message.result.result.value;
}
async function wait(text) {
  for (let attempt = 0; attempt < 100; attempt++) {
    if (await evaluate(`document.body.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())})`)) return;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error(`Texto não apareceu: ${text}`);
}
async function click(text) {
  assert.equal(await evaluate(`(() => {
    const element = [...document.querySelectorAll('a,button,[role="button"]')]
      .find(item => (item.getAttribute('aria-label') || item.textContent).trim() === ${JSON.stringify(text)});
    if (!element) return false;
    element.click(); return true;
  })()`), true, `Controle não encontrado: ${text}`);
}
try {
  await send('Page.navigate', { url: 'http://localhost:8091/catalogo' });
  await wait('Dados simulados de desenvolvimento');
  await wait('Telefone Exemplo 256 GB');
  await click('Carregar mais');
  await wait('Telefone Exemplo 128 GB usado');
  console.log('PASS catálogo: segunda página visível');
  await click('Ver ofertas de Telefone Exemplo 256 GB');
  await wait('Ofertas equivalentes');
  assert.equal(await evaluate('location.pathname'), '/produtos/a0000000-0000-4000-8000-000000000002');
  await wait('Armazenamento: 256 GB');
  console.log('PASS seleção: detalhe da variante de 256 GB');
  await click('Ver histórico de preços');
  await wait('Uma captura registrada; sem curva de tendência.');
  assert.equal(await evaluate(`document.querySelectorAll('[data-testid^="history-point-"]').length`), 1);
  await click('60 dias');
  assert.equal(await evaluate(`Boolean(document.querySelector('[aria-label="60 dias selecionado"]'))`), true);
  await wait('Uma captura registrada; sem curva de tendência.');
  console.log('PASS histórico: um ponto renderizado e troca para 60 dias');
  await click('Voltar ao produto');
  await wait('Ofertas equivalentes');
  await click('Monitorar Telefone Exemplo 256 GB');
  await wait('Usar conta fictícia');
  assert.equal(await evaluate('location.pathname'), '/login');
  console.log('PASS monitorar: sessão ausente encaminha ao login');
} finally {
  socket.close();
}
