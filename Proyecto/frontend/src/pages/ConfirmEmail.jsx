import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import AuthLayout from './AuthLayout';
import Field from '../components/Field';
import { IconAt, IconKey } from '../components/icons';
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
    <AuthLayout
      title="Verifica tu correo"
      subtitle="Ingresa el código que te enviamos por correo electrónico."
      footer={<Link to="/login">Volver al inicio de sesión</Link>}
    >
      <form onSubmit={submit} className="form">
        <Field icon={IconAt} label="Nombre de usuario" value={username} onChange={(e) => setUsername(e.target.value)} required />
        <Field
          icon={IconKey}
          label="Código de verificación"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          inputMode="numeric"
          autoComplete="one-time-code"
          required
        />
        {error && <p className="error auth-error">{error}</p>}
        {info && <p className="success auth-error">{info}</p>}
        <button className="btn btn-dark btn-block btn-lg" disabled={busy}>{busy ? 'Verificando…' : 'Verificar'}</button>
        <button type="button" className="btn btn-ghost btn-block" onClick={resend} disabled={!username.trim()}>Reenviar código</button>
      </form>
    </AuthLayout>
  );
}
