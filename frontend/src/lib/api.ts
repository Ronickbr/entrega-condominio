import axios from 'axios';

export const api = axios.create({
  baseURL: '/api',
  timeout: 30000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor para tratar erros 401
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !error.config?.url?.startsWith('/auth/') && window.location.pathname !== '/login') {
      // Token expirado ou inválido
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Tipos da API
export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface Encomenda {
  id: string;
  codigoRastreamento: string | null;
  condominioId: string;
  blocoId: string;
  apartamentoId: string;
  moradorId: string | null;
  quantidadeVolumes: number;
  status: 'RECEBIDA' | 'NOTIFICADA' | 'RETIRADA' | 'DEVOLVIDA' | 'EXTRAVIADA';
  dadosEtiqueta: Record<string, unknown> | null;
  recebidoPor: string | null;
  recebidoEm: string | null;
  notificadoEm: string | null;
  retiradoPor: string | null;
  retiradoEm: string | null;
  assinaturaDigital: string | null;
  observacoes: string | null;
  codigoRecebimento: string | null;
  codigoRecebimentoRecebidoEm: string | null;
  condominio?: { nome: string };
  bloco?: { identificador: string };
  apartamento?: { numero: string };
  morador?: { nomeCompleto: string; email: string | null; telefone: string | null } | null;
  notificacoes?: Notificacao[];
}

export interface Notificacao {
  id: string;
  tipo: 'PUSH' | 'EMAIL' | 'SMS' | 'WHATSAPP';
  status: 'ENVIADA' | 'FALHOU' | 'LIDA' | 'PENDENTE';
  titulo: string | null;
  mensagem: string | null;
  enviadoEm: string | null;
}

export interface Morador {
  id: string;
  nomeCompleto: string;
  email: string | null;
  telefone: string | null;
  pushToken: string | null;
  preferenciaNotificacao: string;
  ativo: boolean;
  dataMudanca: string | null;
  observacoes: string | null;
  apartamento: {
    id: string;
    numero: string;
    andar: number | null;
    bloco: {
      id: string;
      identificador: string;
      condominio: { nome: string };
    };
  };
}

export interface Usuario {
  id: string;
  email: string;
  nomeCompleto: string;
  papel: 'PORTARIA' | 'SINDICO' | 'ADMIN' | 'MORADOR';
  condominioId: string | null;
  ativo: boolean;
}

export interface CriarEncomendaDTO {
  codigoRastreamento?: string;
  condominioId: string;
  blocoId: string;
  apartamentoId: string;
  quantidadeVolumes: number;
  dadosEtiqueta?: Record<string, unknown>;
  observacoes?: string;
  codigoRecebimento?: string;
}

export interface RegistrarRetiradaDTO {
  encomendaId: string;
  retiradoPor: string;
  assinaturaDigital: string;
}

export interface AtualizarCodigoRecebimentoDTO {
  codigoRecebimento: string;
}

export interface CodigoRecebimentoResponse {
  codigoRecebimento: string | null;
  recebidoEm: string | null;
  message?: string;
}

export interface ScanResponse {
  encomenda: {
    id: string;
    codigoRastreamento: string | null;
    bloco: { identificador: string };
    apartamento: { numero: string };
    morador: { nomeCompleto: string } | null;
    status: string;
  } | null;
  moradorEncontrado: boolean;
  mensagem: string;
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
