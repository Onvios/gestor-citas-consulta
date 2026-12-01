// Crea (o actualiza) los usuarios de demostración con su contraseña hasheada.
// Uso con Docker:  docker compose exec backend node seed-usuarios.js
// (el servidor tiene que haber arrancado antes una vez, para que exista la tabla usuarios)
require('dotenv').config();
const mysql = require('mysql2/promise');
const { hashearPassword } = require('./auth');

const USUARIOS_DEMO = [
    { id: 'centro', nombre: 'Sede Centro', email: 'demo@ejemplo.com', sede: 'Sede Centro', password: 'demo' },
    { id: 'norte', nombre: 'Sede Norte', email: 'demo2@ejemplo.com', sede: 'Sede Norte', password: 'demo2' },
];

async function main() {
    const conexion = await mysql.createConnection({
        host: process.env.DB_HOST || 'localhost',
        user: process.env.DB_USER || 'app',
        password: process.env.DB_PASSWORD || 'app_dev_password',
        database: process.env.DB_NAME || 'gestor_citas',
        port: process.env.DB_PORT || 3307,
    });
    try {
        for (const u of USUARIOS_DEMO) {
            const passwordHash = await hashearPassword(u.password);
            // Si el usuario ya existe (mismo id o email), se actualiza en vez de fallar
            await conexion.query(
                `INSERT INTO usuarios (id, nombre, email, sede, passwordHash)
                 VALUES (?, ?, ?, ?, ?) AS nuevo
                 ON DUPLICATE KEY UPDATE nombre = nuevo.nombre, email = nuevo.email,
                                         sede = nuevo.sede, passwordHash = nuevo.passwordHash`,
                [u.id, u.nombre, u.email, u.sede, passwordHash]
            );
            console.log(`✓ Usuario de demo: ${u.email} / ${u.password}`);
        }
    } finally {
        await conexion.end();
    }
}

main().catch((error) => {
    console.error('Error creando los usuarios de demo:', error.message);
    process.exit(1);
});
