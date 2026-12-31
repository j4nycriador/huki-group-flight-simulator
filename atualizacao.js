// HUKI: controles de vidro, pinturas de pista, PAPI, mapa de navegação e plano de voo
(() => {
  const $ = q => document.querySelector(q), R = 6371000, rad = Math.PI / 180;
  const el = (t, p, txt, id) => { const e = document.createElement(t); if (id) e.id = id; e.textContent = txt || ''; p?.append(e); return e; };
  const bt = (txt, p, f) => { const b = el('button', p, txt); b.onclick = f; return b; };
  const V = () => typeof Globo !== 'undefined' && Globo.viewer;
  el('style', document.head, `#pl button,.vidro{background:linear-gradient(160deg,#ffffff30,#0b1420b8 45%,#0b1420cc)!important;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);border:1px solid #ffffff55!important;border-radius:14px!important;box-shadow:inset 0 1px 0 #ffffff66,0 4px 14px #0006;color:#fff;text-shadow:0 1px 3px #000}
#pl button{min-height:44px;min-width:54px;flex-direction:column;gap:2px;font-size:11px;background-size:cover!important}#pl button svg{width:18px;height:18px}
#pl #mini{display:none}#nav,#pop,#plan{position:fixed;z-index:5}#nav{left:8px;top:90px;width:150px;height:150px;overflow:hidden}#nav.g{left:4vw;top:8vh;width:92vw;height:72vh}
#nav canvas{width:100%;height:100%;touch-action:none}#nav div{position:absolute;right:4px;bottom:4px;display:flex;gap:4px}#nav button{padding:4px 9px;min-width:30px}
#pop{right:12px;bottom:170px;display:grid;gap:6px;padding:8px}#pop button[aria-pressed=true]{outline:2px solid #5cc8ff}
#plan{left:50%;top:50%;translate:-50% -50%;width:min(90vw,340px);display:grid;gap:8px;padding:14px}#plan input{padding:10px;font-size:16px;border-radius:8px;color:#000}`);

  // ---------- Controles: ícones, fundos e menu de câmeras ----------
  const ICONES = { 'Flap −': 'chevrons-up', 'Flap +': 'chevrons-down', Freio: 'octagon', Spoiler: 'fold-vertical', Trem: 'circle-dot', 'Câmera': 'camera', Pausa: 'pause', Plano: 'route', Sair: 'log-out', Motores: 'power', '◀ Leme': 'arrow-left', 'Leme ▶': 'arrow-right' };
  let camAtual = 0;
  function vestir() {
    if ($('#pl').dataset.ok) return; $('#pl').dataset.ok = 1; camAtual = 0;
    document.querySelectorAll('#cmd button').forEach(b => {
      const t = b.textContent, icone = ICONES[t]; if (!icone) return;
      el('i', null).dataset.lucide = icone; const i = el('i'); i.dataset.lucide = icone; b.prepend(i);
      // fundos opcionais: suas fotos em fundos/1.jpg … 6.jpg
      const url = `fundos/${1 + Math.floor(Math.random() * 6)}.jpg`, f = new Image();
      f.onload = () => b.style.setProperty('background', `linear-gradient(#0b142099,#0b1420cc),url(${url}) center/cover`, 'important'); f.src = url;
      if (t === 'Câmera') { const trocar = b.onclick; b.onclick = () => menuCam(b, trocar); }
      if (t === 'Plano') b.onclick = plano;
    });
    lucide.createIcons();
  }
  function menuCam(botao, trocar) {
    $('#pop')?.remove(); const p = el('div', document.body, '', 'pop'); p.className = 'vidro';
    ['Traseira', 'Lateral', 'Alta', 'Livre'].forEach((n, i) => bt(n, p, () => { for (let k = (i - camAtual + 4) % 4; k; k--) trocar.call(botao); camAtual = i; p.remove(); }).setAttribute('aria-pressed', i === camAtual));
    setTimeout(() => addEventListener('pointerdown', function fora(e) { if (!p.contains(e.target)) { p.remove(); removeEventListener('pointerdown', fora); } }));
  }

  // ---------- Dados ----------
  const memo = {};
  const csv = n => memo[n] ||= (async () => {
    const url = 'https://davidmegginson.github.io/ourairports-data/' + n; let c, r;
    try { c = await caches.open('huki-ourairports'); r = await c.match(url); } catch {}
    if (!r) { r = await fetch(url); if (!r.ok) throw 0; try { await c.put(url, r.clone()); } catch {} }
    return Papa.parse(await r.text(), { header: true, skipEmptyLines: true }).data;
  })().catch(e => { delete memo[n]; throw e; });

  // ---------- Pinturas de pista e PAPI (por cima do terreno corrigido) ----------
  const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abfgcd', L: 'fed', C: 'afed', R: 'abfeg' };
  const POS = { a: [8, 0, 1.2, 3], g: [3.9, 0, 1.2, 3], d: [0, 0, 1.2, 3], f: [4.5, -1.2, 4.5, .7], b: [4.5, 1.2, 4.5, .7], e: [.2, -1.2, 4.5, .7], c: [.2, 1.2, 4.5, .7] };
  const pintadas = new Map(), papis = [];
  async function pintar(v) {
    const c = v.camera.positionCartographic; if (c.height > 12000) return;
    const cache = await caches.open('huki-infra');
    for (const req of await cache.keys()) {
      if (!req.url.includes('/osm/') || pintadas.has(req.url)) continue;
      const els = (await (await cache.match(req)).json()).elements, g0 = els.find(e => e.geometry)?.geometry[0];
      if (!g0 || Math.hypot(g0.lat - c.latitude / rad, g0.lon - c.longitude / rad) > .09) continue;
      pintadas.set(req.url, []);
      const icao = req.url.split('/').pop(), dados = (await csv('runways.csv')).filter(r => r.airport_ident === icao);
      for (const w of els.filter(e => e.tags?.aeroway === 'runway' && e.geometry && /\//.test(e.tags.ref))) pista(v, w, dados, pintadas.get(req.url));
    }
  }
  function pista(v, w, dados, lista) {
    const A = w.geometry[0], B = w.geometry.at(-1), k = 111320 * Math.cos(A.lat * rad);
    const dx = (B.lon - A.lon) * k, dy = (B.lat - A.lat) * 111320, L = Math.hypot(dx, dy);
    const nomes = w.tags.ref.split('/'), linha = dados.find(r => nomes.includes(r.le_ident));
    const larg = parseFloat(w.tags.width) || linha?.width_ft * .3048; if (!larg || L < 500) return;
    const rumoAB = (Math.atan2(dx, dy) / rad + 360) % 360, dif = n => Math.abs((parseInt(n) * 10 - rumoAB + 540) % 360 - 180);
    if (dif(nomes[1]) < dif(nomes[0])) nomes.reverse(); // nomes[0] é quem pousa de A para B
    const brancas = [], borracha = [];
    for (const [ini, ux, uy, nome] of [[A, dx / L, dy / L, nomes[0]], [B, -dx / L, -dy / L, nomes[1]]]) {
      const pt = (s, t) => [ini.lon + (ux * s + uy * t) / k, ini.lat + (uy * s - ux * t) / 111320];
      const ret = (s, t, comp, lg, alvo = brancas) => alvo.push([pt(s, t - lg / 2), pt(s + comp, t - lg / 2), pt(s + comp, t + lg / 2), pt(s, t + lg / 2)].flat());
      for (let i = 0; i < 6; i++) for (const l of [-1, 1]) ret(6, l * (3 + i * (larg / 2 - 6) / 6), 30, 1.8);
      const num = nome.replace(/\D/g, '').padStart(2, '0'), letra = nome.replace(/\d/g, '');
      const glifo = (ch, s, t) => [...(SEG[ch] || '')].forEach(q => { const [a, b, comp, lg] = POS[q]; ret(s + a, t + b * 1.4, comp, lg * 1.2); });
      if (letra) glifo(letra, 42, 0); [...num].forEach((ch, i) => glifo(ch, letra ? 56 : 46, i ? 4 : -4));
      for (let s = 80; s + 30 < L / 2; s += 50) ret(s, 0, 30, .9);
      ret(0, larg / 2 - 1.5, L / 2, .9); ret(0, 1.5 - larg / 2, L / 2, .9);
      if (L > 1200) for (const l of [-1, 1]) { ret(400, l * 9, 45, 7); for (const s of [150, 300, 600]) ret(s, l * 9, 22, 3); ret(250, l * 4, 250, 1.6, borracha); }
    }
    const camada = (polis, cor) => lista.push(v.scene.groundPrimitives.add(new Cesium.GroundPrimitive({ classificationType: Cesium.ClassificationType.TERRAIN,
      geometryInstances: polis.map(p => new Cesium.GeometryInstance({ geometry: new Cesium.PolygonGeometry({ polygonHierarchy: new Cesium.PolygonHierarchy(Cesium.Cartesian3.fromDegreesArray(p)) }),
        attributes: { color: Cesium.ColorGeometryInstanceAttribute.fromColor(cor) } })), appearance: new Cesium.PerInstanceColorAppearance({ flat: false, translucent: true }) })));
    camada(borracha, Cesium.Color.BLACK.withAlpha(.3)); camada(brancas, Cesium.Color.fromCssColorString('#e8e8e2'));
    // PAPI agora é feito pelo navegacao.js
  }
  async function papi(v, w) { // só onde o OSM mapeia o PAPI
    const m = w.geometry[Math.floor(w.geometry.length / 2)];
    const q = `[out:json][timeout:20];node[navigationaid=papi](around:2000,${m.lat},${m.lon});out;`;
    const itens = (await (await fetch('https://overpass-api.de/api/interpreter?data=' + encodeURIComponent(q))).json()).elements;
    for (const n of itens) {
      if (papis.some(p => p.id === n.id)) continue;
      const c = Cesium.Cartographic.fromDegrees(n.lon, n.lat); await Cesium.sampleTerrainMostDetailed(v.terrainProvider, [c]);
      const A = w.geometry[0], B = w.geometry.at(-1), perto = p => Math.hypot(p.lat - n.lat, p.lon - n.lon);
      const [ini, fim] = perto(A) < perto(B) ? [A, B] : [B, A], k = Math.cos(n.lat * rad);
      const rumo = Math.atan2((fim.lon - ini.lon) * k, fim.lat - ini.lat); // ao longo da pista
      const luzes = [0, 1, 2, 3].map(i => { const d = (i - 1.5) * 9;
        const pos = Cesium.Cartesian3.fromDegrees(n.lon + Math.cos(rumo) * d / (111320 * k), n.lat - Math.sin(rumo) * d / 111320, c.height + .8);
        return v.entities.add({ position: pos, box: { dimensions: new Cesium.Cartesian3(1.6, 1, .8), material: Cesium.Color.ORANGE }, point: { pixelSize: 6, color: Cesium.Color.WHITE } }); });
      papis.push({ id: n.id, c, rumo, luzes });
    }
  }
  function corPapi(v) {
    const o = v.camera.positionCartographic;
    for (const p of papis) {
      const n = (o.latitude - p.c.latitude) * R, e = (o.longitude - p.c.longitude) * R * Math.cos(p.c.latitude);
      const antes = -(n * Math.cos(p.rumo) + e * Math.sin(p.rumo)) > 0;
      const ang = Math.atan2(o.height - p.c.height, Math.hypot(n, e)) / rad, noite = v.scene.context.uniformState.sunDirectionWC;
      const escuro = noite && Cesium.Cartesian3.dot(noite, Cesium.Cartesian3.normalize(p.luzes[0].position.getValue(v.clock.currentTime), new Cesium.Cartesian3())) < .05;
      p.luzes.forEach((l, i) => { l.point.show = antes; l.point.pixelSize = escuro ? 9 : 6; l.point.color = ang > [3.5, 3.17, 2.83, 2.5][i] ? Cesium.Color.WHITE : Cesium.Color.RED; });
    }
  }

  // ---------- Mapa de navegação e plano de voo ----------
  let nav, tela, zoom = 4000, desloc = [0, 0], trilha = [], rota = [], terra = [], aeros = [];
  fetch('https://cdn.jsdelivr.net/gh/nvkelso/natural-earth-vector@v5.1.2/geojson/ne_50m_admin_0_countries.geojson').then(r => r.json())
    .then(j => terra = j.features.flatMap(f => f.geometry.type === 'Polygon' ? f.geometry.coordinates : f.geometry.coordinates.flat())).catch(() => {});
  function criarNav() {
    nav = el('div', document.body, '', 'nav'); nav.className = 'vidro'; tela = el('canvas', nav); const c = el('div', nav);
    bt('+', c, () => zoom *= 2); bt('−', c, () => zoom = Math.max(50, zoom / 2)); bt('⌖', c, () => desloc = [0, 0]); bt('⤢', c, () => nav.classList.toggle('g'));
    let a; tela.onpointerdown = e => { a = [e.clientX, e.clientY]; tela.setPointerCapture(e.pointerId); };
    tela.onpointerup = tela.onpointercancel = () => a = null;
    tela.onpointermove = e => { if (!a) return; desloc[0] -= (e.clientX - a[0]) / zoom; desloc[1] += (e.clientY - a[1]) / zoom; a = [e.clientX, e.clientY]; };
    csv('airports.csv').then(d => aeros = d.filter(x => /large|medium/.test(x.type))).catch(() => {});
  }
  function plano() {
    $('#plan')?.remove(); const p = el('div', document.body, '', 'plan'); p.className = 'vidro';
    const campos = ['Origem', 'Destino', 'Alternativo (opcional)'].map(t => { const i = el('input', p); i.placeholder = t + ' (ICAO/IATA)'; return i; });
    const msg = el('span', p);
    bt('Traçar rota', p, async () => {
      try { const d = await csv('airports.csv');
        const r = campos.map(i => { const q = i.value.trim().toUpperCase(); return q && d.find(x => x.ident === q || x.iata_code === q); });
        if (!r[0] || !r[1]) return msg.textContent = 'Confira origem e destino.';
        rota = r.filter(Boolean).map(a => ({ id: a.ident, lat: +a.latitude_deg, lon: +a.longitude_deg }));
        const [a, b] = rota, h = Math.sin((b.lat - a.lat) * rad / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((b.lon - a.lon) * rad / 2) ** 2;
        msg.textContent = `${a.id} → ${b.id}: ${Math.round(2 * R * Math.asin(Math.sqrt(h)) / 1852)} NM (linha direta)`;
      } catch { msg.textContent = 'Sem acesso à base.'; }
    });
    bt('Fechar', p, () => p.remove());
  }
  function desenhar(lat, lon, hdg) {
    const w = tela.width = tela.clientWidth, h = tela.height = tela.clientHeight, x = tela.getContext('2d'), k = Math.cos(lat * rad);
    const cx = lon + desloc[0], cy = lat + desloc[1], P = (a, b) => [w / 2 + (a - cx) * k * zoom, h / 2 - (b - cy) * zoom];
    const linha = (pts, cor, lg, tr = []) => { x.beginPath(); pts.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](...P(...p))); x.strokeStyle = cor; x.lineWidth = lg; x.setLineDash(tr); x.stroke(); };
    terra.forEach(t => linha(t, '#5a5a5a', 1));
    if (zoom > 1500) for (const [g, t] of solo) linha(g, t === 'runway' ? '#f2f2f2' : '#777', t === 'runway' ? Math.max(3, zoom / 2500) : 1);
    x.font = '10px sans-serif';
    let n = 0; for (const a of aeros) { if (zoom < 150 && a.type !== 'large_airport') continue; const [px, py] = P(+a.longitude_deg, +a.latitude_deg);
      if (px < 0 || py < 0 || px > w || py > h) continue; x.fillStyle = '#bdbdbd'; x.fillRect(px - 2, py - 2, 4, 4); if (zoom > 80) x.fillText(a.ident, px + 4, py); if (++n > 150) break; }
    linha(rota.slice(0, 2).map(p => [p.lon, p.lat]), '#ffffff', 2, [7, 5]);
    rota.forEach((p, i) => { x.fillStyle = ['#fff', '#fff', '#aaa'][i]; x.fillText(['▲ ', '◎ ', 'ALT '][i] + p.id, ...P(p.lon, p.lat)); });
    linha(trilha, '#8c8c8c', 4);
    for (const b of window.TRAFEGO?.lista?.() || []) { const [px, py] = P(...b.p); x.fillStyle = '#888'; x.fillRect(px - 3, py - 3, 6, 6); if (zoom > 2000) x.fillText(b.mat, px + 5, py); }
    x.save(); x.translate(...P(lon, lat)); x.rotate(hdg * rad); x.fillStyle = '#fff'; x.shadowColor = '#000'; x.shadowBlur = 6;
    x.beginPath(); x.moveTo(0, -10); x.lineTo(7, 8); x.lineTo(0, 4); x.lineTo(-7, 8); x.fill(); x.restore();
  }
  // ---------- EMAS de Congonhas: plataforma plana sobre pilares (medidas da carta ADC) ----------
  let emas = [], emasEm = null, montando = false;
  async function criarEmas(v) {
    const c = v.camera.positionCartographic;
    if (montando || emasEm === v.terrainProvider || c.height > 8000 || Math.hypot(c.latitude / rad + 23.627, c.longitude / rad + 46.655) > .08) return;
    const cache = await caches.open('huki-infra'), req = (await cache.keys()).find(r => r.url.endsWith('/osm/SBSP')); if (!req) return;
    const pts = (await (await cache.match(req)).json()).elements.filter(e => e.geometry && e.tags?.aeroway === 'runway' && e.tags.ref?.includes('17R')).flatMap(e => e.geometry).sort((a, b) => a.lat - b.lat);
    if (pts.length < 2) return;
    montando = true;
    try {
      const prov = v.terrainProvider, sul = pts[0], norte = pts.at(-1), k = 111320 * Math.cos(sul.lat * rad);
      const dx = (norte.lon - sul.lon) * k, dy = (norte.lat - sul.lat) * 111320, L = Math.hypot(dx, dy);
      const lisas = [], conc = [], M = Cesium.MaterialAppearance.MaterialSupport.TEXTURED;
      const altura = async p => (await Cesium.sampleTerrainMostDetailed(prov, p.map(q => Cesium.Cartographic.fromDegrees(...q)))).map(x => x.height);
      for (const [ini, sentido, comp] of [[norte, 1, 72], [sul, -1, 64]]) {
        const ux = sentido * dx / L, uy = sentido * dy / L, az = Math.atan2(ux, uy);
        const em = (s, t) => [ini.lon + (ux * s + uy * t) / k, ini.lat + (uy * s - ux * t) / 111320];
        const [topo] = await altura([em(0, 0)]);
        const caixa = (s, t, z, x, y, alt, giro, cor) => { const geo = { dimensions: new Cesium.Cartesian3(x, y, alt), vertexFormat: cor ? Cesium.PerInstanceColorAppearance.VERTEX_FORMAT : M.vertexFormat };
          (cor ? lisas : conc).push(new Cesium.GeometryInstance({ geometry: Cesium.BoxGeometry.fromDimensions(geo),
            modelMatrix: Cesium.Transforms.headingPitchRollToFixedFrame(Cesium.Cartesian3.fromDegrees(...em(s, t), z), new Cesium.HeadingPitchRoll(az + giro - Math.PI / 2, 0, 0)),
            attributes: cor ? { color: Cesium.ColorGeometryInstanceAttribute.fromColor(Cesium.Color.fromCssColorString(cor)) } : {} })); };
        caixa(comp / 2, 0, topo - .55, comp, 47.4, 1.3, 0);
        for (let s0 = 10; s0 + 19 < comp; s0 += 22) for (const l of [-1, 1]) { // setas apontando para a pista
          caixa(s0 + 9, l * 9, topo + .12, 26, 2.2, .06, l * Math.PI / 4, '#b5453a');
          caixa(s0 + 9, l * 9, topo + .17, 25, 1, .06, l * Math.PI / 4, '#f2f2ee');
        }
        const pil = []; for (let s = 6; s < comp; s += 12) for (const t of [-20, 0, 20]) pil.push([s, t]);
        const chao = await altura(pil.map(p => em(...p)));
        pil.forEach(([s, t], i) => { const h = topo - 1.2 - chao[i]; if (h > .4) caixa(s, t, chao[i] + h / 2, 1.1, 1.1, h, 0, '#2f5f9e'); });
        for (const t of [-20, 0, 20]) caixa(comp / 2, t, topo - 1.55, comp, .8, .7, 0, '#2f5f9e');
      }
      emas.forEach(p => v.scene.primitives.remove(p));
      emas = [new Cesium.Primitive({ geometryInstances: conc, appearance: new Cesium.MaterialAppearance({ materialSupport: M, translucent: false,
          material: Cesium.Material.fromType('Image', { image: 'concreto.jpg' }) }) }),
        new Cesium.Primitive({ geometryInstances: lisas, appearance: new Cesium.PerInstanceColorAppearance({ translucent: false, closed: true }) })].map(p => v.scene.primitives.add(p));
      emasEm = prov;
    } finally { montando = false; }
  }

  // ---------- Sem zoom do navegador (o zoom do mapa continua pelos botões) ----------
  const meta = document.querySelector('meta[name=viewport]');
  meta.content = 'width=device-width,initial-scale=1,minimum-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover';
  for (const n of ['gesturestart', 'gesturechange', 'gestureend', 'dblclick']) document.addEventListener(n, e => e.preventDefault(), { passive: false });
  document.addEventListener('touchmove', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
  el('style', document.head, `html,body,button,label,output{touch-action:pan-x pan-y;-webkit-user-select:none;user-select:none}input,select{font-size:16px!important}
#menu{z-index:6}#voo>label:not(#vel){top:calc(80px + env(safe-area-inset-top))!important;bottom:auto!important;left:auto!important;right:max(8px,env(safe-area-inset-right));width:150px!important}`);

  // ---------- Manete dupla (estilo quadrante de 737) ligada ao controle do pilot.js ----------
  el('style', document.head, `#pl #man{opacity:0;pointer-events:none}
#tq{position:fixed;left:max(8px,env(safe-area-inset-left));bottom:40px;width:96px;height:200px;touch-action:none;border-radius:16px;z-index:4;background:linear-gradient(90deg,#1c2126,#4a525a 12%,#2b3036 50%,#4a525a 88%,#1c2126);border:2px solid #6d767f;box-shadow:inset 0 0 18px #000c,0 6px 16px #0008}
#tq i{position:absolute;top:18px;bottom:30px;width:9px;border-radius:5px;background:#050608;box-shadow:inset 0 0 4px #000,0 0 0 1px #777}
#tq b{position:absolute;width:40px;height:30px;border-radius:9px 9px 14px 14px;background:linear-gradient(#f4f4ef,#b9bcb6 55%,#7d807b);box-shadow:0 8px 10px #000a,inset 0 2px 1px #fff;translate:0 50%}
#tq b::after{content:'';position:absolute;left:15px;top:28px;width:10px;height:22px;background:linear-gradient(90deg,#666,#ddd,#666);z-index:-1}
#tq output{position:absolute;bottom:5px;left:0;right:0;text-align:center;font:600 13px ui-monospace,monospace;color:#7dff9b}`);
  function manete() {
    if ($('#tq') || !$('#man')) return;
    const q = el('div', $('#pl'), '', 'tq');
    q.innerHTML = '<i style="left:22px"></i><i style="right:22px"></i><b style="left:6px"></b><b style="right:6px"></b><output></output>';
    const por = n => { q.querySelectorAll('b').forEach(b => b.style.bottom = 30 + n * 140 + 'px'); q.querySelector('output').textContent = 'N ' + Math.round(n * 100) + '%'; };
    const mover = e => { const r = q.getBoundingClientRect(), n = Math.max(0, Math.min(1, (r.bottom - 30 - e.clientY) / 140));
      const m = $('#man'); m.value = n; m.dispatchEvent(new Event('input')); por(n); };
    q.onpointerdown = e => { q.setPointerCapture(e.pointerId); mover(e); };
    q.onpointermove = e => { if (q.hasPointerCapture(e.pointerId)) mover(e); };
    por(+$('#man').value);
  }

  let solo = [];
  el('style', document.head, '#nav{background:#000!important}#nav canvas{background:#000}');
  setInterval(async () => {
    if (!nav) return;
    const cache = await caches.open('huki-infra'), novo = [];
    for (const r of (await cache.keys()).slice(-4)) if (r.url.includes('/osm/')) for (const e of (await (await cache.match(r)).json()).elements)
      if (e.geometry && /^(runway|taxiway)$/.test(e.tags?.aeroway)) novo.push([e.geometry.map(p => [p.lon, p.lat]), e.tags.aeroway]);
    solo = novo;
  }, 5000);
  let pintando = false;
  setInterval(() => {
    const v = V(); if (!v) return;
    if (!pintando) { pintando = true; pintar(v).catch(console.error).finally(() => pintando = false); }
    pintadas.forEach(l => l.forEach(p => v.scene.groundPrimitives.raiseToTop(p)));
  }, 4000);
  setInterval(() => {
    const v = V(); if (!v) return; corPapi(v); criarEmas(v).catch(console.error);
    if (!$('#pl') || $('#voo').hidden) { nav?.remove(); nav = null; trilha = []; return; }
    vestir(); manete(); if (!nav) criarNav();
    let modelo; for (let i = 0; i < v.scene.primitives.length; i++) { const p = v.scene.primitives.get(i); if (p instanceof Cesium.Model) modelo = p; }
    if (!modelo) return;
    const c = Cesium.Cartographic.fromCartesian(Cesium.Matrix4.getTranslation(modelo.modelMatrix, new Cesium.Cartesian3())); if (!c) return;
    const lat = c.latitude / rad, lon = c.longitude / rad, f = trilha.at(-1);
    if (!f || Math.hypot(lon - f[0], lat - f[1]) > .0002) trilha.push([lon, lat]);
    if (trilha.length > 4000) trilha = trilha.filter((_, i) => i % 2 === 0);
    desenhar(lat, lon, +($('#hud')?.textContent.match(/HDG (\d+)/)?.[1] || 0));
  }, 250);
})();

// Visual leve: um único shader de cor e vinheta, com ajuste automático de resolução
(() => {
  let fps = 0;
  const espera = setInterval(() => {
    if (typeof Globo === 'undefined' || !Globo.viewer) return;
    clearInterval(espera);
    const v = Globo.viewer, cena = v.scene;
    const efeito = cena.postProcessStages.add(new Cesium.PostProcessStage({ fragmentShader: `
      uniform sampler2D colorTexture; in vec2 v_textureCoordinates;
      void main() {
        vec3 c = texture(colorTexture, v_textureCoordinates).rgb;
        float l = dot(c, vec3(.299, .587, .114));
        c = mix(vec3(l), c, 1.14);
        c = (c - .5) * 1.06 + .5;
        c *= mix(vec3(.97, .99, 1.04), vec3(1.04, 1.01, .96), smoothstep(.2, .8, l));
        vec2 d = v_textureCoordinates - .5;
        out_FragColor = vec4(c * (1. - .28 * dot(d, d)), 1.);
      }` }));
    cena.skyAtmosphere.saturationShift = .08;
    cena.fog.density = .00018;
    cena.postRender.addEventListener(() => fps++);
    setInterval(() => { // aparelho sofrendo: baixa a resolução; sobrando: recupera
      const media = fps / 4; fps = 0; if (document.hidden || media < 1) return;
      if (media < 22) v.resolutionScale = Math.max(.7, v.resolutionScale - .1);
      else if (media > 27) v.resolutionScale = Math.min(1, v.resolutionScale + .05);
      efeito.enabled = !(media < 18 && v.resolutionScale <= .7);
    }, 4000);
  }, 700);
})();
