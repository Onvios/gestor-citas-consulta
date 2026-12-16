import { useEffect, useState } from "react";
import { obtenerConfig } from "../utils/citasApi";
import {
  importarEventosDeGoogle,
  sincronizarCambiosDeGoogle,
  verificarAutenticacionGoogle,
  desconectarDeGoogle,
} from "../utils/googleCalendarApi";

const MENSAJE_SIN_AUTENTICAR =
  "⚠️ No estás autenticado con Google Calendar.\n\nPor favor:\n1. Ve a Ajustes\n2. Click en 'Conectar Google Calendar'\n3. Completa la autenticación\n4. Vuelve al Calendario e intenta de nuevo";

// ¿Venimos de autorizar Google Calendar? El backend redirige con ?google_auth=success
function vieneDeLoginGoogle(): boolean {
  return new URLSearchParams(window.location.search).get("google_auth") === "success";
}

function olvidarCuentaGoogle() {
  localStorage.removeItem("gestor_google_auth");
  localStorage.removeItem("gestor_google_email");
  localStorage.removeItem("gestor_google_name");
}

// Integración opcional con Google Calendar, y el aviso flotante que usa la app.
export function useGoogleCalendar(usuarioId: string) {
  // Si venimos de la pantalla de Google, ya estamos conectadas. Se calcula en el valor
  // inicial del estado, no en un useEffect, para no renderizar dos veces.
  const [autenticado, setAutenticado] = useState<boolean>(() => {
    if (vieneDeLoginGoogle()) return true;
    const saved = localStorage.getItem("gestor_google_auth");
    return saved ? JSON.parse(saved) : false;
  });
  // ¿Tiene el servidor Google configurado? Hasta que responda, asumimos que no,
  // para no enseñar nunca botones que no funcionarían.
  const [disponible, setDisponible] = useState(false);
  // Google solo se usa si el servidor lo permite Y la usuaria ha conectado su cuenta
  const activo = disponible && autenticado;

  const [aviso, setAviso] = useState<string | null>(() =>
    vieneDeLoginGoogle() ? "✓ ¡Conectado exitosamente con Google Calendar!" : null
  );
  const notificar = (texto: string, ms = 2000) => {
    setAviso(texto);
    setTimeout(() => setAviso(null), ms);
  };

  // Recordar en el navegador si la cuenta está conectada
  useEffect(() => {
    localStorage.setItem("gestor_google_auth", JSON.stringify(autenticado));
  }, [autenticado]);

  // Al volver de Google: guardar email y nombre, programar el cierre del aviso y
  // limpiar la URL. El estado ya se ha inicializado arriba; aquí solo hay efectos externos.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("google_auth") !== "success") return;

    const email = params.get("email");
    const name = params.get("name");
    if (email) localStorage.setItem("gestor_google_email", email);
    if (name) localStorage.setItem("gestor_google_name", name);

    // setState dentro de un callback (no síncrono en el efecto): permitido
    setTimeout(() => setAviso(null), 2000);

    window.history.replaceState({}, document.title, window.location.pathname);
  }, []);

  // Preguntar al servidor qué integraciones tiene activas
  useEffect(() => {
    obtenerConfig()
      .then((config) => setDisponible(config.googleCalendar))
      .catch((error) => console.warn("No se pudo leer la configuración del servidor:", error));
  }, []);

  // Comprobar con el backend si la cuenta de Google sigue conectada
  useEffect(() => {
    if (!disponible) return;
    verificarAutenticacionGoogle(usuarioId)
      .then((esAutenticado) => {
        if (esAutenticado !== autenticado) setAutenticado(esAutenticado);
      })
      .catch((error) => console.warn("Error verificando autenticación de Google:", error));
  }, [usuarioId, autenticado, disponible]);

  const desconectar = async () => {
    try {
      await desconectarDeGoogle(usuarioId);
      notificar("✓ Desconectado de Google Calendar");
    } catch (error) {
      console.error("Error al desconectar de Google Calendar:", error);
      notificar("⚠️ Desconectado (con algunos errores)");
    }
    // Aunque falle el servidor, en este navegador se da por desconectada
    setAutenticado(false);
    olvidarCuentaGoogle();
  };

  // Importar eventos de Google. alTerminar recarga las citas de la app.
  const importarEventos = async (alTerminar: () => Promise<void>) => {
    try {
      const resultado = await importarEventosDeGoogle(usuarioId);
      await alTerminar();

      const citasImportadas = (resultado.citasImportadas as Array<unknown>) || [];
      const mensaje = (resultado as Record<string, unknown>).mensaje || "Operación completada";
      alert(citasImportadas.length === 0 ? mensaje : `✓ ${mensaje}`);
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      if (errorMsg.includes("401") || errorMsg.includes("autenticado")) {
        alert(MENSAJE_SIN_AUTENTICAR);
      } else {
        console.error("Error al importar eventos:", error);
        alert("❌ Error al importar eventos:\n\n" + errorMsg);
      }
    }
  };

  // Traer de Google los cambios de fecha y ubicación. alTerminar recarga las citas.
  const sincronizarCambios = async (alTerminar: () => Promise<void>) => {
    try {
      const resultado = await sincronizarCambiosDeGoogle(usuarioId);
      await alTerminar();

      const actualizadas = (resultado.cambiosActualizados as number) || 0;
      const eliminadas = (resultado.citasEliminadas as number) || 0;
      if (actualizadas === 0 && eliminadas === 0) {
        alert("No hay cambios para sincronizar");
        return;
      }
      let mensaje = "✓ Sincronización completada";
      if (actualizadas > 0) {
        mensaje += `\n- ${actualizadas} cita${actualizadas > 1 ? "s" : ""} actualizada${actualizadas > 1 ? "s" : ""}`;
      }
      if (eliminadas > 0) {
        mensaje += `\n- ${eliminadas} cita${eliminadas > 1 ? "s" : ""} eliminada${eliminadas > 1 ? "s" : ""}`;
      }
      alert(mensaje);
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      if (errorMsg.includes("401") || errorMsg.includes("autenticado")) {
        alert(MENSAJE_SIN_AUTENTICAR);
      } else {
        console.error("Error al sincronizar cambios:", error);
        alert("❌ Error al sincronizar cambios:\n\n" + errorMsg);
      }
    }
  };

  return {
    disponible,
    activo,
    email: localStorage.getItem("gestor_google_email") || undefined,
    aviso,
    notificar,
    desconectar,
    importarEventos,
    sincronizarCambios,
  };
}
