import React, { useState, useMemo } from "react";
import * as XLSX from "xlsx";
import type { Gasto } from "../types";
import Card from "../components/common/Card";
import Button from "../components/common/Button";
import StatCard from "../components/common/StatCard";
import SectionHeader from "../components/common/SectionHeader";
import ConfirmDialog from "../components/common/ConfirmDialog";
import { formatCurrency } from "../utils/format";
import { crearGasto, actualizarGasto, eliminarGasto, obtenerGastos } from "../utils/citasApi";
import { Plus, Trash2, Edit2 } from "lucide-react";
import "../pages/GastosPage.css";

const MESES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

interface GastosPageProps {
  usuarioId: string;
}

interface GastoFormData {
  concepto: string;
  monto: string;
  metodoPago: "efectivo" | "tarjeta";
  fecha: string;
  notas: string;
  nif: string;
  iva: string;
  irpf: string;
}

function formularioVacio(): GastoFormData {
  return {
    concepto: "",
    monto: "",
    metodoPago: "efectivo",
    fecha: new Date().toISOString().slice(0, 10),
    notas: "",
    nif: "",
    iva: "",
    irpf: "",
  };
}

export default function GastosPage({ usuarioId }: GastosPageProps) {
  const [gastos, setGastos] = useState<Gasto[]>([]);
  // Usuaria cuyos gastos ya se han cargado. "loading" se deriva de aquí en vez de ser otro estado.
  const [cargadoPara, setCargadoPara] = useState<string | null>(null);
  const loading = cargadoPara !== usuarioId;
  const [yearFilter, setYearFilter] = useState("all");
  const [monthFilter, setMonthFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [editingGasto, setEditingGasto] = useState<Gasto | null>(null);
  const [formData, setFormData] = useState<GastoFormData>(formularioVacio);
  const [gastoAEliminar, setGastoAEliminar] = useState<Gasto | null>(null);

  // Carga inicial y cada vez que cambia la usuaria.
  // "cancelado" evita una condición de carrera: si se cambia de usuaria antes de que
  // llegue la respuesta anterior, esa respuesta se ignora en vez de pisar los datos nuevos.
  React.useEffect(() => {
    let cancelado = false;
    obtenerGastos(usuarioId)
      .then((data) => {
        if (!cancelado) setGastos(data);
      })
      .catch((error) => {
        if (!cancelado) alert("Error al cargar los gastos: " + (error instanceof Error ? error.message : String(error)));
      })
      .finally(() => {
        if (!cancelado) setCargadoPara(usuarioId);
      });
    return () => {
      cancelado = true;
    };
  }, [usuarioId]);

  // Recarga tras crear, editar o borrar (fuera de un efecto, así que no hay problema)
  const recargarGastos = async () => {
    try {
      setGastos(await obtenerGastos(usuarioId));
    } catch (error) {
      alert("Error al cargar los gastos: " + (error instanceof Error ? error.message : String(error)));
    }
  };

  const years = useMemo(() => {
    const uniqueYears = Array.from(
      new Set(gastos.map((g) => new Date(g.fecha).getFullYear()))
    ).sort((a, b) => b - a);
    return uniqueYears;
  }, [gastos]);

  const filtrados = useMemo(() => {
    return gastos.filter((g) => {
      const date = new Date(g.fecha);
      const year = date.getFullYear();
      const month = date.getMonth();

      const matchYear = yearFilter === "all" || year === Number(yearFilter);
      const matchMonth = monthFilter === "all" || month === Number(monthFilter);

      return matchYear && matchMonth;
    });
  }, [gastos, yearFilter, monthFilter]);

  const calcularTotal = (g: Gasto) => {
    const base = typeof g.monto === 'string' ? Number(g.monto) : g.monto;
    const iva = parseFloat(((g.iva ?? 0) * base / 100).toFixed(2));
    const irpf = parseFloat(((g.irpf ?? 0) * base / 100).toFixed(2));
    return base + iva - irpf;
  };

  const totalGastos = filtrados.reduce((acc, g) => acc + calcularTotal(g), 0);

  const totalEfectivo = filtrados.reduce((acc, g) => {
    if (g.metodoPago !== "tarjeta") return acc + calcularTotal(g);
    return acc;
  }, 0);

  const totalTarjeta = filtrados.reduce((acc, g) => {
    if (g.metodoPago === "tarjeta") return acc + calcularTotal(g);
    return acc;
  }, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.concepto.trim()) {
      alert("El concepto es obligatorio");
      return;
    }

    if (!formData.monto || Number(formData.monto) <= 0) {
      alert("El precio debe ser mayor a 0");
      return;
    }

    if (!formData.fecha) {
      alert("La fecha es obligatoria");
      return;
    }

    try {
      const datosGasto = {
        usuarioId,
        concepto: formData.concepto.trim(),
        monto: Number(formData.monto),
        metodoPago: formData.metodoPago,
        fecha: formData.fecha,
        notas: formData.notas.trim() || "",
        nif: (formData.nif || "").trim() || null,
        iva: formData.iva !== "" ? Number(formData.iva) : 0,
        irpf: formData.irpf !== "" ? Number(formData.irpf) : 0,
      };

      if (editingGasto) {
        await actualizarGasto(editingGasto.id, datosGasto);
      } else {
        await crearGasto(datosGasto);
      }

      setFormData(formularioVacio());
      setEditingGasto(null);
      setShowForm(false);
      await recargarGastos();
    } catch (error) {
      alert("Error al guardar el gasto: " + (error instanceof Error ? error.message : String(error)));
    }
  };

  const handleEdit = (gasto: Gasto) => {
    setEditingGasto(gasto);
    setFormData({
      concepto: gasto.concepto,
      monto: String(gasto.monto),
      metodoPago: gasto.metodoPago || "efectivo",
      fecha: gasto.fecha,
      notas: gasto.notas || "",
      nif: gasto.nif || "",
      iva: gasto.iva != null ? String(gasto.iva) : "",
      irpf: gasto.irpf != null ? String(gasto.irpf) : "",
    });
    setShowForm(true);
  };

  const confirmarEliminarGasto = async () => {
    if (!gastoAEliminar) return;
    const id = gastoAEliminar.id;
    setGastoAEliminar(null);
    try {
      await eliminarGasto(id);
      await recargarGastos();
    } catch (error) {
      alert("Error al eliminar el gasto: " + (error instanceof Error ? error.message : String(error)));
    }
  };

  const handleCancel = () => {
    setShowForm(false);
    setEditingGasto(null);
    setFormData(formularioVacio());
  };

  const exportarExcel = () => {
    const wb = XLSX.utils.book_new();

    const resumenData = [
      ["Reporte de Gastos"],
      [],
      ["Total gastos", formatCurrency(totalGastos)],
      ["Total efectivo", formatCurrency(totalEfectivo)],
      ["Total tarjeta", formatCurrency(totalTarjeta)],
      ["Registros", filtrados.length],
      ["Filtro año", yearFilter === "all" ? "Todos" : yearFilter],
      ["Filtro mes", monthFilter === "all" ? "Todos" : MESES[Number(monthFilter)]],
    ];

    let num = 1;
    const detalleData = filtrados.map((g) => {
      const base = typeof g.monto === 'string' ? Number(g.monto) : g.monto;
      const ivaPct = g.iva ?? 0;
      const irpfPct = g.irpf ?? 0;
      const ivaAmount = ivaPct > 0 ? parseFloat((base * ivaPct / 100).toFixed(2)) : 0;
      const irpfAmount = irpfPct > 0 ? parseFloat((base * irpfPct / 100).toFixed(2)) : 0;
      const total = parseFloat((base + ivaAmount - irpfAmount).toFixed(2));
      return {
        "N°": num++,
        Fecha: g.fecha,
        Proveedor: g.concepto,
        NIF: g.nif || "",
        "Base (€)": base,
        "IVA (%)": ivaPct > 0 ? ivaPct : 0,
        "IVA (€)": ivaAmount,
        "Retención (%)": irpfPct > 0 ? irpfPct : 0,
        "Retención (€)": irpfAmount,
        "Total (€)": total,
        Notas: g.notas || "",
      };
    });

    const resumenSheet = XLSX.utils.aoa_to_sheet(resumenData);
    resumenSheet["!cols"] = [{ wch: 28 }, { wch: 22 }];
    resumenSheet["A1"].s = {
      font: { bold: true, sz: 14 },
      alignment: { horizontal: "left", vertical: "center" },
    };

    const detalleSheet = XLSX.utils.json_to_sheet(detalleData, {
      header: ["N°", "Fecha", "Proveedor", "NIF", "Base (€)", "IVA (%)", "IVA (€)", "Retención (%)", "Retención (€)", "Total (€)", "Notas"],
    });
    detalleSheet["!cols"] = [
      { wch: 5 },
      { wch: 14 },
      { wch: 36 },
      { wch: 14 },
      { wch: 12 },
      { wch: 10 },
      { wch: 12 },
      { wch: 14 },
      { wch: 14 },
      { wch: 12 },
      { wch: 30 },
    ];

    XLSX.utils.book_append_sheet(wb, resumenSheet, "Resumen");
    XLSX.utils.book_append_sheet(wb, detalleSheet, "Detalle");

    XLSX.writeFile(wb, `Gastos_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  if (loading) {
    return <div>Cargando...</div>;
  }

  return (
    <div className="gastos-page">
      <SectionHeader title="Gastos" subtitle="Gestión y registro de gastos" />

      <div className="gastos-actions">
        <Button onClick={() => setShowForm(true)}>
          <Plus size={18} style={{ marginRight: 6 }} />
          Nuevo Gasto
        </Button>
        <Button variant="secondary" onClick={exportarExcel}>
          Exportar Excel
        </Button>
      </div>

      {showForm && (
        <Card className="gastos-form-card">
          <h3>{editingGasto ? "Editar Gasto" : "Nuevo Gasto"}</h3>
          <form className="gastos-form" onSubmit={handleSubmit}>
            <div className="gastos-form-group">
              <label>Concepto</label>
              <input
                type="text"
                value={formData.concepto}
                onChange={(e) => setFormData({ ...formData, concepto: e.target.value })}
                placeholder="Ej: Alquiler del consultorio"
              />
            </div>

            <div className="gastos-form-group">
              <label>Precio (€)</label>
              <input
                type="number"
                step="0.01"
                value={formData.monto}
                onChange={(e) => setFormData({ ...formData, monto: e.target.value })}
                placeholder="0.00"
              />
            </div>

            <div className="gastos-form-group">
              <label>Método de pago</label>
              <select
                value={formData.metodoPago}
                onChange={(e) => setFormData({ ...formData, metodoPago: e.target.value as "efectivo" | "tarjeta" })}
              >
                <option value="efectivo">Efectivo</option>
                <option value="tarjeta">Tarjeta</option>
              </select>
            </div>

            <div className="gastos-form-group">
              <label>Fecha</label>
              <input
                type="date"
                value={formData.fecha}
                onChange={(e) => setFormData({ ...formData, fecha: e.target.value })}
              />
            </div>

            <div className="gastos-form-group">
              <label>NIF (opcional)</label>
              <input
                type="text"
                value={formData.nif}
                onChange={(e) => setFormData({ ...formData, nif: e.target.value })}
                placeholder="Ej: B65130643"
              />
            </div>

            <div className="gastos-form-group">
              <label>IVA (%)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={formData.iva}
                onChange={(e) => setFormData({ ...formData, iva: e.target.value })}
                placeholder="0"
              />
            </div>

            <div className="gastos-form-group">
              <label>IRPF / Retención (%)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={formData.irpf}
                onChange={(e) => setFormData({ ...formData, irpf: e.target.value })}
                placeholder="0"
              />
            </div>

            <div className="gastos-form-group" style={{ gridColumn: "1 / -1" }}>
              <label>Notas</label>
              <textarea
                rows={3}
                value={formData.notas}
                onChange={(e) => setFormData({ ...formData, notas: e.target.value })}
                placeholder="Notas adicionales"
              />
            </div>

            <div className="gastos-form-actions">
              <Button type="button" variant="secondary" onClick={handleCancel}>
                Cancelar
              </Button>
              <Button type="submit">
                {editingGasto ? "Guardar cambios" : "Crear Gasto"}
              </Button>
            </div>
          </form>
        </Card>
      )}

      <Card>
        <div className="gastos-filtros">
          <div className="gastos-filtro-group">
            <label>Año</label>
            <select
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
            >
              <option value="all">Todos</option>
              {years.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </div>

          <div className="gastos-filtro-group">
            <label>Mes</label>
            <select
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
            >
              <option value="all">Todos</option>
              {MESES.map((mes, index) => (
                <option key={mes} value={index}>
                  {mes}
                </option>
              ))}
            </select>
          </div>

          <div className="gastos-resumen-filtro">
            <span>Gastos filtrados: <strong>{filtrados.length}</strong></span>
          </div>
        </div>
      </Card>

      <div style={{ height: 20 }} />

      <div className="stats-grid">
        <StatCard
          title="Total Gastos"
          value={formatCurrency(totalGastos)}
        />
        <StatCard
          title="Total Efectivo"
          value={formatCurrency(totalEfectivo)}
        />
        <StatCard
          title="Total Tarjeta"
          value={formatCurrency(totalTarjeta)}
        />
      </div>

      <Card>
        <div className="gastos-table-wrap">
          <table className="gastos-table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Concepto</th>
                <th>Precio</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filtrados.length > 0 ? (
                filtrados.map((g) => (
                  <tr key={g.id}>
                    <td>{g.fecha ? new Intl.DateTimeFormat("es-ES").format(new Date(g.fecha + "T00:00:00")) : "-"}</td>
                    <td>{g.concepto}</td>
                    <td>{formatCurrency(calcularTotal(g))}</td>
                    <td className="gastos-acciones">
                      <button
                        className="gastos-btn-edit"
                        onClick={() => handleEdit(g)}
                        title="Editar"
                      >
                        <Edit2 size={16} />
                      </button>
                      <button
                        className="gastos-btn-delete"
                        onClick={() => setGastoAEliminar(g)}
                        title="Eliminar"
                      >
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="gastos-empty">
                    No hay gastos en este período
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <ConfirmDialog
        open={gastoAEliminar !== null}
        titulo="¿Eliminar este gasto?"
        textoConfirmar="Eliminar"
        peligro
        onConfirmar={confirmarEliminarGasto}
        onCancelar={() => setGastoAEliminar(null)}
      >
        {gastoAEliminar && (
          <>
            <div className="confirm__ficha">
              <strong>{gastoAEliminar.concepto}</strong>
              {formatCurrency(gastoAEliminar.monto)} · {new Intl.DateTimeFormat("es-ES").format(new Date(gastoAEliminar.fecha + "T00:00:00"))}
            </div>
            <p>Se borra del todo y no se puede deshacer.</p>
          </>
        )}
      </ConfirmDialog>
    </div>
  );
}
