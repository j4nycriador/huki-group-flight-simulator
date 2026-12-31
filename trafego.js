// HUKI Tráfego: aviões de IA (táxi, decolagem, pouso, arremetida) e carros nas ruas próximas
(() => {
  const rad = Math.PI / 180, M = 111320;
  const CIAS = ['Bunnie Airlines', 'NETJET', 'HOKIair', 'SPA', 'DAS'];
  const sorte = l => l[Math.floor(Math.random() * l.length)], entre = (a, b) => a + Math.random() * (b - a);
  const dist = (a, b) => Math.hypot((b[0] - a[0]) * M * Math.cos(a[1] * rad), (b[1] - a[1]) * M);
  const rumo = (a, b) => Math.atan2((b[0] - a[0]) * Math.cos(a[1] * rad), b[1] - a[1]);
  const andar = (p, h, m) => [p[0] + Math.sin(h) * m / (M * Math.cos(p[1] * rad)), p[1] + Math.cos(h) * m / M];
  // Menor caminho na malha de taxiways (Dijkstra)
  function caminho(vias, de, ate) {
    const nos = new Map(), no = p => { const k = p[0].toFixed(6) + ',' + p[1].toFixed(6); return nos.get(k) || (nos.set(k, { p, liga: [], d: Infinity }), nos.get(k)); };
    for (const v of vias) for (let i = 1; i < v.length; i++) { const a = no(v[i - 1]), b = no(v[i]), d = dist(a.p, b.p); a.liga.push([b, d]); b.liga.push([a, d]); }
    const todos = [...nos.values()]; if (!todos.length) return null;
    const perto = p => todos.reduce((m, n) => dist(n.p, p) < dist(m.p, p) ? n : m);
    const ini = perto(de), fim = perto(ate), fila = [ini]; ini.d = 0;
    while (fila.length) { fila.sort((a, b) => a.d - b.d); const n = fila.shift(); if (n === fim) break;
      for (const [o, d] of n.liga) if (n.d + d < o.d) { o.d = n.d + d; o.de = n; fila.push(o); } }
    if (!fim.de && fim !== ini) return null;
    const r = []; for (let n = fim; n; n = n.de) r.unshift(n.p); return r;
  }
  globalThis.TRAFEGO = { caminho };
  if (typeof window === 'undefined') return;

  const cfg = { max: 3, carros: true };
  try { Object.assign(cfg, JSON.parse(localStorage.getItem('huki.trafego'))); } catch {}
  let v, cena, grupo, rotulos, faros, aero = null, carregando = false, bots = [], carros = [], ocupada = null, proximo = 0, base = null;
  const memo = {};
  const csv = n => memo[n] ||= (async () => { const u = 'https://davidmegginson.github.io/ourairports-data/' + n; let c, r;
    try { c = await caches.open('huki-ourairports'); r = await c.match(u); } catch {}
    if (!r) { r = await fetch(u); if (!r.ok) throw 0; try { await c.put(u, r.clone()); } catch {} }
    return Papa.parse(await r.text(), { header: true, skipEmptyLines: true }).data; })().catch(e => { delete memo[n]; throw e; });
  async function overpass(chave, q) {
    let c, r; try { c = await caches.open('huki-trafego'); r = await c.match('https://huki.invalid/' + chave); } catch {}
    if (!r) { r = await fetch('https://overpass-api.de/api/interpreter?data=' + encodeURIComponent('[out:json][timeout:25];' + q)); if (!r.ok) throw 0;
      try { await c.put('https://huki.invalid/' + chave, r.clone()); } catch {} }
    return (await r.json()).elements.filter(e => e.geometry);
  }
  const alturas = async pts => (await Cesium.sampleTerrainMostDetailed(v.terrainProvider, pts.map(p => Cesium.Cartographic.fromDegrees(...p)))).map(c => c.height);

  function limpar() { bots.forEach(remover); bots = []; carros.forEach(c => cena.primitives.remove(c.m)); carros = []; faros.removeAll(); ocupada = null; aero = null; }
  async function carregar() {
    const c = v.camera.positionCartographic, pos = [c.longitude / rad, c.latitude / rad];
    if (carregando || (!cfg.max && !cfg.carros)) return;
    if (aero && dist(pos, aero.p) < 30000) return;
    if (c.height > 12000) return limpar();
    carregando = true;
    try {
      const todos = (await csv('airports.csv')).filter(a => /large|medium/.test(a.type)).map(a => ({ id: a.ident, p: [+a.longitude_deg, +a.latitude_deg] }));
      const a = todos.filter(x => Math.abs(x.p[1] - pos[1]) < .3).sort((x, y) => dist(x.p, pos) - dist(y.p, pos))[0];
      if (!a || dist(a.p, pos) > 25000) return limpar();
      if (a.id === aero?.id) return;
      limpar();
      const r = (await csv('runways.csv')).filter(p => p.airport_ident === a.id && p.closed !== '1' && p.le_latitude_deg && p.he_latitude_deg).sort((x, y) => y.length_ft - x.length_ft)[0];
      if (!r) return;
      let cab = [[+r.le_longitude_deg, +r.le_latitude_deg], [+r.he_longitude_deg, +r.he_latitude_deg]];
      if (Math.random() < .5) cab.reverse(); // sentido em uso nesta visita
      const h = await alturas(cab);
      aero = { ...a, ini: cab[0], fim: cab[1], h, rumo: rumo(cab[0], cab[1]), L: dist(cab[0], cab[1]), vias: [], vagas: [], destinos: todos.filter(x => x.id !== a.id && dist(x.p, a.p) < 1500000) };
      overpass('taxi/' + a.id, `way[aeroway~"^(taxiway|parking_position)$"](around:3500,${a.p[1]},${a.p[0]});out geom;`).then(els => {
        const g = e => e.geometry.map(q => [q.lon, q.lat]);
        aero.vias = els.map(g); aero.vagas = els.filter(e => e.tags.aeroway === 'parking_position').map(e => g(e).at(-1)); }).catch(() => {});
      ruas(a).catch(() => {});
      proximo = 0;
    } finally { carregando = false; }
  }

  // ---------- Aviões ----------
  function girar(m, nome, eixo, ang, visivel = true) {
    const no = m.getNode(nome); if (!no) return;
    no.matrix = Cesium.Matrix4.fromTranslationQuaternionRotationScale(Cesium.Matrix4.getTranslation(no.originalMatrix, new Cesium.Cartesian3()), Cesium.Quaternion.fromAxisAngle(eixo, ang), new Cesium.Cartesian3(1, 1, 1));
    no.show = visivel;
  }
  function remover(b) { grupo.remove(b.m); rotulos.remove(b.r); if (ocupada === b) ocupada = null; }
  // Ponto de rota: p = [lon, lat], a = altura sobre a pista (m), v = m/s, tag = evento ao chegar
  const ponto = (p, a, vel, tag) => ({ p, a, v: vel, tag });
  async function nascer(chegada) {
    const A = aero, usados = bots.map(b => b.av.id), livres = HUKI_PILOTO.frota.filter(a => !usados.includes(a.id));
    const av = sorte(livres.length ? livres : HUKI_PILOTO.frota), outro = sorte(A.destinos) || A;
    const vaga = A.vagas.filter(q => !bots.some(b => dist(q, b.p) < 60)); const patio = vaga.length ? sorte(vaga) : null;
    const u = A.rumo, meio = andar(A.ini, u, A.L * .25);
    let rota, temTaxi = false;
    if (chegada) {
      const lado = Math.random() < .5 ? 1 : -1, f = andar(A.ini, u + Math.PI, 9000);
      rota = [ponto(andar(andar(f, u + Math.PI, 3000), u + lado * Math.PI / 2, 7000), 800, 110), ponto(andar(f, u + lado * Math.PI / 2, 1500), 560, 90), ponto(f, 470, 80),
        ponto(andar(A.ini, u + Math.PI, 2000), 105, 72, 'final'), ponto(andar(A.ini, u, 300), 0, 70, 'toque'), ponto(andar(A.ini, u, Math.min(1500, A.L * .75)), 0, 15, 'livrar')];
    } else {
      const taxi = patio && caminho(A.vias, patio, A.ini); temTaxi = !!taxi;
      rota = [...(taxi || []).map(p => ponto(p, 0, 9)), ponto(A.ini, 0, 8, 'espera'), ponto(andar(A.ini, u, 60), 0, 4), ponto(andar(A.ini, u, Math.min(1700, A.L * .8)), 0, 82),
        ponto(andar(A.fim, u, 2500), 300, 110, 'livre'), ponto(andar(A.fim, u, 6000), 900, 140)];
      const d = rumo(A.p, outro.p); rota.push(ponto(andar(andar(A.fim, u, 6000), d, 18000), 2500, 180, 'fim'));
      if (!taxi && ocupada) return;
    }
    const m = await Cesium.Model.fromGltfAsync({ url: av.blob || av.glb, upAxis: Cesium.Axis.Y, forwardAxis: Cesium.Axis.X });
    if (aero !== A) return; grupo.add(m);
    const inicio = chegada ? rota.shift() : (temTaxi ? ponto(patio, 0, 0) : rota.shift());
    const cia = sorte(CIAS), mat = 'ZZ-' + Array.from({ length: 3 }, () => sorte('ABCDEFGHJKLMNPRSTUVXZ'.split(''))).join('');
    const r = rotulos.add({ text: `${mat} · ${cia}\n${av.nome} · ${chegada ? outro.id + ' → ' + A.id : A.id + ' → ' + outro.id}`, font: '12px sans-serif', showBackground: true,
      pixelOffset: new Cesium.Cartesian2(0, -30), distanceDisplayCondition: new Cesium.DistanceDisplayCondition(80, 5000) });
    bots.push({ av, m, r, rota, mat, p: inicio.p, a: inicio.a, v: inicio.v, hdg: rumo(inicio.p, rota[0].p), pitch: 0, bank: 0, espera: chegada ? 0 : entre(8, 60), gear: chegada && inicio.a > 150 ? 0 : 1, flap: 0 });
  }
  const jogadorNaPista = () => { const e = HUKI_PILOTO.estado?.(); if (!e || e.s.h - e.s.chao > 30) return false;
    const p = [e.s.lon / rad, e.s.lat / rad], d = dist(aero.ini, p), dif = rumo(aero.ini, p) - aero.rumo; return Math.abs(Math.sin(dif) * d) < 60 && Math.cos(dif) * d > -50 && d < aero.L; };
  const pistaLivre = b => (!ocupada || ocupada === b) && !jogadorNaPista();
  function mover(b, dt) {
    if (b.espera > 0) { b.espera -= dt; return; }
    const alvo = b.rota[0]; if (!alvo) { b.fim = true; return; }
    const solo = b.a < .5 && alvo.a === 0;
    if (alvo.tag === 'espera' && dist(b.p, alvo.p) < 40) { if (!pistaLivre(b)) { b.v = 0; return; } ocupada = b; }
    if (solo && alvo.v <= 10 && bots.some(o => o !== b && o.a < 1 && dist(o.p, b.p) < 55 && Math.cos(rumo(b.p, o.p) - b.hdg) > .7)) { b.v = 0; return; } // fila no táxi
    const d = dist(b.p, alvo.p), acel = solo ? (alvo.v > 50 ? 2.2 : b.v > 30 ? 2.6 : 1) : 2;
    b.v += Math.max(-acel * dt, Math.min(acel * dt, alvo.v - b.v));
    const quer = rumo(b.p, alvo.p), dif = Math.atan2(Math.sin(quer - b.hdg), Math.cos(quer - b.hdg));
    const giro = Math.max(-1, Math.min(1, dif)) * (solo ? .8 : .09) * dt * (solo ? 1 : 1.6);
    b.hdg += Math.abs(dif) < Math.abs(giro) ? dif : giro;
    const passo = Math.min(d, b.v * dt), va = (alvo.a - b.a) * Math.min(1, passo / Math.max(d, 1));
    b.p = andar(b.p, solo && d < 60 ? quer : b.hdg, passo); b.a += va;
    b.bank = solo ? 0 : Math.max(-.45, Math.min(.45, dif * .9));
    const pq = solo ? (b.v > 70 && alvo.v > 50 ? .14 : 0) : Math.atan2(va, Math.max(passo, .1)) + (b.v < 85 ? .08 : .03);
    b.pitch += (pq - b.pitch) * Math.min(1, dt);
    b.gear = Math.max(0, Math.min(1, b.gear + (b.a < 150 || (alvo.tag === 'final' || alvo.tag === 'toque') ? dt : -dt) / 6));
    b.flap = b.a > 700 ? 0 : solo && b.v < 15 ? 0 : .6;
    if (d < Math.max(solo ? 6 : 250, b.v * dt * 1.5)) {
      b.rota.shift();
      if (alvo.tag === 'final' && !pistaLivre(b)) { // arremetida: sobe e refaz o circuito
        const u = aero.rumo, x = andar(aero.fim, u, 3000), y = andar(x, u + Math.PI / 2, 4000);
        b.rota = [ponto(x, 500, 100), ponto(y, 500, 100), ponto(andar(y, u + Math.PI, 16000), 500, 90), ponto(andar(aero.ini, u + Math.PI, 9000), 470, 80), ...b.rota.length ? [ponto(andar(aero.ini, u + Math.PI, 2000), 105, 72, 'final'), ...b.rota] : []];
      } else if (alvo.tag === 'final') ocupada = b;
      if (alvo.tag === 'livre' && ocupada === b) ocupada = null;
      if (alvo.tag === 'livrar') { const vaga = sorte(aero.vagas), t = vaga && caminho(aero.vias, b.p, vaga);
        if (t) b.rota = [...t.map(p => ponto(p, 0, 9)), ponto(vaga, 0, 3, 'parou')]; else b.some = 8; if (ocupada === b) setTimeout(() => ocupada === b && (ocupada = null), 20000); }
      if (alvo.tag === 'parou') { b.v = 0; b.some = 90; }
      if (alvo.tag === 'fim') b.fim = true;
    }
  }
  function desenhar(b) {
    const chao = cena.globe.getHeight(Cesium.Cartographic.fromDegrees(...b.p));
    const along = Math.max(0, Math.min(1, dist(aero.ini, b.p) / aero.L)), ref = aero.h[0] + (aero.h[1] - aero.h[0]) * along;
    const h = b.a < .5 && chao !== undefined ? chao : ref + b.a;
    const pos = Cesium.Cartesian3.fromDegrees(...b.p, h + b.av.altura);
    b.m.modelMatrix = Cesium.Transforms.headingPitchRollToFixedFrame(pos, new Cesium.HeadingPitchRoll(b.hdg + Math.PI / 2, -b.pitch, -b.bank));
    const longe = Cesium.Cartesian3.distance(pos, v.camera.positionWC);
    b.m.show = longe < 15000; b.r.position = pos;
    if (longe < 2500 && b.m.ready) try { b.av.animar(b.m, { gear: b.gear, flap: b.flap, spo: 0, fan: performance.now() / 60 }, { x: 0, y: 0, leme: 0, flap: 0, spoiler: false }, girar); } catch {}
  }

  // ---------- Carros ----------
  async function ruas(a) {
    if (!cfg.carros) return;
    const els = await overpass('ruas/' + a.id, `way[highway~"^(motorway|trunk|primary|secondary|tertiary)$"](around:2500,${a.p[1]},${a.p[0]});out geom;`);
    const vias = els.map(e => ({ p: e.geometry.map(q => [q.lon, q.lat]), mao: e.tags.oneway === 'yes' }))
      .filter(w => w.p.reduce((s, p, i) => i ? s + dist(w.p[i - 1], p) : 0, 0) > 250).sort((x, y) => dist(x.p[0], a.p) - dist(y.p[0], a.p)).slice(0, 14);
    for (const w of vias) w.h = await alturas(w.p);
    if (aero?.id !== a.id || !vias.length) return;
    const caixa = (x, y, z, alt, cor) => new Cesium.GeometryInstance({ geometry: Cesium.BoxGeometry.fromDimensions({ dimensions: new Cesium.Cartesian3(x, y, z), vertexFormat: Cesium.PerInstanceColorAppearance.VERTEX_FORMAT }),
      modelMatrix: Cesium.Matrix4.fromTranslation(new Cesium.Cartesian3(0, 0, alt)), attributes: { color: Cesium.ColorGeometryInstanceAttribute.fromColor(Cesium.Color.fromCssColorString(cor)) } });
    for (let i = 0; i < 24; i++) { const w = vias[i % vias.length], cor = sorte(['#d9d9d9', '#202226', '#8b1d1d', '#1f4e8c', '#8d9399', '#e0b020']);
      carros.push({ w, i: 1 + Math.floor(Math.random() * (w.p.length - 1)), f: Math.random(), dir: 1, v: entre(9, 17),
        m: cena.primitives.add(new Cesium.Primitive({ asynchronous: false, geometryInstances: [caixa(4.3, 1.8, .7, .65, cor), caixa(2.3, 1.7, .65, 1.3, '#26313b')], appearance: new Cesium.PerInstanceColorAppearance({ translucent: false, closed: true }) })),
        luz: faros.add({ position: Cesium.Cartesian3.ZERO, color: Cesium.Color.fromCssColorString('#ffefb0'), pixelSize: 4, show: false }) }); }
  }
  function rodar(c, dt, noite) {
    const w = c.w; let a = w.p[c.i - 1], b = w.p[c.i];
    c.f += c.dir * c.v * dt / Math.max(1, dist(a, b));
    if (c.f > 1 || c.f < 0) { c.i += c.dir; if (c.i < 1 || c.i >= w.p.length) { if (w.mao) c.i = 1; else c.dir *= -1; c.i = Math.max(1, Math.min(w.p.length - 1, c.i)); } c.f = c.dir > 0 ? 0 : 1; a = w.p[c.i - 1]; b = w.p[c.i]; }
    const h = rumo(a, b) + (c.dir < 0 ? Math.PI : 0), p = andar([a[0] + (b[0] - a[0]) * c.f, a[1] + (b[1] - a[1]) * c.f], h + Math.PI / 2, w.mao ? 0 : 1.8);
    const alt = w.h[c.i - 1] + (w.h[c.i] - w.h[c.i - 1]) * c.f, pos = Cesium.Cartesian3.fromDegrees(...p, alt);
    c.m.show = cfg.carros && Cesium.Cartesian3.distance(pos, v.camera.positionWC) < 3500;
    if (c.m.show) c.m.modelMatrix = Cesium.Transforms.headingPitchRollToFixedFrame(pos, new Cesium.HeadingPitchRoll(h - Math.PI / 2, 0, 0));
    c.luz.show = c.m.show && noite; if (c.luz.show) c.luz.position = Cesium.Cartesian3.fromDegrees(...andar(p, h, 2.2), alt + .7);
  }

  const espera = setInterval(() => {
    if (typeof Globo === 'undefined' || !Globo.viewer || !window.HUKI_PILOTO) return; clearInterval(espera);
    v = Globo.viewer; cena = v.scene;
    // coleção própria: os outros módulos não confundem um bot com o avião do jogador
    grupo = cena.primitives.add(new Cesium.PrimitiveCollection()); rotulos = cena.primitives.add(new Cesium.LabelCollection()); faros = cena.primitives.add(new Cesium.PointPrimitiveCollection());
    let antes = performance.now();
    cena.preRender.addEventListener(() => {
      const t = performance.now(), dt = Math.min(.1, (t - antes) / 1000); antes = t; if (!aero) return;
      const s = cena.context.uniformState.sunDirectionWC, noite = s && Cesium.Cartesian3.dot(s, Cesium.Cartesian3.normalize(v.camera.positionWC, new Cesium.Cartesian3())) < .05;
      for (const b of bots) { mover(b, dt); if (b.some !== undefined && (b.some -= dt) < 0) b.fim = true; desenhar(b); }
      bots = bots.filter(b => !b.fim || (remover(b), false));
      carros.forEach(c => rodar(c, dt, noite));
    });
    let criando = false;
    setInterval(async () => {
      carregar().catch(console.error);
      if (!aero || criando || bots.length >= cfg.max || Date.now() < proximo) return;
      criando = true;
      const hora = (new Date(v.clock.currentTime.toString()).getUTCHours() + aero.p[0] / 15 + 24) % 24, calmo = hora < 6 || hora > 22 ? 3 : 1;
      try { await nascer(Math.random() < .5); proximo = Date.now() + entre(15, 60) * 1000 * calmo; } catch (e) { console.error(e); proximo = Date.now() + 30000; }
      criando = false;
    }, 3000);
    TRAFEGO.lista = () => bots.map(b => ({ p: b.p, mat: b.mat }));
    const itens = document.querySelector('#itens');
    if (itens) {
      const salvar = () => { try { localStorage.setItem('huki.trafego', JSON.stringify(cfg)); } catch {} };
      const bt = document.createElement('button'), bc = document.createElement('button'), nomes = () => { bt.textContent = 'TRÁFEGO: ' + ({ 0: 'não', 3: 'leve', 5: 'médio', 8: 'alto' })[cfg.max]; bc.textContent = 'CARROS: ' + (cfg.carros ? 'sim' : 'não'); };
      bt.onclick = () => { cfg.max = [0, 3, 5, 8][([0, 3, 5, 8].indexOf(cfg.max) + 1) % 4]; if (bots.length > cfg.max) bots.splice(cfg.max).forEach(remover); salvar(); nomes(); };
      bc.onclick = () => { cfg.carros = !cfg.carros; salvar(); nomes(); if (cfg.carros && aero && !carros.length) ruas(aero).catch(() => {}); };
      nomes(); itens.prepend(bt, bc); itens.style.maxHeight = '65vh'; itens.style.overflowY = 'auto';
    }
  }, 700);
})();
