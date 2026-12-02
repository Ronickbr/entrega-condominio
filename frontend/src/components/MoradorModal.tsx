import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api, Morador } from '../lib/api';
import { Apartamento } from '../types';
import { useToast } from '../components/Toast';
import { X, Save, Building, User, Mail, Phone, Bell } from 'lucide-react';

const moradorSchema = z.object({
  apartamentoId: z.string().uuid('Selecione um apartamento'),
  nomeCompleto: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres'),
  email: z.string().email('Email inválido').optional().or(z.literal('')),
  telefone: z.string().optional().or(z.literal('')),
  preferenciaNotificacao: z.enum(['PUSH', 'EMAIL', 'SMS', 'WHATSAPP']).default('PUSH'),
});

type MoradorForm = z.infer<typeof moradorSchema>;

interface MoradorModalProps {
  morador: Morador | null;
  editing: boolean;
  onClose: () => void;
  onSave: (data: MoradorForm) => void;
}

export function MoradorModal({ morador, editing, onClose, onSave }: MoradorModalProps) {
  const { showToast } = useToast();
  const [apartamentos, setApartamentos] = useState<Apartamento[]>([]);
  const [loadingApartamentos, setLoadingApartamentos] = useState(true);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof moradorSchema>, unknown, MoradorForm>({
    resolver: zodResolver(moradorSchema),
    defaultValues: {
      preferenciaNotificacao: 'PUSH',
    },
  });

  useEffect(() => {
    carregarApartamentos();
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSubmitting, onClose]);

  useEffect(() => {
    if (editing && morador) {
      reset({
        apartamentoId: morador.apartamento?.id || '',
        nomeCompleto: morador.nomeCompleto,
        email: morador.email || '',
        telefone: morador.telefone || '',
        preferenciaNotificacao:
          (morador.preferenciaNotificacao as MoradorForm['preferenciaNotificacao']) || 'PUSH',
      });
    } else {
      reset({ preferenciaNotificacao: 'PUSH' });
    }
  }, [editing, morador, reset]);

  const carregarApartamentos = async () => {
    try {
      const response = await api.get('/blocos/apartamentos/todos');
      setApartamentos(response.data);
    } catch {
      showToast('error', 'Erro ao carregar apartamentos');
    } finally {
      setLoadingApartamentos(false);
    }
  };

  return (
    <div
      className="modal-overlay"
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="morador-modal-title"
    >
      <div className="modal max-w-lg" onClick={e => e.stopPropagation()}>
        <div className="card-header flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-primary-light text-primary flex items-center justify-center shrink-0">
              <User size={20} />
            </div>
            <div className="min-w-0">
              <h2 id="morador-modal-title" className="text-lg font-semibold text-foreground truncate">
                {editing ? 'Editar Morador' : 'Novo Morador'}
              </h2>
              <p className="text-xs text-muted-foreground truncate">
                {editing
                  ? 'Atualize os dados de contato e preferência de alerta'
                  : 'Vincule o morador a uma unidade do condomínio'}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon shrink-0"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Fechar modal"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSave)} noValidate>
          <div className="card-body space-y-5">
            <div className="form-group">
              <label htmlFor="morador-apartamento" className="form-label flex items-center gap-2">
                <Building size={15} className="text-muted-foreground" />
                Apartamento <span className="text-danger">*</span>
              </label>
              {loadingApartamentos ? (
                <div className="skeleton h-11 w-full" aria-label="Carregando apartamentos" />
              ) : (
                <select
                  id="morador-apartamento"
                  {...register('apartamentoId')}
                  className="form-select"
                  disabled={editing || isSubmitting}
                >
                  <option value="">Selecione o apartamento</option>
                  {apartamentos.map(apto => (
                    <option key={apto.id} value={apto.id}>
                      {apto.bloco?.condominio?.nome} — Bloco {apto.bloco?.identificador} · Apto{' '}
                      {apto.numero}
                    </option>
                  ))}
                </select>
              )}
              {editing && (
                <p className="text-xs text-muted-foreground">
                  A unidade vinculada não pode ser alterada após o cadastro.
                </p>
              )}
              {errors.apartamentoId && (
                <p className="form-error">{errors.apartamentoId.message}</p>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="morador-nome" className="form-label flex items-center gap-2">
                <User size={15} className="text-muted-foreground" />
                Nome Completo <span className="text-danger">*</span>
              </label>
              <input
                id="morador-nome"
                {...register('nomeCompleto')}
                className="form-input"
                placeholder="Ex.: João da Silva"
                autoFocus={!editing}
                disabled={isSubmitting}
              />
              {errors.nomeCompleto && (
                <p className="form-error">{errors.nomeCompleto.message}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="form-group">
                <label htmlFor="morador-email" className="form-label flex items-center gap-2">
                  <Mail size={15} className="text-muted-foreground" />
                  Email
                </label>
                <input
                  id="morador-email"
                  {...register('email')}
                  type="email"
                  className="form-input"
                  placeholder="joao@email.com"
                  disabled={isSubmitting}
                />
                {errors.email && <p className="form-error">{errors.email.message}</p>}
              </div>

              <div className="form-group">
                <label htmlFor="morador-telefone" className="form-label flex items-center gap-2">
                  <Phone size={15} className="text-muted-foreground" />
                  Telefone / WhatsApp
                </label>
                <input
                  id="morador-telefone"
                  {...register('telefone')}
                  type="tel"
                  className="form-input tabular-nums"
                  placeholder="(11) 99999-9999"
                  disabled={isSubmitting}
                />
                {errors.telefone && <p className="form-error">{errors.telefone.message}</p>}
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="morador-notificacao" className="form-label flex items-center gap-2">
                <Bell size={15} className="text-muted-foreground" />
                Preferência de Notificação
              </label>
              <select
                id="morador-notificacao"
                {...register('preferenciaNotificacao')}
                className="form-select"
                disabled={isSubmitting}
              >
                <option value="PUSH">Push Notification (App)</option>
                <option value="EMAIL">Email</option>
                <option value="SMS">SMS</option>
                <option value="WHATSAPP">WhatsApp</option>
              </select>
              <p className="text-xs text-muted-foreground">
                Canal prioritário utilizado pela portaria para avisar sobre novas encomendas.
              </p>
            </div>
          </div>

          <div className="card-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <span className="spinner" aria-hidden="true" />
                  Salvando...
                </>
              ) : (
                <>
                  <Save size={16} />
                  {editing ? 'Atualizar' : 'Cadastrar'}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
