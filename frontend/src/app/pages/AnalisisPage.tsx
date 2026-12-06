import { useMemo, useState } from "react";
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    Tooltip,
    ResponsiveContainer,
    PieChart,
    Pie,
    Cell,
    Legend,
} from "recharts";
import type { Cita } from "../types";
import { estaCobrada } from "../utils/citas";
import SectionHeader from "../components/common/SectionHeader";
import StatCard from "../components/common/StatCard";
import Card from "../components/common/Card";
import { formatCurrency, MESES, parseBackendDate } from "../utils/format";
import "./AnalisisPage.css";

interface Props {
    citas: Cita[];
}

const COLORS = ["#6366f1", "#22c55e", "#f59e0b", "#ef4444"];
const MODALIDAD_COLORS = ["#ec4899", "#22c55e"];

export default function AnalisisPage({ citas }: Props) {
    const [yearFilter, setYearFilter] = useState("all");
    const [monthFilter, setMonthFilter] = useState("all");

    const years = useMemo(() => {
        const uniqueYears = Array.from(
            new Set(citas.map((c) => parseBackendDate(c.fechaHora).getFullYear()))
        ).sort((a, b) => b - a);

        return uniqueYears;
    }, [citas]);

    const citasFiltradas = useMemo(() => {
        return citas.filter((c) => {
            const date = parseBackendDate(c.fechaHora);
            const year = date.getFullYear();
            const month = date.getMonth();

            const matchYear = yearFilter === "all" || year === Number(yearFilter);
            const matchMonth = monthFilter === "all" || month === Number(monthFilter);

            return matchYear && matchMonth;
        });
    }, [citas, yearFilter, monthFilter]);

    // Sesiones realizadas (cobradas o no): para el número de sesiones
    const completadas = useMemo(
        () => citasFiltradas.filter((c) => c.estado === "realizadas"),
        [citasFiltradas]
    );

    // Citas cobradas: para todo lo que es dinero. Misma regla que en Ingresos (utils/citas.ts)
    const cobradas = useMemo(() => citasFiltradas.filter(estaCobrada), [citasFiltradas]);

    const pendientes = useMemo(
        () => citasFiltradas.filter((c) => c.estado === "pendiente").length,
        [citasFiltradas]
    );
    const totalIngresos = cobradas.reduce((acc, c) => {
        const precio = typeof c.precio === 'string' ? Number(c.precio) : c.precio;
        return acc + (isNaN(precio) ? 0 : precio);
    }, 0);
    const presencialCount = useMemo(
        () => citasFiltradas.filter((c) => c.ubicacion.toLowerCase() !== "online").length,
        [citasFiltradas]
    );
    const onlineCount = useMemo(
        () => citasFiltradas.filter((c) => c.ubicacion.toLowerCase() === "online").length,
        [citasFiltradas]
    );
    const consultasPorModalidad = useMemo(
        () => [
            { name: "Presencial", value: presencialCount },
            { name: "Online", value: onlineCount },
        ],
        [presencialCount, onlineCount]
    );

    const ingresosPorMes = useMemo(() => {
        const mapa: Record<number, number> = {};

        cobradas.forEach((c) => {
            const mes = parseBackendDate(c.fechaHora).getMonth();
            const precio = typeof c.precio === 'string' ? Number(c.precio) : c.precio;
            const monto = isNaN(precio) ? 0 : precio;
            mapa[mes] = (mapa[mes] || 0) + monto;
        });

        const result = MESES.map((mes, index) => ({
            mes,
            total: mapa[index] || 0,
        }));

        return result;
    }, [cobradas]);

    const porTarifa = useMemo(() => {
        const mapa: Record<string, number> = {};

        cobradas.forEach((c) => {
            const precio = typeof c.precio === 'string' ? Number(c.precio) : c.precio;
            const monto = isNaN(precio) ? 0 : precio;
            mapa[c.tarifa] = (mapa[c.tarifa] || 0) + monto;
        });

        return Object.entries(mapa).map(([name, value]) => ({
            name,
            value,
        }));
    }, [cobradas]);

    return (
        <div>
            <SectionHeader
                title="Análisis"
                subtitle="Estadísticas y análisis de tu práctica"
            />

            <Card>
                <div className="reportes-filtros">
                    <div className="reportes-filtro-group">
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

                    <div className="reportes-filtro-group">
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

                    <div className="reportes-resumen-filtro">
                        <span>
                            Citas en el filtro: <strong>{citasFiltradas.length}</strong>
                        </span>
                    </div>
                </div>
            </Card>

            <div className="stats-grid">
                <StatCard
                    title="Ingresos Totales"
                    value={formatCurrency(totalIngresos)}
                />
                <StatCard
                    title="Sesiones Completadas"
                    value={completadas.length.toString()}
                />
                <StatCard
                    title="Citas Pendientes"
                    value={pendientes.toString()}
                />
                <StatCard
                    title="Presenciales"
                    value={presencialCount.toString()}
                />
                <StatCard
                    title="Online"
                    value={onlineCount.toString()}
                />
            </div>

            <div className="report-grid">
                <Card className="report-grid__main">
                    <div className="report-card">
                        <h3>Ingresos Mensuales</h3>
                        <div className="chart-box">
                            <ResponsiveContainer width="100%" height={320}>
                                <BarChart
                                    data={ingresosPorMes}
                                    margin={{ top: 20, right: 24, left: 48, bottom: 20 }}
                                    barCategoryGap="30%"
                                    barGap={10}
                                >
                                    <Legend verticalAlign="top" height={36} />
                                    <XAxis
                                        dataKey="mes"
                                        interval={0}
                                        height={56}
                                        tick={{ fontSize: 12, angle: -30, textAnchor: "end" }}
                                    />
                                    <YAxis
                                        width={60}
                                        tick={{ fontSize: 12 }}
                                        tickFormatter={(value) => formatCurrency(Number(value))}
                                    />
                                    <Tooltip
                                        formatter={(value) => value != null ? [formatCurrency(Number(value)), "Total"] : ["", "Total"]}
                                    />
                                    <Bar dataKey="total" name="Ingresos" fill="#6366f1" barSize={32} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </Card>

                <div className="report-grid__subgrid">
                    <Card>
                        <div className="report-card">
                            <h3>Ingresos por Modalidad de Sesión</h3>
                            <div className="chart-box">
                                <ResponsiveContainer width="100%" height={320}>
                                    <PieChart>
                                        <Legend verticalAlign="bottom" height={36} />
                                        <Pie
                                            data={porTarifa}
                                            dataKey="value"
                                            nameKey="name"
                                            outerRadius={80}
                                        >
                                            {porTarifa.map((_, index) => (
                                                <Cell key={index} fill={COLORS[index % COLORS.length]} />
                                            ))}
                                        </Pie>
                                        <Tooltip
                                            formatter={(value) => value != null ? [formatCurrency(Number(value)), "Ingresos"] : ["", "Ingresos"]}
                                        />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    </Card>

                    <Card>
                        <div className="report-card">
                            <h3>Consultas por Modalidad</h3>
                            <div className="chart-box">
                                <ResponsiveContainer width="100%" height={320}>
                                    <PieChart>
                                        <Legend verticalAlign="bottom" height={36} />
                                        <Pie
                                            data={consultasPorModalidad}
                                            dataKey="value"
                                            nameKey="name"
                                            outerRadius={80}
                                            label={(entry) => `${entry.name}: ${entry.value}`}
                                        >
                                            {consultasPorModalidad.map((_, index) => (
                                                <Cell key={index} fill={MODALIDAD_COLORS[index % MODALIDAD_COLORS.length]} />
                                            ))}
                                        </Pie>
                                        <Tooltip
                                            formatter={(value) => value != null ? [value, "Consultas"] : ["", "Consultas"]}
                                        />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    </Card>
                </div>
            </div>
        </div>
    );
}
