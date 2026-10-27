import { useState } from 'react';
import Avatar from './Avatar';
import TranslatableText from './TranslatableText';
import { IconComment, IconSend } from './icons';
import { api } from '../api';
import { formatDate } from '../utils/photo';
import { timeAgo } from '../utils/time';

const VISIBLE_COMMENTS = 2;

export default function PostCard({ post, me, onTagClick, onCommentAdded }) {
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [imgError, setImgError] = useState(false);

  const comments = post.comments || [];
  const hidden = Math.max(0, comments.length - VISIBLE_COMMENTS);
  const shown = showAll ? comments : comments.slice(-VISIBLE_COMMENTS);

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
      setShowAll(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="card post">
      <header className="post-header">
        <Avatar user={post.author} size={42} />
        <div className="grow">
          <strong>{post.author?.fullName}</strong>
          <div className="muted small" title={formatDate(post.createdAt)}>
            @{post.author?.username} · {timeAgo(post.createdAt)}
          </div>
        </div>
      </header>

      {post.description && <TranslatableText text={post.description} className="post-desc" />}

      {post.labels?.length > 0 && (
        <div className="hashtags">
          {post.labels.map((l) => (
            <button key={l} type="button" className="hashtag" onClick={() => onTagClick(l)}>#{l}</button>
          ))}
        </div>
      )}

            <div className="post-media">
        {imgError ? (
          <div className="post-media-error">No se pudo cargar la imagen</div>
        ) : (
          <img
            className="post-image"
            src={post.imageUrl}
            alt={post.description || 'Publicación'}
            loading="lazy"
            onError={() => setImgError(true)}
          />
        )}
      </div>

      <div className="post-stats">
        <span><IconComment size={18} /> {comments.length} {comments.length === 1 ? 'comentario' : 'comentarios'}</span>
      </div>

      <section className="comments">
        {hidden > 0 && !showAll && (
          <button type="button" className="link small" onClick={() => setShowAll(true)}>
            Ver los {comments.length} comentarios
          </button>
        )}
        {shown.map((c) => (
          <div key={c.id} className="comment">
            <Avatar user={c.author} size={32} />
            <div className="comment-body">
              <div className="small"><strong>{c.author?.fullName}</strong> <span className="muted">· {timeAgo(c.createdAt)}</span></div>
              <TranslatableText text={c.content} />
            </div>
          </div>
        ))}
        <form className="comment-form" onSubmit={submit}>
          <Avatar user={me} size={34} />
          <div className="comment-input">
            <input
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Escribe un comentario…"
              maxLength={500}
              aria-label="Escribe un comentario"
            />
            <button className="comment-send" disabled={busy || !comment.trim()} aria-label="Enviar comentario">
              <IconSend size={18} />
            </button>
          </div>
        </form>
        {error && <p className="error small">{error}</p>}
      </section>
    </article>
  );
}
