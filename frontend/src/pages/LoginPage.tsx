import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../components/Toast';
import { ThemeToggle } from '../components/ThemeToggle';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, Mail, Lock, Eye, EyeOff, ArrowRight } from 'lucide-react';
import { isAxiosError } from 'axios';

const loginSchema = z.object({
  email: z.string().email('Email inválido'),
  senha: z.string().min(6, 'Senha deve ter pelo menos 6 caracteres'),
});

type LoginForm = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      senha: '',
    },
  });

  const onSubmit = async (data: LoginForm) => {
    setLoading(true);
    try {
      await login(data.email, data.senha);
      showToast('success', 'Login realizado com sucesso!');
      navigate('/');
    } catch (error) {
      const status = isAxiosError(error) ? error.response?.status : undefined;
      const message = status === 401 ? 'Verifique suas credenciais e tente novamente.'
        : status === 429 ? 'Muitas tentativas. Aguarde um minuto e tente novamente.'
        : 'Não foi possível conectar ao sistema. Tente novamente em instantes.';
      showToast('error', 'Erro no login', message);
    } finally {
      setLoading(false);
    }
  };

  const preencherDemo = (email: string, senha: string) => {
    setValue('email', email, { shouldValidate: true });
    setValue('senha', senha, { shouldValidate: true });
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      {/* Top bar sutil com seletor de tema */}
      <div className="w-full flex justify-end p-4 sm:p-6">
        <ThemeToggle />
      </div>

      <main className="flex-1 flex items-center justify-center px-4 pb-12">
        <div className="w-full max-w-[420px] space-y-6">
          {/* Cabeçalho da marca */}
          <div className="text-center space-y-3">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-primary-light text-primary border border-primary/20 shadow-sm">
              <ShieldCheck size={28} aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground">
                Condomínio Encomendas
              </h1>
              <p className="text-sm text-muted-foreground mt-1">
                Controle ágil de portaria e entregas
              </p>
            </div>
          </div>

          {/* Card de login */}
          <div className="card">
            <div className="card-body p-6 sm:p-7 space-y-5">
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <div className="form-group">
                  <label htmlFor="login-email" className="form-label">
                    Email
                  </label>
                  <div className="relative">
                    <Mail
                      size={18}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="login-email"
                      {...register('email')}
                      type="email"
                      autoComplete="email"
                      className="form-input pl-10"
                      placeholder="portaria@condominio.com.br"
                      disabled={loading}
                    />
                  </div>
                  {errors.email && (
                    <p className="form-error">{errors.email.message}</p>
                  )}
                </div>

                <div className="form-group">
                  <label htmlFor="login-senha" className="form-label">
                    Senha
                  </label>
                  <div className="relative">
                    <Lock
                      size={18}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="login-senha"
                      {...register('senha')}
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      className="form-input pl-10 pr-11"
                      placeholder="••••••••"
                      disabled={loading}
                    />
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon btn-sm absolute right-1.5 top-1/2 -translate-y-1/2"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                      tabIndex={-1}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  {errors.senha && (
                    <p className="form-error">{errors.senha.message}</p>
                  )}
                </div>

                <button
                  type="submit"
                  className="btn btn-primary btn-lg w-full mt-2"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <span className="spinner" />
                      Entrando...
                    </>
                  ) : (
                    <>
                      Entrar no sistema
                      <ArrowRight size={18} aria-hidden="true" />
                    </>
                  )}
                </button>
              </form>

              {/* Acesso rápido de demonstração */}
              {import.meta.env.DEV && <div className="pt-4 border-t border-border space-y-2.5">
                <p className="text-xs font-medium text-muted-foreground text-center">
                  Acesso rápido de demonstração
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm text-xs justify-center"
                    onClick={() => preencherDemo('portaria@parquedasflores.com.br', 'portaria123')}
                    disabled={loading}
                  >
                    Porteiro
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm text-xs justify-center"
                    onClick={() => preencherDemo('sindico@parquedasflores.com.br', 'sindico123')}
                    disabled={loading}
                  >
                    Síndico
                  </button>
                </div>
                <div className="rounded-lg bg-subtle border border-border px-3 py-2 text-[11px] text-muted-foreground font-mono space-y-0.5">
                  <p className="truncate">portaria@parquedasflores.com.br / portaria123</p>
                  <p className="truncate">sindico@parquedasflores.com.br / sindico123</p>
                </div>
              </div>}
            </div>
          </div>

          <p className="text-center text-xs text-muted-foreground">
            Sistema de Gerenciamento de Encomendas para Condomínios
          </p>
        </div>
      </main>
    </div>
  );
}
