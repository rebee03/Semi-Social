import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import PhotoInput from '../components/PhotoInput';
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
    <AuthLayout title="Crear cuenta" subtitle="Te enviaremos un código a tu correo para verificar la cuenta.">
      <form onSubmit={submit} className="form">
        <label className="field">
          <span className="label">Nombre completo</span>
          <input value={form.fullName} onChange={set('fullName')} autoComplete="name" />
        </label>
        <div className="grid-2">
          <label className="field">
            <span className="label">Nombre de usuario</span>
            <input value={form.username} onChange={set('username')} autoComplete="username" />
          </label>
          <label className="field">
            <span className="label">DPI</span>
            <input value={form.dpi} onChange={(e) => setForm((f) => ({ ...f, dpi: e.target.value.replace(/\D/g, '').slice(0, 13) }))} inputMode="numeric" placeholder="13 dígitos" />
          </label>
        </div>
        <label className="field">
          <span className="label">Correo electrónico</span>
          <input type="email" value={form.email} onChange={set('email')} autoComplete="email" />
        </label>
        <div className="grid-2">
          <label className="field">
            <span className="label">Contraseña</span>
            <input type="password" value={form.password} onChange={set('password')} autoComplete="new-password" />
          </label>
          <label className="field">
            <span className="label">Repetir contraseña</span>
            <input type="password" value={form.password2} onChange={set('password2')} autoComplete="new-password" />
          </label>
        </div>
        <span className="hint">Mínimo 8 caracteres, con mayúscula, minúscula, número y símbolo.</span>

        <PhotoInput
          label="Foto de perfil (obligatoria)"
          hint="Se usará para iniciar sesión con reconocimiento facial."
          value={photo}
          onChange={setPhoto}
        />

        {error && <p className="error">{error}</p>}
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Registrando…' : 'Registrarme'}</button>
      </form>
      <p className="center small">¿Ya tienes cuenta? <Link to="/login">Inicia sesión</Link></p>
    </AuthLayout>
  );
}
