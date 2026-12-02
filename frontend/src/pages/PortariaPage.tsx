import { lazy, Suspense, useState, useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api, Encomenda, ScanResponse } from '../lib/api';
import { useToast } from '../components/Toast';
import { useLoading } from '../components/LoadingOverlay';
import { useAuth } from '../contexts/AuthContext';
import {
  Package,
  ScanBarcode,
  UserCheck,
  Building,
  MapPin,
  RotateCcw,
  Save,
  FileText,
  Key,
  Layers,
} from 'lucide-react';

const BarcodeScanner = lazy(() => import('../components/BarcodeScanner').then(module => ({ default: module.BarcodeScanner })));

const encomendaSchema = z.object({
  codigoRastreamento: z.string().min(1, 'Código de rastreamento é obrigatório'),
  blocoId: z.string().uuid('Selecione um bloco'),
  apartamentoId: z.string().uuid('Selecione um apartamento'),
  quantidadeVolumes: z.coerce.number().int().positive().default(1),
  observacoes: z.string().optional(),
  codigoRecebimento: z.string().max(50).optional(),
});

type EncomendaForm = z.infer<typeof encomendaSchema>;

interface Bloco {
  id: string;
  identificador: string;
}

interface Apartamento {
  id: string;
  numero: string;
}

export function PortariaPage() {
  const { usuario } = useAuth();
  const { showToast } = useToast();
  const { show: showLoading, hide: hideLoading } = useLoading();
  const [blocos, setBlocos] = useState<Bloco[]>([]);
  const [apartamentos, setApartamentos] = useState<Apartamento[]>([]);
  const [apartamentosDoBloco, setApartamentosDoBloco] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [pendingApartamento, setPendingApartamento] = useState<{ blocoId: string; numero: string } | null>(null);
  const [duplicateCode, setDuplicateCode] = useState<string | null>(null);
  const [moradorInfo, setMoradorInfo] = useState<{ nome: string; bloco?: string; apartamento?: string; email?: string; telefone?: string } | null>(null);
  const apartmentRequest = useRef(0);
  const scanRequest = useRef(0);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof encomendaSchema>, unknown, EncomendaForm>({
    resolver: zodResolver(encomendaSchema),
    defaultValues: {
      quantidadeVolumes: 1,
    },
  });

  const blocoId = watch('blocoId');
  const codigoRastreamento = watch('codigoRastreamento');

  // Carregar blocos ao montar
  useEffect(() => {
    carregarBlocos();
  }, []);

  useEffect(() => {
    if (blocoId) {
      const version = ++apartmentRequest.current;
      setApartamentos([]);
      setApartamentosDoBloco(null);
      api.get<Apartamento[]>(`/blocos/${blocoId}/apartamentos`).then(response => {
        if (version === apartmentRequest.current) { setApartamentos(response.data); setApartamentosDoBloco(blocoId); }
      }).catch(() => {
        if (version === apartmentRequest.current) showToast('error', 'Erro ao carregar apartamentos');
      });
    } else {
      apartmentRequest.current++;
      setApartamentos([]);
      setApartamentosDoBloco(null);
      setValue('apartamentoId', '');
      setMoradorInfo(null);
    }
    return () => { apartmentRequest.current++; };
  }, [blocoId, setValue, showToast]);

  useEffect(() => {
    if (!pendingApartamento || pendingApartamento.blocoId !== blocoId || apartamentosDoBloco !== blocoId) return;
    const apartamento = apartamentos.find(item => item.numero === pendingApartamento.numero);
    if (apartamento) setValue('apartamentoId', apartamento.id, { shouldValidate: true });
    setPendingApartamento(null);
  }, [apartamentos, apartamentosDoBloco, blocoId, pendingApartamento, setValue]);

  const carregarBlocos = async () => {
    try {
      const response = await api.get('/blocos');
      setBlocos(response.data);
    } catch {
      showToast('error', 'Erro ao carregar blocos');
    }
  };

  const processarScan = async (codigoBarras: string) => {
    setScanning(false);
    const codigo = codigoBarras.trim();
    if (!codigo || codigo.length > 255) {
      showToast('error', 'Código inválido', 'Confira a etiqueta ou digite o código manualmente.');
      return;
    }
    setValue('codigoRastreamento', codigo, { shouldDirty: true, shouldValidate: true });
    setMoradorInfo(null);
    setPendingApartamento(null);
    setDuplicateCode(null);
    const version = ++scanRequest.current;
    if (!usuario?.condominioId) {
      showToast('success', 'Código lido', 'Selecione o bloco e o apartamento para continuar.');
      return;
    }
    try {
      showLoading('Processando código...');
      const response = await api.post<ScanResponse>('/encomendas/scan', {
        codigoBarras: codigo,
        condominioId: usuario.condominioId,
      });
      if (version !== scanRequest.current) return;
      const { encomenda, moradorEncontrado, mensagem } = response.data;
      if (encomenda?.id) {
        setDuplicateCode(codigo);
        showToast('warning', 'Código já registrado', mensagem);
        return;
      }
      if (encomenda) {
        const bloco = blocos.find(item => item.identificador === encomenda.bloco.identificador);
        if (bloco) {
          setPendingApartamento({ blocoId: bloco.id, numero: encomenda.apartamento.numero });
          setValue('blocoId', bloco.id, { shouldValidate: true });
        }
        if (moradorEncontrado && encomenda.morador) setMoradorInfo({
          nome: encomenda.morador.nomeCompleto,
          bloco: encomenda.bloco.identificador,
          apartamento: encomenda.apartamento.numero,
        });
      }
      showToast(encomenda ? 'success' : 'info', encomenda ? 'Etiqueta identificada' : 'Código lido', mensagem);
    } catch {
      if (version === scanRequest.current) showToast('warning', 'Código lido', 'Não foi possível consultar a etiqueta. Selecione o destino manualmente.');
    } finally {
      hideLoading();
    }
  };

  const onSubmit = async (data: EncomendaForm) => {
    if (duplicateCode && data.codigoRastreamento.trim() === duplicateCode) {
      showToast('error', 'Código já registrado', 'Confira a encomenda existente ou informe outro código.');
      return;
    }
    try {
      showLoading('Registrando encomenda...');
      await api.post<Encomenda>('/encomendas', data);
      showToast('success', 'Encomenda registrada!', 'Notificações aguardam configuração de envio.');
      reset({ quantidadeVolumes: 1 });
      setMoradorInfo(null);
    } catch (error: any) {
      const msg = error.response?.data?.message || 'Erro ao registrar encomenda';
      showToast('error', 'Erro', msg);
    } finally {
      hideLoading();
    }
  };

  const limparFormulario = () => {
    scanRequest.current++;
    reset({ quantidadeVolumes: 1 });
    setPendingApartamento(null);
    setDuplicateCode(null);
    setMoradorInfo(null);
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header da página */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-foreground">
            Nova Encomenda
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Registre rapidamente as encomendas que chegam na portaria
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={limparFormulario}
            disabled={isSubmitting}
          >
            <RotateCcw size={16} aria-hidden="true" />
            Limpar
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setScanning(true)}
            disabled={scanning || isSubmitting}
          >
            <ScanBarcode size={18} aria-hidden="true" />
            Escanear Etiqueta
          </button>
        </div>
      </div>

      {/* Info do morador encontrado */}
      {moradorInfo && (
        <div className="rounded-xl bg-success-light/50 border border-success/30 p-4 flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="w-11 h-11 bg-success-light text-success rounded-xl flex items-center justify-center shrink-0">
              <UserCheck size={22} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-success">Morador identificado</p>
              <p className="font-semibold text-foreground truncate">{moradorInfo.nome}</p>
              {moradorInfo.bloco && moradorInfo.apartamento && (
                <p className="text-xs text-muted-foreground">
                  <Building size={12} className="me-1" /> Bloco {moradorInfo.bloco} - Apartamento {moradorInfo.apartamento}
                </p>
              )}
            </div>
          </div>
          <span className="badge badge-success self-start sm:self-center">
                        Notificação pendente de envio
          </span>
        </div>
      )}

      {/* Formulário */}
      <form onSubmit={handleSubmit(onSubmit)} className="card">
        <div className="card-body p-5 sm:p-6 space-y-5">
          {/* Código e volumes */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="form-group md:col-span-2">
              <label htmlFor="codigoRastreamento" className="form-label flex items-center gap-1.5">
                <Package size={15} className="text-muted-foreground" aria-hidden="true" />
                Código de Rastreamento
              </label>
              <input
                id="codigoRastreamento"
                {...register('codigoRastreamento')}
                className="form-input font-mono"
                placeholder="Ex: BR123456789BR ou escaneie a etiqueta"
                disabled={isSubmitting}
                autoComplete="off"
              />
              {errors.codigoRastreamento && (
                <p className="form-error">{errors.codigoRastreamento.message}</p>
              )}
              {duplicateCode && codigoRastreamento?.trim() === duplicateCode && (
                <p className="form-error" role="alert">Este código já está registrado. Confira a encomenda existente antes de continuar.</p>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="quantidadeVolumes" className="form-label flex items-center gap-1.5">
                <Layers size={15} className="text-muted-foreground" aria-hidden="true" />
                Volumes
              </label>
              <input
                id="quantidadeVolumes"
                {...register('quantidadeVolumes')}
                type="number"
                min="1"
                className="form-input tabular-nums"
                disabled={isSubmitting}
              />
              {errors.quantidadeVolumes && (
                <p className="form-error">{errors.quantidadeVolumes.message}</p>
              )}
            </div>
          </div>

          {/* Bloco e Apartamento */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="form-group">
              <label htmlFor="blocoId" className="form-label flex items-center gap-1.5">
                <Building size={15} className="text-muted-foreground" aria-hidden="true" />
                Bloco
              </label>
              <select
                id="blocoId"
                {...register('blocoId')}
                className="form-select"
                disabled={isSubmitting}
              >
                <option value="">Selecione o bloco</option>
                {blocos.map(bloco => (
                  <option key={bloco.id} value={bloco.id}>
                    Bloco {bloco.identificador}
                  </option>
                ))}
              </select>
              {errors.blocoId && (
                <p className="form-error">{errors.blocoId.message}</p>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="apartamentoId" className="form-label flex items-center gap-1.5">
                <MapPin size={15} className="text-muted-foreground" aria-hidden="true" />
                Apartamento
              </label>
              <select
                id="apartamentoId"
                {...register('apartamentoId')}
                className="form-select"
                disabled={isSubmitting || apartamentos.length === 0}
              >
                <option value="">Selecione o apartamento</option>
                {apartamentos.map(apto => (
                  <option key={apto.id} value={apto.id}>
                    Apartamento {apto.numero}
                  </option>
                ))}
              </select>
              {apartamentos.length === 0 && !blocoId && (
                <p className="text-xs text-muted-foreground">Selecione um bloco primeiro</p>
              )}
              {errors.apartamentoId && (
                <p className="form-error">{errors.apartamentoId.message}</p>
              )}
            </div>
          </div>

          {/* Código de Recebimento (opcional) */}
          <div className="rounded-xl bg-subtle border border-border p-4 space-y-2.5">
            <label htmlFor="codigoRecebimento" className="form-label flex items-center gap-1.5">
              <Key size={15} className="text-primary" aria-hidden="true" />
              Código de Recebimento (opcional)
            </label>
            <p className="text-xs text-muted-foreground">
              Código enviado pela transportadora ao destinatário. Se o entregador informar o código, registre abaixo.
            </p>
            <input
              id="codigoRecebimento"
              {...register('codigoRecebimento')}
              className="form-input text-center text-base font-mono tracking-[0.18em]"
              placeholder="Ex: 1234 ou ABC123"
              disabled={isSubmitting}
              maxLength={50}
              autoComplete="off"
            />
          </div>

          {/* Observações */}
          <div className="form-group">
            <label htmlFor="observacoes" className="form-label flex items-center gap-1.5">
              <FileText size={15} className="text-muted-foreground" aria-hidden="true" />
              Observações (opcional)
            </label>
            <textarea
              id="observacoes"
              {...register('observacoes')}
              className="form-textarea"
              rows={3}
              placeholder="Detalhes adicionais sobre a embalagem, remetente ou local de guarda..."
              disabled={isSubmitting}
            />
          </div>
        </div>

        <div className="card-footer flex-col-reverse sm:flex-row">
          <button
            type="button"
            className="btn btn-secondary w-full sm:w-auto"
            onClick={limparFormulario}
            disabled={isSubmitting}
          >
            Limpar campos
          </button>
          <button
            type="submit"
            className="btn btn-primary btn-lg w-full sm:w-auto"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <span className="spinner" />
                Registrando...
              </>
            ) : (
              <>
                <Save size={18} aria-hidden="true" />
                Registrar Encomenda
              </>
            )}
          </button>
        </div>
      </form>

      {scanning && (
        <Suspense fallback={<div className="modal-overlay" role="status" aria-live="polite"><div className="card p-6">Preparando câmera...</div></div>}>
          <BarcodeScanner onDetected={processarScan} onClose={() => setScanning(false)} />
        </Suspense>
      )}
    </div>
  );
}
