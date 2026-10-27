import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import PhotoInput from '../components/PhotoInput';
import Field from '../components/Field';
import { IconAt, IconId, IconLock, IconMail, IconUser } from '../components/icons';
import AuthLayout from './AuthLayout';
import { api } from '../api';

const EMPTY = { fullName: '', username: '', email: '', dpi: '', password: '', password2: '' };

// Política por defecto de Cognito: 8+ caracteres, mayúscula, minúscula, número y símbolo
function passwordProblem(p) {
  if (p.length < 8) return 'La contraseña debe tener al menos 8 caracteres.';
  if (!/[A-Z]/.test(p) || !/[a-z]/.test(p)) return 'La contraseña debe tener mayúsculas y minúsculas.';
  if (!/\d/.test(p)) return 'La contraseña debe incluir al menos un número.';
  if (!/[^A-Za-z0-9]/.test(p)) return 'La contraseña debe incluir al menos un símbolo.';
  return '';
}

export default function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [photo, setPhoto] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  function validate() {
    if (!form.fullName.trim()) return 'Ingresa tu nombre completo.';
    if (!/^[a-zA-Z0-9._-]{3,30}$/.test(form.username)) return 'El usuario debe tener 3-30 caracteres (letras, números, . _ -).';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) return 'Correo electrónico no válido.';
    if (!/^\d{13}$/.test(form.dpi)) return 'El DPI debe tener 13 dígitos.';
    const p = passwordProblem(form.password);
    if (p) return p;
    if (form.password !== form.password2) return 'Las contraseñas no coinciden.';
    if (!photo) return 'La foto de perfil es obligatoria.';
    return '';
  }

  async function submit(e) {
    e.preventDefault();
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    setError('');
    setBusy(true);
    try {
      await api.register({
        fullName: form.fullName.trim(),
        username: form.username.trim(),
        email: form.email.trim(),
        dpi: form.dpi,
        password: form.password,
        photo,
      });
      navigate(`/confirmar?u=${encodeURIComponent(form.username.trim())}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      wide
      title="Crear cuenta"
      subtitle={<>¿Ya tienes cuenta? <Link to="/login">Inicia sesión</Link></>}
    >
      <form onSubmit={submit} className="register-grid">
        <div className="register-fields">
          <Field icon={IconUser} label="Nombre completo" value={form.fullName} onChange={set('fullName')} autoComplete="name" />
          <div className="grid-2">
            <Field icon={IconAt} label="Nombre de usuario" value={form.username} onChange={set('username')} autoComplete="username" />
            <Field
              icon={IconId}
              label="DPI (13 dígitos)"
              value={form.dpi}
              onChange={(e) => setForm((f) => ({ ...f, dpi: e.target.value.replace(/\D/g, '').slice(0, 13) }))}
              inputMode="numeric"
            />
          </div>
          <Field icon={IconMail} type="email" label="Correo electrónico" value={form.email} onChange={set('email')} autoComplete="email" />
          <div className="grid-2">
            <Field icon={IconLock} type="password" label="Contraseña" value={form.password} onChange={set('password')} autoComplete="new-password" />
            <Field icon={IconLock} type="password" label="Repetir contraseña" value={form.password2} onChange={set('password2')} autoComplete="new-password" />
          </div>
          <span className="hint auth-hint">Mínimo 8 caracteres, con mayúscula, minúscula, número y símbolo.</span>
        </div>

        <div className="register-photo">
          <PhotoInput
            label="Foto de perfil (obligatoria)"
            hint="Se usará para el login facial."
            value={photo}
            onChange={setPhoto}
          />
        </div>

        {error && <p className="error auth-error register-full">{error}</p>}
        <button className="btn btn-dark btn-block btn-lg register-full" disabled={busy}>{busy ? 'Registrando…' : 'Crear cuenta'}</button>
      </form>
    </AuthLayout>
  );
}