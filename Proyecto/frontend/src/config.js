const env = import.meta.env;

export const config = {
  apiUrl: (env.VITE_API_URL || '').replace(/\/$/, ''),
  uploadUrl: env.VITE_UPLOAD_URL || '',
  wsUrl: env.VITE_WS_URL || '',
  useMock: (env.VITE_USE_MOCK ?? 'true') === 'true',
};

// Idiomas para Amazon Translate (3 además del español)
export const LANGUAGES = [
  { code: 'es', label: 'Español' },
  { code: 'en', label: 'Inglés' },
  { code: 'fr', label: 'Francés' },
  { code: 'pt', label: 'Portugués' },
];

// Carpetas del bucket semi1proyecto-g12 para almacenar fotos de perfil y fotos publicadas
export const S3_FOLDERS = {
  profile: 'Fotos_Perfil',
  posts: 'Fotos_Publicadas',
};