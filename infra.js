// Aeroportos 3D: OSM + OurAirports. Piso no Cesium (colado ao relevo), prédios em Three.js
(() => {
  const CFG = { lod1: 60000, lod2: 15000, lod3: 6000, sair: 20000 }; // metros da câmera
  const SERVIDORES = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
  let v, C, lista, baixando, atual = null, falhou = {}, render, cena, cam, sol, ds, aviso;
  const mats = {};
  const material = cor => mats[cor] ||= new THREE.MeshLambertMaterial({ color: cor, side: THREE.DoubleSide });

  async function cache(chave, buscar) {
    let c, r; try { c = await caches.open('huki-infra'); r = await c.match(chave); } catch {}
    if (r && Date.now() - r.headers.get('x-em') < 6048e5) return r.text();
    const txt = await buscar();
    try { await c.put(chave, new Response(txt, { headers: { 'x-em': Date.now() } })); } catch {}
    return txt;
  }
  async function aeroportos() {
    const url = 'https://davidmegginson.github.io/ourairports-data/airports.csv';
    const txt = await cache(url, async () => (await fetch(url)).text());
    return Papa.parse(txt, { header: true, skipEmptyLines: true }).data
      .filter(a => /large_airport|medium_airport/.test(a.type) && a.icao_code)
      .map(a => ({ id: a.icao_code, lat: +a.latitude_deg, lon: +a.longitude_deg, alt: (+a.elevation_ft || 0) * .3048 }));
  }
  const osm = (id, signal) => cache('https://huki.invalid/osm/' + id, async () => {
    const q = `[out:json][timeout:30];nwr[aeroway=aerodrome][icao="${id}"];map_to_area->.a;` +
      '(way[aeroway](area.a);node[aeroway~"gate|parking_position"](area.a);way[building](area.a);rel[building](area.a););out geom;';
    for (const s of SERVIDORES) try {
      const r = await fetch(s + '?data=' + encodeURIComponent(q), { signal });
      if (r.ok) return await r.text();
    } catch (e) { if (signal.aborted) throw e; }
    throw new Error('Overpass indisponível');
  });

  function descarregar() {
    if (!atual) return;
    atual.ctrl.abort(); ds.entities.removeAll();
    for (const m of [...atual.grupo.children]) { m.geometry.dispose(); atual.grupo.remove(m); }
    cena.remove(atual.grupo); render.clear(); atual = null; aviso.textContent = '';
  }
  const graus = g => Cesium.Cartesian3.fromDegreesArray(g.flatMap(p => [p.lon, p.lat]));

  async function piso(a) {
    a.els = JSON.parse(await osm(a.id, a.ctrl.signal)).elements;
    if (atual !== a) return;
    if (!a.els.length) { aviso.textContent = a.id + ': sem geometria no OpenStreetMap'; return; }
    const chao = Cesium.ClassificationType.TERRAIN;
    for (const e of a.els) {
      const tipo = e.tags?.aeroway, g = e.geometry;
      if (!g || !/runway|taxiway|apron/.test(tipo)) continue;
      const pos = graus(g), larg = parseFloat(e.tags.width);
      if (tipo === 'apron') ds.entities.add({ polygon: { hierarchy: pos, material: C.fromCssColorString('#8d9093').withAlpha(.85), classificationType: chao } });
      else if (larg) ds.entities.add({ corridor: { positions: pos, width: larg, classificationType: chao,
        material: C.fromCssColorString(tipo === 'runway' ? '#34373b' : '#55585c') } });
      else ds.entities.add({ polyline: { positions: pos, width: 3, clampToGround: true, // largura não informada
        material: tipo === 'runway' ? C.WHITE : C.YELLOW } });
    }
    aviso.textContent = a.id + ' · © OpenStreetMap (ODbL)';
  }
  async function predios(a) {
    const itens = [];
    let semAltura = 0;
    for (const e of a.els) {
      const t = e.tags || {};
      if (e.type === 'node') { ds.entities.add({ position: Cesium.Cartesian3.fromDegrees(e.lon, e.lat),
        point: { pixelSize: 5, color: C.CYAN, heightReference: Cesium.HeightReference.CLAMP_TO_GROUND },
        label: t.ref && { text: t.ref, font: '12px sans-serif', showBackground: true, pixelOffset: new Cesium.Cartesian2(0, -14),
          heightReference: Cesium.HeightReference.CLAMP_TO_GROUND, distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 2500) } });
        continue; }
      if (!t.building && !/terminal|hangar/.test(t.aeroway)) continue;
      const aneis = e.geometry ? [e.geometry] : (e.members || []).filter(m => m.role === 'outer' && m.geometry).map(m => m.geometry);
      for (const g of aneis) {
        if (g.length < 4 || g[0].lat !== g.at(-1).lat || g[0].lon !== g.at(-1).lon) continue;
        const h = parseFloat(t.height) || parseFloat(t['building:levels']) * 3; // 3 m por andar: aproximação
        if (h) itens.push({ g, h, cor: t.aeroway === 'terminal' ? 0xd9dde0 : t.aeroway === 'hangar' ? 0x9aa7b0 : 0xbfb8ad });
        else { semAltura++; ds.entities.add({ polyline: { positions: graus(g), width: 2, material: C.ORANGE, clampToGround: true } }); }
      }
    }
    const pts = itens.map(i => Cesium.Cartographic.fromDegrees(i.g[0].lon, i.g[0].lat));
    if (pts.length) await Cesium.sampleTerrainMostDetailed(v.terrainProvider, pts);
    if (atual !== a) return;
    const local = c => Cesium.Matrix4.multiplyByPoint(a.inv, c, new Cesium.Cartesian3());
    itens.forEach((it, i) => {
      const forma = new THREE.Shape(graus(it.g).map(c => { const p = local(c); return new THREE.Vector2(p.x, p.y); }));
      const m = new THREE.Mesh(new THREE.ExtrudeGeometry(forma, { depth: it.h, bevelEnabled: false }), material(it.cor));
      m.position.z = local(Cesium.Cartographic.toCartesian(pts[i])).z;
      a.grupo.add(m);
    });
    aviso.textContent = `${a.id}: ${itens.length} prédios 3D, ${semAltura} sem altura (contorno) · © OpenStreetMap`;
  }

  async function avaliar() {
    if (document.querySelector('#voo').hidden) return;
    const p = v.camera.positionWC;
    if (v.camera.positionCartographic.height > CFG.lod1) return descarregar(); // LOD 0
    if (!lista) { baixando ||= aeroportos().then(l => lista = l).catch(() => baixando = null); return; } // LOD 1
    let perto, dist = Infinity;
    for (const x of lista) {
      if (Math.abs(x.lat - Cesium.Math.toDegrees(v.camera.positionCartographic.latitude)) > .6) continue;
      const d = Cesium.Cartesian3.distance(p, x.pos ||= Cesium.Cartesian3.fromDegrees(x.lon, x.lat, x.alt));
      if (d < dist) { dist = d; perto = x; }
    }
    if (atual && (dist > CFG.sair || perto.id !== atual.id)) descarregar();
    if (!atual && perto && dist < CFG.lod2 && !(Date.now() - falhou[perto.id] < 60000)) { // LOD 2
      const m = Cesium.Transforms.eastNorthUpToFixedFrame(perto.pos);
      const a = atual = { id: perto.id, ctrl: new AbortController(), grupo: new THREE.Group(), m,
        inv: Cesium.Matrix4.inverseTransformation(m, new Cesium.Matrix4()) };
      cena.add(a.grupo); aviso.textContent = 'Carregando ' + a.id + '…';
      piso(a).catch(() => { if (atual === a) { falhou[a.id] = Date.now(); descarregar(); aviso.textContent = a.id + ': falha ao consultar o OSM'; } });
    }
    if (atual?.els?.length && !atual.lod3 && dist < CFG.lod3) { atual.lod3 = true; predios(atual).catch(console.error); } // LOD 3
  }
  function desenhar() {
    const el = render.domElement;
    el.hidden = !atual || document.querySelector('#voo').hidden;
    if (el.hidden) return;
    const w = el.clientWidth, h = el.clientHeight;
    if (el.width !== w || el.height !== h) render.setSize(w, h, false);
    const l = (c, ponto) => Cesium.Matrix4[ponto ? 'multiplyByPoint' : 'multiplyByPointAsVector'](atual.inv, c, new Cesium.Cartesian3());
    const p = l(v.camera.positionWC, true), d = l(v.camera.directionWC), u = l(v.camera.upWC);
    cam.fov = Cesium.Math.toDegrees(v.camera.frustum.fovy); cam.aspect = w / h; cam.updateProjectionMatrix();
    cam.position.set(p.x, p.y, p.z); cam.up.set(u.x, u.y, u.z); cam.lookAt(p.x + d.x, p.y + d.y, p.z + d.z);
    const s = v.scene.context.uniformState.sunDirectionWC;
    if (s) { const sl = l(s); sol.position.set(sl.x, sl.y, sl.z); sol.intensity = Math.max(0, sl.z) * .8; }
    render.render(cena, cam);
  }
  const espera = setInterval(() => {
    if (typeof Globo === 'undefined' || !Globo.viewer) return;
    clearInterval(espera); v = Globo.viewer; C = Cesium.Color;
    render = new THREE.WebGLRenderer({ alpha: true, antialias: false });
    render.domElement.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none';
    document.querySelector('#globo').after(render.domElement);
    cena = new THREE.Scene(); cam = new THREE.PerspectiveCamera(60, 1, 2, 40000);
    sol = new THREE.DirectionalLight(0xffffff, .8); cena.add(sol, new THREE.AmbientLight(0xffffff, .4));
    v.dataSources.add(ds = new Cesium.CustomDataSource('infra'));
    aviso = document.createElement('output');
    aviso.style.cssText = 'position:fixed;left:50%;translate:-50%;bottom:calc(4px + env(safe-area-inset-bottom));font-size:11px;background:var(--painel);padding:2px 8px;border-radius:4px;white-space:nowrap';
    document.querySelector('#voo').append(aviso);
    v.scene.postRender.addEventListener(desenhar);
    setInterval(avaliar, 1500);
  }, 500);
})();
