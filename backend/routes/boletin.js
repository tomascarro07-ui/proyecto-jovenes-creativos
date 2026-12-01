const express = require("express");
const crypto = require("crypto");
const { limitar } = require("../config/limitador");
const { EMAIL_VALIDO, soloTexto } = require("../config/texto");
const Suscriptor = require("../models/Suscriptor");
const { enviarCorreo } = require("../config/correo");
const { correoBienvenida } = require("../config/correosTextos");

const router = express.Router();

const limitador = limitar({ max: 5, mensaje: "Demasiados intentos. Probá de nuevo en 15 minutos." });

const CATEGORIAS_VALIDAS = [
  "Museos",
  "Historia",
  "Patrimonio Industrial",
  "Educación",
  "Arte y Exposiciones",
  "Medio Ambiente",
  "Arqueología",
  "Eventos por Departamento",
  "Actividades Familiares",
];

const SITIO_URL = () => process.env.SITIO_URL || "https://nodo-cultural.vercel.app";

router.post("/", limitador, async (req, res) => {
  const email = soloTexto(req.body.email).trim().toLowerCase().slice(0, 120);
  let categoriasEnviadas = [];
  if (Array.isArray(req.body.categorias)) categoriasEnviadas = req.body.categorias;
  const categorias = [...new Set(categoriasEnviadas.filter((categoria) => typeof categoria === "string" && CATEGORIAS_VALIDAS.includes(categoria)))];

  if (!EMAIL_VALIDO.test(email)) {
    return res.status(400).json({ error: "Ingresá un correo válido." });
  }

  try {
    let suscriptor = await Suscriptor.findOne({ email });

    if (suscriptor && suscriptor.activo) {
      return res.json({ mensaje: "Este correo ya está suscripto. ¡Gracias!" });
    }

    if (suscriptor) {
      suscriptor.activo = true;
      suscriptor.categorias = categorias;
      await suscriptor.save();
    } else {
      try {
        suscriptor = await Suscriptor.create({
          email,
          categorias,
          tokenBaja: crypto.randomBytes(24).toString("hex"),
        });
      } catch (error) {
        if (error.code === 11000) {
          return res.json({ mensaje: "Este correo ya está suscripto. ¡Gracias!" });
        }
        throw error;
      }
    }

    const base = (process.env.BACKEND_URL || `${req.protocol}://${req.get("host")}`).replace(/\/+$/, "");
    const urlBaja = `${base}/api/boletin/baja?token=${suscriptor.tokenBaja}`;
    const correo = correoBienvenida({ categorias: suscriptor.categorias, sitio: SITIO_URL(), urlBaja, idioma: req.idioma });

    try {
      await enviarCorreo({
        para: email,
        asunto: correo.asunto,
        texto: correo.texto,
        html: correo.html,
      });
    } catch (error) {
      console.error("No se pudo enviar el correo de bienvenida:", error.message);
    }

    res.status(201).json({ mensaje: "¡Gracias por suscribirte! Te enviamos un correo de bienvenida." });
  } catch (error) {
    console.error("Error en boletín:", error.message);
    res.status(500).json({ error: "No pudimos completar tu suscripción. Probá de nuevo." });
  }
});

router.get("/baja", async (req, res) => {
  const token = soloTexto(req.query.token);
  let titulo = "El enlace no es válido";
  let detalle = "Si querés darte de baja, escribinos desde la sección Contacto.";

  if (/^[a-f0-9]{48}$/.test(token)) {
    const suscriptor = await Suscriptor.findOneAndUpdate({ tokenBaja: token }, { activo: false });
    if (suscriptor) {
      titulo = "Te diste de baja del boletín";
      detalle = "No vas a recibir más correos de Nodo Cultural. ¡Gracias por haber estado!";
    }
  }

  res.set("Content-Type", "text/html; charset=utf-8");
  res.send(
    `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">` +
      `<title>Nodo Cultural</title><body style="font-family:Arial,sans-serif;max-width:480px;margin:4rem auto;padding:0 1rem;text-align:center;color:#333">` +
      `<h2>${titulo}</h2><p>${detalle}</p><p><a href="${SITIO_URL()}">Volver a Nodo Cultural</a></p></body></html>`
  );
});

module.exports = router;
