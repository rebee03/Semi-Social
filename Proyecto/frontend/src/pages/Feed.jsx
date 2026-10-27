import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import CreatePost from '../components/CreatePost';
import PostCard from '../components/PostCard';
import { ProfileCard, RequestsCard, SuggestionsCard, TagsCard } from '../components/SideCards';
import { useAuth } from '../context/useAuth';
import { api } from '../api';

const byDateDesc = (a, b) => new Date(b.createdAt) - new Date(a.createdAt);

export default function Feed() {
  const { user } = useAuth();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  // Filtros en la URL: ?tag=Nature (etiqueta elegida) o ?q=nat (búsqueda del buscador)
  const [params, setParams] = useSearchParams();
  const selected = params.get('tag') || 'Todos';
  const query = params.get('q') || '';
  const q = query.trim().toLowerCase();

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

  // Al aceptar una solicitud cambian el feed, los amigos y las sugerencias
  function onFriendsChanged() {
    setRefreshKey((k) => k + 1);
    load();
  }

  const tags = useMemo(
    () => [...new Set(posts.flatMap((p) => p.labels || []))].sort((a, b) => a.localeCompare(b)),
    [posts],
  );

  const visiblePosts = useMemo(() => {
    const list = posts.filter((p) => {
      const labels = p.labels || [];
      if (selected !== 'Todos') return labels.includes(selected);
      if (q) return labels.some((l) => l.toLowerCase().includes(q));
      return true;
    });
    return [...list].sort(byDateDesc);
  }, [posts, selected, q]);

  const myPostCount = posts.filter((p) => p.author?.id === user.id).length;

  function selectTag(tag) {
    setParams(tag === 'Todos' ? {} : { tag });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function setQuery(value) {
    setParams(value ? { q: value } : {}, { replace: true });
  }

  function onCreated(post) {
    setPosts((ps) => [post, ...ps]);
    setParams({});
  }

  function onCommentAdded(postId, comment) {
    setPosts((ps) => ps.map((p) => (p.id === postId ? { ...p, comments: [...(p.comments || []), comment] } : p)));
  }

  return (
    <div className="home-layout">
      <aside className="home-left">
        <ProfileCard user={user} postCount={myPostCount} refreshKey={refreshKey} />
        <TagsCard tags={tags} selected={selected} onSelect={selectTag} query={query} onQuery={setQuery} />
      </aside>

      <section className="feed">
        <CreatePost user={user} onCreated={onCreated} />

        <div className="feed-divider">
          <span>
            {selected !== 'Todos' ? <>Etiqueta: <strong>#{selected}</strong></>
              : q ? <>Buscando: <strong>{query}</strong></>
                : <>Ordenar: <strong>Más recientes</strong></>}
          </span>
          {(selected !== 'Todos' || q) && (
            <button type="button" className="link small" onClick={() => setParams({})}>Quitar filtro</button>
          )}
        </div>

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
          <PostCard key={p.id} post={p} me={user} onTagClick={selectTag} onCommentAdded={onCommentAdded} />
        ))}
      </section>

      <aside className="home-right">
        <RequestsCard refreshKey={refreshKey} onChanged={onFriendsChanged} />
        <SuggestionsCard refreshKey={refreshKey} />
      </aside>
    </div>
  );
}
