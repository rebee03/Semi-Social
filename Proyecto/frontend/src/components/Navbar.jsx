import { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { api } from '../api';
import Avatar from './Avatar';
import ThemeToggle from './ThemeToggle';
import { IconChat, IconHome, IconLogout, IconSearch, IconUsers } from './icons';

export default function Navbar() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [pending, setPending] = useState(0);

  const onFeed = location.pathname === '/';
  const query = onFeed ? params.get('q') || '' : '';

  useEffect(() => {
    let alive = true;
    const refresh = () => api.getFriendRequests().then((r) => alive && setPending(r.length)).catch(() => {});
    refresh();
    window.addEventListener('ss:requests-changed', refresh);
    return () => {
      alive = false;
      window.removeEventListener('ss:requests-changed', refresh);
    };
  }, [location.pathname]);

  // El buscador filtra el feed por etiqueta (?q=texto). Desde otra página, lleva al feed.
  function search(value) {
    navigate({ pathname: '/', search: value ? `?q=${encodeURIComponent(value)}` : '' }, { replace: onFeed });
  }

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <NavLink to="/" className="brand brand-with-logo">
                    <img src="./logo2_L.png" alt="" className="brand-logo logo-light" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
          <img src="./logo2_D.png" alt="" className="brand-logo logo-dark" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
          <span className="brand-text">Semi<span>Social</span></span>
        </NavLink>

        <label className="nav-search">
          <IconSearch className="nav-search-icon" />
          <span className="sr-only">Buscar por etiqueta</span>
          <input type="search" placeholder="Buscar etiquetas…" value={query} onChange={(e) => search(e.target.value)} />
        </label>

        <nav className="nav-links" aria-label="Principal">
          <NavLink to="/" end className="nav-link" title="Inicio" aria-label="Inicio">
            <IconHome /> <span className="nav-label">Inicio</span>
          </NavLink>
          <NavLink to="/usuarios" className="nav-link" title="Usuarios" aria-label="Usuarios">
            <span className="nav-icon-wrap">
              <IconUsers />
              {pending > 0 && <span className="nav-dot">{pending}</span>}
            </span>
            <span className="nav-label">Usuarios</span>
          </NavLink>
          <NavLink to="/chat" className="nav-link" title="Chat" aria-label="Chat">
            <IconChat /> <span className="nav-label">Chat</span>
          </NavLink>
        </nav>

        <div className="nav-right">
          <ThemeToggle />
          <NavLink to="/perfil" className="nav-profile" title="Mi perfil">
            <Avatar user={user} size={34} />
            <span className="nav-name">{user?.fullName}</span>
          </NavLink>
          <button type="button" className="round-btn" onClick={logout} aria-label="Cerrar sesión" title="Cerrar sesión">
            <IconLogout />
          </button>
        </div>
      </div>
    </header>
  );
}
