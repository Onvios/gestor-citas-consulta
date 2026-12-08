import { Routes, Route } from "react-router-dom";
import { useEffect, useState } from "react";
import Sidebar from "./components/layout/Sidebar";
import CalendarioPage from "./pages/CalendarioPage";
import IngresosPage from "./pages/IngresosPage";
import GastosPage from "./pages/GastosPage";
import AnalisisPage from "./pages/AnalisisPage";
import AjustesPage from "./pages/AjustesPage";
import LoginPage from "./pages/LoginPage";
import NuevaCitaModal from "./components/calendar/NuevaCitaModal";
import TarifaModal from "./components/ajustes/TarifaModal";
import MetodoPagoModal from "./components/common/MetodoPagoModal";
import {
  ubicacionesIniciales,
} from "./data";
import type { Cita, Paciente, Tarifa } from "./types";
import { generarIdentificadorPaciente } from "./utils/generarIdentificador";
import {
  obtenerCitas,
  obtenerPacientes,
  obtenerTarifas,
  crearCita as crearCitaBackend,
  actualizarCita as actualizarCitaBackend,
  eliminarCita as eliminarCitaBackend,
  crearPaciente as crearPacienteBackend,
  crearTarifa as crearTarifaBackend,
  actualizarTarifa as actualizarTarifaBackend,
  eliminarTarifa as eliminarTarifaBackend,
  type CitaAPI,
  type PacienteAPI,
  type TarifaAPI,
  obtenerConfig,
} from "./utils/citasApi";
import {
  sincronizarCitaAGoogle,
  actualizarCitaEnGoogle,
  eliminarCitaDeGoogle,
  importarEventosDeGoogle,
  sincronizarCambiosDeGoogle,
  verificarAutenticacionGoogle,
  desconectarDeGoogle,
} from "./utils/googleCalendarApi";
import {
  iniciarSesion,
  cerrarSesion,
  obtenerUsuarioActual,
  type Usuario,
} from "./utils/authApi";

// ¿Venimos de autorizar Google Calendar? El backend redirige con ?google_auth=success
function vieneDeLoginGoogle(): boolean {
  return new URLSearchParams(window.location.search).get("google_auth") === "success";
}

// Única forma de pasar una cita de la API (CitaAPI) a la de la app (Cita)
function convertirCita(c: CitaAPI): Cita {
  return {
    id: c.id as number,
    usuarioId: c.usuarioId,
    pacienteId: c.pacienteId,
    identificador: c.identificador,
    tarifa: c.tarifa,
    precio: Number(c.precio), // MySQL devuelve los DECIMAL como texto
    duracion: Number(c.duracion),
    ubicacion: c.ubicacion,
    sede: c.sede,
    notas: c.notas,
    fechaHora: c.fechaHora,
    estado: c.estado,
    metodoPago: c.metodoPago ?? null,
    googleEventId: c.googleEventId,
  };
}

export default function App() {
  const [citas, setCitas] = useState<Cita[]>([]);
  const [tarifas, setTarifas] = useState<Tarifa[]>([]);
  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  const [ubicaciones] = useState(ubicacionesIniciales);
  const [openModal, setOpenModal] = useState(false);
  const [citaEditando, setCitaEditando] = useState<Cita | null>(null);
  const [openTarifaModal, setOpenTarifaModal] = useState(false);
  const [tarifaEditando, setTarifaEditando] = useState<Tarifa | null>(null);
  // La sesión la guarda el servidor (cookie httpOnly); aquí solo sabemos quién es la usuaria
  const [currentUser, setCurrentUser] = useState<Usuario | null>(null);
  // true mientras preguntamos al servidor si ya hay sesión, para no enseñar el login un instante
  const [comprobandoSesion, setComprobandoSesion] = useState(true);
  // Si venimos de la pantalla de Google (?google_auth=success), ya estamos conectadas.
  // Se calcula en el valor inicial del estado, no en un useEffect, para no renderizar dos veces.
  const [googleAutenticado, setGoogleAutenticado] = useState<boolean>(() => {
    if (vieneDeLoginGoogle()) return true;
    const saved = localStorage.getItem("gestor_google_auth");
    return saved ? JSON.parse(saved) : false;
  });
  // ¿Tiene el servidor Google Calendar configurado? Hasta que responda, asumimos que no,
  // para no enseñar nunca botones que no funcionarían.
  const [googleDisponible, setGoogleDisponible] = useState(false);
  // Google solo se usa si el servidor lo permite Y la usuaria ha conectado su cuenta
  const googleActivo = googleDisponible && googleAutenticado;
  const [googleAuthNotification, setGoogleAuthNotification] = useState<string | null>(() =>
    vieneDeLoginGoogle() ? "✓ ¡Conectado exitosamente con Google Calendar!" : null
  );
  const [openMetodoPagoModal, setOpenMetodoPagoModal] = useState(false);
  const [citaParaMetodoPago, setCitaParaMetodoPago] = useState<Cita | null>(null);

  // Guardar autenticación de Google en localStorage
  useEffect(() => {
    localStorage.setItem("gestor_google_auth", JSON.stringify(googleAutenticado));
  }, [googleAutenticado]);

  // Al volver de Google: guardar email y nombre, programar el cierre de la notificación
  // y limpiar la URL. El estado ya se ha inicializado arriba; aquí solo hay efectos externos.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("google_auth") !== "success") return;

    const email = params.get("email");
    const name = params.get("name");
    if (email) localStorage.setItem("gestor_google_email", email);
    if (name) localStorage.setItem("gestor_google_name", name);

    // setState dentro de un callback (no síncrono en el efecto): permitido
    setTimeout(() => setGoogleAuthNotification(null), 2000);

    window.history.replaceState({}, document.title, window.location.pathname);
  }, []);

  // Al arrancar: ¿hay una sesión abierta? (la cookie viaja sola en la petición)
  useEffect(() => {
    obtenerUsuarioActual()
      .then((usuario) => setCurrentUser(usuario))
      .catch((error) => console.warn("No se pudo comprobar la sesión:", error))
      .finally(() => setComprobandoSesion(false));
  }, []);

  // Preguntar al servidor qué integraciones tiene activas
  useEffect(() => {
    obtenerConfig()
      .then((config) => setGoogleDisponible(config.googleCalendar))
      .catch((error) => console.warn("No se pudo leer la configuración del servidor:", error));
  }, []);

  // Verificar autenticación de Google con el backend cuando el usuario inicia sesión
  useEffect(() => {
    const verificarGoogle = async () => {
      if (currentUser && googleDisponible) {
        try {
          const esAutenticado = await verificarAutenticacionGoogle(currentUser.id);
          if (esAutenticado && !googleAutenticado) {
            setGoogleAutenticado(true);
          } else if (!esAutenticado && googleAutenticado) {
            setGoogleAutenticado(false);
          }
        } catch (error) {
          console.warn("Error verificando autenticación de Google:", error);
        }
      }
    };

    verificarGoogle();
  }, [currentUser, googleAutenticado, googleDisponible]);

  // Cargar los datos de la usuaria cada vez que cambia la sesión (al iniciarla o al
  // abrir la app con una sesión ya abierta). Antes se cargaban una sola vez al abrir
  // la app: si se entraba sin sesión, la API respondía 401 y tras el login el
  // calendario salía vacío hasta recargar.
  const usuarioId = currentUser?.id;
  useEffect(() => {
    if (!usuarioId) return;
    // "cancelado" ignora respuestas que llegan tarde si la sesión ha cambiado
    let cancelado = false;
    Promise.all([obtenerCitas(), obtenerPacientes(), obtenerTarifas()])
      .then(([citasDelBackend, pacientesDelBackend, tarifasDelBackend]) => {
        if (cancelado) return;
        setCitas(citasDelBackend.filter((c) => c.id !== undefined).map(convertirCita));
        setPacientes(
          pacientesDelBackend
            .filter((p: PacienteAPI) => p.id !== undefined)
            .map((p: PacienteAPI) => ({
              id: p.id as number,
              usuarioId: p.usuarioId,
              identificador: p.identificador,
              createdAt: p.createdAt || new Date().toISOString(),
            }))
        );
        setTarifas(
          tarifasDelBackend
            .filter((t: TarifaAPI) => t.id !== undefined)
            .map((t: TarifaAPI) => ({
              id: t.id as number,
              nombre: t.nombre,
              precio: Number(t.precio),
              duracion: Number(t.duracion),
            }))
        );
      })
      .catch((error) => console.warn("No se pudieron cargar los datos del backend:", error));
    return () => {
      cancelado = true;
    };
  }, [usuarioId]);

  // Vuelve a pedir las citas al servidor. Se usa después de crear, editar, importar o
  // sincronizar: el servidor es quien calcula el estado real (p. ej. "realizada").
  const recargarCitas = async () => {
    try {
      const citasDelBackend = await obtenerCitas();
      setCitas(citasDelBackend.filter((c) => c.id !== undefined).map(convertirCita));
    } catch (error) {
      console.warn("No se pudieron recargar las citas:", error);
    }
  };

  const obtenerOCrearPaciente = async (identificador: string, usuarioId: string) => {
    const normalizado = identificador.trim().toUpperCase();

    const pacienteExistente = pacientes.find(
      (p) => p.usuarioId === usuarioId && p.identificador === normalizado
    );

    if (pacienteExistente) {
      return pacienteExistente;
    }

    try {
      // Crear paciente en el backend
      const response = await crearPacienteBackend({ usuarioId, identificador: normalizado });

      const nuevoPaciente: Paciente = {
        id: response.id,
        usuarioId,
        identificador: normalizado,
        createdAt: new Date().toISOString(),
      };

      setPacientes((prev) => [...prev, nuevoPaciente]);
      console.log("✓ Paciente creado en backend:", normalizado);
      return nuevoPaciente;
    } catch (error) {
      console.error("Error al crear paciente en backend:", error);
      // Fallback: crear solo en local
      const nuevoPaciente: Paciente = {
        id: Date.now(),
        usuarioId,
        identificador: normalizado,
        createdAt: new Date().toISOString(),
      };
      setPacientes((prev) => [...prev, nuevoPaciente]);
      return nuevoPaciente;
    }
  };

  const crearCita = async (nuevaCita: Omit<Cita, "id">) => {
    try {
      // Validar que usuarioId exista
      if (!nuevaCita.usuarioId) {
        throw new Error('Error: Usuario no identificado. Por favor, recarga la página.');
      }

      const paciente = await obtenerOCrearPaciente(
        nuevaCita.identificador,
        nuevaCita.usuarioId
      );

      // Crear en el backend
      const response = await crearCitaBackend({
        usuarioId: nuevaCita.usuarioId,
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
        metodoPago: nuevaCita.metodoPago ?? null, // antes no se enviaba y se perdía
      });

      const citaCreada: Cita = {
        id: response.id,
        ...nuevaCita,
        pacienteId: paciente.id,
        identificador: paciente.identificador,
      };

      // Actualizar estado local
      setCitas((prev) => [...prev, citaCreada]);

      // Sincronizar con Google Calendar si está autenticado
      if (googleActivo) {
        try {
          await sincronizarCitaAGoogle(nuevaCita.usuarioId, String(response.id), citaCreada);
          setGoogleAuthNotification("✓ Cita sincronizada a Google Calendar");
          setTimeout(() => setGoogleAuthNotification(null), 2000);
        } catch (error) {
          const errorMsg = error instanceof Error ? error.message : String(error);
          console.warn("No se pudo sincronizar con Google Calendar:", errorMsg);
          setGoogleAuthNotification(`⚠️ Cita creada, pero no se pudo sincronizar a Google Calendar: ${errorMsg}`);
          setTimeout(() => setGoogleAuthNotification(null), 4000);
        }
      }

      // La pantalla ya muestra la cita (actualización optimista); ahora se corrige
      // con lo que devuelve el servidor (estado calculado, googleEventId...)
      await recargarCitas();
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      throw new Error(errorMsg); // Rechazar la promesa para que el modal maneje el error
    }
  };

  const actualizarCita = async (citaActualizada: Cita) => {
    try {
      // Validar que usuarioId exista
      if (!citaActualizada.usuarioId) {
        throw new Error('Error: Usuario no identificado. Por favor, recarga la página.');
      }

      const paciente = await obtenerOCrearPaciente(
        citaActualizada.identificador,
        citaActualizada.usuarioId
      );

      // Actualizar estado local INMEDIATAMENTE para feedback visual instantáneo
      const citaActualizadaLocal = {
        ...citaActualizada,
        pacienteId: paciente.id,
        identificador: paciente.identificador,
      };
      
      setCitas((prev) =>
        prev.map((cita) =>
          cita.id === citaActualizada.id ? citaActualizadaLocal : cita
        )
      );
      
      // También actualizar citaEditando para que el modal refleje los cambios
      setCitaEditando(citaActualizadaLocal);

      // Luego actualizar en el backend
      await actualizarCitaBackend(citaActualizada.id, {
        usuarioId: citaActualizada.usuarioId,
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

      // Sincronizar con Google Calendar SI ESTA AUTENTICADO Y TIENE ID DE GOOGLE
      if (googleActivo && citaActualizada.googleEventId) {
        try {
          await actualizarCitaEnGoogle(citaActualizada.usuarioId, citaActualizada.googleEventId, citaActualizadaLocal);
          console.log("✓ Cita sincronizada a Google Calendar");
        } catch (error) {
          const errorMsg = error instanceof Error ? error.message : String(error);
          console.warn("No se pudo sincronizar con Google Calendar:", errorMsg);
        }
      }

      // Corregir la actualización optimista con el estado real del servidor
      await recargarCitas();
    } catch (error) {
      // Si hay error, deshacer el cambio local volviendo a cargar desde el backend
      await recargarCitas();
      
      const errorMsg = error instanceof Error ? error.message : String(error);
      throw new Error(errorMsg); // Rechazar la promesa para que el modal maneje el error
    }
  };

  const eliminarCita = async (id: number) => {
    const confirmacion = window.confirm("¿Seguro que quieres borrar esta cita?");
    if (!confirmacion) return;

    try {
      // Obtener la cita para acceder al googleEventId
      const cita = citas.find(c => c.id === id);

      // Eliminar de Google Calendar si está autenticado y tiene ID de Google
      if (googleActivo && cita && cita.googleEventId) {
        try {
          await eliminarCitaDeGoogle(cita.usuarioId, cita.googleEventId);
          console.log("✓ Cita eliminada de Google Calendar");
        } catch (error) {
          const errorMsg = error instanceof Error ? error.message : String(error);
          console.warn("No se pudo eliminar de Google Calendar:", errorMsg);
          setGoogleAuthNotification(`⚠️ Cita eliminada, pero error en Google Calendar: ${errorMsg}`);
          setTimeout(() => setGoogleAuthNotification(null), 4000);
        }
      }

      await eliminarCitaBackend(id);
      setCitas((prev) => prev.filter((cita) => cita.id !== id));
      console.log("✓ Cita eliminada del backend");
    } catch (error) {
      console.error("Error al eliminar cita:", error);
      // Fallback: eliminar solo en local
      setCitas((prev) => prev.filter((cita) => cita.id !== id));
    }
  };

  const eliminarTarifa = async (id: number) => {
    try {
      await eliminarTarifaBackend(id);
      setTarifas((prev) => prev.filter((t) => t.id !== id));
      console.log("✓ Tarifa eliminada del backend");
    } catch (error) {
      console.error("Error al eliminar tarifa:", error);
      setTarifas((prev) => prev.filter((t) => t.id !== id));
    }
  };

  const crearTarifa = async (nuevaTarifa: Omit<Tarifa, "id">) => {
    try {
      const response = await crearTarifaBackend(nuevaTarifa);
      setTarifas((prev) => [
        ...prev,
        {
          id: response.id,
          ...nuevaTarifa,
        },
      ]);
      console.log("✓ Tarifa creada en backend con ID:", response.id);
    } catch (error) {
      console.error("Error al crear tarifa:", error);
      setTarifas((prev) => [
        ...prev,
        {
          id: Date.now(),
          ...nuevaTarifa,
        },
      ]);
    }
  };

  const actualizarTarifa = async (tarifaActualizada: Tarifa) => {
    try {
      await actualizarTarifaBackend(tarifaActualizada.id, {
        nombre: tarifaActualizada.nombre,
        precio: tarifaActualizada.precio,
        duracion: tarifaActualizada.duracion,
      });
      setTarifas((prev) =>
        prev.map((tarifa) =>
          tarifa.id === tarifaActualizada.id ? tarifaActualizada : tarifa
        )
      );
      console.log("✓ Tarifa actualizada en backend");
    } catch (error) {
      console.error("Error al actualizar tarifa:", error);
      setTarifas((prev) =>
        prev.map((tarifa) =>
          tarifa.id === tarifaActualizada.id ? tarifaActualizada : tarifa
        )
      );
    }
  };

  const abrirCrearTarifaModal = () => {
    setTarifaEditando(null);
    setOpenTarifaModal(true);
  };

  const abrirEditarTarifaModal = (tarifa: Tarifa) => {
    setTarifaEditando(tarifa);
    setOpenTarifaModal(true);
  };

  const cerrarTarifaModal = () => {
    setOpenTarifaModal(false);
    setTarifaEditando(null);
  };

  const marcarCitaComoCompletada = async (id: number) => {
    const cita = citas.find(c => c.id === id);
    if (!cita) return;

    // Guardar la cita y abrir el modal para seleccionar método de pago
    setCitaParaMetodoPago(cita);
    setOpenMetodoPagoModal(true);
  };

  const confirmarMetodoPagoYCompletarCita = async (metodoPago: "efectivo" | "tarjeta") => {
    if (!citaParaMetodoPago) return;

    const citaActualizada = { 
      ...citaParaMetodoPago, 
      estado: "realizadas" as const,
      metodoPago
    };
    await actualizarCita(citaActualizada);
    
    setOpenMetodoPagoModal(false);
    setCitaParaMetodoPago(null);
  };

  const marcarCitaComoCancelada = async (id: number) => {
    const cita = citas.find(c => c.id === id);
    if (!cita) return;

    const citaActualizada = { ...cita, estado: "cancelada" as const };
    await actualizarCita(citaActualizada);
  };

  const importarEventos = async () => {
    if (!currentUser) {
      alert("Debes iniciar sesión primero");
      return;
    }

    try {
      const resultado = await importarEventosDeGoogle(currentUser.id);
      
      // Recargar las citas después de importar
      await recargarCitas();
      
      const citasImportadas = (resultado.citasImportadas as Array<{id: number; summary: string; fecha: string}>) || [];
      const mensaje = (resultado as Record<string, unknown>).mensaje || "Operación completada";
      
      if (citasImportadas.length === 0) {
        alert(mensaje);
      } else {
        alert(`✓ ${mensaje}`);
      }
      console.log(`✓ ${mensaje}`);
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      
      // Verificar si el error es por falta de autenticación
      if (errorMsg.includes('401') || errorMsg.includes('autenticado')) {
        alert("⚠️ No estás autenticado con Google Calendar.\n\nPor favor:\n1. Ve a Ajustes\n2. Click en 'Conectar Google Calendar'\n3. Completa la autenticación\n4. Vuelve al Calendario e intenta de nuevo");
      } else {
        console.error("Error al importar eventos:", error);
        alert("❌ Error al importar eventos:\n\n" + errorMsg);
      }
    }
  };

  const sincronizarCambios = async () => {
    if (!currentUser) {
      alert("Debes iniciar sesión primero");
      return;
    }

    try {
      const resultado = await sincronizarCambiosDeGoogle(currentUser.id);
      
      // Recargar las citas después de sincronizar
      await recargarCitas();
      
      const cambiosActualizados = (resultado.cambiosActualizados as number) || 0;
      const citasEliminadas = (resultado.citasEliminadas as number) || 0;
      
      if (cambiosActualizados === 0 && citasEliminadas === 0) {
        alert("No hay cambios para sincronizar");
      } else {
        let mensaje = "✓ Sincronización completada";
        if (cambiosActualizados > 0) {
          mensaje += `\n- ${cambiosActualizados} cita${cambiosActualizados > 1 ? 's' : ''} actualizada${cambiosActualizados > 1 ? 's' : ''}`;
        }
        if (citasEliminadas > 0) {
          mensaje += `\n- ${citasEliminadas} cita${citasEliminadas > 1 ? 's' : ''} eliminada${citasEliminadas > 1 ? 's' : ''}`;
        }
        alert(mensaje);
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      
      // Verificar si el error es por falta de autenticación
      if (errorMsg.includes('401') || errorMsg.includes('autenticado')) {
        alert("⚠️ No estás autenticado con Google Calendar.\n\nPor favor:\n1. Ve a Ajustes\n2. Click en 'Conectar Google Calendar'\n3. Completa la autenticación\n4. Vuelve al Calendario e intenta de nuevo");
      } else {
        console.error("Error al sincronizar cambios:", error);
        alert("❌ Error al sincronizar cambios:\n\n" + errorMsg);
      }
    }
  };

  const abrirCrearModal = () => {
    setCitaEditando(null);
    setOpenModal(true);
  };

  const abrirEditarModal = (cita: Cita) => {
    setCitaEditando(cita);
    setOpenModal(true);
  };

  const cerrarModal = () => {
    setOpenModal(false);
    setCitaEditando(null);
  };

  // Si el servidor rechaza el login, iniciarSesion lanza un Error y LoginPage muestra el mensaje
  const login = async (email: string, password: string) => {
    const usuario = await iniciarSesion(email, password);
    setCurrentUser(usuario);
  };

  const logout = async () => {
    try {
      await cerrarSesion(); // el servidor borra la cookie
    } catch (error) {
      console.warn("Error al cerrar sesión en el servidor:", error);
    }
    // Que no se queden en memoria los datos de la usuaria anterior
    setCitas([]);
    setPacientes([]);
    setTarifas([]);
    setCurrentUser(null);
  };

  const desconectarGoogle = async () => {
    try {
      if (currentUser) {
        await desconectarDeGoogle(currentUser.id);
      }
      setGoogleAutenticado(false);
      localStorage.removeItem("gestor_google_auth");
      localStorage.removeItem("gestor_google_email");
      localStorage.removeItem("gestor_google_name");
      setGoogleAuthNotification("✓ Desconectado de Google Calendar");
      setTimeout(() => setGoogleAuthNotification(null), 2000);
    } catch (error) {
      console.error("Error al desconectar de Google Calendar:", error);
      // Aún así limpiar el localStorage local
      setGoogleAutenticado(false);
      localStorage.removeItem("gestor_google_auth");
      localStorage.removeItem("gestor_google_email");
      localStorage.removeItem("gestor_google_name");
      setGoogleAuthNotification("⚠️ Desconectado (con algunos errores)");
      setTimeout(() => setGoogleAuthNotification(null), 2000);
    }
  };

  // Las citas se ven siempre: Google Calendar es una integración opcional, no un requisito
  const citasVisibles = currentUser
    ? citas.filter((c) => c.usuarioId === currentUser.id)
    : [];

  const pacientesVisibles = currentUser
    ? pacientes.filter((p) => p.usuarioId === currentUser.id)
    : [];

  const identificadoresDisponibles = pacientesVisibles
    .map((p) => p.identificador)
    .sort((a, b) => a.localeCompare(b));

  const getNuevoIdentificador = () =>
    currentUser
      ? generarIdentificadorPaciente(pacientes, currentUser.id)
      : "PAC-0001";

  if (comprobandoSesion) {
    return <div className="app-loading">Cargando...</div>;
  }

  if (!currentUser) {
    return <LoginPage onLogin={login} />;
  }

  return (
    <div className="app-layout">
      <Sidebar currentUser={currentUser} onLogout={logout} />

      <main className="app-content">
        <Routes>
          <Route
            path="/"
            element={
              <CalendarioPage
                citas={citasVisibles}
                onOpenModal={abrirCrearModal}
                onEditCita={abrirEditarModal}
                onDeleteCita={eliminarCita}
                onCompleteCita={marcarCitaComoCompletada}
                onCancelCita={marcarCitaComoCancelada}
                onImportarEventos={importarEventos}
                onSincronizarCambios={sincronizarCambios}
                googleDisponible={googleDisponible}
                googleAutenticado={googleActivo}
              />
            }
          />
          <Route path="/ingresos" element={<IngresosPage citas={citasVisibles} />} />
          <Route path="/gastos" element={<GastosPage usuarioId={currentUser?.id || ""} />} />
          <Route path="/reportes" element={<AnalisisPage citas={citasVisibles} />} />
          <Route
            path="/ajustes"
            element={
              <AjustesPage
                tarifas={tarifas}
                onDeleteTarifa={eliminarTarifa}
                onOpenTarifaModal={abrirCrearTarifaModal}
                onEditTarifa={abrirEditarTarifaModal}
                googleDisponible={googleDisponible}
                googleAutenticado={googleActivo}
                googleEmail={localStorage.getItem("gestor_google_email") || undefined}
                usuarioId={currentUser?.id}
                onGoogleDisconnect={desconectarGoogle}
              />
            }
          />
        </Routes>
      </main>

      <NuevaCitaModal
        open={openModal}
        onClose={cerrarModal}
        onCreate={crearCita}
        onUpdate={actualizarCita}
        citaEditando={citaEditando}
        tarifas={tarifas}
        ubicaciones={ubicaciones}
        defaultLocation={currentUser.sede ?? undefined}
        identificadoresDisponibles={identificadoresDisponibles}
        getNuevoIdentificador={getNuevoIdentificador}
        usuarioId={currentUser.id}
      />

      <TarifaModal
        // Una key distinta por cada apertura hace que React cree el modal de cero,
        // con el formulario de la tarifa correcta, sin necesitar un useEffect.
        key={openTarifaModal ? (tarifaEditando?.id ?? "nueva") : "cerrado"}
        open={openTarifaModal}
        onClose={cerrarTarifaModal}
        onCreate={crearTarifa}
        onUpdate={actualizarTarifa}
        tarifaEditando={tarifaEditando}
      />

      <MetodoPagoModal
        open={openMetodoPagoModal}
        onClose={() => {
          setOpenMetodoPagoModal(false);
          setCitaParaMetodoPago(null);
        }}
        onSelect={confirmarMetodoPagoYCompletarCita}
      />

      {/* Notificación de autenticación con Google */}
      {googleAuthNotification && (
        <div
          style={{
            position: "fixed",
            top: "20px",
            right: "20px",
            backgroundColor: "#10b981",
            color: "white",
            padding: "16px 24px",
            borderRadius: "8px",
            boxShadow: "0 4px 6px rgba(0, 0, 0, 0.1)",
            zIndex: 9999,
            fontSize: "14px",
            fontWeight: "500",
            animation: "slideIn 0.3s ease-out",
            pointerEvents: "none",
          }}
        >
          {googleAuthNotification}
        </div>
      )}

      <style>{`
        @keyframes slideIn {
          from {
            transform: translateX(400px);
            opacity: 0;
          }
          to {
            transform: translateX(0);
            opacity: 1;
          }
        }
      `}</style>
    </div>
  );
}