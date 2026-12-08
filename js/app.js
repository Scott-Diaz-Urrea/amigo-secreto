// Amigo Secreto: grupos, participantes, exclusiones, sorteo y revelación (en el mismo teléfono o por enlace).
import { sortear, codificar, decodificar } from './sorteo.js';

const KEY = 'amigosecreto_v1';
const app = document.getElementById('app');
let data = cargar();

function cargar() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d && Array.isArray(d.grupos)) return d;
  } catch (e) {}
  return { grupos: [] };
}
function guardar() { localStorage.setItem(KEY, JSON.stringify(data)); }
const uid = () => Math.random().toString(36).slice(2, 9);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const grupo = id => data.grupos.find(g => g.id === id);
const persona = (g, id) => g.participantes.find(p => p.id === id);

function toast(txt) {
  const el = document.createElement('div');
  el.className = 'toast'; el.textContent = txt;
  document.getElementById('toasts').appendChild(el);
  setTimeout(() => el.remove(), 2800);
}
function fechaBonita(f) {
  if (!f) return '';
  const d = new Date(f + 'T12:00:00');
  return isNaN(d) ? f : d.toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' });
}

// ---------- Rutas (#/..., así el botón Atrás del celular funciona) ----------
function ruta() {
  const h = location.hash.replace(/^#\/?/, '');
  const [vista, a, b] = h.split('/');
  window.scrollTo(0, 0);
  if (vista === 'ver' && a) return verEnlace(a);
  if (vista === 'grupo' && grupo(a)) return b === 'sorteo' ? vistaSorteo(grupo(a)) : vistaGrupo(grupo(a));
  return vistaInicio();
}
window.addEventListener('hashchange', ruta);
const ir = h => { location.hash = h; };

// ---------- Inicio ----------
function vistaInicio() {
  const lista = data.grupos.map(g => {
    const n = g.participantes.length;
    const est = g.sorteo ? '🎁 Sorteado' : (n < 3 ? 'Faltan personas' : 'Listo para sortear');
    return `<button class="card grupo-card" data-ir="#/grupo/${g.id}${g.sorteo ? '/sorteo' : ''}">
      <span class="g-nombre">${esc(g.nombre)}</span>
      <span class="g-meta">${n} ${n === 1 ? 'persona' : 'personas'} · ${est}${g.fecha ? ' · ' + esc(fechaBonita(g.fecha)) : ''}</span>
    </button>`;
  }).join('');
  app.innerHTML = `
    <header class="hero">
      <div class="hero-ic">🎁</div>
      <h1>Amigo Secreto</h1>
      <p>Arma el grupo, sortea y cada uno ve a quién le regala, sin que nadie más lo sepa.</p>
    </header>
    <section>
      ${lista || '<p class="vacio">Todavía no tienes grupos. Crea el primero: familia, curso, oficina…</p>'}
      <button class="btn primario grande" data-act="nuevo">＋ Nuevo grupo</button>
    </section>
    <section class="card ayuda">
      <h2>¿Cómo funciona?</h2>
      <ol>
        <li>Anota a todos los que participan.</li>
        <li>Si quieres, marca quiénes no se pueden tocar entre sí (por ejemplo, parejas).</li>
        <li>Sortea. Luego cada uno ve su amigo secreto pasando este teléfono, o le mandas su enlace personal por WhatsApp.</li>
      </ol>
      <p class="nota">Todo queda guardado solo en este dispositivo. No hay cuentas ni se envía nada a ningún servidor.</p>
    </section>`;
}

// ---------- Grupo: datos, participantes y reglas ----------
function vistaGrupo(g) {
  const ps = g.participantes;
  const filas = ps.map(p => {
    const excl = g.exclusiones.filter(e => e.includes(p.id)).map(e => persona(g, e[0] === p.id ? e[1] : e[0])).filter(Boolean);
    return `<li class="persona">
      <div class="p-info">
        <b>${esc(p.nombre)}</b>
        ${p.gustos ? `<span class="p-sub">Le gusta: ${esc(p.gustos)}</span>` : ''}
        ${excl.length ? `<span class="p-sub excl">No le toca: ${excl.map(x => esc(x.nombre)).join(', ')}</span>` : ''}
      </div>
      <button class="icono" data-act="editarP" data-id="${p.id}" aria-label="Editar a ${esc(p.nombre)}">✏️</button>
    </li>`;
  }).join('');
  app.innerHTML = `
    <div class="barra"><button class="atras" data-ir="#/">← Grupos</button></div>
    <section class="card">
      <label>Nombre del grupo<input id="g-nombre" value="${esc(g.nombre)}" maxlength="40"></label>
      <div class="fila2">
        <label>Presupuesto<input id="g-pres" value="${esc(g.presupuesto)}" placeholder="Ej: $10.000" maxlength="30"></label>
        <label>Día del intercambio<input id="g-fecha" type="date" value="${esc(g.fecha)}"></label>
      </div>
      <label>Mensaje para todos (opcional)<textarea id="g-msg" rows="2" maxlength="200" placeholder="Ej: Nos juntamos en la casa de la abuela a las 20:00">${esc(g.mensaje)}</textarea></label>
    </section>
    <section class="card">
      <h2>Participantes <span class="cuenta">${ps.length}</span></h2>
      <form id="f-add" class="add">
        <input id="add-nombre" placeholder="Nombre" maxlength="30" autocomplete="off" enterkeyhint="done">
        <button class="btn primario">Agregar</button>
      </form>
      <ul class="personas">${filas || '<li class="vacio">Agrega al menos 3 personas.</li>'}</ul>
      <p class="nota">Toca ✏️ para agregar sus gustos, su teléfono (para mandarle el enlace) o a quién no le puede tocar.</p>
    </section>
    <section class="card">
      <label class="check"><input type="checkbox" id="g-evitar" ${g.evitarAnterior ? 'checked' : ''} ${g.anterior ? '' : 'disabled'}>
        <span>No repetir lo del sorteo anterior${g.anterior ? '' : ' <i>(disponible después del primer sorteo)</i>'}</span></label>
    </section>
    ${g.sorteo ? `<p class="aviso">Este grupo ya se sorteó. Si cambias participantes o reglas, hay que sortear de nuevo.</p>` : ''}
    <button class="btn primario grande" data-act="sortear" ${ps.length < 3 ? 'disabled' : ''}>🎲 ${g.sorteo ? 'Sortear de nuevo' : 'Sortear'}</button>
    ${g.sorteo ? `<button class="btn grande" data-ir="#/grupo/${g.id}/sorteo">Ver el sorteo actual</button>` : ''}
    <button class="btn peligro" data-act="borrarG">Borrar grupo</button>`;

  const campo = (id, k) => document.getElementById(id).addEventListener('change', e => { g[k] = e.target.value.trim(); guardar(); });
  campo('g-nombre', 'nombre'); campo('g-pres', 'presupuesto'); campo('g-fecha', 'fecha'); campo('g-msg', 'mensaje');
  document.getElementById('g-nombre').addEventListener('change', e => { if (!g.nombre) { g.nombre = 'Amigo secreto'; e.target.value = g.nombre; guardar(); } });
  document.getElementById('g-evitar').addEventListener('change', e => { g.evitarAnterior = e.target.checked; guardar(); });
  document.getElementById('f-add').addEventListener('submit', e => {
    e.preventDefault();
    const inp = document.getElementById('add-nombre');
    const nombre = inp.value.trim().replace(/\s+/g, ' ');
    if (!nombre) return;
    if (ps.some(p => p.nombre.toLowerCase() === nombre.toLowerCase())) { toast('Ya hay alguien con ese nombre. Agrega una inicial para distinguirlos.'); return; }
    if (ps.length >= 60) { toast('Máximo 60 personas por grupo.'); return; }
    ps.push({ id: uid(), nombre, tel: '', gustos: '' });
    cambioInvalida(g); guardar(); vistaGrupo(g);
    document.getElementById('add-nombre').focus();
  });
}

function cambioInvalida(g) {
  if (g.sorteo) { g.anterior = { asign: g.sorteo.asign }; g.sorteo = null; }
}

// Hoja para editar una persona: gustos, teléfono y exclusiones.
function editarPersona(g, id) {
  const p = persona(g, id);
  const otros = g.participantes.filter(o => o.id !== id);
  const yaExcl = o => g.exclusiones.some(e => e.includes(id) && e.includes(o.id));
  abrirHoja(`
    <h2>${esc(p.nombre)}</h2>
    <label>Nombre<input id="e-nombre" value="${esc(p.nombre)}" maxlength="30"></label>
    <label>Le gusta / ideas de regalo<textarea id="e-gustos" rows="2" maxlength="160" placeholder="Ej: chocolates, libros de misterio, talla M">${esc(p.gustos)}</textarea></label>
    <label>Teléfono para WhatsApp (opcional)<input id="e-tel" type="tel" inputmode="tel" value="${esc(p.tel)}" placeholder="+56 9 1234 5678"></label>
    <fieldset><legend>No le puede tocar con… (y al revés)</legend>
      <div class="chips">${otros.map(o => `<label class="chip"><input type="checkbox" value="${o.id}" ${yaExcl(o) ? 'checked' : ''}><span>${esc(o.nombre)}</span></label>`).join('') || '<i>No hay más personas todavía.</i>'}</div>
    </fieldset>
    <div class="hoja-acc">
      <button class="btn primario" data-act="guardarP">Guardar</button>
      <button class="btn peligro" data-act="quitarP">Quitar del grupo</button>
    </div>`, accion => {
    if (accion === 'guardarP') {
      const nombre = document.getElementById('e-nombre').value.trim().replace(/\s+/g, ' ');
      if (!nombre) { toast('El nombre no puede quedar vacío.'); return false; }
      if (otros.some(o => o.nombre.toLowerCase() === nombre.toLowerCase())) { toast('Ya hay alguien con ese nombre.'); return false; }
      const marcados = [...document.querySelectorAll('.chips input:checked')].map(i => i.value);
      const antes = g.exclusiones.filter(e => e.includes(id)).map(e => e[0] === id ? e[1] : e[0]).sort().join();
      const cambioReglas = antes !== marcados.slice().sort().join();
      p.nombre = nombre;
      p.gustos = document.getElementById('e-gustos').value.trim();
      p.tel = document.getElementById('e-tel').value.trim();
      g.exclusiones = g.exclusiones.filter(e => !e.includes(id)).concat(marcados.map(o => [id, o]));
      if (cambioReglas) cambioInvalida(g);
      guardar(); vistaGrupo(g); return true;
    }
    if (accion === 'quitarP') {
      if (!confirm('¿Quitar a ' + p.nombre + ' del grupo?')) return false;
      g.participantes = g.participantes.filter(o => o.id !== id);
      g.exclusiones = g.exclusiones.filter(e => !e.includes(id));
      cambioInvalida(g); guardar(); vistaGrupo(g); return true;
    }
  });
}

function hacerSorteo(g) {
  if (g.sorteo && !confirm('Ya hay un sorteo. Si sorteas de nuevo, los resultados anteriores dejan de valer. Si ya mandaste enlaces, tendrás que mandarlos de nuevo (los antiguos seguirían mostrando el sorteo viejo). ¿Seguir?')) return;
  if (g.sorteo) { g.anterior = { asign: g.sorteo.asign }; }
  const ex = new Set(g.exclusiones.map(e => e[0] + '|' + e[1]));
  const prev = g.evitarAnterior && g.anterior ? g.anterior.asign : {};
  const prohibido = (a, b) => ex.has(a + '|' + b) || ex.has(b + '|' + a) || prev[a] === b;
  const r = sortear(g.participantes.map(p => p.id), prohibido);
  if (r.error) {
    const quien = r.sinOpcion && persona(g, r.sinOpcion);
    alert(quien ? `Con las reglas actuales, ${quien.nombre} no tiene a quién regalarle. Quita alguna exclusión${g.evitarAnterior ? ' o desmarca "No repetir lo del sorteo anterior"' : ''}.` : r.error + (g.evitarAnterior ? ' También puedes desmarcar "No repetir lo del sorteo anterior".' : ''));
    return;
  }
  g.sorteo = { fecha: new Date().toISOString(), asign: r.asign, vistos: {}, token: uid() };
  guardar();
  ir('#/grupo/' + g.id + '/sorteo');
}

// ---------- Después del sorteo ----------
function vistaSorteo(g) {
  if (!g.sorteo) return vistaGrupo(g);
  const vistos = g.sorteo.vistos;
  const nVistos = g.participantes.filter(p => vistos[p.id]).length;
  app.innerHTML = `
    <div class="barra"><button class="atras" data-ir="#/">← Grupos</button><button class="atras" data-ir="#/grupo/${g.id}">Editar grupo</button></div>
    <header class="hero chico"><h1>${esc(g.nombre)}</h1>
      <p>${[g.presupuesto && 'Presupuesto: ' + esc(g.presupuesto), g.fecha && esc(fechaBonita(g.fecha))].filter(Boolean).join(' · ') || '¡Sorteo listo!'}</p></header>
    <section class="card">
      <h2>Pasa el teléfono 📱</h2>
      <p class="nota">Cada uno toca su nombre y mira su amigo secreto en privado. Ya lo vieron ${nVistos} de ${g.participantes.length}.</p>
      <div class="nombres">${g.participantes.map(p => `<button class="nombre ${vistos[p.id] ? 'visto' : ''}" data-act="revelar" data-id="${p.id}">${vistos[p.id] ? '✓ ' : ''}${esc(p.nombre)}</button>`).join('')}</div>
    </section>
    <section class="card">
      <h2>O manda enlaces personales 💌</h2>
      <p class="nota">Cada persona recibe un enlace que solo muestra SU amigo secreto. Ojo: si alguien abre el enlace de otro, lo verá; mándalo solo a su dueño.</p>
      <ul class="enlaces">${g.participantes.map(p => `<li><span>${esc(p.nombre)}</span>
        <span class="enl-acc">
          <button class="btn chico" data-act="wsp" data-id="${p.id}">WhatsApp</button>
          <button class="btn chico" data-act="copiar" data-id="${p.id}">Copiar</button>
        </span></li>`).join('')}</ul>
    </section>
    <details class="card spoiler"><summary>Ver todos los resultados (spoiler)</summary>
      <p class="nota">Solo para el organizador, por si alguien se olvida. Si tú también juegas, no lo abras.</p>
      <button class="btn" data-act="spoiler">Mostrar resultados</button><div id="spoiler"></div>
    </details>`;
}

function enlace(g, p) {
  const r = persona(g, g.sorteo.asign[p.id]);
  const payload = codificar({ d: p.nombre, r: r.nombre, g: g.nombre, b: g.presupuesto || '', f: g.fecha || '', m: g.mensaje || '', l: r.gustos || '', t: g.sorteo.token });
  return location.origin + location.pathname + '#/ver/' + payload;
}
function textoEnlace(g, p) {
  return `🎁 ${g.nombre}\nHola ${p.nombre}, ya se hizo el sorteo del amigo secreto. Abre tu enlace para ver a quién te toca regalarle (no se lo muestres a nadie 🤫):\n${enlace(g, p)}`;
}

// Pantalla de revelación privada en el mismo teléfono.
function revelar(g, id) {
  const p = persona(g, id);
  if (g.sorteo.vistos[id] && !confirm(p.nombre + ' ya vio su amigo secreto. ¿Mostrarlo otra vez?')) return;
  const r = persona(g, g.sorteo.asign[id]);
  abrirTelon({ d: p.nombre, r: r.nombre, l: r.gustos, b: g.presupuesto, f: g.fecha, m: g.mensaje }, () => {
    g.sorteo.vistos[id] = true; guardar(); vistaSorteo(g);
  });
}

// ---------- Telón: "¿Eres X?" → mantener presionado / tocar para ver ----------
function abrirTelon(info, alCerrar, desdeEnlace) {
  const ov = document.createElement('div');
  ov.className = 'telon';
  ov.innerHTML = `
    <div class="telon-in paso1">
      <div class="regalo">🎁</div>
      <h2>Hola, ${esc(info.d)}</h2>
      <p>Asegúrate de que nadie más esté mirando la pantalla.</p>
      <button class="btn primario grande" data-t="ver">Soy ${esc(info.d)}, mostrar</button>
      ${desdeEnlace ? '' : `<button class="btn grande" data-t="no">No soy ${esc(info.d)}</button>`}
    </div>`;
  document.body.appendChild(ov);
  document.body.classList.add('sin-scroll');
  const cerrar = () => { ov.remove(); document.body.classList.remove('sin-scroll'); };
  ov.addEventListener('click', e => {
    const t = e.target.closest('[data-t]');
    if (!t) return;
    if (t.dataset.t === 'no') return cerrar();
    if (t.dataset.t === 'ver') {
      ov.querySelector('.telon-in').outerHTML = `
        <div class="telon-in paso2">
          <p class="te-toca">Tu amigo secreto es…</p>
          <div class="caja" id="caja"><span class="tapa">🎁</span><span class="quien">${esc(info.r)}</span></div>
          ${info.l ? `<p class="gustos">💡 Le gusta: ${esc(info.l)}</p>` : ''}
          <div class="datos">
            ${info.b ? `<span>💰 Presupuesto: ${esc(info.b)}</span>` : ''}
            ${info.f ? `<span>📅 ${esc(fechaBonita(info.f))}</span>` : ''}
            ${info.m ? `<span>📝 ${esc(info.m)}</span>` : ''}
          </div>
          <p class="nota">Guarda el secreto 🤫</p>
          <button class="btn primario grande" data-t="listo">${desdeEnlace ? 'Ocultar' : 'Listo, ocultar y pasar el teléfono'}</button>
        </div>`;
      requestAnimationFrame(() => setTimeout(() => { const c = ov.querySelector('#caja'); if (c) c.classList.add('abierta'); confeti(ov); }, 350));
      return;
    }
    if (t.dataset.t === 'listo') { cerrar(); if (alCerrar) alCerrar(); }
  });
}

function confeti(cont) {
  const colores = ['#C62839', '#1F8A5C', '#F2B705', '#FFFFFF', '#3A7BD5'];
  for (let i = 0; i < 60; i++) {
    const c = document.createElement('i');
    c.className = 'confeti';
    c.style.left = Math.random() * 100 + '%';
    c.style.background = colores[i % colores.length];
    c.style.animationDelay = Math.random() * 0.6 + 's';
    c.style.animationDuration = 1.8 + Math.random() * 1.4 + 's';
    c.style.transform = 'rotate(' + Math.random() * 360 + 'deg)';
    cont.appendChild(c);
    setTimeout(() => c.remove(), 4000);
  }
}

// ---------- Vista de un enlace personal ----------
function verEnlace(codigo) {
  const info = decodificar(codigo);
  if (!info) {
    app.innerHTML = `<header class="hero"><div class="hero-ic">😕</div><h1>Enlace no válido</h1><p>Este enlace está incompleto. Pídele a quien organizó el amigo secreto que te lo mande de nuevo.</p></header>
      <button class="btn grande" data-ir="#/">Ir al inicio</button>`;
    return;
  }
  app.innerHTML = `
    <header class="hero">
      <div class="hero-ic">🎁</div>
      <h1>${esc(info.g || 'Amigo Secreto')}</h1>
      <p>Hola <b>${esc(info.d)}</b>, ya se hizo el sorteo.</p>
    </header>
    <button class="btn primario grande" data-act="abrirEnlace">Ver mi amigo secreto</button>
    <p class="nota centro">Si este enlace no es tuyo, ciérralo sin mirar 🙈. Si el organizador vuelve a sortear, te mandará un enlace nuevo: vale siempre el último que recibas.</p>
    <button class="btn" data-ir="#/">¿Quieres organizar tu propio amigo secreto?</button>`;
  app.querySelector('[data-act="abrirEnlace"]').addEventListener('click', () => abrirTelon(info, null, true));
}

// ---------- Hoja inferior genérica ----------
function abrirHoja(html, onAccion) {
  const ov = document.createElement('div');
  ov.className = 'hoja-fondo';
  ov.innerHTML = `<div class="hoja" role="dialog" aria-modal="true"><button class="icono cerrar" data-h="x" aria-label="Cerrar">✕</button>${html}</div>`;
  document.body.appendChild(ov);
  const cerrar = () => ov.remove();
  ov.addEventListener('click', e => {
    if (e.target === ov || e.target.closest('[data-h="x"]')) return cerrar();
    const b = e.target.closest('[data-act]');
    if (b) { e.stopPropagation(); if (onAccion(b.dataset.act)) cerrar(); }
  });
}

// ---------- Acciones globales ----------
document.addEventListener('click', e => {
  if (e.target.closest('.hoja-fondo, .telon')) return;
  const nav = e.target.closest('[data-ir]');
  if (nav) { ir(nav.dataset.ir); return; }
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const id = location.hash.split('/')[2];
  const g = grupo(id);
  switch (b.dataset.act) {
    case 'nuevo': {
      const ng = { id: uid(), nombre: 'Amigo secreto ' + new Date().getFullYear(), presupuesto: '', fecha: '', mensaje: '', participantes: [], exclusiones: [], evitarAnterior: false, sorteo: null, anterior: null };
      data.grupos.unshift(ng); guardar(); ir('#/grupo/' + ng.id); break;
    }
    case 'editarP': editarPersona(g, b.dataset.id); break;
    case 'sortear': hacerSorteo(g); break;
    case 'borrarG':
      if (confirm('¿Borrar el grupo "' + g.nombre + '" y su sorteo? No se puede deshacer.')) { data.grupos = data.grupos.filter(x => x !== g); guardar(); ir('#/'); }
      break;
    case 'revelar': revelar(g, b.dataset.id); break;
    case 'wsp': {
      const p = persona(g, b.dataset.id);
      const tel = (p.tel || '').replace(/[^\d]/g, '');
      const url = 'https://wa.me/' + (tel ? (tel.length === 9 && tel[0] === '9' ? '56' + tel : tel) : '') + '?text=' + encodeURIComponent(textoEnlace(g, p));
      window.open(url, '_blank', 'noopener');
      break;
    }
    case 'copiar': {
      const p = persona(g, b.dataset.id);
      const txt = textoEnlace(g, p);
      (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(
        () => toast('Copiado el mensaje para ' + p.nombre),
        () => prompt('Copia este mensaje:', txt));
      break;
    }
    case 'spoiler': {
      if (!confirm('¿Seguro? Vas a ver quién le regala a quién.')) return;
      document.getElementById('spoiler').innerHTML = '<ul class="resultados">' + g.participantes.map(p => `<li>${esc(p.nombre)} <span>→</span> ${esc(persona(g, g.sorteo.asign[p.id]).nombre)}</li>`).join('') + '</ul>';
      b.remove();
      break;
    }
  }
});

ruta();
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
