// Boeing 737 MAX 10 para o HUKI: só os dados da aeronave. A pilotagem fica no pilot.js.
// Modelo: REXO-77/737-MAX (https://github.com/REXO-77/737-MAX), GPL-2.0. Convertido para GLB.
// Sons: do mesmo repositório (externos de motor, vento, flaps e trem).
(() => {
  // [nó do GLB, eixo, tipo, ângulo máximo (rad)]
  const PECAS = [["aileron_esq",[-0.3134,-0.0925,-0.9451],"aileron_esq",0.35],["profundor_esq",[0.3568,0.1143,0.9272],"profundor",0.3],["flap_esq_1",[0.0208,-0.1782,-0.9838],"flap",0.52],["flap_esq_3",[-0.3217,-0.1006,-0.9415],"flap",0.52],["spoiler_esq_1",[0.0,0.1794,0.9838],"spoiler",0.66],["spoiler_esq_2",[0.3275,0.0877,0.9408],"spoiler",0.66],["spoiler_esq_3",[0.3275,0.0877,0.9408],"spoiler",0.66],["spoiler_esq_4",[0.3275,0.0877,0.9408],"spoiler",0.66],["spoiler_esq_5",[0.3275,0.0877,0.9408],"spoiler",0.66],["spoiler_esq_6",[0.3276,0.0877,0.9407],"spoiler",0.66],["aileron_dir",[0.3134,0.0925,-0.9451],"aileron_dir",0.35],["profundor_dir",[-0.3568,-0.1143,0.9272],"profundor",0.3],["flap_dir_1",[-0.0208,0.1782,-0.9838],"flap",0.52],["flap_dir_3",[0.322,0.1006,-0.9414],"flap",0.52],["spoiler_dir_1",[-0.0,-0.1794,0.9838],"spoiler",0.66],["spoiler_dir_3",[-0.3275,-0.0877,0.9408],"spoiler",0.66],["spoiler_dir_4",[-0.3275,-0.0877,0.9408],"spoiler",0.66],["spoiler_dir_5",[-0.3275,-0.0877,0.9408],"spoiler",0.66],["spoiler_dir_6",[-0.3276,-0.0877,0.9407],"spoiler",0.66],["leme",[0.3809,0.9246,-0.0005],"leme",0.45],["trem_nariz",[-0.0,-0.0,-1.0],"trem",2.09],["trem_esq",[1.0,0.0,0.0],"trem",1.4],["trem_dir",[-1.0,-0.0,-0.0],"trem",1.4],["fan_1",[1.0,0.0,0.0],"fan",1],["fan_2",[1.0,0.0,0.0],"fan",1]];
  HUKI_PILOTO.registrar({
    ...HUKI_PILOTO.frota[0], // herda só as posições de flap do MAX 7
    id: 'max10', nome: '737 MAX 10', glb: '737-MAX-10.glb',
    // Massa e empuxo são estimativas, não dados certificados
    asa: 127, massa: 72000, empuxo: 260000,
    altura: 3.29, cameras: [[90, 0, -10], [105, 90, -5], [220, 0, -35]], livre: 55,
    caixas: [[-24, 21.5, 3.5, -4, 4], [-10, 8, 20, -4.5, 4], [-24, -14, 9, 0, 10.5]],
    loops: ['motor1', 'motor2', 'motor3', 'vento'], efeitos: ['flaps', 'landing-gear'], arquivo: n => 'max10-' + n + '.wav',
    som(set, s) { // cruza marcha lenta, média e alta
      const n = s.n, f = x => Math.max(0, Math.min(1, x)), tom = .9 + n * .25;
      set('motor1', .5 * f(1 - n * 2) + .1, tom); set('motor2', .7 * f(1 - Math.abs(n - .5) * 2), tom); set('motor3', .9 * f(n * 2 - 1), tom);
      set('vento', Math.min(.5, s.v / 260));
    },
    animar(modelo, an, ctl, girar) {
      for (const [nome, eixo, tipo, max] of PECAS) {
        const quanto = tipo === 'trem' ? 1 - an.gear : tipo === 'fan' ? an.fan : tipo === 'flap' ? an.flap : tipo === 'spoiler' ? an.spo
          : tipo === 'profundor' ? ctl.y : tipo === 'leme' ? ctl.leme : tipo === 'aileron_esq' ? ctl.x : -ctl.x;
        girar(modelo, nome, new Cesium.Cartesian3(...eixo), quanto * max, tipo !== 'trem' || an.gear > .02);
        const no = tipo === 'flap' && modelo.getNode(nome);
        if (no) { // o flap também recua 30 cm
          const p = Cesium.Matrix4.getTranslation(no.matrix, new Cesium.Cartesian3()); p.x += .3 * Math.min(1, an.flap * 4);
          no.matrix = Cesium.Matrix4.setTranslation(no.matrix, p, new Cesium.Matrix4());
        }
      }
    }
  });
})();
