import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { api } from '../api';
import Avatar from './Avatar';

export default function Navbar() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [pending, setPending] = useState(0);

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

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <NavLink to="/" className="brand brand-with-logo">
          <img src="./logo2_L.png" alt="" className="brand-logo" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
          <span className="brand-text">Semi<span>Social</span></span>
        </NavLink>
        <nav>
          <NavLink to="/" end>Inicio</NavLink>
          <NavLink to="/usuarios">
            Usuarios{pending > 0 && <span className="badge">{pending}</span>}
          </NavLink>
          <NavLink to="/chat">Chat</NavLink>
          <NavLink to="/perfil" className="nav-profile">
            <Avatar user={user} size={28} />
            <span className="hide-sm">{user?.fullName?.split(' ')[0]}</span>
          </NavLink>
          <button type="button" className="btn btn-ghost btn-sm" onClick={logout}>Salir</button>
        </nav>
      </div>
    </header>
  );
}
