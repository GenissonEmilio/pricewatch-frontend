import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import type { ErrorEnvelope } from '../api/contract.generated';
import { schemas } from './schemas.generated.ts';

const ajv = new Ajv2020({ strict: false, allErrors: true });
addFormats(ajv);
ajv.addFormat('password', true);

// Reutiliza validators; não recompila a cada chamada do transporte.
const validators = new Map<string, ReturnType<typeof ajv.compile>>();
export function validate(schema: object, value: unknown, prefix = ''): ErrorEnvelope['error']['fields'] {
  const key = JSON.stringify(schema);
  let validator = validators.get(key);
  if (!validator) {
    validator = ajv.compile({ ...schema, components: { schemas } });
    validators.set(key, validator);
  }
  if (validator(value)) return undefined;
  return (validator.errors ?? []).map((error) => ({
    field: [prefix, error.instancePath.slice(1).replaceAll('/', '.'), error.params.missingProperty ?? error.params.additionalProperty]
      .filter(Boolean).join('.') || 'body',
    message: error.message ?? 'Valor inválido.',
  }));
}

export function coerceQuery(schema: object, value: string): unknown {
  const resolved = '$ref' in schema && typeof schema.$ref === 'string'
    ? schemas[schema.$ref.split('/').at(-1) as keyof typeof schemas] : schema;
  const type = 'type' in resolved ? resolved.type : undefined;
  if (type === 'integer' && /^-?\d+$/.test(value)) return Number(value);
  if (type === 'boolean' && ['true', 'false'].includes(value)) return value === 'true';
  return value;
}
