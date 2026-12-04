const mongoose = require("mongoose");
const opcionesJSON = require("./opcionesJSON");
const { rutaSegura } = require("../config/validadores");

// Un BOLETÍN es un número de la publicación de Nodo Cultural ("La cultura que nos conecta").
// Se carga desde el panel de administración: el equipo sube las páginas como imágenes y,
// si quiere, un PDF para descargar. No hace falta tocar el código para publicar un número.
const seccionSchema = new mongoose.Schema(
  {
    titulo: { type: String, trim: true, required: true, maxlength: 60 },
    // Se llama "texto" (y no "descripcion") porque así se traducen las listas del sitio.
    texto: { type: String, trim: true, maxlength: 200, default: "" },
  },
  { _id: false }
);

const boletinSchema = new mongoose.Schema(
  {
    numero: { type: Number, required: true, unique: true, min: 1, max: 999, validate: Number.isInteger },
    titulo: { type: String, required: true, trim: true, maxlength: 120 },
    edicion: { type: String, trim: true, maxlength: 60, default: "" },
    descripcion: { type: String, trim: true, maxlength: 600, default: "" },
    mes: { type: Number, required: true, min: 1, max: 12, validate: Number.isInteger },
    anio: { type: Number, required: true, min: 2020, max: 2100, validate: Number.isInteger },
    // Direcciones de las imágenes de las páginas, en orden de lectura (se suben a /api/imagenes).
    imagenes: {
      type: [String],
      default: [],
      validate: [
        { validator: (lista) => lista.length <= 60, message: "Un boletín admite hasta 60 páginas." },
        { validator: (lista) => lista.every((ruta) => ruta !== "" && rutaSegura.validator(ruta)), message: rutaSegura.message },
      ],
    },
    // Medidas de la primera página: sirven para respetar su proporción en el lector.
    ancho: { type: Number, default: 148, min: 50, max: 10000 },
    alto: { type: Number, default: 210, min: 50, max: 10000 },
    secciones: {
      type: [seccionSchema],
      default: [],
      validate: { validator: (lista) => lista.length <= 8, message: "Se pueden cargar hasta 8 secciones en \"Dentro de este número\"." },
    },
    // PDF opcional para quien quiera descargarlo. Se guarda aparte y no sale en las listas.
    pdf: { type: Buffer, select: false },
    pdfNombre: { type: String, trim: true, maxlength: 120 },
    archivo: { type: String, default: "", validate: rutaSegura },
    // Mientras está en "borrador" solo lo ve el equipo en el panel.
    publicado: { type: Boolean, default: false },
    traducciones: { type: mongoose.Schema.Types.Mixed, default: undefined },
  },
  { timestamps: true }
);

boletinSchema.set("toJSON", {
  ...opcionesJSON,
  transform: (doc, ret) => {
    opcionesJSON.transform(doc, ret);
    delete ret.pdf;
  },
});

module.exports = mongoose.model("Boletin", boletinSchema);
