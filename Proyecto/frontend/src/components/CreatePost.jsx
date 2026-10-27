import { useState } from 'react';
import Avatar from './Avatar';
import PhotoInput from './PhotoInput';
import { IconCamera, IconImage } from './icons';
import { api } from '../api';

export default function CreatePost({ user, onCreated }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState('file');
  const [photo, setPhoto] = useState(null);
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function openWith(nextMode) {
    setMode(nextMode);
    setOpen(true);
  }

  function close() {
    setOpen(false);
    setPhoto(null);
    setDescription('');
    setError('');
  }

  async function submit(e) {
    e.preventDefault();
    if (!photo) {
      setError('La imagen es obligatoria.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const post = await api.createPost({ photo, description: description.trim() });
      onCreated(post);
      close();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const firstName = user?.fullName?.split(' ')[0] || '';

  if (!open) {
    return (
      <section className="card composer">
        <div className="composer-row">
          <Avatar user={user} size={42} />
          <button type="button" className="composer-input" onClick={() => openWith('file')}>
            ¿Qué quieres compartir{firstName ? `, ${firstName}` : ''}?
          </button>
        </div>
        <div className="composer-actions">
          <button type="button" className="composer-action" onClick={() => openWith('file')}>
            <IconImage /> Imagen
          </button>
          <button type="button" className="composer-action" onClick={() => openWith('camera')}>
            <IconCamera /> Cámara
          </button>
        </div>
      </section>
    );
  }

  return (
    <form className="card composer composer-open" onSubmit={submit}>
      <div className="composer-row">
        <Avatar user={user} size={42} />
        <textarea
          className="composer-text"
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={1000}
          placeholder="Escribe una descripción (opcional)…"
          autoFocus
        />
      </div>
      <PhotoInput key={mode} label="Imagen (obligatoria)" value={photo} onChange={setPhoto} defaultMode={mode} />
      {error && <p className="error">{error}</p>}
      <div className="row-end">
        <button type="button" className="btn btn-ghost btn-pill" onClick={close} disabled={busy}>Cancelar</button>
        <button className="btn btn-primary btn-pill" disabled={busy}>{busy ? 'Publicando y analizando imagen…' : 'Publicar'}</button>
      </div>
    </form>
  );
}
