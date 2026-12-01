// Autenticación: contraseñas con scrypt y sesión con un JWT dentro de una cookie httpOnly.
const crypto = require('crypto');
const { promisify } = require('util');
const jwt = require('jsonwebtoken');

const scrypt = promisify(crypto.scrypt);
const LONGITUD_HASH = 64;
const NOMBRE_COOKIE = 'token';
const DURACION_SESION_MS = 7 * 24 * 60 * 60 * 1000; // 7 días

// ---------- Contraseñas ----------

// Devuelve "salt:hash" en hexadecimal. La salt es aleatoria por usuario, así dos
// personas con la misma contraseña tienen hashes distintos.
async function hashearPassword(password) {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = await scrypt(password, salt, LONGITUD_HASH);
    return `${salt}:${hash.toString('hex')}`;
}

// Compara en tiempo constante (timingSafeEqual): tarda lo mismo acierte o falle,
// así no se puede deducir nada midiendo el tiempo de respuesta.
async function verificarPassword(password, guardado) {
    const [salt, hashHex] = String(guardado || '').split(':');
    if (!salt || !hashHex) return false;
    const hashGuardado = Buffer.from(hashHex, 'hex');
    if (hashGuardado.length !== LONGITUD_HASH) return false;
    const hash = await scrypt(password, salt, LONGITUD_HASH);
    return crypto.timingSafeEqual(hash, hashGuardado);
}

// Hash de una contraseña que nadie conoce. Se usa cuando el email no existe, para
// hacer el mismo trabajo que con un email real y no revelar qué emails están registrados.
const HASH_FALSO = (() => {
    const salt = crypto.randomBytes(16).toString('hex');
    return `${salt}:${crypto.scryptSync(crypto.randomBytes(16), salt, LONGITUD_HASH).toString('hex')}`;
})();

// ---------- Tokens (JWT) ----------

// Clave con la que se firman los tokens. Si no está en el .env se genera una aleatoria:
// funciona, pero las sesiones se pierden cada vez que se reinicia el servidor.
let secreto = null;
function obtenerSecreto() {
    if (!secreto) {
        secreto = process.env.JWT_SECRET;
        if (!secreto) {
            secreto = crypto.randomBytes(32).toString('hex');
            console.warn('⚠️ JWT_SECRET no definido: se usa uno aleatorio (las sesiones se perderán al reiniciar)');
        }
    }
    return secreto;
}

function firmarToken(usuario) {
    // Solo guardamos el id: el token lo puede leer cualquiera (está firmado, no cifrado)
    return jwt.sign({ id: usuario.id }, obtenerSecreto(), { algorithm: 'HS256', expiresIn: '7d' });
}

// ---------- Cookie de sesión ----------

const opcionesCookie = {
    httpOnly: true,  // el JavaScript del navegador no puede leerla (protege contra XSS)
    sameSite: 'lax', // no se envía en peticiones iniciadas por otras webs (protege contra CSRF)
    secure: process.env.NODE_ENV === 'production', // en producción, solo por HTTPS
};

function ponerCookieSesion(res, usuario) {
    res.cookie(NOMBRE_COOKIE, firmarToken(usuario), { ...opcionesCookie, maxAge: DURACION_SESION_MS });
}

function borrarCookieSesion(res) {
    res.clearCookie(NOMBRE_COOKIE, opcionesCookie);
}

// Middleware: si la petición trae un token válido, deja el usuario en req.user.
// No bloquea nada; solo identifica. Bloquear será trabajo de requireAuth (PR 2).
function leerUsuario(req, res, next) {
    const token = req.cookies?.[NOMBRE_COOKIE];
    if (token) {
        try {
            // algorithms fijo: no aceptamos tokens firmados con otro algoritmo
            const datos = jwt.verify(token, obtenerSecreto(), { algorithms: ['HS256'] });
            req.user = { id: datos.id };
        } catch {
            // Token caducado o manipulado: se trata como si no hubiera sesión
        }
    }
    next();
}

// Middleware: corta la petición con 401 si no hay sesión válida
function requireAuth(req, res, next) {
    if (!req.user) {
        return res.status(401).json({ error: 'No has iniciado sesión' });
    }
    next();
}

module.exports = {
    hashearPassword,
    verificarPassword,
    HASH_FALSO,
    ponerCookieSesion,
    borrarCookieSesion,
    leerUsuario,
    requireAuth,
};
