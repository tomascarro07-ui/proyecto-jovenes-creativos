const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const Usuario = require("../models/Usuario");
const { NOMBRE_COOKIE, leerCookie } = require("../config/sesion");

const METODOS_SEGUROS = ["GET", "HEAD", "OPTIONS"];

function extraerToken(req) {
  const [tipo, token] = String(req.headers.authorization || "").split(" ");
  if (tipo === "Bearer" && token) return { token, origen: "header" };
  const deCookie = leerCookie(req, NOMBRE_COOKIE);
  if (deCookie) return { token: deCookie, origen: "cookie" };
  return null;
}

async function verificarToken(req, res, next) {
  try {
    const encontrado = extraerToken(req);
    if (!encontrado) {
      return res.status(401).json({ error: "Necesitás iniciar sesión" });
    }

    if (encontrado.origen === "cookie" && !METODOS_SEGUROS.includes(req.method)
        && req.headers["x-requested-with"] !== "nodocultural") {
      return res.status(403).json({ error: "Pedido no permitido" });
    }

    const payload = jwt.verify(encontrado.token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
    // El id tiene que ser un texto con forma de ObjectId. Si fuera un objeto (por ejemplo
    // {"$ne": null}) Mongoose lo trataría como un filtro y devolvería "el primer usuario".
    if (typeof payload.id !== "string" || !mongoose.isValidObjectId(payload.id)) {
      return res.status(401).json({ error: "Sesión inválida" });
    }
    const usuario = await Usuario.findById(payload.id);
    if (!usuario) {
      return res.status(401).json({ error: "Sesión inválida" });
    }
    // Sesión cerrada a mano: el token copiado ya no sirve.
    if (payload.jti && (usuario.sesionesCerradas || []).some((sesion) => sesion.jti === payload.jti)) {
      return res.status(401).json({ error: "Sesión inválida o vencida" });
    }
    if (usuario.contraseniaCambiadaEn && payload.iat * 1000 < usuario.contraseniaCambiadaEn.getTime()) {
      return res.status(401).json({ error: "Sesión inválida o vencida" });
    }
    req.usuario = usuario;
    next();
  } catch (error) {
    res.status(401).json({ error: "Sesión inválida o vencida" });
  }
}

// Cierra la sesión del token que llega en el pedido (si es válido): guarda su "jti" en
// la lista de sesiones cerradas. Se guardan como máximo las últimas 30 y solo hace falta
// recordarlas hasta que el token venza (2 horas).
async function cerrarSesionActual(req) {
  const encontrado = extraerToken(req);
  if (!encontrado) return false;
  let payload;
  try {
    payload = jwt.verify(encontrado.token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
  } catch (error) {
    return false;
  }
  if (typeof payload.id !== "string" || !mongoose.isValidObjectId(payload.id) || typeof payload.jti !== "string") return false;
  await Usuario.updateOne(
    { _id: payload.id },
    { $push: { sesionesCerradas: { $each: [{ jti: payload.jti, expira: new Date(payload.exp * 1000) }], $slice: -30 } } }
  );
  return true;
}

function soloAdmin(req, res, next) {
  if (!req.usuario || req.usuario.esAdministrador !== true) {
    return res.status(403).json({ error: "No tenés permisos de administrador" });
  }
  next();
}

function exigirCorreoVerificado(req, res, next) {
  if (req.usuario && req.usuario.pendienteVerificacion === true) {
    return res.status(403).json({
      error: "Confirmá tu correo para continuar. Te enviamos un enlace cuando te registraste.",
      codigo: "CORREO_SIN_VERIFICAR",
    });
  }
  next();
}

module.exports = { verificarToken, soloAdmin, exigirCorreoVerificado, cerrarSesionActual };
