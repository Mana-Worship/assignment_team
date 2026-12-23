(function () {
  'use strict';
  var IMG = 'img/';
  var SP = {
    agtr: { src: IMG + 'agtr.png', w: 280, h: 321 },
    drums: { src: IMG + 'drums.png', w: 279, h: 267 },
    egtr: { src: IMG + 'egtr.png', w: 275, h: 318 },
    bass: { src: IMG + 'bass.png', w: 261, h: 324 },
    keys: { src: IMG + 'keys.png', w: 441, h: 195 },
    violin: { src: IMG + 'violin.png', w: 253, h: 273 },
    mic: { src: IMG + 'mic.png', w: 103, h: 262 },
    stand: { src: IMG + 'stand.png', w: 209, h: 433 },
    logo: { src: IMG + 'logo.png', w: 310, h: 326 }
  };
  var CONF = window.MANA_CONFIG || {};
  var CFG = CONF.firebase || null;
  var ADMIN_HASH = CONF.adminHash || '';
  var CLOUD_PATH = 'mana_assignment_team_v1';
  var LOCAL_KEY = 'mana-assignment-team-v2';
  var SESSION_KEY = 'mana-assignment-admin';

  var $ = function (id) { return document.getElementById(id); };
  var uid = function () { return Math.random().toString(36).slice(2, 9); };
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var inViewer = !!window.claude;
  $('logoImg').src = SP.logo.src; $('logoImg').width = Math.round(50 * SP.logo.w / SP.logo.h);

  /* ---------- instruments ---------- */
  var TYPES = {
    drums:  { label: 'Drums',                  short: 'Drums',          multi: true,  w: 19,  hw: 8.6, vox: false },
    bass:   { label: 'Bass',                   short: 'Bass',           multi: true,  w: 19,  hw: 6.2 },
    egtr:   { label: 'Electric Guitar',        short: 'Electric Gtr',   multi: true,  w: 19,  hw: 6.2 },
    agtr:   { label: 'Electroacoustic Guitar', short: 'Electroacoustic', multi: true, w: 19,  hw: 6.2 },
    keys:   { label: 'Piano',                  short: 'Piano',          multi: false, w: 17,  hw: 8.2 },
    violin: { label: 'Violin',                 short: 'Violin',         multi: true,  w: 15,  hw: 4.6, vox: false },
    mic:    { label: 'Microphone',             short: 'Mic',            multi: false, w: 4.6, hw: 2.4, max: 5, vox: false }
  };
  var ORDER = ['drums', 'bass', 'egtr', 'agtr', 'keys', 'violin', 'mic'];
  var HGT = { drums: 19.4, bass: 18, egtr: 18, agtr: 18, keys: 7, violin: 15, mic: 10.5 };
  Object.keys(TYPES).forEach(function (k) { TYPES[k].w = HGT[k] * SP[k].w / SP[k].h; TYPES[k].hw = TYPES[k].w / 2 * .9; });
  var STH = 13.5, STW = STH * SP.stand.w / SP.stand.h;
  function sprH(t) { return TYPES[t].w * SP[t].h / SP[t].w; }
  /* accessories drawn beside an instrument: mic stand with boom (vox) and talkback wedge. Units: cqw (1% of stage width) */
  function accGeo(it) {
    var t = TYPES[it.type], H = sprH(it.type), A = it.x < .2 ? 1 : -1, out = [];
    if (it.vox && t.vox !== false) out.push({ k: 'stand', dx: A * (t.hw + STW / 2 - 1), dy: it.type === 'keys' ? 0 : H / 2 - STH / 2, w: STW, h: STH, flip: A > 0 ? -1 : 1 });
    return out;
  }
  var SLOTS = {
    drums: [[.13, .34]], bass: [[.35, .50]], egtr: [[.58, .28], [.45, .28]], agtr: [[.45, .28], [.60, .28]],
    keys: [[.80, .27]], violin: [[.91, .58]],
    mic: [[.52, .70], [.63, .70], [.74, .70], [.36, .76], [.86, .76]]
  };
  function bubble(t) { return '<span class="bub"><img alt="" src="' + SP[t].src + '"></span>'; }

  /* ---------- state ---------- */
  function fmtISO(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function nextWeekday(dow) { var d = new Date(); d.setDate(d.getDate() + ((dow - d.getDay() + 7) % 7)); return fmtISO(d); }
  function mk(type, name, x, y, extra) { return Object.assign({ id: uid(), type: type, name: name, x: x, y: y, multi: false, tb: false, vox: false, rot: 0 }, extra || {}); }
  var GROUPS = { thu: 'Noches del Espíritu Santo', wknd: 'Fin de semana' }, GORDER = ['thu', 'wknd'];
  function chans(v) { return String(v == null ? '' : v).replace(/[^0-9,]/g, '').replace(/,{2,}/g, ',').replace(/^,/, '').slice(0, 14); }
  function digits(v) { return String(v == null ? '' : v).replace(/[.,]/g, '').slice(0, 3); }
  function seed() {
    return [
      { id: 's1', group: 'thu', name: 'Noches del Espíritu Santo', date: nextWeekday(4), items: [
        mk('drums', 'Fher', .13, .34), mk('bass', 'Dannie', .35, .50, { tb: true, vox: true }),
        mk('mic', 'Fiorella', .52, .70), mk('mic', 'Morris', .63, .70), mk('mic', 'Emily', .74, .70),
        mk('keys', 'Brandy', .80, .27, { tb: true, vox: true }), mk('violin', 'Caro', .91, .58, { multi: true })
      ] },
      { id: 's2', group: 'wknd', name: 'Fin de semana', date: nextWeekday(6), items: [] }
    ];
  }
  function normalize(list) {
    var out = [];
    (Array.isArray(list) ? list : Object.keys(list || {}).map(function (k) { return list[k]; })).forEach(function (v) {
      if (!v) return;
      var items = Array.isArray(v.items) ? v.items : Object.keys(v.items || {}).map(function (k) { return v.items[k]; });
      var grp = GROUPS[v.group] ? v.group : (/fin|semana|s[aá]bado|domingo/i.test(v.name || '') ? 'wknd' : 'thu');
      out.push({ id: v.id || uid(), group: grp, name: GROUPS[grp], date: v.date || '', items: items.filter(function (i) { return i && TYPES[i.type]; }).map(function (i) {
        return { id: i.id || uid(), type: i.type, name: i.name || '', x: clamp(+i.x || .5, .05, .95), y: clamp(+i.y || .5, .1, .86), multi: !!i.multi, tb: !!i.tb, vox: !!i.vox, rot: clamp(+i.rot || 0, -180, 180), ic: !!i.ic, il: chans(i.il), vc: !!i.vc, vl: chans(i.vl), mo: !!i.mo, mn: digits(i.mn) };
      }) });
    });
    GORDER.forEach(function (g) { if (!out.some(function (v) { return v.group === g; })) out.push({ id: uid(), group: g, name: GROUPS[g], date: '', items: [] }); });
    return out;
  }
  var services, activeId, selId = null, isAdmin = false, dirty = false, cloud = null, lastWrite = 0, pendingRemote = null;
  try { var raw = localStorage.getItem(LOCAL_KEY); if (raw) services = normalize(JSON.parse(raw).services); } catch (e) {}
  if (!services || !services.length) services = seed();
  pickInitial();
  try { if (sessionStorage.getItem(SESSION_KEY) === '1') isAdmin = true; } catch (e) {}

  function byGroup(g) { return services.filter(function (v) { return v.group === g; }).sort(function (a, b) { return (a.date || '9999') < (b.date || '9999') ? -1 : (a.date || '9999') > (b.date || '9999') ? 1 : 0; }); }
  function upcoming(list) { var t = fmtISO(new Date()); return list.filter(function (v) { return v.date && v.date >= t; })[0] || list[0]; }
  function pickInitial() { var t = fmtISO(new Date()); var all = services.filter(function (v) { return v.date && v.date >= t; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; }); activeId = (all[0] || services[0]).id; }
  function addDays(iso, n) { var d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return fmtISO(d); }
  function chipLabel(iso) { if (!iso) return 'Sin fecha'; var d = new Date(iso + 'T12:00:00'); if (isNaN(d)) return 'Sin fecha'; var s = d.toLocaleDateString('es-CR', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/[.,]/g, ''); return s.charAt(0).toUpperCase() + s.slice(1); }
  function cur() { return services.filter(function (v) { return v.id === activeId; })[0] || services[0]; }
  function selItem() { return cur().items.filter(function (i) { return i.id === selId; })[0] || null; }
  function count(type) { return cur().items.filter(function (i) { return i.type === type; }).length; }
  function who(i) { return (i.name || 'Sin nombre') + ' (' + TYPES[i.type].short + ')'; }

  var stage = $('stage'), insp = $('insp'), toastEl = $('toast'), toastT = null, saveT = null, cloudT = null;
  function toast(msg) { toastEl.textContent = msg; toastEl.hidden = false; clearTimeout(toastT); toastT = setTimeout(function () { toastEl.hidden = true; }, 6000); }
  function setSync(s) {
    var t = { connecting: 'Conectando…', live: 'En vivo', local: 'Solo en este dispositivo', error: 'Sin conexión' }[s];
    $('sync').dataset.s = s; $('syncTxt').textContent = t;
  }
  function writeLocal() { try { localStorage.setItem(LOCAL_KEY, JSON.stringify({ services: services })); } catch (e) {} }
  function save() { if (isAdmin) { dirty = true; updateSaveUI(); } else writeLocal(); }
  function updateSaveUI() {
    ['saveBtn', 'saveBtn2'].forEach(function (id) {
      var b = $(id); if (!b) return;
      b.textContent = dirty ? 'Salvar' : 'Salvado'; b.classList.toggle('dirty', dirty); b.setAttribute('aria-label', dirty ? 'Salvar los cambios' : 'Todos los cambios están salvados');
    });
  }
  function pushCloud() {
    if (!cloud) return Promise.resolve(false);
    lastWrite = Date.now();
    return cloud.set(cloud.ref, { services: services, updatedAt: lastWrite }).then(function () { setSync('live'); return true; }).catch(function () { setSync('error'); return false; });
  }
  function commit() {
    if (!isAdmin) return;
    writeLocal(); dirty = false; updateSaveUI();
    if (!cloud) { toast('Salvado en este dispositivo'); lockAdmin(); return; }
    pushCloud().then(function (ok) {
      if (ok) { toast('Cambios salvados'); lockAdmin(); }
      else { dirty = true; updateSaveUI(); toast('No se pudo salvar en la nube. Intenta de nuevo.'); }
    });
  }
  window.addEventListener('beforeunload', function (e) { if (isAdmin && dirty) { e.preventDefault(); e.returnValue = ''; } });

  /* ---------- admin mode ---------- */
  var LOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  var OPEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 7.5-2"/></svg>';
  function applyMode() {
    document.querySelectorAll('[data-admin]').forEach(function (el) { el.hidden = !isAdmin; });
    var b = $('adminBtn'); b.classList.toggle('on', isAdmin);
    b.innerHTML = isAdmin ? OPEN + '<span>Admin · Salir</span>' : LOCK + '<span>Admin</span>';
    $('svcName').readOnly = true; $('svcDate').disabled = !isAdmin; updateSaveUI();
    stage.classList.toggle('ro', !isAdmin);
    $('svcDate').style.display = (!isAdmin && !cur().date) ? 'none' : '';
  }
  /* SHA-256 (constants derived from primes) so the page never holds the password itself */
  function sha256(msg) {
    var s = unescape(encodeURIComponent(msg)), K = [], H = [], n = 0, p = 2;
    function prime(x) { for (var i = 2; i * i <= x; i++) if (x % i === 0) return false; return true; }
    while (n < 64) { if (prime(p)) { if (n < 8) H[n] = (Math.pow(p, .5) % 1) * 4294967296 | 0; K[n] = (Math.pow(p, 1 / 3) % 1) * 4294967296 | 0; n++; } p++; }
    var w = [], l = s.length * 8, i, j;
    for (i = 0; i < s.length; i++) w[i >> 2] |= s.charCodeAt(i) << (24 - (i % 4) * 8);
    w[l >> 5] |= 0x80 << (24 - l % 32); w[(((l + 64) >> 9) << 4) + 15] = l;
    var rot = function (x, c) { return (x >>> c) | (x << (32 - c)); };
    for (j = 0; j < w.length; j += 16) {
      var W = [], a = H.slice(), t;
      for (i = 0; i < 64; i++) {
        if (i < 16) W[i] = w[j + i] | 0;
        else { var g0 = W[i - 15], g1 = W[i - 2]; W[i] = (W[i - 16] + (rot(g0, 7) ^ rot(g0, 18) ^ (g0 >>> 3)) + W[i - 7] + (rot(g1, 17) ^ rot(g1, 19) ^ (g1 >>> 10))) | 0; }
        var t1 = (a[7] + (rot(a[4], 6) ^ rot(a[4], 11) ^ rot(a[4], 25)) + ((a[4] & a[5]) ^ (~a[4] & a[6])) + K[i] + W[i]) | 0;
        var t2 = ((rot(a[0], 2) ^ rot(a[0], 13) ^ rot(a[0], 22)) + ((a[0] & a[1]) ^ (a[0] & a[2]) ^ (a[1] & a[2]))) | 0;
        a = [(t1 + t2) | 0, a[0], a[1], a[2], (a[3] + t1) | 0, a[4], a[5], a[6]];
      }
      for (i = 0; i < 8; i++) H[i] = (H[i] + a[i]) | 0;
    }
    return H.map(function (x) { return ('00000000' + (x >>> 0).toString(16)).slice(-8); }).join('');
  }
  
  function lockAdmin() {
    if (dirty) { try { var rw = localStorage.getItem(LOCAL_KEY); if (rw) { services = normalize(JSON.parse(rw).services); if (!services.some(function (v) { return v.id === activeId; })) pickInitial(); } } catch (e) {} }
    isAdmin = false; dirty = false; selId = null; try { sessionStorage.removeItem(SESSION_KEY); } catch (e) {}
    applyMode(); renderAll();
    if (pendingRemote) { var r = pendingRemote; pendingRemote = null; applyRemote(r); }
  }
  var discardArmed = false;
  $('adminBtn').addEventListener('click', function () {
    if (isAdmin) {
      if (dirty && !discardArmed) { discardArmed = true; setTimeout(function () { discardArmed = false; }, 5000); toast('Tienes cambios sin salvar. Toca Salvar, o toca Salir otra vez para descartarlos.'); return; }
      discardArmed = false; lockAdmin(); return;
    }
    $('adminPass').value = ''; $('adminPass').type = 'password'; $('pwEye').classList.remove('on'); $('authErr').textContent = ''; $('authModal').hidden = false;
    setTimeout(function () { $('adminPass').focus(); }, 40);
  });
  $('authModal').addEventListener('click', function (e) { if (e.target === $('authModal')) $('authModal').hidden = true; });
  $('pwEye').addEventListener('click', function () {
    var inp = $('adminPass'), show = inp.type === 'password';
    inp.type = show ? 'text' : 'password'; this.setAttribute('aria-pressed', show); this.setAttribute('aria-label', show ? 'Ocultar contraseña' : 'Mostrar contraseña'); this.classList.toggle('on', show); inp.focus();
  });
  $('authModal').addEventListener('click', function (e) { if (e.target === $('authModal')) $('authModal').hidden = true; });
  $('authForm').addEventListener('submit', function (e) {
    e.preventDefault();
    if (sha256($('adminPass').value) === ADMIN_HASH) {
      isAdmin = true; try { sessionStorage.setItem(SESSION_KEY, '1'); } catch (x) {}
      $('authModal').hidden = true; applyMode(); renderAll();
    } else { $('authErr').textContent = 'Clave incorrecta'; $('adminPass').select(); }
  });

  /* ---------- cloud sync (Firebase Realtime Database, like the Worship Planner) ---------- */
  function applyRemote(val) {
    services = normalize(val.services);
    if (!services.length) services = seed();
    if (!services.some(function (v) { return v.id === activeId; })) pickInitial();
    if (selId && !selItem()) selId = null;
    try { localStorage.setItem(LOCAL_KEY, JSON.stringify({ services: services })); } catch (e) {}
    renderAll();
  }
  function onSnap(snap) {
    var val = snap.val(); setSync('live');
    if (!val || !val.services) return;
    if (val.updatedAt && val.updatedAt === lastWrite) return;
    if (isAdmin && dirty) { return; }
    if (drag || pd) { pendingRemote = val; return; }
    applyRemote(val);
  }
  function initCloud() {
    import('https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js').then(function (A) {
      return import('https://www.gstatic.com/firebasejs/10.8.0/firebase-database.js').then(function (D) {
        var db = D.getDatabase(A.initializeApp(CFG));
        cloud = { ref: D.ref(db, CLOUD_PATH), set: D.set };
        D.onValue(cloud.ref, onSnap, function () { setSync('error'); });
        setTimeout(function () { if ($('sync').dataset.s === 'connecting') setSync('error'); }, 9000);
      });
    }).catch(function () { setSync('local'); });
  }

  /* ---------- auto-update: reload when a newer version of the page is published ---------- */
  (function () {
    if (!/^https?:$/.test(location.protocol)) return;
    var mine = (document.querySelector('script[src*="app.js"]') || {}).src || '';
    mine = (mine.match(/[?&]v=([^&]+)/) || [])[1] || '';
    function check() {
      if (!mine || document.hidden || (isAdmin && dirty)) return;
      fetch(location.pathname + '?_=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.text(); }).then(function (t) {
        var m = t.match(/app\.js\?v=([A-Za-z0-9]+)/);
        if (m && m[1] !== mine && !(isAdmin && dirty)) location.reload();
      }).catch(function () {});
    }
    setInterval(check, 45000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) check(); });
    window.addEventListener('focus', check);
  })();

  /* ---------- tabs & header ---------- */
  var tabsEl = $('tabs');
  var tabInd = document.createElement('span'); tabInd.className = 'tab-ind'; tabInd.setAttribute('aria-hidden', 'true');
  function moveInd(btn) {
    tabsEl.querySelectorAll('.tab').forEach(function (t) { t.setAttribute('aria-selected', String(t === btn)); });
    tabInd.style.left = btn.offsetLeft + 'px'; tabInd.style.width = btn.offsetWidth + 'px';
  }
  function placeInd() {
    var sel = tabsEl.querySelector('.tab[aria-selected="true"]'); if (!sel) return;
    tabInd.style.left = sel.offsetLeft + 'px'; tabInd.style.width = sel.offsetWidth + 'px';
    if (!tabInd.classList.contains('ready')) requestAnimationFrame(function () { requestAnimationFrame(function () { tabInd.classList.add('ready'); }); });
  }
  window.addEventListener('resize', placeInd);
  var swapT = null;
  function swapView(dir, fn) {
    var root = document.querySelector('.dev-body');
    if (!root || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) { fn(); return; }
    clearTimeout(swapT); root.style.setProperty('--dx', (dir * 90) + 'px'); root.classList.remove('swap-in'); root.classList.add('swap-out');
    swapT = setTimeout(function () {
      fn(); root.classList.remove('swap-out'); void root.offsetWidth; root.style.setProperty('--dx', (dir * -90) + 'px'); root.classList.add('swap-in');
      swapT = setTimeout(function () { root.classList.remove('swap-in'); }, 520);
    }, 230);
  }
  function renderTabs() {
    tabsEl.innerHTML = '';
    var cg = cur().group;
    GORDER.forEach(function (g) {
      var b = document.createElement('button');
      b.className = 'tab'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', g === cg);
      b.textContent = GROUPS[g];
      b.onclick = function () { var l = byGroup(g); if (!l.length || g === cg) return; moveInd(b); var dir = GORDER.indexOf(g) > GORDER.indexOf(cg) ? 1 : -1; swapView(dir, function () { activeId = upcoming(l).id; selId = null; renderAll(); }); };
      tabsEl.appendChild(b);
    });
    tabsEl.appendChild(tabInd);
    placeInd();
    renderDates();
  }
  function renderDates() {
    var el = $('dates'), cg = cur().group, list = byGroup(cg);
    el.innerHTML = '';
    list.forEach(function (v) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'dchip'; b.setAttribute('aria-pressed', v.id === activeId);
      b.textContent = chipLabel(v.date);
      b.onclick = function () { if (v.id === activeId) return; var dir = (v.date || '9') > (cur().date || '9') ? 1 : -1; swapView(dir, function () { activeId = v.id; selId = null; renderAll(); }); };
      el.appendChild(b);
    });
    var last = list.filter(function (v) { return v.date; }).pop();
    $('newDate').value = last ? addDays(last.date, 7) : nextWeekday(cg === 'thu' ? 4 : 6);
  }
  function renderHeader() {
    var v = cur();
    $('svcName').value = v.name; $('svcDate').value = v.date || '';
    $('delBtn').disabled = byGroup(v.group).length < 2;
  }
  $('svcDate').addEventListener('input', function (e) { if (!isAdmin) return; cur().date = e.target.value; renderDates(); save(); });
  $('saveBtn').addEventListener('click', commit);
  $('addDate').addEventListener('click', function () {
    if (!isAdmin) return;
    var d = $('newDate').value, g = cur().group;
    if (!d) { toast('Elige la fecha primero.'); $('newDate').focus(); return; }
    var ex = byGroup(g).filter(function (v) { return v.date === d; })[0];
    if (ex) { activeId = ex.id; selId = null; renderAll(); toast('Esa fecha ya existe. Te muestro su alineación.'); return; }
    var svc = { id: uid(), group: g, name: GROUPS[g], date: d, items: [] };
    services.push(svc); activeId = svc.id; selId = null; renderAll(); save();
    toast('Fecha agregada. Arma la alineación y toca Salvar.');
  });
  $('dupBtn').addEventListener('click', function () {
    if (!isAdmin) return;
    var v = cur(), nd = v.date ? addDays(v.date, 7) : '';
    var copy = { id: uid(), group: v.group, name: v.name, date: nd, items: v.items.map(function (i) { return Object.assign({}, i, { id: uid() }); }) };
    services.push(copy); activeId = copy.id; selId = null; renderAll(); save(); toast('Duplicado' + (nd ? ' para ' + chipLabel(nd) : '') + '. Cambia la fecha si hace falta.');
  });
  var delArmed = null;
  $('delBtn').addEventListener('click', function () {
    if (!isAdmin) return;
    var b = $('delBtn');
    if (!delArmed) { b.textContent = 'Confirmar eliminar'; b.classList.add('armed'); delArmed = setTimeout(resetDel, 3500); return; }
    resetDel();
    var id = activeId, g = cur().group; services = services.filter(function (v) { return v.id !== id; });
    activeId = upcoming(byGroup(g)).id; selId = null; renderAll(); save();
  });
  function resetDel() { clearTimeout(delArmed); delArmed = null; var b = $('delBtn'); b.textContent = 'Eliminar'; b.classList.remove('armed'); }

  /* ---------- palette (pointer events: mouse, pen and touch) ---------- */
  var palEl = $('palette');
  function buildPalette() {
    palEl.innerHTML = '';
    ORDER.forEach(function (t) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'pbtn'; b.dataset.type = t; 
      b.innerHTML = bubble(t) + '<span class="pl">' + TYPES[t].label + '</span>' + (TYPES[t].max ? '<span class="cnt"></span>' : '');
      palEl.appendChild(b);
    });
    saveBtn2 = document.createElement('button'); saveBtn2.type = 'button'; saveBtn2.id = 'saveBtn2'; saveBtn2.className = 'btn primary savebtn2'; palEl.appendChild(saveBtn2); saveBtn2.addEventListener('click', commit); updateSaveUI();
    palEl.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }
  var saveBtn2 = null;
  function updatePalette() {
    var n = count('mic'), full = n >= TYPES.mic.max, b = palEl.querySelector('[data-type="mic"]');
    b.disabled = full; b.querySelector('.cnt').textContent = n + '/' + TYPES.mic.max; b.title = full ? 'Máximo 5 micrófonos' : '';
  }
  var pd = null;
  function overStage(x, y) { var r = stage.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; }
  palEl.addEventListener('pointerdown', function (e) {
    if (!isAdmin) return;
    var b = e.target.closest('button[data-type]'); if (!b || b.disabled) return;
    pd = { type: b.dataset.type, sx: e.clientX, sy: e.clientY, active: false, ghost: null, id: e.pointerId };
    try { b.setPointerCapture(e.pointerId); } catch (x) {}
  });
  palEl.addEventListener('pointermove', function (e) {
    if (!pd || e.pointerId !== pd.id) return;
    if (!pd.active && Math.hypot(e.clientX - pd.sx, e.clientY - pd.sy) > 8) {
      pd.active = true;
      var g = document.createElement('div'); g.className = 'ghost'; g.style.width = Math.max(58, Math.min(110, TYPES[pd.type].w * 5)) + 'px';
      g.innerHTML = '<img alt="" src="' + SP[pd.type].src + '">'; document.body.appendChild(g); pd.ghost = g;
    }
    if (pd.active) {
      pd.ghost.style.left = e.clientX + 'px'; pd.ghost.style.top = e.clientY + 'px';
      stage.classList.toggle('drop', overStage(e.clientX, e.clientY));
      e.preventDefault();
    }
  });
  function endPalDrag(e, drop) {
    if (!pd) return;
    var p = pd; pd = null;
    if (p.ghost) p.ghost.remove();
    stage.classList.remove('drop');
    if (drop && p.active) {
      if (overStage(e.clientX, e.clientY)) { var r = stage.getBoundingClientRect(); addItem(p.type, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); }
    } else if (drop) { addDefault(p.type); }
    if (pendingRemote && !pd) { var rem = pendingRemote; pendingRemote = null; if (!(isAdmin && dirty)) applyRemote(rem); }
  }
  palEl.addEventListener('pointerup', function (e) { if (pd && e.pointerId === pd.id) endPalDrag(e, true); });
  palEl.addEventListener('pointercancel', function (e) { if (pd && e.pointerId === pd.id) endPalDrag(e, false); });
  palEl.addEventListener('click', function (e) {
    if (e.detail !== 0 || !isAdmin) return; /* keyboard only; pointer input is handled above */
    var b = e.target.closest('button[data-type]'); if (b && !b.disabled) addDefault(b.dataset.type);
  });

  function addDefault(type) {
    var items = cur().items, slots = SLOTS[type], pos = null;
    for (var i = 0; i < slots.length && !pos; i++) {
      var s = slots[i];
      var taken = items.some(function (it) { return Math.abs(it.x - s[0]) < .07 && Math.abs(it.y - s[1]) < .14; });
      if (!taken) pos = s;
    }
    if (!pos) pos = [.45 + Math.random() * .1, .42 + Math.random() * .1];
    addItem(type, pos[0], pos[1]);
  }
  function addItem(type, x, y) {
    if (TYPES[type].max && count(type) >= TYPES[type].max) { toast('Máximo ' + TYPES[type].max + ' micrófonos'); return; }
    var it = mk(type, '', clamp(x, .06, .94), clamp(y, .12, .84));
    cur().items.push(it);
    stage.appendChild(nodeEl(it));
    selId = it.id; syncSel(); updatePalette(); renderLineup(); renderInspector(); renderEmpty(); save();
    var inp = $('nameIn'); if (inp) { try { inp.focus({ preventScroll: true }); } catch (e) { inp.focus(); } }
  }

  /* ---------- stage ---------- */
  function nodeEl(it) {
    var el = document.createElement('div');
    el.className = 'node'; el.dataset.id = it.id; el.tabIndex = 0;
    el.style.cssText = '--w:' + TYPES[it.type].w + 'cqw;--h:' + sprH(it.type) + 'cqw';
    el.innerHTML = '<span class="flr"></span><img class="spr" alt="" draggable="false" src="' + SP[it.type].src + '"><span class="accw"></span><span class="nlabel"></span><span class="badges"></span>';
    setNode(el, it); return el;
  }
  function setNode(el, it) {
    el.style.left = (it.x * 100) + '%'; el.style.top = (it.y * 100) + '%';
    el.classList.toggle('sel', it.id === selId);
    el.querySelector('.spr').style.setProperty('--rot', (it.rot || 0) + 'deg');
    var lab = el.querySelector('.nlabel');
    lab.innerHTML = esc(it.name || TYPES[it.type].short) + (it.multi ? '<span class="bdg">MULTI</span>' : '') + (it.tb ? '<span class="tbn">Talkback</span>' : ''); lab.classList.toggle('empty-name', !it.name);
    el.querySelector('.badges').innerHTML = '';
    var geo = accGeo(it), sig = JSON.stringify(geo.map(function (g) { return [g.k, g.dx, g.flip]; })), aw = el.querySelector('.accw');
    if (aw.dataset.sig !== sig) {
      aw.dataset.sig = sig;
      aw.innerHTML = geo.map(function (g) {
        var im = '<img class="acc" alt="" draggable="false" src="' + SP[g.k].src + '" style="left:' + g.dx + 'cqw;top:' + g.dy + 'cqw;width:' + g.w + 'cqw;height:' + g.h + 'cqw;--flip:' + g.flip + '">';
        return im;
      }).join('');
    }
    el.setAttribute('aria-label', who(it) + (it.multi ? ', Multitrack' : '') + (it.vox && TYPES[it.type].vox !== false ? ', con micrófono' : '') + (it.tb ? ', Talkback' : ''));
  }
  function nodeFor(id) { return stage.querySelector('.node[data-id="' + id + '"]'); }
  function renderStage() { stage.innerHTML = ''; cur().items.forEach(function (it) { stage.appendChild(nodeEl(it)); }); renderEmpty(); }
  function renderEmpty() {
    var e = stage.querySelector('.empty'), none = cur().items.length === 0;
    if (none && !e) { e = document.createElement('div'); e.className = 'empty'; e.textContent = isAdmin ? 'Arrastra un instrumento aquí o tócalo arriba para empezar la alineación.' : 'Esta alineación todavía no está lista.'; stage.appendChild(e); }
    if (!none && e) e.remove();
  }
  function syncSel() { stage.querySelectorAll('.node').forEach(function (n) { n.classList.toggle('sel', n.dataset.id === selId); }); }
  function select(id) { selId = id; syncSel(); renderInspector(); renderLineup(); }
  function refreshNodes() { cur().items.forEach(function (it) { var n = nodeFor(it.id); if (n) setNode(n, it); }); }

  var drag = null;
  stage.addEventListener('pointerdown', function (e) {
    var n = e.target.closest('.node');
    if (!n) { if (selId) select(null); return; }
    var it = cur().items.filter(function (i) { return i.id === n.dataset.id; })[0]; if (!it) return;
    if (selId !== it.id) select(it.id);
    if (!isAdmin) return;
    drag = { it: it, n: n, sx: e.clientX, sy: e.clientY, ox: it.x, oy: it.y, r: stage.getBoundingClientRect(), moved: false, id: e.pointerId };
    try { n.setPointerCapture(e.pointerId); } catch (x) {}
  });
  stage.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    var dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if (!drag.moved && Math.hypot(dx, dy) < 3) return;
    drag.moved = true; e.preventDefault();
    drag.it.x = clamp(drag.ox + dx / drag.r.width, .06, .94);
    drag.it.y = clamp(drag.oy + dy / drag.r.height, .12, .84);
    setNode(drag.n, drag.it);
  });
  function endDrag(e) {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    var moved = drag.moved; drag = null; if (moved) save();
  }
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);
  stage.addEventListener('keydown', function (e) {
    var n = e.target.closest('.node'); if (!n || !isAdmin) return;
    var it = cur().items.filter(function (i) { return i.id === n.dataset.id; })[0]; if (!it) return;
    var step = .02, k = e.key;
    if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); removeItem(it.id); return; }
    var d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[k];
    if (d) { e.preventDefault(); it.x = clamp(it.x + d[0], .06, .94); it.y = clamp(it.y + d[1], .12, .84); setNode(n, it); save(); }
    if (k === 'Enter') { select(it.id); var inp = $('nameIn'); if (inp) inp.focus(); }
  });
  function removeItem(id) {
    var v = cur(); v.items = v.items.filter(function (i) { return i.id !== id; });
    var n = nodeFor(id); if (n) n.remove();
    if (selId === id) selId = null;
    updatePalette(); renderLineup(); renderInspector(); renderEmpty(); save();
  }

  /* ---------- detail & lineup ---------- */
  var fabRm = null;
  function updateFab() {
    if (!fabRm) { fabRm = document.createElement('button'); fabRm.type = 'button'; fabRm.id = 'fabRm'; fabRm.className = 'btn danger fab-rm'; fabRm.textContent = 'Quitar del escenario'; fabRm.addEventListener('click', function () { if (selId) removeItem(selId); }); document.body.appendChild(fabRm); }
    fabRm.hidden = !(isAdmin && selItem());
  }
  function numRow(label, note, swId, inId, on, ph, aria, multi) {
    return '<div class="switch-row has-num"><div><b>' + label + '</b><small>' + note + '</small></div><div class="sw-right"><input id="' + inId + '" class="num-in" type="text" ' + (multi ? 'inputmode="decimal" maxlength="14" style="width:92px"' : 'inputmode="numeric" pattern="[0-9]*" maxlength="3"') + ' placeholder="' + ph + '" aria-label="' + aria + '" autocomplete="off"><button id="' + swId + '" class="switch" type="button" role="switch" aria-label="' + label + '" aria-checked="' + !!on + '"></button></div></div>';
  }
  function wireNum(it, swId, inId, fOn, fNum, multi) {
    var sw = $(swId), inp = $(inId); inp.value = it[fNum] || '';
    sw.addEventListener('click', function () { it[fOn] = !it[fOn]; renderLineup(); renderInspector(); save(); });
    inp.addEventListener('input', function () {
      it[fNum] = (multi ? chans : digits)(inp.value); inp.value = it[fNum];
      if (it[fNum] && !it[fOn]) { it[fOn] = true; sw.setAttribute('aria-checked', 'true'); }
      renderLineup(); save();
    });
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') inp.blur(); });
  }
  function renderInspector() { renderInspector0(); }
  function renderInspector0() {
    var it = selItem();
    if (!it) {
      insp.innerHTML = '<div class="card-h">Detalle</div><p class="muted">' + (isAdmin ? 'Toca un instrumento del escenario para escribir el nombre de la persona y marcar Multitrack o Talkback.' : 'Toca un instrumento del escenario para ver quién lo toca.') + '</p>';
      return;
    }
    var t = TYPES[it.type];
    if (!isAdmin) {
      insp.innerHTML = '<div class="card-h">Detalle</div><div class="insp-top">' + bubble(it.type) + '<div><b>' + esc(t.label) + '</b></div></div>' +
        '<div class="ro-name">' + esc(it.name || 'Sin nombre') + (it.mo && it.mn ? '<span class="nb mon">Monitor ' + esc(it.mn) + '</span>' : '') + (it.vc && it.vl ? '<span class="nb voz">CH Voice ' + esc(it.vl) + '</span>' : '') + (it.ic && it.il ? '<span class="nb ins">CH Instrument ' + esc(it.il) + '</span>' : '') + '</div>' +
        '<div class="chips">' + (t.vox === false ? '' : '<span class="chip' + (it.vox ? '' : ' off') + '">Micrófono' + (it.vox ? '' : ': no') + '</span>') + '<span class="chip' + (it.multi ? '' : ' off') + '">Multitrack' + (it.multi ? '' : ': no') + '</span><span class="chip tb' + (it.tb ? '' : ' off') + '">Talkback' + (it.tb ? '' : ': no') + '</span><span class="chip num' + (it.vc ? '' : ' off') + '">Voz' + (it.vc ? (it.vl ? ' · línea ' + esc(it.vl) : '') : ': no') + '</span><span class="chip num' + (it.mo ? '' : ' off') + '">Monitor' + (it.mo ? (it.mn ? ' · ' + esc(it.mn) : '') : ': no') + '</span></div>';
      return;
    }
    var other = cur().items.filter(function (i) { return i.multi && i.id !== it.id; })[0];
    var multiNote = !t.multi ? 'Disponible en drums, bass, guitarras y violin.' : (other && !it.multi ? 'Hoy lo lleva ' + (other.name || TYPES[other.type].short) + '. Al activarlo pasa a esta persona.' : 'Una sola persona lleva el Multitrack.');
    insp.innerHTML =
      '<div class="card-h">Detalle</div>' +
      '<div class="insp-top">' + bubble(it.type) + '<div><b>' + esc(t.label) + '</b><small>Arrastra en el escenario para moverlo</small></div></div>' +
      '<div><label class="lbl" for="nameIn">Nombre de la persona</label><input id="nameIn" class="field" maxlength="18" placeholder="Ej. Fiorella" autocomplete="off"></div>' +
      '<div><label class="lbl" for="rotIn">Girar icono <b id="rotVal"></b></label><div class="rot-row"><button type="button" class="btn" id="rotL" aria-label="Girar a la izquierda">&#8634; 15°</button><input id="rotIn" type="range" min="-180" max="180" step="5" aria-label="Giro del icono"><button type="button" class="btn" id="rotR" aria-label="Girar a la derecha">15° &#8635;</button></div></div>' + (t.vox === false ? '' : '<div class="switch-row"><div><b>Microphone</b><small>Agrega un micrófono con pedestal y brazo, para quien también canta.</small></div><button id="swVox" class="switch" type="button" role="switch" aria-label="Microphone" aria-checked="' + it.vox + '"></button></div>') + '<div class="switch-row"><div><b>Multitrack</b><small>' + esc(multiNote) + '</small></div><button id="swMulti" class="switch" type="button" role="switch" aria-label="Multitrack" aria-checked="' + it.multi + '"' + (t.multi ? '' : ' disabled') + '></button></div>' +
      '<div class="switch-row"><div><b>Talkback</b><small>Quien tiene el talkback en este puesto.</small></div><button id="swTb" class="switch" type="button" role="switch" aria-label="Talkback" aria-checked="' + it.tb + '"></button></div>' +
      numRow('CH Instrument', 'Línea a la consola. Varios: 9,10', 'swIc', 'ilIn', it.ic, 'CH', 'Canal o canales del instrumento', true) +
      numRow('CH Voice', 'Línea a la consola. Varios: 9,10', 'swVc', 'vlIn', it.vc, 'CH', 'Canal o canales de la voz', true) +
      numRow('Monitor', 'Usa monitor. Escribe el número.', 'swMo', 'mnIn', it.mo, 'Monitor', 'Número de monitor') +
      '<button id="rmBtn" type="button" class="btn danger wide">Quitar del escenario</button>';
    var inp = $('nameIn'); inp.value = it.name;
    inp.addEventListener('input', function () { it.name = inp.value; var n = nodeFor(it.id); if (n) setNode(n, it); renderLineup(); save(); });
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') inp.blur(); });
    $('swMulti').addEventListener('click', function () {
      if (!t.multi) return;
      var on = !it.multi; cur().items.forEach(function (i) { i.multi = false; }); it.multi = on;
      refreshNodes(); renderLineup(); renderInspector(); save();
    });
    $('swTb').addEventListener('click', function () { it.tb = !it.tb; refreshNodes(); renderLineup(); renderInspector(); save(); });
    var ri = $('rotIn'), rv = $('rotVal'); ri.value = it.rot || 0; rv.textContent = (it.rot || 0) + '°';
    function setRot(v) { v = Math.round(v); if (v > 180) v -= 360; if (v < -180) v += 360; it.rot = v; ri.value = v; rv.textContent = v + '°'; var n = nodeFor(it.id); if (n) setNode(n, it); save(); }
    ri.addEventListener('input', function () { setRot(+ri.value); });
    $('rotL').addEventListener('click', function () { setRot((it.rot || 0) - 15); });
    $('rotR').addEventListener('click', function () { setRot((it.rot || 0) + 15); });
    var sv = $('swVox'); if (sv) sv.addEventListener('click', function () { it.vox = !it.vox; refreshNodes(); renderLineup(); renderInspector(); save(); });
    wireNum(it, 'swIc', 'ilIn', 'ic', 'il', true); wireNum(it, 'swVc', 'vlIn', 'vc', 'vl', true); wireNum(it, 'swMo', 'mnIn', 'mo', 'mn');
    $('rmBtn').addEventListener('click', function () { removeItem(it.id); });
  }
  function renderLineup() {
    var items = cur().items.slice().sort(function (a, b) { return a.x - b.x; });
    var el = $('lineup');
    $('lineCount').textContent = items.length + (items.length === 1 ? ' puesto' : ' puestos') + ' · Mics ' + count('mic') + '/' + TYPES.mic.max;
    if (!items.length) el.innerHTML = '<p class="muted">Todavía no hay instrumentos en este servicio.</p>';
    else el.innerHTML = items.map(function (i) {
      return '<button type="button" class="lrow' + (i.id === selId ? ' sel' : '') + '" data-id="' + i.id + '">' + bubble(i.type) +
        '<span class="who"><b class="' + (i.name ? '' : 'none') + '">' + esc(i.name || 'Sin nombre') + '</b><span>' + esc(TYPES[i.type].label) + '</span>' + ((i.ic || i.vc || i.mo || i.multi || i.tb || (i.vox && TYPES[i.type].vox !== false)) ? '<span class="nums">' + (i.vox && TYPES[i.type].vox !== false ? '<span class="np tg">MIC</span>' : '') + (i.multi ? '<span class="np tg">MULTI</span>' : '') + (i.tb ? '<span class="np tg">TB</span>' : '') + (i.ic ? '<span class="np ins">CH Instrument' + (i.il ? ': <b>' + esc(i.il) + '</b>' : '') + '</span>' : '') + (i.vc ? '<span class="np voz">CH Voice' + (i.vl ? ': <b>' + esc(i.vl) + '</b>' : '') + '</span>' : '') + (i.mo ? '<span class="np mon">Monitor' + (i.mn ? ': <b>' + esc(i.mn) + '</b>' : '') + '</span>' : '') + '</span>' : '') + '</span>' +
        '</button>';
    }).join('');
    var multi = cur().items.filter(function (i) { return i.multi; })[0], tbs = cur().items.filter(function (i) { return i.tb; });
    var ins = cur().items.filter(function (i) { return i.ic; }), voz = cur().items.filter(function (i) { return i.vc; }), mons = cur().items.filter(function (i) { return i.mo; });
    $('roles').innerHTML = '<div><b>Multitrack:</b> ' + (multi ? esc(who(multi)) : 'sin asignar') + '</div><div><b>Talkback:</b> ' + (tbs.length ? tbs.map(function (i) { return esc(who(i)); }).join(', ') : 'sin asignar') + '</div>' + (ins.length ? '<div><b>CH Instrument:</b> ' + ins.map(function (i) { return esc(who(i) + (i.il ? ' · ' + i.il : '')); }).join(', ') + '</div>' : '') + (voz.length ? '<div><b>CH Voice:</b> ' + voz.map(function (i) { return esc(who(i) + (i.vl ? ' · ' + i.vl : '')); }).join(', ') + '</div>' : '') + (mons.length ? '<div><b>Monitor:</b> ' + mons.map(function (i) { return esc(who(i) + (i.mn ? ' · ' + i.mn : '')); }).join(', ') + '</div>' : '');
  }
  $('lineup').addEventListener('click', function (e) { var r = e.target.closest('.lrow'); if (r) select(r.dataset.id); });

  function renderAll() { resetDel(); renderTabs(); renderHeader(); applyMode(); renderStage(); updatePalette(); renderLineup(); renderInspector(); }

  /* ---------- export to JPG ---------- */
  var imgCache = null;
  function loadSprites() {
    if (imgCache) return imgCache;
    var keys = Object.keys(SP);
    var pre = new Promise(function (r) {
      if (window.MANA_SPRITES) return r();
      var sc = document.createElement('script'); sc.src = IMG.replace(/img\/$/, '') + 'js/export-sprites.js';
      sc.onload = r; sc.onerror = r; document.head.appendChild(sc);
    });
    imgCache = pre.then(function () { return Promise.all(keys.map(function (k) {
      return new Promise(function (res) { var im = new Image(); im.onload = function () { res([k, im]); }; im.onerror = function () { res([k, null]); }; im.src = (window.MANA_SPRITES && window.MANA_SPRITES[k]) || SP[k].src; });
    })); }).then(function (list) { var m = {}; list.forEach(function (p) { m[p[0]] = p[1]; }); return m; });
    return imgCache;
  }
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function dateLabel(iso) {
    if (!iso) return '';
    var d = new Date(iso + 'T12:00:00'); if (isNaN(d)) return '';
    var s = d.toLocaleDateString('es-CR', { weekday: 'long', day: 'numeric', month: 'long' });
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  function withTimeout(p, ms) { return Promise.race([p, new Promise(function (r) { setTimeout(r, ms); })]); }
  async function buildCanvas() {
    var svc = cur();
    try { await withTimeout(Promise.all([document.fonts.load('700 40px "Space Grotesk"'), document.fonts.load('600 30px "Inter"')]), 1800); } catch (e) {}
    var imgs = await loadSprites();
    var DISP = '"Space Grotesk", system-ui, sans-serif', BODY = 'Inter, system-ui, sans-serif';
    var W = 1600, pad = 40, hdr = 210, gap = 34, sw = W - pad * 2, sh = Math.round(sw * .625);
    var multi = svc.items.filter(function (i) { return i.multi; })[0], tbs = svc.items.filter(function (i) { return i.tb; });
    var lines = [];
    if (multi) lines.push(['Multitrack', who(multi)]);
    if (tbs.length) lines.push(['Talkback', tbs.map(who).join(', ')]);
    var ci = svc.items.filter(function (i) { return i.ic; }), vz = svc.items.filter(function (i) { return i.vc; }), mn = svc.items.filter(function (i) { return i.mo; });
    if (ci.length) lines.push(['CH Instrument', ci.map(function (i) { return who(i) + (i.il ? ' · ' + i.il : ''); }).join(', ')]);
    if (vz.length) lines.push(['CH Voice', vz.map(function (i) { return who(i) + (i.vl ? ' · ' + i.vl : ''); }).join(', ')]);
    if (mn.length) lines.push(['Monitor', mn.map(function (i) { return who(i) + (i.mn ? ' · ' + i.mn : ''); }).join(', ')]);
    var footH = lines.length ? 50 + lines.length * 58 : 44;
    var H = hdr + gap + sh + footH;
    var cvs = document.createElement('canvas'); cvs.width = W; cvs.height = H;
    var ctx = cvs.getContext('2d');
    var bgG = ctx.createLinearGradient(0, 0, W, H); bgG.addColorStop(0, '#e9eefc'); bgG.addColorStop(.6, '#e6e8fa'); bgG.addColorStop(1, '#f3e6f2');
    ctx.fillStyle = bgG; ctx.fillRect(0, 0, W, H);
    /* header */
    var hg = ctx.createLinearGradient(0, 0, W, hdr); hg.addColorStop(0, '#080d29'); hg.addColorStop(1, '#1b2160');
    ctx.fillStyle = hg; ctx.fillRect(0, 0, W, hdr);
    var gl = ctx.createRadialGradient(W - 100, 0, 10, W - 100, 0, 560); gl.addColorStop(0, 'rgba(255,79,123,.5)'); gl.addColorStop(1, 'rgba(255,79,123,0)'); ctx.fillStyle = gl; ctx.fillRect(0, 0, W, hdr);
    var gl2 = ctx.createRadialGradient(60, 20, 10, 60, 20, 520); gl2.addColorStop(0, 'rgba(47,140,255,.45)'); gl2.addColorStop(1, 'rgba(47,140,255,0)'); ctx.fillStyle = gl2; ctx.fillRect(0, 0, W, hdr);
    var bar = ctx.createLinearGradient(0, 0, W, 0); bar.addColorStop(0, '#2f8cff'); bar.addColorStop(.35, '#7a4dff'); bar.addColorStop(.7, '#ff4f7b'); bar.addColorStop(1, '#ff9a3c');
    ctx.fillStyle = bar; ctx.fillRect(0, hdr - 8, W, 8);
    var lh = 150, lw = lh * SP.logo.w / SP.logo.h;
    if (imgs.logo) { ctx.save(); ctx.shadowColor = 'rgba(122,77,255,.7)'; ctx.shadowBlur = 28; ctx.drawImage(imgs.logo, pad, 28, lw, lh); ctx.restore(); }
    var tx = pad + lw + 44;
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    ctx.fillStyle = '#9fb0ff'; ctx.font = '600 28px ' + BODY; try { ctx.letterSpacing = '6px'; } catch (e) {}
    ctx.fillText('MANÁ ASSIGNMENT TEAM', tx, 76);
    try { ctx.letterSpacing = '0px'; } catch (e) {}
    var title = svc.name || 'Servicio', dl = dateLabel(svc.date);
    var fs = 72; ctx.font = '700 ' + fs + 'px ' + DISP; var maxT = W - tx - pad - (dl ? 440 : 0);
    while (ctx.measureText(title).width > maxT && fs > 36) { fs -= 4; ctx.font = '700 ' + fs + 'px ' + DISP; }
    ctx.fillStyle = '#fff'; ctx.fillText(title, tx, 156);
    if (dl) { ctx.textAlign = 'right'; ctx.fillStyle = '#cdd4ff'; ctx.font = '500 34px ' + BODY; ctx.fillText(dl, W - pad, 150); ctx.textAlign = 'left'; }
    /* stage */
    var sx = pad, sy = hdr + gap;
    ctx.save(); ctx.shadowColor = 'rgba(30,40,110,.32)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 24;
    var sg = ctx.createLinearGradient(0, sy, 0, sy + sh); sg.addColorStop(0, '#ffffff'); sg.addColorStop(.4, '#f4f6fe'); sg.addColorStop(1, '#dce2f6');
    ctx.fillStyle = sg; rr(ctx, sx, sy, sw, sh, 42); ctx.fill(); ctx.restore();
    ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(20,26,63,.38)'; ctx.font = '700 ' + Math.round(sw * .013) + 'px ' + BODY;
    try { ctx.letterSpacing = Math.round(sw * .0072) + 'px'; } catch (e) {}
    ctx.fillText('CONGREGACIÓN', sx + sw / 2, sy + sh - sw * .018);
    try { ctx.letterSpacing = '0px'; } catch (e) {}
    /* instruments */
    function floor(cx, cy, w) {
      ctx.save(); ctx.translate(cx, cy); ctx.scale(1, .13);
      var r = w * .5, g = ctx.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, 'rgba(20,26,63,.4)'); g.addColorStop(1, 'rgba(20,26,63,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    function sprite(im, cx, cy, w, h, rot) {
      if (!im) return;
      ctx.save(); ctx.shadowColor = 'rgba(20,26,63,.4)'; ctx.shadowBlur = sw * .012; ctx.shadowOffsetY = sw * .007;
      ctx.translate(cx, cy); if (rot) ctx.rotate(rot * Math.PI / 180); ctx.drawImage(im, -w / 2, -h / 2, w, h); ctx.restore();
    }
    svc.items.slice().sort(function (a, b) { return a.y - b.y; }).forEach(function (it) {
      var cx = sx + it.x * sw, cy = sy + it.y * sh, w = TYPES[it.type].w * sw / 100, h = sprH(it.type) * sw / 100;
      floor(cx, cy + h / 2 - sw * .004, w * .92);
      sprite(imgs[it.type], cx, cy, w, h, it.rot);
      accGeo(it).forEach(function (g) {
        var im = imgs[g.k]; if (!im) return;
        var gw = g.w * sw / 100, gh = g.h * sw / 100, gx = cx + g.dx * sw / 100, gy = cy + g.dy * sw / 100;
        ctx.save(); ctx.shadowColor = 'rgba(20,26,63,.4)'; ctx.shadowBlur = sw * .012; ctx.shadowOffsetY = sw * .007;
        ctx.translate(gx, gy); ctx.scale(g.flip, 1); ctx.drawImage(im, -gw / 2, -gh / 2, gw, gh); ctx.restore();
      });
      ctx.textAlign = 'center';
      var fsz = Math.round(sw * .0235);
      ctx.font = (it.name ? '700 ' : '500 ') + fsz + 'px ' + (it.name ? DISP : BODY);
      ctx.fillStyle = it.name ? '#141a3f' : '#5a638f';
      ctx.fillText(it.name || TYPES[it.type].short, cx, cy + h / 2 + sw * .004 + fsz * .88);
      var yTb = cy + h / 2 + sw * .004 + fsz * .88 + sw * .019, pc = 0;
      function pill(txt, bgc, brc, fgc) {
        var pf = Math.round(sw * .01204); ctx.font = '700 ' + pf + 'px ' + BODY; try { ctx.letterSpacing = Math.round(sw * .0012) + 'px'; } catch (e) {}
        var pw = ctx.measureText(txt).width + sw * .0204, ph = sw * .025, px = cx - pw / 2, py = yTb - pf * .95 - sw * .004 + pc * sw * .028;
        ctx.fillStyle = bgc; rr(ctx, px, py, pw, ph, ph / 2); ctx.fill(); ctx.strokeStyle = brc; ctx.lineWidth = Math.max(1.5, sw * .0013); ctx.stroke();
        ctx.fillStyle = fgc; ctx.textAlign = 'center'; ctx.fillText(txt, cx + sw * .0006, py + ph / 2 + pf * .36);
        try { ctx.letterSpacing = '0px'; } catch (e) {}
        pc++;
      }
      if (it.multi) pill('MULTI', 'rgba(40,190,110,.18)', '#4cae7c', '#12703f');
      if (it.tb) pill('TALKBACK', 'rgba(120,90,230,.14)', '#9a89e8', '#5a3fc0');
      var nl = [it.ic ? 'I' + (it.il || '') : '', it.vc ? 'V' + (it.vl || '') : '', it.mo ? 'M' + (it.mn || '') : ''].filter(Boolean).join('  ·  ');
      if (nl) { ctx.font = '700 ' + Math.round(sw * .0125) + 'px ' + BODY; ctx.fillStyle = '#2a3a9a'; ctx.textAlign = 'center'; ctx.fillText(nl, cx, cy + h / 2 + sw * .004 + fsz * .88 + sw * .019 + pc * sw * .028); }
    });
    /* footer */
    ctx.textAlign = 'left';
    lines.forEach(function (l, idx) {
      var y = sy + sh + 62 + idx * 58;
      ctx.fillStyle = '#5a638f'; ctx.font = '600 28px ' + BODY; ctx.fillText(l[0].toUpperCase(), pad, y);
      var lw2 = ctx.measureText(l[0].toUpperCase()).width;
      ctx.fillStyle = '#141a3f'; ctx.font = '700 34px ' + DISP; ctx.fillText(l[1], pad + lw2 + 26, y + 2);
    });
    return cvs;
  }
  function toBlob(c, type, q) { return new Promise(function (res) { c.toBlob(function (b) { res(b); }, type, q); }); }
  function fileName() { var n = (cur().name || 'alineacion').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, ''); return 'Assignment-' + (n || 'servicio') + (cur().date ? '-' + cur().date : '') + '.jpg'; }
  var jpgBlob = null, jpgFile = null, pngBlob = null, shareMsg = '';
  var modal = $('modal');
  async function openDone() {
    modal.hidden = false; $('preview').hidden = true; $('prevLoad').hidden = false; $('prevLoad').textContent = 'Preparando imagen…';
    jpgBlob = jpgFile = pngBlob = null;
    var dl = dateLabel(cur().date);
    shareMsg = 'Alineación: ' + (cur().name || 'Servicio') + (dl ? ' (' + dl + ')' : '');
    $('waBtn').href = 'https://wa.me/?text=' + encodeURIComponent(shareMsg);
    $('dlBtn').hidden = inViewer;
    $('shareHint').textContent = inViewer
      ? 'Al tocar WhatsApp se copia la imagen y se abre el chat con el mensaje: pégala en la conversación. También puedes mantener presionada la imagen para guardarla.'
      : 'En el celular, WhatsApp recibe la imagen directo. En computadora se copia la imagen y se abre el chat: pégala en la conversación.';
    try {
      var c = await buildCanvas();
      var url = c.toDataURL('image/jpeg', .92);
      jpgBlob = await toBlob(c, 'image/jpeg', .92); pngBlob = await toBlob(c, 'image/png');
      try { jpgFile = new File([jpgBlob], fileName(), { type: 'image/jpeg' }); } catch (e) { jpgFile = null; }
      $('preview').src = url; $('preview').hidden = false; $('prevLoad').hidden = true;
    } catch (e) { $('prevLoad').textContent = 'No se pudo preparar la imagen. Intenta de nuevo.'; }
  }
  function closeDone() { modal.hidden = true; }
  function copyImage() {
    if (!pngBlob || !navigator.clipboard || !window.ClipboardItem) { toast('Mantén presionada la imagen para guardarla y adjúntala en WhatsApp.'); return; }
    try {
      navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })])
        .then(function () { toast('Imagen copiada. Pégala en el chat de WhatsApp.'); })
        .catch(function () { toast('No se pudo copiar. Mantén presionada la imagen para guardarla.'); });
    } catch (e) { toast('No se pudo copiar. Mantén presionada la imagen para guardarla.'); }
  }
  $('doneBtn').addEventListener('click', openDone);
  $('closeM').addEventListener('click', closeDone);
  modal.addEventListener('click', function (e) { if (e.target === modal) closeDone(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { if (!modal.hidden) closeDone(); if (!$('authModal').hidden) $('authModal').hidden = true; } });
  $('copyBtn').addEventListener('click', copyImage);
  $('waBtn').addEventListener('click', function (e) {
    if (!jpgBlob) { e.preventDefault(); toast('Espera un momento, la imagen se está preparando.'); return; }
    if (jpgFile && navigator.canShare && navigator.canShare({ files: [jpgFile] })) {
      e.preventDefault(); navigator.share({ files: [jpgFile], text: shareMsg }).catch(function () {}); return;
    }
    copyImage(); /* the link itself then opens WhatsApp in a new tab */
  });
  $('dlBtn').addEventListener('click', function () {
    if (!jpgBlob) return;
    var a = document.createElement('a'); a.href = URL.createObjectURL(jpgBlob); a.download = fileName();
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  });

  /* ---------- theme (light / dark) ---------- */
  var THEME_KEY = 'mana-assignment-theme';
  var SUN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.3M12 19.2v2.3M2.5 12h2.3M19.2 12h2.3M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6"/></svg>';
  var MOON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg>';
  function setTheme(t, keep) {
    document.documentElement.dataset.theme = t;
    var b = $('themeBtn'); b.innerHTML = t === 'dark' ? SUN : MOON;
    b.setAttribute('aria-label', t === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'); b.title = b.getAttribute('aria-label');
    if (keep) { try { localStorage.setItem(THEME_KEY, t); } catch (e) {} }
  }
  var savedTheme = 'light'; try { savedTheme = localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light'; } catch (e) {}
  setTheme(savedTheme, false);
  $('themeBtn').addEventListener('click', function () { setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark', true); });

  buildPalette(); renderAll(); if (CFG) { setSync('connecting'); initCloud(); } else setSync('local');
})();
