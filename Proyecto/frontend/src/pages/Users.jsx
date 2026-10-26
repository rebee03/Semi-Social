import { useCallback, useEffect, useState } from 'react';
import Avatar from '../components/Avatar';
import { api } from '../api';
import { formatDate } from '../utils/photo';

const notifyRequests = () => window.dispatchEvent(new Event('ss:requests-changed'));

export default function Users() {
  const [users, setUsers] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(
    () => Promise.all([api.getUsers(), api.getFriendRequests()])
      .then(([u, r]) => {
        setUsers(u);
        setRequests(r);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false)),
    [],
  );

  useEffect(() => { load(); }, [load]);

  async function addFriend(id) {
    setBusyId(id);
    try {
      await api.sendFriendRequest(id);
      setUsers((us) => us.map((u) => (u.id === id ? { ...u, requestStatus: 'sent' } : u)));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function respond(reqId, action) {
    setBusyId(reqId);
    try {
      await api.respondFriendRequest(reqId, action);
      setError('');
      await load();
      notifyRequests();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  const q = query.trim().toLowerCase();
  const filtered = users.filter((u) => !q || u.fullName.toLowerCase().includes(q) || u.username.toLowerCase().includes(q));

  return (
    <div className="narrow">
      {error && <p className="error card">{error}</p>}

      <section className="card">
        <h3>Solicitudes de amistad {requests.length > 0 && <span className="badge">{requests.length}</span>}</h3>
        {loading ? (
          <p className="muted">Cargando…</p>
        ) : requests.length === 0 ? (
          <p className="muted">No tienes solicitudes pendientes.</p>
        ) : (
          <ul className="user-list">
            {requests.map((r) => (
              <li key={r.id}>
                <Avatar user={r.from} />
                <div className="grow">
                  <strong>{r.from.fullName}</strong>
                  <div className="muted small">@{r.from.username} · {formatDate(r.createdAt)}</div>
                </div>
                <button type="button" className="btn btn-primary btn-sm" disabled={busyId === r.id} onClick={() => respond(r.id, 'accept')}>Aceptar</button>
                <button type="button" className="btn btn-ghost btn-sm" disabled={busyId === r.id} onClick={() => respond(r.id, 'reject')}>Rechazar</button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card">
        <div className="row-between">
          <h3>Personas que quizá conozcas</h3>
          <input type="search" className="input-sm" placeholder="Buscar por nombre…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <p className="muted small">Tus amigos aparecen en la sección de Chat.</p>
        {loading ? (
          <p className="muted">Cargando…</p>
        ) : filtered.length === 0 ? (
          <p className="muted">No hay otros usuarios para mostrar.</p>
        ) : (
          <ul className="user-list">
            {filtered.map((u) => (
              <li key={u.id}>
                <Avatar user={u} />
                <div className="grow">
                  <strong>{u.fullName}</strong>
                  <div className="muted small">@{u.username}</div>
                </div>
                {u.requestStatus === 'sent' && <span className="pill">Solicitud enviada</span>}
                {u.requestStatus === 'received' && <span className="pill pill-accent">Te envió solicitud ↑</span>}
                {(!u.requestStatus || u.requestStatus === 'none') && (
                  <button type="button" className="btn btn-sm" disabled={busyId === u.id} onClick={() => addFriend(u.id)}>Agregar amigo</button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
