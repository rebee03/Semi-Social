import { useCallback, useEffect, useMemo, useState } from 'react';
import CreatePost from '../components/CreatePost';
import PostCard from '../components/PostCard';
import { api } from '../api';

const byDateDesc = (a, b) => new Date(b.createdAt) - new Date(a.createdAt);

export default function Feed() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState('Todos');
  const [search, setSearch] = useState('');

  const load = useCallback(
    () => api.getFeed()
      .then(setPosts)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false)),
    [],
  );

  useEffect(() => { load(); }, [load]);

  function retry() {
    setLoading(true);
    setError('');
    load();
  }

  // Filtros: "Todos" + etiquetas únicas que Rekognition generó para las publicaciones visibles
  const tags = useMemo(
    () => [...new Set(posts.flatMap((p) => p.labels || []))].sort((a, b) => a.localeCompare(b)),
    [posts],
  );
  const q = search.trim().toLowerCase();
  const visibleTags = q ? tags.filter((t) => t.toLowerCase().includes(q)) : tags;

  const visiblePosts = useMemo(() => {
    const list = posts.filter((p) => {
      const labels = p.labels || [];
      if (selected !== 'Todos') return labels.includes(selected);
      if (q) return labels.some((l) => l.toLowerCase().includes(q));
      return true;
    });
    return [...list].sort(byDateDesc);
  }, [posts, selected, q]);

  function selectTag(tag) {
    setSelected(tag);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function onCreated(post) {
    setPosts((ps) => [post, ...ps]);
    setSelected('Todos');
  }

  function onCommentAdded(postId, comment) {
    setPosts((ps) => ps.map((p) => (p.id === postId ? { ...p, comments: [...(p.comments || []), comment] } : p)));
  }

  return (
    <div className="feed-layout">
      <aside className="filters card">
        <h3>Filtrar por etiqueta</h3>
        <input
          type="search"
          placeholder="Buscar etiqueta…"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setSelected('Todos');
          }}
        />
        <div className="tag-list">
          <button type="button" className={`chip${selected === 'Todos' ? ' active' : ''}`} onClick={() => setSelected('Todos')}>Todos</button>
          {visibleTags.map((t) => (
            <button key={t} type="button" className={`chip${selected === t ? ' active' : ''}`} onClick={() => setSelected(t)}>{t}</button>
          ))}
          {q && visibleTags.length === 0 && <p className="muted small">Ninguna etiqueta coincide.</p>}
        </div>
      </aside>

      <section className="feed">
        <CreatePost onCreated={onCreated} />

        {selected !== 'Todos' && (
          <div className="filter-banner">
            Mostrando publicaciones con <strong>#{selected}</strong>
            <button type="button" className="link" onClick={() => setSelected('Todos')}>Quitar filtro</button>
          </div>
        )}

        {loading && <p className="center muted">Cargando publicaciones…</p>}
        {error && (
          <div className="card error-card">
            <p className="error">{error}</p>
            <button type="button" className="btn" onClick={retry}>Reintentar</button>
          </div>
        )}
        {!loading && !error && visiblePosts.length === 0 && (
          <div className="card empty">
            {posts.length === 0
              ? 'Aún no hay publicaciones. ¡Crea la primera o agrega amigos para ver las suyas!'
              : 'No hay publicaciones con ese filtro.'}
          </div>
        )}
        {visiblePosts.map((p) => (
          <PostCard key={p.id} post={p} onTagClick={selectTag} onCommentAdded={onCommentAdded} />
        ))}
      </section>
    </div>
  );
}
