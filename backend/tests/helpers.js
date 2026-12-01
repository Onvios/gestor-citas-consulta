// Funciones compartidas por los tests de la API.
// Los tests necesitan la app arrancada (docker compose up) y los usuarios de demo
// (docker compose exec backend node seed-usuarios.js). Se ejecutan con:
//   docker compose exec backend pnpm test
const assert = require('node:assert/strict');

const API = process.env.API_URL || 'http://localhost:5000/api';

// Inicia sesión y devuelve la cookie "token=..." para enviarla en las siguientes peticiones
async function iniciarSesion(email, password) {
    const res = await fetch(`${API}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
    });
    assert.equal(res.status, 200, `login de ${email}`);
    const cookie = res.headers.getSetCookie().find((c) => c.startsWith('token='));
    assert.ok(cookie, 'el login devuelve la cookie token');
    return cookie.split(';')[0];
}

// Devuelve una función para hacer peticiones "como" una usuaria (o sin sesión si cookie es null)
function clienteCon(cookie) {
    return (ruta, opciones = {}) =>
        fetch(`${API}${ruta}`, {
            ...opciones,
            headers: {
                'Content-Type': 'application/json',
                ...(cookie ? { Cookie: cookie } : {}),
                ...opciones.headers,
            },
        });
}

module.exports = { API, iniciarSesion, clienteCon };
