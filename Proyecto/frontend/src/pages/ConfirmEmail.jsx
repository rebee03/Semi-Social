import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import AuthLayout from './AuthLayout';
import { api } from '../api';

export default function ConfirmEmail() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [username, setUsername] = useState(params.get('u') || '');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api.confirmEmail({ username: username.trim(), code: code.trim() });
      navigate('/login', { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  async function resend() {
    setError('');
    setInfo('');
    try {
      const r = await api.resendCode({ username: username.trim() });
      setInfo(r?.message || 'Código reenviado.');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <AuthLayout title="Verifica tu correo" subtitle="Ingresa el código que Cognito envió a tu correo electrónico.">
      <form onSubmit={submit} className="form">
        <label className="field">
          <span className="label">Nombre de usuario</span>
          <input value={username} onChange={(e) => setUsername(e.target.value)} required />
        </label>
        <label className="field">
          <span className="label">Código de verificación</span>
          <input value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" required />
        </label>
        {error && <p className="error">{error}</p>}
        {info && <p className="success">{info}</p>}
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Verificando…' : 'Verificar'}</button>
        <button type="button" className="btn btn-ghost btn-block" onClick={resend} disabled={!username.trim()}>Reenviar código</button>
      </form>
      <p className="center small"><Link to="/login">Volver al inicio de sesión</Link></p>
    </AuthLayout>
  );
}
