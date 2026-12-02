import { useState, useEffect, useRef } from 'react';
import { z } from 'zod';
import { api, Morador, PaginatedResponse } from '../lib/api';
import { useToast } from '../components/Toast';
import { useLoading } from '../components/LoadingOverlay';
import { useAuth } from '../contexts/AuthContext';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import {
  Users,
  Search,
  Plus,
  Edit,
  Trash2,
  Mail,
  Phone,
  Building,
  Bell,
  MessageSquare,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import { MoradorModal } from '../components/MoradorModal';

const moradorSchema = z.object({
  apartamentoId: z.string().uuid('Selecione um apartamento'),
  nomeCompleto: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres'),
  email: z.string().email('Email inválido').optional().or(z.literal('')),
  telefone: z.string().optional().or(z.literal('')),
  preferenciaNotificacao: z.enum(['PUSH', 'EMAIL', 'SMS', 'WHATSAPP']).default('PUSH'),
});

type MoradorForm = z.infer<typeof moradorSchema>;
type StatusFilter = 'TODOS' | 'ATIVOS' | 'INATIVOS';

const NOTIFICACAO_LABELS: Record<string, { label: string; icon: typeof Bell }> = {
  PUSH: { label: 'Push', icon: Bell },
  EMAIL: { label: 'Email', icon: Mail },
  SMS: { label: 'SMS', icon: Phone },
  WHATSAPP: { label: 'WhatsApp', icon: MessageSquare },
};

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function MoradoresPage() {
  const { showToast } = useToast();
  const { show: showLoading, hide: hideLoading } = useLoading();
  const { hasPapel } = useAuth();

  const [moradores, setMoradores] = useState<Morador[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const requestVersion = useRef(0);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('TODOS');
  const [selectedMorador, setSelectedMorador] = useState<Morador | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(false);

  const totalPages = Math.ceil(total / limit);
  const canManage = hasPapel('SINDICO', 'ADMIN');

  const carregarMoradores = async () => {
    const version = ++requestVersion.current;
    setLoading(true);
    setLoadError(false);
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
      });

      if (debouncedSearch) {
        params.append('search', debouncedSearch);
      }
      if (statusFilter !== 'TODOS') params.append('ativo', statusFilter === 'ATIVOS' ? 'true' : 'false');

      const response = await api.get<PaginatedResponse<Morador>>(`/moradores?${params}`);
      if (version !== requestVersion.current) return;
      setMoradores(response.data.items);
      setTotal(response.data.total);
    } catch {
      if (version === requestVersion.current) { setLoadError(true); showToast('error', 'Erro ao carregar moradores'); }
    } finally {
      if (version === requestVersion.current) setLoading(false);
    }
  };

  useEffect(() => {
    carregarMoradores();
    return () => { requestVersion.current++; };
  }, [page, debouncedSearch, statusFilter]);

  const filteredMoradores = moradores;

  const handleDelete = async (id: string) => {
    if (!confirm('Tem certeza que deseja desativar este morador?')) return;

    try {
      showLoading('Desativando morador...');
      await api.delete(`/moradores/${id}`);
      showToast('success', 'Morador desativado');
      carregarMoradores();
    } catch {
      showToast('error', 'Erro ao desativar morador');
    } finally {
      hideLoading();
    }
  };

  const handleSave = async (data: MoradorForm) => {
    try {
      showLoading(editing ? 'Atualizando...' : 'Cadastrando...');

      const payload = {
        ...data,
        email: data.email || null,
        telefone: data.telefone || null,
      };

      if (editing && selectedMorador) {
        await api.put(`/moradores/${selectedMorador.id}`, payload);
        showToast('success', 'Morador atualizado!');
      } else {
        await api.post('/moradores', payload);
        showToast('success', 'Morador cadastrado!');
      }

      setShowModal(false);
      setSelectedMorador(null);
      setEditing(false);
      carregarMoradores();
    } catch (error: any) {
      const msg = error.response?.data?.message || 'Erro ao salvar morador';
      showToast('error', 'Erro', msg);
    } finally {
      hideLoading();
    }
  };

  const openCreateModal = () => {
    setSelectedMorador(null);
    setEditing(false);
    setShowModal(true);
  };

  const openEditModal = (morador: Morador) => {
    setSelectedMorador(morador);
    setEditing(true);
    setShowModal(true);
  };

  const renderNotifBadge = (pref: string) => {
    const info = NOTIFICACAO_LABELS[pref] || { label: pref, icon: Bell };
    const Icon = info.icon;
    return (
      <span className="badge badge-secondary">
        <Icon size={12} />
        {info.label}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-foreground">Moradores</h1>
            {!loading && total > 0 && (
              <span className="badge badge-secondary tabular-nums">{total}</span>
            )}
          </div>
          <p className="text-small mt-1">
            Gerencie os moradores cadastrados e seus canais de notificação
          </p>
        </div>
        {canManage && (
          <button className="btn btn-primary shrink-0" onClick={openCreateModal}>
            <Plus size={18} />
            Novo Morador
          </button>
        )}
      </div>

      {/* Busca e Filtros */}
      <div className="card">
        <div className="card-body p-4 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="form-group flex-1 max-w-md">
            <label htmlFor="moradores-search" className="form-label">
              Buscar morador
            </label>
            <div className="relative">
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
                size={18}
              />
              <input
                id="moradores-search"
                type="text"
                className="form-input pl-10 pr-10"
                placeholder="Nome, email, telefone ou apartamento..."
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

          <div className="flex flex-wrap items-center gap-1.5 bg-subtle p-1 rounded-lg border border-border self-start md:self-auto">
            {(
              [
                { key: 'TODOS', label: 'Todos' },
                { key: 'ATIVOS', label: 'Ativos' },
                { key: 'INATIVOS', label: 'Inativos' },
              ] as const
            ).map(tab => (
              <button
                key={tab.key}
                type="button"
                onClick={() => { setStatusFilter(tab.key); setPage(1); }}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors min-h-[34px] ${
                  statusFilter === tab.key
                    ? 'bg-card text-foreground shadow-sm border border-border'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Lista */}
      <div className="card overflow-hidden">
        {loading ? (
          <div className="card-body space-y-4">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div key={idx} className="flex items-center justify-between gap-4 py-2">
                <div className="flex items-center gap-3 flex-1">
                  <div className="skeleton w-10 h-10 rounded-full shrink-0" />
                  <div className="space-y-2 flex-1 max-w-xs">
                    <div className="skeleton h-4 w-3/4" />
                    <div className="skeleton h-3 w-1/2" />
                  </div>
                </div>
                <div className="hidden md:block skeleton h-6 w-28" />
                <div className="hidden md:block skeleton h-6 w-20" />
                <div className="skeleton h-8 w-20" />
              </div>
            ))}
          </div>
        ) : loadError ? (
          <div className="empty-state" role="alert"><p className="empty-state-title">Não foi possível carregar os moradores</p><p className="text-sm mt-2">Verifique a conexão e tente novamente.</p><button type="button" className="btn btn-secondary mt-4" onClick={carregarMoradores}>Tentar novamente</button></div>
        ) : filteredMoradores.length === 0 ? (
          <div className="card-body">
            <div className="empty-state">
              <div className="w-14 h-14 rounded-2xl bg-subtle border border-border flex items-center justify-center text-muted-foreground">
                <Users size={28} />
              </div>
              <p className="empty-state-title">Nenhum morador encontrado</p>
              <p className="text-small mt-1 max-w-sm">
                {search || statusFilter !== 'TODOS'
                  ? 'Nenhum morador corresponde aos filtros atuais. Tente limpar a busca ou alterar o filtro.'
                  : 'Cadastre o primeiro morador para começar a gerenciar notificações de encomendas.'}
              </p>
              <div className="flex items-center gap-3 mt-5">
                {(search || statusFilter !== 'TODOS') && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      setSearch('');
                      setStatusFilter('TODOS');
                      setPage(1);
                    }}
                  >
                    Limpar filtros
                  </button>
                )}
                {canManage && !search && statusFilter === 'TODOS' && (
                  <button type="button" className="btn btn-primary" onClick={openCreateModal}>
                    <Plus size={18} />
                    Cadastrar Morador
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>Morador</th>
                    <th>Unidade</th>
                    <th>Contato</th>
                    <th>Notificação</th>
                    <th>Status</th>
                    {canManage && <th className="text-right">Ações</th>}
                  </tr>
                </thead>
                <tbody>
                  {filteredMoradores.map(morador => (
                    <tr key={morador.id}>
                      <td>
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-primary-light text-primary rounded-full flex items-center justify-center font-semibold text-xs shrink-0">
                            {getInitials(morador.nomeCompleto)}
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium text-foreground truncate">
                              {morador.nomeCompleto}
                            </p>
                            {morador.apartamento?.bloco?.condominio?.nome && (
                              <p className="text-xs text-muted-foreground truncate">
                                {morador.apartamento.bloco.condominio.nome}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium bg-subtle border border-border text-foreground px-2.5 py-1 rounded-md">
                          <Building size={13} className="text-muted-foreground" />
                          Bloco {morador.apartamento?.bloco?.identificador} · Apto{' '}
                          {morador.apartamento?.numero}
                        </span>
                      </td>
                      <td>
                        <div className="space-y-1 text-xs text-muted-foreground">
                          {morador.email ? (
                            <div className="flex items-center gap-1.5">
                              <Mail size={13} className="shrink-0" />
                              <span className="truncate max-w-[200px]">{morador.email}</span>
                            </div>
                          ) : null}
                          {morador.telefone ? (
                            <div className="flex items-center gap-1.5 tabular-nums">
                              <Phone size={13} className="shrink-0" />
                              <span>{morador.telefone}</span>
                            </div>
                          ) : null}
                          {!morador.email && !morador.telefone && (
                            <span className="text-muted-foreground/70">—</span>
                          )}
                        </div>
                      </td>
                      <td>{renderNotifBadge(morador.preferenciaNotificacao)}</td>
                      <td>
                        <span
                          className={`badge ${
                            morador.ativo ? 'badge-success' : 'badge-secondary'
                          }`}
                        >
                          {morador.ativo ? 'Ativo' : 'Inativo'}
                        </span>
                      </td>
                      {canManage && (
                        <td className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              className="btn btn-ghost btn-icon btn-sm"
                              onClick={() => openEditModal(morador)}
                              aria-label={`Editar ${morador.nomeCompleto}`}
                              title="Editar morador"
                            >
                              <Edit size={16} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-icon btn-sm text-danger hover:bg-danger-light"
                              onClick={() => handleDelete(morador.id)}
                              aria-label={`Desativar ${morador.nomeCompleto}`}
                              title="Desativar morador"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-border">
              {filteredMoradores.map(morador => (
                <div key={morador.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 bg-primary-light text-primary rounded-full flex items-center justify-center font-semibold text-xs shrink-0">
                        {getInitials(morador.nomeCompleto)}
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-foreground truncate">
                          {morador.nomeCompleto}
                        </p>
                        <p className="text-xs font-mono text-muted-foreground mt-0.5">
                          Bloco {morador.apartamento?.bloco?.identificador} · Apto{' '}
                          {morador.apartamento?.numero}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`badge shrink-0 ${
                        morador.ativo ? 'badge-success' : 'badge-secondary'
                      }`}
                    >
                      {morador.ativo ? 'Ativo' : 'Inativo'}
                    </span>
                  </div>

                  {(morador.email || morador.telefone) && (
                    <div className="space-y-1 text-xs text-muted-foreground pl-[52px]">
                      {morador.email && (
                        <div className="flex items-center gap-1.5 truncate">
                          <Mail size={13} className="shrink-0" />
                          <span className="truncate">{morador.email}</span>
                        </div>
                      )}
                      {morador.telefone && (
                        <div className="flex items-center gap-1.5 tabular-nums">
                          <Phone size={13} className="shrink-0" />
                          <span>{morador.telefone}</span>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-1 pl-[52px]">
                    {renderNotifBadge(morador.preferenciaNotificacao)}
                    {canManage && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => openEditModal(morador)}
                          aria-label={`Editar ${morador.nomeCompleto}`}
                        >
                          <Edit size={15} />
                          Editar
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon btn-sm text-danger hover:bg-danger-light"
                          onClick={() => handleDelete(morador.id)}
                          aria-label={`Desativar ${morador.nomeCompleto}`}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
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

      {/* Modal */}
      {showModal && (
        <MoradorModal
          morador={selectedMorador}
          editing={editing}
          onClose={() => {
            setShowModal(false);
            setSelectedMorador(null);
            setEditing(false);
          }}
          onSave={handleSave}
        />
      )}
    </div>
  );
}
