// HUKI Spotter: andar pelo aeroporto, fotografar com zoom e acompanhar aeronaves
(() => {
  const $ = q => document.querySelector(q), rad = Math.PI / 180;
  const el = (t, p, txt, css) => { const e = document.createElement(t); e.textContent = txt || ''; if (css) e.style.cssText = css; p?.append(e); return e; };
  let s = null;
  const VIDRO = 'background:#0b1420cc;color:#fff;border:1px solid #ffffff44;border-radius:12px;';
  el('style', document.head, 'body.spot #voo,body.spot #nav,body.spot #pop,body.spot #plan,body.spot #tq{visibility:hidden!important}');
  // Todos os modelos na cena: o seu avião, bots e outros jogadores
  function avioes(col, lista = []) {
    for (let i = 0; i < col.length; i++) { const p = col.get(i);
      if (p instanceof Cesium.Model) { if (p.show) lista.push(p); } else if (p instanceof Cesium.PrimitiveCollection) avioes(p, lista); }
    return lista;
  }
  const posicao = m => Cesium.Matrix4.getTranslation(m.modelMatrix, new Cesium.Cartesian3());

  function entrar() {
    if (s || typeof Globo === 'undefined' || !Globo.viewer) return;
    const v = Globo.viewer, e = window.HUKI_PILOTO?.estado?.();
    if (e && e.s.v > 1) return alert('Pare o avião antes de sair dele.');
    let lat, lon, h;
    if (e) { const g = e.s.hdg + Math.PI / 2; lat = e.s.lat + Math.cos(g) * 45 / 6371000; lon = e.s.lon + Math.sin(g) * 45 / (6371000 * Math.cos(e.s.lat)); h = g + Math.PI; }
    else { const c = v.camera.positionCartographic; lat = c.latitude; lon = c.longitude; h = v.camera.heading; }
    s = { v, lat, lon, h, p: 0, chao: v.scene.globe.getHeight(new Cesium.Cartographic(lon, lat)) || 0, jx: 0, jy: 0, terceira: false, alvo: null, fov: v.camera.frustum.fov, voando, t: performance.now() };
    voando = false; document.body.classList.add('spot'); montar();
    // boneco simples para a terceira pessoa
    s.corpo = v.entities.add({ show: false, cylinder: { length: 1.4, topRadius: .22, bottomRadius: .28, material: Cesium.Color.fromCssColorString('#ff8a1f') } });
    s.cabeca = v.entities.add({ show: false, ellipsoid: { radii: new Cesium.Cartesian3(.17, .17, .17), material: Cesium.Color.fromCssColorString('#e8b995') } });
    v.scene.preRender.addEventListener(quadro); // registrado depois do pilot.js: a câmera passa a ser nossa
  }
  function sair() {
    if (!s) return; const { v } = s;
    v.scene.preRender.removeEventListener(quadro); v.entities.remove(s.corpo); v.entities.remove(s.cabeca);
    v.camera.frustum.fov = s.fov; voando = s.voando; s.capa.remove(); document.body.classList.remove('spot'); s = null;
  }
  function montar() {
    const capa = s.capa = el('div', document.body, '', 'position:fixed;inset:0;z-index:8;touch-action:none');
    let toque = null; // arrastar: olhar
    capa.onpointerdown = e => { if (e.target !== capa) return; toque = { id: e.pointerId, x: e.clientX, y: e.clientY }; capa.setPointerCapture(e.pointerId); };
    capa.onpointermove = e => { if (!toque || e.pointerId !== toque.id) return; const k = .004 * s.v.camera.frustum.fov;
      s.h -= (e.clientX - toque.x) * k; s.p = Math.max(-1.2, Math.min(1.4, s.p + (e.clientY - toque.y) * k)); toque.x = e.clientX; toque.y = e.clientY; s.alvo = null; rotulo(); };
    capa.onpointerup = capa.onpointercancel = e => { if (toque?.id === e.pointerId) toque = null; };
    const joy = el('div', capa, '', 'position:absolute;left:24px;bottom:50px;width:120px;height:120px;border-radius:50%;background:#fff2;border:2px solid #fff6;touch-action:none');
    const pino = el('div', joy, '', 'position:absolute;left:37px;top:37px;width:46px;height:46px;border-radius:50%;background:#fffc;pointer-events:none');
    joy.onpointerdown = joy.onpointermove = e => { if (e.type === 'pointerdown') joy.setPointerCapture(e.pointerId); if (!joy.hasPointerCapture(e.pointerId)) return;
      const r = joy.getBoundingClientRect(), x = (e.clientX - r.x - 60) / 60, y = (e.clientY - r.y - 60) / 60, m = Math.max(1, Math.hypot(x, y));
      s.jx = x / m; s.jy = y / m; pino.style.translate = `${s.jx * 37}px ${s.jy * 37}px`; };
    joy.onpointerup = joy.onpointercancel = () => { s.jx = s.jy = 0; pino.style.translate = '0 0'; };
    const zoom = el('input', capa, '', 'position:absolute;right:16px;bottom:60px;width:34px;height:220px;writing-mode:vertical-lr;direction:rtl');
    Object.assign(zoom, { type: 'range', min: 0, max: 1, step: .005, value: 0 }); zoom.oninput = () => s.zoom = +zoom.value; s.zoom = 0;
    s.info = el('output', capa, '', VIDRO + 'position:absolute;right:10px;bottom:290px;padding:3px 8px;font-size:12px');
    const barra = el('div', capa, '', 'position:absolute;left:0;right:0;top:calc(8px + env(safe-area-inset-top));display:flex;gap:6px;justify-content:center');
    const bt = (t, f) => { const b = el('button', barra, t, VIDRO + 'padding:10px 14px'); b.onclick = f; return b; };
    s.bFoco = bt('Focar avião', () => { const l = avioes(s.v.scene.primitives).sort((a, b) => Cesium.Cartesian3.distance(posicao(a), s.v.camera.positionWC) - Cesium.Cartesian3.distance(posicao(b), s.v.camera.positionWC));
      s.alvo = l[(l.indexOf(s.alvo) + 1) % l.length] || null; rotulo(); });
    bt('1ª / 3ª', () => s.terceira = !s.terceira);
    bt(window.HUKI_PILOTO?.estado?.() ? 'Voltar ao avião' : 'Sair', sair);
  }
  const rotulo = () => s.bFoco.textContent = s.alvo ? 'Próximo avião' : 'Focar avião';
  function quadro() {
    const t = performance.now(), dt = Math.min(.1, (t - s.t) / 1000); s.t = t; const { v } = s;
    if ($('#voo').hidden) return sair();
    // andar: para a frente segue o olhar; empurrar até o fim corre
    const f = -s.jy, l = s.jx, passo = (Math.hypot(f, l) > .95 ? 7 : 2.5) * dt / 6371000;
    s.lat += (Math.cos(s.h) * f - Math.sin(s.h) * l) * passo; s.lon += (Math.sin(s.h) * f + Math.cos(s.h) * l) * passo / Math.cos(s.lat);
    const c = v.scene.globe.getHeight(new Cesium.Cartographic(s.lon, s.lat)); if (c !== undefined) s.chao += (c - s.chao) * Math.min(1, 10 * dt);
    const olho = Cesium.Cartesian3.fromRadians(s.lon, s.lat, s.chao + 1.75);
    if (s.alvo && (s.alvo.isDestroyed() || !s.alvo.show)) { s.alvo = null; rotulo(); }
    if (s.alvo) { // gira suavemente até o avião
      const loc = Cesium.Matrix4.multiplyByPoint(Cesium.Matrix4.inverseTransformation(Cesium.Transforms.eastNorthUpToFixedFrame(olho), new Cesium.Matrix4()), posicao(s.alvo), new Cesium.Cartesian3());
      const h = Math.atan2(loc.x, loc.y), p = Math.atan2(loc.z, Math.hypot(loc.x, loc.y)), k = Math.min(1, 5 * dt);
      s.h += Math.atan2(Math.sin(h - s.h), Math.cos(h - s.h)) * k; s.p += (p - s.p) * k;
    }
    // zoom na lente: de 60° até 2,5°
    const alvoFov = 60 * Math.pow(2.5 / 60, s.zoom) * rad, fr = v.camera.frustum;
    fr.fov += (alvoFov - fr.fov) * Math.min(1, 8 * dt); s.info.textContent = (Math.tan(30 * rad) / Math.tan(fr.fov / 2)).toFixed(1) + '×';
    s.corpo.show = s.cabeca.show = s.terceira;
    s.corpo.position = Cesium.Cartesian3.fromRadians(s.lon, s.lat, s.chao + .75); s.cabeca.position = Cesium.Cartesian3.fromRadians(s.lon, s.lat, s.chao + 1.62);
    const recuo = s.terceira ? 4.5 : 0;
    const cam = Cesium.Cartesian3.fromRadians(s.lon - Math.sin(s.h) * recuo / (6371000 * Math.cos(s.lat)), s.lat - Math.cos(s.h) * recuo / 6371000, s.chao + 1.75 + (s.terceira ? .9 : 0));
    v.camera.setView({ destination: cam, orientation: { heading: s.h, pitch: s.p, roll: 0 } });
  }
  const espera = setInterval(() => {
    const p = $('#itens'); if (!p) return; clearInterval(espera);
    const b = el('button', null, 'SPOTTER'); b.onclick = entrar; p.prepend(b); p.style.maxHeight = '65vh'; p.style.overflowY = 'auto';
  }, 500);
})();
