// Tests de los estados de las citas (issue #11).
// Cómo ejecutarlos: ver helpers.js.
//
// Regla: en la BD se guarda el estado que elige la usuaria. Al leer, una cita
// "pendiente" cuya hora ya pasó se devuelve como "realizadas". Las canceladas no cambian.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { iniciarSesion, clienteCon } = require('./helpers');

const PACIENTE = 'PAC-TEST-ESTADOS';
let comoDemo;
const citasCreadas = [];

// Cada cita de test en un minuto distinto: la tabla no admite dos citas
// del mismo paciente a la misma hora (clave única usuarioId + pacienteId + fechaHora)
let contador = 0;
function fechaEn(anio) {
    contador++;
    return `${anio}-03-10T10:${String(contador).padStart(2, '0')}:00`;
}
const pasada = () => fechaEn(2020);
const futura = () => fechaEn(2030);

function datosCita(cambios) {
    return {
        identificador: PACIENTE, tarifa: 'Sesión Individual', precio: 70, duracion: 60,
        ubicacion: 'Presencial', sede: 'Sede Centro', notas: '', metodoPago: 'efectivo',
        ...cambios,
    };
}

async function crearCita(cambios) {
    const res = await comoDemo('/citas', { method: 'POST', body: JSON.stringify(datosCita(cambios)) });
    assert.equal(res.status, 201, 'crear cita');
    const { id } = await res.json();
    citasCreadas.push(id);
    return id;
}

function editarCita(id, cambios) {
    return comoDemo(`/citas/${id}`, { method: 'PUT', body: JSON.stringify(datosCita(cambios)) });
}

async function estadoDe(id) {
    const citas = await (await comoDemo('/citas')).json();
    return citas.find((c) => c.id === id)?.estado;
}

before(async () => {
    comoDemo = clienteCon(await iniciarSesion('demo@ejemplo.com', 'demo'));
});

after(async () => {
    for (const id of citasCreadas) await comoDemo(`/citas/${id}`, { method: 'DELETE' });
    // Las citas crearon el paciente de prueba: también lo borramos
    const pacientes = await (await comoDemo('/pacientes')).json();
    const paciente = pacientes.find((p) => p.identificador === PACIENTE);
    if (paciente) await comoDemo(`/pacientes/${paciente.id}`, { method: 'DELETE' });
});

test('una cita pendiente futura sigue pendiente', async () => {
    const id = await crearCita({ fechaHora: futura(), estado: 'pendiente' });
    assert.equal(await estadoDe(id), 'pendiente');
});

test('una cita pendiente cuya hora ya pasó se devuelve como realizada', async () => {
    const id = await crearCita({ fechaHora: pasada(), estado: 'pendiente' });
    assert.equal(await estadoDe(id), 'realizadas');
});

test('"realizada" se calcula, no se guarda: al moverla al futuro vuelve a pendiente', async () => {
    const id = await crearCita({ fechaHora: pasada(), estado: 'pendiente' });
    assert.equal(await estadoDe(id), 'realizadas');

    const res = await editarCita(id, { fechaHora: futura(), estado: 'pendiente' });
    assert.equal(res.status, 200);
    assert.equal(await estadoDe(id), 'pendiente');
});

test('una cita cancelada sigue cancelada aunque haya pasado su hora (#11)', async () => {
    const id = await crearCita({ fechaHora: pasada(), estado: 'cancelada' });
    // Dos lecturas: antes, la primera ya la cambiaba a "realizadas" en la BD
    assert.equal(await estadoDe(id), 'cancelada');
    assert.equal(await estadoDe(id), 'cancelada');
});

test('se puede cancelar una cita que ya ha pasado', async () => {
    const fecha = pasada();
    const id = await crearCita({ fechaHora: fecha, estado: 'pendiente' });

    const res = await editarCita(id, { fechaHora: fecha, estado: 'cancelada' });
    assert.equal(res.status, 200);
    assert.equal(await estadoDe(id), 'cancelada');
});

test('un estado que no existe se rechaza con 400', async () => {
    const crear = await comoDemo('/citas', {
        method: 'POST',
        body: JSON.stringify(datosCita({ fechaHora: futura(), estado: 'completada' })),
    });
    assert.equal(crear.status, 400);

    const id = await crearCita({ fechaHora: futura(), estado: 'pendiente' });
    const editar = await editarCita(id, { fechaHora: futura(), estado: 'inventado' });
    assert.equal(editar.status, 400);
});
