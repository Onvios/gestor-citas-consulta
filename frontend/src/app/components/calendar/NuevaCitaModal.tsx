import { useState } from "react";
import type { FormEvent } from "react";
import { X } from "lucide-react";
import type { Tarifa, Ubicacion, Cita, FormaDePago } from "../../types";
import Button from "../common/Button";
import OpcionesRadio from "../common/OpcionesRadio";
import MiniCalendario from "./MiniCalendario";
import { getTimeFromBackendDate, getDateFromBackendDate, formatCurrency } from "../../utils/format";
import { horasOcupadas } from "../../utils/citas";
import "./NuevaCitaModal.css";

interface Props {
  open: boolean;
  onClose: () => void;
  onCreate: (cita: Omit<Cita, "id">) => Promise<void>;
  onUpdate: (cita: Cita) => Promise<void>;
  citaEditando: Cita | null;
  citas: Cita[]; // para saber qué horas están ocupadas
  tarifas: Tarifa[];
  ubicaciones: Ubicacion[];
  defaultLocation?: string;
  identificadoresDisponibles: string[];
  getNuevoIdentificador: () => string;
  usuarioId: string;
}

// Horas que se ofrecen como botones; cualquier otra se escribe con "Otra hora"
const HORAS = ["09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00", "18:00", "19:00", "20:00"];
const OTRA_HORA = "otra";

interface Formulario {
  identificador: string;
  tarifa: string;
  fecha: string; // "YYYY-MM-DD"
  hora: string; // "HH:MM"
  modalidad: "Presencial" | "Online";
  cobro: "" | FormaDePago; // "" = sin cobrar
  notas: string;
}

function valoresIniciales(citaEditando: Cita | null, tarifas: Tarifa[], citas: Cita[]): Formulario {
  if (citaEditando) {
    // Funciones de texto puro para no pasar por zonas horarias
    return {
      identificador: citaEditando.identificador,
      tarifa: citaEditando.tarifa,
      fecha: getDateFromBackendDate(citaEditando.fechaHora),
      hora: getTimeFromBackendDate(citaEditando.fechaHora),
      modalidad: citaEditando.ubicacion.toLowerCase() === "online" ? "Online" : "Presencial",
      cobro: citaEditando.metodoPago ?? "",
      notas: citaEditando.notas,
    };
  }
  const hoy = new Date();
  const fecha = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}`;
  // Se propone la primera hora libre de hoy (10:00 si están todas ocupadas)
  const ocupadas = horasOcupadas(citas, fecha);
  return {
    identificador: "",
    tarifa: tarifas[0]?.nombre ?? "",
    fecha,
    hora: HORAS.find((h) => !ocupadas.has(h)) ?? "10:00",
    modalidad: "Presencial",
    cobro: "", // una cita nueva nace sin cobrar
    notas: "",
  };
}

// "2026-12-17" + "10:00" -> "Jueves, 17 de diciembre · 10:00"
function resumenFecha(fecha: string, hora: string): string {
  const [a, m, d] = fecha.split("-").map(Number);
  const texto = new Date(a, m - 1, d).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" });
  return `${texto.charAt(0).toUpperCase()}${texto.slice(1)} · ${hora}`;
}

// El formulario empieza con sus valores iniciales cada vez que se abre:
// AreaPrivada le pasa una key distinta en cada apertura y React lo crea de cero.
export default function NuevaCitaModal({
  open,
  onClose,
  onCreate,
  onUpdate,
  citaEditando,
  citas,
  tarifas,
  ubicaciones,
  defaultLocation,
  identificadoresDisponibles,
  getNuevoIdentificador,
  usuarioId,
}: Props) {
  const [form, setForm] = useState<Formulario>(() => valoresIniciales(citaEditando, tarifas, citas));
  const [otraHora, setOtraHora] = useState(() => !HORAS.includes(form.hora));
  // Las notas se muestran plegadas para que todo quepa sin scroll; si ya hay notas, abiertas
  const [mostrarNotas, setMostrarNotas] = useState(() => form.notas.trim() !== "");

  if (!open) return null;

  const cambiar = <K extends keyof Formulario>(campo: K, valor: Formulario[K]) =>
    setForm((prev) => ({ ...prev, [campo]: valor }));

  // Valor derivado: se recalcula en cada render a partir de las citas y la fecha elegida
  const ocupadas = horasOcupadas(citas, form.fecha, citaEditando?.id);
  const horaOcupada = ocupadas.has(form.hora);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();

    if (!form.identificador.trim()) {
      alert("El identificador es obligatorio.");
      return;
    }
    if (!form.fecha || !form.hora) {
      alert("La fecha y la hora son obligatorias.");
      return;
    }
    const tarifaSeleccionada = tarifas.find((t) => t.nombre === form.tarifa);
    if (!tarifaSeleccionada) {
      alert("Debes seleccionar una tarifa válida.");
      return;
    }

    const datosBase = {
      usuarioId,
      identificador: form.identificador.trim().toUpperCase(),
      tarifa: tarifaSeleccionada.nombre,
      precio: tarifaSeleccionada.precio,
      duracion: tarifaSeleccionada.duracion,
      ubicacion: form.modalidad,
      sede: citaEditando ? citaEditando.sede : defaultLocation || ubicaciones[0]?.nombre || "",
      metodoPago: form.cobro || null, // "" (sin cobrar) se guarda como null
      notas: form.notas.trim(),
      fechaHora: `${form.fecha}T${form.hora}:00`,
    };

    const guardar = citaEditando
      ? onUpdate({ ...citaEditando, ...datosBase })
      : onCreate({ ...datosBase, estado: "pendiente" });

    guardar.then(onClose).catch((error) => {
      const errorMsg = error instanceof Error ? error.message : String(error);
      alert(`Error al ${citaEditando ? "actualizar" : "crear"} la cita: ${errorMsg}`);
    });
  };

  return (
    <div className="modal-overlay">
      <div className="modal modal--cita" role="dialog" aria-modal="true" aria-labelledby="titulo-cita">
        <div className="nc-cabecera">
          <div>
            <h3 id="titulo-cita">{citaEditando ? "Editar cita" : "Nueva cita"}</h3>
            <p className="nc-resumen">{resumenFecha(form.fecha, form.hora)}</p>
          </div>
          <button type="button" className="nc-cerrar" onClick={onClose} aria-label="Cerrar" title="Cerrar">
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="nc-columnas">
            <div className="nc-columna">
              <div className="nc-campo">
                <label htmlFor="nc-paciente">Paciente</label>
                <div className="nc-fila">
                  <input
                    id="nc-paciente"
                    list="identificadores-pacientes"
                    value={form.identificador}
                    onChange={(e) => cambiar("identificador", e.target.value)}
                    placeholder="PAC-0001 o uno existente"
                    autoComplete="off"
                  />
                  {!citaEditando && (
                    <Button type="button" variant="secondary" onClick={() => cambiar("identificador", getNuevoIdentificador())}>
                      Generar nuevo
                    </Button>
                  )}
                </div>
                <datalist id="identificadores-pacientes">
                  {identificadoresDisponibles.map((id) => (
                    <option key={id} value={id} />
                  ))}
                </datalist>
              </div>

              <div className="nc-campo">
                <span className="nc-etiqueta">Tipo de sesión</span>
                <OpcionesRadio
                  nombre="nc-tarifa"
                  etiqueta="Tipo de sesión"
                  variante="tarjetas"
                  valor={form.tarifa}
                  onChange={(v) => cambiar("tarifa", v)}
                  opciones={tarifas.map((t) => ({
                    valor: t.nombre,
                    contenido: (
                      <>
                        <span className="nc-tarifa__nombre">{t.nombre}</span>
                        <span className="nc-tarifa__detalle">
                          {formatCurrency(t.precio)} · {t.duracion} min
                        </span>
                      </>
                    ),
                  }))}
                />
              </div>

              <div className="nc-campo">
                <span className="nc-etiqueta">Modalidad</span>
                <OpcionesRadio
                  nombre="nc-modalidad"
                  etiqueta="Modalidad"
                  variante="segmentado"
                  valor={form.modalidad}
                  onChange={(v) => cambiar("modalidad", v as Formulario["modalidad"])}
                  opciones={[
                    { valor: "Presencial", contenido: "Presencial" },
                    { valor: "Online", contenido: "Online" },
                  ]}
                />
              </div>
              <div className="nc-campo">
                <span className="nc-etiqueta">Cobro</span>
                <OpcionesRadio
                  nombre="nc-cobro"
                  etiqueta="Cobro"
                  variante="segmentado"
                  valor={form.cobro}
                  onChange={(v) => cambiar("cobro", v as Formulario["cobro"])}
                  opciones={[
                    { valor: "", contenido: "Sin cobrar" },
                    { valor: "efectivo", contenido: "Efectivo" },
                    { valor: "tarjeta", contenido: "Tarjeta" },
                  ]}
                />
              </div>

              {mostrarNotas ? (
                <div className="nc-campo">
                  <label htmlFor="nc-notas">Notas</label>
                  <textarea
                    id="nc-notas"
                    rows={2}
                    value={form.notas}
                    onChange={(e) => cambiar("notas", e.target.value)}
                    placeholder="Notas de la sesión"
                  />
                </div>
              ) : (
                <button type="button" className="nc-enlace" onClick={() => setMostrarNotas(true)}>
                  Añadir notas
                </button>
              )}
            </div>

            <div className="nc-columna">
              <div className="nc-campo">
                <span className="nc-etiqueta">Fecha</span>
                <MiniCalendario fecha={form.fecha} onChange={(f) => cambiar("fecha", f)} />
              </div>

              <div className="nc-campo">
                <span className="nc-etiqueta">Hora</span>
                <OpcionesRadio
                  nombre="nc-hora"
                  etiqueta="Hora"
                  variante="rejilla"
                  valor={otraHora ? OTRA_HORA : form.hora}
                  onChange={(v) => {
                    if (v === OTRA_HORA) {
                      setOtraHora(true);
                    } else {
                      setOtraHora(false);
                      cambiar("hora", v);
                    }
                  }}
                  opciones={[
                    ...HORAS.map((h) => ({
                      valor: h,
                      contenido: h,
                      deshabilitada: ocupadas.has(h),
                      textoOculto: ocupadas.has(h) ? "ocupada" : undefined,
                    })),
                    { valor: OTRA_HORA, contenido: "Otra hora" },
                  ]}
                />
                {otraHora && (
                  <input
                    type="time"
                    aria-label="Otra hora"
                    className="nc-otra-hora"
                    value={form.hora}
                    onChange={(e) => cambiar("hora", e.target.value)}
                  />
                )}
                {horaOcupada && (
                  <p className="nc-aviso" role="status">
                    Ya hay otra cita que empieza a las {form.hora} este día.
                  </p>
                )}
              </div>

            </div>
          </div>

          <div className="nc-acciones">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit">{citaEditando ? "Guardar cambios" : "Crear cita"}</Button>
          </div>
        </form>
      </div>
    </div>
  );
}
