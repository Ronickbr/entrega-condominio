import { useEffect, useId, useRef, useState } from 'react';
import { X, Camera, AlertCircle, ZoomIn, ZoomOut, Focus } from 'lucide-react';
import type { Html5Qrcode } from 'html5-qrcode';

interface BarcodeScannerProps {
  onDetected: (code: string) => void;
  onClose: () => void;
}

function cameraError(error: unknown): string {
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    return 'Para usar a câmera no celular, acesse o sistema por HTTPS. Um endereço IP com HTTP não permite acesso à câmera.';
  }
  const name = typeof error === 'object' && error !== null && 'name' in error ? String(error.name) : '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
    return 'Permita o acesso à câmera nas configurações do navegador e tente novamente.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') return 'Nenhuma câmera foi encontrada neste dispositivo.';
  if (name === 'NotReadableError' || name === 'TrackStartError') return 'Não foi possível abrir a câmera. Verifique se outro aplicativo está usando a câmera e tente novamente.';
  return 'Não foi possível iniciar a câmera. Verifique a permissão do navegador e tente novamente.';
}

export function BarcodeScanner({ onDetected, onClose }: BarcodeScannerProps) {
  const elementId = `barcode-scanner-${useId().replace(/:/g, '')}`;
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<'starting' | 'scanning' | 'stopping'>('starting');
  const [attempt, setAttempt] = useState(0);
  const [zoom, setZoom] = useState(1);
  const onDetectedRef = useRef(onDetected);
  const onCloseRef = useRef(onClose);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const videoContainerRef = useRef<HTMLDivElement>(null);
  onDetectedRef.current = onDetected;
  onCloseRef.current = onClose;

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeButtonRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); onCloseRef.current(); }
      if (event.key === 'Tab') {
        const buttons = dialogRef.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)');
        if (!buttons?.length) return;
        const first = buttons[0], last = buttons[buttons.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => { document.removeEventListener('keydown', onKeyDown); previous?.focus(); };
  }, []);

  // Aplicar zoom via CSS transform no container do vídeo
  useEffect(() => {
    if (videoContainerRef.current) {
      const video = videoContainerRef.current.querySelector('video');
      if (video) {
        video.style.transform = `scale(${zoom})`;
        video.style.transition = 'transform 0.2s ease-out';
      }
    }
  }, [zoom]);

  const handleZoomIn = () => setZoom(prev => Math.min(prev + 0.5, 4));
  const handleZoomOut = () => setZoom(prev => Math.max(prev - 0.5, 1));
  const handleResetZoom = () => setZoom(1);

  useEffect(() => {
    let disposed = false;
    let captured = false;
    let scanner: Html5Qrcode | undefined;
    let startPromise: Promise<null> | undefined;
    let stopPromise: Promise<void> | undefined;

    const stop = () => {
      if (!stopPromise) {
        stopPromise = (async () => {
          try { await startPromise; } catch { /* Camera was never started. */ }
          if (scanner?.isScanning) {
            try { await scanner.stop(); } catch { /* Device may already have stopped. */ }
          }
          try { scanner?.clear(); } catch { /* Nothing to clear if setup failed. */ }
        })();
      }
      return stopPromise;
    };

    setStatus('starting');
    setError(null);
    setZoom(1);
    // Deferring setup lets React StrictMode's initial cleanup complete first.
    const timer = window.setTimeout(async () => {
      try {
        if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) throw new Error('insecure-context');
        const { Html5Qrcode: Scanner, Html5QrcodeSupportedFormats: Format } = await import('html5-qrcode');
        if (disposed) return;
        scanner = new Scanner(elementId, {
          verbose: false,
          formatsToSupport: [Format.CODE_128, Format.CODE_39, Format.CODE_93, Format.ITF, Format.EAN_13, Format.EAN_8, Format.UPC_A, Format.UPC_E, Format.CODABAR, Format.QR_CODE, Format.DATA_MATRIX, Format.PDF_417],
        });
        startPromise = scanner.start(
          { facingMode: 'environment' },
          { fps: 15, qrbox: { width: 280, height: 160 }, aspectRatio: 1.75 },
          (decodedText) => {
            const code = decodedText.trim();
            if (captured || disposed || !code) return;
            captured = true;
            setStatus('stopping');
            void stop().then(() => { if (!disposed) onDetectedRef.current(code); });
          },
          () => { /* A frame without a code is normal while scanning. */ },
        );
        await startPromise;
        if (disposed) { await stop(); return; }
        if (!captured) setStatus('scanning');
      } catch (err) {
        if (!disposed) setError(cameraError(err));
        await stop();
      }
    }, 0);

    return () => { disposed = true; window.clearTimeout(timer); void stop(); };
  }, [attempt, elementId]);

  return (
    <div ref={dialogRef} className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="scanner-title" onClick={() => onCloseRef.current()}>
      <div className="modal max-w-lg overflow-hidden" onClick={event => event.stopPropagation()}>
        <div className="card-header flex items-center justify-between gap-3">
          <h2 id="scanner-title" className="text-base font-semibold text-foreground">Escanear etiqueta</h2>
          <button ref={closeButtonRef} type="button" className="btn btn-ghost btn-icon" onClick={() => onCloseRef.current()} aria-label="Fechar scanner"><X size={20} aria-hidden="true" /></button>
        </div>

        {/* Container da câmera com overlay de mira */}
        <div className="relative bg-black w-full overflow-hidden" ref={videoContainerRef}>
          <div id={elementId} aria-label="Visualização da câmera" />

          {/* Overlay de mira / guia visual */}
          {status === 'scanning' && !error && (
            <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
              {/* Área escura ao redor da mira */}
              <div className="absolute inset-0 bg-black/40" />
              {/* Mira central retangular (formato de etiqueta) */}
              <div className="relative w-[280px] h-[160px] border-2 border-white/90 rounded-lg shadow-[0_0_0_9999px_rgba(0,0,0,0.4)]">
                {/* Cantos destacados */}
                <div className="absolute top-0 left-0 w-6 h-6 border-t-4 border-l-4 border-success rounded-tl-md" />
                <div className="absolute top-0 right-0 w-6 h-6 border-t-4 border-r-4 border-success rounded-tr-md" />
                <div className="absolute bottom-0 left-0 w-6 h-6 border-b-4 border-l-4 border-success rounded-bl-md" />
                <div className="absolute bottom-0 right-0 w-6 h-6 border-b-4 border-r-4 border-success rounded-br-md" />
                {/* Linha de scan animada */}
                <div className="absolute left-2 right-2 h-0.5 bg-success/80 shadow-[0_0_8px_rgba(34,197,94,0.6)] animate-[scan_2s_ease-in-out_infinite]" />
                {/* Texto instrutivo dentro da mira */}
                <div className="absolute -bottom-10 left-0 right-0 text-center">
                  <p className="text-xs text-white/90 font-medium drop-shadow-md">
                    Alinhe o código de barras dentro da área
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Indicador de status no topo */}
          {status === 'scanning' && !error && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 bg-black/60 backdrop-blur-sm px-3 py-1.5 rounded-full flex items-center gap-2">
              <span className="w-2 h-2 bg-success rounded-full animate-pulse" />
              <span className="text-xs text-white font-medium">Buscando código...</span>
            </div>
          )}

          {/* Feedback de sucesso */}
          {status === 'stopping' && (
            <div className="absolute inset-0 bg-success/20 flex items-center justify-center pointer-events-none">
              <div className="bg-success text-white px-6 py-3 rounded-xl shadow-lg flex items-center gap-3 animate-bounce">
                <Focus size={24} />
                <span className="font-bold text-lg">Código detectado!</span>
              </div>
            </div>
          )}
        </div>

        {/* Controles de zoom e instruções */}
        <div className="p-4 bg-card space-y-3">
          {error ? (
            <>
              <p className="text-sm text-danger flex items-start justify-center gap-2"><AlertCircle size={18} className="shrink-0" aria-hidden="true" />{error}</p>
              <div className="flex flex-wrap justify-center gap-2">
                <button type="button" className="btn btn-secondary" onClick={() => onCloseRef.current()}>Digitar código manualmente</button>
                <button type="button" className="btn btn-primary" onClick={() => setAttempt(value => value + 1)}><Camera size={17} aria-hidden="true" />Tentar novamente</button>
              </div>
            </>
          ) : (
            <>
              {/* Controles de zoom */}
              {status === 'scanning' && (
                <div className="flex items-center justify-center gap-3 pb-2">
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    onClick={handleZoomOut}
                    disabled={zoom <= 1}
                    aria-label="Diminuir zoom"
                  >
                    <ZoomOut size={20} />
                  </button>
                  <div className="flex items-center gap-2 min-w-[80px] justify-center">
                    <span className="text-xs font-mono text-muted-foreground">{zoom.toFixed(1)}x</span>
                    {zoom > 1 && (
                      <button
                        type="button"
                        className="text-xs text-primary hover:underline"
                        onClick={handleResetZoom}
                      >
                        Resetar
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    onClick={handleZoomIn}
                    disabled={zoom >= 4}
                    aria-label="Aumentar zoom"
                  >
                    <ZoomIn size={20} />
                  </button>
                </div>
              )}

              {/* Instruções contextuais */}
              <div className="text-center space-y-1">
                <p className="text-sm text-muted-foreground">
                  {status === 'starting' && 'Abrindo câmera. Se solicitado, permita o acesso.'}
                  {status === 'stopping' && 'Código identificado. Processando...'}
                  {status === 'scanning' && 'Aponte para o código de barras da etiqueta de envio'}
                </p>
                {status === 'scanning' && (
                  <p className="text-xs text-muted-foreground/70">
                    Dica: Mantenha a etiqueta plana e bem iluminada
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Estilo para animação da linha de scan */}
      <style>{`
        @keyframes scan {
          0%, 100% { top: 10%; opacity: 0.6; }
          50% { top: 85%; opacity: 1; }
        }
      `}</style>
    </div>
  );
}
