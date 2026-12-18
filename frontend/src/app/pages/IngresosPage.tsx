import { useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { Download } from "lucide-react";
import type { Cita } from "../types";
import SectionHeader from "../components/common/SectionHeader";
import StatCard from "../components/common/StatCard";
import Button from "../components/common/Button";
import Card from "../components/common/Card";
import Badge from "../components/common/Badge";
import { formatCurrency, formatDate, MESES, parseBackendDate } from "../utils/format";
import { estaCobrada, importe, pendienteDeCobro } from "../utils/citas";
import "./IngresosPage.css";

interface Props {
  citas: Cita[];
}

export default function IngresosPage({ citas }: Props) {
  const [yearFilter, setYearFilter] = useState("all");
  const [monthFilter, setMonthFilter] = useState("all");
  const [metodoPagoFilter, setMetodoPagoFilter] = useState<"all" | "efectivo" | "tarjeta">("all");

  // Ingresos = citas cobradas (misma regla que en Análisis: utils/citas.ts)
  const cobradas = useMemo(() => citas.filter(estaCobrada), [citas]);

  const years = useMemo(() => {
    const uniqueYears = Array.from(
      new Set(cobradas.map((c) => parseBackendDate(c.fechaHora).getFullYear()))
    ).sort((a, b) => b - a);

    return uniqueYears;
  }, [cobradas]);

  const filtradas = useMemo(() => {
    return cobradas.filter((c) => {
      const date = parseBackendDate(c.fechaHora);
      const year = date.getFullYear();
      const month = date.getMonth();

      const matchYear = yearFilter === "all" || year === Number(yearFilter);
      const matchMonth = monthFilter === "all" || month === Number(monthFilter);
      const matchMetodo = metodoPagoFilter === "all" || c.metodoPago === metodoPagoFilter;

      return matchYear && matchMonth && matchMetodo;
    });
  }, [cobradas, yearFilter, monthFilter, metodoPagoFilter]);

  const sumar = (lista: Cita[]) => lista.reduce((acc, c) => acc + importe(c.precio), 0);
  const totalIngresos = sumar(filtradas);
  const totalEfectivo = sumar(filtradas.filter((c) => c.metodoPago === "efectivo"));
  const totalTarjeta = sumar(filtradas.filter((c) => c.metodoPago === "tarjeta"));

  const porTarifa = filtradas.reduce<Record<string, number>>((acc, c) => {
    acc[c.tarifa] = (acc[c.tarifa] || 0) + importe(c.precio);
    return acc;
  }, {});

  // Pendiente de cobro: sigue los filtros de año y mes, pero no el de método de pago
  // (una cita sin cobrar todavía no tiene método).
  const pendiente = useMemo(() => {
    const delPeriodo = citas.filter((c) => {
      const date = parseBackendDate(c.fechaHora);
      const matchYear = yearFilter === "all" || date.getFullYear() === Number(yearFilter);
      const matchMonth = monthFilter === "all" || date.getMonth() === Number(monthFilter);
      return matchYear && matchMonth;
    });
    return pendienteDeCobro(delPeriodo);
  }, [citas, yearFilter, monthFilter]);

  const exportarExcel = () => {
    const wb = XLSX.utils.book_new();

    const resumenData = [
      ["Reporte de Ingresos"],
      [],
      ["Total ingresos", formatCurrency(totalIngresos)],
      ["Total efectivo", formatCurrency(totalEfectivo)],
      ["Total tarjeta", formatCurrency(totalTarjeta)],
      ["Pendiente de cobro", formatCurrency(pendiente.total)],
      ["Sesiones completadas", filtradas.length],
      ["Filtro año", yearFilter === "all" ? "Todos" : yearFilter],
      ["Filtro mes", monthFilter === "all" ? "Todos" : MESES[Number(monthFilter)]],
      ["Filtro método", metodoPagoFilter === "all" ? "Todos" : metodoPagoFilter === "efectivo" ? "Efectivo" : "Tarjeta"],
    ];

    const tarifasData = Object.entries(porTarifa).map(([tarifa, total]) => ({
      tarifa,
      total,
    }));

    const detalleData = filtradas.map((c) => ({
      Fecha: formatDate(c.fechaHora),
      "Tipo de Sesión": c.tarifa,
      Ubicación: c.ubicacion,
      Identificador: c.identificador,
      "Método de Pago": c.metodoPago === "efectivo" ? "Efectivo" : "Tarjeta",
      Precio: formatCurrency(c.precio),
    }));

    const resumenSheet = XLSX.utils.aoa_to_sheet(resumenData);
    resumenSheet["!cols"] = [{ wch: 28 }, { wch: 22 }];
    resumenSheet["A1"].s = {
      font: { bold: true, sz: 14 },
      alignment: { horizontal: "left", vertical: "center" },
    };

    const tarifasSheet = XLSX.utils.json_to_sheet(tarifasData, {
      header: ["tarifa", "total"],
    });
    tarifasSheet["!cols"] = [{ wch: 24 }, { wch: 16 }];

    const detalleSheet = XLSX.utils.json_to_sheet(detalleData, {
      header: ["Fecha", "Tipo de Sesión", "Ubicación", "Identificador", "Método de Pago", "Precio"],
    });
    detalleSheet["!cols"] = [
      { wch: 18 },
      { wch: 24 },
      { wch: 18 },
      { wch: 14 },
      { wch: 16 },
      { wch: 14 },
    ];

    XLSX.utils.book_append_sheet(wb, resumenSheet, "Resumen");
    XLSX.utils.book_append_sheet(wb, tarifasSheet, "Por Tarifa");
    XLSX.utils.book_append_sheet(wb, detalleSheet, "Detalle");

    const yearLabel = yearFilter === "all" ? "TodosAnios" : `Year${yearFilter}`;
    const monthLabel =
      monthFilter === "all"
        ? "TodosMeses"
        : MESES[Number(monthFilter)].replace(/\s+/g, "_");
    const fileName = `gestor_citas_ingresos_${yearLabel}_${monthLabel}.xlsx`;

    XLSX.writeFile(wb, fileName);
  };

  return (
    <div>
      <SectionHeader
        title="Registro de Ingresos"
        subtitle="Visualiza tu historial de ingresos por ubicación"
        action={
          <div className="ingresos-actions">
            <Button onClick={exportarExcel}>
              <Download size={18} /> Descargar Excel
            </Button>
          </div>
        }
      />

      <div className="privacy-box">
        <strong>Protección de Datos:</strong> solo se usan identificadores anónimos.
      </div>

      <Card>
        <div className="ingresos-filtros">
          <div className="ingresos-filtro-group">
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

          <div className="ingresos-filtro-group">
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

          <div className="ingresos-filtro-group">
            <label>Método de pago</label>
            <select
              value={metodoPagoFilter}
              onChange={(e) => setMetodoPagoFilter(e.target.value as "all" | "efectivo" | "tarjeta")}
            >
              <option value="all">Todos</option>
              <option value="efectivo">Efectivo</option>
              <option value="tarjeta">Tarjeta</option>
            </select>
          </div>

          <div className="ingresos-resumen-filtro">
            <span>Sesiones filtradas: <strong>{filtradas.length}</strong></span>
          </div>
        </div>
      </Card>

      <div style={{ height: 20 }} />

      <div className="ingresos-stats">
        <StatCard
          title="Total Ingresos"
          value={formatCurrency(totalIngresos)}
        />
        <StatCard
          title="Total Efectivo"
          value={formatCurrency(totalEfectivo)}
        />
        <StatCard
          title="Total Tarjeta"
          value={formatCurrency(totalTarjeta)}
        />
        <StatCard
          title="Pendiente de cobro"
          value={formatCurrency(pendiente.total)}
          nota={`${pendiente.sesiones} ${pendiente.sesiones === 1 ? "sesión sin cobrar" : "sesiones sin cobrar"}`}
          tono={pendiente.total > 0 ? "aviso" : "normal"}
        />
      </div>

      <Card>
        <div className="ingresos-table-wrap">
          <table className="ingresos-table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Tipo de Sesión</th>
                <th>Ubicación</th>
                <th>Identificador</th>
                <th>Método de pago</th>
                <th>Precio</th>
              </tr>
            </thead>
            <tbody>
              {filtradas.length > 0 ? (
                filtradas.map((c) => (
                  <tr key={c.id}>
                    <td>{formatDate(c.fechaHora)}</td>
                    <td>{c.tarifa}</td>
                    <td>
                      <Badge
                        variant={
                          c.ubicacion.toLowerCase() === "online"
                            ? "online"
                            : c.ubicacion.toLowerCase() === "presencial"
                              ? "presencial"
                              : c.ubicacion === "Sede Norte"
                                ? "norte"
                                : "centro"
                        }
                      >
                        {c.ubicacion}
                      </Badge>
                    </td>
                    <td>{c.identificador}</td>
                    <td>
                      <Badge
                        variant={(c.metodoPago === "tarjeta") ? "warning" : "success"}
                      >
                        {(c.metodoPago === "tarjeta") ? "Tarjeta" : "Efectivo"}
                      </Badge>
                    </td>
                    <td>{formatCurrency(c.precio)}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="ingresos-empty">
                    No hay ingresos para el filtro seleccionado.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}