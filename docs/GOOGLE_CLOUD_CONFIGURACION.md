# Configurar Google Calendar - Guía Simple

**Esta guía es SOLO para la empresa (Consulta Demo).**

Lo que harás aquí es:
1. Crear una cuenta de Google Cloud (para la empresa)
2. Obtener dos códigos especiales (Client ID y Client Secret)
3. Darle esos códigos al desarrollador para que termine la app

**Tiempo estimado: 15-20 minutos**

---

## PASO 1: Crear Cuenta Google Cloud (si no tienes)

1. Ve a: https://console.cloud.google.com/
2. Haz clic en **"Crear proyecto"**
3. Nombre del proyecto: `Consulta Demo` (o lo que prefieras)
4. Clic en **"Crear"**
5. Espera a que se cree (1-2 minutos)

---

## PASO 2: Habilitar Google Calendar API

1. En el lado izquierdo, ve a **"APIs y servicios"** → **"Biblioteca"**
2. Busca: `Google Calendar API`
3. Haz clic en el resultado
4. Clic en el botón azul **"HABILITAR"**
5. Espera a que se habilite

---

## PASO 3: Crear las Credenciales

1. Vuelve a **"APIs y servicios"** (lado izquierdo)
2. Clic en **"Credenciales"**
3. Clic en **"+ CREAR CREDENCIALES"** (arriba)
4. Selecciona **"ID de cliente de OAuth"**

Si te pide:
- Haz clic en **"CONFIGURAR PANTALLA DE CONSENTIMIENTO"**
- Selecciona **"Externo"**
- Clic en **"CREAR"**

---

## PASO 4: Configurar la Pantalla de Consentimiento

1. **Información de la aplicación:**
   - Nombre de la aplicación: `Consulta Demo`
   - Email de soporte del usuario: Tu email
   - Email de contacto del desarrollador: Tu email

2. Clic en **"GUARDAR Y CONTINUAR"**

3. **Permisos:**
   - Clic en **"AGREGAR O QUITAR PERMISOS"**
   - Busca: `calendar`
   - Selecciona `../auth/calendar`
   - Clic en **"ACTUALIZAR"**
   - Clic en **"GUARDAR Y CONTINUAR"**

4. **Usuarios de prueba:**
   - Clic en **"AGREGAR USUARIOS"**
   - Agrega tu email de Google
   - Clic en **"GUARDAR Y CONTINUAR"**

5. Clic en **"VOLVER A CREDENCIALES"**

---

## PASO 5: Crear ID de Cliente OAuth

1. De nuevo en **"Credenciales"**, clic en **"+ CREAR CREDENCIALES"**
2. Selecciona **"ID de cliente de OAuth"**
3. Tipo de aplicación: **"Aplicación web"**
4. Nombre: `Gestor Citas App`
5. **URI autorizados para redirección:**
   - Clic en **"AGREGAR URI"**
   - Copia esto: `http://localhost:5000/api/google/callback`

6. Clic en **"CREAR"**

---

## PASO 6: Obtener los Códigos

Aparecerá una ventana con:
- **Client ID** (número largo)
- **Client Secret** (código secreto)

**IMPORTANTE:**
1. Copia el **Client ID**
2. Copia el **Client Secret**
3. Guarda estos dos valores en un documento seguro
4. **Dale al desarrollador estos dos valores**

⚠️ **NO COMPARTAS ESTO CON NADIE MÁS**

---

## PASO 7: Darle al Desarrollador

El desarrollador necesita:
1. Client ID
2. Client Secret

El desarrollador entonces:
- Los pondrá en la configuración de la app
- Terminará la integración
- La app funcionará automáticamente

---

## ✅ Listo!

Ya está todo configurado. Ahora solo espera a que el desarrollador integre los códigos en la app.

**Si necesitas ayuda en algún paso, puedes:**
- Pedir ayuda a alguien técnico
- Contactar al desarrollador
- Revisar: https://support.google.com/cloud/ (Google tiene soporte)

---

## Preguntas Frecuentes

**P: ¿Puedo usar mi cuenta personal de Google?**
R: Sí, pero es mejor crear una cuenta de empresa. Puedes usar Gmail de la empresa.

**P: ¿Qué pasa si pierdo el Client Secret?**
R: Puedes crear otro. Ve a Credenciales y crea un nuevo ID de cliente.

**P: ¿Hay costo?**
R: No. Google Calendar API es gratis para uso moderado.

**P: ¿Qué pasa si cambio el Client ID?**
R: El desarrollador tendrá que actualizar la app con el nuevo código.
