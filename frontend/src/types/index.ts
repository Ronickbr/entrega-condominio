export interface Usuario {
  id: string;
  email: string;
  nomeCompleto: string;
  papel: 'PORTARIA' | 'SINDICO' | 'ADMIN' | 'MORADOR';
  condominioId: string | null;
  ativo: boolean;
}

export interface Condominio {
  id: string;
  nome: string;
  endereco: string | null;
  telefone: string | null;
  emailContato: string | null;
}

export interface Bloco {
  id: string;
  condominioId: string;
  identificador: string;
  descricao: string | null;
  condominio?: { nome: string };
}

export interface Apartamento {
  id: string;
  blocoId: string;
  numero: string;
  andar: number | null;
  bloco?: Bloco;
}

export interface Morador {
  id: string;
  apartamentoId: string;
  nomeCompleto: string;
  email: string | null;
  telefone: string | null;
  pushToken: string | null;
  preferenciaNotificacao: string;
  ativo: boolean;
  dataMudanca: string | null;
  observacoes: string | null;
  apartamento?: Apartamento;
}

export interface Encomenda {
  id: string;
  codigoRastreamento: string | null;
  condominioId: string;
  blocoId: string;
  apartamentoId: string;
  moradorId: string | null;
  quantidadeVolumes: number;
  status: EncomendaStatus;
  dadosEtiqueta: Record<string, unknown> | null;
  recebidoPor: string | null;
  recebidoEm: string;
  notificadoEm: string | null;
  retiradoPor: string | null;
  retiradoEm: string | null;
  assinaturaDigital: string | null;
  observacoes: string | null;
  codigoRecebimento: string | null;
  codigoRecebimentoRecebidoEm: string | null;
  condominio?: Condominio;
  bloco?: Bloco;
  apartamento?: Apartamento;
  morador?: Morador;
  notificacoes?: Notificacao[];
}

export type EncomendaStatus = 'RECEBIDA' | 'NOTIFICADA' | 'RETIRADA' | 'DEVOLVIDA' | 'EXTRAVIADA';

export interface Notificacao {
  id: string;
  encomendaId: string;
  moradorId: string;
  tipo: 'PUSH' | 'EMAIL' | 'SMS' | 'WHATSAPP';
  status: 'ENVIADA' | 'FALHOU' | 'LIDA' | 'PENDENTE';
  titulo: string | null;
  mensagem: string | null;
  enviadoEm: string | null;
  lidoEm: string | null;
  erro: string | null;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ResumoDashboard {
  RECEBIDA: number;
  NOTIFICADA: number;
  RETIRADA: number;
  DEVOLVIDA: number;
  EXTRAVIADA: number;
  total: number;
}

export interface AuditoriaItem {
  id: string;
  acao: string;
  dadosAnteriores: Record<string, unknown> | null;
  dadosNovos: Record<string, unknown> | null;
  createdAt: string;
  usuario: {
    nomeCompleto: string;
    papel: string;
  } | null;
}

export interface CodigoRecebimentoResponse {
  codigoRecebimento: string | null;
  recebidoEm: string | null;
  message?: string;
}

export const STATUS_LABELS: Record<EncomendaStatus, string> = {
  RECEBIDA: 'Recebida na Portaria',
  NOTIFICADA: 'Morador Notificado',
  RETIRADA: 'Retirada pelo Morador',
  DEVOLVIDA: 'Devolvida ao Remetente',
  EXTRAVIADA: 'Extraviada',
};

export const STATUS_COLORS: Record<EncomendaStatus, 'primary' | 'success' | 'warning' | 'danger' | 'secondary'> = {
  RECEBIDA: 'primary',
  NOTIFICADA: 'warning',
  RETIRADA: 'success',
  DEVOLVIDA: 'secondary',
  EXTRAVIADA: 'danger',
};

export const PAPEL_LABELS: Record<Usuario['papel'], string> = {
  PORTARIA: 'Porteiro',
  SINDICO: 'Síndico',
  ADMIN: 'Administrador',
  MORADOR: 'Morador',
};