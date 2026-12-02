import { describe, expect, it } from 'vitest';
import { redactSensitive } from '../../src/lib/redact';

describe('proteção dos dados de auditoria', () => {
  it('oculta valores sensíveis inclusive em estruturas aninhadas', () => {
    expect(redactSensitive({ codigoRecebimento: '1234', dados_novos: [{ assinatura_digital: 'imagem', status: 'RETIRADA' }] })).toEqual({
      codigoRecebimento: '[REDACTED]', dados_novos: [{ assinatura_digital: '[REDACTED]', status: 'RETIRADA' }],
    });
  });
});
