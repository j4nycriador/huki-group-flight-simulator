// Pilotagem de qualquer aeronave registrada em HUKI_PILOTO: física simplificada, HUD, mapa com rastro e plano de voo
(() => {
  const R = 6371000, G = 9.81, KT = 1.94384, rad = d => d * Math.PI / 180, lim = (x, a, b) => Math.max(a, Math.min(b, x));
  // s: lat,lon (rad), h, v (m/s), hdg, gama, pitch, bank, n (empuxo 0..1). Valores aproximados, não certificados
  // Dados do 737; cada aeronave nova informa os seus (ver e170.js)
  const B737 = {
    id: 'b737', nome: '737 MAX 7', fabricante: 'Boeing', glb: '737-MAX-7.glb',
    asa: 127, massa: 65000, empuxo: 240000, flaps: ['0', '1', '2', '3', '4'], partida: false,
    altura: 3.29, cameras: [[80, 0, -10], [90, 90, -5], [200, 0, -35]], livre: 45,
    caixas: [[-21, 17.5, 3.5, -4, 4], [-9, 7, 20, -4.5, 4], [-21, -11, 9, 0, 10.5]], // [frente mín., frente máx., lado, baixo, alto]
    loops: ['motor', 'rugido', 'vento'], efeitos: [], arquivo: n => n + '.wav',
    som(set, s) { const n = s.n; set('motor', .25 + n * .6, .8 + n * .7); set('rugido', n * n * .8, .8 + n * .4); set('vento', Math.min(.5, s.v * KT / 500)); },
    // Trem: gira os três pivôs do GLB (an.gear: 1 = baixado, 0 = recolhido) e esconde no fim do ciclo
    animar(modelo, an) {
      for (const [nome, eixo, ang] of [['trem_principal_esq', Cesium.Cartesian3.UNIT_X, 1.45], ['trem_principal_dir', Cesium.Cartesian3.UNIT_X, -1.45], ['trem_nariz', Cesium.Cartesian3.UNIT_Z, -1.7]]) {
        girar(modelo, nome, eixo, ang * (1 - an.gear), an.gear > .02);
      }
    }
  };
  function girar(modelo, nome, eixo, ang, visivel = true) {
    const no = modelo.getNode(nome); if (!no) return;
    no.matrix = Cesium.Matrix4.fromTranslationQuaternionRotationScale(Cesium.Matrix4.getTranslation(no.originalMatrix, new Cesium.Cartesian3()),
      Cesium.Quaternion.fromAxisAngle(eixo, ang), new Cesium.Cartesian3(1, 1, 1));
    no.show = visivel;
  }
  const frota = [B737];
  function passo(s, c, chao, dt, a = B737) {
    const flap = c.flap * 4 / (a.flaps.length - 1); // posição de flap na escala 0..4
    s.n += lim((c.motor === false ? 0 : c.manete) - s.n, -.25 * dt, (s.n < .25 ? .12 : .28) * dt); // motor demora mais a acelerar em marcha lenta
    const solo = s.h <= chao + .05, rho = 1.225 * Math.exp(-s.h / 8500), q = .5 * rho * s.v * s.v * a.asa;
    s.sx = (s.sx || 0) + (c.x - (s.sx || 0)) * Math.min(1, 5 * dt); s.sy = (s.sy || 0) + (c.y - (s.sy || 0)) * Math.min(1, 5 * dt); // inércia do comando
    const alfa = s.pitch - s.gama, clmax = 1.4 + flap * .25, clLin = .2 + flap * .2 + 5 * alfa;
    s.estol = !solo && clLin > clmax;
    const cl = (s.estol ? Math.max(.7, clmax - (clLin - clmax) * 1.5) : Math.max(-.5, clLin)) * (c.spoiler ? .7 : 1);
    const agl = Math.max(0, s.h - chao), solef = agl < 36 ? 1 - agl / 36 : 0; // efeito solo
    const mach = s.v / 310, cd = .025 + .045 * cl * cl * (1 - .35 * solef) + flap * .012 + (c.trem ? .02 : 0) + (c.spoiler ? .05 : 0)
      + (mach > .78 ? (mach - .78) * .4 : 0) + (s.estol ? .1 : 0);
    const m = a.massa, L = q * cl * (1 + .08 * solef), T = a.empuxo * s.n * Math.pow(rho / 1.225, .75);
    const atrito = solo ? Math.max(0, m * G - L) * (c.freio ? .4 : .02) : 0;
    s.v = Math.max(0, s.v + ((T - q * cd - atrito) / m - G * Math.sin(s.gama)) * dt);
    const v = Math.max(s.v, 30), ef = lim(s.v / 75, .15, 1.15); // comandos fracos em baixa velocidade
    s.t = (s.t || 0) + dt;
    const turb = solo ? 0 : Math.exp(-agl / 900) * (Math.sin(s.t * 2.3) + Math.sin(s.t * 3.7 + 1)) * .0025;
    s.q = (s.q || 0) + (s.sy * rad(6) * ef - (s.q || 0)) * Math.min(1, 3 * dt);
    if (s.estol) s.q -= rad(6) * dt; // nariz cai no estol
    s.pitch = lim(s.pitch + (s.q + turb * .3) * dt, rad(solo ? 0 : -20), rad(solo ? 14 : 25));
    s.p = (s.p || 0) + (s.sx * rad(18) * ef - (s.p || 0)) * Math.min(1, 2.5 * dt);
    s.bank = solo ? 0 : lim(s.bank + (s.p + turb) * dt, rad(-45), rad(45));
    s.gama += (L * Math.cos(s.bank) - m * G * Math.cos(s.gama)) / (m * v) * dt;
    if (solo && s.gama <= 0) { s.gama = 0; s.hdg += (s.sx + c.leme) * rad(12) * Math.min(1, s.v / 5) * Math.max(.2, 1 - s.v / 80) * dt; }
    else s.hdg += (G * Math.tan(s.bank) / v + c.leme * rad(3) * ef) * dt;
    s.hdg = (s.hdg + 2 * Math.PI) % (2 * Math.PI);
    const d = s.v * Math.cos(s.gama) * dt;
    s.lat += d * Math.cos(s.hdg) / R; s.lon += d * Math.sin(s.hdg) / (R * Math.cos(s.lat));
    s.h += s.v * Math.sin(s.gama) * dt;
    let toque = null;
    if (s.h <= chao) { if (!solo) toque = s.v * Math.sin(s.gama); s.h = chao; s.gama = Math.max(0, s.gama); }
    return toque;
  }
  globalThis.FDM = { passo, frota };
  if (typeof window === 'undefined') return;

  const $ = q => document.querySelector(q);
  const el = (t, id, txt, pai) => { const e = document.createElement(t); if (id) e.id = id; e.textContent = txt || ''; pai?.append(e); return e; };
  const bt = (txt, pai, f) => { const b = el('button', '', txt, pai); b.onclick = () => f(b); return b; };
  const css = el('style', '', `#pl button{padding:8px 10px;font-size:12px}#pl>*{position:fixed;z-index:2}
#hud{top:max(8px,env(safe-area-inset-top));left:50%;translate:-50%;background:#0b1119cc;padding:6px 10px;border-radius:8px;white-space:pre;text-align:center;font:13px/1.4 ui-monospace,monospace}
#man{left:max(8px,env(safe-area-inset-left));bottom:40px;writing-mode:vertical-lr;direction:rtl;height:150px}
#joy{right:max(12px,env(safe-area-inset-right));bottom:40px;width:120px;height:120px;border-radius:50%;background:#fff2;touch-action:none}
#cmd{left:max(48px,env(safe-area-inset-left));right:150px;bottom:40px;display:flex;flex-wrap:wrap;gap:4px}
#mini{left:8px;top:90px;width:130px;height:130px;background:#08131fdd;border-radius:8px}#mini.grande{left:5vw;top:10vh;width:90vw;height:70vh}
#jan{color:#fff;background:#0b1119;border:0;border-radius:8px;width:min(92vw,420px);max-height:80vh}#jan input,#jan button{width:100%;margin:4px 0;padding:10px;font-size:16px}#jan input{color:#000}`, document.head);
  const jan = el('dialog', 'jan', '', document.body);
  let base = {}, cache = {};
  async function csv(nome) {
    if (cache[nome]) return cache[nome];
    const url = 'https://davidmegginson.github.io/ourairports-data/' + nome;
    let c, r; try { c = await caches.open('huki-ourairports'); r = await c.match(url); } catch {}
    if (!r) { r = await fetch(url); if (!r.ok) throw 0; try { await c.put(url, r.clone()); } catch {} }
    return cache[nome] = Papa.parse(await r.text(), { header: true, skipEmptyLines: true }).data;
  }
  async function ponto(txt) {
    const m = txt.trim().match(/^(-?[\d.]+)\s*,\s*(-?[\d.]+)$/);
    if (m) return { id: 'WPT', lat: +m[1], lon: +m[2] };
    const q = txt.trim().toUpperCase(), a = (await csv('airports.csv')).find(x => q && (x.ident === q || x.iata_code === q));
    return a && { id: a.ident, lat: +a.latitude_deg, lon: +a.longitude_deg };
  }
  let rota = [];
  function plano() {
    jan.textContent = ''; el('h3', '', 'Flight Plan', jan);
    const o = el('input', '', '', jan), p = el('input', '', '', jan), d = el('input', '', '', jan), m = el('p', '', '', jan);
    o.placeholder = 'Origem (ICAO/IATA)'; p.placeholder = 'Pontos: lat,lon ; ICAO'; d.placeholder = 'Destino (ICAO/IATA)';
    bt('Confirmar rota', jan, async () => { try {
      const lista = await Promise.all([o.value, ...p.value.split(';').filter(x => x.trim()), d.value].map(ponto));
      if (lista.some(x => !x)) return m.textContent = 'Ponto não encontrado.';
      rota = lista; jan.close(); } catch { m.textContent = 'Sem acesso ao OurAirports.'; } });
    bt('Fechar', jan, () => jan.close()); jan.showModal();
  }
  function escolher(a) {
    jan.textContent = ''; el('h3', '', 'Posição do ' + a.nome, jan);
    const i = el('input', '', '', jan), lista = el('div', '', '', jan); i.placeholder = 'Aeroporto (ICAO/IATA)';
    bt('Buscar posições', jan, async () => {
      lista.textContent = 'Carregando…';
      try {
        const ap = await ponto(i.value); if (!ap) return lista.textContent = 'Não encontrado.';
        const pistas = (await csv('runways.csv')).filter(r => r.airport_ident === ap.id && r.closed !== '1');
        lista.textContent = '';
        for (const r of pistas) for (const k of ['le', 'he']) if (r[k + '_latitude_deg'] && r[k + '_heading_degT'])
          bt('Cabeceira ' + r[k + '_ident'], lista, () => nascer(a, +r[k + '_latitude_deg'], +r[k + '_longitude_deg'], +r[k + '_heading_degT']));
        const q = `[out:json][timeout:25];way[aeroway=parking_position](around:4000,${ap.lat},${ap.lon});out geom tags;`;
        const resp = await fetch('https://overpass-api.de/api/interpreter?data=' + encodeURIComponent(q));
        for (const w of (await resp.json()).elements) {
          const [p1, p2] = w.geometry.slice(-2); if (!p2) continue;
          const rumo = Math.atan2((p2.lon - p1.lon) * Math.cos(rad(p1.lat)), p2.lat - p1.lat) * 180 / Math.PI;
          bt('Estacionamento ' + (w.tags.ref || 'sem número'), lista, () => nascer(a, p2.lat, p2.lon, rumo));
        }
      } catch { el('p', '', 'Parte dos dados não carregou.', lista); }
    });
    bt('Fechar', jan, () => jan.close()); jan.showModal();
  }
  let v, modelo, s, ctl, rastro, pl, hud, mapa, pausa, cam, aviso, terra = [], av, an;
  // Sons: criados dentro do toque do usuário (exigência do Safari), um conjunto por aeronave
  let ac, sons = {}, buffers = {}, somDe;
  function ligarSom(a) {
    try {
      if (somDe !== a.id) { ac?.close(); ac = null; sons = {}; buffers = {}; somDe = a.id; }
      if (!ac) {
        const ctx = ac = new (window.AudioContext || window.webkitAudioContext)();
        for (const n of [...a.loops, ...a.efeitos]) {
          fetch(a.arquivo(n)).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b, buf => {
            if (ac !== ctx) return;
            buffers[n] = buf;
            if (!a.loops.includes(n)) return;
            const g = ctx.createGain(), f = ctx.createBufferSource(); g.gain.value = 0; g.connect(ctx.destination);
            f.buffer = buf; f.loop = true; f.connect(g); f.start(); sons[n] = { f, g };
          })).catch(e => console.error(e));
        }
      }
      ac.resume();
    } catch (e) { console.error(e); }
  }
  function efeito(n) { if (!ac || !buffers[n]) return; const f = ac.createBufferSource(); f.buffer = buffers[n]; f.connect(ac.destination); f.start(); }
  function tocar(calado) {
    av.som((k, vol, vel) => { const x = sons[k]; if (!x) return; x.g.gain.value = calado ? 0 : vol; if (vel) x.f.playbackRate.value = vel; }, s, ctl);
  }
  async function nascer(a, lat, lon, hdg) {
    ligarSom(a);
    jan.close(); if ($('#voo').hidden) await $('#voar').onclick();
    if (typeof Globo === 'undefined' || !Globo.viewer || $('#voo').hidden) return;
    sair(); ac?.resume(); av = a; v = Globo.viewer;
    const carto = Cesium.Cartographic.fromDegrees(lon, lat);
    try {
      await Cesium.sampleTerrainMostDetailed(v.terrainProvider, [carto]);
      modelo = v.scene.primitives.add(await Cesium.Model.fromGltfAsync({ url: a.blob || a.glb, huki: a.glb, upAxis: Cesium.Axis.Y, forwardAxis: Cesium.Axis.X }));
    } catch (e) { console.error(e); alert(`Não carreguei o ${a.glb}. Ele está no repositório?`); return; }
    voando = false; // pausa a câmera livre do app.js sem editar o arquivo
    s = { lat: carto.latitude, lon: carto.longitude, h: carto.height || 0, chao: carto.height || 0, v: 0, hdg: rad((hdg + 360) % 360), gama: 0, pitch: 0, bank: 0, n: 0 };
    an = { gear: 1, flap: 0, spo: 0, fan: 0 }; livre.dist = a.livre; ctl = { motor: !a.partida, manete: 0, x: 0, y: 0, leme: 0, flap: 0, spoiler: false, freio: true, trem: true };
    dedos.clear(); rastro = [[lon, lat]]; pausa = false; cam = 0; aviso = ''; montar();
    ['#dados', '#vel', '#altura'].forEach(q => $(q).style.display = 'none');
    v.scene.preRender.addEventListener(quadro); antes = performance.now();
  }
  function sair() {
    if (!pl) return;
    ac?.suspend(); v.scene.preRender.removeEventListener(quadro); v.scene.primitives.remove(modelo); pl.remove(); pl = null; voando = !$('#voo').hidden;
    ['#dados', '#vel', '#altura'].forEach(q => $(q).style.display = '');
  }
  function montar() {
    pl = el('div', 'pl', '', $('#voo')); hud = el('output', 'hud', '', pl); mapa = el('canvas', 'mini', '', pl);
    mapa.onclick = () => { mapa.classList.toggle('grande'); desenhar(); };
    const man = el('input', 'man', '', pl); Object.assign(man, { type: 'range', min: 0, max: 1, step: .01, value: 0 }); man.oninput = () => ctl.manete = +man.value;
    const joy = el('div', 'joy', '', pl);
    joy.onpointerdown = joy.onpointermove = e => { if (e.type === 'pointerdown') joy.setPointerCapture(e.pointerId); if (!joy.hasPointerCapture(e.pointerId)) return;
      const r = joy.getBoundingClientRect(); ctl.x = lim((e.clientX - r.x) / 60 - 1, -1, 1); ctl.y = lim((e.clientY - r.y) / 60 - 1, -1, 1); };
    joy.onpointerup = joy.onpointercancel = () => ctl.x = ctl.y = 0;
    const c = el('div', 'cmd', '', pl);
    for (const [t, l] of [['◀ Leme', -1], ['Leme ▶', 1]]) { const b = el('button', '', t, c);
      b.onpointerdown = () => ctl.leme = l; b.onpointerup = b.onpointercancel = b.onpointerleave = () => ctl.leme = 0; }
    if (av.partida) bt('Motores', c, () => { ctl.motor = !ctl.motor; efeito(ctl.motor ? 'apu_start' : 'apu_shutdown'); });
    const mudarFlap = d => { const n = lim(ctl.flap + d, 0, av.flaps.length - 1); if (n !== ctl.flap) efeito('flaps'); ctl.flap = n; };
    bt('Flap −', c, () => mudarFlap(-1)); bt('Flap +', c, () => mudarFlap(1));
    bt('Freio', c, () => ctl.freio = !ctl.freio); bt('Spoiler', c, () => ctl.spoiler = !ctl.spoiler);
    bt('Trem', c, () => { if (s.h - s.chao < 3) return; ctl.trem = !ctl.trem; efeito('landing-gear'); });
    bt('Câmera', c, () => cam = (cam + 1) % 4); bt('Pausa', c, () => pausa = !pausa); bt('Plano', c, plano); bt('Sair', c, sair);
  }
  let antes = 0, tMapa = 0;
  // Câmera livre: um dedo gira, dois aproximam; nunca entra na aeronave
  const livre = { az: 0, inc: -.17, dist: 45 }, dedos = new Map();
  let ligada = false;
  function cameraLivre(pos) {
    if (!ligada) {
      ligada = true;
      const c = v.scene.canvas, soltar = e => dedos.delete(e.pointerId);
      c.style.touchAction = 'none';
      c.addEventListener('pointerdown', e => dedos.set(e.pointerId, [e.clientX, e.clientY]));
      c.addEventListener('pointerup', soltar);
      c.addEventListener('pointercancel', soltar);
      c.addEventListener('pointermove', e => {
        const a = dedos.get(e.pointerId);
        if (!a || !pl || cam !== 3) return;
        const p = [e.clientX, e.clientY];
        if (dedos.size === 2) {
          const o = [...dedos].find(([id]) => id !== e.pointerId)[1];
          livre.dist = lim(livre.dist * Math.hypot(a[0] - o[0], a[1] - o[1]) / Math.max(1, Math.hypot(p[0] - o[0], p[1] - o[1])), 6, 400);
        } else {
          livre.az += (p[0] - a[0]) * .008;
          livre.inc = lim(livre.inc - (p[1] - a[1]) * .006, -1.5, 1.2);
        }
        dedos.set(e.pointerId, p);
      });
    }
    let d = livre.dist, inc, dentro;
    do {
      inc = Math.min(livre.inc, Math.asin(Math.min(1, (s.h - s.chao + 2.5) / d)));
      const f = -d * Math.cos(inc) * Math.cos(livre.az), r = Math.abs(d * Math.cos(inc) * Math.sin(livre.az)), u = -d * Math.sin(inc);
      dentro = av.caixas.some(([f0, f1, lado, u0, u1]) => f > f0 && f < f1 && r < lado && u > u0 && u < u1);
      if (dentro) d += .5;
    } while (dentro);
    v.camera.lookAt(pos, new Cesium.HeadingPitchRange(s.hdg + livre.az, inc, d));
    v.camera.lookAtTransform(Cesium.Matrix4.IDENTITY);
  }
  function quadro() {
    const t = performance.now(), dt = Math.min((t - antes) / 1000, .05); antes = t;
    if ($('#voo').hidden) return sair();
    const chao = v.scene.globe.getHeight(new Cesium.Cartographic(s.lon, s.lat)); if (chao !== undefined) s.chao = chao;
    if (!pausa && !jan.open) {
      const toque = passo(s, ctl, s.chao, dt, av);
      if (toque !== null) aviso = toque < -3 || !ctl.trem ? 'Pouso duro ou sem trem' : 'Toque na pista';
    }
    if (modelo.ready) {
      const d = pausa || jan.open ? 0 : dt, mover = (x, alvo, t) => x + lim(alvo - x, -d / t, d / t);
      an.gear = mover(an.gear, ctl.trem ? 1 : 0, 7); an.flap = mover(an.flap, ctl.flap / (av.flaps.length - 1), 9);
      an.spo = mover(an.spo, ctl.spoiler ? 1 : 0, 1); an.fan += (ctl.motor ? 3 + s.n * 30 : 0) * d;
      av.animar(modelo, an, ctl, girar);
    }
    tocar(pausa || jan.open || document.hidden);
    const pos = Cesium.Cartesian3.fromRadians(s.lon, s.lat, s.h + av.altura + Math.sin(s.pitch) * 1.5);
    // nariz do modelo aponta para -X
    modelo.modelMatrix = Cesium.Transforms.headingPitchRollToFixedFrame(pos, new Cesium.HeadingPitchRoll(s.hdg + Math.PI / 2, -s.pitch, -s.bank));
    if (cam === 3) cameraLivre(pos);
    else {
      const [dist, lado, incl] = av.cameras[cam];
      v.camera.lookAt(pos, new Cesium.HeadingPitchRange(s.hdg + rad(lado), rad(incl), dist));
      v.camera.lookAtTransform(Cesium.Matrix4.IDENTITY);
    }
    const g = x => Math.round(x * 180 / Math.PI);
    hud.textContent = `${Math.round(s.v * KT)} kt   ${Math.round(s.h * 3.28084)} ft   HDG ${g(s.hdg) % 360}°T\nVS ${Math.round(s.v * Math.sin(s.gama) * 197)} fpm  ATT ${g(s.pitch)}°/${g(s.bank)}°\nEMP ${Math.round(s.n * 100)}%  FLAP ${av.flaps[ctl.flap]}  ${ctl.motor ? '' : 'MOTORES DESL.'} ${ctl.trem ? 'TREM' : ''} ${ctl.freio ? 'FREIO' : ''} ${ctl.spoiler ? 'SPL' : ''}${pausa ? '  PAUSA' : ''}${aviso ? '\n' + aviso : ''}`;
    if (t - tMapa > 250) { tMapa = t; const u = [s.lon * 180 / Math.PI, s.lat * 180 / Math.PI], f = rastro.at(-1);
      if (Math.hypot(u[0] - f[0], u[1] - f[1]) > .0002) rastro.push(u); if (rastro.length > 3000) rastro = rastro.filter((_, i) => i % 2 === 0);
      desenhar(); }
    v.dataSources.getByName('infra')[0]?.entities.values.forEach(e => { if (e.polyline) e.show = false; }); // sem linhas sobre o aeroporto
  }
  function desenhar() {
    const w = mapa.width = mapa.clientWidth, h = mapa.height = mapa.clientHeight, x = mapa.getContext('2d');
    const lo = s.lon * 180 / Math.PI, la = s.lat * 180 / Math.PI, k = Math.cos(s.lat);
    let alc = .03; if (mapa.classList.contains('grande') && rota.length) alc = Math.max(.03, ...rota.map(p => Math.hypot((p.lon - lo) * k, p.lat - la) * 1.2));
    const e = Math.min(w, h) / 2 / alc, P = (a, b) => [w / 2 + (a - lo) * k * e, h / 2 - (b - la) * e];
    const linha = (pts, cor, larg, tr = []) => { x.beginPath(); pts.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](...P(...p))); x.strokeStyle = cor; x.lineWidth = larg; x.setLineDash(tr); x.stroke(); };
    for (const p of terra) linha(p, '#3d5a75', 1);
    for (const r of cache['runways.csv'] || []) if (r.le_latitude_deg && r.he_latitude_deg && Math.abs(r.le_latitude_deg - la) < alc * 2 && Math.abs(r.le_longitude_deg - lo) < alc * 3)
      linha([[+r.le_longitude_deg, +r.le_latitude_deg], [+r.he_longitude_deg, +r.he_latitude_deg]], '#aab4bd', 3);
    if (rota.length) { linha(rota.map(p => [p.lon, p.lat]), '#e255d0', 2, [6, 4]);
      x.font = '11px sans-serif'; x.fillStyle = '#fff'; rota.forEach((p, i) => x.fillText(i === rota.length - 1 ? '◎ ' + p.id : p.id, ...P(p.lon, p.lat))); }
    linha([...rastro, [lo, la]], '#35d6ff', 2);
    x.save(); x.translate(w / 2, h / 2); x.rotate(s.hdg); x.fillStyle = '#ffc928';
    x.beginPath(); x.moveTo(0, -9); x.lineTo(7, 7); x.lineTo(0, 3); x.lineTo(-7, 7); x.fill(); x.restore();
  }
  fetch('https://cdn.jsdelivr.net/gh/nvkelso/natural-earth-vector@v5.1.2/geojson/ne_50m_admin_0_countries.geojson').then(r => r.json())
    .then(j => terra = j.features.flatMap(f => f.geometry.type === 'Polygon' ? f.geometry.coordinates : f.geometry.coordinates.flat())).catch(() => {});
  // Cada aeronave registrada ganha seu botão no início e no menu de voo
  function botoes(a) {
    for (const [pai, antesDe] of [['.hk-cartoes', null], ['#itens', '#sair']]) { const p = $(pai); if (!p) continue;
      const b = el('button', '', 'Pilotar ' + a.nome); b.onclick = () => escolher(a); p.insertBefore(b, antesDe && $(antesDe)); }
  }
  frota.forEach(botoes);
  globalThis.HUKI_PILOTO = { frota, escolher, nascer, estado: () => pl ? { s, ctl, av, modelo } : null, registrar: a => { frota.push(a); botoes(a); } };
})();
