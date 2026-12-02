const sensitive = new Set(['assinaturadigital', 'codigorecebimento', 'dadosetiqueta', 'senhahash', 'pushtoken']);

export function redactSensitive(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redactSensitive);
  if (!value || typeof value !== 'object' || value instanceof Date) return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [
    key,
    sensitive.has(key.replace(/[_-]/g, '').toLowerCase()) ? '[REDACTED]' : redactSensitive(item),
  ]));
}
