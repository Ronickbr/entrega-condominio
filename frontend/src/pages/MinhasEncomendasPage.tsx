import { useState, useEffect, useMemo, useRef } from 'react';
import { formatDate } from '../lib/date';
import { api, Encomenda, PaginatedResponse } from '../lib/api';
import { EncomendaStatus } from '../types';
import { useToast } from '../components/Toast';
import { useAuth } from '../contexts/AuthContext';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import {
  Search,
  Package,
  Building,
  Eye,
  Key,
  Copy,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  CheckCircle2,
  X,
} from 'lucide-react';
import { EncomendaModal } from '../components/EncomendaModal';

const STATUS_LABELS: Record<EncomendaStatus, string> = {
  RECEBIDA: 'Recebida',
  NOTIFICADA: 'Notificada',
  RETIRADA: 'Retirada',
  DEVOLVIDA: 'Devolvida',
  EXTRAVIADA: 'Extraviada',
};

const STATUS_COLORS: Record<EncomendaStatus, string> = {
  RECEBIDA: 'badge-primary',
  NOTIFICADA: 'badge-warning',
  RETIRADA: 'badge-success',
  DEVOLVIDA: 'badge-secondary',
  EXTRAVIADA: 'badge-danger',
};

const ALL_STATUSES: EncomendaStatus[] = [
  'RECEBIDA',
  'NOTIFICADA',
  'RETIRADA',
  'DEVOLVIDA',
  'EXTRAVIADA',
];

export function MinhasEncomendasPage() {
  const { showToast } = useToast();
  const { usuario } = useAuth();

  const [encomendas, setEncomendas] = useState<Encomenda[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const requestVersion = useRef(0);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const [statusFilter, setStatusFilter] = useState<EncomendaStatus[]>([]);
  const [selectedEncomenda, setSelectedEncomenda] = useState<Encomenda | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const totalPages = Math.ceil(total / limit);

  const carregarEncomendas = async () => {
    const version = ++requestVersion.current;
    setLoading(true);
    setLoadError(false);
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
      });

      if (statusFilter.length > 0) {
        params.append('status', statusFilter.join(','));
      }

      if (debouncedSearch) {
        params.append('search', debouncedSearch);
      }

      const response = await api.get<PaginatedResponse<Encomenda>>(`/encomendas?${params}`);
      if (version !== requestVersion.current) return;
      setEncomendas(response.data.items);
      setTotal(response.data.total);
    } catch {
      if (version === requestVersion.current) { setLoadError(true); showToast('error', 'Erro ao carregar encomendas'); }
    } finally {
      if (version === requestVersion.current) setLoading(false);
    }
  };

  useEffect(() => {
    carregarEncomendas();
    return () => { requestVersion.current++; };
  }, [page, statusFilter, debouncedSearch]);

  const toggleStatus = (status: EncomendaStatus) => {
    setStatusFilter(prev =>
      prev.includes(status) ? prev.filter(s => s !== status) : [...prev, status]
    );
    setPage(1);
  };

  const getStatusBadge = (status: EncomendaStatus) => (
    <span className={`badge ${STATUS_COLORS[status]}`}>{STATUS_LABELS[status]}</span>
  );

  const temCodigoRecebimento = (encomenda: Encomenda) => {
    return encomenda.codigoRecebimento != null && encomenda.codigoRecebimento !== '';
  };

  const handleCopyCodigo = async (encomenda: Encomenda) => {
    if (!encomenda.codigoRecebimento) return;
    try {
      await navigator.clipboard.writeText(encomenda.codigoRecebimento);
      setCopiedId(encomenda.id);
      showToast('success', 'Código copiado', 'Apresente este código na portaria para retirar.');
      setTimeout(() => setCopiedId(prev => (prev === encomenda.id ? null : prev)), 2000);
    } catch {
      showToast('error', 'Não foi possível copiar o código');
    }
  };

  const pendentesCount = useMemo(
    () => encomendas.filter(e => e.status === 'RECEBIDA' || e.status === 'NOTIFICADA').length,
    [encomendas]
  );

  const retiradasCount = useMemo(
    () => encomendas.filter(e => e.status === 'RETIRADA').length,
    [encomendas]
  );

  const firstName = usuario?.nomeCompleto?.trim().split(/\s+/)[0];

  return (
    <div className="space-y-6">
      {/* Header acolhedor */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-foreground">Minhas Encomendas</h1>
          <p className="text-small mt-1">
            {firstName
              ? `Olá, ${firstName}. Acompanhe seus pacotes e apresente o código de retirada na portaria.`
              : 'Acompanhe suas encomendas e códigos de recebimento na portaria.'}
          </p>
        </div>

        {!loading && encomendas.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-warning-light text-warning text-xs font-medium tabular-nums">
              <Clock size={14} />
              {pendentesCount} {pendentesCount === 1 ? 'aguardando retirada' : 'aguardando retirada'}
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-success-light text-success text-xs font-medium tabular-nums">
              <CheckCircle2 size={14} />
              {retiradasCount} {retiradasCount === 1 ? 'retirada' : 'retiradas'}
            </span>
          </div>
        )}
      </div>

      {/* Busca e Filtros */}
      <div className="card">
        <div className="card-body p-4 space-y-4">
          <div className="form-group max-w-md">
            <label htmlFor="minhas-encomendas-search" className="form-label">
              Buscar encomenda
            </label>
            <div className="relative">
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
                size={18}
              />
              <input
                id="minhas-encomendas-search"
                type="text"
                className="form-input pl-10 pr-10"
                placeholder="Código de rastreamento..."
                value={search}
                onChange={e => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setPage(1);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                  aria-label="Limpar busca"
                >
                  <X size={16} />
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground mr-1">Status:</span>
            <button
              type="button"
              onClick={() => {
                setStatusFilter([]);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors min-h-[34px] border ${
                statusFilter.length === 0
                  ? 'bg-primary-solid text-white border-transparent'
                  : 'bg-subtle text-muted-foreground border-border hover:text-foreground'
              }`}
            >
              Todas
            </button>
            {ALL_STATUSES.map(status => {
              const active = statusFilter.includes(status);
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => toggleStatus(status)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors min-h-[34px] border ${
                    active
                      ? 'bg-primary-light text-primary border-primary/30'
                      : 'bg-subtle text-muted-foreground border-border hover:text-foreground'
                  }`}
                >
                  {STATUS_LABELS[status]}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Lista / Tabela */}
      <div className="card overflow-hidden">
        {loading ? (
          <div className="card-body space-y-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="flex items-center justify-between gap-4 py-2">
                <div className="space-y-2 flex-1 max-w-sm">
                  <div className="skeleton h-4 w-40" />
                  <div className="skeleton h-3 w-28" />
                </div>
                <div className="hidden md:block skeleton h-6 w-24" />
                <div className="hidden md:block skeleton h-6 w-32" />
                <div className="skeleton h-9 w-28" />
              </div>
            ))}
          </div>
        ) : loadError ? (
          <div className="empty-state" role="alert"><p className="empty-state-title">Não foi possível carregar as encomendas</p><p className="text-sm mt-2">Verifique a conexão ou o vínculo do seu cadastro e tente novamente.</p><button type="button" className="btn btn-secondary mt-4" onClick={carregarEncomendas}>Tentar novamente</button></div>
        ) : encomendas.length === 0 ? (
          <div className="card-body">
            <div className="empty-state">
              <div className="w-14 h-14 rounded-2xl bg-subtle border border-border flex items-center justify-center text-muted-foreground">
                <Package size={28} />
              </div>
              <p className="empty-state-title">Nenhuma encomenda encontrada</p>
              <p className="text-small mt-1 max-w-sm">
                {search || statusFilter.length > 0
                  ? 'Nenhuma encomenda corresponde aos filtros aplicados.'
                  : 'Quando uma encomenda chegar na portaria para a sua unidade, ela aparecerá aqui.'}
              </p>
              {(search || statusFilter.length > 0) && (
                <button
                  type="button"
                  className="btn btn-secondary mt-5"
                  onClick={() => {
                    setSearch('');
                    setStatusFilter([]);
                    setPage(1);
                  }}
                >
                  Limpar filtros
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>Rastreamento</th>
                    <th>Status</th>
                    <th>Volumes</th>
                    <th>Unidade</th>
                    <th>Recebida em</th>
                    <th>Código de Retirada</th>
                    <th className="text-right">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {encomendas.map(encomenda => {
                    const hasCode = temCodigoRecebimento(encomenda);
                    const isCopied = copiedId === encomenda.id;
                    return (
                      <tr key={encomenda.id}>
                        <td>
                          <span className="font-mono text-sm font-medium text-foreground">
                            {encomenda.codigoRastreamento || 'Sem código'}
                          </span>
                        </td>
                        <td>{getStatusBadge(encomenda.status)}</td>
                        <td>
                          <span className="badge badge-secondary tabular-nums">
                            {encomenda.quantidadeVolumes}{' '}
                            {encomenda.quantidadeVolumes === 1 ? 'vol.' : 'vols.'}
                          </span>
                        </td>
                        <td>
                          <span className="inline-flex items-center gap-1.5 font-mono text-xs bg-subtle border border-border text-foreground px-2.5 py-1 rounded-md">
                            <Building size={13} className="text-muted-foreground" />
                            Bloco {encomenda.bloco?.identificador} · Apto{' '}
                            {encomenda.apartamento?.numero}
                          </span>
                        </td>
                        <td className="text-sm text-muted-foreground tabular-nums">
                          {formatDate(encomenda.recebidoEm, 'dd/MM/yyyy HH:mm')}
                        </td>
                        <td>
                          {hasCode ? (
                            <div className="inline-flex items-center gap-1.5 bg-primary-light text-primary px-2.5 py-1 rounded-md border border-primary/20">
                              <Key size={13} className="shrink-0" />
                              <span className="font-mono text-xs font-semibold tracking-wider">
                                {encomenda.codigoRecebimento}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleCopyCodigo(encomenda)}
                                className="p-0.5 rounded hover:bg-primary/15 transition-colors"
                                aria-label="Copiar código de retirada"
                                title="Copiar código"
                              >
                                {isCopied ? <Check size={13} /> : <Copy size={13} />}
                              </button>
                            </div>
                          ) : (
                            <span className="badge badge-warning">Aguardando código</span>
                          )}
                        </td>
                        <td className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              className="btn btn-ghost btn-icon btn-sm"
                              onClick={() => setSelectedEncomenda(encomenda)}
                              aria-label="Ver detalhes da encomenda"
                              title="Ver detalhes"
                            >
                              <Eye size={17} />
                            </button>
                            {hasCode && (
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={() => setSelectedEncomenda(encomenda)}
                              >
                                <Key size={15} />
                                Ver Código
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-border">
              {encomendas.map(encomenda => {
                const hasCode = temCodigoRecebimento(encomenda);
                const isCopied = copiedId === encomenda.id;
                return (
                  <div key={encomenda.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-mono text-sm font-semibold text-foreground truncate">
                          {encomenda.codigoRastreamento || 'Sem código de rastreio'}
                        </p>
                        <p className="text-xs text-muted-foreground tabular-nums mt-0.5">
                          Recebida em {formatDate(encomenda.recebidoEm, 'dd/MM/yyyy HH:mm')}
                        </p>
                      </div>
                      {getStatusBadge(encomenda.status)}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-mono bg-subtle border border-border text-foreground px-2.5 py-1 rounded-md">
                        <Building size={13} className="text-muted-foreground" />
                        Bloco {encomenda.bloco?.identificador} · Apto{' '}
                        {encomenda.apartamento?.numero}
                      </span>
                      <span className="badge badge-secondary tabular-nums">
                        {encomenda.quantidadeVolumes}{' '}
                        {encomenda.quantidadeVolumes === 1 ? 'volume' : 'volumes'}
                      </span>
                    </div>

                    {hasCode ? (
                      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg bg-primary-light border border-primary/20">
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-primary">Código de retirada</p>
                          <p className="font-mono text-base font-bold tracking-wider text-primary mt-0.5 break-all">
                            {encomenda.codigoRecebimento}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleCopyCodigo(encomenda)}
                            aria-label="Copiar código de retirada"
                          >
                            {isCopied ? <Check size={15} /> : <Copy size={15} />}
                            {isCopied ? 'Copiado' : 'Copiar'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => setSelectedEncomenda(encomenda)}
                          >
                            <Eye size={15} />
                            Abrir
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="badge badge-warning">Aguardando código</span>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setSelectedEncomenda(encomenda)}
                        >
                          <Eye size={15} />
                          Ver detalhes
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Paginação */}
            {totalPages > 1 && (
              <div className="card-footer flex items-center justify-between">
                <p className="text-xs sm:text-sm text-muted-foreground tabular-nums">
                  Mostrando {(page - 1) * limit + 1} a {Math.min(page * limit, total)} de {total}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    disabled={page === 1}
                    aria-label="Página anterior"
                  >
                    <ChevronLeft size={16} />
                    <span className="hidden sm:inline">Anterior</span>
                  </button>
                  <span className="text-xs font-medium text-muted-foreground tabular-nums px-2">
                    {page} / {totalPages}
                  </span>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                    disabled={page === totalPages}
                    aria-label="Próxima página"
                  >
                    <span className="hidden sm:inline">Próxima</span>
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Modal de detalhes */}
      {selectedEncomenda && (
        <EncomendaModal
          encomenda={selectedEncomenda}
          onClose={() => setSelectedEncomenda(null)}
        />
      )}
    </div>
  );
}
