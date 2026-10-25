export default function Avatar({ user, size = 40 }) {
  const initials = (user?.fullName || user?.username || '?')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  const style = { width: size, height: size, fontSize: size * 0.4 };
  if (user?.photoUrl) {
    return <img className="avatar" src={user.photoUrl} alt={user.fullName || 'Foto de perfil'} style={style} />;
  }
  return <span className="avatar avatar-fallback" style={style}>{initials}</span>;
}
