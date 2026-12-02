import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api } from '../lib/api';
import { useToast } from '../components/Toast';
import { useAuth } from '../contexts/AuthContext';
import { useLoading } from '../components/LoadingOverlay';
import {
  User,
  Mail,
  Lock,
  Key,
  Save,
  Eye,
  EyeOff,
  Bell,
  ShieldCheck,
  LogOut,
  Building2,
} from 'lucide-react';

const perfilSchema = z.object({
  nomeCompleto: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres'),
  email: z.string().email('Email inválido'),
});

const senhaSchema = z
  .object({
    senhaAtual: z.string().min(6, 'Senha atual é obrigatória'),
    novaSenha: z.string().min(8, 'Nova senha deve ter pelo menos 8 caracteres').refine(value => new TextEncoder().encode(value).length <= 72, 'Nova senha deve ter no máximo 72 bytes'),
    confirmarSenha: z.string(),
  })
  .refine(data => data.novaSenha === data.confirmarSenha, {
    message: 'Senhas não coincidem',
    path: ['confirmarSenha'],
  });

type PerfilForm = z.infer<typeof perfilSchema>;
type SenhaForm = z.infer<typeof senhaSchema>;

function getInitials(name?: string) {
  if (!name) return 'US';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const ROLE_BADGE: Record<string, string> = {
  ADMIN: 'badge-danger',
  SINDICO: 'badge-warning',
  PORTARIA: 'badge-info',
  MORADOR: 'badge-primary',
};

export function PerfilPage() {
  const { usuario, logout, refreshUser } = useAuth();
  const { showToast } = useToast();
  const { show: showLoading, hide: hideLoading } = useLoading();

  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const {
    register: registerPerfil,
    handleSubmit: handleSubmitPerfil,
    formState: { errors: errorsPerfil, isSubmitting: submittingPerfil },
  } = useForm<PerfilForm>({
    resolver: zodResolver(perfilSchema),
    defaultValues: {
      nomeCompleto: usuario?.nomeCompleto || '',
      email: usuario?.email || '',
    },
  });

  const {
    register: registerSenha,
    handleSubmit: handleSubmitSenha,
    reset: resetSenha,
    formState: { errors: errorsSenha, isSubmitting: submittingSenha },
  } = useForm<SenhaForm>({
    resolver: zodResolver(senhaSchema),
  });

  const onSubmitPerfil = async (data: PerfilForm) => {
    try {
      showLoading('Atualizando perfil...');
      await api.put('/auth/me', data);
      await refreshUser();
      showToast('success', 'Perfil atualizado com sucesso!');
    } catch (error: any) {
      const msg = error.response?.data?.message || 'Erro ao atualizar perfil';
      showToast('error', 'Erro', msg);
    } finally {
      hideLoading();
    }
  };

  const onSubmitSenha = async (data: SenhaForm) => {
    try {
      showLoading('Alterando senha...');
      await api.put('/auth/me/senha', {
        senhaAtual: data.senhaAtual,
        novaSenha: data.novaSenha,
      });
      showToast('success', 'Senha alterada com sucesso!', 'Entre novamente para continuar.');
      resetSenha();
      await logout();
    } catch (error: any) {
      const msg = error.response?.data?.message || 'Erro ao alterar senha';
      showToast('error', 'Erro', msg);
    } finally {
      hideLoading();
    }
  };

  const handleLogout = async () => {
    if (confirm('Tem certeza que deseja sair?')) {
      try { await logout(); } catch { showToast('error', 'Não foi possível encerrar a sessão', 'Verifique a conexão e tente novamente.'); }
    }
  };

  const roleBadgeClass = (usuario?.papel && ROLE_BADGE[usuario.papel]) || 'badge-primary';

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-foreground">Meu Perfil</h1>
        <p className="text-small mt-1">
          Gerencie seus dados pessoais, senha de acesso e notificações da conta
        </p>
      </div>

      {/* Resumo da conta */}
      <div className="card">
        <div className="card-body flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-primary-light text-primary flex items-center justify-center font-semibold text-xl shrink-0">
            {getInitials(usuario?.nomeCompleto)}
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-lg font-semibold text-foreground truncate">
              {usuario?.nomeCompleto}
            </h2>
            <p className="text-small truncate">{usuario?.email}</p>
            <div className="flex flex-wrap items-center gap-2 mt-2.5">
              <span className={`badge ${roleBadgeClass}`}>{usuario?.papel}</span>
              {usuario?.condominioId && (
                <span className="badge badge-secondary">
                  <Building2 size={12} />
                  Condomínio associado
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Seção 1: Dados Pessoais */}
      <section className="card" aria-labelledby="perfil-dados-title">
        <div className="card-header flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-subtle border border-border flex items-center justify-center text-muted-foreground shrink-0">
            <User size={18} />
          </div>
          <div>
            <h3 id="perfil-dados-title" className="text-base font-semibold text-foreground">
              Dados Pessoais
            </h3>
            <p className="text-xs text-muted-foreground">
              Informações de identificação usadas no sistema e nos alertas
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmitPerfil(onSubmitPerfil)} noValidate>
          <div className="card-body space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="form-group">
                <label htmlFor="perfil-nome" className="form-label flex items-center gap-2">
                  <User size={15} className="text-muted-foreground" />
                  Nome Completo
                </label>
                <input
                  id="perfil-nome"
                  {...registerPerfil('nomeCompleto')}
                  className="form-input"
                  disabled={submittingPerfil}
                />
                {errorsPerfil.nomeCompleto && (
                  <p className="form-error">{errorsPerfil.nomeCompleto.message}</p>
                )}
              </div>

              <div className="form-group">
                <label htmlFor="perfil-email" className="form-label flex items-center gap-2">
                  <Mail size={15} className="text-muted-foreground" />
                  Email
                </label>
                <input
                  id="perfil-email"
                  {...registerPerfil('email')}
                  type="email"
                  className="form-input"
                  disabled={submittingPerfil}
                />
                {errorsPerfil.email && (
                  <p className="form-error">{errorsPerfil.email.message}</p>
                )}
              </div>
            </div>
          </div>

          <div className="card-footer">
            <button type="submit" className="btn btn-primary" disabled={submittingPerfil}>
              {submittingPerfil ? (
                <>
                  <span className="spinner" aria-hidden="true" />
                  Salvando...
                </>
              ) : (
                <>
                  <Save size={16} />
                  Salvar Alterações
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* Seção 2: Segurança e Senha */}
      <section className="card" aria-labelledby="perfil-seguranca-title">
        <div className="card-header flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-subtle border border-border flex items-center justify-center text-muted-foreground shrink-0">
            <ShieldCheck size={18} />
          </div>
          <div>
            <h3 id="perfil-seguranca-title" className="text-base font-semibold text-foreground">
              Segurança e Senha
            </h3>
            <p className="text-xs text-muted-foreground">
              Atualize sua senha periodicamente para manter sua conta protegida
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmitSenha(onSubmitSenha)} noValidate>
          <div className="card-body space-y-4">
            <div className="form-group">
              <label htmlFor="perfil-senha-atual" className="form-label flex items-center gap-2">
                <Lock size={15} className="text-muted-foreground" />
                Senha Atual
              </label>
              <div className="relative">
                <input
                  id="perfil-senha-atual"
                  {...registerSenha('senhaAtual')}
                  type={showCurrentPassword ? 'text' : 'password'}
                  className="form-input pr-11"
                  disabled={submittingSenha}
                />
                <button
                  type="button"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                  onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                  aria-label={showCurrentPassword ? 'Ocultar senha atual' : 'Mostrar senha atual'}
                >
                  {showCurrentPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {errorsSenha.senhaAtual && (
                <p className="form-error">{errorsSenha.senhaAtual.message}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="form-group">
                <label htmlFor="perfil-nova-senha" className="form-label flex items-center gap-2">
                  <Lock size={15} className="text-muted-foreground" />
                  Nova Senha
                </label>
                <div className="relative">
                  <input
                    id="perfil-nova-senha"
                    {...registerSenha('novaSenha')}
                    type={showNewPassword ? 'text' : 'password'}
                    className="form-input pr-11"
                    disabled={submittingSenha}
                  />
                  <button
                    type="button"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    aria-label={showNewPassword ? 'Ocultar nova senha' : 'Mostrar nova senha'}
                  >
                    {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                <p className="text-xs text-muted-foreground">Mínimo de 6 caracteres</p>
                {errorsSenha.novaSenha && (
                  <p className="form-error">{errorsSenha.novaSenha.message}</p>
                )}
              </div>

              <div className="form-group">
                <label
                  htmlFor="perfil-confirmar-senha"
                  className="form-label flex items-center gap-2"
                >
                  <Lock size={15} className="text-muted-foreground" />
                  Confirmar Nova Senha
                </label>
                <div className="relative">
                  <input
                    id="perfil-confirmar-senha"
                    {...registerSenha('confirmarSenha')}
                    type={showConfirmPassword ? 'text' : 'password'}
                    className="form-input pr-11"
                    disabled={submittingSenha}
                  />
                  <button
                    type="button"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    aria-label={
                      showConfirmPassword ? 'Ocultar confirmação de senha' : 'Mostrar confirmação de senha'
                    }
                  >
                    {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                {errorsSenha.confirmarSenha && (
                  <p className="form-error">{errorsSenha.confirmarSenha.message}</p>
                )}
              </div>
            </div>
          </div>

          <div className="card-footer">
            <button type="submit" className="btn btn-primary" disabled={submittingSenha}>
              {submittingSenha ? (
                <>
                  <span className="spinner" aria-hidden="true" />
                  Alterando...
                </>
              ) : (
                <>
                  <Key size={16} />
                  Alterar Senha
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* Seção 3: Notificações */}
      <section className="card" aria-labelledby="perfil-notificacoes-title">
        <div className="card-header flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-subtle border border-border flex items-center justify-center text-muted-foreground shrink-0">
            <Bell size={18} />
          </div>
          <div>
            <h3 id="perfil-notificacoes-title" className="text-base font-semibold text-foreground">
              Notificações de Encomendas
            </h3>
            <p className="text-xs text-muted-foreground">
              Como você é avisado quando um pacote chega na portaria
            </p>
          </div>
        </div>

        <div className="card-body">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg bg-subtle border border-border">
            <div className="space-y-0.5 min-w-0">
              <p className="text-sm font-medium text-foreground">Alertas de encomendas</p>
              <p className="text-xs text-muted-foreground">
                O envio de notificações ainda precisa ser configurado pela administração.
              </p>
            </div>
            <span className="badge badge-warning self-start sm:self-center shrink-0">Pendente</span>
          </div>
        </div>
      </section>

      {/* Seção 4: Sessão */}
      <section className="card border-danger/30" aria-labelledby="perfil-sessao-title">
        <div className="card-body flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 id="perfil-sessao-title" className="text-base font-semibold text-danger">
              Sair da conta
            </h3>
            <p className="text-small mt-0.5">
              Encerrar sua sessão atual neste dispositivo
            </p>
          </div>
          <button type="button" className="btn btn-danger shrink-0" onClick={handleLogout}>
            <LogOut size={16} />
            Sair
          </button>
        </div>
      </section>
    </div>
  );
}
