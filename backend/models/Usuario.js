const mongoose = require("mongoose");

const usuarioSchema = new mongoose.Schema(
  {
    correo: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 60 },
    nombre: { type: String, required: true, trim: true, maxlength: 40 },
    apellido: { type: String, trim: true, maxlength: 40, default: "" },
    contrasenia: { type: String, required: true, select: false },
    esAdministrador: { type: Boolean, default: false },
    fechaNacimiento: { type: String, default: "" },
    telefono: { type: String, trim: true, maxlength: 20, default: "" },
    bio: { type: String, trim: true, maxlength: 200, default: "" },
    foto: { type: String, default: "" },
    contraseniaCambiadaEn: { type: Date, default: null },
    pendienteVerificacion: { type: Boolean, default: false },
    // Bloqueo de cuenta contra adivinadores de contraseña. Vive en la base de datos
    // (no en la memoria del servidor) para que funcione aunque Vercel levante muchas copias.
    intentosFallidos: { type: Number, default: 0, select: false },
    ultimoFalloEn: { type: Date, default: null, select: false },
    bloqueadoHasta: { type: Date, default: null, select: false },
    // Sesiones cerradas a mano: guarda el "jti" (identificador único) del token para que
    // un token copiado deje de servir apenas la persona cierra sesión.
    sesionesCerradas: { type: [{ jti: String, expira: Date, _id: false }], default: [] }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Usuario", usuarioSchema);
