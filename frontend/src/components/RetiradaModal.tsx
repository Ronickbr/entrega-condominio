import { useState } from 'react';
import { format } from 'date-fns';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api, Encomenda } from '../lib/api';
import { useToast } from './Toast';
import { useLoading } from './LoadingOverlay';
import { SignaturePad } from './SignaturePad';
import { X, Package, MapPin, Building, Clock, PenTool, Check } from 'lucide-react';

const retiradaSchema = z.object({
  assinaturaDigital: z.string().min(1, 'Assinatura é obrigatória'),
});

type RetiradaForm = z.infer<typeof retiradaSchema>;

interface RetiradaModalProps {
  encomenda: Encomenda;
  onClose: () => void;
  onSuccess: () => void;
}

export function RetiradaModal({ encomenda, onClose, onSuccess }: RetiradaModalProps) {
  const { showToast } = useToast();
  const { show: showLoading, hide: hideLoading } = useLoading();
  const [submitting, setSubmitting] = useState(false);

  const {
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<RetiradaForm>({
    resolver: zodResolver(retiradaSchema),
  });

  const onSubmit = async (data: RetiradaForm) => {
    setSubmitting(true);
    try {
      showLoading('Registrando retirada...');
      await api.put(`/encomendas/${encomenda.id}/retirada`, {
        encomendaId: encomenda.id,
        retiradoPor: encomenda.moradorId || '',
        assinaturaDigital: data.assinaturaDigital,
      });
      onSuccess();
    } catch (error: any) {
      const msg = error.response?.data?.message || 'Erro ao registrar retirada';
      showToast('error', 'Erro', msg);
    } finally {
      hideLoading();
      setSubmitting(false);
    }
  };

  const handleSignatureChange = (signature: string) => {
    setValue('assinaturaDigital', signature, { shouldValidate: true });
  };

  const handleClearSignature = () => {
    setValue('assinaturaDigital', '');
  };

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="retirada-modal-title">
      <div className="modal max-w-lg" onClick={e => e.stopPropagation()}>
        <div className="card-header flex items-center justify-between gap-4">
          <div>
            <h2 id="retirada-modal-title" className="text-lg font-semibold text-foreground">
              Confirmar Retirada
            </h2>
            {encomenda.codigoRastreamento && (
              <p className="text-xs font-mono text-muted-foreground mt-0.5">
                #{encomenda.codigoRastreamento}
              </p>
            )}
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon shrink-0"
            onClick={onClose}
            disabled={submitting}
            aria-label="Fechar modal"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)}>
          <div className="card-body p-5 sm:p-6 space-y-5">
            {/* Resumo da encomenda */}
            <div className="rounded-xl bg-subtle border border-border p-4">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-xl bg-primary-light text-primary flex items-center justify-center shrink-0">
                  <Package size={22} aria-hidden="true" />
                </div>
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-foreground truncate">
                      {encomenda.morador?.nomeCompleto || 'Morador não cadastrado'}
                    </p>
                    <span className="badge badge-primary tabular-nums shrink-0">
                      {encomenda.quantidadeVolumes} volume{encomenda.quantidadeVolumes > 1 ? 's' : ''}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground flex items-center gap-1.5 font-mono">
                    <MapPin size={13} aria-hidden="true" />
                    Bloco {encomenda.bloco?.identificador} • Apto {encomenda.apartamento?.numero}
                  </p>
                  {encomenda.condominio?.nome && (
                    <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                      <Building size={13} aria-hidden="true" />
                      {encomenda.condominio.nome}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Área de assinatura */}
            <div className="form-group">
              <label className="form-label flex items-center gap-1.5">
                <PenTool size={15} className="text-primary" aria-hidden="true" />
                Assinatura do Morador
              </label>
              <p className="text-xs text-muted-foreground mb-1">
                Solicite ao morador que assine no quadro abaixo para confirmar o recebimento.
              </p>
              <SignaturePad
                value={undefined}
                onChange={handleSignatureChange}
                onClear={handleClearSignature}
                disabled={submitting}
                height={180}
              />
              {errors.assinaturaDigital && (
                <p className="form-error mt-1">{errors.assinaturaDigital.message}</p>
              )}
            </div>

            {/* Registro automático de data/hora */}
            <div className="rounded-lg bg-subtle border border-border px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Clock size={16} aria-hidden="true" />
                <span>Registro automático</span>
              </div>
              <span className="font-mono text-sm font-medium text-foreground tabular-nums">
                {format(new Date(), 'dd/MM/yyyy HH:mm:ss')}
              </span>
            </div>
          </div>

          <div className="card-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={submitting}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <span className="spinner" />
                  Registrando...
                </>
              ) : (
                <>
                  <Check size={18} aria-hidden="true" />
                  Confirmar Retirada
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
