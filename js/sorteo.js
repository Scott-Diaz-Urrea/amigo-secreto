// Lógica pura del amigo secreto (sin DOM, se puede probar en Node).

// Sortea quién le regala a quién.
// ids: lista de ids de participantes.
// prohibidos(a, b): true si a NO puede regalarle a b (nunca se llama con a === b).
// Devuelve { asign: {regalaId: recibeId} } o { error } si no hay forma de cumplir las reglas.
export function sortear(ids, prohibidos, rnd = Math.random) {
  if (ids.length < 3) return { error: 'Se necesitan al menos 3 personas.' };
  const opciones = {};
  for (const a of ids) {
    opciones[a] = ids.filter(b => b !== a && !prohibidos(a, b));
    if (!opciones[a].length) return { error: 'Con las reglas actuales, a nadie le puede tocar regalarle a ' + a + '.', sinOpcion: a };
  }
  // Varios intentos con orden al azar: así cada sorteo válido tiene chance de salir.
  for (let intento = 0; intento < 40; intento++) {
    const orden = mezclar(ids.slice(), rnd).sort((x, y) => opciones[x].length - opciones[y].length);
    const usados = new Set();
    const asign = {};
    let pasos = 0;
    const ir = (i) => {
      if (++pasos > 20000) return false;
      if (i === orden.length) return true;
      const a = orden[i];
      for (const b of mezclar(opciones[a].slice(), rnd)) {
        if (usados.has(b)) continue;
        usados.add(b); asign[a] = b;
        if (ir(i + 1)) return true;
        usados.delete(b); delete asign[a];
      }
      return false;
    };
    if (ir(0)) return { asign };
    if (pasos <= 20000) break; // búsqueda completa sin solución: no existe
  }
  return { error: 'No hay forma de sortear respetando todas las reglas. Quita alguna exclusión.' };
}

function mezclar(a, rnd) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// Enlace personal: oculta el resultado para que no se lea a simple vista en el mensaje.
// No es cifrado de verdad: alcanza para un juego en familia, no para guardar secretos.
const CLAVE = 'amigo-secreto-carboncito';
export function codificar(obj) {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  const out = bytes.map((b, i) => b ^ CLAVE.charCodeAt(i % CLAVE.length));
  let s = '';
  out.forEach(b => { s += String.fromCharCode(b); });
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function decodificar(txt) {
  try {
    const b64 = txt.replace(/-/g, '+').replace(/_/g, '/');
    const s = atob(b64 + '==='.slice((b64.length + 3) % 4));
    const bytes = Uint8Array.from(s, (c, i) => c.charCodeAt(0) ^ CLAVE.charCodeAt(i % CLAVE.length));
    const obj = JSON.parse(new TextDecoder().decode(bytes));
    return obj && typeof obj.d === 'string' && typeof obj.r === 'string' ? obj : null;
  } catch (e) { return null; }
}
