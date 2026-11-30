import { fetchWithRetry } from './fetchUtils';

interface GoogleResponse {
    authUrl?: string;
    googleEventId?: string;
    success?: boolean;
    message?: string;
    eventos?: unknown[];
    [key: string]: unknown;
}

const API_BASE_URL = 'http://localhost:5000/api';

/**
 * Obtener URL de autenticación con Google
 */
export async function obtenerUrlAutenticacionGoogle() {
    try {
        const response = await fetchWithRetry(`${API_BASE_URL}/google/auth-url`);
        if (!response.ok) {
            throw new Error(`Error ${response.status}: ${response.statusText}`);
        }
        const data = await response.json();
        return data.authUrl;
    } catch (error) {
        console.error('Error al obtener URL de autenticación:', error);
        throw error;
    }
}

/**
 * Verificar si el usuario está autenticado con Google Calendar
 */
export async function verificarAutenticacionGoogle(usuarioId: string): Promise<boolean> {
    try {
        const response = await fetchWithRetry(`${API_BASE_URL}/google/check-auth`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ usuarioId })
        });

        if (!response.ok) {
            console.warn(`Check-auth responded with status ${response.status}`);
            return false;
        }

        const data = await response.json() as {autenticado?: boolean};
        console.log(`✓ Check-auth response:`, data);
        return data.autenticado === true;
    } catch (error) {
        console.warn('Error al verificar autenticación de Google:', error);
        return false;
    }
}

/**
 * Autenticarse con Google Calendar
 */
export function autenticarConGoogle(userId: string): void {
    obtenerUrlAutenticacionGoogle()
        .then((authUrl: string) => {
            window.location.href = `${authUrl}&state=${encodeURIComponent(userId)}`;
        })
        .catch((error: Error) => {
            console.error('Error al autenticarse:', error);
            alert('Error al conectar con Google Calendar');
        });
}

/**
 * Sincronizar cita a Google Calendar
 */
export async function sincronizarCitaAGoogle(usuarioId: string, citaId: string, cita: unknown): Promise<GoogleResponse> {
    try {
        const response = await fetchWithRetry(`${API_BASE_URL}/google/sync-cita`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                usuarioId,
                citaId,
                cita  // Enviar la cita completa, no convertida
            })
        });

        if (!response.ok) {
            throw new Error(`Error ${response.status}: ${response.statusText}`);
        }

        const data = await response.json();
        console.log('✓ Cita sincronizada a Google Calendar:', (data as GoogleResponse).googleEventId);
        return data;
    } catch (error) {
        console.error('Error al sincronizar cita:', error);
        throw error;
    }
}

/**
 * Actualizar cita en Google Calendar
 */
export async function actualizarCitaEnGoogle(usuarioId: string, googleEventId: string, cita: unknown): Promise<GoogleResponse> {
    try {
        const response = await fetchWithRetry(`${API_BASE_URL}/google/sync-cita/${googleEventId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                usuarioId,
                cita,  // Enviar la cita completa, no convertida
                googleEventId
            })
        });

        if (!response.ok) {
            throw new Error(`Error ${response.status}: ${response.statusText}`);
        }

        const data = await response.json();
        console.log('✓ Cita actualizada en Google Calendar');
        return data;
    } catch (error) {
        console.error('Error al actualizar cita en Google:', error);
        throw error;
    }
}

/**
 * Eliminar cita de Google Calendar
 */
export async function eliminarCitaDeGoogle(usuarioId: string, googleEventId: string): Promise<GoogleResponse> {
    try {
        const response = await fetchWithRetry(`${API_BASE_URL}/google/sync-cita/${googleEventId}`, {
            method: 'DELETE',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                usuarioId,
                googleEventId
            })
        });

        if (!response.ok) {
            throw new Error(`Error ${response.status}: ${response.statusText}`);
        }

        const data = await response.json();
        console.log('✓ Cita eliminada de Google Calendar');
        return data;
    } catch (error) {
        console.error('Error al eliminar cita de Google:', error);
        throw error;
    }
}

/**
 * Importar eventos de Google Calendar a la app
 */
export async function importarEventosDeGoogle(usuarioId: string): Promise<GoogleResponse> {
    try {
        const response = await fetchWithRetry(`${API_BASE_URL}/google/importar-eventos`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ usuarioId })
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(`Error ${response.status}: ${(errorData as {error?: string}).error || response.statusText}`);
        }

        const data = await response.json();
        console.log('✓ Eventos importados de Google Calendar:', (data as GoogleResponse).citasImportadas);
        return data;
    } catch (error) {
        console.error('Error al importar eventos de Google:', error);
        throw error;
    }
}

/**
 * Sincronizar cambios desde Google Calendar hacia la app
 */
export async function sincronizarCambiosDeGoogle(usuarioId: string): Promise<GoogleResponse> {
    try {
        const response = await fetchWithRetry(`${API_BASE_URL}/google/sincronizar-cambios`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ usuarioId })
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(`Error ${response.status}: ${(errorData as {error?: string}).error || response.statusText}`);
        }

        const data = await response.json();
        console.log('Cambios sincronizados desde Google Calendar');
        return data;
    } catch (error) {
        console.error('Error al sincronizar cambios de Google:', error);
        throw error;
    }
}

/**
 * Desconectar de Google Calendar
 */
export async function desconectarDeGoogle(usuarioId: string): Promise<GoogleResponse> {
    try {
        const response = await fetchWithRetry(`${API_BASE_URL}/google/disconnect`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ usuarioId })
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(`Error ${response.status}: ${(errorData as {error?: string}).error || response.statusText}`);
        }

        const data = await response.json();
        console.log('Desconectado de Google Calendar');
        return data;
    } catch (error) {
        console.error('Error al desconectar de Google:', error);
        throw error;
    }
}



