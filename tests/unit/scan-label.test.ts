import { describe, expect, it } from 'vitest';
import { parsearCodigoBarras } from '../../src/lib/scan-label';

describe('extração de unidade de etiqueta', () => {
  it.each(['A-101-12345', 'BLOCO A APT 101', 'BL A AP 101 COD 12345', 'BLOCOAAPTO101'])(
    'reconhece o formato estruturado %s', code => {
      expect(parsearCodigoBarras(code)).toEqual({ bloco: 'A', apartamento: '101' });
    },
  );
  it.each(['BR123456789BR', 'ABC-123', 'BL A AP 101 SUFIXO', 'https://example.com/ABC'])('não deduz unidade de %s', code => {
    expect(parsearCodigoBarras(code)).toBeNull();
  });
});
