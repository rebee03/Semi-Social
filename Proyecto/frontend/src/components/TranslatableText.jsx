import { useState } from 'react';
import { api } from '../api';
import { LANGUAGES } from '../config';
import { IconGlobe } from './icons';

/** Texto con opción "Traducir" (Amazon Translate). Cachea cada idioma ya traducido. */
export default function TranslatableText({ text, className = '' }) {
  const [lang, setLang] = useState('orig');
  const [cache, setCache] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);

  if (!text) return null;

  async function choose(code) {
    setError('');
    setLang(code);
    if (code === 'orig' || cache[code]) return;
    setLoading(true);
    try {
      const r = await api.translateText(text, code);
      setCache((c) => ({ ...c, [code]: r.translatedText }));
        } catch (e) {
      console.error('Error de traducción:', e);
      setError('La traducción no está disponible en este momento.');
      setLang('orig');
    } finally {
      setLoading(false);
    }
  }

  const shown = lang === 'orig' ? text : cache[lang];

  return (
    <div className={`translatable ${className}`}>
      <p className="tt-text">{loading ? 'Traduciendo…' : shown}</p>
      <div className="tt-bar">
        {!open ? (
          <button type="button" className="translate-btn" onClick={() => setOpen(true)}><IconGlobe size={15} /> Traducir</button>
        ) : (
          <>
            {[{ code: 'orig', label: 'Original' }, ...LANGUAGES].map((l) => (
              <button
                key={l.code}
                type="button"
                className={`chip chip-sm${lang === l.code ? ' active' : ''}`}
                onClick={() => choose(l.code)}
                disabled={loading}
              >
                {l.label}
              </button>
            ))}
          </>
        )}
      </div>
      {error && <p className="error small">{error}</p>}
    </div>
  );
}
