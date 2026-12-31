// HUKI: ILS sintético, PAPI automático, GPWS (Boeing/Embraer) e spawn na aproximação
(() => {
  const $ = q => document.querySelector(q), rad = Math.PI / 180, NM = 1852;
  const el = (t, p, txt) => { const e = document.createElement(t); e.textContent = txt || ''; p?.append(e); return e; };
  const bt = (txt, p, f) => { const b = el('button', p, txt); b.onclick = f; return b; };
  // Sons carregados direto dos projetos FlightGear (GPL)
  const SONS = { boeing: 'https://raw.githubusercontent.com/YV3399/737-800YV/master/Sounds/gpws/', embraer: 'https://raw.githubusercontent.com/FGMEMBERS/E-jet-family/master/Sounds/GPWS/' };
  const memo = {};
  const csv = n => memo[n] ||= (async () => { const u = 'https://davidmegginson.github.io/ourairports-data/' + n; let c, r;
    try { c = await caches.open('huki-ourairports'); r = await c.match(u); } catch {}
    if (!r) { r = await fetch(u); if (!r.ok) throw 0; try { await c.put(u, r.clone()); } catch {} }
    return Papa.parse(await r.text(), { header: true, skipEmptyLines: true }).data; })().catch(e => { delete memo[n]; throw e; });
  // Cada cabeceira: posição, rumo e comprimento
  function cabeceiras(r) {
    const L = +r.length_ft * .3048, P = k => r[k + '_latitude_deg'] && r[k + '_longitude_deg'] ? [+r[k + '_latitude_deg'], +r[k + '_longitude_deg']] : null;
    const a = P('le'), b = P('he'); if (!a || !b) return [];
    return [[a, b, 'le'], [b, a, 'he']].map(([p, q, k]) => ({ icao: r.airport_ident, nome: r[k + '_ident'], lat: p[0], lon: p[1], L, larg: +r.width_ft * .3048 || 45,
      desl: (+r[k + '_displaced_threshold_ft'] || 0) * .3048, duro: /asp|con|pem|bit|paved/i.test(r.surface),
      rumo: Math.atan2((q[1] - p[1]) * Math.cos(p[0] * rad), q[0] - p[0]) }));
  }
  const andar = (c, s, d) => [c.lon + (Math.sin(c.rumo) * s + Math.cos(c.rumo) * d) / (111320 * Math.cos(c.lat * rad)), c.lat + (Math.cos(c.rumo) * s - Math.sin(c.rumo) * d) / 111320];
  const relevo = async (v, lon, lat) => (await Cesium.sampleTerrainMostDetailed(v.terrainProvider, [Cesium.Cartographic.fromDegrees(lon, lat)]))[0].height;

  // ---------- Pistas próximas e PAPI automático (posição padrão, aproximada) ----------
  let perto = [], papis = [], centro = null, ocupado = false, pontos;
  async function carregar(v) {
    const c = v.camera.positionCartographic, lat = c.latitude / rad, lon = c.longitude / rad;
    if (ocupado || c.height > 15000 || centro && Math.hypot(lat - centro[0], lon - centro[1]) < .12) return; ocupado = true;
    try {
      const todas = (await csv('runways.csv')).filter(r => r.closed !== '1' && Math.abs(r.le_latitude_deg - lat) < .25 && Math.abs(r.le_longitude_deg - lon) < .3);
      perto = todas.flatMap(cabeceiras); pontos.removeAll(); papis = [];
      for (const k of perto.filter(k => k.duro && k.L > 800).slice(0, 40)) {
        const s = k.desl + 300, graus = k.icao === 'SBSP' && k.nome === '17R' ? 2.87 : 3;
        const base = await relevo(v, ...andar(k, s, 0));
        const luzes = [0, 1, 2, 3].map(i => pontos.add({ position: Cesium.Cartesian3.fromDegrees(...andar(k, s, -(k.larg / 2 + 42 - i * 9)), base + 1), pixelSize: 8,
          outlineWidth: 2, outlineColor: Cesium.Color.BLACK.withAlpha(.4), scaleByDistance: new Cesium.NearFarScalar(100, 1.6, 12000, .5) }));
        papis.push({ k, graus, base, pos: Cesium.Cartographic.fromDegrees(...andar(k, s, 0)), luzes });
      }
      centro = [lat, lon];
    } finally { ocupado = false; }
  }
  function cores(v) {
    const o = v.camera.positionCartographic;
    for (const p of papis) {
      const n = (o.latitude - p.pos.latitude) * 6371000, e = (o.longitude - p.pos.longitude) * 6371000 * Math.cos(p.pos.latitude);
      const antes = n * Math.cos(p.k.rumo) + e * Math.sin(p.k.rumo) < 0, ang = Math.atan2(o.height - p.base, Math.hypot(n, e)) / rad - p.graus + 3;
      p.luzes.forEach((l, i) => { l.show = antes; l.color = ang > [2.5, 2.83, 3.17, 3.5][i] ? Cesium.Color.WHITE : Cesium.Color.RED; });
    }
  }

  // ---------- ILS: escolhe a cabeceira à frente do avião ----------
  let ils = null, ilsLigado = true, painel;
  function calcIls(s) {
    let melhor = null;
    for (const k of perto) {
      const n = (s.lat / rad - k.lat) * 111320, e = (s.lon / rad - k.lon) * 111320 * Math.cos(k.lat * rad);
      const ao = n * Math.cos(k.rumo) + e * Math.sin(k.rumo), lado = e * Math.cos(k.rumo) - n * Math.sin(k.rumo);
      const proa = Math.abs(Math.atan2(Math.sin(s.hdg - k.rumo), Math.cos(s.hdg - k.rumo))), dist = -ao;
      const loc = Math.atan2(lado, k.L + 300 - ao) / rad;
      if (dist < -200 || dist > 30000 || proa > 40 * rad || Math.abs(loc) > 10) continue;
      const pap = papis.find(p => p.k === k), base = pap ? pap.base : s.chao;
      const nota = Math.abs(loc) * 3000 + dist;
      if (!melhor || nota < melhor.nota) melhor = { k, nota, dist, loc, gs: Math.atan2(s.h - base, dist + k.desl + 300) / rad - (pap?.graus || 3) };
    }
    return melhor;
  }
  function desenharIls(s) {
    const x = painel.getContext('2d'), m = 60; x.clearRect(0, 0, 120, 140); painel.hidden = !ils || !ilsLigado; if (painel.hidden) return;
    x.strokeStyle = '#fff6'; x.fillStyle = '#fff'; x.beginPath(); for (const d of [-40, -20, 20, 40]) { x.moveTo(m + d + 2, m); x.arc(m + d, m, 2, 0, 7); x.moveTo(m + 2, m + d); x.arc(m, m + d, 2, 0, 7); } x.stroke();
    const lim = a => Math.max(-48, Math.min(48, a)), lx = m - lim(ils.loc / 2.5 * 48), gy = m + lim(ils.gs / .7 * 48);
    x.strokeStyle = '#e255d0'; x.lineWidth = 3; x.beginPath(); x.moveTo(lx, 14); x.lineTo(lx, 106); x.moveTo(14, gy); x.lineTo(106, gy); x.stroke(); x.lineWidth = 1;
    x.font = '11px monospace'; x.textAlign = 'center'; x.fillText(`ILS* ${ils.k.icao} ${ils.k.nome}`, m, 122); x.fillText(`${(ils.dist / NM).toFixed(1)} NM`, m, 135);
  }

  // ---------- GPWS ----------
  let ac, som = true, ultimo = {}, antes = null, fila = 0; const buffers = {};
  addEventListener('touchstart', () => { ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); }, { passive: true });
  async function tocar(familia, nome, espera = 0) {
    const agora = performance.now(); if (!som || !ac || agora - (ultimo[nome] || -1e9) < espera) return; ultimo[nome] = agora;
    try {
      const b = await (buffers[familia + nome] ||= fetch(SONS[familia] + nome + '.wav').then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(a => new Promise((ok, no) => ac.decodeAudioData(a, ok, no))));
      const f = ac.createBufferSource(); f.buffer = b; f.connect(ac.destination); fila = Math.max(ac.currentTime, fila); f.start(fila); fila += b.duration + .05;
    } catch { delete buffers[familia + nome]; }
  }
  function gpws(v, e) {
    const { s, ctl, av } = e, fam = /embraer|e170/i.test(av.fabricante + ' ' + av.id) ? 'embraer' : 'boeing';
    const agl = (s.h - s.chao) * 3.28084, vs = s.v * Math.sin(s.gama) * 197, kt = s.v * 1.944;
    if (antes !== null && agl > 5) {
      if (vs < -100) for (const n of [2500, 1000, 500, 400, 300, 200, 100, 50, 40, 30, 20, 10]) if (antes > n && agl <= n)
        tocar(fam, n === 200 && ils ? 'minimums' : 'altitude-' + n, 3000);
      if (vs < -100 && ils && antes > 280 && agl <= 280) tocar(fam, 'approaching-minimums', 20000);
      if (agl < 2500 && vs < -(2000 + agl * 1.5)) tocar(fam, 'pull-up', 2000);
      else if (agl < 2500 && vs < -(1100 + agl)) tocar(fam === 'embraer' ? 'boeing' : fam, 'sink-rate', 3500);
      if (Math.abs(s.bank) > 35 * rad) tocar(fam, 'bank-angle', 4000);
      if (vs < -300 && agl < 500 && !ctl.trem) tocar(fam, 'too-low-gear', 4000);
      else if (vs < -300 && agl < 250 && ctl.flap < 3) tocar(fam, 'too-low-flaps', 4000);
      if (ils && ils.gs < -.35 && agl > 100 && agl < 1000 && vs < 0) tocar(fam, 'glideslope', 4000);
      if (!ctl.trem && kt > 150) { const d = s.v * 30 / 6371000, frente = new Cesium.Cartographic(s.lon + Math.sin(s.hdg) * d / Math.cos(s.lat), s.lat + Math.cos(s.hdg) * d);
        if (v.scene.globe.getHeight(frente) > s.h - 60) tocar(fam, 'terrain', 3000); }
    }
    antes = agl;
  }

  // ---------- Spawn na aproximação ----------
  const d = el('dialog', document.body); d.style.cssText = 'color:#fff;background:#0b1119;border:1px solid #456;border-radius:12px;width:min(92vw,360px)';
  function abrir() {
    d.textContent = ''; el('h3', d, 'Spawn na aproximação');
    const campo = tag => { const e = el(tag, d); e.style.cssText = 'width:100%;margin:4px 0;padding:11px;font-size:16px;color:#fff;background:#182433;border:0;border-radius:8px'; return e; };
    const av = campo('select'); HUKI_PILOTO.frota.forEach((a, i) => el('option', av, a.nome).value = i);
    const ap = campo('input'); ap.placeholder = 'Aeroporto (ICAO/IATA)';
    const pista = campo('select'), dist = campo('select'); [3, 6, 10].forEach(n => el('option', dist, n + ' NM da cabeceira').value = n); dist.value = 6;
    const msg = el('p', d); let lista = [];
    ap.onchange = async () => { pista.textContent = ''; msg.textContent = 'Buscando pistas…';
      try { const q = ap.value.trim().toUpperCase(), a = (await csv('airports.csv')).find(x => q && (x.ident === q || x.iata_code === q));
        lista = a ? (await csv('runways.csv')).filter(r => r.airport_ident === a.ident && r.closed !== '1').flatMap(cabeceiras) : [];
        lista.forEach((k, i) => el('option', pista, 'Pista ' + k.nome).value = i); msg.textContent = lista.length ? '' : 'Sem pista com coordenadas.';
      } catch { msg.textContent = 'Sem acesso à base.'; } };
    bt('Iniciar aproximação', d, async () => {
      const k = lista[pista.value]; if (!k) return msg.textContent = 'Escolha aeroporto e pista.';
      msg.textContent = 'Carregando…';
      try {
        await HUKI_PILOTO.nascer(HUKI_PILOTO.frota[av.value], k.lat, k.lon, k.rumo / rad);
        const e = HUKI_PILOTO.estado(); if (!e) throw 0;
        const m = dist.value * NM, [lon, lat] = andar(k, -m, 0), base = await relevo(Globo.viewer, k.lon, k.lat);
        Object.assign(e.s, { lat: lat * rad, lon: lon * rad, h: base + (m + k.desl + 300) * Math.tan(3 * rad), chao: base, v: 75, gama: -3 * rad, pitch: 4 * rad, bank: 0, n: .28, hdg: (k.rumo + 2 * Math.PI) % (2 * Math.PI) });
        Object.assign(e.ctl, { motor: true, manete: .28, flap: 4, freio: false, trem: true });
        const man = $('#man'); if (man) man.value = .28;
        antes = null; centro = null; d.close();
      } catch { msg.textContent = 'Não consegui iniciar. Confira a internet e o token.'; }
    });
    bt('Fechar', d, () => d.close()); d.showModal();
  }

  const espera = setInterval(() => {
    if (typeof Globo === 'undefined' || !Globo.viewer) return; clearInterval(espera);
    const v = Globo.viewer; pontos = v.scene.primitives.add(new Cesium.PointPrimitiveCollection());
    painel = el('canvas', document.body); painel.width = 120; painel.height = 140; painel.hidden = true;
    painel.style.cssText = 'position:fixed;right:8px;top:150px;background:#0b1119cc;border-radius:10px;z-index:3;pointer-events:none';
    setInterval(() => carregar(v).catch(console.error), 3000);
    setInterval(() => {
      cores(v);
      const e = window.HUKI_PILOTO?.estado?.();
      if (!e || $('#voo').hidden || document.body.classList.contains('cine')) { painel.hidden = true; ils = null; antes = null; return; }
      ils = calcIls(e.s); desenharIls(e.s); gpws(v, e);
    }, 200);
  }, 500);
  for (const [pai, texto] of [['.hk-cartoes', 'Spawn na aproximação'], ['#itens', 'APROXIMAÇÃO']]) { const p = $(pai); if (p) bt(texto, p, abrir); }
  const itens = $('#itens'); if (itens) { bt('ILS', itens, () => ilsLigado = !ilsLigado); bt('GPWS', itens, e => { som = !som; e.target.style.opacity = som ? 1 : .5; }); }
})();
