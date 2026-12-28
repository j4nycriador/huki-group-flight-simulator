// Congonhas: OSM (geometria, ao vivo) conferido com OurAirports (domínio público)
const SBSP = {
  // [cabeceira, lat, lon, elevação oficial em ft ou null se pendente]
  // 17R/35L: AISWEB/DECEA (correção de 2020; confirmar na ADC atual). 17L/35R: OurAirports.
  pistas: [
    { comp: 1883, a: ['17R', -23.6209493, -46.6604259, 2590], b: ['35L', -23.6343036, -46.6511871, 2630] },
    { comp: 1495, a: ['17L', -23.620800, -46.658001, null], b: ['35R', -23.631701, -46.650501, null] }],
  itens: [], pronto: false,
  async alternar() {
    const v = Globo.viewer;
    if (this.pronto) {
      const s = !this.itens[0].show; this.itens.forEach(e => e.show = s);
      return s ? this.relatorio : 'Camada oculta: compare com o satélite.';
    }
    const q = '[out:json][timeout:25];way[aeroway](around:1800,-23.6277,-46.6546);out geom;';
    const r = await fetch('https://overpass-api.de/api/interpreter?data=' + encodeURIComponent(q));
    if (!r.ok) throw new Error('OSM ' + r.status);
    const vias = (await r.json()).elements.filter(w => w.geometry);
    if (!vias.some(w => w.tags.aeroway === 'runway')) throw new Error('OSM sem pistas');
    const chao = Cesium.ClassificationType.TERRAIN, medidas = [];
    const add = e => this.itens.push(v.entities.add(e));
    for (const w of vias) {
      const tipo = w.tags.aeroway;
      const pos = Cesium.Cartesian3.fromDegreesArray(w.geometry.flatMap(p => [p.lon, p.lat]));
      if (tipo === 'runway') {
        add({ corridor: { positions: pos, width: parseFloat(w.tags.width) || 45,
          material: Cesium.Color.CYAN.withAlpha(.35), classificationType: chao } });
        let m = 0; for (let i = 1; i < pos.length; i++) m += Cesium.Cartesian3.distance(pos[i-1], pos[i]);
        medidas.push(`${w.tags.ref || 'sem ref.'}: ${Math.round(m)} m no OSM`);
      } else {
        const cor = { taxiway: Cesium.Color.YELLOW, apron: Cesium.Color.ORANGE,
          terminal: Cesium.Color.MAGENTA, hangar: Cesium.Color.MAGENTA }[tipo];
        if (cor) add({ polyline: { positions: pos, width: 2, material: cor, clampToGround: true } });
      }
    }
    for (const p of this.pistas) for (const [id, lat, lon] of [p.a, p.b])
      add({ position: Cesium.Cartesian3.fromDegrees(lon, lat), label: { text: id, font: '600 16px sans-serif',
        showBackground: true, heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
        disableDepthTestDistance: Number.POSITIVE_INFINITY } });
    const relevo = [];
    for (const p of this.pistas) {
      const pts = Array.from({ length: 41 }, (_, i) => Cesium.Cartographic.fromDegrees(
        p.a[2] + (p.b[2] - p.a[2]) * i / 40, p.a[1] + (p.b[1] - p.a[1]) * i / 40));
      await Cesium.sampleTerrainMostDetailed(v.terrainProvider, pts);
      // Oficial (nível do mar) para elipsoide: ondulação geoidal de -2,2 m
      const of = x => x[3] === null ? null : x[3] * .3048 - 2.2;
      const h0 = of(p.a) ?? pts[0].height, h1 = of(p.b) ?? pts[40].height;
      const d = pts.map((c, i) => c.height - (h0 + (h1 - h0) * i / 40));
      const sinal = n => (n > 0 ? '+' : '') + n.toFixed(1);
      relevo.push(`${p.a[0]}/${p.b[0]} (${p.comp} m): relevo ${sinal(Math.min(...d))} a ${sinal(Math.max(...d))} m` +
        (p.a[3] ? `; pontas ${p.a[0]} ${sinal(d[0])}, ${p.b[0]} ${sinal(d[40])} (vs. oficial)` : ' (sem elevação oficial)'));
    }
    v.creditDisplay.addStaticCredit(new Cesium.Credit('© OpenStreetMap contributors (ODbL)', true));
    this.pronto = true;
    return this.relatorio = [...medidas, ...relevo, 'EMAS: pendente (posição exata)', 'Prédios: pendentes'].join('\n');
  }
};
