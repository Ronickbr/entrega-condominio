import { useState, useEffect, useRef } from 'react';
import { formatDate } from '../lib/date';
import { api, Encomenda, PaginatedResponse } from '../lib/api';
import { EncomendaStatus } from '../types';
import { useToast } from '../components/Toast';
import { useAuth } from '../contexts/AuthContext';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import {
  Search,
  Package,
  User,
  Eye,
  Truck,
  ChevronLeft,
  ChevronRight,
  Download,
  X,
} from 'lucide-react';
import { EncomendaModal } from '../components/EncomendaModal';
import { RetiradaModal } from '../components/RetiradaModal';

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

export function EncomendasPage() {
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
  const [showRetirada, setShowRetirada] = useState(false);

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

      if (usuario?.condominioId) {
        params.append('condominioId', usuario.condominioId);
      }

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

  const handleRetirada = (encomenda: Encomenda) => {
    setSelectedEncomenda(encomenda);
    setShowRetirada(true);
  };

  const handleRetiradaSuccess = async () => {
    setShowRetirada(false);
    setSelectedEncomenda(null);
    showToast('success', 'Retirada registrada!', 'Assinatura salva com sucesso');
    carregarEncomendas();
  };

  const toggleStatus = (status: EncomendaStatus) => {
    setStatusFilter(prev =>
      prev.includes(status) ? prev.filter(s => s !== status) : [...prev, status]
    );
    setPage(1);
  };

  const limparFiltros = () => {
    setSearch('');
    setStatusFilter([]);
    setPage(1);
  };

  const getStatusBadge = (status: EncomendaStatus) => (
    <span className={`badge ${STATUS_COLORS[status]}`}>{STATUS_LABELS[status]}</span>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-foreground">
            Encomendas
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Gerencie, filtre e registre retiradas de todas as encomendas
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" className="btn btn-secondary" disabled={loading}>
            <Download size={16} aria-hidden="true" />
            Exportar
          </button>
        </div>
      </div>

      {/* Busca e Filtros */}
      <div className="card">
        <div className="card-body p-4 sm:p-5 space-y-4">
          <div className="form-group">
            <label htmlFor="encomendas-search" className="form-label">
              Buscar encomenda
            </label>
            <div className="relative">
              <Search
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
                size={18}
                aria-hidden="true"
              />
              <input
                id="encomendas-search"
                type="text"
                className="form-input pl-10 pr-10"
                placeholder="Código de rastreio, morador, bloco ou apartamento..."
                value={search}
                onChange={e => { setSearch(e.target.value); setPage(1); }}
              />
              {search && (
                <button
                  type="button"
                  className="btn btn-ghost btn-icon btn-sm absolute right-1.5 top-1/2 -translate-y-1/2"
                  onClick={() => { setSearch(''); setPage(1); }}
                  aria-label="Limpar busca"
                >
                  <X size={16} />
                </button>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <span className="form-label block">Filtrar por status</span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => { setStatusFilter([]); setPage(1); }}
                className={`btn btn-sm min-h-[44px] sm:min-h-[38px] ${
                  statusFilter.length === 0
                    ? 'btn-primary'
                    : 'btn-secondary'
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
                    aria-pressed={active}
                    className={`btn btn-sm min-h-[44px] sm:min-h-[38px] ${
                      active
                        ? 'bg-primary-light text-primary border-primary/40 font-semibold'
                        : 'btn-secondary'
                    }`}
                  >
                    {STATUS_LABELS[status]}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Lista / Tabela */}
      <div className="card overflow-hidden">
        {loading ? (
          <div className="p-4 sm:p-6 space-y-3">
            {[1, 2, 3, 4, 5].map(i => (
              <div key={i} className="flex items-center justify-between gap-4 py-2">
                <div className="skeleton h-5 w-28" />
                <div className="skeleton h-5 flex-1 max-w-xs" />
                <div className="skeleton h-5 w-24 hidden sm:block" />
                <div className="skeleton h-6 w-20 rounded-full" />
              </div>
            ))}
          </div>
        ) : loadError ? (
          <div className="empty-state" role="alert"><p className="empty-state-title">Não foi possível carregar as encomendas</p><p className="text-sm mt-2">Verifique a conexão e tente novamente.</p><button type="button" className="btn btn-secondary mt-4" onClick={carregarEncomendas}>Tentar novamente</button></div>
        ) : encomendas.length === 0 ? (
          <div className="card-body">
            <div className="empty-state">
              <div className="w-14 h-14 rounded-2xl bg-subtle border border-border flex items-center justify-center text-muted-foreground">
                <Package size={28} aria-hidden="true" />
              </div>
              <p className="empty-state-title">Nenhuma encomenda encontrada</p>
              <p className="text-sm text-muted-foreground mt-1 max-w-sm">
                {search || statusFilter.length > 0
                  ? 'Nenhuma encomenda corresponde aos filtros aplicados.'
                  : 'As encomendas registradas na portaria aparecerão aqui.'}
              </p>
              {(search || statusFilter.length > 0) && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm mt-4"
                  onClick={limparFiltros}
                >
                  Limpar filtros
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-border">
              {encomendas.map(encomenda => {
                const podeRetirar = encomenda.status === 'RECEBIDA' || encomenda.status === 'NOTIFICADA';
                return (
                  <div key={encomenda.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-mono text-sm font-semibold text-foreground truncate">
                          {encomenda.codigoRastreamento || 'Sem código'}
                        </p>
                        <p className="text-sm font-medium text-foreground mt-0.5 truncate">
                          {encomenda.morador?.nomeCompleto || 'Morador não cadastrado'}
                        </p>
                      </div>
                      {getStatusBadge(encomenda.status)}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span className="font-mono">
                        Bloco {encomenda.bloco?.identificador} • Apto {encomenda.apartamento?.numero}
                      </span>
                      <span className="tabular-nums">
                        {encomenda.quantidadeVolumes} vol. • {formatDate(encomenda.recebidoEm, 'dd/MM/yy HH:mm')}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm flex-1 min-h-[44px]"
                        onClick={() => {
                          setShowRetirada(false);
                          setSelectedEncomenda(encomenda);
                        }}
                      >
                        <Eye size={16} aria-hidden="true" />
                        Detalhes
                      </button>
                      {podeRetirar && (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm flex-1 min-h-[44px]"
                          onClick={() => handleRetirada(encomenda)}
                        >
                          <Truck size={16} aria-hidden="true" />
                          Retirar
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>Código</th>
                    <th>Destinatário</th>
                    <th>Unidade</th>
                    <th>Volumes</th>
                    <th>Status</th>
                    <th>Recebida em</th>
                    <th className="text-right">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {encomendas.map(encomenda => (
                    <tr key={encomenda.id}>
                      <td className="font-mono text-sm font-medium text-foreground">
                        {encomenda.codigoRastreamento || '—'}
                      </td>
                      <td>
                        <div className="flex items-center gap-2 text-foreground">
                          <User size={15} className="text-muted-foreground shrink-0" aria-hidden="true" />
                          <span className="truncate max-w-[220px]">
                            {encomenda.morador?.nomeCompleto || 'Morador não cadastrado'}
                          </span>
                        </div>
                      </td>
                      <td className="font-mono text-xs text-foreground whitespace-nowrap">
                        Bloco {encomenda.bloco?.identificador} • Apto {encomenda.apartamento?.numero}
                      </td>
                      <td>
                        <span className="badge badge-secondary tabular-nums">
                          {encomenda.quantidadeVolumes}
                        </span>
                      </td>
                      <td>{getStatusBadge(encomenda.status)}</td>
                      <td className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                        {formatDate(encomenda.recebidoEm, 'dd/MM/yyyy HH:mm')}
                      </td>
                      <td className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            className="btn btn-ghost btn-icon btn-sm"
                            onClick={() => {
                              setShowRetirada(false);
                              setSelectedEncomenda(encomenda);
                            }}
                            aria-label="Ver detalhes"
                          >
                            <Eye size={17} />
                          </button>
                          {(encomenda.status === 'RECEBIDA' || encomenda.status === 'NOTIFICADA') && (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => handleRetirada(encomenda)}
                            >
                              <Truck size={15} aria-hidden="true" />
                              Retirar
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Paginação */}
            {totalPages > 1 && (
              <div className="card-footer flex-col sm:flex-row justify-between gap-3">
                <p className="text-xs text-muted-foreground tabular-nums">
                  Mostrando {((page - 1) * limit) + 1} a {Math.min(page * limit, total)} de {total}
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
                    Anterior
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
                    Próxima
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Modal de detalhes */}
      {selectedEncomenda && !showRetirada && (
        <EncomendaModal
          encomenda={selectedEncomenda}
          onClose={() => setSelectedEncomenda(null)}
        />
      )}

      {/* Modal de retirada */}
      {showRetirada && selectedEncomenda && (
        <RetiradaModal
          encomenda={selectedEncomenda}
          onClose={() => {
            setShowRetirada(false);
            setSelectedEncomenda(null);
          }}
          onSuccess={handleRetiradaSuccess}
        />
      )}
    </div>
  );
}
