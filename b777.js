// Boeing 777-300ER. Trem e flaps separados por região; dados de voo aproximados. Sons: FGMEMBERS/777 (GPL).
(() => {
  HUKI_PILOTO.registrar({
    id: 'b777', nome: '777-300ER', fabricante: 'Boeing', glb: 'b777.glb',
    asa: 437, massa: 250000, empuxo: 1026000, flaps: ['UP', '5', '15', '20', '30'], partida: true,
    altura: 5.98, cameras: [[135, 0, -10], [140, 90, -5], [320, 0, -35]], livre: 90,
    caixas: [[-37, 37, 3.1, -3.2, 3.2], [-6, 12, 32, -3, 2], [24, 37, 11, 0, 12.5]],
    loops: ['motor1', 'motor2'], efeitos: ['flaps', 'landing-gear'], arquivo: n => 'b777-' + n + '.wav',
    som(set, s, ctl) { const mudo = !ctl.motor && s.n < .01; set('motor1', mudo ? 0 : .25 + s.n * .55, .6 + s.n * .55); set('motor2', mudo ? 0 : s.n * .8, .7 + s.n * .4); },
    animar(modelo, an, ctl, girar) {
      const V = (x, y, z) => new Cesium.Cartesian3(x, y, z), rec = 1 - an.gear, vis = an.gear > .02;
      girar(modelo, 'trem_esq', Cesium.Cartesian3.UNIT_X, 1.55 * rec, vis);
      girar(modelo, 'trem_dir', Cesium.Cartesian3.UNIT_X, -1.55 * rec, vis);
      girar(modelo, 'trem_nariz', Cesium.Cartesian3.UNIT_Z, -1.65 * rec, vis);
      girar(modelo, 'flap_esq', V(.398, .131, .908), -.26 * an.flap);
      girar(modelo, 'flap_dir', V(-.398, -.126, .909), -.26 * an.flap);
    }
  });
})();
