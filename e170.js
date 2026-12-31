// Embraer E170 para o HUKI: só os dados da aeronave. A pilotagem fica no pilot.js.
// Modelo e sons: FlightGear E-jet family, Tobias Dammers e colaboradores; sons de HanselVB. GPL-2.0.
(() => {
  // [nó do GLB, eixo original do FlightGear, tipo]
  const PECAS = [["rudder",[0.4206,0.9072,0.0],"rudder_dir"],["elevator_l",[0.3306,0.1249,0.9355],"elevator_esq"],["elevator_r",[-0.3306,-0.1249,0.9355],"elevator_dir"],["aileron_l",[-0.2915,-0.0822,-0.953],"aileron_esq"],["aileron_r",[0.2915,0.0822,-0.953],"aileron_dir"],["flap_l_1",[-0.0,-0.122,-0.9925],"flap_esq"],["flap_l_003",[-0.2749,-0.0903,-0.9572],"flap_esq"],["flap_l_005",[-0.2749,-0.0903,-0.9572],"flap_esq"],["flap_l_001",[-0.2749,-0.0903,-0.9572],"flap_esq"],["flap_r_1",[0.0,0.122,-0.9925],"flap_dir"],["flap_r_001",[0.2749,0.0903,-0.9572],"flap_dir"],["flap_r_004",[0.2749,0.0903,-0.9572],"flap_dir"],["flap_r_000",[0.2749,0.0903,-0.9572],"flap_dir"],["spoiler_l_1",[0.0,0.1282,0.9917],"spoiler_esq"],["spoiler_r_1",[-0.0,-0.1282,0.9917],"spoiler_dir"],["spoiler_l_2",[0.2767,0.086,0.9571],"spoiler_esq"],["spoiler_r_2",[-0.2767,-0.086,0.9571],"spoiler_dir"],["trem_nariz",[0.0,0.0,-1.0],"nariz"],["trem_esq",[1.0,0.0,0.0],"trem_esq"],["trem_dir",[-1.0,0.0,0.0],"trem_dir"],["fan_esq",[1.0,0.0,0.0],"fan"],["fan_dir",[1.0,0.0,0.0],"fan"]];
  HUKI_PILOTO.registrar({
    id: 'e170', nome: 'Embraer E170', fabricante: 'Embraer', glb: 'e170.glb',
    // Asa do FDM original; massa e empuxo são estimativas
    asa: 72.72, massa: 32000, empuxo: 126000, flaps: ['UP', '1', '2', '3', '4', '5', 'FULL'], partida: true,
    altura: 2.36, cameras: [[62, 0, -10], [70, 90, -5], [160, 0, -35]], livre: 40,
    caixas: [[-17, 17, 3, -3, 3.5], [-7, 6, 14, -3, 3], [-17, -9, 6, 0, 9]],
    loops: ['jet'], efeitos: ['flaps', 'landing-gear', 'apu_start', 'apu_shutdown'], arquivo: n => 'e170-' + n + '.wav',
    som(set, s, ctl) { set('jet', !ctl.motor && s.n < .01 ? 0 : .15 + s.n * .8, .7 + s.n * .6); },
    animar(modelo, an, ctl, girar) {
      for (const [nome, eixo, tipo] of PECAS) {
        const lado = tipo.endsWith('_esq') ? 1 : -1, trem = tipo === 'nariz' || tipo.startsWith('trem');
        let a = 0;
        if (tipo === 'fan') a = an.fan;
        else if (tipo === 'nariz') a = (1 - an.gear) * 2;
        else if (trem) a = (1 - an.gear) * 1.31;
        else if (tipo.startsWith('flap')) a = an.flap * .646;
        else if (tipo.startsWith('aileron')) a = ctl.x * lado * .45;
        else if (tipo.startsWith('elevator')) a = ctl.y * .26;
        else if (tipo.startsWith('rudder')) a = ctl.leme * .45;
        else if (tipo.startsWith('spoiler')) a = an.spo * .9;
        girar(modelo, nome, new Cesium.Cartesian3(...eixo), a, !trem || an.gear > .02);
      }
    }
  });
})();
