export type EncomendaStatus =
  | 'RECEBIDA'
  | 'NOTIFICADA'
  | 'RETIRADA'
  | 'DEVOLVIDA'
  | 'EXTRAVIADA';

export type NotificacaoTipo =
  | 'PUSH'
  | 'EMAIL'
  | 'SMS'
  | 'WHATSAPP';

export type NotificacaoStatus =
  | 'ENVIADA'
  | 'FALHOU'
  | 'LIDA'
  | 'PENDENTE';

export type UsuarioPapel =
  | 'PORTARIA'
  | 'SINDICO'
  | 'ADMIN'
  | 'MORADOR';

export const ENCOMENDA_STATUSES: EncomendaStatus[] = [
  'RECEBIDA',
  'NOTIFICADA',
  'RETIRADA',
  'DEVOLVIDA',
  'EXTRAVIADA',
];

export const NOTIFICACAO_TIPOS: NotificacaoTipo[] = [
  'PUSH',
  'EMAIL',
  'SMS',
  'WHATSAPP',
];

export const USUARIO_PAPEIS: UsuarioPapel[] = [
  'PORTARIA',
  'SINDICO',
  'ADMIN',
  'MORADOR',
];

export const STATUS_LABELS: Record<EncomendaStatus, string> = {
  RECEBIDA: 'Recebida na Portaria',
  NOTIFICADA: 'Morador Notificado',
  RETIRADA: 'Retirada pelo Morador',
  DEVOLVIDA: 'Devolvida ao Remetente',
  EXTRAVIADA: 'Extraviada',
};

export const PAPEL_LABELS: Record<UsuarioPapel, string> = {
  PORTARIA: 'Porteiro',
  SINDICO: 'Síndico',
  ADMIN: 'Administrador',
  MORADOR: 'Morador',
};