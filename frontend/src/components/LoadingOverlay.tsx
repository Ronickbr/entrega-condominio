import { createContext, useContext, useState, ReactNode } from 'react';

interface LoadingContextType {
  show: (message?: string) => void;
  hide: () => void;
  isLoading: boolean;
  message: string;
}

const LoadingContext = createContext<LoadingContextType | undefined>(undefined);

export function LoadingProvider({ children }: { children: ReactNode }) {
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState('');

  const show = (msg = 'Carregando...') => {
    setMessage(msg);
    setIsLoading(true);
  };

  const hide = () => {
    setIsLoading(false);
    setMessage('');
  };

  return (
    <LoadingContext.Provider value={{ show, hide, isLoading, message }}>
      {children}
      <LoadingOverlay isLoading={isLoading} message={message} />
    </LoadingContext.Provider>
  );
}

export function useLoading() {
  const context = useContext(LoadingContext);
  if (!context) {
    throw new Error('useLoading deve ser usado dentro de LoadingProvider');
  }
  return context;
}

export function LoadingOverlay({
  isLoading = false,
  message = 'Carregando...',
}: {
  isLoading?: boolean;
  message?: string;
}) {
  if (!isLoading) return null;

  return (
    <div
      className="loading-overlay"
      role="status"
      aria-live="polite"
      aria-label={message}
    >
      <div className="card px-8 py-7 text-center min-w-[220px] shadow-lg">
        <div className="spinner-lg mx-auto mb-3" />
        <p className="text-sm font-medium text-muted-foreground">{message}</p>
      </div>
    </div>
  );
}
