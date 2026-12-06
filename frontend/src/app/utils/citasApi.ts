import type { EstadoCita, FormaDePago, Gasto } from "../types";
import { fetchWithRetry } from './fetchUtils';

const API_BASE_URL = 'http://localhost:5000/api';

// Configuración pública del servidor (qué integraciones están activas)
export interface ConfigAPI {
    googleCalendar: boolean;
}

export async function obtenerConfig(): Promise<ConfigAPI> {
    const response = await fetchWithRetry(`${API_BASE_URL}/config`);
    if (!response.ok) {
        throw new Error(`Error ${response.status}: ${response.statusText}`);
    }
    return response.json();
}

export interface CitaAPI {
    id: number;
    usuarioId: string;
    pacienteId?: number;
    identificador: string;
    tarifa: string;
    precio: number;
    duracion: number;
    ubicacion: string;
    sede: string;
    notas: string;
    fechaHora: string;
    estado: EstadoCita;
    googleEventId?: string;
    metodoPago?: FormaDePago | null; // null = sin cobrar
}

/**
 * Obtener todas las citas del backend
 */
export async function obtenerCitas(): Promise<CitaAPI[]> {
    try {
        const response = await fetchWithRetry(`${API_BASE_URL}/citas`);
        if (!response.ok) {
            throw new Error(`Error ${response.status}: ${response.statusText}`);
        }
        const data = await response.json();
        return data;
    } catch (error) {
        console.error('Error al obtener citas:', error);
        throw error;
    }
}

/**
 * Crear una nueva cita en el backend
 */
export async function crearCita(cita: Omit<CitaAPI, 'id'>): Promise<{ id: number; message: string }> {
    try {
        const response = await fetchWithRetry(`${API_BASE_URL}/citas`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(cita),
        });
        if (!response.ok) {
            throw new Error(`Error ${response.status}: ${response.statusText}`);
        }
        const data = await response.json();
        return data;
    } catch (error) {
        console.error('Error al crear cita:', error);
        throw error;
    }
}

/**
 * Actualizar una cita existente
 */
export async function actualizarCita(id: number, cita: Omit<CitaAPI, 'id'>): Promise<{ message: string }> {
    try {
        const response = await fetchWithRetry(`${API_BASE_URL}/citas/${id}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(cita),
        });
        if (!response.ok) {
            throw new Error(`Error ${response.status}: ${response.statusText}`);
        }
        const data = await response.json();
        return data;
    } catch (error) {
        console.error('Error al actualizar cita:', error);
        throw error;
    }
}

/**
 * Eliminar una cita
 */
export async function eliminarCita(id: number): Promise<{ message: string }> {
    try {
        const response = await fetchWithRetry(`${API_BASE_URL}/citas/${id}`, {
            method: 'DELETE',
            headers: {
                'Content-Type': 'application/json',
            },
        });
        if (!response.ok) {
            throw new Error(`Error ${response.status}: ${response.statusText}`);
        }
        const data = await response.json();
        return data;
    } catch (error) {
        console.error('Error al eliminar cita:', error);
        throw error;
    }
}

/**
 * Obtener gastos del backend filtrados por usuario
 */
export async function obtenerGastos(usuarioId?: string): Promise<Gasto[]> {
    try {
        const url = usuarioId 
            ? `${API_BASE_URL}/gastos?usuarioId=${encodeURIComponent(usuarioId)}`
            : `${API_BASE_URL}/gastos`;
        const response = await fetchWithRetry(url);
        if (!response.ok) {
            throw new Error(`Error ${response.status}: ${response.statusText}`);
        }
        const data = await response.json();
        return data;
    } catch (error) {
        console.error('Error al obtener gastos:', error);
        throw error;
    }
}

/**
 * Crear un nuevo gasto
 */
export async function crearGasto(gasto: Omit<Gasto, 'id'>): Promise<{ id: number; message: string }> {
    try {
        const response = await fetchWithRetry(`${API_BASE_URL}/gastos`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(gasto),
        });
        if (!response.ok) {
            throw new Error(`Error ${response.status}: ${response.statusText}`);
        }
        const data = await response.json();
        return data;
    } catch (error) {
        console.error('Error al crear gasto:', error);
        throw error;
    }
}

/**
 * Actualizar un gasto existente
 */
export async function actualizarGasto(id: number, gasto: Omit<Gasto, 'id'>): Promise<{ message: string }> {
    try {
        const response = await fetchWithRetry(`${API_BASE_URL}/gastos/${id}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(gasto),
        });
        if (!response.ok) {
            throw new Error(`Error ${response.status}: ${response.statusText}`);
        }
        const data = await response.json();
        return data;
    } catch (error) {
        console.error('Error al actualizar gasto:', error);
        throw error;
    }
}

/**
 * Eliminar un gasto
 */
export async function eliminarGasto(id: number): Promise<{ message: string }> {
    try {
        const response = await fetchWithRetry(`${API_BASE_URL}/gastos/${id}`, {
            method: 'DELETE',
            headers: {
                'Content-Type': 'application/json',
            },
        });
        if (!response.ok) {
            throw new Error(`Error ${response.status}: ${response.statusText}`);
        }
        const data = await response.json();
        return data;
    } catch (error) {
        console.error('Error al eliminar gasto:', error);
        throw error;
    }
}
// ==================== TARIFAS ====================

export interface TarifaAPI {
    id: number;
    nombre: string;
    precio: number;
    duracion: number;
}

/**
 * Obtener todas las tarifas del backend
 */
export async function obtenerTarifas(): Promise<TarifaAPI[]> {
    try {
        const response = await fetchWithRetry(`${API_BASE_URL}/tarifas`);
        if (!response.ok) {
            throw new Error(`Error ${response.status}: ${response.statusText}`);
        }
        const data = await response.json();
        return data;
    } catch (error) {
        console.error('Error al obtener tarifas:', error);
        throw error;
    }
}

/**
 * Crear una nueva tarifa en el backend
 */
export async function crearTarifa(tarifa: Omit<TarifaAPI, 'id'>): Promise<{ id: number; message: string }> {
    try {
        const response = await fetchWithRetry(`${API_BASE_URL}/tarifas`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(tarifa),
        });
        if (!response.ok) {
            throw new Error(`Error ${response.status}: ${response.statusText}`);
        }
        const data = await response.json();
        return data;
    } catch (error) {
        console.error('Error al crear tarifa:', error);
        throw error;
    }
}

/**
 * Actualizar una tarifa existente
 */
export async function actualizarTarifa(id: number, tarifa: Omit<TarifaAPI, 'id'>): Promise<{ message: string }> {
    try {
        const response = await fetchWithRetry(`${API_BASE_URL}/tarifas/${id}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(tarifa),
        });
        if (!response.ok) {
            throw new Error(`Error ${response.status}: ${response.statusText}`);
        }
        const data = await response.json();
        return data;
    } catch (error) {
        console.error('Error al actualizar tarifa:', error);
        throw error;
    }
}

/**
 * Eliminar una tarifa
 */
export async function eliminarTarifa(id: number): Promise<{ message: string }> {
    try {
        const response = await fetchWithRetry(`${API_BASE_URL}/tarifas/${id}`, {
            method: 'DELETE',
            headers: {
                'Content-Type': 'application/json',
            },
        });
        if (!response.ok) {
            throw new Error(`Error ${response.status}: ${response.statusText}`);
        }
        const data = await response.json();
        return data;
    } catch (error) {
        console.error('Error al eliminar tarifa:', error);
        throw error;
    }
}

// ==================== PACIENTES ====================

export interface PacienteAPI {
    id: number;
    usuarioId: string;
    identificador: string;
    createdAt?: string;
}

/**
 * Obtener todos los pacientes del backend
 */
export async function obtenerPacientes(): Promise<PacienteAPI[]> {
    try {
        const response = await fetchWithRetry(`${API_BASE_URL}/pacientes`);
        if (!response.ok) {
            throw new Error(`Error ${response.status}: ${response.statusText}`);
        }
        const data = await response.json();
        return data;
    } catch (error) {
        console.error('Error al obtener pacientes:', error);
        throw error;
    }
}

/**
 * Crear un nuevo paciente en el backend
 */
export async function crearPaciente(paciente: Omit<PacienteAPI, 'id' | 'createdAt'>): Promise<{ id: number; message: string }> {
    if (!paciente.usuarioId) {
        throw new Error('El usuarioId es requerido');
    }
    if (!paciente.identificador) {
        throw new Error('El identificador es requerido');
    }
    try {
        const response = await fetchWithRetry(`${API_BASE_URL}/pacientes`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(paciente),
        });
        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(`Error ${response.status}: ${errorData.error || response.statusText}`);
        }
        const data = await response.json();
        return data;
    } catch (error) {
        console.error('Error al crear paciente:', error);
        throw error;
    }
}


