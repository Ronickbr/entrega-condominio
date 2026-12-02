import { useRef, useEffect, useState, forwardRef } from 'react';
import { RotateCcw, PenTool } from 'lucide-react';

interface SignaturePadProps {
  value?: string;
  onChange: (signature: string) => void;
  onClear: () => void;
  disabled?: boolean;
  height?: number;
}

export const SignaturePad = forwardRef<HTMLCanvasElement, SignaturePadProps>(
  ({ value, onChange, onClear, disabled = false, height = 200 }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [isDrawing, setIsDrawing] = useState(false);
    const [hasSignature, setHasSignature] = useState(false);

    // Sync with external ref
    useEffect(() => {
      if (typeof ref === 'function') {
        ref(canvasRef.current);
      } else if (ref) {
        ref.current = canvasRef.current;
      }
    }, [ref]);

    // Load existing signature
    useEffect(() => {
      if (value && canvasRef.current) {
        const ctx = canvasRef.current.getContext('2d');
        if (ctx) {
          const img = new Image();
          img.onload = () => {
            ctx.clearRect(0, 0, canvasRef.current!.width, canvasRef.current!.height);
            ctx.drawImage(img, 0, 0, canvasRef.current!.width, canvasRef.current!.height);
            setHasSignature(true);
          };
          img.src = value;
        }
      }
    }, [value]);

    // Resize canvas
    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const resize = () => {
        const parent = canvas.parentElement;
        if (!parent) return;

        const width = parent.clientWidth;
        const dpr = window.devicePixelRatio || 1;

        if (!width || (canvas.width === Math.round(width * dpr) && canvas.height === Math.round(height * dpr))) return;
        const previous = document.createElement('canvas');
        previous.width = canvas.width;
        previous.height = canvas.height;
        previous.getContext('2d')?.drawImage(canvas, 0, 0);
        canvas.width = width * dpr;
        canvas.height = height * dpr;
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.scale(dpr, dpr);
          ctx.lineWidth = 2.25;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.strokeStyle = '#141816';
          if (previous.width && previous.height) ctx.drawImage(previous, 0, 0, width, height);
        }
      };

      resize();
      const observer = new ResizeObserver(resize);
      if (canvas.parentElement) observer.observe(canvas.parentElement);
      window.addEventListener('resize', resize);
      return () => { observer.disconnect(); window.removeEventListener('resize', resize); };
    }, [height]);

    const getPoint = (e: React.MouseEvent | React.TouchEvent) => {
      const canvas = canvasRef.current;
      if (!canvas) return { x: 0, y: 0 };

      const rect = canvas.getBoundingClientRect();
      let clientX: number, clientY: number;

      if ('touches' in e) {
        clientX = e.touches[0].clientX;
        clientY = e.touches[0].clientY;
      } else {
        clientX = e.clientX;
        clientY = e.clientY;
      }

      return {
        x: clientX - rect.left,
        y: clientY - rect.top,
      };
    };

    const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
      if (disabled) return;
      e.preventDefault();
      setIsDrawing(true);

      const canvas = canvasRef.current;
      if (!canvas) return;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const point = getPoint(e);
      ctx.beginPath();
      ctx.moveTo(point.x, point.y);
    };

    const draw = (e: React.MouseEvent | React.TouchEvent) => {
      if (!isDrawing || disabled) return;
      e.preventDefault();

      const canvas = canvasRef.current;
      if (!canvas) return;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const point = getPoint(e);
      ctx.lineTo(point.x, point.y);
      ctx.stroke();
    };

    const stopDrawing = () => {
      if (!isDrawing) return;
      setIsDrawing(false);
      setHasSignature(true);

      const canvas = canvasRef.current;
      if (canvas) {
        const dataUrl = canvas.toDataURL('image/png');
        onChange(dataUrl);
      }
    };

    const clear = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
      }
      setHasSignature(false);
      onChange('');
      onClear();
    };

    return (
      <div
        className="relative rounded-xl border-2 border-dashed border-border bg-[#ffffff] dark:bg-[#f4f6f5] overflow-hidden transition-colors focus-within:border-primary"
        tabIndex={0}
      >
        <canvas
          ref={canvasRef}
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
          className="block w-full touch-none select-none"
          style={{
            cursor: disabled ? 'not-allowed' : 'crosshair',
            opacity: disabled ? 0.6 : 1,
          }}
        />

        {/* Linha guia de assinatura */}
        <div
          className="pointer-events-none absolute left-6 right-6 bottom-7 border-b border-dashed border-[#cbd1cc]"
          aria-hidden="true"
        />

        {!hasSignature && !disabled && (
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-[#5a635e] gap-1.5">
            <PenTool size={20} className="opacity-70" aria-hidden="true" />
            <p className="text-sm font-medium text-[#141816]/75">Assine neste espaço</p>
            <p className="text-xs text-[#5a635e]">Use o dedo ou o mouse</p>
          </div>
        )}

        {hasSignature && (
          <div className="absolute top-2.5 right-2.5">
            <button
              type="button"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-[#ffffff]/95 text-[#141816] border border-[#d4d9d5] shadow-sm hover:bg-[#eef0ee] transition-colors min-h-[36px]"
              onClick={clear}
              disabled={disabled}
              aria-label="Limpar assinatura"
            >
              <RotateCcw size={14} aria-hidden="true" />
              Limpar
            </button>
          </div>
        )}
      </div>
    );
  }
);

SignaturePad.displayName = 'SignaturePad';
