// Tests del cobro de las citas (issue #12).
// Cómo ejecutarlos: ver helpers.js.
//
// Regla: metodoPago es 'efectivo', 'tarjeta' o null (= sin cobrar). Una cita nueva
// nace sin cobrar; "cobrada" se deduce de que tenga método.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { iniciarSesion, clienteCon } = require('./helpers');

const PACIENTE = 'PAC-TEST-PAGOS';
let comoDemo;
const citasCreadas = [];

// Cada cita en un minuto distinto (clave única usuarioId + pacienteId + fechaHora)
let contador = 0;
function fechaEn(anio) {
    contador++;
    return `${anio}-04-10T10:${String(contador).padStart(2, '0')}:00`;
}

function datosCita(cambios) {
    return {
        identificador: PACIENTE, tarifa: 'Sesión Individual', precio: 70, duracion: 60,
        ubicacion: 'Presencial', sede: 'Sede Centro', notas: '', estado: 'pendiente',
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

async function leerCita(id) {
    const citas = await (await comoDemo('/citas')).json();
    return citas.find((c) => c.id === id);
}

before(async () => {
    comoDemo = clienteCon(await iniciarSesion('demo@ejemplo.com', 'demo'));
});

after(async () => {
    for (const id of citasCreadas) await comoDemo(`/citas/${id}`, { method: 'DELETE' });
    const pacientes = await (await comoDemo('/pacientes')).json();
    const paciente = pacientes.find((p) => p.identificador === PACIENTE);
    if (paciente) await comoDemo(`/pacientes/${paciente.id}`, { method: 'DELETE' });
});

test('una cita nueva sin método nace sin cobrar (null), no en efectivo', async () => {
    const id = await crearCita({ fechaHora: fechaEn(2020) });
    assert.equal((await leerCita(id)).metodoPago, null);
});

test('al crear una cita se guarda el método que se envía', async () => {
    const id = await crearCita({ fechaHora: fechaEn(2020), metodoPago: 'tarjeta' });
    assert.equal((await leerCita(id)).metodoPago, 'tarjeta');
});

test('cobrar una cita la deja con su método, y se puede volver a dejar sin cobrar', async () => {
    const fecha = fechaEn(2020);
    const id = await crearCita({ fechaHora: fecha });

    const cobrar = await editarCita(id, { fechaHora: fecha, estado: 'realizadas', metodoPago: 'efectivo' });
    assert.equal(cobrar.status, 200);
    assert.equal((await leerCita(id)).metodoPago, 'efectivo');

    const deshacer = await editarCita(id, { fechaHora: fecha, estado: 'realizadas', metodoPago: null });
    assert.equal(deshacer.status, 200);
    assert.equal((await leerCita(id)).metodoPago, null);
});

test('"sin pagar" y métodos inventados se rechazan con 400', async () => {
    for (const metodoPago of ['sin pagar', 'bitcoin']) {
        const res = await comoDemo('/citas', {
            method: 'POST',
            body: JSON.stringify(datosCita({ fechaHora: fechaEn(2030), metodoPago })),
        });
        assert.equal(res.status, 400, metodoPago);
    }
});

test('se puede cancelar una cita sin cobrar', async () => {
    const fecha = fechaEn(2030);
    const id = await crearCita({ fechaHora: fecha });

    const res = await editarCita(id, { fechaHora: fecha, estado: 'cancelada', metodoPago: null });
    assert.equal(res.status, 200);
    const cita = await leerCita(id);
    assert.equal(cita.estado, 'cancelada');
    assert.equal(cita.metodoPago, null);
});
