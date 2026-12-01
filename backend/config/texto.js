// Un correo: algo@dominio.ext, sin espacios ni caracteres que sirvan para colar varios
// destinatarios o cabeceras (< > " , ; : ( ) [ ] \). Siempre se mide el largo ANTES de usarla.
const EMAIL_VALIDO = /^[^\s@<>",;:()[\]\\]+@[^\s@<>",;:()[\]\\]+\.[^\s@<>",;:()[\]\\]+$/;

// Convierte lo que llegue en un texto SEGURO. Si no es un texto ni un número
// (por ejemplo un objeto {"$ne": null} o un arreglo que mandó un atacante) devuelve "".
// Así nunca se hace String(objeto): eso podía romper con un error o dejar pasar
// un arreglo de un solo elemento como si fuera un texto.
function soloTexto(valor) {
  if (typeof valor === "string") return valor;
  if (typeof valor === "number" && Number.isFinite(valor)) return String(valor);
  return "";
}

// Saca < y > (evita meter etiquetas HTML) y los caracteres de control raros.
// Deja los saltos de línea y tabulaciones (para comentarios de varias líneas).
function limpiar(texto, max) {
  const limpio = soloTexto(texto)
    .replace(/[<>]/g, "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000D\u000E-\u001F\u007F]/g, "")
    .trim();
  if (max) return limpio.slice(0, max);
  return limpio;
}

// Igual que limpiar, pero para campos de UNA sola línea (nombre, asunto, teléfono...):
// los saltos de línea se convierten en espacios. Evita inyectar cabeceras en correos.
function limpiarLinea(texto, max) {
  const sinSaltos = soloTexto(texto).replace(/[\r\n\t\u2028\u2029]+/g, " ");
  return limpiar(sinSaltos, max);
}

module.exports = { EMAIL_VALIDO, soloTexto, limpiar, limpiarLinea };
