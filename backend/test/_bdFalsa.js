// ============================================================================
// BASE DE DATOS FALSA EN MEMORIA (solo para pruebas)
// ----------------------------------------------------------------------------
// ¿Para qué sirve? Para poder probar el servidor REAL (las mismas rutas, los
// mismos modelos de Mongoose, el mismo middleware) sin tener MongoDB instalado
// ni internet. Mongoose le habla a "una colección"; acá le damos una colección
// falsa que guarda todo en memoria y entiende los mismos filtros de MongoDB
// ($gt, $in, $ne, $or...), los operadores de actualización ($set, $inc,
// $unset, $setOnInsert) y los índices únicos (error E11000).
//
// Es deliberadamente FIEL en lo que importa para seguridad: si un atacante logra
// meter un objeto como {"$gt": ""} dentro de un filtro, esta base lo
// interpreta igual que MongoDB de verdad.
//
// Usa solo paquetes que ya trae Mongoose (sift y bson): no hay que instalar nada.
// ============================================================================
const mongoose = require("mongoose");
const sift = require("sift");
const { serialize, deserialize, ObjectId } = require("bson");

mongoose.set("autoIndex", false);
mongoose.set("autoCreate", false);

const NativeCollection = require("mongoose/lib/drivers/node-mongodb-native/collection");

const colecciones = new Map(); // nombre -> ColeccionFalsa

// Convierte ObjectId en texto para que sift pueda compararlos con ===.
function normalizar(valor) {
  if (valor === null || valor === undefined) return valor;
  if (valor instanceof ObjectId || valor._bsontype === "ObjectId") return "oid:" + valor.toHexString();
  if (valor instanceof Date || valor instanceof RegExp) return valor;
  if (Buffer.isBuffer(valor) || valor._bsontype === "Binary") return valor;
  if (Array.isArray(valor)) return valor.map(normalizar);
  if (typeof valor === "object") {
    const salida = {};
    for (const [clave, v] of Object.entries(valor)) salida[clave] = normalizar(v);
    return salida;
  }
  return valor;
}

function leer(obj, ruta) {
  let actual = obj;
  for (const parte of ruta.split(".")) {
    if (actual === null || actual === undefined) return undefined;
    actual = actual[parte];
  }
  return actual;
}
function escribir(obj, ruta, valor) {
  const partes = ruta.split(".");
  let actual = obj;
  for (let i = 0; i < partes.length - 1; i++) {
    if (actual[partes[i]] === null || typeof actual[partes[i]] !== "object") actual[partes[i]] = {};
    actual = actual[partes[i]];
  }
  actual[partes[partes.length - 1]] = valor;
}
function borrar(obj, ruta) {
  const partes = ruta.split(".");
  let actual = obj;
  for (let i = 0; i < partes.length - 1; i++) {
    if (actual[partes[i]] === null || typeof actual[partes[i]] !== "object") return;
    actual = actual[partes[i]];
  }
  delete actual[partes[partes.length - 1]];
}

function errorDuplicado(indice, doc) {
  const error = new Error(`E11000 duplicate key error collection index: ${Object.keys(indice).join("_")}`);
  error.name = "MongoServerError";
  error.code = 11000;
  error.keyPattern = indice;
  error.keyValue = Object.fromEntries(Object.keys(indice).map((k) => [k, leer(doc, k)]));
  return error;
}

function aplicarProyeccion(doc, proyeccion) {
  if (!proyeccion || Object.keys(proyeccion).length === 0) return doc;
  const claves = Object.keys(proyeccion);
  const hayInclusion = claves.some((k) => k !== "_id" && proyeccion[k]);
  const salida = {};
  if (hayInclusion) {
    if (proyeccion._id !== 0 && proyeccion._id !== false) salida._id = doc._id;
    for (const k of claves) if (k !== "_id" && proyeccion[k]) {
      const v = leer(doc, k);
      if (v !== undefined) escribir(salida, k, v);
    }
    return salida;
  }
  Object.assign(salida, doc);
  for (const k of claves) if (!proyeccion[k]) borrar(salida, k);
  return salida;
}

function ordenar(docs, orden) {
  if (!orden) return docs;
  const pares = orden instanceof Map ? [...orden.entries()] : Object.entries(orden);
  if (pares.length === 0) return docs;
  return [...docs].sort((a, b) => {
    for (const [campo, sentido] of pares) {
      const x = normalizar(leer(a, campo));
      const y = normalizar(leer(b, campo));
      if (x === y) continue;
      const menor = x === undefined || x === null || (y !== undefined && y !== null && x < y);
      return (menor ? -1 : 1) * (Number(sentido) < 0 ? -1 : 1);
    }
    return 0;
  });
}

class ColeccionFalsa {
  constructor(nombre) {
    this.collectionName = nombre;
    this.nombre = nombre;
    this.filas = []; // Buffers BSON
    this.indicesUnicos = [];
  }

  _todos() { return this.filas.map((bytes) => deserialize(bytes, { promoteBuffers: false })); }
  _guardarTodos(docs) { this.filas = docs.map((d) => serialize(d)); }
  _coincide(filtro) {
    const tester = sift(normalizar(filtro || {}));
    return (doc) => tester(normalizar(doc));
  }

  _verificarUnicos(docs, ignorarId) {
    for (const indice of this.indicesUnicos) {
      const vistos = new Map();
      for (const doc of docs) {
        const valores = Object.keys(indice).map((k) => normalizar(leer(doc, k)));
        if (valores.every((v) => v === undefined)) continue;
        const clave = JSON.stringify(valores);
        const otroId = vistos.get(clave);
        if (otroId !== undefined && !(ignorarId && String(doc._id) === String(ignorarId) && String(otroId) === String(ignorarId))) {
          throw errorDuplicado(indice, doc);
        }
        vistos.set(clave, doc._id);
      }
    }
  }

  async createIndex(claves, opciones = {}) {
    if (opciones.unique) {
      const ya = this.indicesUnicos.some((i) => JSON.stringify(i) === JSON.stringify(claves));
      if (!ya) this.indicesUnicos.push(claves);
    }
    return "indice";
  }

  async insertOne(doc) {
    const docs = this._todos();
    const nuevo = deserialize(serialize(doc));
    if (!nuevo._id) nuevo._id = new ObjectId();
    this._verificarUnicos([...docs, nuevo]);
    this.filas.push(serialize(nuevo));
    return { acknowledged: true, insertedId: nuevo._id };
  }

  async insertMany(lista) {
    const ids = {};
    for (let i = 0; i < lista.length; i++) ids[i] = (await this.insertOne(lista[i])).insertedId;
    return { acknowledged: true, insertedCount: lista.length, insertedIds: ids };
  }

  find(filtro, opciones = {}) {
    let docs = this._todos().filter(this._coincide(filtro));
    docs = ordenar(docs, opciones.sort);
    if (opciones.skip) docs = docs.slice(opciones.skip);
    if (opciones.limit) docs = docs.slice(0, opciones.limit);
    docs = docs.map((d) => aplicarProyeccion(d, opciones.projection));
    return { toArray: async () => docs };
  }

  async findOne(filtro, opciones = {}) {
    const lista = await this.find(filtro, { ...opciones, limit: 1 }).toArray();
    return lista[0] || null;
  }

  async countDocuments(filtro) { return this._todos().filter(this._coincide(filtro)).length; }
  async estimatedDocumentCount() { return this.filas.length; }
  async distinct(campo, filtro) {
    const valores = new Set();
    for (const d of this._todos().filter(this._coincide(filtro))) valores.add(leer(d, campo));
    return [...valores];
  }

  _aplicarUpdate(doc, update, esInsercion) {
    const operadores = Object.keys(update);
    if (operadores.length && !operadores.every((o) => o.startsWith("$"))) {
      // Reemplazo completo (replaceOne).
      const reemplazo = deserialize(serialize(update));
      reemplazo._id = doc._id;
      return reemplazo;
    }
    const copia = doc;
    for (const [op, campos] of Object.entries(update)) {
      for (const [ruta, valor] of Object.entries(campos)) {
        if (op === "$set") escribir(copia, ruta, deserialize(serialize({ v: valor })).v);
        else if (op === "$unset") borrar(copia, ruta);
        else if (op === "$inc") escribir(copia, ruta, (Number(leer(copia, ruta)) || 0) + valor);
        else if (op === "$setOnInsert") { if (esInsercion) escribir(copia, ruta, valor); }
        else if (op === "$push") {
          const lista = Array.isArray(leer(copia, ruta)) ? [...leer(copia, ruta)] : [];
          const nuevos = valor && valor.$each ? valor.$each : [valor];
          lista.push(...deserialize(serialize({ v: nuevos })).v);
          const recorte = valor && valor.$slice !== undefined ? valor.$slice : null;
          escribir(copia, ruta, recorte === null ? lista : recorte < 0 ? lista.slice(recorte) : lista.slice(0, recorte));
        }
        else if (op === "$pull") {
          const lista = Array.isArray(leer(copia, ruta)) ? leer(copia, ruta) : [];
          const sacar = sift(normalizar(valor));
          escribir(copia, ruta, lista.filter((e) => !sacar(normalizar(e))));
        }
        else throw new Error("BD falsa: operador no soportado " + op);
      }
    }
    return copia;
  }

  async _actualizar(filtro, update, opciones, soloUno, devolver) {
    const docs = this._todos();
    const coincide = this._coincide(filtro);
    const objetivos = [];
    for (let i = 0; i < docs.length; i++) {
      if (coincide(docs[i])) { objetivos.push(i); if (soloUno) break; }
    }
    let upsertedId;
    let previo = null;
    let posterior = null;
    if (objetivos.length === 0) {
      if (!opciones.upsert) return { matchedCount: 0, modifiedCount: 0, previo: null, posterior: null };
      // upsert: se arma el documento con los campos de igualdad del filtro.
      const base = {};
      for (const [k, v] of Object.entries(filtro || {})) {
        if (!k.startsWith("$") && (v === null || typeof v !== "object" || v._bsontype === "ObjectId" || v instanceof Date)) escribir(base, k, v);
      }
      if (!base._id) base._id = new ObjectId();
      const nuevo = this._aplicarUpdate(deserialize(serialize(base)), update, true);
      docs.push(nuevo);
      this._verificarUnicos(docs);
      this._guardarTodos(docs);
      upsertedId = nuevo._id;
      return { matchedCount: 0, modifiedCount: 0, upsertedId, upsertedCount: 1, previo: null, posterior: nuevo };
    }
    for (const i of objetivos) {
      previo = deserialize(serialize(docs[i]));
      docs[i] = this._aplicarUpdate(docs[i], update, false);
      posterior = docs[i];
    }
    this._verificarUnicos(docs);
    this._guardarTodos(docs);
    return { matchedCount: objetivos.length, modifiedCount: objetivos.length, previo, posterior };
  }

  async updateOne(filtro, update, opciones = {}) {
    const r = await this._actualizar(filtro, update, opciones, true);
    return { acknowledged: true, matchedCount: r.matchedCount, modifiedCount: r.modifiedCount, upsertedId: r.upsertedId, upsertedCount: r.upsertedCount || 0 };
  }
  async updateMany(filtro, update, opciones = {}) {
    const r = await this._actualizar(filtro, update, opciones, false);
    return { acknowledged: true, matchedCount: r.matchedCount, modifiedCount: r.modifiedCount, upsertedCount: r.upsertedCount || 0 };
  }
  async replaceOne(filtro, doc, opciones = {}) { return this.updateOne(filtro, doc, opciones); }

  async findOneAndUpdate(filtro, update, opciones = {}) {
    const orden = opciones.sort;
    if (orden) {
      const lista = ordenar(this._todos().filter(this._coincide(filtro)), orden);
      if (lista[0]) filtro = { _id: lista[0]._id };
    }
    const r = await this._actualizar(filtro, update, opciones, true);
    let valor = null;
    if (opciones.returnDocument === "after" || opciones.new) valor = r.posterior;
    else valor = r.previo;
    if (valor) valor = aplicarProyeccion(valor, opciones.projection);
    if (opciones.includeResultMetadata) return { value: valor, ok: 1, lastErrorObject: { n: r.matchedCount || r.upsertedCount || 0, updatedExisting: r.matchedCount > 0 } };
    return valor;
  }

  async deleteOne(filtro) {
    const docs = this._todos();
    const coincide = this._coincide(filtro);
    const i = docs.findIndex(coincide);
    if (i < 0) return { acknowledged: true, deletedCount: 0 };
    docs.splice(i, 1);
    this._guardarTodos(docs);
    return { acknowledged: true, deletedCount: 1 };
  }
  async deleteMany(filtro) {
    const docs = this._todos();
    const coincide = this._coincide(filtro);
    const quedan = docs.filter((d) => !coincide(d));
    this._guardarTodos(quedan);
    return { acknowledged: true, deletedCount: docs.length - quedan.length };
  }
  async findOneAndDelete(filtro, opciones = {}) {
    const docs = this._todos();
    const coincide = this._coincide(filtro);
    const i = docs.findIndex(coincide);
    if (i < 0) return opciones.includeResultMetadata ? { value: null, ok: 1 } : null;
    const [borrado] = docs.splice(i, 1);
    this._guardarTodos(docs);
    return opciones.includeResultMetadata ? { value: borrado, ok: 1 } : borrado;
  }
  listIndexes() { return { toArray: async () => [] }; }
}

// Retraso aleatorio (0 a 3 ms) antes de cada operación, como el viaje por la red hasta
// MongoDB Atlas. Sin esto las operaciones serían instantáneas y las "carreras" entre pedidos
// simultáneos (dos personas cancelando a la vez, etc.) nunca se producirían en las pruebas.
const pausa = () => new Promise((resolver) => setTimeout(resolver, Math.random() * 3));
for (const metodo of ["insertOne", "findOne", "countDocuments", "updateOne", "updateMany", "findOneAndUpdate", "deleteOne", "deleteMany", "findOneAndDelete", "distinct"]) {
  const original = ColeccionFalsa.prototype[metodo];
  ColeccionFalsa.prototype[metodo] = async function (...args) {
    await pausa();
    return original.apply(this, args);
  };
}
const findOriginal = ColeccionFalsa.prototype.find;
ColeccionFalsa.prototype.find = function (...args) {
  const cursor = findOriginal.apply(this, args);
  return { toArray: async () => { await pausa(); return cursor.toArray(); } };
};
// findOne usa find por dentro: se evita la doble pausa llamando al original sin retraso.
ColeccionFalsa.prototype.findOne = async function (filtro, opciones = {}) {
  await pausa();
  const lista = await findOriginal.call(this, filtro, { ...opciones, limit: 1 }).toArray();
  return lista[0] || null;
};

function coleccionDe(nombre) {
  if (!colecciones.has(nombre)) colecciones.set(nombre, new ColeccionFalsa(nombre));
  return colecciones.get(nombre);
}

// Reemplazamos el "enchufe" de Mongoose hacia el driver real.
NativeCollection.prototype._getCollection = function () {
  return coleccionDe(this.name);
};
NativeCollection.prototype._shouldBufferCommands = function () { return false; };

// Registra los índices únicos que declaran los modelos (autoIndex está apagado).
function registrarIndices() {
  for (const modelo of Object.values(mongoose.models)) {
    for (const [campos, opciones] of modelo.schema.indexes()) {
      if (opciones && opciones.unique) coleccionDe(modelo.collection.name).createIndex(campos, opciones);
    }
  }
}

function vaciar() {
  for (const c of colecciones.values()) c.filas = [];
}

module.exports = { coleccionDe, registrarIndices, vaciar, colecciones };
