// "hace 5 min", "hace 3 h", "ayer", o la fecha si es más antigua
export function timeAgo(value) {
  const date = new Date(value);
  const diff = (Date.now() - date.getTime()) / 1000;
  if (Number.isNaN(diff)) return '';
  if (diff < 60) return 'justo ahora';
  if (diff < 3600) return `hace ${Math.floor(diff / 60)} min`;
  if (diff < 86400) return `hace ${Math.floor(diff / 3600)} h`;
  if (diff < 172800) return 'ayer';
  if (diff < 604800) return `hace ${Math.floor(diff / 86400)} días`;
  return date.toLocaleDateString('es-GT', { day: 'numeric', month: 'short', year: 'numeric' });
}
