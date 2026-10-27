import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { useChatSocket } from '../hooks/useChatSocket';
import Avatar from '../components/Avatar';
import { IconSearch, IconSend } from '../components/icons';
import { IconArrowLeft, IconClock } from '../components/iconsExtra';
import { api } from '../api';
import { config } from '../config';

const STATUS_LABEL = { online: 'En línea', connecting: 'Conectando…', offline: 'Reconectando…', disabled: 'Sin WebSocket (modo HTTP)' };
// Respaldo: con 2 instancias EC2 detrás del ALB, recargar el historial cada pocos segundos
// garantiza que el mensaje llegue aunque el WebSocket falle.
const POLL_MS = 5000;

const hour = (d) => new Date(d).toLocaleTimeString('es-GT', { hour: '2-digit', minute: '2-digit' });

function dayLabel(value) {
  const d = new Date(value);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Hoy';
  if (d.toDateString() === yesterday.toDateString()) return 'Ayer';
  return d.toLocaleDateString('es-GT', { day: 'numeric', month: 'long', year: 'numeric' });
}

// Para la lista de amigos: la hora si es de hoy, si no la fecha corta
function shortWhen(value) {
  const label = dayLabel(value);
  if (label === 'Hoy') return hour(value);
  if (label === 'Ayer') return 'Ayer';
  return new Date(value).toLocaleDateString('es-GT', { day: 'numeric', month: 'short' });
}

// Agrupa los mensajes por día para mostrar separadores ("Hoy", "Ayer", fecha)
function groupByDay(messages) {
  const groups = [];
  messages.forEach((m) => {
    const day = dayLabel(m.createdAt);
    const current = groups[groups.length - 1];
    if (current && current.day === day) current.items.push(m);
    else groups.push({ day, items: [m] });
  });
  return groups;
}

export default function Chat() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const [initialFriendId] = useState(() => params.get('con'));

  const [friends, setFriends] = useState([]);
  const [lastByFriend, setLastByFriend] = useState({});
  const [loadingFriends, setLoadingFriends] = useState(true);
  const [active, setActive] = useState(null);
  const [messages, setMessages] = useState([]);
  const [unread, setUnread] = useState({});
  const [filter, setFilter] = useState('');
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const activeRef = useRef(null);
  const threadRef = useRef(null);

  const merge = useCallback((incoming) => {
    setMessages((prev) => {
      const map = new Map(prev.map((m) => [m.id, m]));
      incoming.forEach((m) => map.set(m.id, m));
      return [...map.values()].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    });
  }, []);

  // Guarda el último mensaje de cada conversación para la vista previa
  const remember = useCallback((m) => {
    if (!m) return;
    const friendId = m.from === user.id ? m.to : m.from;
    setLastByFriend((prev) => {
      const old = prev[friendId];
      if (old && new Date(old.createdAt) >= new Date(m.createdAt)) return prev;
      return { ...prev, [friendId]: m };
    });
  }, [user.id]);

  const { send, status } = useChatSocket((msg) => {
    remember(msg);
    const a = activeRef.current;
    if (a && (msg.from === a.id || msg.to === a.id)) merge([msg]);
    else if (msg.from !== user.id) setUnread((u) => ({ ...u, [msg.from]: (u[msg.from] || 0) + 1 }));
  });

  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  // Amigos + último mensaje de cada uno
  useEffect(() => {
    let alive = true;
    api.getFriends()
      .then(async (list) => {
        if (!alive) return;
        setFriends(list);
        const preset = initialFriendId && list.find((f) => String(f.id) === initialFriendId);
        if (preset) setActive(preset);
        const histories = await Promise.all(list.map((f) => api.getMessages(f.id).catch(() => [])));
        if (!alive) return;
        const map = {};
        list.forEach((f, i) => {
          const h = histories[i];
          if (h.length) map[f.id] = h[h.length - 1];
        });
        setLastByFriend(map);
      })
      .catch((e) => alive && setError(e.message))
      .finally(() => alive && setLoadingFriends(false));
    return () => { alive = false; };
  }, [initialFriendId]);

  // Historial de la conversación abierta
  useEffect(() => {
    if (!active) return undefined;
    let alive = true;
    const fetchHistory = () =>
      api.getMessages(active.id)
        .then((m) => {
          if (!alive) return;
          merge(m);
          remember(m[m.length - 1]);
        })
        .catch((e) => alive && setError(e.message));
    fetchHistory();
    const timer = config.useMock ? null : setInterval(fetchHistory, POLL_MS);
    return () => {
      alive = false;
      if (timer) clearInterval(timer);
    };
  }, [active, merge, remember]);

  // Bajar al último mensaje (solo dentro de la conversación, no toda la página)
  useEffect(() => {
    const el = threadRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  function openChat(friend) {
    setActive(friend);
    setMessages([]);
    setError('');
    if (friend) setUnread((u) => ({ ...u, [friend.id]: 0 }));
  }

  async function submit(e) {
    e.preventDefault();
    const content = text.trim();
    if (!content || !active) return;
    setText('');
    setError('');
    try {
      await send(active.id, content);
    } catch (err) {
      setError(err.message);
      setText(content);
    }
  }

  // Amigos ordenados por conversación más reciente y filtrados por nombre
  const visibleFriends = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return friends
      .filter((f) => !q || f.fullName.toLowerCase().includes(q) || f.username.toLowerCase().includes(q))
      .sort((a, b) => {
        const ta = lastByFriend[a.id] ? new Date(lastByFriend[a.id].createdAt).getTime() : 0;
        const tb = lastByFriend[b.id] ? new Date(lastByFriend[b.id].createdAt).getTime() : 0;
        return tb - ta || a.fullName.localeCompare(b.fullName);
      });
  }, [friends, lastByFriend, filter]);

  const groups = useMemo(() => groupByDay(messages), [messages]);

  return (
    <div className={`messenger card${active ? ' has-active' : ''}`}>
      <aside className="msg-list">
        <header className="msg-list-head">
          <h2>Mensajes</h2>
          <span className="pill">{friends.length} {friends.length === 1 ? 'amigo' : 'amigos'}</span>
        </header>
        <label className="msg-search">
          <IconSearch size={18} />
          <span className="sr-only">Buscar amigo</span>
          <input type="search" placeholder="Buscar amigo…" value={filter} onChange={(e) => setFilter(e.target.value)} />
        </label>

        <div className="msg-convos">
          {loadingFriends && <p className="muted small msg-pad">Cargando…</p>}
          {!loadingFriends && friends.length === 0 && (
            <p className="muted small msg-pad">
              Aún no tienes amigos. <Link to="/usuarios">Busca usuarios</Link> y envíales una solicitud.
            </p>
          )}
          {visibleFriends.map((f) => {
            const last = lastByFriend[f.id];
            return (
              <button key={f.id} type="button" className={`convo${active?.id === f.id ? ' active' : ''}`} onClick={() => openChat(f)}>
                <Avatar user={f} size={46} />
                <span className="convo-body">
                  <span className="convo-top">
                    <strong>{f.fullName}</strong>
                    {unread[f.id] > 0 && <span className="badge">{unread[f.id]}</span>}
                  </span>
                  <span className="convo-preview">
                    {last ? `${last.from === user.id ? 'Tú: ' : ''}${last.content}` : `@${f.username}`}
                  </span>
                  {last && (
                    <span className="convo-time"><IconClock size={13} /> {shortWhen(last.createdAt)}</span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </aside>

      <section className="msg-main">
        {!active ? (
          <div className="msg-empty">
            <p className="muted">Selecciona un amigo para conversar.</p>
          </div>
        ) : (
          <>
            <header className="msg-head">
              <button type="button" className="round-btn msg-back" onClick={() => openChat(null)} aria-label="Volver">
                <IconArrowLeft size={18} />
              </button>
              <Avatar user={active} size={42} />
              <div className="grow">
                <strong>{active.fullName}</strong>
                <div className="small muted"><span className={`dot dot-${status}`} /> {STATUS_LABEL[status]}</div>
              </div>
            </header>

            <div className="msg-thread" ref={threadRef}>
              {messages.length === 0 && <p className="center muted small">Sin mensajes todavía. ¡Saluda!</p>}
              {groups.map((g) => (
                <div key={g.day} className="msg-group">
                  <div className="msg-day"><span>{g.day}</span></div>
                  {g.items.map((m) => (
                    <div key={m.id} className={`msg-row ${m.from === user.id ? 'mine' : 'theirs'}`}>
                      <div className="msg-bubble">{m.content}</div>
                      <time>{hour(m.createdAt)}</time>
                    </div>
                  ))}
                </div>
              ))}
            </div>

            {error && <p className="error small msg-error">{error}</p>}
            <form className="msg-compose" onSubmit={submit}>
              <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Escribe un mensaje…" maxLength={1000} aria-label="Escribe un mensaje" />
              <button className="msg-send" disabled={!text.trim()} aria-label="Enviar mensaje">
                <IconSend size={18} />
              </button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
