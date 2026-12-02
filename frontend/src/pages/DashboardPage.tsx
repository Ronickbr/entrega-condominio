import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { formatDate } from '../lib/date';
import { api, ResumoDashboard } from '../lib/api';
import { useToast } from '../components/Toast';
import { useAuth } from '../contexts/AuthContext';
import {
  Package,
  PackageCheck,
  PackageSearch,
  Truck,
  AlertTriangle,
  Users,
  Settings,
  Download,
  Bell,
  ArrowUpRight,
  CheckCircle2,
} from 'lucide-react';

const STATUS_CONFIG = {
  RECEBIDA: { label: 'Recebidas', icon: PackageSearch, color: 'text-primary', bg: 'bg-primary-light' },
  NOTIFICADA: { label: 'Notificadas', icon: Bell, color: 'text-warning', bg: 'bg-warning-light' },
  RETIRADA: { label: 'Retiradas', icon: PackageCheck, color: 'text-success', bg: 'bg-success-light' },
  DEVOLVIDA: { label: 'Devolvidas', icon: Truck, color: 'text-muted-foreground', bg: 'bg-muted' },
  EXTRAVIADA: { label: 'Extraviadas', icon: AlertTriangle, color: 'text-danger', bg: 'bg-danger-light' },
};

export function DashboardPage() {
  const { showToast } = useToast();
  const { usuario } = useAuth();

  const [resumo, setResumo] = useState<ResumoDashboard>({
    RECEBIDA: 0, NOTIFICADA: 0, RETIRADA: 0, DEVOLVIDA: 0, EXTRAVIADA: 0, total: 0,
  });
  const [periodo] = useState<'today' | 'week' | 'month'>('week');
  const [encomendasPendentes, setEncomendasPendentes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    carregarDashboard();
  }, [periodo]);

  const carregarDashboard = async () => {
    setLoading(true);
    try {
      const condominioId = usuario?.condominioId;
      const [resumoResponse, pendentesResponse] = await Promise.all([
        api.get<ResumoDashboard>(`/encomendas/resumo/dashboard${condominioId ? `?condominioId=${condominioId}` : ''}`),
        api.get(`/encomendas/pendentes/listar${condominioId ? `?condominioId=${condominioId}&diasMinimos=3` : ''}`),
      ]);
      setResumo(resumoResponse.data);
      setEncomendasPendentes(pendentesResponse.data);
    } catch {
      showToast('error', 'Erro ao carregar dashboard');
    } finally {
      setLoading(false);
    }
  };

  const cards = [
    { key: 'RECEBIDA', label: 'Recebidas', icon: PackageSearch, color: 'text-primary', bg: 'bg-primary-light' },
    { key: 'NOTIFICADA', label: 'Notificadas', icon: Bell, color: 'text-warning', bg: 'bg-warning-light' },
    { key: 'RETIRADA', label: 'Retiradas', icon: PackageCheck, color: 'text-success', bg: 'bg-success-light' },
    { key: 'DEVOLVIDA', label: 'Devolvidas', icon: Truck, color: 'text-muted-foreground', bg: 'bg-muted' },
    { key: 'EXTRAVIADA', label: 'Extraviadas', icon: AlertTriangle, color: 'text-danger', bg: 'bg-danger-light' },
    { key: 'total', label: 'Total', icon: Package, color: 'text-primary', bg: 'bg-primary-light' },
  ];

  const taxaRetirada = resumo.total > 0
    ? Math.round((resumo.RETIRADA / resumo.total) * 100)
    : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-foreground">
            Dashboard
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Visão geral das encomendas e movimentação do condomínio
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button type="button" className="btn btn-secondary" disabled={loading}>
            <Download size={16} aria-hidden="true" />
            Relatório
          </button>
          <Link to="/portaria" className="btn btn-primary">
            <PackageSearch size={16} aria-hidden="true" />
            Nova Encomenda
          </Link>
        </div>
      </div>

      {/* Cards de resumo (KPIs) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {loading
          ? cards.map(card => (
              <div key={card.key} className="card p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="skeleton h-4 w-16" />
                  <div className="skeleton h-9 w-9 rounded-lg" />
                </div>
                <div className="skeleton h-8 w-12" />
              </div>
            ))
          : cards.map(card => {
              const count = resumo[card.key as keyof ResumoDashboard];
              const config = STATUS_CONFIG[card.key as keyof typeof STATUS_CONFIG];
              const Icon = config?.icon || card.icon;

              return (
                <div key={card.key} className="card">
                  <div className="card-body p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-muted-foreground truncate">
                        {config?.label || card.label}
                      </span>
                      <div className={`w-9 h-9 rounded-lg ${config?.bg || card.bg} flex items-center justify-center shrink-0`}>
                        <Icon size={18} className={config?.color || card.color} aria-hidden="true" />
                      </div>
                    </div>
                    <p className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground tabular-nums">
                      {count}
                    </p>
                  </div>
                </div>
              );
            })}
      </div>

      {/* Resumo de eficiência */}
      {!loading && (
        <div className="card">
          <div className="card-body p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-success-light text-success flex items-center justify-center shrink-0">
                <CheckCircle2 size={20} aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">
                  Taxa de retirada concluída
                </p>
                <p className="text-xs text-muted-foreground">
                  {resumo.RETIRADA} de {resumo.total} encomendas já entregues aos moradores
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 min-w-[180px]">
              <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full rounded-full bg-primary-solid transition-all duration-300"
                  style={{ width: `${taxaRetirada}%` }}
                />
              </div>
              <span className="text-sm font-bold text-foreground tabular-nums w-11 text-right">
                {taxaRetirada}%
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Encomendas pendentes há mais de 3 dias */}
      {loading ? (
        <div className="card p-5 space-y-3">
          <div className="skeleton h-5 w-48" />
          <div className="skeleton h-10 w-full" />
          <div className="skeleton h-10 w-full" />
        </div>
      ) : encomendasPendentes.length > 0 ? (
        <div className="card overflow-hidden border-warning/40">
          <div className="card-header flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
              <AlertTriangle size={18} className="text-warning shrink-0" aria-hidden="true" />
              Encomendas Pendentes (&gt; 3 dias)
            </h2>
            <span className="badge badge-warning tabular-nums">
              {encomendasPendentes.length}
            </span>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden divide-y divide-border">
            {encomendasPendentes.slice(0, 10).map((enc: any) => (
              <div key={enc.id} className="p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-semibold text-foreground">
                    {enc.codigoRastreamento || 'Sem código'}
                  </span>
                  <span className="badge badge-warning tabular-nums">
                    {enc.diasPendente} dias
                  </span>
                </div>
                <p className="text-sm font-medium text-foreground">
                  {enc.morador?.nomeCompleto || 'Não cadastrado'}
                </p>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span className="font-mono">
                    Bloco {enc.bloco?.identificador} • Apto {enc.apartamento?.numero}
                  </span>
                  <span className="tabular-nums">
                    {enc.quantidadeVolumes} vol. • {formatDate(enc.recebidoEm, 'dd/MM/yyyy')}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Morador</th>
                  <th>Unidade</th>
                  <th>Volumes</th>
                  <th>Recebida em</th>
                  <th>Pendente</th>
                </tr>
              </thead>
              <tbody>
                {encomendasPendentes.slice(0, 10).map((enc: any) => (
                  <tr key={enc.id}>
                    <td className="font-mono text-sm font-medium text-foreground">
                      {enc.codigoRastreamento || '—'}
                    </td>
                    <td className="text-foreground">
                      {enc.morador?.nomeCompleto || 'Não cadastrado'}
                    </td>
                    <td className="font-mono text-xs text-foreground">
                      Bloco {enc.bloco?.identificador} • Apto {enc.apartamento?.numero}
                    </td>
                    <td>
                      <span className="badge badge-secondary tabular-nums">
                        {enc.quantidadeVolumes}
                      </span>
                    </td>
                    <td className="text-xs text-muted-foreground tabular-nums">
                      {formatDate(enc.recebidoEm, 'dd/MM/yyyy')}
                    </td>
                    <td>
                      <span className="badge badge-warning tabular-nums">
                        {enc.diasPendente} dias
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {encomendasPendentes.length > 10 && (
            <div className="card-footer">
              <Link to="/encomendas" className="btn btn-ghost btn-sm">
                Ver todas as {encomendasPendentes.length} encomendas pendentes
                <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </div>
          )}
        </div>
      ) : (
        <div className="card">
          <div className="empty-state py-10">
            <div className="w-12 h-12 rounded-2xl bg-success-light text-success flex items-center justify-center">
              <CheckCircle2 size={24} aria-hidden="true" />
            </div>
            <p className="empty-state-title">Nenhuma encomenda atrasada</p>
            <p className="text-sm text-muted-foreground mt-1">
              Não há encomendas aguardando retirada há mais de 3 dias.
            </p>
          </div>
        </div>
      )}

      {/* Ações rápidas */}
      <div className="card">
        <div className="card-header">
          <h2 className="text-base font-semibold text-foreground">Ações Rápidas</h2>
        </div>
        <div className="card-body p-4 sm:p-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <Link
              to="/portaria"
              className="group flex items-center gap-3 p-4 rounded-xl bg-subtle border border-border hover:border-border-hover transition-colors min-h-[44px]"
            >
              <div className="w-10 h-10 rounded-lg bg-primary-light text-primary flex items-center justify-center shrink-0">
                <PackageSearch size={20} aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-foreground">Nova Encomenda</p>
                <p className="text-xs text-muted-foreground truncate">Registrar chegada</p>
              </div>
              <ArrowUpRight size={16} className="text-muted-foreground group-hover:text-foreground transition-colors" aria-hidden="true" />
            </Link>

            <Link
              to="/encomendas"
              className="group flex items-center gap-3 p-4 rounded-xl bg-subtle border border-border hover:border-border-hover transition-colors min-h-[44px]"
            >
              <div className="w-10 h-10 rounded-lg bg-info-light text-info flex items-center justify-center shrink-0">
                <Package size={20} aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-foreground">Ver Encomendas</p>
                <p className="text-xs text-muted-foreground truncate">Buscar e dar baixa</p>
              </div>
              <ArrowUpRight size={16} className="text-muted-foreground group-hover:text-foreground transition-colors" aria-hidden="true" />
            </Link>

            <Link
              to="/moradores"
              className="group flex items-center gap-3 p-4 rounded-xl bg-subtle border border-border hover:border-border-hover transition-colors min-h-[44px]"
            >
              <div className="w-10 h-10 rounded-lg bg-success-light text-success flex items-center justify-center shrink-0">
                <Users size={20} aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-foreground">Moradores</p>
                <p className="text-xs text-muted-foreground truncate">Gerenciar cadastros</p>
              </div>
              <ArrowUpRight size={16} className="text-muted-foreground group-hover:text-foreground transition-colors" aria-hidden="true" />
            </Link>

            <Link
              to="/perfil"
              className="group flex items-center gap-3 p-4 rounded-xl bg-subtle border border-border hover:border-border-hover transition-colors min-h-[44px]"
            >
              <div className="w-10 h-10 rounded-lg bg-muted text-muted-foreground flex items-center justify-center shrink-0">
                <Settings size={20} aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-foreground">Meu Perfil</p>
                <p className="text-xs text-muted-foreground truncate">Conta e preferências</p>
              </div>
              <ArrowUpRight size={16} className="text-muted-foreground group-hover:text-foreground transition-colors" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
