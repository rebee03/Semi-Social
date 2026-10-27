import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import PhotoInput from '../components/PhotoInput';
import Field from '../components/Field';
import { IconAt, IconLock } from '../components/icons';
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
    <AuthLayout
      title="Bienvenido de nuevo"
      subtitle={<>¿No tienes cuenta? <Link to="/registro">Regístrate</Link></>}
      footer={config.useMock && <>Modo demo: usuario <code>demo</code> · contraseña <code>Demo123!</code></>}
    >
      <div className="segmented segmented-full" role="tablist">
        <button type="button" className={tab === 'password' ? 'active' : ''} onClick={() => setTab('password')}>Contraseña</button>
        <button type="button" className={tab === 'face' ? 'active' : ''} onClick={() => setTab('face')}>Reconocimiento facial</button>
      </div>

      <form onSubmit={submit} className="form">
        <Field
          icon={IconAt}
          label="Nombre de usuario"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
          required
        />

        {tab === 'password' ? (
          <Field
            icon={IconLock}
            type="password"
            label="Contraseña"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        ) : (
          <PhotoInput
            label="Tu rostro"
            hint="Se compara con tu foto de perfil usando Amazon Rekognition."
            value={photo}
            onChange={setPhoto}
            defaultMode="camera"
          />
        )}

        {error && <p className="error auth-error">{error}</p>}
        <button className="btn btn-dark btn-block btn-lg" disabled={busy}>
          {busy ? (tab === 'face' ? 'Verificando rostro…' : 'Ingresando…') : 'Iniciar sesión'}
        </button>
      </form>
    </AuthLayout>
  );
}
