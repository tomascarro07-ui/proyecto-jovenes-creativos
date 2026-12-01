const MINIMO = 8;
const MAXIMO_BYTES = 72;

// Las contraseñas más usadas del mundo (y variantes típicas en español).
// Si alguien elige una de estas, un atacante la prueba en los primeros segundos.
const COMUNES = new Set([
  "12345678", "123456789", "1234567890", "12345678910", "87654321", "987654321", "0987654321", "11111111", "00000000",
  "password", "password1", "password12", "password123", "passw0rd", "p@ssw0rd", "p@ssword", "contrasenia", "contrasena",
  "contraseña", "contraseña1", "contraseña123", "clave123", "clave1234", "micontraseña", "micontrasenia", "qwertyui",
  "qwerty123", "qwertyuiop", "asdfghjk", "asdfghjkl", "zxcvbnm1", "abc12345", "abcd1234", "abcdefgh", "abcdefg1",
  "iloveyou", "letmein1", "welcome1", "admin123", "admin1234", "administrador", "usuario123", "monkey123", "dragon123",
  "football", "baseball", "superman", "princess", "sunshine", "whatever", "trustno1", "1q2w3e4r", "1qaz2wsx", "q1w2e3r4",
  "uruguay1", "uruguay123", "colonia123", "nodocultural", "nodo1234", "123123123", "12341234", "123456789a", "a1234567",
  "pass1234", "test1234", "hola1234", "holahola", "amigos123", "te quiero", "tequiero1", "tequiero123",
]);

function validarContrasenia(contrasenia, esNueva = false) {
  if (typeof contrasenia !== "string" || contrasenia.length < MINIMO) {
    if (esNueva) return "La nueva contraseña debe tener al menos 8 caracteres";
    return "La contraseña debe tener al menos 8 caracteres";
  }
  if (Buffer.byteLength(contrasenia, "utf8") > MAXIMO_BYTES) {
    return "La contraseña es demasiado larga (máximo 72 caracteres).";
  }
  if (esDebil(contrasenia)) {
    return "Esa contraseña es muy fácil de adivinar. Elegí otra más original.";
  }
  return "";
}

// Débil = está en la lista de comunes, es un solo carácter repetido, o una secuencia
// obvia (12345678, abcdefgh, 87654321) sin nada más.
function esDebil(contrasenia) {
  const minuscula = contrasenia.toLowerCase();
  if (COMUNES.has(minuscula)) return true;
  if (new Set(minuscula).size <= 2) return true;
  const secuencias = "01234567890 abcdefghijklmnopqrstuvwxyz qwertyuiop asdfghjkl zxcvbnm";
  const alReves = [...minuscula].reverse().join("");
  if (secuencias.includes(minuscula) || secuencias.includes(alReves)) return true;
  return false;
}

module.exports = { validarContrasenia, esDebil, MINIMO, MAXIMO_BYTES };
