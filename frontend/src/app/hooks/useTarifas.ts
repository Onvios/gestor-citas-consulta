import { useEffect, useState } from "react";
import type { Tarifa } from "../types";
import {
  obtenerTarifas,
  crearTarifa as crearTarifaBackend,
  actualizarTarifa as actualizarTarifaBackend,
  eliminarTarifa as eliminarTarifaBackend,
} from "../utils/citasApi";
import { convertirTarifa } from "../utils/convertir";

// Tarifas de las sesiones: carga y crear / editar / borrar.
export function useTarifas() {
  const [tarifas, setTarifas] = useState<Tarifa[]>([]);

  // Se carga al montar. El componente que usa el hook (AreaPrivada) se monta de nuevo
  // con cada sesión, así que no hace falta depender del usuario.
  useEffect(() => {
    let cancelado = false; // ignora la respuesta si el componente ya se desmontó
    obtenerTarifas()
      .then((datos) => {
        if (!cancelado) setTarifas(datos.map(convertirTarifa));
      })
      .catch((error) => console.warn("No se pudieron cargar las tarifas:", error));
    return () => {
      cancelado = true;
    };
  }, []);

  const crearTarifa = async (nuevaTarifa: Omit<Tarifa, "id">) => {
    try {
      const response = await crearTarifaBackend(nuevaTarifa);
      setTarifas((prev) => [...prev, { id: response.id, ...nuevaTarifa }]);
    } catch (error) {
      console.error("Error al crear tarifa:", error);
      setTarifas((prev) => [...prev, { id: Date.now(), ...nuevaTarifa }]);
    }
  };

  const actualizarTarifa = async (tarifaActualizada: Tarifa) => {
    const reemplazar = (prev: Tarifa[]) =>
      prev.map((t) => (t.id === tarifaActualizada.id ? tarifaActualizada : t));
    try {
      await actualizarTarifaBackend(tarifaActualizada.id, {
        nombre: tarifaActualizada.nombre,
        precio: tarifaActualizada.precio,
        duracion: tarifaActualizada.duracion,
      });
      setTarifas(reemplazar);
    } catch (error) {
      console.error("Error al actualizar tarifa:", error);
      setTarifas(reemplazar);
    }
  };

  const eliminarTarifa = async (id: number) => {
    try {
      await eliminarTarifaBackend(id);
    } catch (error) {
      console.error("Error al eliminar tarifa:", error);
    }
    setTarifas((prev) => prev.filter((t) => t.id !== id));
  };

  return { tarifas, crearTarifa, actualizarTarifa, eliminarTarifa };
}
