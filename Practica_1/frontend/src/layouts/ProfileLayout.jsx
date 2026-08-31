import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { Search, LogOut, Film, ListVideo, UserCircle, User } from "lucide-react";
import { logout, getCurrentUser } from "../services/authService";
import "./ProfileLayout.css";

export default function ProfileLayout() {
  const navigate = useNavigate();
  const currentUser = getCurrentUser();
  const [searchTerm, setSearchTerm] = useState("");

  function handleLogout() {
    logout();
    navigate("/login");
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    if (!searchTerm.trim()) return;
    // La búsqueda no es una página aparte: navegamos a cartelera con un
    // query param para que el componente de Cartelera (Usuario 4) filtre
    // por él si lo implementa. Ajusta el nombre del param si el equipo
    // acuerda otro.
    navigate(`/cartelera?q=${encodeURIComponent(searchTerm.trim())}`);
  }

  return (
    <div className="profile-layout">
      <nav className="profile-navbar">
        <div className="profile-navbar__brand">
          <img src="/logo.png" alt="CloudCinema" className="auth-brandmark__icon" />
          <span>CloudCinema</span>
        </div>

        <div className="profile-navbar__links">
          <NavLink
            to="/cartelera"
            className={({ isActive }) =>
              `profile-navbar__link ${isActive ? "profile-navbar__link--active" : ""}`
            }
          >
            Cartelera
          </NavLink>
          <NavLink
            to="/mi-lista"
            className={({ isActive }) =>
              `profile-navbar__link ${isActive ? "profile-navbar__link--active" : ""}`
            }
          >
            <ListVideo size={16} style={{ marginRight: 5, verticalAlign: "-3px" }} />
            Mi lista
          </NavLink>
          <NavLink
            to="/perfil"
            className={({ isActive }) =>
              `profile-navbar__link ${isActive ? "profile-navbar__link--active" : ""}`
            }
          >
            <UserCircle size={16} style={{ marginRight: 5, verticalAlign: "-3px" }} />
            Editar perfil
          </NavLink>
        </div>

        <div className="profile-navbar__actions">
          <form className="profile-navbar__search" onSubmit={handleSearchSubmit}>
            <Search size={16} className="profile-navbar__search-icon" />
            <input
              type="text"
              placeholder="Buscar películas..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </form>

          {currentUser && (
            <NavLink
              to="/perfil"
              className="profile-navbar__avatar"
              title={currentUser.name}
            >
              {currentUser.profile_photo_url_full ? (
                <img src={currentUser.profile_photo_url_full} alt={currentUser.name} />
              ) : (
                <User size={16} />
              )}
            </NavLink>
          )}

          <button
            className="profile-navbar__logout"
            onClick={handleLogout}
            title="Cerrar sesión"
            type="button"
          >
            <LogOut size={18} />
          </button>
        </div>
      </nav>

      <main className="profile-layout__content">
        <Outlet />
      </main>
    </div>
  );
}