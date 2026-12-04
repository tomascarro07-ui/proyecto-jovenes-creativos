// ============================================================================
// PRUEBAS DE LOS BOLETINES (números de la publicación, cargados desde el panel)
// ----------------------------------------------------------------------------
// Igual que ataques.test.js: levanta el servidor real con una base de datos falsa
// en memoria y prueba el recorrido completo: subir páginas, crear en borrador,
// publicar, leer sin sesión, editar, descargar el PDF y borrar.
// ============================================================================
process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "x".repeat(8) + "secreto-de-prueba-bien-largo-1234567890";
process.env.FRONTEND_ORIGIN = "https://nodo-cultural.vercel.app";
process.env.AUTH_COOKIE = "0";

const test = require("node:test");
const assert = require("node:assert/strict");

const rutaCorreo = require.resolve("../config/correo");
const correoReal = require("../config/correo");
require.cache[rutaCorreo].exports = { ...correoReal, enviarCorreo: async () => {} };
const rutaDb = require.resolve("../config/db");
require("../config/db");
require.cache[rutaDb].exports = { conectarDB: async () => {} };

const bd = require("./_bdFalsa");
const app = require("../server");
const Usuario = require("../models/Usuario");
bd.registrarIndices();

let servidor;
let BASE;
let contadorIp = 10;
const nuevaIp = () => `10.30.${Math.floor(contadorIp / 250)}.${(contadorIp++ % 250) + 1}`;

test.before(async () => {
  servidor = app.listen(0);
  BASE = `http://127.0.0.1:${servidor.address().port}`;
});
test.after(() => servidor.close());

async function api(metodo, ruta, { cuerpo, token, ip } = {}) {
  const headers = { "X-Forwarded-For": ip || nuevaIp() };
  if (token) headers.Authorization = `Bearer ${token}`;
  let body;
  if (cuerpo !== undefined && metodo !== "GET") {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(cuerpo);
  }
  const respuesta = await fetch(BASE + ruta, { method: metodo, headers, body });
  const texto = await respuesta.text();
  let json = null;
  try { json = JSON.parse(texto); } catch (error) { /* no era JSON */ }
  return { status: respuesta.status, json, texto, headers: respuesta.headers };
}

let contadorUsuarios = 0;
async function crearUsuario(admin) {
  contadorUsuarios++;
  const correo = `bol${contadorUsuarios}@prueba.com`;
  const contrasenia = "ClaveSegura-" + contadorUsuarios + "!";
  const ip = nuevaIp();
  const r = await api("POST", "/api/auth/registro", { ip, cuerpo: { correo, contrasenia, nombre: "Persona" + contadorUsuarios } });
  assert.equal(r.status, 201, r.texto);
  await Usuario.updateOne({ correo }, { $set: { pendienteVerificacion: false, esAdministrador: admin } });
  const login = await api("POST", "/api/auth/login", { ip, cuerpo: { correo, contrasenia } });
  return login.json.token;
}

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(40, 1)]);
async function subirPagina(token) {
  const r = await api("POST", "/api/imagenes", { token, cuerpo: { datos: PNG.toString("base64"), nombre: "p.png" } });
  assert.equal(r.status, 201, r.texto);
  return r.json.url;
}
const PDF = Buffer.from("%PDF-1.4\n/Type /Page\n").toString("base64");
const datos = (imagenes, extra = {}) => ({ numero: 1, titulo: "La cultura que nos conecta", edicion: "Edición inaugural", descripcion: "Texto", mes: 12, anio: 2026, imagenes, ancho: 148, alto: 210, secciones: [{ titulo: "Editorial", texto: "Presentación" }], ...extra });

test("boletines: sin sesión o sin ser administrador no se puede crear, editar, publicar ni borrar", async () => {
  const comun = await crearUsuario(false);
  const id = "507f1f77bcf86cd799439011";
  for (const [metodo, ruta] of [["POST", "/api/boletines"], ["PUT", `/api/boletines/${id}`], ["PATCH", `/api/boletines/${id}/publicado`], ["DELETE", `/api/boletines/${id}`], ["GET", "/api/boletines/admin/todos"]]) {
    const sinSesion = await api(metodo, ruta, { cuerpo: datos([]) });
    assert.equal(sinSesion.status, 401, `${metodo} ${ruta} sin sesión dio ${sinSesion.status}`);
    const sinPermiso = await api(metodo, ruta, { token: comun, cuerpo: datos([]) });
    assert.equal(sinPermiso.status, 403, `${metodo} ${ruta} sin permiso dio ${sinPermiso.status}`);
  }
});

test("boletines: recorrido completo (borrador → publicar → leer → editar → borrar)", async () => {
  const admin = await crearUsuario(true);
  const p1 = await subirPagina(admin);
  const p2 = await subirPagina(admin);

  const creado = await api("POST", "/api/boletines", { token: admin, cuerpo: datos([p1, p2]) });
  assert.equal(creado.status, 201, creado.texto);
  assert.equal(creado.json.publicado, false, "arranca en borrador");
  assert.equal(creado.json.pdf, undefined);
  const id = creado.json.id;

  assert.equal((await api("GET", "/api/boletines")).json.length, 0, "el borrador no sale en el público");
  assert.equal((await api("GET", "/api/boletines/numero/1")).status, 404);
  assert.equal((await api("GET", "/api/boletines/admin/todos", { token: admin })).json.length, 1);

  const publicado = await api("PATCH", `/api/boletines/${id}/publicado`, { token: admin });
  assert.equal(publicado.json.publicado, true);
  const lista = await api("GET", "/api/boletines");
  assert.equal(lista.json.length, 1);
  assert.deepEqual(lista.json[0].imagenes, [p1, p2]);
  const uno = await api("GET", "/api/boletines/numero/1");
  assert.equal(uno.status, 200);
  assert.equal(uno.json.titulo, "La cultura que nos conecta");

  const duplicado = await api("POST", "/api/boletines", { token: admin, cuerpo: datos([p1]) });
  assert.equal(duplicado.status, 409, "no puede haber dos boletines con el mismo número");

  // Editar: sacar la segunda página borra su imagen de la base.
  const editado = await api("PUT", `/api/boletines/${id}`, { token: admin, cuerpo: { titulo: "Nuevo título", imagenes: [p1] } });
  assert.equal(editado.status, 200, editado.texto);
  assert.equal(editado.json.titulo, "Nuevo título");
  assert.equal((await fetch(BASE + p2, { headers: { "X-Forwarded-For": nuevaIp() } })).status, 404, "la página quitada se borró");
  assert.equal((await fetch(BASE + p1, { headers: { "X-Forwarded-For": nuevaIp() } })).status, 200);

  const borrado = await api("DELETE", `/api/boletines/${id}`, { token: admin });
  assert.equal(borrado.status, 200);
  assert.equal((await fetch(BASE + p1, { headers: { "X-Forwarded-For": nuevaIp() } })).status, 404, "al borrar el boletín se borran sus páginas");
  assert.equal((await api("GET", "/api/boletines")).json.length, 0);
});

test("boletines: validaciones (sin páginas, direcciones peligrosas, número inválido, textos)", async () => {
  const admin = await crearUsuario(true);
  const p = await subirPagina(admin);
  const malos = [
    ["sin páginas", datos([])],
    ["dirección javascript:", datos(["javascript:alert(1)"])],
    ["dirección data:", datos(["data:text/html;base64,AAAA"])],
    ["dirección con ..", datos(["/api/imagenes/../../etc/passwd"])],
    ["página vacía", datos([""])],
    ["objeto en la lista", datos([{ $ne: 1 }])],
    ["número 0", datos([p], { numero: 0 })],
    ["número decimal", datos([p], { numero: 1.5 })],
    ["número como objeto", datos([p], { numero: { $gt: 0 } })],
    ["mes 13", datos([p], { mes: 13 })],
    ["año 1900", datos([p], { anio: 1900 })],
    ["sin título", datos([p], { titulo: "" })],
    ["más de 60 páginas", datos(Array(61).fill(p))],
    ["más de 8 secciones", datos([p], { secciones: Array(9).fill({ titulo: "x", texto: "" }) })],
  ];
  for (const [nombre, cuerpo] of malos) {
    const r = await api("POST", "/api/boletines", { token: admin, cuerpo });
    assert.equal(r.status, 400, `${nombre} dio ${r.status}: ${r.texto}`);
  }
  assert.equal((await api("GET", "/api/boletines/admin/todos", { token: admin })).json.length, 0, "nada quedó guardado");
});

test("boletines: el texto se limpia (sin etiquetas HTML) y no se cuelan campos ajenos", async () => {
  const admin = await crearUsuario(true);
  const p = await subirPagina(admin);
  const r = await api("POST", "/api/boletines", { token: admin, cuerpo: datos([p], { numero: 7, titulo: "<script>alert(1)</script>Hola", pdf: "", archivo: "https://malo.com/x", publicado: "si" }) });
  assert.equal(r.status, 201, r.texto);
  assert.ok(!/[<>]/.test(r.json.titulo));
  assert.equal(r.json.archivo, "", "la dirección del PDF no se puede inventar");
  assert.equal(r.json.publicado, false, "publicado solo acepta true de verdad");
});

test("boletines: el PDF es opcional, se valida, se descarga como adjunto y se puede quitar", async () => {
  const admin = await crearUsuario(true);
  const p = await subirPagina(admin);
  const falso = await api("POST", "/api/boletines", { token: admin, cuerpo: datos([p], { numero: 20, pdf: Buffer.from("<html><script>alert(1)</script>").toString("base64") }) });
  assert.equal(falso.status, 400);
  const grande = await api("POST", "/api/boletines", { token: admin, cuerpo: datos([p], { numero: 21, pdf: Buffer.concat([Buffer.from("%PDF-1.4"), Buffer.alloc(3.2 * 1024 * 1024)]).toString("base64") }) });
  assert.equal(grande.status, 413);

  const ok = await api("POST", "/api/boletines", { token: admin, cuerpo: datos([p], { numero: 22, pdf: PDF, pdfNombre: 'a"\r\nSet-Cookie: x=1;/../..\\evil.pdf' }) });
  assert.equal(ok.status, 201, ok.texto);
  assert.equal(ok.json.pdf, undefined);
  assert.match(ok.json.archivo, /^\/api\/boletines\/[a-f0-9]{24}\/archivo$/);

  const antes = await fetch(BASE + ok.json.archivo, { headers: { "X-Forwarded-For": nuevaIp() } });
  assert.equal(antes.status, 404, "en borrador no se descarga");
  await api("PATCH", `/api/boletines/${ok.json.id}/publicado`, { token: admin });
  const pdf = await fetch(BASE + ok.json.archivo, { headers: { "X-Forwarded-For": nuevaIp() } });
  assert.equal(pdf.status, 200);
  assert.equal(pdf.headers.get("content-type"), "application/pdf");
  const disp = pdf.headers.get("content-disposition");
  assert.match(disp, /^attachment/);
  assert.ok(!/[\r\n]/.test(disp));
  assert.equal(pdf.headers.get("set-cookie"), null);
  assert.ok(!/JVBER|%PDF/.test((await api("GET", "/api/boletines")).texto), "las listas no incluyen el PDF");

  const sinPdf = await api("PUT", `/api/boletines/${ok.json.id}`, { token: admin, cuerpo: { quitarPdf: true } });
  assert.equal(sinPdf.status, 200, sinPdf.texto);
  assert.equal(sinPdf.json.archivo, "");
  assert.equal((await fetch(BASE + ok.json.archivo, { headers: { "X-Forwarded-For": nuevaIp() } })).status, 404);
});

test("boletines: números e ids raros no rompen nada ni devuelven datos", async () => {
  const r1 = await api("GET", "/api/boletines/numero/[$ne]=1");
  assert.equal(r1.status, 404);
  const r2 = await api("GET", "/api/boletines/numero/abc");
  assert.equal(r2.status, 404);
  const r3 = await api("GET", "/api/boletines/zzz/archivo");
  assert.equal(r3.status, 404);
  const r4 = await api("GET", "/api/boletines/numero/99999");
  assert.equal(r4.status, 404);
});
