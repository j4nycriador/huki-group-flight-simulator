// Camada de interface do HUKI: menu, fluxo de voo e mapa. Não edita os módulos existentes.
(() => {
  const $ = s => document.querySelector(s);
  const el = (tag, classe, texto, pai) => { const e = document.createElement(tag); if (classe) e.className = classe; if (texto) e.textContent = texto; pai?.append(e); return e; };
  const botao = (icone, texto, pai, acao, classe) => { const b = el('button', classe, '', pai); if (icone) el('i', '', '', b).dataset.lucide = icone; el('span', '', texto, b); b.onclick = acao; return b; };
  const icones = () => lucide.createIcons();
  // Frota: acrescente {nome, fabricante, empresa, modelo:'x.glb', liveries:[]} quando houver modelos licenciados
  // Frota de cada companhia: id = aeronave registrada; pintura = imagem na raiz do repositório.
  // Para adicionar, coloque outra linha, por exemplo { id: 'b767', pintura: 'netjet-767.jpg' }
  const EMPRESAS = {
    'Bunnie Airlines': [{ id: 'b767', pintura: 'bunnie-767.jpg' }],
    'NETJET': [],
    'HOKIair': [],
    'SPA': [],
    'DAS': []
  };
  const inicio = $('#inicio'); inicio.classList.add('hk');
  [...inicio.children].forEach(c => c.hidden = true);
  const topo = el('header', '', '', inicio), marca = el('h1', '', 'HUKI GROUP', topo); el('span', '', 'FLIGHT SIMULATOR', marca);
  const cartoes = el('div', 'hk-cartoes', '', inicio);
  botao('plane-takeoff', 'INICIAR VOO', cartoes, () => passoFrota(), 'hk-voo');
  botao('map', 'Mapa de aeroportos', cartoes, () => mapa());
  botao('search', 'OutAirport', cartoes, () => [...document.querySelectorAll('#inicio nav button')].find(b => b.textContent === 'OutAirport')?.click());
  const abas = el('div', 'hk-abas', '', inicio);
  botao('user', 'Perfil', abas, () => perfil());
  botao('settings', 'Configurações', abas, () => $('#config').showModal());
  el('small', '', 'v0.5 alfa', abas);
  const tela = el('dialog', 'hk-tela', '', document.body);
  function abrir(titulo) {
    tela.textContent = ''; const h = el('header', '', '', tela);
    botao('x', 'Fechar', h, () => tela.close()); el('h2', '', titulo, h);
    if (!tela.open) tela.showModal(); const c = el('div', 'hk-corpo', '', tela); setTimeout(icones); return c;
  }
  function perfil() {
    const c = abrir('Perfil'), i = el('input', '', '', c); i.placeholder = 'Nome do piloto';
    try { i.value = localStorage.getItem('huki.piloto') || ''; i.oninput = () => localStorage.setItem('huki.piloto', i.value); } catch {}
  }
  function passoFrota() {
    const c = abrir('1 · Aeronave');
    const l = el('div', 'hk-lista', '', c);
    const voar = async (a, pintura) => {
      try { if (a.pintar) await a.pintar(pintura); }
      catch { return alert(`Não carreguei a pintura ${pintura}. Ela está no repositório?`); }
      tela.close(); HUKI_PILOTO.escolher(a);
    };
    for (const [empresa, avioes] of Object.entries(EMPRESAS)) {
      el('h3', '', empresa, l);
      if (!avioes.length) el('p', '', 'Sem aeronaves por enquanto.', l);
      for (const { id, pintura } of avioes) {
        const a = HUKI_PILOTO.frota.find(x => x.id === id);
        if (a) botao('plane', `${a.fabricante} · ${a.nome}`, l, () => voar(a, pintura), 'hk-item');
      }
    }
    el('h3', '', 'Todas as aeronaves', l);
    HUKI_PILOTO.frota.forEach(a => botao('plane', `${a.fabricante} · ${a.nome}`, l, () => voar(a), 'hk-item'));
    botao('map', 'Câmera livre: escolher aeroporto', c, () => mapa(), 'hk-voo');
  }
  const base = 'https://davidmegginson.github.io/ourairports-data/';
  async function csv(nome) {
    let c, r; try { c = await caches.open('huki-ourairports'); r = await c.match(base + nome); } catch {}
    if (!r) { r = await fetch(base + nome); if (!r.ok) throw 0; try { await c.put(base + nome, r.clone()); } catch {} }
    return Papa.parse(await r.text(), { header: true, skipEmptyLines: true }).data;
  }
  let aeros, pistas, mapaGL;
  tela.onclose = () => { mapaGL?.remove(); mapaGL = null; if (window.Globo?.viewer || (typeof Globo !== 'undefined' && Globo.viewer)) Globo.viewer.useDefaultRenderLoop = true; };
  async function mapa() {
    mapaGL?.remove(); mapaGL = null;
    const c = abrir('Escolha o aeroporto');
    const barra = el('div', 'hk-barra', '', c), busca = el('input', '', '', barra), filtro = el('select', '', '', barra);
    busca.placeholder = 'ICAO, IATA ou nome';
    [['large', 'Grandes'], ['large|medium', 'Grandes e médios'], ['airport', 'Todos']].forEach(([v, t]) => el('option', '', t, filtro).value = v);
    filtro.value = 'large|medium';
    const quadro = el('div', 'hk-mapa', '', c), painel = el('div', 'hk-painel', 'Carregando aeroportos…', c);
    if (typeof Globo !== 'undefined' && Globo.viewer) Globo.viewer.useDefaultRenderLoop = false; // um renderizador por vez
    try { aeros ||= (await csv('airports.csv')).filter(a => a.type !== 'closed'); pistas ||= await csv('runways.csv'); }
    catch { painel.textContent = 'Não consegui baixar o OurAirports.'; return; }
    if (!quadro.isConnected || !tela.open) return;
    const geo = () => ({ type: 'FeatureCollection', features: aeros.filter(a => new RegExp(filtro.value).test(a.type)).map(a => ({ type: 'Feature',
      geometry: { type: 'Point', coordinates: [+a.longitude_deg, +a.latitude_deg] }, properties: { id: a.ident, cod: a.iata_code || a.ident } })) });
    const circ = (id, filter, cor, r) => ({ id, type: 'circle', source: 'a', filter, paint: { 'circle-color': cor, 'circle-radius': r } });
    const rotulo = (id, filter, campo, desl) => ({ id, type: 'symbol', source: 'a', filter, layout: { 'text-field': ['get', campo], 'text-font': ['Open Sans Semibold'], 'text-size': 11, 'text-offset': [0, desl] }, paint: { 'text-color': '#eef4fa' } });
    mapaGL = new maplibregl.Map({ container: quadro, center: [-47, -20], zoom: 3, style: { version: 8,
      glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
      sources: { m: { type: 'geojson', data: 'https://cdn.jsdelivr.net/gh/nvkelso/natural-earth-vector@v5.1.2/geojson/ne_50m_admin_0_countries.geojson', attribution: 'Natural Earth' },
        a: { type: 'geojson', data: geo(), cluster: true, clusterMaxZoom: 6, clusterRadius: 40 } },
      layers: [{ id: 'mar', type: 'background', paint: { 'background-color': '#08131f' } },
        { id: 'terra', type: 'fill', source: 'm', paint: { 'fill-color': '#1a2c3f', 'fill-outline-color': '#3d5a75' } },
        circ('grupos', ['has', 'point_count'], '#2c6e9c', 14), rotulo('n', ['has', 'point_count'], 'point_count_abbreviated', 0),
        circ('pontos', ['!', ['has', 'point_count']], '#ffc928', 7), rotulo('cod', ['!', ['has', 'point_count']], 'cod', 1.4)] } });
    function escolher(a) {
      mapaGL.flyTo({ center: [+a.longitude_deg, +a.latitude_deg], zoom: 11 });
      painel.textContent = '';
      const rw = pistas.filter(p => p.airport_ident === a.ident && p.closed !== '1').map(p => `${p.le_ident}/${p.he_ident} ${p.length_ft ? Math.round(p.length_ft * .3048) + ' m' : ''}`);
      el('p', '', `${a.name}\n${a.ident} ${a.iata_code} · ${a.municipality}, ${a.iso_country}\nElevação: ${a.elevation_ft || 'sem dado'} ft\nPistas: ${rw.join(' · ') || 'sem dado'}`, painel);
      botao('', 'Ver posições', painel, () => posicoes(a), 'hk-voo');
    }
    mapaGL.on('click', 'pontos', e => escolher(aeros.find(a => a.ident === e.features[0].properties.id)));
    mapaGL.on('click', 'grupos', e => mapaGL.easeTo({ center: e.features[0].geometry.coordinates, zoom: mapaGL.getZoom() + 2 }));
    filtro.onchange = () => mapaGL.getSource('a')?.setData(geo());
    busca.onchange = () => { const r = OutAirport.buscar(aeros, busca.value); painel.textContent = r.length ? '' : 'Não encontrado.';
      if (r.length === 1) escolher(r[0]); else r.forEach(a => botao('', `${a.ident} · ${a.name}`, painel, () => escolher(a))); };
    painel.textContent = 'Toque em um aeroporto ou pesquise.';
  }
  async function posicoes(a) {
    mapaGL?.remove(); mapaGL = null;
    const c = abrir('Posição inicial · ' + a.ident), st = el('p', '', 'Consultando o OpenStreetMap…', c), l = el('div', 'hk-lista', '', c);
    botao('', 'Visão aérea do aeroporto', c, () => resumo(a), 'hk-voo');
    try {
      const q = `[out:json][timeout:25];nwr[aeroway~"^(gate|parking_position)$"](around:4000,${+a.latitude_deg},${+a.longitude_deg});out center tags;`;
      const r = await fetch('https://overpass-api.de/api/interpreter?data=' + encodeURIComponent(q)); if (!r.ok) throw 0;
      const itens = (await r.json()).elements.filter(e => e.tags.ref);
      st.textContent = itens.length ? 'Posições mapeadas:' : 'Nenhuma posição identificada nos dados.';
      itens.sort((x, y) => x.tags.ref.localeCompare(y.tags.ref, 'pt', { numeric: true })).forEach(e => {
        const nome = (e.tags.aeroway === 'gate' ? 'Gate ' : 'Estacionamento ') + e.tags.ref;
        botao('', nome, l, () => resumo(a, { nome, lat: e.lat ?? e.center.lat, lon: e.lon ?? e.center.lon }), 'hk-item'); });
    } catch { st.textContent = 'O OpenStreetMap não respondeu.'; }
  }
  function resumo(a, pos) {
    const c = abrir('Confirmação');
    el('p', '', `Aeronave: câmera livre (frota pendente)\nAeroporto: ${a.ident} · ${a.name}\nPosição: ${pos?.nome || 'visão aérea'}`, c);
    botao('', 'INICIAR VOO', c, async () => {
      tela.close(); await $('#voar').onclick(); if (typeof Globo === 'undefined' || !Globo.viewer || $('#voo').hidden) return;
      $('#vel input').value = 0; $('#vel b').textContent = 0;
      const alvo = Cesium.Cartesian3.fromDegrees(pos?.lon ?? +a.longitude_deg, pos?.lat ?? +a.latitude_deg, (+a.elevation_ft || 0) * .3048);
      Globo.viewer.camera.flyToBoundingSphere(new Cesium.BoundingSphere(alvo, 30), { duration: 5,
        offset: new Cesium.HeadingPitchRange(0, Cesium.Math.toRadians(-30), pos ? 250 : 3500) });
    }, 'hk-voo');
  }
  icones();
})();
