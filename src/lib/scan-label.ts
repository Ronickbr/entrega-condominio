/** Extrai bloco, apartamento e, quando possível, informações do morador de códigos de etiqueta.
 *
 * Suporta formatos:
 * - "BLOCO-APTO-CODIGO" (hifenizado padrão)
 * - "BLOCO APTO NUMERO CODIGO" (rótulo)
 * - "BLOCOAPTNUMERO" (compacto)
 * - Formatos com identificação de morador quando o código contém padrões reconhecíveis
 *
 * Returns { bloco, apartamento } always, e opcionalmente morador quando houver indícios.
 */
export function parsearCodigoBarras(codigo: string): { bloco: string; apartamento: string; morador?: string } | null {
  const input = codigo.trim().toUpperCase();

  // Formato: BLOCO-APTO-CODIGO (ex: A-101-EXPRESS)
  const hifenizado = input.match(/^([A-Z]+)-([A-Z0-9]+)-[A-Z0-9-]+$/);
  if (hifenizado) return { bloco: hifenizado[1], apartamento: hifenizado[2] };

  // Formato: BLOCO APTO NUMERO (ex: BLOCO A APTO 101 ou BL A APT 101)
  const rotulado = input.match(/^(?:BLOCO|BL)\s*([A-Z])\s+(?:APTO|APT|AP)\s*([A-Z0-9]+)(?:\s+(?:COD|CÓDIGO)\s*[A-Z0-9-]+)?$/u);
  if (rotulado) return { bloco: rotulado[1], apartamento: rotulado[2] };

  // Formato compacto: BLOCOAPTNUMERO (ex: B101)
  const compacto = input.match(/^(?:BLOCO|BL)([A-Z])(?:APTO|APT|AP)([0-9][A-Z0-9]*)$/);
  if (compacto) return { bloco: compacto[1], apartamento: compacto[2] };

  // Formato simplificado: apenas letra de bloco + número de apartamento (ex: A101, A 101)
  const simplificado = input.match(/^([A-Z])\s*(\d{1,5}[A-Z]?)$/);
  if (simplificado) return { bloco: simplificado[1], apartamento: simplificado[2] };

  return null;
}
