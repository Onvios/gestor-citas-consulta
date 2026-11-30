const { google } = require('googleapis');
const { OAuth2 } = google.auth;

// Configuración del OAuth2
const oauth2Client = new OAuth2(
    process.env.GOOGLE_CLIENT_ID || 'YOUR_CLIENT_ID',
    process.env.GOOGLE_CLIENT_SECRET || 'YOUR_CLIENT_SECRET',
    process.env.GOOGLE_REDIRECT_URI || 'http://localhost:5000/api/google/callback'
);

// Almacenar tokens de autenticación (en producción, guardar en base de datos)
const userTokens = new Map();

/**
 * Convertir fecha a formato ISO sin conversión UTC
 * "2026-05-04 14:00:00" -> "2026-05-04T14:00:00"
 */
function convertToISO(fechaStr) {
    if (!fechaStr) return new Date().toISOString();
    return fechaStr.replace(' ', 'T').substring(0, 19);
}

/**
 * Extraer fecha/hora de evento de Google Calendar sin pasar por Date.toISOString()
 */
function extractFechaFromGoogleEvent(googleEvent) {
    try {
        let dateTime = googleEvent.start?.dateTime || googleEvent.start?.date;
        if (!dateTime) return new Date().toISOString().substring(0, 19).replace('T', ' ');
        
        // Si es solo fecha (all-day event): "2026-05-04" -> "2026-05-04 00:00:00"
        if (dateTime.length === 10) {
            return `${dateTime} 00:00:00`;
        }
        
        // Si es datetime: "2026-05-04T14:00:00" o "2026-05-04T14:00:00.000Z" o "2026-05-04T14:00:00+02:00"
        // Extraer solo YYYY-MM-DD HH:MM:SS
        const match = dateTime.match(/(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}:\d{2})/);
        if (match) {
            return `${match[1]} ${match[2]}`;
        }
        
        return dateTime.substring(0, 19).replace('T', ' ');
    } catch (error) {
        console.warn('Error extrayendo fecha de evento:', error);
        return new Date().toISOString().substring(0, 19).replace('T', ' ');
    }
}

/**
 * Obtener URL de autorización
 */
function getAuthUrl() {
    const scopes = [
        'https://www.googleapis.com/auth/calendar',
        'https://www.googleapis.com/auth/userinfo.email',
        'https://www.googleapis.com/auth/userinfo.profile',
    ];

    const authUrl = oauth2Client.generateAuthUrl({
        access_type: 'offline',
        scope: scopes,
        prompt: 'consent',
    });

    return authUrl;
}

/**
 * Intercambiar código de autorización por tokens
 */
async function exchangeCodeForTokens(code) {
    try {
        const { tokens } = await oauth2Client.getToken(code);
        return tokens;
    } catch (error) {
        console.error('Error al intercambiar código por tokens:', error);
        throw error;
    }
}

/**
 * Establecer credenciales para un usuario
 */
function setUserCredentials(userId, tokens) {
    userTokens.set(userId, tokens);
    oauth2Client.setCredentials(tokens);
}

/**
 * Obtener credenciales de un usuario
 */
function getUserCredentials(userId) {
    const tokens = userTokens.get(userId);
    if (!tokens) {
        throw new Error(`No hay tokens de autenticación para el usuario: ${userId}`);
    }
    oauth2Client.setCredentials(tokens);
    return tokens;
}

/**
 * Refrescar el access token usando el refresh token
 */
async function refreshAccessToken(userId, pool) {
    try {
        const tokens = userTokens.get(userId);
        if (!tokens || !tokens.refresh_token) {
            throw new Error(`No hay refresh token para el usuario: ${userId}`);
        }

        oauth2Client.setCredentials(tokens);
        const { credentials } = await oauth2Client.refreshAccessToken();
        
        // Actualizar tokens en memoria
        userTokens.set(userId, credentials);
        
        // Actualizar tokens en la BD si el pool está disponible
        if (pool) {
            try {
                const connection = await pool.getConnection();
                await connection.query(
                    'UPDATE google_tokens SET accessToken = ? WHERE usuarioId = ?',
                    [credentials.access_token, userId]
                );
                connection.release();
                console.log(`✓ Access token refrescado y actualizado en BD para ${userId}`);
            } catch (dbError) {
                console.warn(`⚠️ No se pudo actualizar BD con nuevo token: ${dbError.message}`);
            }
        } else {
            console.log(`✓ Access token refrescado para ${userId}`);
        }
        
        return credentials;
    } catch (error) {
        console.error(`Error refrescando token para ${userId}:`, error.message);
        throw error;
    }
}

/**
 * Revocar credenciales de un usuario
 */
async function revokeUserCredentials(userId, pool) {
    try {
        const tokens = userTokens.get(userId);
        
        if (tokens && tokens.access_token) {
            try {
                // Revocar el token con Google
                await oauth2Client.revokeCredentials();
                console.log(`✓ Token revocado para el usuario: ${userId}`);
            } catch (error) {
                console.warn(`⚠️ No se pudo revocar el token con Google:`, error.message);
            }
        }
        
        // Eliminar del Map en memoria
        userTokens.delete(userId);
        
        // Eliminar de la base de datos
        if (pool) {
            try {
                const connection = await pool.getConnection();
                await connection.query('DELETE FROM google_tokens WHERE usuarioId = ?', [userId]);
                connection.release();
                console.log(`✓ Tokens de Google eliminados de la BD para: ${userId}`);
            } catch (error) {
                console.warn(`⚠️ Error al eliminar tokens de la BD:`, error.message);
            }
        }
        
        return true;
    } catch (error) {
        console.error('Error al revocar credenciales:', error);
        throw error;
    }
}

/**
 * Crear un evento en Google Calendar
 */
async function crearEventoEnCalendario(userId, cita) {
    try {
        getUserCredentials(userId);

        const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

        const start = convertToISO(cita.fechaHora);
        const startDate = new Date(cita.fechaHora.replace(' ', 'T'));
        const endDate = new Date(startDate.getTime() + cita.duracion * 60000);
        const end = `${endDate.getFullYear()}-${String(endDate.getMonth() + 1).padStart(2, '0')}-${String(endDate.getDate()).padStart(2, '0')}T${String(endDate.getHours()).padStart(2, '0')}:${String(endDate.getMinutes()).padStart(2, '0')}:${String(endDate.getSeconds()).padStart(2, '0')}`;

        const evento = {
            summary: `Cita - ${cita.identificador}`,
            description: `Tarifa: ${cita.tarifa}\nUbicación: ${cita.ubicacion}\nNotas: ${cita.notas || 'Sin notas'}`,
            start: {
                dateTime: start,
                timeZone: 'Europe/Madrid',
            },
            end: {
                dateTime: end,
                timeZone: 'Europe/Madrid',
            },
            location: cita.ubicacion,
            reminders: {
                useDefault: false,
                overrides: []
            },
            extendedProperties: {
                private: {
                    citaId: cita.id.toString(),
                    estado: cita.estado,
                    precio: cita.precio.toString(),
                }
            }
        };

        const response = await calendar.events.insert({
            calendarId: 'primary',
            resource: evento,
        });

        console.log(`✓ Evento creado en Google Calendar: ${response.data.id}`);
        return response.data;
    } catch (error) {
        console.error('Error al crear evento en Google Calendar:', error);
        throw error;
    }
}

/**
 * Actualizar un evento en Google Calendar
 */
async function actualizarEventoEnCalendario(userId, googleEventId, cita) {
    try {
        getUserCredentials(userId);

        const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

        const start = convertToISO(cita.fechaHora);
        const startDate = new Date(cita.fechaHora.replace(' ', 'T'));
        const endDate = new Date(startDate.getTime() + cita.duracion * 60000);
        const end = `${endDate.getFullYear()}-${String(endDate.getMonth() + 1).padStart(2, '0')}-${String(endDate.getDate()).padStart(2, '0')}T${String(endDate.getHours()).padStart(2, '0')}:${String(endDate.getMinutes()).padStart(2, '0')}:${String(endDate.getSeconds()).padStart(2, '0')}`;
        
        const evento = {
            summary: `Cita - ${cita.identificador}`,
            description: `Tarifa: ${cita.tarifa}`,
            start: {
                dateTime: start,
                timeZone: 'Europe/Madrid',
            },
            end: {
                dateTime: end,
                timeZone: 'Europe/Madrid',
            },
            location: cita.ubicacion,
            reminders: {
                useDefault: false,
                overrides: []
            },
            extendedProperties: {
                private: {
                    citaId: cita.id.toString(),
                    estado: cita.estado,
                    precio: cita.precio.toString(),
                }
            }
        };

        const response = await calendar.events.patch({
            calendarId: 'primary',
            eventId: googleEventId,
            resource: evento,
        });

        console.log(`✓ Evento actualizado en Google Calendar: ${googleEventId}`);
        return response.data;
    } catch (error) {
        console.error('Error al actualizar evento en Google Calendar:', error);
        throw error;
    }
}

/**
 * Eliminar un evento en Google Calendar
 */
async function eliminarEventoEnCalendario(userId, googleEventId) {
    try {
        getUserCredentials(userId);

        const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

        await calendar.events.delete({
            calendarId: 'primary',
            eventId: googleEventId,
        });

        console.log(`✓ Evento eliminado de Google Calendar: ${googleEventId}`);
    } catch (error) {
        console.error('Error al eliminar evento en Google Calendar:', error);
        throw error;
    }
}

/**
 * Obtener eventos de Google Calendar
 */
async function obtenerEventosDelCalendario(userId, timeMin, timeMax) {
    try {
        getUserCredentials(userId);

        const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

        // Obtener todos los calendarios del usuario
        const calendarList = await calendar.calendarList.list();
        const calendarios = calendarList.data.items || [];

        // Traer eventos solo de los calendarios PRESENCIALES y ONLINE
        const calendariosPermitidos = ['presenciales', 'online'];
        const todosLosEventos = [];
        console.log('[CALENDAR] Calendarios encontrados:', calendarios.map(c => c.summary));
        for (const cal of calendarios) {
            const nombre = (cal.summary || '').toLowerCase().trim();
            if (!calendariosPermitidos.includes(nombre)) continue;
            console.log('[CALENDAR] Procesando calendario:', cal.summary, '| id:', cal.id);
            try {
                const response = await calendar.events.list({
                    calendarId: cal.id,
                    timeMin,
                    timeMax,
                    singleEvents: true,
                    orderBy: 'startTime',
                    maxResults: 2500,
                });
                const items = (response.data.items || []).map(e => ({ ...e, _calendarName: cal.summary }));
                console.log('[CALENDAR] Eventos obtenidos de', cal.summary, ':', items.length);
                todosLosEventos.push(...items);
            } catch (err) {
                console.error('[CALENDAR] Error en calendario', cal.summary, ':', err.message);
            }
        }

        return todosLosEventos;
    } catch (error) {
        console.error('Error al obtener eventos de Google Calendar:', error);
        throw error;
    }
}

/**
 * Decodificar JWT (fallback si People API falla)
 */
function decodeJWT(token) {
    try {
        const parts = token.split('.');
        if (parts.length !== 3) return null;
        
        const payload = Buffer.from(parts[1], 'base64').toString('utf-8');
        return JSON.parse(payload);
    } catch (error) {
        return null;
    }
}

/**
 * Obtener información del usuario (email, nombre, foto)
 */
async function obtenerInfoDelUsuario(tokens) {
    try {
        const tempOAuth2 = new OAuth2(
            process.env.GOOGLE_CLIENT_ID,
            process.env.GOOGLE_CLIENT_SECRET,
            process.env.GOOGLE_REDIRECT_URI
        );
        tempOAuth2.setCredentials(tokens);

        const people = google.people({ version: 'v1', auth: tempOAuth2 });
        const profile = await people.people.get({
            resourceName: 'people/me',
            personFields: 'emailAddresses,names,photos',
        });

        console.log('✓ Información obtenida desde People API');
        return {
            email: profile.data.emailAddresses?.[0]?.value || 'usuario@gmail.com',
            name: profile.data.names?.[0]?.displayName || 'Usuario',
            photo: profile.data.photos?.[0]?.url || null,
        };
    } catch (error) {
        console.warn('⚠️ Error usando People API:', error.message);
        console.log('📝 Nota: Habilita la People API en Google Cloud Console para obtener los datos reales');
        console.log('   Ve a: https://console.cloud.google.com/apis/library/people.googleapis.com');
        
        // Fallback: intentar obtener del id_token
        if (tokens.id_token) {
            const decoded = decodeJWT(tokens.id_token);
            if (decoded && decoded.email) {
                console.log('✓ Usando información del ID Token');
                return {
                    email: decoded.email,
                    name: decoded.name || 'Usuario',
                    photo: decoded.picture || null,
                };
            }
        }
        
        // Ultimo fallback: valores por defecto
        console.warn('⚠️ No se pudo obtener información del usuario');
        return {
            email: 'usuario@gmail.com',
            name: 'Usuario',
            photo: null,
        };
    }
}

/**
 * Cargar todos los tokens desde la BD (para persintencia entre reinicios)
 */
async function loadUserTokensFromDB(pool) {
    try {
        const connection = await pool.getConnection();
        const [rows] = await connection.query('SELECT usuarioId, accessToken, refreshToken FROM google_tokens');
        connection.release();

        for (const row of rows) {
            userTokens.set(row.usuarioId, {
                access_token: row.accessToken,
                refresh_token: row.refreshToken || '',
            });
        }

        console.log(`✓ Cargados tokens de Google Calendar para ${rows.length} usuario(s)`);
        return rows.length;
    } catch (error) {
        console.warn('⚠️ No se pudieron cargar tokens de la BD:', error.message);
        return 0;
    }
}

/**
 * Cargar credenciales de un usuario específico desde la BD
 */
async function loadSingleUserTokenFromDB(pool, userId) {
    try {
        const connection = await pool.getConnection();
        const [rows] = await connection.query('SELECT usuarioId, accessToken, refreshToken FROM google_tokens WHERE usuarioId = ?', [userId]);
        connection.release();

        if (rows && rows.length > 0) {
            const row = rows[0];
            userTokens.set(userId, {
                access_token: row.accessToken,
                refresh_token: row.refreshToken || '',
            });
            console.log(`✓ Token de Google Calendar cargado desde BD para: ${userId}`);
            return true;
        } else {
            console.warn(`⚠️ No se encontraron tokens en BD para el usuario: ${userId}`);
            return false;
        }
    } catch (error) {
        console.warn(`⚠️ Error cargando token de BD para ${userId}:`, error.message);
        return false;
    }
}

module.exports = {
    getAuthUrl,
    exchangeCodeForTokens,
    setUserCredentials,
    getUserCredentials,
    refreshAccessToken,
    revokeUserCredentials,
    crearEventoEnCalendario,
    actualizarEventoEnCalendario,
    eliminarEventoEnCalendario,
    obtenerEventosDelCalendario,
    obtenerInfoDelUsuario,
    loadUserTokensFromDB,
    loadSingleUserTokenFromDB,
    extractFechaFromGoogleEvent,
};
