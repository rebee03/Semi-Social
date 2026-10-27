import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api';

function getSessionId() {
  try {
    let id = sessionStorage.getItem('ss_bot_session');
    if (!id) {
      id = 'web-' + Math.random().toString(36).slice(2, 12);
      sessionStorage.setItem('ss_bot_session', id);
    }
    return id;
  } catch {
    return 'web-' + Math.random().toString(36).slice(2, 12);
  }
}

/** Botón flotante de acceso al bot de Amazon Lex (consultas sobre la facultad). */
export default function ChatbotWidget() {
  const sessionId = useMemo(getSessionId, []);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [msgs, setMsgs] = useState([
    { from: 'bot', text: '¡Hola! Soy el asistente de la Facultad de Ingeniería. Pregúntame por horarios o preguntas frecuentes.' },
  ]);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [msgs, open]);

  async function send(e) {
    e.preventDefault();
    const q = text.trim();
    if (!q || busy) return;
    setText('');
    setMsgs((m) => [...m, { from: 'me', text: q }]);
    setBusy(true);
    try {
      const r = await api.sendBotMessage(q, sessionId);
      const replies = r?.messages?.length ? r.messages : ['(Sin respuesta del bot)'];
      setMsgs((m) => [...m, ...replies.map((t) => ({ from: 'bot', text: t }))]);
    } catch (err) {
      setMsgs((m) => [...m, { from: 'bot', text: 'Error: ' + err.message, error: true }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="bot">
      {open && (
        <div className="bot-panel card">
          <header className="bot-header">
            <strong>Asistente FIUSAC</strong>
            <button type="button" className="icon-btn" onClick={() => setOpen(false)} aria-label="Cerrar">×</button>
          </header>
          <div className="bot-body">
            {msgs.map((m, i) => (
              <div key={i} className={`bubble ${m.from === 'me' ? 'mine' : 'theirs'}${m.error ? ' bubble-error' : ''}`}>{m.text}</div>
            ))}
            {busy && <div className="bubble theirs muted">Escribiendo…</div>}
            <div ref={endRef} />
          </div>
          <form className="bot-form" onSubmit={send}>
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Escribe tu pregunta…" />
            <button className="btn btn-primary" disabled={busy || !text.trim()}>Enviar</button>
          </form>
        </div>
      )}
      <button type="button" className="bot-fab" onClick={() => setOpen((o) => !o)} aria-label="Abrir asistente">
        {open ? '×' : '?'}
      </button>
    </div>
  );
}
