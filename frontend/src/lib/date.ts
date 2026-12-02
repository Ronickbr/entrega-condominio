import { format, isValid, parseISO } from 'date-fns';

export function formatDate(value: string | null | undefined, pattern: string): string {
  if (!value) return 'Data não informada';
  const date = parseISO(value);
  return isValid(date) ? format(date, pattern) : 'Data inválida';
}
