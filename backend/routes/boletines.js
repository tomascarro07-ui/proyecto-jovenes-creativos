const express = require("express");
const mongoose = require("mongoose");
const Boletin = require("../models/Boletin");
const Imagen = require("../models/Imagen");
const { verificarToken, soloAdmin } = require("../middleware/auth");
const { soloTexto, limpiarLinea } = require("../config/texto");
const { localizar } = require("../config/idioma");
const { traduccionesObsoletas } = require("../config/edicion");
const { traducirDocumento, CAMPOS_AUTO } = require("../config/autotraduccion");

// Los BOLETINES se cargan desde el panel de administración.
// Las páginas son imágenes que el panel sube antes a /api/imagenes; acá solo se guardan sus
// direcciones, en orden. El PDF (opcional) viaja en este mismo pedido, en base64.
const MAX_PDF_BYTES = 3 * 1024 * 1024;
const TRADUCIBLES = ["titulo", "edicion", "descripcion", "secciones"];
const CAMPOS = ["numero", "titulo", "edicion", "descripcion", "mes", "anio", "imagenes", "ancho", "alto", "secciones", "publicado"];

const router = express.Router();

const soloEnteroPositivo = (texto) => /^\d{1,3}$/.test(texto);

// Saca el id de una dirección tipo "/api/imagenes/<id>" (si no lo es, devuelve null).
function idDeImagen(ruta) {
  const coincide = /^\/api\/imagenes\/([a-f0-9]{24})$/i.exec(typeof ruta === "string" ? ruta : "");
  return coincide ? coincide[1] : null;
}

// Borra de la base las imágenes que dejaron de usarse (para no acumular archivos huérfanos).
async function borrarImagenes(rutas) {
  const ids = rutas.map(idDeImagen).filter(Boolean);
  if (ids.length > 0) await Imagen.deleteMany({ _id: { $in: ids } });
}

function procesarPdf(cuerpo) {
  const base64 = soloTexto(cuerpo.pdf).replace(/^data:[^,]*,/, "");
  const buffer = Buffer.from(base64, "base64");
  if (buffer.length === 0) return { codigo: 400, error: "El archivo está vacío" };
  if (buffer.length > MAX_PDF_BYTES) {
    return { codigo: 413, error: "El PDF pesa más de 3 MB. Probá comprimirlo o subí uno más liviano." };
  }
  if (buffer.subarray(0, 5).toString("latin1") !== "%PDF-") {
    return { codigo: 400, error: "El archivo no es un PDF válido" };
  }
  return { buffer, nombre: limpiarLinea(cuerpo.pdfNombre, 120) || undefined };
}

function listaDeTextos(valor) {
  return Array.isArray(valor) ? valor.map((elemento) => soloTexto(elemento)) : valor;
}

// Deja pasar solo los campos permitidos y con la forma correcta (nada de objetos raros).
function leerCampos(cuerpo) {
  const datos = {};
  for (const campo of CAMPOS) if (campo in cuerpo) datos[campo] = cuerpo[campo];
  if ("imagenes" in datos) datos.imagenes = listaDeTextos(datos.imagenes);
  if ("secciones" in datos && Array.isArray(datos.secciones)) {
    datos.secciones = datos.secciones.map((seccion) => ({
      titulo: limpiarLinea(seccion && seccion.titulo, 60),
      texto: limpiarLinea(seccion && seccion.texto, 200),
    }));
  }
  for (const campo of ["titulo", "edicion", "descripcion"]) if (campo in datos) datos[campo] = limpiarLinea(datos[campo]);
  if ("publicado" in datos) datos.publicado = datos.publicado === true;
  return datos;
}

// ---- Lectura pública (solo los publicados) ----

router.get("/", async (req, res) => {
  try {
    const lista = await Boletin.find({ publicado: true }).sort({ numero: -1 });
    res.json(lista.map((boletin) => localizar(boletin, req.idioma, TRADUCIBLES)));
  } catch (error) {
    res.status(500).json({ error: "No se pudieron obtener: boletines" });
  }
});

// Todos (también borradores): solo para el panel de administración.
router.get("/admin/todos", verificarToken, soloAdmin, async (req, res) => {
  try {
    const lista = await Boletin.find().sort({ numero: -1 });
    res.json(lista.map((boletin) => boletin.toJSON()));
  } catch (error) {
    res.status(500).json({ error: "No se pudieron obtener: boletines" });
  }
});

router.get("/numero/:numero", async (req, res) => {
  try {
    if (!soloEnteroPositivo(req.params.numero)) return res.status(404).json({ error: "No encontrado" });
    const boletin = await Boletin.findOne({ numero: Number(req.params.numero), publicado: true });
    if (!boletin) return res.status(404).json({ error: "No encontrado" });
    res.json(localizar(boletin, req.idioma, TRADUCIBLES));
  } catch (error) {
    res.status(404).json({ error: "No encontrado" });
  }
});

router.get("/:id/archivo", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: "No encontrado" });
    const boletin = await Boletin.findById(req.params.id).select("+pdf");
    if (!boletin || !boletin.publicado || !boletin.pdf) return res.status(404).json({ error: "No encontrado" });
    const original = boletin.pdfNombre || `Nodo-Cultural-Boletin-${boletin.numero}`;
    const limpio = original.replace(/[^\w.\- ]+/g, "_");
    const conExtension = (nombre) => (nombre.toLowerCase().endsWith(".pdf") ? nombre : nombre + ".pdf");
    res.set({
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${conExtension(limpio)}"; filename*=UTF-8''${encodeURIComponent(conExtension(original))}`,
      "Content-Length": boletin.pdf.length,
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Resource-Policy": "cross-origin",
    });
    res.send(boletin.pdf);
  } catch (error) {
    res.status(404).json({ error: "No encontrado" });
  }
});

// ---- Escritura (solo administración) ----

router.post("/", verificarToken, soloAdmin, express.json({ limit: "4500kb" }), async (req, res) => {
  try {
    const nuevo = new Boletin(leerCampos(req.body || {}));
    if (nuevo.imagenes.length === 0) return res.status(400).json({ error: "Subí al menos una página del boletín." });
    if (req.body.pdf) {
      const pdf = procesarPdf(req.body);
      if (pdf.error) return res.status(pdf.codigo).json({ error: pdf.error });
      nuevo.pdf = pdf.buffer;
      nuevo.pdfNombre = pdf.nombre;
      nuevo.archivo = `/api/boletines/${nuevo.id}/archivo`;
    }
    await nuevo.save();
    await traducirDocumento(Boletin, nuevo._id, CAMPOS_AUTO.boletines);
    res.status(201).json(nuevo.toJSON());
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: "Ya existe un boletín con ese número." });
    if (error.name === "ValidationError") return res.status(400).json({ error: error.message });
    res.status(500).json({ error: "No se pudo crear en: boletines" });
  }
});

router.put("/:id", verificarToken, soloAdmin, express.json({ limit: "4500kb" }), async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: "ID inválido" });
    const boletin = await Boletin.findById(req.params.id);
    if (!boletin) return res.status(404).json({ error: "No encontrado" });

    const cuerpo = req.body || {};
    const cambios = leerCampos(cuerpo);
    if (cambios.imagenes && cambios.imagenes.length === 0) return res.status(400).json({ error: "El boletín necesita al menos una página." });
    if (cuerpo.pdf) {
      const pdf = procesarPdf(cuerpo);
      if (pdf.error) return res.status(pdf.codigo).json({ error: pdf.error });
      cambios.pdf = pdf.buffer;
      cambios.pdfNombre = pdf.nombre;
      cambios.archivo = `/api/boletines/${boletin.id}/archivo`;
    }
    const quitarPdf = cuerpo.quitarPdf === true && !cuerpo.pdf;
    const operacion = { $set: cambios };
    const quitar = traduccionesObsoletas(boletin, cambios, TRADUCIBLES);
    if (quitarPdf) {
      cambios.archivo = "";
      Object.assign(quitar, { pdf: "", pdfNombre: "" });
    }
    if (Object.keys(quitar).length > 0) operacion.$unset = quitar;

    const anteriores = boletin.imagenes.slice();
    const actualizado = await Boletin.findByIdAndUpdate(boletin._id, operacion, { returnDocument: "after", runValidators: true });
    if (cambios.imagenes) await borrarImagenes(anteriores.filter((ruta) => !cambios.imagenes.includes(ruta)));
    await traducirDocumento(Boletin, boletin._id, CAMPOS_AUTO.boletines);
    res.json(actualizado.toJSON());
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: "Ya existe un boletín con ese número." });
    if (error.name === "ValidationError" || error.name === "CastError") return res.status(400).json({ error: error.message });
    res.status(500).json({ error: "No se pudo guardar en: boletines" });
  }
});

router.patch("/:id/publicado", verificarToken, soloAdmin, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: "ID inválido" });
    const boletin = await Boletin.findById(req.params.id);
    if (!boletin) return res.status(404).json({ error: "No encontrado" });
    boletin.publicado = !boletin.publicado;
    await boletin.save();
    res.json(boletin.toJSON());
  } catch (error) {
    res.status(400).json({ error: "ID inválido" });
  }
});

router.delete("/:id", verificarToken, soloAdmin, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: "ID inválido" });
    const boletin = await Boletin.findByIdAndDelete(req.params.id);
    if (!boletin) return res.status(404).json({ error: "No encontrado" });
    await borrarImagenes(boletin.imagenes);
    res.json({ mensaje: "Eliminado" });
  } catch (error) {
    res.status(400).json({ error: "ID inválido" });
  }
});

router.use((error, req, res, next) => {
  if (error && error.type === "entity.too.large") {
    return res.status(413).json({ error: "El archivo es demasiado grande. El PDF puede pesar hasta 3 MB." });
  }
  next(error);
});

module.exports = router;
