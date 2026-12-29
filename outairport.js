// OutAirport: busca mundial (OurAirports, domínio público) e voo de câmera até o aeroporto
(() => {
  const base = 'https://davidmegginson.github.io/ourairports-data/';
  let dados = null, pistas = null;
  async function csv(nome) {
    let r, c;
    try { c = await caches.open('huki-ourairports'); r = await c.match(base + nome); } catch {}
    if (!r || Date.now() - new Date(r.headers.get('date')) > 6048e5) { // renova após 7 dias
      try {
        const novo = await fetch(base + nome); if (!novo.ok) throw new Error(novo.status);
        try { await c.put(base + nome, novo.clone()); } catch {}
        r = novo;
      } catch (e) { if (!r) throw e; }
    }
    return Papa.parse(await r.text(), { header: true, skipEmptyLines: true }).data;
  }
  function buscar(lista, q) {
    q = q.trim().toUpperCase();
    if (q.length < 3) return [];
    const exatos = lista.filter(a => [a.icao_code, a.iata_code, a.ident, a.gps_code].includes(q));
    if (exatos.length) return exatos;
    return lista.filter(a => (a.name + ' ' + a.municipality).toUpperCase().includes(q)).slice(0, 15);
  }
  const criar = (tag, texto, pai) => { const e = document.createElement(tag); e.textContent = texto; pai?.append(e); return e; };
  const janela = criar('dialog', '', document.body);
  criar('h2', 'OutAirport', janela);
  const campo = criar('input', '', janela);
  campo.placeholder = 'ICAO, IATA ou nome'; campo.style.cssText = 'width:100%;margin:10px 0;padding:10px;font-size:16px;color:#000';
  const lista = criar('div', '', janela); lista.style.cssText = 'display:grid;gap:6px;max-height:45vh;overflow:auto';
  const fechar = criar('button', 'Fechar', janela); fechar.onclick = () => janela.close();

  async function ir(a) {
    janela.close();
    if (document.querySelector('#voo').hidden) await document.querySelector('#voar').onclick();
    if (!Globo.viewer) return;
    const vel = document.querySelector('#vel input'); vel.value = 0; document.querySelector('#vel b').textContent = 0;
    const alt = (parseFloat(a.elevation_ft) || 0) * .3048;
    const alvo = Cesium.Cartesian3.fromDegrees(+a.longitude_deg, +a.latitude_deg, alt);
    Globo.viewer.camera.flyToBoundingSphere(new Cesium.BoundingSphere(alvo, 800), { duration: 6,
      offset: new Cesium.HeadingPitchRange(0, Cesium.Math.toRadians(-35), 4000) });
  }
  async function pesquisar() {
    const q = campo.value; if (q.trim().length < 3) { lista.textContent = 'Digite ao menos 3 letras.'; return; }
    try {
      if (!dados) { lista.textContent = 'Baixando a base (só na primeira vez)…';
        dados = (await csv('airports.csv')).filter(a => a.type !== 'closed');
        pistas = await csv('runways.csv'); }
    } catch { lista.textContent = 'Não consegui baixar o OurAirports. Confira a internet.'; return; }
    if (q !== campo.value) return;
    const achados = buscar(dados, q);
    lista.textContent = achados.length ? '' : 'Aeroporto não encontrado.';
    for (const a of achados) {
      const rw = pistas.filter(p => p.airport_ident === a.ident && p.closed !== '1')
        .map(p => `${p.le_ident}/${p.he_ident}` + (p.length_ft ? ` ${Math.round(p.length_ft * .3048)} m` : ''));
      const b = criar('button', [`${a.ident} ${a.iata_code} · ${a.name}`, `${a.municipality}, ${a.iso_country}`,
        a.elevation_ft ? `Elevação ${a.elevation_ft} ft` : 'Elevação sem dado',
        rw.join(' · ') || 'Pistas sem dado'].join('\n'), lista);
      b.style.cssText = 'white-space:pre-line;text-align:left;font-size:13px'; b.onclick = () => ir(a);
    }
  }
  let espera; campo.oninput = () => { clearTimeout(espera); espera = setTimeout(pesquisar, 350); };
  for (const [pai, antes] of [['#inicio nav', null], ['#itens', '#sair']]) {
    const b = criar('button', 'OutAirport');
    document.querySelector(pai).insertBefore(b, antes && document.querySelector(antes));
    b.onclick = () => janela.showModal();
  }
  window.OutAirport = { buscar };
})();
