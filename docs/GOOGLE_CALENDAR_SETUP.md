# 📅 Integración Google Calendar - Configuración Técnica

## Descripción General

Este documento explica la implementación de la integración con Google Calendar para desarrolladores que mantengan el backend.

---

## Arquitectura

### Componentes

1. **google-calendar.js** - Envoltorio de la API de Google Calendar
2. **server.js** - Endpoints Express para OAuth y sincronización
3. **Base de datos** - Almacena tokens de Google e IDs de eventos

### Diagrama de Flujo

```
Usuario hace clic en "Conectar Google" en la App
    ↓
Frontend llama GET /api/google/auth-url
    ↓
Backend devuelve URL OAuth de Google
    ↓
Usuario inicia sesión en pantalla de consentimiento de Google
    ↓
Google redirige a GET /api/google/callback?code=XXX
    ↓
Backend intercambia código por tokens
    ↓
Tokens guardados en base de datos (tabla google_tokens)
    ↓
Usuario puede sincronizar citas con Google Calendar
```

---

## Detalles de Implementación

### Dependencias

```json
{
  "googleapis": "^140.0.0",
  "google-auth-library": "^9.14.1"
}
```

### Esquema de Base de Datos

#### Tabla google_tokens
```sql
CREATE TABLE google_tokens (
  usuarioId VARCHAR(50) PRIMARY KEY,
  accessToken LONGTEXT,
  refreshToken LONGTEXT,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
```

#### Tabla citas (modificada)
```sql
ALTER TABLE citas ADD COLUMN googleEventId VARCHAR(255);
CREATE INDEX idx_googleEventId ON citas(googleEventId);
```

---

## Endpoints de la API

### 1. GET /api/google/auth-url
Devuelve la URL de autorización OAuth de Google

**Respuesta:**
```json
{
  "authUrl": "https://accounts.google.com/o/oauth2/v2/auth?..."
}
```

---

### 2. GET /api/google/callback?code=XXX&state=YYY
Maneja la devolución de llamada (callback) de OAuth de Google

**Proceso:**
1. Recibe código de autorización de Google
2. Intercambia código por tokens de acceso y actualización
3. Almacena tokens en base de datos
4. Redirige a la app con éxito o error

---

### 3. POST /api/google/sync-cita
Crea un evento en Google Calendar a partir de una cita local

**Solicitud:**
```json
{
  "usuarioId": "1",
  "cita": {
    "id": "cita-123",
    "paciente": "John Doe",
    "fecha": "2026-04-20",
    "hora": "14:00",
    "duracion": 60,
    "descripcion": "Sesión de terapia"
  }
}
```

**Respuesta:**
```json
{
  "googleEventId": "event-google-id"
}
```

---

### 4. PUT /api/google/sync-cita/:googleEventId
Actualiza un evento existente en Google Calendar

**Solicitud:**
```json
{
  "usuarioId": "1",
  "cita": {
    "paciente": "John Doe",
    "fecha": "2026-04-25",
    "hora": "15:00"
  }
}
```

---

### 5. DELETE /api/google/sync-cita/:googleEventId
Elimina un evento de Google Calendar

**Respuesta:**
```json
{
  "success": true
}
```

---

### 6. GET /api/google/eventos?timeMin=...&timeMax=...
Obtiene eventos de Google Calendar para un rango de fechas

**Parámetros de Consulta:**
- `usuarioId` - ID del usuario
- `timeMin` - Fecha de inicio (formato ISO)
- `timeMax` - Fecha de fin (formato ISO)

**Respuesta:**
```json
{
  "events": [
    {
      "id": "event-id",
      "summary": "Nombre del Paciente",
      "start": "2026-04-20T14:00:00",
      "end": "2026-04-20T15:00:00"
    }
  ]
}
```

---

## Funciones Clave en google-calendar.js

### getAuthUrl()
Genera la URL de autorización OAuth de Google con scope calendar.events

```javascript
const authUrl = googleCalendar.getAuthUrl();
```

### exchangeCodeForTokens(code)
Convierte el código de autorización en tokens de acceso/actualización

```javascript
const tokens = await googleCalendar.exchangeCodeForTokens(authCode);
// tokens.access_token, tokens.refresh_token
```

### crearEventoEnCalendario(usuarioId, cita)
Crea un evento en Google Calendar

```javascript
const event = await googleCalendar.crearEventoEnCalendario(usuarioId, {
  paciente: "John Doe",
  fecha: "2026-04-20",
  hora: "14:00",
  duracion: 60
});
// Devuelve googleEventId
```

### actualizarEventoEnCalendario(usuarioId, googleEventId, cita)
Actualiza un evento existente en Google Calendar

### eliminarEventoEnCalendario(usuarioId, googleEventId)
Elimina un evento de Google Calendar

### obtenerEventosDelCalendario(usuarioId, timeMin, timeMax)
Obtiene eventos para un rango de fechas

---

## Gestión de Tokens

### Actualización de Token de Acceso

Los tokens de acceso expiran después de ~1 hora. La google-auth-library maneja automáticamente la actualización usando el refresh token cuando es necesario.

**Ejemplo de actualización manual:**
```javascript
const auth = googleCalendar.createAuthClient(usuarioId);
const newTokens = await auth.refreshAccessToken();
// Se almacena automáticamente en la base de datos
```

---

## Manejo de Errores

### Errores Comunes

| Error | Causa | Solución |
|-------|-------|----------|
| 401 No autorizado | Token inválido/expirado | Usuario debe autenticarse de nuevo |
| 403 Prohibido | Sin permiso de calendario | Verificar scopes OAuth |
| 404 No encontrado | El evento no existe | Evento fue eliminado en otro lugar |
| Límite de velocidad | Demasiadas solicitudes | Implementar reintentos con backoff |

---

## Testing

### Probar Flujo OAuth

1. Inicia backend: `npm start` (puerto 5000)
2. Llama: `GET http://localhost:5000/api/google/auth-url`
3. Copia authUrl y visita en navegador
4. Otorga permisos
5. Verifica tokens guardados en base de datos

### Probar Creación de Evento

```bash
curl -X POST http://localhost:5000/api/google/sync-cita \
  -H "Content-Type: application/json" \
  -d '{
    "usuarioId": "1",
    "cita": {
      "id": "test-1",
      "paciente": "Paciente de Prueba",
      "fecha": "2026-04-20",
      "hora": "14:00",
      "duracion": 60
    }
  }'
```

---

## Consideraciones de Seguridad

1. **Tokens en Base de Datos**
   - Almacenados como LONGTEXT en tabla google_tokens
   - Deberían estar encriptados en producción
   - Tokens de acceso: ~1 hora de validez
   - Tokens de actualización: Larga duración, mantener seguro

2. **Scope OAuth**
   - Actual: `calendar.events` (crear/leer/actualizar/eliminar eventos)
   - Futuro: Se puede extender para incluir `calendar` para gestión de calendarios

3. **CORS**
   - Frontend en localhost:5173
   - Backend en localhost:5000
   - CORS configurado en server.js

---

## Solución de Problemas

### Usuario no puede autenticarse
- Verificar credenciales en Google Cloud Console
- Verificar que pantalla de consentimiento OAuth esté configurada
- Verificar que URI de redireccionamiento autorizado coincida

### Los eventos no se sincronizan
- Verificar que tokens estén en base de datos
- Verificar si token de acceso necesita actualización
- Verificar que cita tenga campos requeridos (fecha, hora, paciente)

### Eventos creados pero con hora incorrecta
- Verificar manejo de zona horaria en backend
- Verificar que formato de fecha sea YYYY-MM-DD
- Verificar que formato de hora sea HH:MM

---

## Mejoras Futuras

1. Encriptar tokens en base de datos
2. Implementar sincronización bidireccional (Google → App)
3. Manejar múltiples calendarios
4. Agregar soporte de zona horaria
5. Operaciones de sincronización en lote
6. Webhooks para actualizaciones en tiempo real

---

**Última actualización:** Abril 2026
**Versión:** 1.0
