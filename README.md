# Gestor de Citas para Consulta de Psicología

Aplicación web para gestionar las citas, los cobros y los gastos de una consulta de psicología con dos sedes, sincronizada con Google Calendar.

> **Contexto:** la desarrollé para una consulta de psicología real, donde dos profesionales la usan a diario en sus ordenadores. Este repositorio es una **versión anonimizada**: los nombres, las sedes, las credenciales y los datos son ficticios.

## ¿Qué hace?

- **Calendario de citas:** crear, editar, cancelar y eliminar citas por paciente (con un identificador anónimo tipo `PAC-0001`).
- **Tarifas:** tipos de sesión con precio y duración. El precio se copia en cada cita para que el histórico no cambie si sube la tarifa.
- **Ingresos:** cobros por mes y por método de pago (efectivo / tarjeta / pendiente), con exportación a Excel.
- **Gastos:** registro con NIF, IVA e IRPF para preparar la declaración trimestral, con exportación a Excel.
- **Análisis:** gráficos de citas e ingresos (Recharts).
- **Google Calendar:** conexión por OAuth 2.0, envío de citas al calendario e importación de eventos existentes.

## Stack

| Capa | Tecnología |
|------|------------|
| Frontend | React 19, TypeScript, Vite, React Router, Recharts, SheetJS |
| Backend | Node.js, Express 5 |
| Base de datos | MySQL 8 |
| Integraciones | Google Calendar API (OAuth 2.0, `googleapis`) |
| Infraestructura | Docker Compose |

## Arquitectura

```mermaid
flowchart LR
    U[Navegador<br/>React + TS] -->|REST /api| B[Express API]
    B --> DB[(MySQL)]
    B -->|OAuth 2.0| G[Google Calendar API]
```

## Puesta en marcha

Requisitos: Docker Desktop.

```bash
cp backend/.env.example backend/.env   # rellena tus credenciales de Google si quieres la sincronización
docker compose up
```

- Frontend: http://localhost:5175
- API: http://localhost:5000

La primera vez, con los contenedores ya arrancados, crea los usuarios de demostración desde otra terminal:

```bash
docker compose exec backend node seed-usuarios.js
```

Usuarios de demostración (el login pide email):

| Email | Contraseña | Sede |
|---|---|---|
| `demo@ejemplo.com` | `demo` | Sede Centro |
| `demo2@ejemplo.com` | `demo2` | Sede Norte |

Para conectar Google Calendar, sigue [docs/GOOGLE_CLOUD_CONFIGURACION.md](docs/GOOGLE_CLOUD_CONFIGURACION.md).

## Estado del proyecto

El primer commit es la aplicación **tal y como se entregó**. Después hice una auditoría del código y apunté cada problema encontrado como una *issue*. Las voy resolviendo una a una en pull requests:

- **Seguridad:** la autenticación solo existe en el frontend; el cliente OAuth se comparte entre usuarias; el `state` de OAuth no protege contra CSRF.
- **Integridad de datos:** la sincronización con Google puede borrar citas fuera del rango descargado; las citas canceladas pasan a "realizadas".
- **Zonas horarias:** mezcla de UTC y hora local entre Node, MySQL y Google.
- **Calidad:** sin tests, sin validación de entrada, componentes y servidor monolíticos, esquema SQL repartido en varios scripts.

Consulta la pestaña [Issues](../../issues) para ver el detalle y el progreso.

## Lo que he aprendido

<!-- Rellena esta sección a medida que cierres issues: qué decisión tomaste y por qué. Es lo que te preguntarán en las entrevistas. -->

- Por qué borrar un secreto del repositorio no basta y hay que **rotarlo**.
- Por qué la autenticación tiene que validarse en el **servidor** y no solo en el cliente.
- Por qué conviene guardar las fechas en **UTC** y convertir solo al mostrarlas.
