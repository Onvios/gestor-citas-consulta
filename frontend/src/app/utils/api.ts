// Dirección base de la API. Es relativa a propósito: el frontend llama a /api en su
// mismo origen y quien sirve la web reenvía esas peticiones al backend (en desarrollo,
// el proxy de vite.config.ts; en producción, nginx). Así no hace falta CORS y no hay
// direcciones como http://localhost:5000 escritas en el código.
export const API_BASE_URL = '/api';
