import { formatDate } from '../lib/date';
import {
  X,
  Package,
  MapPin,
  Clock,
  CheckCircle,
  Bell,
  Mail,
  Phone,
  MessageSquare,
  Key,
  Eye,
  EyeOff,
  Copy,
  UserCheck,
  PenTool,
} from 'lucide-react';
import { Encomenda, Notificacao } from '../lib/api';
import { useState } from 'react';
import { useToast } from './Toast';
import { useAuth } from '../contexts/AuthContext';

interface EncomendaModalProps {
  encomenda: Encomenda;
  onClose: () => void;
}

const STATUS_LABELS: Record<Encomenda['status'], string> = {
  RECEBIDA: 'Recebida na Portaria',
  NOTIFICADA: 'Morador Notificado',
  RETIRADA: 'Retirada pelo Morador',
  DEVOLVIDA: 'Devolvida ao Remetente',
  EXTRAVIADA: 'Extraviada',
};

const STATUS_COLORS: Record<Encomenda['status'], string> = {
  RECEBIDA: 'badge-primary',
  NOTIFICADA: 'badge-warning',
  RETIRADA: 'badge-success',
  DEVOLVIDA: 'badge-secondary',
  EXTRAVIADA: 'badge-danger',
};

const NOTIFICACAO_ICONS: Record<Notificacao['tipo'], typeof Bell> = {
  PUSH: Bell,
  EMAIL: Mail,
  SMS: Phone,
  WHATSAPP: MessageSquare,
};

const NOTIFICACAO_BADGES: Record<Notificacao['status'], string> = {
  ENVIADA: 'badge-success',
  FALHOU: 'badge-danger',
  LIDA: 'badge-primary',
  PENDENTE: 'badge-warning',
};

export function EncomendaModal({ encomenda, onClose }: EncomendaModalProps) {
  const { showToast } = useToast();
  const { usuario } = useAuth();
  const [showCodigo, setShowCodigo] = useState(false);
  const codigo = encomenda.codigoRecebimento;

  const canViewCodigo = usuario && ['PORTARIA', 'SINDICO', 'ADMIN', 'MORADOR'].includes(usuario.papel);
  const isStaff = usuario && ['PORTARIA', 'SINDICO', 'ADMIN'].includes(usuario.papel);
  const showCodigoSection = encomenda.codigoRecebimento || canViewCodigo;

  const handleCopyCodigo = async () => {
    if (codigo) {
      try {
        await navigator.clipboard.writeText(codigo);
        showToast('success', 'Copiado!', 'Código de recebimento copiado para a área de transferência');
      } catch {
        showToast('error', 'Não foi possível copiar o código');
      }
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="encomenda-modal-title">
      <div className="modal max-w-2xl" onClick={e => e.stopPropagation()}>
        <div className="card-header flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 id="encomenda-modal-title" className="text-lg font-semibold text-foreground">
              Detalhes da Encomenda
            </h2>
            {encomenda.codigoRastreamento && (
              <p className="text-xs font-mono text-muted-foreground mt-0.5 truncate">
                #{encomenda.codigoRastreamento}
              </p>
            )}
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon shrink-0"
            onClick={onClose}
            aria-label="Fechar modal"
          >
            <X size={20} />
          </button>
        </div>

        <div className="card-body p-5 sm:p-6 space-y-5">
          {/* Status e data de recebimento */}
          <div className="flex items-center justify-between flex-wrap gap-3 pb-4 border-b border-border">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className={`badge ${STATUS_COLORS[encomenda.status]} text-xs px-3 py-1`}>
                {STATUS_LABELS[encomenda.status]}
              </span>
              {encomenda.codigoRastreamento && (
                <span className="font-mono text-xs px-2.5 py-1 rounded-md bg-subtle border border-border text-foreground">
                  {encomenda.codigoRastreamento}
                </span>
              )}
            </div>
            <div className="text-left sm:text-right">
              <p className="text-xs text-muted-foreground">Recebida em</p>
              <p className="text-sm font-medium text-foreground tabular-nums">
                {formatDate(encomenda.recebidoEm, 'dd/MM/yyyy HH:mm')}
              </p>
            </div>
          </div>

          {/* Código de Recebimento */}
          {showCodigoSection && (
            <div className="bg-primary-light/50 border border-primary/25 rounded-xl p-4 space-y-3">
              <div className="flex items-center gap-2 text-primary font-semibold text-sm">
                <Key size={16} aria-hidden="true" />
                <h3>Código de Recebimento</h3>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {encomenda.codigoRecebimento
                  ? 'Código enviado pela transportadora ao destinatário. O entregador deve apresentar este código na portaria.'
                  : 'Nenhum código de recebimento cadastrado ainda.'}
              </p>
              {encomenda.codigoRecebimento ? (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-lg tracking-[0.2em] bg-card px-4 py-2 rounded-lg border border-border text-foreground select-all">
                      {showCodigo ? codigo : '••••••'}
                    </span>
                    <button
                      type="button"
                      className="btn btn-secondary btn-icon"
                      onClick={() => setShowCodigo(!showCodigo)}
                      aria-label={showCodigo ? 'Ocultar código' : 'Mostrar código'}
                    >
                      {showCodigo ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-icon"
                      onClick={handleCopyCodigo}
                      aria-label="Copiar código"
                    >
                      <Copy size={18} />
                    </button>
                  </div>
                  {encomenda.codigoRecebimentoRecebidoEm && (
                    <p className="text-xs text-muted-foreground tabular-nums">
                      Recebido em {formatDate(encomenda.codigoRecebimentoRecebidoEm, 'dd/MM/yyyy HH:mm')}
                    </p>
                  )}
                </div>
              ) : isStaff ? (
                <p className="text-xs text-muted-foreground">
                  Código não cadastrado. O porteiro pode adicionar ao registrar a encomenda.
                </p>
              ) : null}
            </div>
          )}

          {/* Informações principais */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl bg-subtle border border-border p-4 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Package size={15} aria-hidden="true" />
                Encomenda
              </h3>
              <dl className="space-y-2 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted-foreground">Volumes</dt>
                  <dd className="font-semibold text-foreground tabular-nums">
                    {encomenda.quantidadeVolumes}
                  </dd>
                </div>
                {encomenda.observacoes && (
                  <div className="pt-2 border-t border-border">
                    <dt className="text-xs text-muted-foreground mb-1">Observações</dt>
                    <dd className="text-sm text-foreground break-words">{encomenda.observacoes}</dd>
                  </div>
                )}
              </dl>
            </div>

            <div className="rounded-xl bg-subtle border border-border p-4 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <MapPin size={15} aria-hidden="true" />
                Localização
              </h3>
              <dl className="space-y-2 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted-foreground">Condomínio</dt>
                  <dd className="font-medium text-foreground truncate">{encomenda.condominio?.nome}</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted-foreground">Bloco</dt>
                  <dd className="font-mono font-semibold text-foreground">{encomenda.bloco?.identificador}</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted-foreground">Apartamento</dt>
                  <dd className="font-mono font-semibold text-foreground">{encomenda.apartamento?.numero}</dd>
                </div>
              </dl>
            </div>
          </div>

          {/* Morador */}
          {encomenda.morador && (
            <div className="bg-success-light/45 border border-success/25 rounded-xl p-4 space-y-3">
              <h3 className="text-sm font-semibold text-success flex items-center gap-2">
                <UserCheck size={16} aria-hidden="true" />
                Morador Cadastrado
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">Nome</p>
                  <p className="font-medium text-foreground truncate">{encomenda.morador.nomeCompleto}</p>
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">Email</p>
                  <p className="font-medium text-foreground truncate">{encomenda.morador.email || 'Não informado'}</p>
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">Telefone</p>
                  <p className="font-medium font-mono text-foreground truncate">{encomenda.morador.telefone || 'Não informado'}</p>
                </div>
              </div>
            </div>
          )}

          {/* Timeline */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <Clock size={15} aria-hidden="true" />
              Histórico
            </h3>
            <div className="relative pl-6 space-y-4 before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-px before:bg-border">
              <div className="relative flex items-start gap-3">
                <div className="absolute -left-6 w-6 h-6 rounded-full bg-primary-light text-primary flex items-center justify-center border border-card">
                  <Package size={13} aria-hidden="true" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground">Encomenda recebida na portaria</p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    Por porteiro • {formatDate(encomenda.recebidoEm, 'dd/MM/yyyy HH:mm')}
                  </p>
                </div>
              </div>

              {encomenda.notificadoEm && (
                <div className="relative flex items-start gap-3">
                  <div className="absolute -left-6 w-6 h-6 rounded-full bg-warning-light text-warning flex items-center justify-center border border-card">
                    <Bell size={13} aria-hidden="true" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground">Morador notificado</p>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {formatDate(encomenda.notificadoEm, 'dd/MM/yyyy HH:mm')}
                    </p>
                    {encomenda.codigoRecebimento && (
                      <p className="text-xs text-primary mt-1 font-medium">
                        Código de recebimento incluído na notificação
                      </p>
                    )}
                  </div>
                </div>
              )}

              {encomenda.retiradoEm && (
                <div className="relative flex items-start gap-3">
                  <div className="absolute -left-6 w-6 h-6 rounded-full bg-success-light text-success flex items-center justify-center border border-card">
                    <CheckCircle size={13} aria-hidden="true" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground">Encomenda retirada pelo morador</p>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {formatDate(encomenda.retiradoEm, 'dd/MM/yyyy HH:mm')}
                    </p>
                    {encomenda.assinaturaDigital && (
                      <p className="text-xs text-success mt-1 font-medium">
                        Assinatura digital registrada
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Notificações */}
          {encomenda.notificacoes && encomenda.notificacoes.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Bell size={15} aria-hidden="true" />
                Notificações Enviadas
              </h3>
              <div className="space-y-2">
                {encomenda.notificacoes.map(notif => {
                  const NotifIcon = NOTIFICACAO_ICONS[notif.tipo];
                  return (
                    <div
                      key={notif.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-lg bg-subtle border border-border"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-lg bg-card border border-border flex items-center justify-center shrink-0 text-muted-foreground">
                          <NotifIcon size={16} aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-sm text-foreground truncate">
                            {notif.tipo} — {notif.titulo || 'Sem título'}
                          </p>
                          <p className="text-xs text-muted-foreground tabular-nums">
                            {notif.enviadoEm ? formatDate(notif.enviadoEm, 'dd/MM/yyyy HH:mm') : 'Pendente'}
                          </p>
                        </div>
                      </div>
                      <span className={`badge ${NOTIFICACAO_BADGES[notif.status]} shrink-0`}>
                        {notif.status}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Assinatura */}
          {encomenda.assinaturaDigital && (
            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <PenTool size={15} aria-hidden="true" />
                Assinatura Digital
              </h3>
              <div className="rounded-xl border border-border bg-white p-3 flex items-center justify-center">
                <img
                  src={encomenda.assinaturaDigital}
                  alt="Assinatura do morador"
                  className="max-w-full max-h-40 h-auto object-contain"
                />
              </div>
            </div>
          )}
        </div>

        <div className="card-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
