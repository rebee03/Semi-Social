import { Link, useNavigate } from "react-router-dom";
import { logout } from "../services/authService";

export default function Navbar() {
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <nav style={{ display: 'flex', gap: '20px', padding: '20px 5vw', background: '#0a0907', borderBottom: '1px solid #333' }}>
      <Link to="/cartelera" style={{ color: 'white', textDecoration: 'none', fontWeight: 'bold' }}>Inicio</Link>
      <Link to="/playlist" style={{ color: 'white', textDecoration: 'none', fontWeight: 'bold' }}>Mi Lista</Link>
      <button onClick={handleLogout} style={{ marginLeft: 'auto', background: 'transparent', color: 'red', border: 'none', cursor: 'pointer' }}>
        Cerrar Sesión
      </button>
    </nav>
  );
}