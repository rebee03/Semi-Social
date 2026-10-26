import { useState } from 'react';
import PhotoInput from './PhotoInput';
import { api } from '../api';

export default function CreatePost({ onCreated }) {
  const [open, setOpen] = useState(false);
  const [photo, setPhoto] = useState(null);
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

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
      setPhoto(null);
      setDescription('');
      setOpen(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button type="button" className="card create-trigger" onClick={() => setOpen(true)}>
        <span className="plus">+</span> Crear publicación
      </button>
    );
  }

  return (
    <form className="card create-post" onSubmit={submit}>
      <h3>Nueva publicación</h3>
      <PhotoInput label="Imagen (obligatoria)" value={photo} onChange={setPhoto} />
      <label className="field">
        <span className="label">Descripción (opcional)</span>
        <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={1000} />
      </label>
      {error && <p className="error">{error}</p>}
      <div className="row-end">
        <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)} disabled={busy}>Cancelar</button>
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Publicando y analizando imagen…' : 'Publicar'}</button>
      </div>
    </form>
  );
}
