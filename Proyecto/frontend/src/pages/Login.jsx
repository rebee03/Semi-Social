import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import PhotoInput from '../components/PhotoInput';
import AuthLayout from './AuthLayout';
import { config } from '../config';

export default function Login() {
  const { login, faceLogin } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState('password');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [photo, setPhoto] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (tab === 'face' && !photo) {
      setError('Toma o sube una foto de tu rostro.');
      return;
    }
    setBusy(true);
    try {
      if (tab === 'password') await login({ username: username.trim(), password });
      else await faceLogin({ username: username.trim(), photo });
      navigate('/', { replace: true });
    } catch (err) {
      if (err.status === 403 && /verific/i.test(err.message)) {
        navigate(`/confirmar?u=${encodeURIComponent(username.trim())}`);
        return;
      }
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <AuthLayout title="Iniciar sesión">
      <div className="segmented segmented-full">
        <button type="button" className={tab === 'password' ? 'active' : ''} onClick={() => setTab('password')}>Usuario y contraseña</button>
        <button type="button" className={tab === 'face' ? 'active' : ''} onClick={() => setTab('face')}>Reconocimiento facial</button>
      </div>

      <form onSubmit={submit} className="form">
        <label className="field">
          <span className="label">Nombre de usuario</span>
          <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required />
        </label>

        {tab === 'password' ? (
          <label className="field">
            <span className="label">Contraseña</span>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
          </label>
        ) : (
          <PhotoInput
            label="Tu rostro"
            hint="Se compara con tu foto de perfil usando Amazon Rekognition."
            value={photo}
            onChange={setPhoto}
            defaultMode="camera"
          />
        )}

        {error && <p className="error">{error}</p>}
        <button className="btn btn-primary btn-block" disabled={busy}>
          {busy ? (tab === 'face' ? 'Verificando rostro…' : 'Ingresando…') : 'Ingresar'}
        </button>
      </form>

      <p className="center small">¿No tienes cuenta? <Link to="/registro">Regístrate</Link></p>
      {config.useMock && <p className="demo-hint">Modo demo: usuario <code>demo</code> · contraseña <code>Demo123!</code></p>}
    </AuthLayout>
  );
}
