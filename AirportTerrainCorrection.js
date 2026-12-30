// Corrige o relevo só sob pistas, taxiways e pátios. Lê o OSM que o infra.js já guardou em cache.
(() => {
  const M = 111320, RAD = 180 / Math.PI;
  // Ajuste h(s)=a+bs+cs² (mínimos quadrados): mantém inclinação e curva vertical, tira as ondas
  function ajustar(s, h) {
    const L = s.at(-1) || 1, A = [[0,0,0,0],[0,0,0,0],[0,0,0,0]];
    s.forEach((x, i) => { const b = [1, x / L, (x / L) ** 2];
      for (let r = 0; r < 3; r++) { for (let c = 0; c < 3; c++) A[r][c] += b[r] * b[c]; A[r][3] += b[r] * h[i]; } });
    for (let i = 0; i < 3; i++) for (let r = 0; r < 3; r++) if (r !== i) { const f = A[r][i] / A[i][i];
      for (let c = i; c < 4; c++) A[r][c] -= f * A[i][c]; }
    return s.map(x => A[0][3] / A[0][0] + A[1][3] / A[1][1] * x / L + A[2][3] / A[2][2] * (x / L) ** 2);
  }
  function plano(xy, h) {
    const n = h.length, med = v => v.reduce((a, b) => a + b, 0) / n;
    const mx = med(xy.map(p => p[0])), my = med(xy.map(p => p[1])), mh = med(h);
    let a = 0, b = 0, c = 0, d = 0, e = 0;
    xy.forEach((p, i) => { const x = p[0] - mx, y = p[1] - my, z = h[i] - mh; a += x * x; b += x * y; c += y * y; d += x * z; e += y * z; });
    const det = a * c - b * b || 1, gx = (d * c - e * b) / det, gy = (e * a - d * b) / det;
    return xy.map(p => mh + gx * (p[0] - mx) + gy * (p[1] - my));
  }
  globalThis.ATC = { ajustar, plano };
  if (typeof window === 'undefined') return;

  let original = null, atualId = '', ocupado = false;
  const amostrar = (prov, pts) => Cesium.sampleTerrainMostDetailed(prov, pts.map(p => Cesium.Cartographic.fromDegrees(p[0], p[1])));

  async function montar(els, prov) {
    const lat0 = els.find(e => e.geometry).geometry[0].lat, kx = M * Math.cos(lat0 / RAD);
    const trechos = [], caixa = [180, 90, -180, -90];
    const vias = [], pistas = {};
    for (const e of els) { // junta os pedaços de cada pista
      if (e.tags?.aeroway !== 'runway' || !e.geometry || !e.tags.ref) { vias.push(e); continue; }
      (pistas[e.tags.ref] ||= { tags: e.tags, partes: [] }).partes.push(e.geometry);
    }
    for (const r of Object.values(pistas)) {
      const g = r.partes.flat(), a = g[0], longe = o => g.reduce((m, p) => Math.hypot(p.lon - o.lon, p.lat - o.lat) > Math.hypot(m.lon - o.lon, m.lat - o.lat) ? p : m);
      const p1 = longe(a), p2 = longe(p1), t = p => (p.lon - p1.lon) * (p2.lon - p1.lon) + (p.lat - p1.lat) * (p2.lat - p1.lat);
      vias.push({ tags: r.tags, geometry: g.sort((x, y) => t(x) - t(y)) });
    }
    for (const e of vias) {
      const tipo = e.tags?.aeroway;
      if (!e.geometry || !/runway|taxiway|apron/.test(tipo)) continue;
      const pts = [];
      e.geometry.forEach((p, i, g) => { // um ponto a cada ~30 m
        const ant = g[i - 1] || p, n = Math.max(1, Math.ceil(Math.hypot((p.lon - ant.lon) * kx, (p.lat - ant.lat) * M) / 30));
        for (let k = i ? 1 : n; k <= n; k++) pts.push([ant.lon + (p.lon - ant.lon) * k / n, ant.lat + (p.lat - ant.lat) * k / n]);
      });
      if (pts.length < 4) continue;
      const h = (await amostrar(prov, pts)).map(c => c.height);
      if (h.some(x => !Number.isFinite(x))) continue;
      const xy = pts.map(p => [p[0] * kx, p[1] * M]), s = [0];
      for (let i = 1; i < xy.length; i++) s.push(s[i-1] + Math.hypot(xy[i][0] - xy[i-1][0], xy[i][1] - xy[i-1][1]));
      // pátio: nível médio do contorno; pistas e taxiways: perfil ajustado
      const alvo = tipo === 'apron' ? plano(xy, h) : ajustar(s, h);
      if (Math.max(...alvo.map((a, i) => Math.abs(a - h[i]))) > 15) continue; // suspeito: preserva o original
      pts.forEach(p => { caixa[0] = Math.min(caixa[0], p[0]); caixa[1] = Math.min(caixa[1], p[1]);
        caixa[2] = Math.max(caixa[2], p[0]); caixa[3] = Math.max(caixa[3], p[1]); });
      trechos.push({ tipo, xy, alvo, meia: tipo === 'apron' ? 0 : (parseFloat(e.tags.width) || 20) / 2 });
    }
    return { trechos, kx, caixa: [caixa[0] - .002, caixa[1] - .002, caixa[2] + .002, caixa[3] + .002] };
  }
  // Peso 1 no pavimento (+15 m), caindo suavemente a 0 em mais 60 m
  function corrigir(z, lon, lat, h) {
    const x = lon * z.kx, y = lat * M; let soma = 0, pesos = 0, forte = 0, naPista = null, perto = Infinity;
    for (const t of z.trechos) {
      let d = Infinity, a = 0, dentro = false;
      for (let i = 1; i < t.xy.length; i++) {
        const [x1, y1] = t.xy[i-1], [x2, y2] = t.xy[i], dx = x2 - x1, dy = y2 - y1;
        const u = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1)));
        const q = Math.hypot(x - x1 - u * dx, y - y1 - u * dy);
        if (q < d) { d = q; a = t.alvo[i-1] + u * (t.alvo[i] - t.alvo[i-1]); }
        if (t.tipo === 'apron' && (y1 > y) !== (y2 > y) && x < x1 + (y - y1) / dy * dx) dentro = !dentro;
      }
      if (t.tipo === 'runway' && d <= t.meia + 15 && d < perto) { perto = d; naPista = a; }
      const f = Math.max(0, Math.min(1, ((dentro ? 0 : d - t.meia - 15)) / 60)), w = 1 - f * f * (3 - 2 * f);
      if (!w) continue;
      const p = w ** 4 * (t.tipo === 'runway' ? 20 : 1); // pista tem prioridade
      soma += p * a; pesos += p; forte = Math.max(forte, w);
    }
    if (naPista !== null) return naPista;
    return pesos ? h + forte * (soma / pesos - h) : h;
  }
  function envolver(base, z) {
    const cache = new Map(), N = 33, W = Cesium.Math.toDegrees;
    const p = Object.create(base);
    p.requestTileGeometry = (x, y, nivel, req) => {
      const r = base.tilingScheme.tileXYToRectangle(x, y, nivel), [o, s, l, n] = z.caixa;
      if (nivel < 11 || W(r.east) < o || W(r.west) > l || W(r.north) < s || W(r.south) > n)
        return base.requestTileGeometry(x, y, nivel, req);
      const k = `${nivel}/${x}/${y}`;
      if (!cache.has(k)) {
        const pts = [];
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++)
          pts.push(new Cesium.Cartographic(r.west + r.width * i / (N - 1), r.north - r.height * j / (N - 1)));
        cache.set(k, Cesium.sampleTerrainMostDetailed(base, pts).then(a => Float32Array.from(a,
          c => corrigir(z, W(c.longitude), W(c.latitude), c.height || 0))).catch(e => { cache.delete(k); throw e; }));
        if (cache.size > 120) cache.delete(cache.keys().next().value);
      }
      return cache.get(k).then(buffer => new Cesium.HeightmapTerrainData({ buffer: buffer.slice(), width: N, height: N, childTileMask: 15 }));
    };
    return p;
  }
  async function avaliar() {
    if (ocupado || typeof Globo === 'undefined' || !Globo.viewer) return;
    const v = Globo.viewer, c = v.camera.positionCartographic;
    const lat = c.latitude * RAD, lon = c.longitude * RAD;
    ocupado = true;
    try {
      const cache = await caches.open('huki-infra');
      let achado = null;
      if (c.height < 15000) for (const req of await cache.keys()) {
        if (!req.url.includes('/osm/')) continue;
        const els = (await (await cache.match(req)).json()).elements, g = els.find(e => e.geometry)?.geometry[0];
        if (g && Math.hypot(g.lat - lat, (g.lon - lon) * Math.cos(c.latitude)) * M < 8000) { achado = { id: req.url, els }; break; }
      }
      if (!achado) { if (original) { v.terrainProvider = original; original = null; atualId = ''; } return; }
      if (achado.id === atualId) return;
      const base = original || v.terrainProvider;
      const z = await montar(achado.els, base);
      original = base; atualId = achado.id;
      v.terrainProvider = z.trechos.length ? envolver(base, z) : base;
    } catch (e) { console.error('ATC', e); }
    finally { ocupado = false; }
  }
  setInterval(avaliar, 3000);
})();
