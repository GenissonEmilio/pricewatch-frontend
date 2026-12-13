import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { load } from 'js-yaml';

const root = new URL('../', import.meta.url);
const raw = readFileSync(new URL('../docs/contracts/openapi.yaml', root));
const snapshot = JSON.parse(readFileSync(new URL('../docs/contracts/snapshot.json', root)));
assert.equal(createHash('sha256').update(raw).digest('hex'), snapshot.sha256, 'Snapshot alterado sem atualizar SHA-256.');
const contract = load(raw.toString());
const resolve = (schema) => schema?.$ref
  ? schema.$ref.slice(2).split('/').reduce((value, key) => value[key], contract)
  : schema;

// Apenas a estrutura vira TypeScript. Limites, formatos e condicionais continuam
// nos schemas JSON Schema, validados pelo check de contrato e pelo mock.
function typeOf(schema) {
  if (schema.$ref) return schema.$ref.split('/').at(-1);
  if ('const' in schema) return JSON.stringify(schema.const);
  if (schema.enum) return schema.enum.map((value) => JSON.stringify(value)).join(' | ');
  for (const [keyword, separator] of [['allOf', ' & '], ['anyOf', ' | '], ['oneOf', ' | ']]) {
    if (schema[keyword]) return schema[keyword].map((item) => `(${typeOf(item)})`).join(separator);
  }
  if (Array.isArray(schema.type)) return schema.type.map((type) => typeOf({ ...schema, type })).join(' | ');
  if (schema.type === 'array') return `(${typeOf(schema.items)})[]`;
  if (schema.type === 'object' || schema.properties) {
    const properties = Object.entries(schema.properties ?? {}).map(([name, property]) =>
      `${JSON.stringify(name)}${schema.required?.includes(name) ? '' : '?'}: ${typeOf(property)};`);
    if (schema.additionalProperties && typeof schema.additionalProperties === 'object') {
      properties.push(`[key: string]: ${typeOf(schema.additionalProperties)};`);
    }
    return `{ ${properties.join(' ')} }`;
  }
  if (schema.type === 'integer' || schema.type === 'number') return 'number';
  if (['string', 'boolean', 'null'].includes(schema.type)) return schema.type;
  throw new Error(`Schema sem mapeamento TypeScript: ${JSON.stringify(schema)}`);
}

const definitions = [];
const operations = {};
for (const [path, item] of Object.entries(contract.paths)) {
  for (const [method, operation] of Object.entries(item)) {
    if (!operation.operationId) continue;
    const parameters = [...(item.parameters ?? []), ...(operation.parameters ?? [])].map(resolve);
    const body = resolve(operation.requestBody)?.content['application/json'].schema;
    const success = Object.keys(operation.responses).filter((status) => status.startsWith('2')).map(Number);
    const args = [];
    for (const [location, name] of [['path', 'path'], ['query', 'query'], ['header', 'headers']]) {
      const group = parameters.filter((parameter) => parameter.in === location);
      if (!group.length) continue;
      args.push(`${name}${group.some((parameter) => parameter.required) ? '' : '?'}: ${typeOf({
        type: 'object',
        required: group.filter((parameter) => parameter.required).map((parameter) => parameter.name),
        properties: Object.fromEntries(group.map((parameter) => [parameter.name, parameter.schema])),
      })};`);
    }
    if (body) args.push(`body: ${typeOf(body)};`);
    args.push('signal?: AbortSignal;');
    const responses = success.map((status) => {
      const response = resolve(operation.responses[status]);
      return response.content ? typeOf(response.content['application/json'].schema) : 'undefined';
    });
    definitions.push(`${operation.operationId}: { input: { ${args.join(' ')} }; output: ${[...new Set(responses)].join(' | ')} };`);
    operations[operation.operationId] = {
      path, method: method.toUpperCase(),
      authenticated: !!operation.security?.some((entry) => 'bearerAuth' in entry),
      success, parameters, body: body ?? null,
      errors: Object.fromEntries(Object.entries(operation.responses)
        .filter(([status]) => !status.startsWith('2'))
        .map(([status, response]) => [status, resolve(response).content['application/json'].example])),
    };
  }
}

const header = `// Gerado por npm run contract:generate. Não editar manualmente.\n// ${snapshot.sourceRepository}@${snapshot.sourceCommit} / ${snapshot.sourcePath}\n// OpenAPI ${contract.openapi}; API ${contract.info.version}; SHA-256 ${snapshot.sha256}\n`;
const outputs = {
  'api/contract.generated.ts': header + '\n' + Object.entries(contract.components.schemas)
    .map(([name, schema]) => `export type ${name} = ${typeOf(schema)};`).join('\n\n')
    + `\n\nexport type ApiOperations = {\n  ${definitions.join('\n  ')}\n};\n`,
  'api/operations.generated.ts': header + `\nexport const operations = ${JSON.stringify(operations, null, 2)} as const;\n`,
  'mocks/schemas.generated.ts': header + `\nexport const schemas = ${JSON.stringify(contract.components.schemas, null, 2)};\n`
    + `\nexport const examples = ${JSON.stringify(contract.components.examples, null, 2)};\n`,
};

for (const [path, content] of Object.entries(outputs)) {
  const target = new URL(path, root);
  if (process.argv.includes('--check')) {
    assert.equal(readFileSync(target, 'utf8'), content, `${path} desatualizado. Rode npm run contract:generate.`);
  } else {
    mkdirSync(new URL('./', target), { recursive: true });
    writeFileSync(target, content);
  }
}
console.log(`${process.argv.includes('--check') ? 'Conferidos' : 'Gerados'} ${Object.keys(contract.components.schemas).length} tipos e ${definitions.length} operações do snapshot ${snapshot.sourceCommit.slice(0, 7)}.`);
