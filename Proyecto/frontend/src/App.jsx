import { HashRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute, PublicOnly } from './components/RouteGuards';
import Navbar from './components/Navbar';
import ChatbotWidget from './components/ChatbotWidget';
import Login from './pages/Login';
import Register from './pages/Register';
import ConfirmEmail from './pages/ConfirmEmail';
import Feed from './pages/Feed';
import Profile from './pages/Profile';
import Users from './pages/Users';
import Chat from './pages/Chat';
import { config } from './config';
import { mock } from './api';

function Layout() {
  return (
    <>
      <Navbar />
      <main className="container">
        <Outlet />
      </main>
    </>
  );
}

// HashRouter (#/ruta) evita errores 404 al recargar páginas cuando el sitio está en S3
export default function App() {
  return (
    <HashRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<PublicOnly><Login /></PublicOnly>} />
          <Route path="/registro" element={<PublicOnly><Register /></PublicOnly>} />
          <Route path="/confirmar" element={<ConfirmEmail />} />
          <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
            <Route index element={<Feed />} />
            <Route path="usuarios" element={<Users />} />
            <Route path="chat" element={<Chat />} />
            <Route path="perfil" element={<Profile />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <ChatbotWidget />
        {config.useMock && (
          <div className="mock-badge">
            Modo demo
            <button
              type="button"
              className="link"
              onClick={() => {
                mock.resetMock();
                window.location.reload();
              }}
            >
              reiniciar datos
            </button>
          </div>
        )}
      </AuthProvider>
    </HashRouter>
  );
}