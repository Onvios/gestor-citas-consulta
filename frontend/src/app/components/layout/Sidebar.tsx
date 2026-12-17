import { useState } from "react";
import { NavLink } from "react-router-dom";
import {
  CalendarDays,
  DollarSign,
  TrendingDown,
  BarChart3,
  Settings,
  LogOut,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";
import "./Sidebar.css";

// Clave de localStorage donde se recuerda si la barra está contraída
const CLAVE_CONTRAIDA = "sidebarContraida";

function leerContraida(): boolean {
  // localStorage puede fallar (modo privado, almacenamiento bloqueado):
  // en ese caso la barra empieza abierta.
  try {
    return localStorage.getItem(CLAVE_CONTRAIDA) === "true";
  } catch {
    return false;
  }
}

interface Props {
  currentUser?: {
    nombre: string;
    sede: string | null;
  };
  onLogout?: () => void;
}

export default function Sidebar({ currentUser, onLogout }: Props) {
  const items = [
    { to: "/", label: "Calendario", icon: CalendarDays },
    { to: "/ingresos", label: "Ingresos", icon: DollarSign },
    { to: "/gastos", label: "Gastos", icon: TrendingDown },
    { to: "/reportes", label: "Análisis", icon: BarChart3 },
    { to: "/ajustes", label: "Ajustes", icon: Settings },
  ];

  // La función se pasa a useState para que localStorage se lea solo
  // en el primer render, no en cada uno.
  const [contraida, setContraida] = useState(leerContraida);

  const alternar = () => {
    const nueva = !contraida;
    setContraida(nueva);
    try {
      localStorage.setItem(CLAVE_CONTRAIDA, String(nueva));
    } catch {
      // Si no se puede guardar, el cambio vale solo hasta recargar.
    }
  };

  return (
    <aside className={`sidebar ${contraida ? "sidebar--collapsed" : ""}`}>
      <div className="sidebar__top">
        <div className="sidebar__brand">
          <h1>Gestor de Citas</h1>
          <p>Gestión de consultas</p>
        </div>
        <button
          type="button"
          className="sidebar__toggle"
          onClick={alternar}
          aria-expanded={!contraida}
          aria-label={contraida ? "Expandir menú" : "Contraer menú"}
          title={contraida ? "Expandir menú" : "Contraer menú"}
        >
          {contraida ? (
            <ChevronsRight size={18} aria-hidden="true" />
          ) : (
            <ChevronsLeft size={18} aria-hidden="true" />
          )}
        </button>
      </div>

      <nav className="sidebar__nav">
        {items.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            aria-label={label}
            title={contraida ? label : undefined}
            className={({ isActive }) =>
              `sidebar__link ${isActive ? "sidebar__link--active" : ""}`
            }
          >
            <Icon size={20} aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      {currentUser && (
        <div className="sidebar__footer">
          <div className="sidebar__user">
            <strong>{currentUser.nombre}</strong>
            {currentUser.sede && <span>{currentUser.sede}</span>}
          </div>
          {onLogout && (
            <button
              type="button"
              className="sidebar__logout"
              onClick={onLogout}
              aria-label="Cerrar sesión"
            >
              <LogOut size={16} aria-hidden="true" />
              <span>Cerrar sesión</span>
            </button>
          )}
        </div>
      )}
    </aside>
  );
}