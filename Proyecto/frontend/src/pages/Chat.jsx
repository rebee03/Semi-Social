import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { useChatSocket } from '../hooks/useChatSocket';
import Avatar from '../components/Avatar';
import { api } from '../api';
import { config } from '../config';

const STATUS_LABEL = { online: 'En línea', connecting: 'Conectando…', offline: 'Reconectando…', disabled: 'Sin WebSocket (modo HTTP)' };
// Respaldo: con 2 instancias EC2 detrás del ALB, dos amigos pueden quedar conectados a
// instancias distintas. Recargar el historial cada pocos segundos garantiza que el mensaje llegue.
const POLL_MS = 5000;

export default function Chat() {
  const { user } = useAuth();
  const [friends, setFriends] = useState([]);
  const [loadingFriends, setLoadingFriends] = useState(true);
  const [active, setActive] = useState(null);
  const [messages, setMessages] = useState([]);
  const [unread, setUnread] = useState({});
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const activeRef = useRef(null);
  const endRef = useRef(null);

  const merge = useCallback((incoming) => {
    setMessages((prev) => {
      const map = new Map(prev.map((m) => [m.id, m]));
      incoming.forEach((m) => map.set(m.id, m));
      return [...map.values()].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    });
  }, []);

  const { send, status } = useChatSocket((msg) => {
    const a = activeRef.current;
    if (a && (msg.from === a.id || msg.to === a.id)) merge([msg]);
    else if (msg.from !== user.id) setUnread((u) => ({ ...u, [msg.from]: (u[msg.from] || 0) + 1 }));
  });

  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  function openChat(friend) {
    setActive(friend);
    setMessages([]);
    setError('');
    if (friend) setUnread((u) => ({ ...u, [friend.id]: 0 }));
  }

  useEffect(() => {
    api.getFriends()
      .then(setFriends)
      .catch((e) => setError(e.message))
      .finally(() => setLoadingFriends(false));
  }, []);

  useEffect(() => {
    if (!active) return undefined;
    let alive = true;
    const fetchHistory = () =>
      api.getMessages(active.id).then((m) => alive && merge(m)).catch((e) => alive && setError(e.message));
    fetchHistory();
    const timer = config.useMock ? null : setInterval(fetchHistory, POLL_MS);
    return () => {
      alive = false;
      if (timer) clearInterval(timer);
    };
  }, [active, merge]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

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

  return (
    <div className={`chat card${active ? ' has-active' : ''}`}>
      <aside className="chat-friends">
        <h3>Amigos</h3>
        {loadingFriends && <p className="muted small">Cargando…</p>}
        {!loadingFriends && friends.length === 0 && (
          <p className="muted small">Aún no tienes amigos. <Link to="/usuarios">Busca usuarios</Link> y envíales una solicitud.</p>
        )}
        <ul>
          {friends.map((f) => (
            <li key={f.id}>
              <button type="button" className={`friend${active?.id === f.id ? ' active' : ''}`} onClick={() => openChat(f)}>
                <Avatar user={f} size={36} />
                <span className="grow">{f.fullName}</span>
                {unread[f.id] > 0 && <span className="badge">{unread[f.id]}</span>}
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <section className="chat-main">
        {!active ? (
          <div className="center muted chat-empty">Selecciona un amigo para conversar.</div>
        ) : (
          <>
            <header className="chat-header">
              <button type="button" className="icon-btn show-sm" onClick={() => openChat(null)} aria-label="Volver">←</button>
              <Avatar user={active} size={36} />
              <div className="grow">
                <strong>{active.fullName}</strong>
                <div className="small muted"><span className={`dot dot-${status}`} /> {STATUS_LABEL[status]}</div>
              </div>
            </header>
            <div className="chat-messages">
              {messages.length === 0 && <p className="center muted small">Sin mensajes todavía. ¡Saluda!</p>}
              {messages.map((m) => (
                <div key={m.id} className={`bubble ${m.from === user.id ? 'mine' : 'theirs'}`}>
                  {m.content}
                  <time>{new Date(m.createdAt).toLocaleTimeString('es-GT', { hour: '2-digit', minute: '2-digit' })}</time>
                </div>
              ))}
              <div ref={endRef} />
            </div>
            {error && <p className="error small chat-error">{error}</p>}
            <form className="chat-form" onSubmit={submit}>
              <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Escribe un mensaje…" maxLength={1000} />
              <button className="btn btn-primary" disabled={!text.trim()}>Enviar</button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
