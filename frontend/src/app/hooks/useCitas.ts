import { useEffect, useState } from "react";
import type { Cita, FormaDePago, Paciente } from "../types";
import {
  obtenerCitas,
  obtenerPacientes,
  crearCita as crearCitaBackend,
  actualizarCita as actualizarCitaBackend,
  eliminarCita as eliminarCitaBackend,
  crearPaciente as crearPacienteBackend,
} from "../utils/citasApi";
import {
  sincronizarCitaAGoogle,
  actualizarCitaEnGoogle,
  eliminarCitaDeGoogle,
} from "../utils/googleCalendarApi";
import { convertirCita, convertirPaciente } from "../utils/convertir";
import { generarIdentificadorPaciente } from "../utils/generarIdentificador";

interface OpcionesGoogle {
  activo: boolean; // si es false, no se toca Google Calendar
  notificar: (texto: string, ms?: number) => void;
}

const mensajeDe = (error: unknown) => (error instanceof Error ? error.message : String(error));

// Citas y pacientes de la usuaria: carga, crear, editar, borrar, cobrar y cancelar.
export function useCitas(usuarioId: string, google: OpcionesGoogle) {
  const [citas, setCitas] = useState<Cita[]>([]);
  const [pacientes, setPacientes] = useState<Paciente[]>([]);

  // Se carga al montar. AreaPrivada se monta de nuevo con cada sesión.
  useEffect(() => {
    let cancelado = false; // ignora la respuesta si el componente ya se desmontó
    Promise.all([obtenerCitas(), obtenerPacientes()])
      .then(([citasDelBackend, pacientesDelBackend]) => {
        if (cancelado) return;
        setCitas(citasDelBackend.map(convertirCita));
        setPacientes(pacientesDelBackend.map(convertirPaciente));
      })
      .catch((error) => console.warn("No se pudieron cargar las citas:", error));
    return () => {
      cancelado = true;
    };
  }, []);

  // Vuelve a pedir las citas al servidor. Se usa después de crear, editar, importar o
  // sincronizar: el servidor es quien calcula el estado real (p. ej. "realizada").
  const recargarCitas = async () => {
    try {
      setCitas((await obtenerCitas()).map(convertirCita));
    } catch (error) {
      console.warn("No se pudieron recargar las citas:", error);
    }
  };

  const obtenerOCrearPaciente = async (identificador: string): Promise<Paciente> => {
    const normalizado = identificador.trim().toUpperCase();
    const existente = pacientes.find((p) => p.identificador === normalizado);
    if (existente) return existente;

    let id: number;
    try {
      id = (await crearPacienteBackend({ usuarioId, identificador: normalizado })).id;
    } catch (error) {
      console.error("Error al crear paciente en backend:", error);
      id = Date.now(); // se guarda solo en local; el backend lo crea al guardar la cita
    }
    const nuevo: Paciente = { id, usuarioId, identificador: normalizado, createdAt: new Date().toISOString() };
    setPacientes((prev) => [...prev, nuevo]);
    return nuevo;
  };

  const crearCita = async (nuevaCita: Omit<Cita, "id">) => {
    try {
      const paciente = await obtenerOCrearPaciente(nuevaCita.identificador);
      const response = await crearCitaBackend({
        usuarioId,
        pacienteId: paciente.id,
        identificador: paciente.identificador,
        tarifa: nuevaCita.tarifa,
        precio: nuevaCita.precio,
        duracion: nuevaCita.duracion,
        ubicacion: nuevaCita.ubicacion,
        sede: nuevaCita.sede,
        notas: nuevaCita.notas,
        fechaHora: nuevaCita.fechaHora,
        estado: nuevaCita.estado,
        metodoPago: nuevaCita.metodoPago ?? null,
      });

      const citaCreada: Cita = {
        id: response.id,
        ...nuevaCita,
        pacienteId: paciente.id,
        identificador: paciente.identificador,
      };
      // Actualización optimista: la pantalla la muestra ya
      setCitas((prev) => [...prev, citaCreada]);

      if (google.activo) {
        try {
          await sincronizarCitaAGoogle(usuarioId, String(response.id), citaCreada);
          google.notificar("✓ Cita sincronizada a Google Calendar");
        } catch (error) {
          console.warn("No se pudo sincronizar con Google Calendar:", mensajeDe(error));
          google.notificar(`⚠️ Cita creada, pero no se pudo sincronizar a Google Calendar: ${mensajeDe(error)}`, 4000);
        }
      }

      // Y ahora se corrige con lo que devuelve el servidor (estado calculado, googleEventId...)
      await recargarCitas();
    } catch (error) {
      throw new Error(mensajeDe(error)); // el modal muestra el error
    }
  };

  const actualizarCita = async (citaActualizada: Cita) => {
    try {
      const paciente = await obtenerOCrearPaciente(citaActualizada.identificador);
      const citaLocal = { ...citaActualizada, pacienteId: paciente.id, identificador: paciente.identificador };

      // Actualización optimista
      setCitas((prev) => prev.map((c) => (c.id === citaActualizada.id ? citaLocal : c)));

      await actualizarCitaBackend(citaActualizada.id, {
        usuarioId,
        pacienteId: paciente.id,
        identificador: paciente.identificador,
        tarifa: citaActualizada.tarifa,
        precio: citaActualizada.precio,
        duracion: citaActualizada.duracion,
        ubicacion: citaActualizada.ubicacion,
        sede: citaActualizada.sede,
        notas: citaActualizada.notas,
        fechaHora: citaActualizada.fechaHora,
        estado: citaActualizada.estado,
        metodoPago: citaActualizada.metodoPago,
      });

      if (google.activo && citaActualizada.googleEventId) {
        try {
          await actualizarCitaEnGoogle(usuarioId, citaActualizada.googleEventId, citaLocal);
        } catch (error) {
          console.warn("No se pudo sincronizar con Google Calendar:", mensajeDe(error));
        }
      }

      // Corregir la actualización optimista con el estado real del servidor
      await recargarCitas();
    } catch (error) {
      // Si algo falla, se deshace el cambio local volviendo a cargar desde el servidor
      await recargarCitas();
      throw new Error(mensajeDe(error)); // el modal muestra el error
    }
  };

  const eliminarCita = async (id: number) => {
    if (!window.confirm("¿Seguro que quieres borrar esta cita?")) return;

    const cita = citas.find((c) => c.id === id);
    if (google.activo && cita?.googleEventId) {
      try {
        await eliminarCitaDeGoogle(usuarioId, cita.googleEventId);
      } catch (error) {
        console.warn("No se pudo eliminar de Google Calendar:", mensajeDe(error));
        google.notificar(`⚠️ Cita eliminada, pero error en Google Calendar: ${mensajeDe(error)}`, 4000);
      }
    }

    try {
      await eliminarCitaBackend(id);
    } catch (error) {
      console.error("Error al eliminar cita:", error);
    }
    setCitas((prev) => prev.filter((c) => c.id !== id));
  };

  const cobrarCita = (cita: Cita, metodoPago: FormaDePago) =>
    actualizarCita({ ...cita, estado: "realizadas", metodoPago });

  const cancelarCita = async (id: number) => {
    const cita = citas.find((c) => c.id === id);
    if (cita) await actualizarCita({ ...cita, estado: "cancelada" });
  };

  // Identificadores de paciente existentes, para el desplegable del modal
  const identificadoresDisponibles = pacientes
    .map((p) => p.identificador)
    .sort((a, b) => a.localeCompare(b));

  const nuevoIdentificador = () => generarIdentificadorPaciente(pacientes, usuarioId);

  return {
    citas,
    recargarCitas,
    crearCita,
    actualizarCita,
    eliminarCita,
    cobrarCita,
    cancelarCita,
    identificadoresDisponibles,
    nuevoIdentificador,
  };
}
