// Embraer Legacy 500 (modelo do HUKI, feito com IA). Trem e flaps separados por região; dados de voo estimados.
(() => {
  HUKI_PILOTO.registrar({
    id: 'legacy500', nome: 'Embraer Legacy 500', fabricante: 'Embraer', glb: 'legacy500.glb',
    asa: 46, massa: 15500, empuxo: 62600, flaps: ['UP', '1', '2', '3', 'FULL'], partida: true,
    altura: 3.35, cameras: [[40, 0, -10], [42, 90, -5], [95, 0, -35]], livre: 26,
    caixas: [[-11, 11, 1.5, -1.6, 1.6], [-3, 3, 8, -2.6, 0], [6, 11, 4, -0.5, 3.6]],
    // Sons emprestados do E170, em tom mais agudo (turbofan menor)
    loops: ['jet'], efeitos: ['flaps', 'landing-gear', 'apu_start', 'apu_shutdown'], arquivo: n => 'e170-' + n + '.wav',
    som(set, s, ctl) { set('jet', !ctl.motor && s.n < .01 ? 0 : .12 + s.n * .75, .95 + s.n * .75); },
    animar(modelo, an, ctl, girar) {
      const V = (x, y, z) => new Cesium.Cartesian3(x, y, z), rec = 1 - an.gear, vis = an.gear > .02;
      girar(modelo, 'trem_principal_esq', Cesium.Cartesian3.UNIT_X, 1.5 * rec, vis);
      girar(modelo, 'trem_principal_dir', Cesium.Cartesian3.UNIT_X, -1.5 * rec, vis);
      girar(modelo, 'trem_nariz', Cesium.Cartesian3.UNIT_Z, -1.7 * rec, vis);
      girar(modelo, 'flap_esq', V(.171, .066, .983), -.6 * an.flap);
      girar(modelo, 'flap_dir', V(-.171, -.069, .983), -.6 * an.flap);
    }
  });
})();
