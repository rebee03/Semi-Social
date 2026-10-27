import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Avatar from './Avatar';
import { IconSearch, IconTag } from './icons';
import { api } from '../api';
import { timeAgo } from '../utils/time';

const notifyRequests = () => window.dispatchEvent(new Event('ss:requests-changed'));

/* ---------- Columna izquierda ---------- */

export function ProfileCard({ user, postCount, refreshKey }) {
  const [friends, setFriends] = useState(null);

  useEffect(() => {
    let alive = true;
    api.getFriends().then((f) => alive && setFriends(f.length)).catch(() => {});
    return () => { alive = false; };
  }, [refreshKey]);

  return (
    <section className="card side-card profile-card">
      <div className="profile-cover" aria-hidden="true" />
      <div className="profile-avatar">
        <Avatar user={user} size={76} />
      </div>
      <h3 className="profile-name">{user.fullName}</h3>
      <p className="muted small profile-user">@{user.username}</p>
      <div className="profile-stats">
        <div>
          <strong>{postCount}</strong>
          <span>Publicaciones</span>
        </div>
        <div>
          <strong>{friends ?? '–'}</strong>
          <span>Amigos</span>
        </div>
      </div>
      <Link to="/perfil" className="btn btn-primary btn-block btn-pill">Mi perfil</Link>
    </section>
  );
}

export function TagsCard({ tags, selected, onSelect, query, onQuery }) {
  const q = query.trim().toLowerCase();
  const visible = q ? tags.filter((t) => t.toLowerCase().includes(q)) : tags;

  return (
    <section className="card side-card tags-card">
      <div className="side-head">
        <h3><IconTag size={18} /> Etiquetas</h3>
        {selected !== 'Todos' && (
          <button type="button" className="link small" onClick={() => onSelect('Todos')}>Quitar filtro</button>
        )}
      </div>
      {/* En celular el buscador de la barra se oculta; se usa este */}
      <label className="tags-search">
        <IconSearch size={18} />
        <span className="sr-only">Buscar etiqueta</span>
        <input type="search" placeholder="Buscar etiqueta…" value={query} onChange={(e) => onQuery(e.target.value)} />
      </label>
      <div className="tag-list">
        <button type="button" className={`chip${selected === 'Todos' && !q ? ' active' : ''}`} onClick={() => onSelect('Todos')}>Todos</button>
        {visible.map((t) => (
          <button key={t} type="button" className={`chip${selected === t ? ' active' : ''}`} onClick={() => onSelect(t)}>{t}</button>
        ))}
        {tags.length === 0 && <p className="muted small">Aún no hay etiquetas.</p>}
        {tags.length > 0 && q && visible.length === 0 && <p className="muted small">Ninguna etiqueta coincide.</p>}
      </div>
    </section>
  );
}

/* ---------- Columna derecha ---------- */

export function RequestsCard({ refreshKey, onChanged }) {
  const [requests, setRequests] = useState([]);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    let alive = true;
    api.getFriendRequests().then((r) => alive && setRequests(r)).catch(() => {});
    return () => { alive = false; };
  }, [refreshKey]);

  async function respond(id, action) {
    setBusyId(id);
    try {
      await api.respondFriendRequest(id, action);
      setRequests((rs) => rs.filter((r) => r.id !== id));
      notifyRequests();
      onChanged();
    } catch { /* el error se ve en la página Usuarios */ }
    setBusyId(null);
  }

  return (
    <section className="card side-card">
      <div className="side-head">
        <h3>Solicitudes</h3>
        <Link to="/usuarios" className="small">Ver todo</Link>
      </div>
      {requests.length === 0 ? (
        <p className="muted small">No tienes solicitudes pendientes.</p>
      ) : (
        <ul className="side-list">
          {requests.slice(0, 4).map((r) => (
            <li key={r.id}>
              <Avatar user={r.from} size={40} />
              <div className="grow">
                <strong className="side-name">{r.from.fullName}</strong>
                <span className="muted small">{timeAgo(r.createdAt)}</span>
                <div className="side-actions">
                  <button type="button" className="btn btn-primary btn-xs" disabled={busyId === r.id} onClick={() => respond(r.id, 'accept')}>Aceptar</button>
                  <button type="button" className="btn btn-ghost btn-xs" disabled={busyId === r.id} onClick={() => respond(r.id, 'reject')}>Rechazar</button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function SuggestionsCard({ refreshKey }) {
  const [users, setUsers] = useState([]);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    let alive = true;
    api.getUsers().then((u) => alive && setUsers(u)).catch(() => {});
    return () => { alive = false; };
  }, [refreshKey]);

  async function add(id) {
    setBusyId(id);
    try {
      await api.sendFriendRequest(id);
      setUsers((us) => us.map((u) => (u.id === id ? { ...u, requestStatus: 'sent' } : u)));
    } catch { /* el error se ve en la página Usuarios */ }
    setBusyId(null);
  }

  const list = users.filter((u) => u.requestStatus !== 'received').slice(0, 5);

  return (
    <section className="card side-card">
      <div className="side-head">
        <h3>Sugerencias para ti</h3>
        <Link to="/usuarios" className="small">Ver todo</Link>
      </div>
      {list.length === 0 ? (
        <p className="muted small">No hay sugerencias por ahora.</p>
      ) : (
        <ul className="side-list">
          {list.map((u) => (
            <li key={u.id}>
              <Avatar user={u} size={40} />
              <div className="grow">
                <strong className="side-name">{u.fullName}</strong>
                <span className="muted small">@{u.username}</span>
              </div>
              {u.requestStatus === 'sent' ? (
                <span className="muted small">Enviada</span>
              ) : (
                <button type="button" className="link small" disabled={busyId === u.id} onClick={() => add(u.id)}>Agregar</button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
