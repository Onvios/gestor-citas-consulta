// Tests de seguridad de la API: autenticación y aislamiento de datos entre usuarias.
//
// Necesitan la app arrancada y los usuarios de demo creados:
//   docker compose up
//   docker compose exec backend node seed-usuarios.js
// Ejecutar (dentro del contenedor, donde la API está en localhost:5000):
//   docker compose exec backend pnpm test
//
// Usan solo lo que trae Node (node:test, assert y fetch): no hace falta instalar nada.
const { test, before, after } = require('node:test');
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

let comoDemo;   // usuaria "centro"
let comoDemo2;  // usuaria "norte"
let idGastoDemo;

before(async () => {
    comoDemo = clienteCon(await iniciarSesion('demo@ejemplo.com', 'demo'));
    comoDemo2 = clienteCon(await iniciarSesion('demo2@ejemplo.com', 'demo2'));

    const res = await comoDemo('/gastos', {
        method: 'POST',
        body: JSON.stringify({ concepto: 'Test de seguridad', monto: 10, fecha: '2026-01-15' }),
    });
    assert.equal(res.status, 201);
    idGastoDemo = (await res.json()).id;
});

after(async () => {
    // Limpieza por si algún test falló antes de borrarlo
    if (idGastoDemo) await comoDemo(`/gastos/${idGastoDemo}`, { method: 'DELETE' });
});

test('sin sesión, las rutas de datos responden 401', async () => {
    const anonimo = clienteCon(null);
    for (const ruta of ['/citas', '/pacientes', '/gastos', '/tarifas']) {
        const res = await anonimo(ruta);
        assert.equal(res.status, 401, ruta);
    }
});

test('una contraseña incorrecta no inicia sesión', async () => {
    const res = await fetch(`${API}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'demo@ejemplo.com', password: 'incorrecta' }),
    });
    assert.equal(res.status, 401);
    assert.equal(res.headers.getSetCookie().length, 0, 'no se pone ninguna cookie');
});

test('cada usuaria solo ve sus propios gastos', async () => {
    const deDemo = await (await comoDemo('/gastos')).json();
    const deDemo2 = await (await comoDemo2('/gastos')).json();

    assert.ok(deDemo.some((g) => g.id === idGastoDemo), 'demo ve su gasto');
    assert.ok(!deDemo2.some((g) => g.id === idGastoDemo), 'demo2 no ve el gasto de demo');
    assert.ok(deDemo2.every((g) => g.usuarioId === 'norte'), 'demo2 solo recibe gastos suyos');
});

test('una usuaria no puede editar ni borrar el gasto de otra (404)', async () => {
    const editar = await comoDemo2(`/gastos/${idGastoDemo}`, {
        method: 'PUT',
        body: JSON.stringify({ concepto: 'Modificado por otra', monto: 1, fecha: '2026-01-15' }),
    });
    assert.equal(editar.status, 404);

    const borrar = await comoDemo2(`/gastos/${idGastoDemo}`, { method: 'DELETE' });
    assert.equal(borrar.status, 404);

    // Y el gasto sigue intacto
    const deDemo = await (await comoDemo('/gastos')).json();
    assert.equal(deDemo.find((g) => g.id === idGastoDemo)?.concepto, 'Test de seguridad');
});

test('el usuarioId que manda el cliente se ignora: manda la sesión', async () => {
    const res = await comoDemo2('/gastos', {
        method: 'POST',
        body: JSON.stringify({ usuarioId: 'centro', concepto: 'Intento de suplantación', monto: 5, fecha: '2026-01-15' }),
    });
    assert.equal(res.status, 201);
    const { id } = await res.json();
    try {
        const deDemo = await (await comoDemo('/gastos')).json();
        const deDemo2 = await (await comoDemo2('/gastos')).json();
        assert.ok(!deDemo.some((g) => g.id === id), 'no se ha creado a nombre de demo');
        assert.ok(deDemo2.some((g) => g.id === id), 'se ha creado a nombre de demo2');
    } finally {
        await comoDemo2(`/gastos/${id}`, { method: 'DELETE' });
    }
});

test('una usuaria no ve ni borra las citas de otra', async () => {
    const res = await comoDemo('/citas', {
        method: 'POST',
        body: JSON.stringify({
            identificador: 'PAC-TEST', tarifa: 'Sesión Individual', precio: 70, duracion: 60,
            ubicacion: 'Presencial', sede: 'Sede Centro', notas: '', fechaHora: '2030-06-01T10:00:00',
            estado: 'pendiente', metodoPago: 'efectivo',
        }),
    });
    assert.equal(res.status, 201);
    const { id } = await res.json();
    try {
        const deDemo2 = await (await comoDemo2('/citas')).json();
        assert.ok(!deDemo2.some((c) => c.id === id), 'demo2 no ve la cita de demo');

        const borrar = await comoDemo2(`/citas/${id}`, { method: 'DELETE' });
        assert.equal(borrar.status, 404);
    } finally {
        await comoDemo(`/citas/${id}`, { method: 'DELETE' });
        // La cita creó el paciente PAC-TEST: también lo borramos
        const pacientes = await (await comoDemo('/pacientes')).json();
        const paciente = pacientes.find((p) => p.identificador === 'PAC-TEST');
        if (paciente) await comoDemo(`/pacientes/${paciente.id}`, { method: 'DELETE' });
    }
});

test('la dueña sí puede editar y borrar su propio gasto', async () => {
    const editar = await comoDemo(`/gastos/${idGastoDemo}`, {
        method: 'PUT',
        body: JSON.stringify({ concepto: 'Editado por su dueña', monto: 12, fecha: '2026-01-15' }),
    });
    assert.equal(editar.status, 200);

    const borrar = await comoDemo(`/gastos/${idGastoDemo}`, { method: 'DELETE' });
    assert.equal(borrar.status, 200);
    idGastoDemo = null; // ya borrado: la limpieza de after() no tiene que hacer nada
});
