// Crea (o actualiza) una cuenta de PRUEBA para mostrar el proyecto sin usar un correo real.
// - Es un usuario común (NO administrador) y ya viene con el correo verificado.
// - Se salta la política de contraseñas a propósito, porque es una cuenta de demostración.
//
// Uso:    npm run demo                      (crea la cuenta)
//         npm run demo -- borrar            (la elimina cuando termine la presentación)
// Cambiar datos (opcional) en el .env:  DEMO_EMAIL=...  DEMO_PASSWORD=...
require("dotenv").config();
const bcrypt = require("bcryptjs");
const { conectarDB } = require("../config/db");
const Usuario = require("../models/Usuario");
const Inscripcion = require("../models/Inscripcion");

(async () => {
  try {
    await conectarDB();
    const correo = (process.env.DEMO_EMAIL || "jovenescreativos2026@colonia.com.uy").toLowerCase().trim();
    const clave = process.env.DEMO_PASSWORD || "12345678";

    if (process.argv.includes("borrar")) {
      const usuario = await Usuario.findOne({ correo });
      if (usuario) await Inscripcion.deleteMany({ usuario: usuario._id });
      await Usuario.deleteOne({ correo });
      console.log("Cuenta de prueba eliminada:", correo);
    } else {
      await Usuario.findOneAndUpdate(
        { correo },
        {
          correo, nombre: "Jóvenes", apellido: "Creativos", contrasenia: await bcrypt.hash(clave, 12),
          esAdministrador: false, pendienteVerificacion: false,
          intentosFallidos: 0, ultimoFalloEn: null, bloqueadoHasta: null,
        },
        { upsert: true, setDefaultsOnInsert: true }
      );
      console.log("Cuenta de prueba lista:", correo);
      console.log("Acordate de borrarla al terminar:  npm run demo -- borrar");
    }
  } catch (error) {
    console.error(error.message);
  }
  process.exit();
})();
