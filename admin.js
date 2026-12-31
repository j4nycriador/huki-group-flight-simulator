// Painel admin (teleporte e troca de aeronave) e câmera cinema. A senha é só uma trava simples.
(() => {
  const $ = q => document.querySelector(q), el = (t, p, txt) => { const e = document.createElement(t); e.textContent = txt || ''; p?.append(e); return e; };
  const bt = (txt, p, f) => { const b = el('button', p, txt); b.onclick = f; return b; };
  el('style', document.head, `#adm{color:#fff;background:#0b1119;border:1px solid #456;border-radius:12px;width:min(92vw,360px)}#adm input,#adm select,#adm button{width:100%;margin:4px 0;padding:11px;font-size:16px;color:#fff;background:#182433;border:0;border-radius:8px;justify-content:center}
body.cine #voo,body.cine #nav,body.cine #pop,body.cine #plan{visibility:hidden!important}
#cine{position:fixed;inset:0;z-index:9;touch-action:none;background:linear-gradient(#000 0 7%,#0000 7% 93%,#000 93%)}`);
  const d = el('dialog', document.body); d.id = 'adm';
  let liberado = false, parar = null;
  function abrir() {
    d.textContent = ''; el('h3', d, 'Admin');
    if (!liberado) {
      const i = el('input', d); i.type = 'password'; i.placeholder = 'Senha';
      const m = el('p', d);
      bt('Entrar', d, () => { if (i.value === 'admin146') { liberado = true; abrir(); } else m.textContent = 'Senha errada.'; });
    } else {
      const av = el('select', d); HUKI_PILOTO.frota.forEach((a, i) => el('option', av, a.nome).value = i);
      const atual = HUKI_PILOTO.estado(); if (atual) av.value = HUKI_PILOTO.frota.indexOf(atual.av);
      const ap = el('input', d); ap.placeholder = 'Aeroporto (ICAO/IATA)';
      const onde = el('select', d); [['solo', 'Na cabeceira'], ['1000', 'Em voo, 1.000 m'], ['8500', 'Em voo, 8.500 m']].forEach(([v, t]) => el('option', onde, t).value = v);
      const m = el('p', d);
      bt('Teleportar', d, async () => { m.textContent = 'Carregando…';
        try { await teleportar(HUKI_PILOTO.frota[av.value], ap.value.trim().toUpperCase(), onde.value); d.close(); }
        catch (e) { m.textContent = e.message || 'Falhou. Confira a internet.'; } });
      bt('🎬 Câmera cinema', d, () => { if (!HUKI_PILOTO.estado()) return m.textContent = 'Primeiro teleporte uma aeronave.'; d.close(); cinema(); });
    }
    bt('Fechar', d, () => d.close()); if (!d.open) d.showModal();
  }
  async function csv(nome) {
    const url = 'https://davidmegginson.github.io/ourairports-data/' + nome; let c, r;
    try { c = await caches.open('huki-ourairports'); r = await c.match(url); } catch {}
    if (!r) { r = await fetch(url); if (!r.ok) throw 0; try { await c.put(url, r.clone()); } catch {} }
    return Papa.parse(await r.text(), { header: true, skipEmptyLines: true }).data;
  }
  async function teleportar(aviao, codigo, onde) {
    const a = (await csv('airports.csv')).find(x => codigo && (x.ident === codigo || x.iata_code === codigo));
    if (!a) throw new Error('Aeroporto não encontrado.');
    const r = (await csv('runways.csv')).filter(p => p.airport_ident === a.ident && p.closed !== '1' && p.le_latitude_deg).sort((x, y) => y.length_ft - x.length_ft)[0];
    await HUKI_PILOTO.nascer(aviao, +(r?.le_latitude_deg || a.latitude_deg), +(r?.le_longitude_deg || a.longitude_deg), +(r?.le_heading_degT || 0));
    const e = HUKI_PILOTO.estado(); if (!e) throw new Error('A aeronave não carregou.');
    if (onde !== 'solo') { Object.assign(e.s, { h: e.s.chao + +onde, v: +onde > 5000 ? 210 : 130, pitch: .05, gama: 0, n: .65 });
      Object.assign(e.ctl, { motor: true, manete: .65, freio: false, trem: false });
      const man = $('#man'); if (man) man.value = .65; }
  }
  function cinema() {
    parar?.(); const v = Globo.viewer, capa = el('div', document.body); capa.id = 'cine';
    document.body.classList.add('cine');
    const fov = v.camera.frustum.fov, t0 = performance.now(), mistura = (a, b, k) => a + (b - a) * k;
    // Planos: [giro inicial, giro final, inclinação inicial, final, distância inicial, final] (graus e múltiplos)
    const PLANOS = [[-25, 25, -55, -35, 2.6, 1.1], [180, 130, -6, -14, .9, 1.2], [70, 110, -3, -8, 1.3, .8], [0, 0, -12, -88, .8, 3], [200, 340, -22, -18, 1.4, 1.4], [20, -20, -4, -28, .7, 4]];
    const quadro = () => {
      const e = HUKI_PILOTO.estado(); if (!e || $('#voo').hidden) return sair();
      const t = (performance.now() - t0) / 8000, p = PLANOS[Math.floor(t) % PLANOS.length], f = t % 1, k = f * f * (3 - 2 * f);
      const pos = Cesium.Matrix4.getTranslation(e.modelo.modelMatrix, new Cesium.Cartesian3());
      v.camera.frustum.fov = Cesium.Math.toRadians(48);
      v.camera.lookAt(pos, new Cesium.HeadingPitchRange(e.s.hdg + Cesium.Math.toRadians(mistura(p[0], p[1], k)), Cesium.Math.toRadians(mistura(p[2], p[3], k)), e.av.cameras[0][0] * mistura(p[4], p[5], k)));
      v.camera.lookAtTransform(Cesium.Matrix4.IDENTITY);
    };
    const sair = () => { v.scene.preRender.removeEventListener(quadro); v.camera.frustum.fov = fov; capa.remove(); document.body.classList.remove('cine'); parar = null; };
    v.scene.preRender.addEventListener(quadro); // registrado depois do pilot.js, então manda na câmera
    setTimeout(() => capa.onclick = sair, 500); parar = sair;
  }
  for (const [pai, texto] of [['#itens', 'ADMIN'], ['.hk-abas', 'Admin']]) { const p = $(pai); if (p) bt(texto, p, () => { parar?.(); abrir(); }); }
})();
