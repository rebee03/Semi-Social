import { useState } from 'react';
import Avatar from './Avatar';
import TranslatableText from './TranslatableText';
import { api } from '../api';
import { formatDate } from '../utils/photo';

export default function PostCard({ post, onTagClick, onCommentAdded }) {
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    const content = comment.trim();
    if (!content) return;
    setBusy(true);
    setError('');
    try {
      const saved = await api.addComment(post.id, content);
      onCommentAdded(post.id, saved);
      setComment('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="card post">
      <header className="post-header">
        <Avatar user={post.author} />
        <div>
          <strong>{post.author?.fullName}</strong>
          <div className="muted small">@{post.author?.username} · {formatDate(post.createdAt)}</div>
        </div>
      </header>

      {post.description && <TranslatableText text={post.description} className="post-desc" />}

      <img className="post-image" src={post.imageUrl} alt={post.description || 'Publicación'} loading="lazy" />

      {post.labels?.length > 0 && (
        <div className="tags">
          {post.labels.map((l) => (
            <button key={l} type="button" className="chip chip-sm" onClick={() => onTagClick(l)}>#{l}</button>
          ))}
        </div>
      )}

      <section className="comments">
        <h4 className="muted small">Comentarios ({post.comments?.length || 0})</h4>
        {post.comments?.map((c) => (
          <div key={c.id} className="comment">
            <Avatar user={c.author} size={30} />
            <div className="comment-body">
              <div className="small"><strong>{c.author?.fullName}</strong> <span className="muted">· {formatDate(c.createdAt)}</span></div>
              <TranslatableText text={c.content} />
            </div>
          </div>
        ))}
        <form className="comment-form" onSubmit={submit}>
          <input
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Escribe un comentario…"
            maxLength={500}
          />
          <button className="btn" disabled={busy || !comment.trim()}>{busy ? '…' : 'Comentar'}</button>
        </form>
        {error && <p className="error small">{error}</p>}
      </section>
    </article>
  );
}
