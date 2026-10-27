import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Avatar from '../components/Avatar';
import { IconChat, IconSearch } from '../components/icons';
import { IconCheck, IconUserPlus, IconX } from '../components/iconsExtra';
import { api } from '../api';
import { timeAgo } from '../utils/time';

const notifyRequests = () => window.dispatchEvent(new Event('ss:requests-changed'));

const STATUS = {
  none: { label: 'Sin conectar', cls: 'st-neutral' },
  sent: { label: 'Solicitud enviada', cls: 'st-warn' },
  received: { label: 'Te envió solicitud', cls: 'st-info' },
  friend: { label: 'Amigos', cls: 'st-ok' },
};

export default function Users() {
  const navigate = useNavigate();
  const [tab, setTab] = useState('people');
  const [users, setUsers] = useState([]);
  const [requests, setRequests] = useState([]);
  const [friends, setFriends] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(
    () => Promise.all([api.getUsers(), api.getFriendRequests(), api.getFriends()])
      .then(([u, r, f]) => {
        setUsers(u);
        setRequests(r);
        setFriends(f);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false)),
    [],
  );

  useEffect(() => { load(); }, [load]);

  async function addFriend(id) {
    setBusyId(id);
    setError('');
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
    setError('');
    try {
      await api.respondFriendRequest(reqId, action);
      await load();
      notifyRequests();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  const q = query.trim().toLowerCase();
  const match = (u) => !q || u.fullName.toLowerCase().includes(q) || u.username.toLowerCase().includes(q);
  const requestFrom = (userId) => requests.find((r) => r.from.id === userId);

  const tabs = [
    { id: 'people', label: 'Personas', count: users.length },
    { id: 'requests', label: 'Solicitudes', count: requests.length },
    { id: 'friends', label: 'Amigos', count: friends.length },
  ];

  let rows = [];
  if (tab === 'people') rows = users.filter(match).map((u) => ({ key: u.id, user: u, status: u.requestStatus || 'none' }));
  if (tab === 'requests') rows = requests.filter((r) => match(r.from)).map((r) => ({ key: r.id, user: r.from, status: 'received', request: r }));
  if (tab === 'friends') rows = friends.filter(match).map((f) => ({ key: f.id, user: f, status: 'friend' }));

  function actions(row) {
    const { user: u, status } = row;
    if (status === 'friend') {
      return (
        <button type="button" className="btn btn-primary btn-xs" onClick={() => navigate(`/chat?con=${encodeURIComponent(u.id)}`)}>
          <IconChat size={15} /> Mensaje
        </button>
      );
    }
    if (status === 'received') {
      const r = row.request || requestFrom(u.id);
      if (!r) return null;
      return (
        <div className="people-actions">
          <button type="button" className="btn btn-primary btn-xs" disabled={busyId === r.id} onClick={() => respond(r.id, 'accept')}>
            <IconCheck size={15} /> Aceptar
          </button>
          <button type="button" className="btn btn-ghost btn-xs" disabled={busyId === r.id} onClick={() => respond(r.id, 'reject')} aria-label="Rechazar" title="Rechazar">
            <IconX size={15} />
          </button>
        </div>
      );
    }
    if (status === 'sent') return <span className="muted small">Esperando respuesta</span>;
    return (
      <button type="button" className="btn btn-xs people-add" disabled={busyId === u.id} onClick={() => addFriend(u.id)}>
        <IconUserPlus size={15} /> Agregar
      </button>
    );
  }

  return (
    <div className="people">
      <div className="people-top">
        <div className="segmented people-tabs" role="tablist">
          {tabs.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'active' : ''} onClick={() => setTab(t.id)}>
              {t.label}
              {t.count > 0 && <span className={`tab-count${t.id === 'requests' ? ' tab-count-accent' : ''}`}>{t.count}</span>}
            </button>
          ))}
        </div>
        <div className="people-summary muted small">
          <span>Personas: <strong>{users.length}</strong></span>
          <span>Amigos: <strong>{friends.length}</strong></span>
        </div>
      </div>

      <section className="card people-card">
        <header className="people-head">
          <h2>{tabs.find((t) => t.id === tab).label}</h2>
          <label className="people-search">
            <IconSearch size={18} />
            <span className="sr-only">Buscar por nombre</span>
            <input type="search" placeholder="Buscar por nombre o usuario…" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
        </header>

        {error && <p className="error small">{error}</p>}

        <div className="people-table-wrap">
          <table className="people-table">
            <thead>
              <tr>
                <th>Foto</th>
                <th>Nombre</th>
                <th className="col-user">Usuario</th>
                <th className="col-status">{tab === 'requests' ? 'Recibida' : 'Estado'}</th>
                <th className="col-action">Acción</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr><td colSpan={5} className="people-empty">Cargando…</td></tr>
              )}
              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan={5} className="people-empty">
                    {q ? 'Nadie coincide con la búsqueda.'
                      : tab === 'requests' ? 'No tienes solicitudes pendientes.'
                        : tab === 'friends' ? 'Aún no tienes amigos.'
                          : 'No hay otros usuarios para mostrar.'}
                  </td>
                </tr>
              )}
              {!loading && rows.map((row) => (
                <tr key={row.key}>
                  <td><Avatar user={row.user} size={40} /></td>
                  <td>
                    <strong className="people-name">{row.user.fullName}</strong>
                    <span className="people-sub muted small">@{row.user.username}</span>
                  </td>
                  <td className="col-user muted">@{row.user.username}</td>
                  <td className="col-status">
                    {tab === 'requests'
                      ? <span className="muted small">{timeAgo(row.request.createdAt)}</span>
                      : <span className={`status ${STATUS[row.status].cls}`}>{STATUS[row.status].label}</span>}
                  </td>
                  <td className="col-action">{actions(row)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
