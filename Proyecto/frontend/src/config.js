const env = import.meta.env;

export const config = {
  apiUrl: (env.VITE_API_URL || '').replace(/\/$/, ''),
  uploadUrl: env.VITE_UPLOAD_URL || '',
  wsUrl: env.VITE_WS_URL || '',
  translateUrl: env.VITE_TRANSLATE_URL || '',
  botUrl: env.VITE_BOT_URL || '',
  useMock: (env.VITE_USE_MOCK ?? 'true') === 'true',
};

// Idiomas para Amazon Translate (3 además del español, según el enunciado)
export const LANGUAGES = [
  { code: 'es', label: 'Español' },
  { code: 'en', label: 'Inglés' },
  { code: 'fr', label: 'Francés' },
  { code: 'pt', label: 'Portugués' },
];

// Carpetas del bucket de imágenes (semi1proyecto-g12-2s2026) (rúbrica 1.2)
export const S3_FOLDERS = {
  profile: 'Fotos_Perfil',
  posts: 'Fotos_Publicadas',
};
