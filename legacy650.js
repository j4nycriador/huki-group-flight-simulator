// Embraer Legacy 650 (modelo gerado no Meshy AI). Trem separado por região; dados de voo estimados.
// Sons: FlightGear Embraer-ERJ-145 (GPL-2.0); flaps do E170. Flaps ainda sem animação no modelo.
(() => {
  HUKI_PILOTO.registrar({
    id: 'legacy650', nome: 'Embraer Legacy 650', fabricante: 'Embraer', glb: 'legacy650.glb',
    asa: 51.2, massa: 20000, empuxo: 80000, flaps: ['UP', '9', '22', '45'], partida: true,
    altura: 3.3, cameras: [[44, 0, -10], [46, 90, -5], [105, 0, -35]], livre: 30,
    caixas: [[-13, 13, 1.7, -1.8, 1.8], [-4, 4, 11.5, -2.6, 0.5], [7, 13, 5, -0.5, 4.3]],
    loops: ['engine-in', 'whine'], efeitos: ['flaps', 'landing-gear', 'apu_start', 'apu_shutdown'],
    arquivo: n => n === 'flaps' ? 'e170-flaps.wav' : 'legacy650-' + ({ 'landing-gear': 'gear', apu_start: 'start-in', apu_shutdown: 'shutdown-in' }[n] || n) + '.wav',
    som(set, s, ctl) {
      const mudo = !ctl.motor && s.n < .01;
      set('engine-in', mudo ? 0 : .2 + s.n * .7, .7 + s.n * .7);
      set('whine', mudo ? 0 : .08 + s.n * .3, .6 + s.n * .9);
    },
    animar(modelo, an, ctl, girar) {
      const rec = 1 - an.gear, vis = an.gear > .02;
      girar(modelo, 'trem_esq', Cesium.Cartesian3.UNIT_X, 1.54 * rec, vis);
      girar(modelo, 'trem_dir', Cesium.Cartesian3.UNIT_X, -1.54 * rec, vis);
      girar(modelo, 'trem_nariz', Cesium.Cartesian3.UNIT_Z, -1.66 * rec, vis);
    }
  });
})();
