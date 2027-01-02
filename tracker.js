// HUKI Flight Tracker: voos SIMULADOS em rotas reais (fonte única do tráfego) + mapa
(() => {
  const rad = Math.PI / 180, R = 6371, $ = q => document.querySelector(q);
  const CIAS = { BNA: 'Bunnie Airlines', NTJ: 'NETJET', HKA: 'HOKIair', SPA: 'SPA', DAS: 'DAS' };
  const AV = { b737: ['737 MAX 7', 780, 1500], max10: ['737 MAX 10', 780, 1800], e170: ['E170', 750, 1300], legacy500: ['Legacy 500', 780, 1200], legacy650: ['Legacy 650', 760, 1400], b767: ['767-200', 830, 1700], b777: ['777-300ER', 880, 2500] };
  // origem, destino, aeronaves compatíveis (ida e volta)
  const ROTAS = ('SBSP SBRJ b737,e170,legacy500|SBSP SBBR max10,b737,b767|SBSP SBFL b737,e170|SBSP SBCF e170,b737|SBSP SBCT e170,legacy650|SBGR SBSV max10,b737|SBGR SBRF max10,b767|SBGR SBPA b737,max10|SBKP SBCF e170|' +
    'SBGR SAEZ max10,b767,b777|SBGR SCEL max10,b767|SBGR LPPT b777,b767|SBGR KMIA b777,b767|SBGR KJFK b777|KJFK KLAX max10,b767,b777|KORD KLAX max10|KJFK EGLL b777,b767|KLAX RJTT b777|EGLL OMDB b777|LFPG LEMD max10,b737|RJTT RJOO b767,max10|KLAX KSFO e170,max10|SBBR SBEG max10|SBSP SBPS b737').split('|').map(r => r.split(' '));
  let ap = {}, voos = [], sel = null, hits = [], terra = [];
  const claim = new Set();
  const vet = p => [Math.cos(p[1] * rad) * Math.cos(p[0] * rad), Math.cos(p[1] * rad) * Math.sin(p[0] * rad), Math.sin(p[1] * rad)];
  const ang = (a, b) => Math.acos(Math.max(-1, Math.min(1, vet(a).reduce((s, x, i) => s + x * vet(b)[i], 0))));
  function ao(a, b, f) { const w = ang(a, b) || 1e-9, A = vet(a), B = vet(b), k = Math.sin((1 - f) * w) / Math.sin(w), j = Math.sin(f * w) / Math.sin(w), c = A.map((x, i) => x * k + B[i] * j); return [Math.atan2(c[1], c[0]) / rad, Math.atan2(c[2], Math.hypot(c[0], c[1])) / rad]; }
  function criar() {
    let n = 0;
    ROTAS.forEach(([a, b, avs], i) => [[a, b], [b, a]].forEach(([de, para], s) => {
      if (!ap[de] || !ap[para]) return;
      const lista = avs.split(','), km = ang(ap[de].p, ap[para].p) * R;
      for (let k = 0; k < 3; k++, n++) { const av = lista[(i + k + s) % lista.length], cia = Object.keys(CIAS)[(i + k) % 5], dur = km / AV[av][1] * 3600 + 900, ciclo = Math.max(5400, dur + 2400);
        voos.push({ id: n, de, para, av, km, dur, ciclo, fase: ciclo * ((k + i * .137 + s * .41) / 3 % 1), num: cia + (1000 + n), cia: CIAS[cia], mat: 'ZZ-' + String.fromCharCode(65 + n % 26, 65 + (n * 7) % 26, 65 + (n * 11) % 26) }); }
    }));
  }
  function estado(v) {
    const t = ((Date.now() / 1000 + v.fase) % v.ciclo + v.ciclo) % v.ciclo, noAr = t < v.dur, f = Math.min(1, t / v.dur), de = ap[v.de].p, para = ap[v.para].p;
    const p = noAr ? ao(de, para, f) : t < v.dur + 900 ? para : de, q = ao(de, para, Math.min(1, f + .002));
    const feito = f * v.km, falta = v.km - feito, cruz = v.av.startsWith('legacy') ? 12500 : v.km < 500 ? 7500 : 11300;
    const alt = noAr ? Math.max(0, Math.min(cruz, feito * 70, falta * 55)) : 0;
    return { p, noAr, f, alt, v: noAr ? AV[v.av][1] / 3.6 * (alt < 3000 ? .55 : 1) : 0, hdg: Math.atan2((q[0] - p[0]) * Math.cos(p[1] * rad), q[1] - p[1]),
      status: !noAr ? 'No solo' : feito < 8 ? 'Decolando' : falta < 30 ? 'Aproximação' : alt >= cruz ? 'Cruzeiro' : falta < 250 ? 'Descida' : 'Subida' };
  }
  // Tudo o que está no mundo: voos calculados, bots em 3D e o seu avião
  function todos() {
    const bots = window.TRAFEGO?.lista?.() || [], em3d = new Set(bots.map(b => b.voo.id));
    const l = voos.filter(v => !em3d.has(v.id)).map(v => ({ v, ...estado(v) })).filter(x => x.noAr).concat(bots.map(b => ({ v: b.voo, p: b.p, hdg: b.hdg, alt: b.alt, v_: 0, vel: b.v, status: b.status, f: estado(b.voo).f, bot: true })));
    const e = window.HUKI_PILOTO?.estado?.();
    if (e) l.push({ v: { id: -1, num: 'VOCÊ', cia: $('.hk') ? 'Seu voo' : '', av: e.av.id, mat: '—' }, p: [e.s.lon / rad, e.s.lat / rad], hdg: e.s.hdg, alt: e.s.h, vel: e.s.v, status: e.s.h - e.s.chao > 5 ? 'Em voo' : 'No solo', eu: true });
    return l;
  }
  window.TRACKER = {
    estado, claim,
    // o tráfego 3D pede um voo que sai (ou chega) deste aeroporto e cabe na pista
    reservar(icao, chegada, pista, usados) {
      const l = voos.filter(v => !claim.has(v.id) && (chegada ? v.para : v.de) === icao && AV[v.av][2] <= pista && !usados.includes(v.id));
      if (!l.length) return null;
      const quando = v => { const t = (Date.now() / 1000 + v.fase) % v.ciclo; return chegada ? Math.abs(v.dur - t) : v.ciclo - t; };
      return l.sort((a, b) => quando(a) - quando(b))[0];
    },
    liberar(b) { claim.delete(b.voo.id); if (b.partiu) { const v = b.voo, d = ang(ap[v.de].p, b.p) * R; v.fase = d / v.km * v.dur - Date.now() / 1000 % v.ciclo; } },
    aeroporto: id => ap[id],
    perto: p => voos.filter(v => !claim.has(v.id)).map(v => ({ v, ...estado(v) })).filter(x => x.noAr && x.alt > 600 && ang(x.p, p) * R < 30),
    minimapa(x, P, zoom, tela) { hits = []; desenharVoos(x, P, zoom, hits, tela.clientWidth, tela.clientHeight); hits.tela = tela; }
  };
  function aviao(x, px, py, h, cor, t) {
    x.save(); x.translate(px, py); x.rotate(h); x.scale(t, t); x.fillStyle = cor; x.strokeStyle = '#000'; x.lineWidth = .8; x.beginPath();
    [[0, -11], [1.8, -8], [1.8, -2.5], [11, 3], [11, 5.5], [1.8, 3], [1.5, 7.5], [4.5, 10], [4.5, 11.5], [0, 10]].concat([[-4.5, 11.5], [-4.5, 10], [-1.5, 7.5], [-1.8, 3], [-11, 5.5], [-11, 3], [-1.8, -2.5], [-1.8, -8]]).forEach((q, i) => x[i ? 'lineTo' : 'moveTo'](...q));
    x.closePath(); x.fill(); x.stroke(); x.restore();
  }
  function desenharVoos(x, P, zoom, alvo, w, h, filtro = '') {
    const l = todos(), s = l.find(a => a.v.id === sel);
    const linha = (a, b, cor, tr) => { x.beginPath(); for (let i = 0; i <= 40; i++) x[i ? 'lineTo' : 'moveTo'](...P(...ao(a, b, i / 40))); x.strokeStyle = cor; x.lineWidth = 2; x.setLineDash(tr); x.stroke(); x.setLineDash([]); };
    if (s && ap[s.v.de]) { linha(ap[s.v.de].p, s.p, '#5cc8ff', []); linha(s.p, ap[s.v.para].p, '#ff5fd7', [6, 5]); x.fillStyle = '#fff'; x.font = '11px sans-serif'; x.fillText(s.v.de, ...P(...ap[s.v.de].p)); x.fillText(s.v.para, ...P(...ap[s.v.para].p)); }
    for (const a of l) {
      const [px, py] = P(...a.p); if (px < -20 || py < -20 || px > w + 20 || py > h + 20) continue;
      if (filtro && ![a.v.num, a.v.de, a.v.para, AV[a.v.av]?.[0], a.v.cia, ap[a.v.de]?.iata, ap[a.v.para]?.iata].join(' ').toUpperCase().includes(filtro)) continue;
      aviao(x, px, py, a.hdg, a.eu ? '#5cc8ff' : a.v.id === sel ? '#ff5fd7' : '#ffc928', a.v.id === sel ? 1.1 : .75);
      if (zoom > 60 || a.v.id === sel) { x.fillStyle = '#fff'; x.font = '10px sans-serif'; x.fillText(a.v.num, px + 10, py - 4); }
      alvo.push({ id: a.v.id, px, py });
    }
    return s;
  }
  const ficha = a => { if (!a) return ''; const v = a.v; return `${v.num} · ${v.cia}\n${AV[v.av]?.[0] || v.av} · ${v.mat}\n${v.de ? `${ap[v.de].iata || v.de} (${v.de}) → ${ap[v.para].iata || v.para} (${v.para})\n` : ''}${Math.round(a.alt * 3.281)} ft · ${Math.round((a.vel ?? a.v_ ?? 0) * 1.944)} kt · ${(Math.round(a.hdg / rad) + 360) % 360}°\n${a.status}${v.de ? ' · voo simulado' : ''}`; };
  const escolher = (l, x, y) => { const m = l.map(h => [Math.hypot(h.px - x, h.py - y), h.id]).sort((a, b) => a[0] - b[0])[0]; sel = m && m[0] < 22 ? m[1] : null; };
  // Toque no minimapa: seleciona a aeronave
  let toque, cartao;
  addEventListener('pointerdown', e => toque = [e.clientX, e.clientY], true);
  addEventListener('pointerup', e => { if (e.target !== hits.tela || Math.hypot(e.clientX - toque[0], e.clientY - toque[1]) > 8) return; const r = e.target.getBoundingClientRect(); escolher(hits, e.clientX - r.x, e.clientY - r.y); }, true);

  // ---------- Tela completa ----------
  let tela, zoom = 7, centro = [-47, -22], busca = '', relogio;
  function abrir() {
    if (tela) return;
    tela = document.createElement('div'); tela.style.cssText = 'position:fixed;inset:0;z-index:30;background:#07111d;color:#fff';
    tela.innerHTML = `<canvas style="width:100%;height:100%;touch-action:none"></canvas><div style="position:absolute;top:max(8px,env(safe-area-inset-top));left:8px;right:8px;display:flex;gap:6px"><input placeholder="Voo, aeroporto ou modelo" style="flex:1;min-width:0;padding:10px;font-size:16px;color:#000;border-radius:8px"><button>+</button><button>−</button><button>Fechar</button></div><output style="position:absolute;left:8px;bottom:max(8px,env(safe-area-inset-bottom));white-space:pre-line;background:#101d2df0;border-radius:12px;padding:10px 14px;font-size:13px"></output>`;
    document.body.append(tela);
    const c = tela.querySelector('canvas'), [mais, menos, fim] = tela.querySelectorAll('button'), info = tela.querySelector('output'), dedos = new Map(); let alvo = [], ini;
    tela.querySelectorAll('button').forEach(b => b.style.cssText = 'padding:8px 14px;color:#fff;background:#182433;border:0;border-radius:8px');
    const P = (lo, la) => [c.width / 2 + (((lo - centro[0]) % 360 + 540) % 360 - 180) * zoom * .85, c.height / 2 - (la - centro[1]) * zoom];
    const pintar = () => {
      c.width = c.clientWidth; c.height = c.clientHeight; const x = c.getContext('2d');
      x.strokeStyle = '#3d5a75'; x.lineWidth = 1; for (const t of terra) { x.beginPath(); let ant; for (const q of t) { const p = P(...q); x[ant && Math.abs(p[0] - ant) < c.width ? 'lineTo' : 'moveTo'](...p); ant = p[0]; } x.stroke(); }
      x.font = '10px sans-serif'; for (const a of Object.values(ap)) { if (!a.usado && zoom < 40) continue; const [px, py] = P(...a.p); if (px < 0 || py < 0 || px > c.width || py > c.height) continue; x.fillStyle = '#8fb0cc'; x.fillRect(px - 2, py - 2, 4, 4); if (zoom > 12) x.fillText(a.iata || a.id, px + 4, py + 10); }
      alvo = []; const s = desenharVoos(x, P, zoom, alvo, c.width, c.height, busca); info.textContent = ficha(s); info.hidden = !s;
    };
    mais.onclick = () => { zoom = Math.min(600, zoom * 1.8); pintar(); }; menos.onclick = () => { zoom = Math.max(1.2, zoom / 1.8); pintar(); };
    fim.onclick = () => { clearInterval(relogio); tela.remove(); tela = null; };
    tela.querySelector('input').oninput = e => { busca = e.target.value.trim().toUpperCase(); const a = busca.length > 2 && todos().find(a => a.v.num === busca); if (a) { sel = a.v.id; centro = [...a.p]; } pintar(); };
    c.onpointerdown = e => { dedos.set(e.pointerId, [e.clientX, e.clientY]); ini = [e.clientX, e.clientY]; c.setPointerCapture(e.pointerId); };
    c.onpointermove = e => { const a = dedos.get(e.pointerId); if (!a) return; const b = [...dedos].find(([id]) => id !== e.pointerId)?.[1];
      if (b) zoom = Math.max(1.2, Math.min(600, zoom * Math.hypot(e.clientX - b[0], e.clientY - b[1]) / Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1]))));
      else { centro[0] -= (e.clientX - a[0]) / zoom / .85; centro[1] += (e.clientY - a[1]) / zoom; }
      dedos.set(e.pointerId, [e.clientX, e.clientY]); pintar(); };
    c.onpointerup = c.onpointercancel = e => { dedos.delete(e.pointerId); if (e.type === 'pointerup' && Math.hypot(e.clientX - ini[0], e.clientY - ini[1]) < 8) { escolher(alvo, e.clientX, e.clientY); pintar(); } };
    pintar(); relogio = setInterval(pintar, 1000);
  }
  (async () => {
    const txt = await (await fetch('https://davidmegginson.github.io/ourairports-data/airports.csv')).text();
    for (const a of Papa.parse(txt, { header: true, skipEmptyLines: true }).data) if (a.type === 'large_airport' || a.type === 'medium_airport') ap[a.ident] = { id: a.ident, iata: a.iata_code, p: [+a.longitude_deg, +a.latitude_deg] };
    criar(); for (const v of voos) ap[v.de].usado = ap[v.para].usado = true;
    const j = await (await fetch('https://cdn.jsdelivr.net/gh/nvkelso/natural-earth-vector@v5.1.2/geojson/ne_50m_admin_0_countries.geojson')).json();
    terra = j.features.flatMap(f => f.geometry.type === 'Polygon' ? f.geometry.coordinates : f.geometry.coordinates.flat());
  })().catch(console.error);
  setInterval(() => { // ficha do avião escolhido no minimapa
    const s = !tela && sel !== null && $('#nav') && todos().find(a => a.v.id === sel);
    if (!cartao) { cartao = document.createElement('button'); cartao.style.cssText = 'position:fixed;left:8px;top:250px;z-index:6;white-space:pre-line;text-align:left;font-size:11px;background:#101d2de8;color:#fff;border:1px solid #456;border-radius:10px;padding:8px'; cartao.onclick = () => { centro = [...todos().find(a => a.v.id === sel).p]; zoom = 40; abrir(); }; document.body.append(cartao); }
    cartao.hidden = !s; if (s) cartao.textContent = ficha(s) + '\nToque para abrir o Tracker';
  }, 1000);
  for (const [p, t] of [['.hk-cartoes', 'FLIGHT TRACKER'], ['#itens', 'FLIGHT TRACKER']]) if ($(p)) { const b = document.createElement('button'); b.textContent = t; b.onclick = abrir; $(p).append(b); }
})();
