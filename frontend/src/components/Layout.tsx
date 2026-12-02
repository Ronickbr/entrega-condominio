import { Outlet, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Menu, X, LogOut, Package, Users, LayoutDashboard, Settings, Inbox, ShieldCheck, PanelTop } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { ThemeToggle } from './ThemeToggle';
import { useToast } from './Toast';

const navItems = [
  { path: '/portaria', label: 'Portaria', icon: PanelTop, roles: ['PORTARIA', 'SINDICO', 'ADMIN'] },
  { path: '/encomendas', label: 'Encomendas', icon: Package, roles: ['PORTARIA', 'SINDICO', 'ADMIN'] },
  { path: '/minhas-encomendas', label: 'Minhas encomendas', icon: Inbox, roles: ['MORADOR'] },
  { path: '/moradores', label: 'Moradores', icon: Users, roles: ['SINDICO', 'ADMIN'] },
  { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['SINDICO', 'ADMIN'] },
];

const roleLabels: Record<string, string> = { PORTARIA: 'Portaria', SINDICO: 'Síndico', ADMIN: 'Administrador', MORADOR: 'Morador' };
const pageLoaders: Record<string, () => Promise<unknown>> = {
  '/portaria': () => import('../pages/PortariaPage'),
  '/encomendas': () => import('../pages/EncomendasPage'),
  '/minhas-encomendas': () => import('../pages/MinhasEncomendasPage'),
  '/moradores': () => import('../pages/MoradoresPage'),
  '/dashboard': () => import('../pages/DashboardPage'),
  '/perfil': () => import('../pages/PerfilPage'),
};

function prefetchPage(path: string) {
  void pageLoaders[path]?.().catch(() => { /* A navegação tentará novamente. */ });
}

export function Layout({ children }: { children?: ReactNode }) {
  const { usuario, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const items = navItems.filter(item => usuario && item.roles.includes(usuario.papel));
  const current = [...items, { path: '/perfil', label: 'Meu perfil' }].find(item => item.path === location.pathname);

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 768px)');
    const onChange = () => { if (desktop.matches) setOpen(false); };
    desktop.addEventListener('change', onChange);
    return () => desktop.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButton.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setOpen(false); menuButton.current?.focus(); }
      if (event.key === 'Tab') {
        const sidebar = document.getElementById('app-sidebar');
        const focusable = sidebar?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])');
        if (!focusable?.length) return;
        const first = focusable[0], last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => { document.body.style.overflow = previousOverflow; document.removeEventListener('keydown', onKeyDown); };
  }, [open]);

  return (
    <div className="app-shell">
      {open && <button className="sidebar-backdrop" aria-label="Fechar navegação" onClick={() => { setOpen(false); menuButton.current?.focus(); }} />}
      <aside id="app-sidebar" className={`app-sidebar ${open ? 'is-open' : ''}`} aria-label="Menu lateral">
        <div className="sidebar-brand">
          <div className="brand-mark"><ShieldCheck size={22} aria-hidden="true" /></div>
          <div><strong>Condomínio</strong><span>Gestão de encomendas</span></div>
          <button ref={closeButton} className="sidebar-close" onClick={() => { setOpen(false); menuButton.current?.focus(); }} aria-label="Fechar menu"><X size={20} /></button>
        </div>
        <div className="sidebar-section-label">Navegação</div>
        <nav className="sidebar-nav" aria-label="Navegação principal">
          {items.map(item => <NavLink key={item.path} to={item.path} onMouseEnter={() => prefetchPage(item.path)} onFocus={() => prefetchPage(item.path)} onClick={() => setOpen(false)} className={({ isActive }) => `sidebar-link ${isActive ? 'is-active' : ''}`}><item.icon size={19} aria-hidden="true" /><span>{item.label}</span></NavLink>)}
        </nav>
        <div className="sidebar-bottom">
          <NavLink to="/perfil" onMouseEnter={() => prefetchPage('/perfil')} onFocus={() => prefetchPage('/perfil')} onClick={() => setOpen(false)} className={({ isActive }) => `sidebar-link ${isActive ? 'is-active' : ''}`}><Settings size={19} aria-hidden="true" /><span>Meu perfil</span></NavLink>
          <div className="sidebar-user">
            <span className="user-avatar" aria-hidden="true">{usuario?.nomeCompleto?.trim().charAt(0).toUpperCase() || 'U'}</span>
            <div className="sidebar-user-copy"><strong>{usuario?.nomeCompleto}</strong><span>{roleLabels[usuario?.papel || ''] || usuario?.papel}</span></div>
            <button className="sidebar-logout" title="Sair" aria-label="Sair" onClick={async () => { try { await logout(); navigate('/login'); } catch { showToast('error', 'Não foi possível encerrar a sessão', 'Verifique a conexão e tente novamente.'); } }}><LogOut size={18} /></button>
          </div>
        </div>
      </aside>
      <div className="app-main">
        <header className="app-topbar">
          <div className="topbar-heading"><button ref={menuButton} className="mobile-menu-button" onClick={() => setOpen(true)} aria-label="Abrir menu" aria-expanded={open} aria-controls="app-sidebar"><Menu size={22} /></button><div><span className="topbar-caption">Condomínio Encomendas</span><strong>{current?.label || 'Início'}</strong></div></div>
          <div className="topbar-actions"><ThemeToggle /><span className="topbar-avatar" aria-hidden="true">{usuario?.nomeCompleto?.trim().charAt(0).toUpperCase() || 'U'}</span></div>
        </header>
        <main className="page-content"><div className="container">{children ?? <Outlet />}</div></main>
      </div>
    </div>
  );
}
