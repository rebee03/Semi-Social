import { useState } from 'react';
import { useAuth } from '../context/useAuth';
import Avatar from '../components/Avatar';
import PhotoInput from '../components/PhotoInput';
import { api } from '../api';

export default function Profile() {
  const { user, setUser } = useAuth();
  const [fullName, setFullName] = useState(user.fullName || '');
  const [dpi, setDpi] = useState(user.dpi || '');
  const [photo, setPhoto] = useState(null);
  const [currentPassword, setCurrentPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!fullName.trim()) return setError('El nombre no puede estar vacío.');
    if (!/^\d{13}$/.test(dpi)) return setError('El DPI debe tener 13 dígitos.');
    if (!currentPassword) return setError('Ingresa tu contraseña actual para guardar los cambios.');
    setBusy(true);
    try {
      const updated = await api.updateProfile({ fullName: fullName.trim(), dpi, photo, currentPassword });
      setUser(updated);
      setPhoto(null);
      setCurrentPassword('');
      setSuccess('Datos actualizados correctamente.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="narrow">
      <div className="card profile-head">
        <Avatar user={user} size={88} />
        <div>
          <h2>{user.fullName}</h2>
          <p className="muted">@{user.username} · {user.email}</p>
          <p className="muted small">DPI {user.dpi}</p>
        </div>
      </div>

      <form className="card form" onSubmit={submit}>
        <h3>Editar perfil</h3>
        <label className="field">
          <span className="label">Nombre completo</span>
          <input value={fullName} onChange={(e) => setFullName(e.target.value)} />
        </label>
        <label className="field">
          <span className="label">DPI</span>
          <input value={dpi} onChange={(e) => setDpi(e.target.value.replace(/\D/g, '').slice(0, 13))} inputMode="numeric" />
        </label>
        <label className="field">
          <span className="label">Correo electrónico</span>
          <input value={user.email || ''} disabled />
        </label>
        <PhotoInput label="Nueva foto de perfil (opcional)" value={photo} onChange={setPhoto} />
        <label className="field">
          <span className="label">Contraseña actual (obligatoria para guardar)</span>
          <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} autoComplete="current-password" />
        </label>
        {error && <p className="error">{error}</p>}
        {success && <p className="success">{success}</p>}
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar cambios'}</button>
      </form>
    </div>
  );
}
