# 🎯 PRIMEROS PASOS - Guía Super Simple

**Si es la PRIMERA VEZ que usas esta aplicación, lee esto primero.**

---

## ✅ Opción 1: Con Docker (RECOMENDADO - Más Fácil)

### Cosas que necesitas:
1. **Docker Desktop** - Descárgalo de: https://www.docker.com/products/docker-desktop
   - Instálalo como cualquier programa normal
   - Déjalo abierto mientras uses la app

### Pasos:

#### Paso 1: Abre PowerShell
1. Presiona las teclas: `Windows + X`
2. Selecciona **"Terminal de Windows PowerShell"**
3. Se abre una ventana negra

#### Paso 2: Ve a la carpeta de la app
Escribe (reemplaza `[RUTA]` con tu ruta de carpeta):
```
cd [RUTA-DEL-PROYECTO]
```
Ejemplo:
```
cd C:\Users\TuUsuario\Desktop\gestor-citas-consulta
```
Presiona Enter.

#### Paso 3: Inicia la aplicación
Escribe:
```
docker-compose up
```
Presiona Enter y **ESPERA** (la primera vez tarda unos minutos descargando imágenes).

Verás mensajes verdes. Cuando veas:
- `✓ Servidor corriendo en puerto 5000`
- `Local: http://localhost:5173` (es el puerto dentro del contenedor)

Entonces abre tu navegador en: **http://localhost:5175** (Docker publica el frontend en el 5175)

**¡LISTO!**

---

## ✅ Opción 2: Sin Docker (Manual)

### Cosas que necesitas:
1. **Node.js** - Descárgalo de: https://nodejs.org/ (versión LTS)
2. **MySQL** - Ya debería estar en tu computadora

### Instalación (UNA SOLA VEZ):

#### Ventana PowerShell 1 - Backend:
```
cd [RUTA-DEL-PROYECTO]\backend
pnpm install
```
Ejemplo:
```
cd C:\Users\TuUsuario\Desktop\gestor-citas-consulta\backend
pnpm install
```

#### Ventana PowerShell 2 - Frontend:
```
cd [RUTA-DEL-PROYECTO]\frontend
pnpm install
```
Ejemplo:
```
cd C:\Users\TuUsuario\Desktop\gestor-citas-consulta\frontend
pnpm install
```

### Usar la app (cada vez):

#### Ventana PowerShell 1 - Backend:
```
cd [RUTA-DEL-PROYECTO]\backend
pnpm start
```
Ejemplo:
```
cd C:\Users\TuUsuario\Desktop\gestor-citas-consulta\backend
pnpm start
```
Espera a ver: `✓ Servidor corriendo en puerto 5000`

#### Ventana PowerShell 2 - Frontend:
```
cd [RUTA-DEL-PROYECTO]\frontend
pnpm run dev
```
Ejemplo:
```
cd C:\Users\TuUsuario\Desktop\gestor-citas-consulta\frontend
npm run dev
```
Espera a ver: `Local: http://localhost:5173`

Luego abre el navegador en: **http://localhost:5173**

---
npm run dev
```

Cuando veas una URL (`http://localhost:5173`) → ¡Listo!

#### En el navegador:

1. Abre Google Chrome o Firefox
2. Ve a: `http://localhost:5173`
3. ¡La app se abre!

---

## 🔑 Login (Primera Vez)

La primera vez hay que crear los usuarios de demostración (con los contenedores arrancados):

```bash
docker compose exec backend node seed-usuarios.js
```

Después entra con:

**Opción 1 (Sede Centro):**
- Email: `demo@ejemplo.com`
- Contraseña: `demo`

**Opción 2 (Sede Norte):**
- Email: `demo2@ejemplo.com`
- Contraseña: `demo2`

---

## 📅 Conectar Google Calendar

1. En la app, ve a **Ajustes** (arriba a la derecha)
2. Haz clic en **"Conectar con Google Calendar"**
3. Se abre Google
4. Permite el acceso
5. **¡Listo!** Ahora los citas se sincronizarán automáticamente

⚠️ **IMPORTANTE:** Antes de hacer esto, debes:
1. Crear una cuenta en Google Cloud Console
2. Obtener los códigos (Client ID y Client Secret)
3. Dárselos al desarrollador para que los configure

👉 Lee: [GOOGLE_CLOUD_CONFIGURACION.md](GOOGLE_CLOUD_CONFIGURACION.md)

---

## 📊 Usar la App

**Crear una Cita:**
1. Ve a **Calendario**
2. Haz clic en **Nueva Cita**
3. Rellena los datos
4. Guarda - ¡Se sincroniza con Google!

**Ver Ganancias:**
- Ve a **Ingresos**

**Ver Gráficos:**
- Ve a **Reportes**

**Cambiar Tarifas:**
- Ve a **Ajustes** → Tarifas de Sesiones

---

## 🛑 Para Detener la App

1. Cierra las ventanas de PowerShell
2. Cierra el navegador
3. **¡Listo!**

---

## ❓ Si algo no funciona

### Error: "No se puede conectar a MySQL"
- Verifica que MySQL está corriendo
- Pide ayuda al desarrollador

### Error: "El puerto 5000 ya está en uso"
- Cierra todas las ventanas PowerShell
- Espera 10 segundos
- Intenta de nuevo

### La app carga lento
- Es normal la primera vez
- Espera a que cargue completamente

### El navegador no abre automáticamente
- Abre tú: `http://localhost:5173` en el navegador

---

## 📞 Ayuda

Si algo no funciona:

1. Lee [README.md](README.md) - Sección "Si algo no funciona"
2. Toma un screenshot del error
3. Contacta al desarrollador

---

## ✨ ¡Listo!

Ya sabes cómo:
- ✅ Instalar la app
- ✅ Iniciar la app
- ✅ Usar la app
- ✅ Conectar Google Calendar

**Próximo paso:** Lee [GOOGLE_CLOUD_CONFIGURACION.md](GOOGLE_CLOUD_CONFIGURACION.md) para conectar Google Calendar.

¡Disfruta! 🎉
