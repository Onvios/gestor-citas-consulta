import { fetchWithRetry } from './fetchUtils';

const API_BASE_URL = 'http://localhost:5000/api';

// Usuario tal como lo devuelve el backend (nunca incluye la contraseña)
export interface Usuario {
    id: string;
    nombre: string;
    email: string;
    sede: string | null;
}

// Si las credenciales son correctas, el servidor responde con el usuario y deja la
// cookie de sesión (httpOnly: este código no la ve ni la necesita tocar).
export async function iniciarSesion(email: string, password: string): Promise<Usuario> {
    const response = await fetchWithRetry(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new Error(data.error || 'No se pudo iniciar sesión');
    }
    return data;
}

export async function cerrarSesion(): Promise<void> {
    await fetchWithRetry(`${API_BASE_URL}/auth/logout`, { method: 'POST' });
}

// Devuelve el usuario de la sesión actual, o null si no hay sesión
export async function obtenerUsuarioActual(): Promise<Usuario | null> {
    const response = await fetchWithRetry(`${API_BASE_URL}/auth/me`);
    if (response.status === 401) return null;
    if (!response.ok) {
        throw new Error(`Error ${response.status}: ${response.statusText}`);
    }
    return response.json();
}
