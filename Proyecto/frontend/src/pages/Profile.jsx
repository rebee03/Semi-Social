import { useEffect, useState } from 'react';
import { useAuth } from '../context/useAuth';
import Avatar from '../components/Avatar';
import Field from '../components/Field';
import PhotoInput from '../components/PhotoInput';
import { IconId, IconLock, IconMail, IconUser } from '../components/icons';
import { IconEdit } from '../components/iconsExtra';
import { api } from '../api';

export default function Profile() {
  const { user, setUser } = useAuth();
  const [stats, setStats] = useState({ posts: null, friends: null, requests: null });
  const [editing, setEditing] = useState(false);
  const [fullName, setFullName] = useState(user.fullName || '');
  const [dpi, setDpi] = useState(user.dpi || '');
  const [photo, setPhoto] = useState(null);
  const [currentPassword, setCurrentPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    Promise.all([
      api.getFeed().catch(() => []),
      api.getFriends().catch(() => []),
      api.getFriendRequests().catch(() => []),
    ]).then(([posts, friends, requests]) => {
      if (!alive) return;
      setStats({
        posts: posts.filter((p) => p.author?.id === user.id).length,
        friends: friends.length,
        requests: requests.length,
      });
    });
    return () => { alive = false; };
  }, [user.id]);

  function openEditor() {
    setFullName(user.fullName || '');
    setDpi(user.dpi || '');
    setPhoto(null);
    setCurrentPassword('');
    setError('');
    setSuccess('');
    setEditing(true);
  }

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

  const show = (n) => (n === null ? '–' : n);

  return (
    <div className="pf">
      <section className="card pf-card">
        <div className="pf-cover" aria-hidden="true">
          {user.photoUrl && <div className="pf-cover-img" style={{ backgroundImage: `url("${user.photoUrl}")` }} />}
        </div>

        <div className="pf-body">
          <div className="pf-avatar">
            <Avatar user={user} size={112} />
          </div>
          <h1 className="pf-name">{user.fullName}</h1>
          <p className="pf-handle">@{user.username}</p>
          <div className="pf-meta">
            <span><IconMail size={16} /> {user.email}</span>
            <span><IconId size={16} /> DPI {user.dpi}</span>
          </div>
        </div>

        <footer className="pf-foot">
          <div className="pf-stats">
            <div><strong>{show(stats.posts)}</strong><span>publicaciones</span></div>
            <div><strong>{show(stats.friends)}</strong><span>amigos</span></div>
            <div><strong>{show(stats.requests)}</strong><span>solicitudes</span></div>
          </div>
          {!editing && (
            <button type="button" className="btn btn-dark btn-lg pf-cta" onClick={openEditor}>
              <IconEdit size={18} /> Editar perfil
            </button>
          )}
        </footer>
      </section>

      {editing && (
        <form className="card pf-edit" onSubmit={submit}>
          <header className="pf-edit-head">
            <h2>Editar perfil</h2>
            <p className="muted small">Para guardar cualquier cambio necesitas tu contraseña actual.</p>
          </header>

          <div className="pf-edit-grid">
            <div className="pf-edit-fields">
              <Field icon={IconUser} label="Nombre completo" value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" />
              <Field
                icon={IconId}
                label="DPI (13 dígitos)"
                value={dpi}
                onChange={(e) => setDpi(e.target.value.replace(/\D/g, '').slice(0, 13))}
                inputMode="numeric"
              />
              <Field icon={IconMail} label="Correo electrónico" value={user.email || ''} disabled />
              <span className="hint pf-hint">El correo no se puede cambiar porque es tu cuenta en Cognito.</span>
              <Field
                icon={IconLock}
                type="password"
                label="Contraseña actual"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                autoComplete="current-password"
              />
            </div>
            <div className="pf-edit-photo">
              <PhotoInput label="Nueva foto de perfil (opcional)" value={photo} onChange={setPhoto} />
            </div>
          </div>

          {error && <p className="error auth-error">{error}</p>}
          {success && <p className="success auth-error">{success}</p>}
          <div className="row-end">
            <button type="button" className="btn btn-ghost btn-pill" onClick={() => setEditing(false)} disabled={busy}>Cerrar</button>
            <button className="btn btn-primary btn-pill" disabled={busy}>{busy ? 'Guardando…' : 'Guardar cambios'}</button>
          </div>
        </form>
      )}
    </div>
  );
}
