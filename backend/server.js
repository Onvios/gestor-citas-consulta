const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
const cookieParser = require('cookie-parser');
require('dotenv').config();

const googleCalendar = require('./google-calendar');
const auth = require('./auth');
const app = express();

// Google Calendar es opcional: solo se activa si el .env tiene las dos credenciales
const googleConfigurado = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

// CORS con credenciales: el frontend (otro puerto = otro origen) puede enviar la cookie
// de sesión, pero solo desde los orígenes permitidos. Varios orígenes separados por comas.
const origenesPermitidos = (process.env.FRONTEND_URL || 'http://localhost:5175,http://localhost:5173')
    .split(',')
    .map((origen) => origen.trim());
app.use(cors({ origin: origenesPermitidos, credentials: true }));
app.use(express.json());
app.use(cookieParser());
app.use(auth.leerUsuario); // si hay sesión válida, deja el usuario en req.user


const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'app',
    password: process.env.DB_PASSWORD || 'app_dev_password',
    database: process.env.DB_NAME || 'gestor_citas',
    port: process.env.DB_PORT || 3307,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    charset: 'utf8mb4'
});

// Función auxiliar para limpiar el identificador del evento
function limpiarIdentificador(eventSummary) {
    if (!eventSummary) return 'Sin título';
    // Si comienza con "Cita - ", remover eso
    return eventSummary.replace(/^Cita\s*-\s*/, '').trim();
}

// Función auxiliar para asegurar que el identificador tenga el prefijo "Cita -"
function asegurarPrefijoCita(identificador) {
    if (!identificador) return 'Cita - Sin título';
    const limpio = limpiarIdentificador(identificador);
    return `Cita - ${limpio}`;
}

// Función auxiliar para convertir fecha ISO a formato MySQL
function convertFechaToMySQL(fechaISO) {
    // "2026-04-29T14:00:00" -> "2026-04-29 14:00:00"
    return fechaISO.replace('T', ' ');
}

// Función auxiliar para pasar un Date a texto MySQL en hora local: "2026-12-31 23:59:59"
// (no usamos toISOString porque devuelve la hora en UTC)
function fechaLocalToMySQL(fecha) {
    const dosCifras = (n) => String(n).padStart(2, '0');
    return `${fecha.getFullYear()}-${dosCifras(fecha.getMonth() + 1)}-${dosCifras(fecha.getDate())} ` +
           `${dosCifras(fecha.getHours())}:${dosCifras(fecha.getMinutes())}:${dosCifras(fecha.getSeconds())}`;
}

// Estados que se pueden guardar en una cita. Además, al leer (GET /api/citas), una cita
// "pendiente" cuya hora ya pasó se devuelve como "realizadas" (se calcula, no se guarda).
const ESTADOS_CITA = ['pendiente', 'realizadas', 'cancelada'];

// Cobro de una cita: metodoPago es 'efectivo', 'tarjeta' o null (= sin cobrar).
// "Cobrada" no se guarda aparte: se deduce de que haya método (sin estados contradictorios).
const FORMAS_DE_PAGO = ['efectivo', 'tarjeta'];

// Devuelve el metodoPago listo para guardar, o undefined si el valor no es válido
function normalizarMetodoPago(valor) {
    if (valor === undefined || valor === null || valor === '') return null;
    return FORMAS_DE_PAGO.includes(valor) ? valor : undefined;
}

// Función auxiliar para encontrar tarifa similar en la BD
async function encontrarTarifa(connection, nombreBuscado, tarifaDefault) {
    if (!nombreBuscado || nombreBuscado.trim() === '') {
        return tarifaDefault;
    }
    
    // Obtener todas las tarifas disponibles (con precio y duración)
    const [todasTarifas] = await connection.query('SELECT nombre, precio, duracion FROM tarifas');
    
    if (!todasTarifas || todasTarifas.length === 0) {
        return tarifaDefault;
    }
    
    // Buscar coincidencia exacta (case-insensitive)
    const exacta = todasTarifas.find(t => t.nombre.toLowerCase() === nombreBuscado.toLowerCase());
    if (exacta) {
        return exacta;
    }
    
    // Buscar tarifa que CONTENGA el nombre buscado
    const porContenido = todasTarifas.find(t => t.nombre.toLowerCase().includes(nombreBuscado.toLowerCase()));
    if (porContenido) {
        return porContenido;
    }
    
    // Si no encuentra coincidencia, devolver la default
    return tarifaDefault;
}

// ==================== RUTAS PÚBLICAS (sin sesión) ====================

// AUTENTICACIÓN
// Lo que se devuelve al frontend de un usuario (nunca el passwordHash)
function usuarioPublico(usuario) {
    return { id: usuario.id, nombre: usuario.nombre, email: usuario.email, sede: usuario.sede };
}

app.post('/api/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body || {};
        if (!email || !password) {
            return res.status(400).json({ error: 'Email y contraseña son obligatorios' });
        }

        const [filas] = await pool.query(
            'SELECT id, nombre, email, sede, passwordHash FROM usuarios WHERE email = ?',
            [String(email).trim().toLowerCase()]
        );
        const usuario = filas[0];

        // Si el email no existe, comprobamos contra un hash falso: así se tarda lo mismo
        // y el mensaje es el mismo, y nadie puede averiguar qué emails están registrados.
        const passwordCorrecta = await auth.verificarPassword(
            String(password),
            usuario ? usuario.passwordHash : auth.HASH_FALSO
        );
        if (!usuario || !passwordCorrecta) {
            return res.status(401).json({ error: 'Email o contraseña incorrectos' });
        }

        auth.ponerCookieSesion(res, usuario);
        res.json(usuarioPublico(usuario));
    } catch (error) {
        console.error('Error en login:', error);
        res.status(500).json({ error: 'Error al iniciar sesión' });
    }
});

app.post('/api/auth/logout', (req, res) => {
    auth.borrarCookieSesion(res);
    res.json({ ok: true });
});

// ¿Quién soy? El frontend lo pregunta al arrancar para saber si ya hay sesión
app.get('/api/auth/me', async (req, res) => {
    try {
        if (!req.user) {
            return res.status(401).json({ error: 'No has iniciado sesión' });
        }
        const [filas] = await pool.query(
            'SELECT id, nombre, email, sede FROM usuarios WHERE id = ?',
            [req.user.id]
        );
        if (filas.length === 0) {
            // El token es válido pero el usuario ya no existe: cerramos la sesión
            auth.borrarCookieSesion(res);
            return res.status(401).json({ error: 'No has iniciado sesión' });
        }
        res.json(usuarioPublico(filas[0]));
    } catch (error) {
        console.error('Error en /api/auth/me:', error);
        res.status(500).json({ error: 'Error al comprobar la sesión' });
    }
});

// CONFIGURACIÓN PÚBLICA
// Lo que el frontend necesita saber del servidor (nunca secretos, solo si algo está activo)
app.get('/api/config', (req, res) => {
    res.json({ googleCalendar: googleConfigurado });
});

// ==================== A PARTIR DE AQUÍ, TODO REQUIERE SESIÓN ====================
// Express aplica los middlewares en orden: las rutas de arriba no pasan por aquí,
// todas las de abajo sí. Una ruta nueva añadida debajo queda protegida por defecto.
// En las rutas protegidas el usuario sale SIEMPRE de la sesión (req.user.id),
// nunca de un usuarioId que mande el cliente.
app.use('/api', auth.requireAuth);

// CITAS
app.get('/api/citas', async (req, res) => {
    try {
        // Un GET no modifica datos. El estado "efectivo" se calcula al leer:
        // pendiente + hora pasada => realizadas. Las canceladas no se tocan nunca.
        // (Los alias con el mismo nombre que una columna sustituyen a la de SELECT *.)
        const [citas] = await pool.query(
            `SELECT *,
                    DATE_FORMAT(fechaHora, "%Y-%m-%dT%H:%i:%s") AS fechaHora,
                    CASE WHEN estado = 'pendiente' AND fechaHora < NOW()
                         THEN 'realizadas' ELSE estado END AS estado
             FROM citas WHERE usuarioId = ?`,
            [req.user.id]
        );
        res.json(citas);
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/citas', async (req, res) => {
    try {
        const { pacienteId, identificador, tarifa, precio, duracion, ubicacion, sede, notas, fechaHora, estado, metodoPago } = req.body;
        const usuarioId = req.user.id;
        if (!identificador || !fechaHora) {
            return res.status(400).json({ error: 'identificador y fechaHora son requeridos' });
        }
        const estadoCita = estado ?? 'pendiente';
        if (!ESTADOS_CITA.includes(estadoCita)) {
            return res.status(400).json({ error: `estado no válido (usa: ${ESTADOS_CITA.join(', ')})` });
        }
        // Por defecto una cita nueva nace sin cobrar (null)
        const metodoPagoCita = normalizarMetodoPago(metodoPago);
        if (metodoPagoCita === undefined) {
            return res.status(400).json({ error: `metodoPago no válido (usa: ${FORMAS_DE_PAGO.join(', ')} o vacío)` });
        }

        const fechaHoraFormato = convertFechaToMySQL(fechaHora);
        const connection = await pool.getConnection();
        await connection.beginTransaction();

        try {
            let finalPacienteId = pacienteId;

            // Un pacienteId enviado por el cliente tiene que ser de esta usuaria
            if (finalPacienteId) {
                const [propio] = await connection.query(
                    'SELECT id FROM pacientes WHERE id = ? AND usuarioId = ?',
                    [finalPacienteId, usuarioId]
                );
                if (propio.length === 0) finalPacienteId = null;
            }

            if (!finalPacienteId && identificador) {
                try {
                    const [existente] = await connection.query(
                        'SELECT id FROM pacientes WHERE usuarioId = ? AND identificador = ?',
                        [usuarioId, identificador]
                    );

                    if (existente && existente.length > 0) {
                        finalPacienteId = existente[0].id;
                    } else {
                        const [resultPaciente] = await connection.query(
                            'INSERT INTO pacientes (usuarioId, identificador) VALUES (?, ?)',
                            [usuarioId, identificador]
                        );
                        finalPacienteId = resultPaciente.insertId;
                    }
                } catch (error) {
                    if (error.code !== 'ER_DUP_ENTRY') throw error;
                    const [existente] = await connection.query(
                        'SELECT id FROM pacientes WHERE usuarioId = ? AND identificador = ?',
                        [usuarioId, identificador]
                    );
                    if (existente && existente.length > 0) finalPacienteId = existente[0].id;
                }
            }

            const [result] = await connection.query(
                'INSERT INTO citas (usuarioId, pacienteId, identificador, tarifa, precio, duracion, ubicacion, sede, notas, fechaHora, estado, metodoPago) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                [usuarioId, finalPacienteId, identificador, tarifa, precio, duracion, ubicacion, sede, notas, fechaHoraFormato, estadoCita, metodoPagoCita]
            );

            await connection.commit();
            connection.release();
            res.status(201).json({ message: 'Cita creada exitosamente', id: result.insertId });
        } catch (error) {
            await connection.rollback();
            connection.release();
            throw error;
        }
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: error.message });
    }
});

app.put('/api/citas/:id', async (req, res) => {
    try {
        const { pacienteId, identificador, tarifa, precio, duracion, ubicacion, sede, notas, fechaHora, estado, metodoPago } = req.body;
        const usuarioId = req.user.id;
        if (!fechaHora) {
            return res.status(400).json({ error: 'fechaHora es requerida' });
        }
        if (!ESTADOS_CITA.includes(estado)) {
            return res.status(400).json({ error: `estado no válido (usa: ${ESTADOS_CITA.join(', ')})` });
        }
        const metodoPagoCita = normalizarMetodoPago(metodoPago);
        if (metodoPagoCita === undefined) {
            return res.status(400).json({ error: `metodoPago no válido (usa: ${FORMAS_DE_PAGO.join(', ')} o vacío)` });
        }
        const fechaHoraFormato = convertFechaToMySQL(fechaHora);
        const connection = await pool.getConnection();
        await connection.beginTransaction();

        try {
            // Solo se puede editar una cita propia. 404 (y no 403) para no confirmar
            // que existe una cita con ese id de otra usuaria.
            const [propia] = await connection.query(
                'SELECT id FROM citas WHERE id = ? AND usuarioId = ?',
                [req.params.id, usuarioId]
            );
            if (propia.length === 0) {
                await connection.rollback();
                connection.release();
                return res.status(404).json({ error: 'Cita no encontrada' });
            }

            let finalPacienteId = pacienteId;

            // Un pacienteId enviado por el cliente tiene que ser de esta usuaria
            if (finalPacienteId) {
                const [propio] = await connection.query(
                    'SELECT id FROM pacientes WHERE id = ? AND usuarioId = ?',
                    [finalPacienteId, usuarioId]
                );
                if (propio.length === 0) finalPacienteId = null;
            }

            if (!finalPacienteId && identificador) {
                try {
                    const [existente] = await connection.query(
                        'SELECT id FROM pacientes WHERE usuarioId = ? AND identificador = ?',
                        [usuarioId, identificador]
                    );

                    if (existente && existente.length > 0) {
                        finalPacienteId = existente[0].id;
                    } else {
                        const [resultPaciente] = await connection.query(
                            'INSERT INTO pacientes (usuarioId, identificador) VALUES (?, ?)',
                            [usuarioId, identificador]
                        );
                        finalPacienteId = resultPaciente.insertId;
                    }
                } catch (error) {
                    if (error.code !== 'ER_DUP_ENTRY') throw error;
                    const [existente] = await connection.query(
                        'SELECT id FROM pacientes WHERE usuarioId = ? AND identificador = ?',
                        [usuarioId, identificador]
                    );
                    if (existente && existente.length > 0) finalPacienteId = existente[0].id;
                }
            }

            // Se guarda el estado que ha elegido la usuaria (antes una cita pasada se
            // forzaba a "realizadas" y no se podía cancelar)
            await connection.query(
                'UPDATE citas SET pacienteId=?, identificador=?, tarifa=?, precio=?, duracion=?, ubicacion=?, sede=?, notas=?, fechaHora=?, estado=?, metodoPago=? WHERE id=? AND usuarioId=?',
                [finalPacienteId, identificador, tarifa, precio, duracion, ubicacion, sede, notas, fechaHoraFormato, estado, metodoPagoCita, req.params.id, usuarioId]
            );

            await connection.commit();
            connection.release();
            res.json({ message: 'Cita actualizada exitosamente' });
        } catch (error) {
            await connection.rollback();
            connection.release();
            throw error;
        }
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: error.message });
    }
});

app.delete('/api/citas/:id', async (req, res) => {
    try {
        // Solo borra si la cita es de la usuaria; si no, no afecta a ninguna fila
        const [result] = await pool.query(
            'DELETE FROM citas WHERE id = ? AND usuarioId = ?',
            [req.params.id, req.user.id]
        );
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Cita no encontrada' });
        }
        res.json({ message: 'Cita eliminada exitosamente' });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: error.message });
    }
});

// TARIFAS
app.get('/api/tarifas', async (req, res) => {
    try {
        const connection = await pool.getConnection();
        const [tarifas] = await connection.query('SELECT * FROM tarifas');
        connection.release();
        res.json(tarifas);
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/tarifas', async (req, res) => {
    try {
        const { nombre, precio, duracion } = req.body;
        const connection = await pool.getConnection();
        const [result] = await connection.query('INSERT INTO tarifas (nombre, precio, duracion) VALUES (?, ?, ?)', [nombre, precio, duracion]);
        connection.release();
        res.status(201).json({ message: 'Tarifa creada exitosamente', id: result.insertId });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: error.message });
    }
});

app.put('/api/tarifas/:id', async (req, res) => {
    try {
        const { nombre, precio, duracion } = req.body;
        const connection = await pool.getConnection();
        await connection.query('UPDATE tarifas SET nombre=?, precio=?, duracion=? WHERE id=?', [nombre, precio, duracion, req.params.id]);
        connection.release();
        res.json({ message: 'Tarifa actualizada exitosamente' });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: error.message });
    }
});

app.delete('/api/tarifas/:id', async (req, res) => {
    try {
        const connection = await pool.getConnection();
        await connection.query('DELETE FROM tarifas WHERE id=?', [req.params.id]);
        connection.release();
        res.json({ message: 'Tarifa eliminada exitosamente' });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: error.message });
    }
});

// PACIENTES
app.get('/api/pacientes', async (req, res) => {
    try {
        const connection = await pool.getConnection();
        const [pacientes] = await connection.query('SELECT * FROM pacientes WHERE usuarioId = ?', [req.user.id]);
        connection.release();
        res.json(pacientes);
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/pacientes', async (req, res) => {
    try {
        const { identificador } = req.body;
        const usuarioId = req.user.id;
        if (!identificador) {
            return res.status(400).json({ error: 'identificador es requerido' });
        }

        const connection = await pool.getConnection();
        const [result] = await connection.query('INSERT INTO pacientes (usuarioId, identificador) VALUES (?, ?)', [usuarioId, identificador]);
        connection.release();
        res.status(201).json({ message: 'Paciente creado exitosamente', id: result.insertId });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ error: 'Este paciente ya existe para este usuario' });
        }
        console.error('Error:', error);
        res.status(500).json({ error: error.message });
    }
});

app.delete('/api/pacientes/:id', async (req, res) => {
    try {
        const connection = await pool.getConnection();
        const [result] = await connection.query(
            'DELETE FROM pacientes WHERE id = ? AND usuarioId = ?',
            [req.params.id, req.user.id]
        );
        connection.release();
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Paciente no encontrado' });
        }
        res.json({ message: 'Paciente eliminado exitosamente' });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: error.message });
    }
});

// GOOGLE CALENDAR
// Si Google no está configurado, todas las rutas /api/google/* responden 503
// con un mensaje claro en vez de llevar a una página de error de Google.
app.use('/api/google', (req, res, next) => {
    if (!googleConfigurado) {
        return res.status(503).json({ error: 'Google Calendar no está configurado en este servidor' });
    }
    next();
});

app.get('/api/google/auth-url', (req, res) => {
    try {
        const authUrl = googleCalendar.getAuthUrl();
        res.json({ authUrl });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/google/callback', async (req, res) => {
    try {
        // Quién conecta su cuenta lo dice la sesión (la cookie viaja en la redirección
        // desde Google), no el parámetro state, que cualquiera podría manipular.
        // Falta aún un state aleatorio contra CSRF: issue #9.
        const { code } = req.query;
        const userId = req.user.id;

        if (!code) {
            const origin = req.get('origin') || req.get('referer')?.split('?')[0] || 'http://localhost:5175';
            return res.redirect(`${origin}/?google_auth=error&message=Código%20o%20usuario%20faltante`);
        }

        const tokens = await googleCalendar.exchangeCodeForTokens(code);
        googleCalendar.setUserCredentials(userId, tokens);
        const userInfo = await googleCalendar.obtenerInfoDelUsuario(tokens);

        const connection = await pool.getConnection();
        await connection.query(
            'INSERT INTO google_tokens (usuarioId, accessToken, refreshToken) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE accessToken=?, refreshToken=?',
            [userId, tokens.access_token, tokens.refresh_token || '', tokens.access_token, tokens.refresh_token || '']
        );
        connection.release();

        console.log(`✓ Usuario ${userId} autenticado - Email: ${userInfo.email}`);
        const origin = req.get('origin') || req.get('referer')?.split('?')[0] || 'http://localhost:5175';
        res.redirect(`${origin}/?google_auth=success&email=${encodeURIComponent(userInfo.email)}&name=${encodeURIComponent(userInfo.name)}`);
    } catch (error) {
        console.error('Error en callback:', error);
        const origin = req.get('origin') || req.get('referer')?.split('?')[0] || 'http://localhost:5175';
        res.redirect(`${origin}/?google_auth=error&message=${encodeURIComponent(error instanceof Error ? error.message : 'Error desconocido')}`);
    }
});

app.post('/api/google/sync-cita', async (req, res) => {
    try {
        const { citaId, cita } = req.body;
        const usuarioId = req.user.id;
        if (!cita) {
            return res.status(400).json({ error: 'Datos incompletos' });
        }

        // Verificar si el usuario tiene credenciales en memoria, si no, cargar de BD
        try {
            googleCalendar.getUserCredentials(usuarioId);
        } catch {
            console.warn(`⚠️ Credenciales no en memoria. Cargando desde BD para: ${usuarioId}`);
            const loaded = await googleCalendar.loadSingleUserTokenFromDB(pool, usuarioId);
            if (!loaded) {
                return res.status(401).json({ error: 'No autenticado con Google Calendar. Por favor, conecta tu cuenta primero.' });
            }
            // Intentar refrescar el token después de cargarlo
            try {
                console.log(`⏳ Refrescando token para: ${usuarioId}`);
                await googleCalendar.refreshAccessToken(usuarioId, pool);
                console.log(`✓ Token refrescado exitosamente para: ${usuarioId}`);
            } catch (refreshError) {
                console.warn(`⚠️ No se pudo refrescar el token: ${refreshError.message}`);
                // Continuamos de todos modos
            }
        }

        let evento;
        try {
            evento = await googleCalendar.crearEventoEnCalendario(usuarioId, cita);
        } catch (error) {
            // Si falla por permisos, intentar refrescar token
            if (error.code === 403 || error.message?.includes('Insufficient Permission')) {
                console.warn(`⚠️ Token expirado para ${usuarioId}. Intentando refrescar...`);
                try {
                    await googleCalendar.refreshAccessToken(usuarioId, pool);
                    // Reintentar con el token refrescado
                    evento = await googleCalendar.crearEventoEnCalendario(usuarioId, cita);
                } catch (refreshError) {
                    return res.status(401).json({ error: 'No se pudo refrescar la autenticación. Por favor, desconéctate y vuelve a autenticarte.' });
                }
            } else {
                throw error;
            }
        }

        const connection = await pool.getConnection();
        await connection.query('UPDATE citas SET googleEventId=? WHERE id=? AND usuarioId=?', [evento.id, citaId, usuarioId]);
        connection.release();

        res.status(201).json({ message: 'Cita sincronizada a Google Calendar', googleEventId: evento.id });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: error.message });
    }
});

app.put('/api/google/sync-cita/:id', async (req, res) => {
    res.json({ message: 'Cita actualizada en Google Calendar' });
});

app.delete('/api/google/sync-cita/:id', async (req, res) => {
    try {
        const { googleEventId } = req.body;
        const usuarioId = req.user.id;
        if (!googleEventId) {
            return res.status(400).json({ error: 'Datos incompletos' });
        }

        try {
            await googleCalendar.eliminarEventoEnCalendario(usuarioId, googleEventId);
        } catch (error) {
            // Si falla por permisos, intentar refrescar token
            if (error.code === 403 || error.message?.includes('Insufficient Permission')) {
                console.warn(`⚠️ Token expirado para ${usuarioId}. Intentando refrescar...`);
                try {
                    await googleCalendar.refreshAccessToken(usuarioId, pool);
                    // Reintentar con el token refrescado
                    await googleCalendar.eliminarEventoEnCalendario(usuarioId, googleEventId);
                } catch (refreshError) {
                    return res.status(401).json({ error: 'No se pudo refrescar la autenticación. Por favor, desconéctate y vuelve a autenticarte.' });
                }
            } else {
                throw error;
            }
        }

        res.json({ message: 'Cita eliminada de Google Calendar' });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/google/eventos', async (req, res) => {
    try {
        const { timeMin, timeMax } = req.query;
        const usuarioId = req.user.id;

        const eventos = await googleCalendar.obtenerEventosDelCalendario(
            usuarioId,
            timeMin || new Date().toISOString(),
            timeMax || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
        );

        res.json(eventos);
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/google/check-auth', async (req, res) => {
    try {
        const usuarioId = req.user.id;
        console.log(`\n🔍 Verificando autenticación de Google para: ${usuarioId}`);

        try {
            // Primero intentar obtener credenciales de memoria
            googleCalendar.getUserCredentials(usuarioId);
            console.log(`✓ Credenciales encontradas en memoria para: ${usuarioId}`);
            res.json({ autenticado: true, usuario: usuarioId });
        } catch (error) {
            const errorMsg = error instanceof Error ? error.message : String(error);
            console.warn(`⚠️ Credenciales no encontradas en memoria para: ${usuarioId}. Error: ${errorMsg}`);
            console.log(`⏳ Intentando cargar desde BD...`);
            
            // Si no está en memoria, intentar cargar desde BD
            const loaded = await googleCalendar.loadSingleUserTokenFromDB(pool, usuarioId);
            
            if (loaded) {
                console.log(`✓ Credenciales cargadas desde BD para: ${usuarioId}`);
                // Intentar refrescar el token para asegurar que es válido
                try {
                    console.log(`⏳ Refrescando token para: ${usuarioId}`);
                    await googleCalendar.refreshAccessToken(usuarioId, pool);
                    console.log(`✓ Token refrescado exitosamente para: ${usuarioId}`);
                } catch (refreshError) {
                    const refreshErrorMsg = refreshError instanceof Error ? refreshError.message : String(refreshError);
                    console.warn(`⚠️ No se pudo refrescar el token (podría estar expirado): ${refreshErrorMsg}`);
                    // Seguimos adelante de todos modos, el token podría seguir siendo válido
                }
                res.json({ autenticado: true, usuario: usuarioId });
            } else {
                console.log(`✗ No hay credenciales almacenadas para: ${usuarioId}`);
                res.json({ autenticado: false, usuario: usuarioId });
            }
        }
    } catch (error) {
        const errorMsg = error instanceof Error ? error.message : String(error);
        console.error('Error en check-auth:', error);
        res.status(500).json({ error: errorMsg, autenticado: false });
    }
});

app.post('/api/google/disconnect', async (req, res) => {
    try {
        const usuarioId = req.user.id;

        await googleCalendar.revokeUserCredentials(usuarioId, pool);
        res.json({ success: true, message: 'Desconectado de Google Calendar' });
    } catch (error) {
        console.error('Error al desconectar de Google Calendar:', error);
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/google/importar-eventos', async (req, res) => {
    try {
        const usuarioId = req.user.id;

        // Verificar si el usuario tiene credenciales en memoria, si no, cargar de BD
        try {
            googleCalendar.getUserCredentials(usuarioId);
        } catch {
            console.warn(`⚠️ Credenciales no en memoria. Cargando desde BD para: ${usuarioId}`);
            const loaded = await googleCalendar.loadSingleUserTokenFromDB(pool, usuarioId);
            if (!loaded) {
                return res.status(401).json({ error: 'No autenticado con Google Calendar. Por favor, conecta tu cuenta primero.' });
            }
            // Intentar refrescar el token después de cargarlo
            try {
                console.log(`⏳ Refrescando token para: ${usuarioId}`);
                await googleCalendar.refreshAccessToken(usuarioId, pool);
                console.log(`✓ Token refrescado exitosamente para: ${usuarioId}`);
            } catch (refreshError) {
                console.warn(`⚠️ No se pudo refrescar el token: ${refreshError.message}`);
                // Continuamos de todos modos
            }
        }

        // Traer eventos desde el 1 de enero del año actual hasta fin del mes actual
        const hoy = new Date();
        const fechaInicio = new Date(hoy.getFullYear(), 0, 1);
        const fechaFin = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0, 23, 59, 59);
        const timeMin = fechaInicio.toISOString();
        const timeMax = fechaFin.toISOString();

        let eventos;
        try {
            eventos = await googleCalendar.obtenerEventosDelCalendario(usuarioId, timeMin, timeMax);
        } catch (error) {
            // Si falla por permisos, intentar refrescar token
            if (error.code === 403 || error.message?.includes('Insufficient Permission')) {
                console.warn(`⚠️ Token expirado para ${usuarioId}. Intentando refrescar...`);
                try {
                    await googleCalendar.refreshAccessToken(usuarioId, pool);
                    // Reintentar con el token refrescado
                    eventos = await googleCalendar.obtenerEventosDelCalendario(usuarioId, timeMin, timeMax);
                } catch (refreshError) {
                    return res.status(401).json({ error: 'No se pudo refrescar la autenticación. Por favor, desconéctate y vuelve a autenticarte.' });
                }
            } else {
                throw error;
            }
        }

        const connection = await pool.getConnection();

        // Obtener todas las tarifas disponibles (con nombre, precio y duración)
        const [tarifas] = await connection.query('SELECT nombre, precio, duracion FROM tarifas');
        const tarifaDefault = tarifas && tarifas.length > 0 ? tarifas[0] : { nombre: 'Sesión', precio: 0, duracion: 60 };
        
        const citasImportadas = [];

        for (const evento of eventos) {
            try {
                // Filtrar solo eventos de exactamente 1 hora
                const inicioEvento = new Date(evento.start?.dateTime || evento.start?.date);
                const finEvento = new Date(evento.end?.dateTime || evento.end?.date);
                const duracionMin = (finEvento - inicioEvento) / (1000 * 60);
                if (duracionMin !== 60) {
                    console.log(`[IMPORT] Saltado por duración (${duracionMin}min): ${evento.summary}`);
                    continue;
                }

                const citaId = evento.extendedProperties?.private?.citaId;
                let existe = false;

                // Primero intenta buscar por googleEventId + usuarioId (más preciso)
                const [resultGoogle] = await connection.query('SELECT id FROM citas WHERE googleEventId = ? AND usuarioId = ?', [evento.id, usuarioId]);
                if (resultGoogle && resultGoogle.length > 0) {
                    existe = true;
                    console.log(`[IMPORT] Ya existe (googleEventId): ${evento.summary}`);
                } else if (citaId) {
                    // Solo si no encuentra por googleEventId, intenta por citaId del mismo usuario
                    const [resultCita] = await connection.query('SELECT id FROM citas WHERE id = ? AND usuarioId = ?', [citaId, usuarioId]);
                    existe = resultCita && resultCita.length > 0;
                    if (existe) console.log(`[IMPORT] Ya existe (citaId): ${evento.summary}`);
                }

                if (!existe) {
                    const fechaHoraFormato = googleCalendar.extractFechaFromGoogleEvent(evento);
                    
                    const description = evento.description || '';
                    const location = evento.location || '';
                    // Detectar si es online o presencial únicamente por la carpeta de Google Calendar
                    const calendarNameLower = (evento._calendarName || '').toLowerCase().trim();
                    const ubicacion = calendarNameLower === 'online' ? 'Online' : 'Presencial';

                    // Extraer tarifa de la descripción
                    let tarifaBuscada = tarifaDefault.nombre;
                    
                    // 1. Primero intentar buscar formato "Tarifa: ..."
                    let tarifaMatch = description.match(/Tarifa:\s*([^\n]+)/i);
                    if (tarifaMatch) {
                        tarifaBuscada = tarifaMatch[1].trim();
                    } else {
                        // 2. Buscar dinámicamente cualquier tarifa de la BD en la descripción
                        for (const tarifa of tarifas) {
                            // Extraer palabras clave de la tarifa (palabras > 3 caracteres)
                            const palabrasClave = tarifa.nombre
                                .toLowerCase()
                                .split(/\s+/)
                                .filter(p => p.length > 3);
                            
                            // Buscar si alguna palabra clave está en la descripción
                            if (palabrasClave.some(palabra => description.toLowerCase().includes(palabra))) {
                                tarifaBuscada = tarifa.nombre;
                                break;
                            }
                        }
                        
                        // 3. Si tampoco encuentra, buscar patrones fallback
                        if (tarifaBuscada === tarifaDefault.nombre) {
                            const sessionPatterns = [
                                /Sesión\s+(?:Individual|en\s+Pareja|Grupal)/i,
                                /Terapia\s+Familiar/i,
                                /Individual/i,
                                /Pareja|en\s+pareja/i,
                                /Familiar|Familia/i,
                                /Grupal/i
                            ];
                            
                            for (const pattern of sessionPatterns) {
                                tarifaMatch = description.match(pattern);
                                if (tarifaMatch) {
                                    tarifaBuscada = tarifaMatch[0].trim();
                                    break;
                                }
                            }
                        }
                    }
                    
                    // Buscar tarifa similar en la BD
                    const tarifa = await encontrarTarifa(connection, tarifaBuscada, tarifaDefault);
                    
                    // Limpiar descripción: remover línea de Tarifa
                    const notasLimpias = description.replace(/Tarifa:\s*([^\n]+)\n?/i, '').trim();
                    const identificadorLimpio = limpiarIdentificador(evento.summary);

                    const tituloLower = (evento.summary || '').toLowerCase();
                    let metodoPagoImport = null; // sin cobrar
                    if (/\bp\s*e\b/.test(tituloLower)) metodoPagoImport = 'efectivo';
                    else if (/\bp\s*t\b/.test(tituloLower)) metodoPagoImport = 'tarjeta';

                    const [result] = await connection.query(
                        'INSERT INTO citas (usuarioId, identificador, tarifa, precio, duracion, ubicacion, sede, notas, fechaHora, estado, googleEventId, metodoPago) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                        [
                            usuarioId,
                            identificadorLimpio,
                            tarifa.nombre,
                            tarifa.precio,
                            tarifa.duracion,
                            ubicacion,
                            location || 'N/A',
                            notasLimpias,
                            fechaHoraFormato,
                            'pendiente',
                            evento.id,
                            metodoPagoImport
                        ]
                    );
                    
                    citasImportadas.push({ id: result.insertId, summary: asegurarPrefijoCita(identificadorLimpio), fecha: fechaHoraFormato, ubicacion });
                    console.log(`✓ Evento importado: ${asegurarPrefijoCita(identificadorLimpio)} (${ubicacion} - ${tarifa.nombre})`);
                }
            } catch (eventError) {
                console.warn('Error importando evento:', eventError.message);
            }
        }

        connection.release();
        res.json({ 
            citasImportadas, 
            total: citasImportadas.length,
            totalEncontrados: eventos.length,
            mensaje: citasImportadas.length === 0 && eventos.length > 0 
                ? `Se encontraron ${eventos.length} eventos en Google Calendar, pero ya estaban importados.`
                : citasImportadas.length > 0
                ? `Se importaron ${citasImportadas.length} citas nuevas`
                : 'No se encontraron eventos en Google Calendar'
        });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/google/sincronizar-cambios', async (req, res) => {
    try {
        const usuarioId = req.user.id;

        // Traer eventos desde el 1 de enero del año actual hasta fin del mes actual
        const hoy = new Date();
        const fechaInicio = new Date(hoy.getFullYear(), 0, 1);
        const fechaFin = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0, 23, 59, 59);
        const timeMin = fechaInicio.toISOString();
        const timeMax = fechaFin.toISOString();

        let eventos;
        try {
            eventos = await googleCalendar.obtenerEventosDelCalendario(usuarioId, timeMin, timeMax);
        } catch (error) {
            // Si falla por permisos, intentar refrescar token
            if (error.code === 403 || error.message?.includes('Insufficient Permission')) {
                console.warn(`⚠️ Token expirado para ${usuarioId}. Intentando refrescar...`);
                try {
                    await googleCalendar.refreshAccessToken(usuarioId, pool);
                    // Reintentar con el token refrescado
                    eventos = await googleCalendar.obtenerEventosDelCalendario(usuarioId, timeMin, timeMax);
                } catch (refreshError) {
                    return res.status(401).json({ error: 'No se pudo refrescar la autenticación. Por favor, desconéctate y vuelve a autenticarte.' });
                }
            } else {
                throw error;
            }
        }

        // Protección: si Google no devuelve ningún evento, no borramos nada.
        // Es más probable un fallo (cuenta o calendario equivocado) que una agenda
        // totalmente vacía desde el 1 de enero.
        if (eventos.length === 0) {
            return res.json({ cambiosActualizados: 0, citasEliminadas: 0 });
        }

        const connection = await pool.getConnection();
        
        // Obtener tarifas por defecto
        const [tarifas] = await connection.query('SELECT nombre, precio, duracion FROM tarifas LIMIT 1');
        const tarifaDefault = tarifas && tarifas.length > 0 ? tarifas[0] : { nombre: 'Sesión', precio: 0, duracion: 60 };
        
        let cambiosActualizados = 0;
        let citasEliminadas = 0;

        const eventosIds = eventos.map(e => e.id);
        // Solo podemos dar por borrada en Google una cita que esté dentro del rango
        // que le hemos pedido. Lo que queda fuera no lo hemos mirado, así que no se toca.
        const [citasEnBD] = await connection.query(
            `SELECT id, googleEventId, estado FROM citas
             WHERE usuarioId = ? AND googleEventId IS NOT NULL
               AND fechaHora BETWEEN ? AND ?`,
            [usuarioId, fechaLocalToMySQL(fechaInicio), fechaLocalToMySQL(fechaFin)]
        );

        // Eliminar las citas del rango que ya no están en Google Calendar
        for (const cita of citasEnBD) {
            if (!eventosIds.includes(cita.googleEventId)) {
                await connection.query('DELETE FROM citas WHERE id = ?', [cita.id]);
                citasEliminadas++;
            }
        }

        for (const evento of eventos) {
            try {
                const [existing] = await connection.query(
                    'SELECT id FROM citas WHERE googleEventId = ? AND usuarioId = ?',
                    [evento.id, usuarioId]
                );

                if (existing && existing.length > 0) {
                    const fechaHoraFormato = googleCalendar.extractFechaFromGoogleEvent(evento);

                    // Solo actualizar fecha y ubicación, sin tocar tarifa ni identificador
                    const calendarNameLower = (evento._calendarName || '').toLowerCase().trim();
                    const ubicacion = calendarNameLower === 'online' ? 'Online' : 'Presencial';

                    // Ni el estado ni el cobro se tocan: los decide la usuaria en la app.
                    // Antes se podían resucitar canceladas o deshacer un cobro según el título del evento.
                    await connection.query(
                        'UPDATE citas SET ubicacion = ?, fechaHora = ? WHERE googleEventId = ? AND usuarioId = ?',
                        [ubicacion, fechaHoraFormato, evento.id, usuarioId]
                    );

                    cambiosActualizados++;
                }
            } catch (eventError) {
                console.warn('Error sincronizando evento:', eventError.message);
            }
        }

        connection.release();
        res.json({ cambiosActualizados, citasEliminadas });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: error.message });
    }
});

// ============= GASTOS =============

app.get('/api/gastos', async (req, res) => {
    try {
        // Antes, sin ?usuarioId= devolvía los gastos de todas las usuarias
        const connection = await pool.getConnection();
        const [gastos] = await connection.query(
            'SELECT *, DATE_FORMAT(fecha, "%Y-%m-%d") as fecha FROM gastos WHERE usuarioId = ? ORDER BY fecha DESC',
            [req.user.id]
        );
        connection.release();
        res.json(gastos);
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/gastos', async (req, res) => {
    try {
        const { concepto, monto, metodoPago, fecha, notas, nif, iva, irpf } = req.body;
        const usuarioId = req.user.id;
        if (!concepto || !monto || !fecha) {
            return res.status(400).json({ error: 'concepto, monto y fecha son requeridos' });
        }

        const connection = await pool.getConnection();
        const [result] = await connection.query(
            'INSERT INTO gastos (usuarioId, concepto, monto, metodoPago, fecha, notas, nif, iva, irpf) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [usuarioId, concepto, monto, metodoPago || 'efectivo', fecha, notas || '', nif || null, iva || 0, irpf || 0]
        );
        
        connection.release();
        res.status(201).json({ message: 'Gasto creado exitosamente', id: result.insertId });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: error.message });
    }
});

app.put('/api/gastos/:id', async (req, res) => {
    try {
        const { concepto, monto, metodoPago, fecha, notas, nif, iva, irpf } = req.body;
        const connection = await pool.getConnection();

        const [result] = await connection.query(
            'UPDATE gastos SET concepto = ?, monto = ?, metodoPago = ?, fecha = ?, notas = ?, nif = ?, iva = ?, irpf = ? WHERE id = ? AND usuarioId = ?',
            [concepto, monto, metodoPago || 'efectivo', fecha, notas || '', nif || null, iva || 0, irpf || 0, req.params.id, req.user.id]
        );
        connection.release();
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Gasto no encontrado' });
        }
        res.json({ message: 'Gasto actualizado exitosamente' });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: error.message });
    }
});

app.delete('/api/gastos/:id', async (req, res) => {
    try {
        const connection = await pool.getConnection();
        const [result] = await connection.query(
            'DELETE FROM gastos WHERE id = ? AND usuarioId = ?',
            [req.params.id, req.user.id]
        );
        connection.release();
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Gasto no encontrado' });
        }
        res.json({ message: 'Gasto eliminado exitosamente' });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: error.message });
    }
});

async function runMigrations() {
    const connection = await pool.getConnection();
    try {
        // Tabla de usuarios (login). IF NOT EXISTS: en bases de datos ya creadas se añade sola.
        await connection.query(`CREATE TABLE IF NOT EXISTS usuarios (
              id VARCHAR(255) PRIMARY KEY,
              nombre VARCHAR(255) NOT NULL,
              email VARCHAR(255) NOT NULL UNIQUE,
              sede VARCHAR(255) DEFAULT NULL,
              passwordHash VARCHAR(255) NOT NULL,
              createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);

        // Cobro de las citas (#12): metodoPago pasa a admitir NULL (= sin cobrar).
        // Tiene que ejecutarse UNA sola vez: si se repitiera, borraría los cobros
        // anticipados de citas futuras. Sin herramienta de migraciones (issue #21),
        // usamos el valor por defecto de la columna como marca: si aún no es NULL,
        // la base de datos es antigua. El ALTER va al final, así si algo falla
        // antes, la migración se reintenta en el siguiente arranque.
        const [colPago] = await connection.query(
            `SELECT COLUMN_DEFAULT FROM INFORMATION_SCHEMA.COLUMNS
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'citas' AND COLUMN_NAME = 'metodoPago'`
        );
        if (colPago.length > 0 && colPago[0].COLUMN_DEFAULT !== null) {
            const [sinPagar] = await connection.query(
                "UPDATE citas SET metodoPago = NULL WHERE metodoPago = 'sin pagar' OR metodoPago = ''"
            );
            // Una cita futura no puede estar cobrada todavía: su método era el valor por defecto
            const [futuras] = await connection.query(
                'UPDATE citas SET metodoPago = NULL WHERE fechaHora > NOW() AND metodoPago IS NOT NULL'
            );
            await connection.query('ALTER TABLE citas MODIFY metodoPago VARCHAR(50) NULL DEFAULT NULL');
            console.log(`✓ Migración #12: ${sinPagar.affectedRows} cita(s) 'sin pagar' y ${futuras.affectedRows} futura(s) pasan a sin cobrar`);
        }

        const migraciones = [
            { col: 'nif',  sql: 'ALTER TABLE gastos ADD COLUMN nif VARCHAR(20) DEFAULT NULL' },
            { col: 'iva',  sql: 'ALTER TABLE gastos ADD COLUMN iva DECIMAL(5,2) DEFAULT 0' },
            { col: 'irpf', sql: 'ALTER TABLE gastos ADD COLUMN irpf DECIMAL(5,2) DEFAULT 0' },
        ];
        const [cols] = await connection.query(`SHOW COLUMNS FROM gastos`);
        const existentes = cols.map(c => c.Field);
        for (const m of migraciones) {
            if (!existentes.includes(m.col)) {
                await connection.query(m.sql);
                console.log(`✓ Migración: columna '${m.col}' añadida a gastos`);
            }
        }
    } catch (e) {
        console.warn('Error en migración:', e.message);
    } finally {
        connection.release();
    }
}

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`\n✓ Servidor corriendo en puerto ${PORT}`);
    console.log('✓ Base de datos: gestor_citas');
    runMigrations();
    
    if (!googleConfigurado) {
        console.log('ℹ️ Google Calendar no configurado: la app funciona sin sincronización\n');
        return;
    }

    // Load Google Calendar tokens from database asincronously
    (async () => {
        try {
            console.log('⏳ Cargando tokens de Google Calendar desde BD...');
            const connection = await pool.getConnection();
            const [tokens] = await connection.query('SELECT usuarioId, accessToken, refreshToken FROM google_tokens');
            connection.release();
            
            let count = 0;
            for (const token of tokens) {
                try {
                    googleCalendar.setUserCredentials(token.usuarioId, {
                        access_token: token.accessToken,
                        refresh_token: token.refreshToken || ''
                    });
                    count++;
                } catch (tokenError) {
                    console.warn(`⚠️ Error cargando token para ${token.usuarioId}:`, tokenError.message);
                }
            }
            console.log(`✓ Cargados tokens de Google Calendar para ${count} usuario(s)`);
            console.log(`✓ Tokens cargados: ${count} usuario(s)\n`);
        } catch (error) {
            console.error('Error al cargar tokens:', error.message);
        }
    })();
});
