import { useState } from 'react';

export default function Avatar({ user, size = 40 }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const initials = (user?.fullName || user?.username || '?')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  const style = { width: size, height: size, fontSize: size * 0.4 };
  const src = user?.photoUrl;

  // Si la foto no carga (por ejemplo, el bucket no es público), se muestran las iniciales
  if (src && src !== failedSrc) {
    return (
      <img
        className="avatar"
        src={src}
        alt={user.fullName || 'Foto de perfil'}
        style={style}
        onError={() => setFailedSrc(src)}
      />
    );
  }
  return <span className="avatar avatar-fallback" style={style}>{initials}</span>;
}