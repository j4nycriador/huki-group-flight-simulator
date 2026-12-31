// Boeing 767-200 para o HUKI, com upload de livery. A pilotagem fica no pilot.js.
// Modelo: Erez Werber / FSX AI Bureau (FAIB), CC BY-NC-SA (sem uso comercial). Ver B767-LEIA-ME.txt.
(() => {
  // Quadros [tx,ty,tz, qx,qy,qz,qw, sx,sy,sz] de cada nó: trem 0 = baixado, flap 0 = recolhido
  const ANIM = {"trem":{"trem_nariz":[[0.0,-0.85,13.4,-0.0,0.0,0.0,1.0,1.0,1.0,1.0],[0.0,-0.85,13.4,-0.04906,0.0,0.0,0.99866,1.0,1.0,1.0],[0.0,-0.85,13.4,-0.09802,0.0,0.0,0.99518,1.0,1.0,1.0],[0.0,-0.85,13.4,-0.14671,0.0,0.0,0.98904,1.0,1.0,1.0],[0.0,-0.85,13.4,-0.19509,0.0,0.0,0.98079,1.0,1.0,1.0],[0.0,-0.85,13.4,-0.24295,0.0,0.0,0.9699,1.0,1.0,1.0],[0.0,-0.85,13.4,-0.29028,0.0,0.0,0.95694,1.0,1.0,1.0],[0.0,-0.85,13.4,-0.33684,0.0,0.0,0.94142,1.0,1.0,1.0],[0.0,-0.85,13.4,-0.38268,0.0,0.0,0.92388,1.0,1.0,1.0],[0.0,-0.85,13.4,-0.4275,0.0,0.0,0.90387,1.0,1.0,1.0],[0.0,-0.85,13.4,-0.4714,0.0,0.0,0.88192,1.0,1.0,1.0],[0.0,-0.85,13.4,-0.51403,0.0,0.0,0.85761,1.0,1.0,1.0],[0.0,-0.85,13.4,-0.55557,0.0,0.0,0.83147,1.0,1.0,1.0],[0.0,-0.85,13.4,-0.59562,0.0,0.0,0.8031,1.0,1.0,1.0],[0.0,-0.85,13.4,-0.63439,0.0,0.0,0.77301,1.0,1.0,1.0],[0.0,-0.85,13.4,-0.67147,0.0,0.0,0.74085,1.0,1.0,1.0],[0.0,-0.85,13.4,-0.70711,0.0,0.0,0.70711,0.0,0.0,0.0]],"trem_esq":[[4.65,-1.4,-3.9,0.0,0.0,-0.0,1.0,1.0,1.0,1.0],[4.6,-1.4,-3.9,0.0,0.0,-0.04906,0.99866,1.0,1.0,1.0],[4.55,-1.4,-3.9,0.0,0.0,-0.09802,0.99518,1.0,1.0,1.0],[4.5,-1.4,-3.9,0.0,0.0,-0.14671,0.98904,1.0,1.0,1.0],[4.45,-1.4,-3.9,0.0,0.0,-0.19509,0.98079,1.0,1.0,1.0],[4.4,-1.4,-3.9,0.0,0.0,-0.24295,0.9699,1.0,1.0,1.0],[4.35,-1.4,-3.9,0.0,0.0,-0.29028,0.95694,1.0,1.0,1.0],[4.3,-1.4,-3.9,0.0,0.0,-0.33684,0.94142,1.0,1.0,1.0],[4.25,-1.4,-3.9,0.0,0.0,-0.38268,0.92388,1.0,1.0,1.0],[4.2,-1.4,-3.9,0.0,0.0,-0.4275,0.90387,1.0,1.0,1.0],[4.15,-1.4,-3.9,0.0,0.0,-0.4714,0.88192,1.0,1.0,1.0],[4.1,-1.4,-3.9,0.0,0.0,-0.51403,0.85761,1.0,1.0,1.0],[4.05,-1.4,-3.9,0.0,0.0,-0.55557,0.83147,1.0,1.0,1.0],[4.0,-1.4,-3.9,0.0,0.0,-0.59562,0.8031,1.0,1.0,1.0],[3.95,-1.4,-3.9,0.0,0.0,-0.63439,0.77301,1.0,1.0,1.0],[3.9,-1.4,-3.9,0.0,0.0,-0.67147,0.74085,1.0,1.0,1.0],[3.85,-1.4,-3.9,0.0,0.0,-0.70711,0.70711,0.0,0.0,0.0]],"trem_dir":[[-4.65,-1.4,-3.9,0.0,0.0,0.0,1.0,1.0,1.0,1.0],[-4.6,-1.4,-3.9,0.0,0.0,0.04906,0.99866,1.0,1.0,1.0],[-4.55,-1.4,-3.9,0.0,0.0,0.09802,0.99518,1.0,1.0,1.0],[-4.5,-1.4,-3.9,0.0,0.0,0.14671,0.98904,1.0,1.0,1.0],[-4.45,-1.4,-3.9,0.0,0.0,0.19509,0.98079,1.0,1.0,1.0],[-4.4,-1.4,-3.9,0.0,0.0,0.24295,0.9699,1.0,1.0,1.0],[-4.35,-1.4,-3.9,0.0,0.0,0.29028,0.95694,1.0,1.0,1.0],[-4.3,-1.4,-3.9,0.0,0.0,0.33684,0.94142,1.0,1.0,1.0],[-4.25,-1.4,-3.9,0.0,0.0,0.38268,0.92388,1.0,1.0,1.0],[-4.2,-1.4,-3.9,0.0,0.0,0.4275,0.90387,1.0,1.0,1.0],[-4.15,-1.4,-3.9,0.0,0.0,0.4714,0.88192,1.0,1.0,1.0],[-4.1,-1.4,-3.9,0.0,0.0,0.51403,0.85761,1.0,1.0,1.0],[-4.05,-1.4,-3.9,0.0,0.0,0.55557,0.83147,1.0,1.0,1.0],[-4.0,-1.4,-3.9,0.0,0.0,0.59562,0.8031,1.0,1.0,1.0],[-3.95,-1.4,-3.9,0.0,0.0,0.63439,0.77301,1.0,1.0,1.0],[-3.9,-1.4,-3.9,0.0,0.0,0.67147,0.74085,1.0,1.0,1.0],[-3.85,-1.4,-3.9,0.0,0.0,0.70711,0.70711,0.0,0.0,0.0]]},"flap":{"flape_esq_1":[[3.0,-1.472,-6.47,-0.0,-0.0,0.0,1.0,1,1,1],[3.0,-1.472,-6.52625,-0.01853,-0.00233,0.00167,0.9998,1,1,1],[3.0,-1.472,-6.5825,-0.03705,-0.00467,0.00333,0.9993,1,1,1],[3.0,-1.472,-6.63875,-0.05556,-0.007,0.005,0.9984,1,1,1],[3.0,-1.472,-6.695,-0.07405,-0.00933,0.00666,0.99719,1,1,1],[3.0,-1.472,-6.75125,-0.09251,-0.01166,0.00833,0.99559,1,1,1],[3.0,-1.472,-6.8075,-0.11094,-0.01398,0.00998,0.99368,1,1,1],[3.0,-1.472,-6.86375,-0.12933,-0.0163,0.01164,0.99138,1,1,1],[3.0,-1.472,-6.92,-0.14768,-0.01861,0.01329,0.98877,1,1,1],[3.0,-1.472,-6.97625,-0.16597,-0.02091,0.01494,0.98578,1,1,1],[3.0,-1.472,-7.0325,-0.18421,-0.02321,0.01658,0.98247,1,1,1],[3.0,-1.472,-7.08875,-0.20238,-0.0255,0.01821,0.97879,1,1,1],[3.0,-1.472,-7.145,-0.22048,-0.02778,0.01984,0.97479,1,1,1],[3.0,-1.472,-7.20125,-0.2385,-0.03005,0.02146,0.97042,1,1,1],[3.0,-1.472,-7.2575,-0.25644,-0.03231,0.02308,0.96574,1,1,1],[3.0,-1.472,-7.31375,-0.27428,-0.03456,0.02469,0.96069,1,1,1],[3.0,-1.472,-7.37,-0.29204,-0.0368,0.02628,0.95534,1,1,1]],"flape_esq_2":[[9.5,-0.603,-7.38,-0.0,-0.0,0.0,1.0,1,1,1],[9.5,-0.603,-7.43625,-0.01752,-0.00221,0.00631,0.9998,1,1,1],[9.5,-0.603,-7.4925,-0.03503,-0.00441,0.01261,0.9993,1,1,1],[9.5,-0.603,-7.54875,-0.05253,-0.00662,0.01891,0.9984,1,1,1],[9.5,-0.603,-7.605,-0.07001,-0.00882,0.0252,0.99719,1,1,1],[9.5,-0.603,-7.66125,-0.08746,-0.01102,0.03149,0.99559,1,1,1],[9.5,-0.603,-7.7175,-0.10489,-0.01322,0.03776,0.99368,1,1,1],[9.5,-0.603,-7.77375,-0.12228,-0.01541,0.04402,0.99138,1,1,1],[9.5,-0.603,-7.83,-0.13963,-0.01759,0.05027,0.98877,1,1,1],[9.5,-0.603,-7.88625,-0.15692,-0.01977,0.05649,0.98578,1,1,1],[9.5,-0.603,-7.9425,-0.17416,-0.02194,0.0627,0.98247,1,1,1],[9.5,-0.603,-7.99875,-0.19134,-0.02411,0.06888,0.97879,1,1,1],[9.5,-0.603,-8.055,-0.20846,-0.02627,0.07504,0.97479,1,1,1],[9.5,-0.603,-8.11125,-0.22549,-0.02841,0.08118,0.97042,1,1,1],[9.5,-0.603,-8.1675,-0.24246,-0.03055,0.08729,0.96574,1,1,1],[9.5,-0.603,-8.22375,-0.25933,-0.03268,0.09336,0.96069,1,1,1],[9.5,-0.603,-8.28,-0.27612,-0.03479,0.0994,0.95534,1,1,1]],"flape_dir_1":[[-3.0,-1.472,-6.47,-0.0,0.0,-0.0,1.0,1,1,1],[-3.0,-1.472,-6.52625,-0.01853,0.00233,-0.00167,0.9998,1,1,1],[-3.0,-1.472,-6.5825,-0.03705,0.00467,-0.00333,0.9993,1,1,1],[-3.0,-1.472,-6.63875,-0.05556,0.007,-0.005,0.9984,1,1,1],[-3.0,-1.472,-6.695,-0.07405,0.00933,-0.00666,0.99719,1,1,1],[-3.0,-1.472,-6.75125,-0.09251,0.01166,-0.00833,0.99559,1,1,1],[-3.0,-1.472,-6.8075,-0.11094,0.01398,-0.00998,0.99368,1,1,1],[-3.0,-1.472,-6.86375,-0.12933,0.0163,-0.01164,0.99138,1,1,1],[-3.0,-1.472,-6.92,-0.14768,0.01861,-0.01329,0.98877,1,1,1],[-3.0,-1.472,-6.97625,-0.16597,0.02091,-0.01494,0.98578,1,1,1],[-3.0,-1.472,-7.0325,-0.18421,0.02321,-0.01658,0.98247,1,1,1],[-3.0,-1.472,-7.08875,-0.20238,0.0255,-0.01821,0.97879,1,1,1],[-3.0,-1.472,-7.145,-0.22048,0.02778,-0.01984,0.97479,1,1,1],[-3.0,-1.472,-7.20125,-0.2385,0.03005,-0.02146,0.97042,1,1,1],[-3.0,-1.472,-7.2575,-0.25644,0.03231,-0.02308,0.96574,1,1,1],[-3.0,-1.472,-7.31375,-0.27428,0.03456,-0.02469,0.96069,1,1,1],[-3.0,-1.472,-7.37,-0.29204,0.0368,-0.02628,0.95534,1,1,1]],"flape_dir_2":[[-9.5,-0.603,-7.38,-0.0,0.0,-0.0,1.0,1,1,1],[-9.5,-0.603,-7.43625,-0.01752,0.00221,-0.00631,0.9998,1,1,1],[-9.5,-0.603,-7.4925,-0.03503,0.00441,-0.01261,0.9993,1,1,1],[-9.5,-0.603,-7.54875,-0.05253,0.00662,-0.01891,0.9984,1,1,1],[-9.5,-0.603,-7.605,-0.07001,0.00882,-0.0252,0.99719,1,1,1],[-9.5,-0.603,-7.66125,-0.08746,0.01102,-0.03149,0.99559,1,1,1],[-9.5,-0.603,-7.7175,-0.10489,0.01322,-0.03776,0.99368,1,1,1],[-9.5,-0.603,-7.77375,-0.12228,0.01541,-0.04402,0.99138,1,1,1],[-9.5,-0.603,-7.83,-0.13963,0.01759,-0.05027,0.98877,1,1,1],[-9.5,-0.603,-7.88625,-0.15692,0.01977,-0.05649,0.98578,1,1,1],[-9.5,-0.603,-7.9425,-0.17416,0.02194,-0.0627,0.98247,1,1,1],[-9.5,-0.603,-7.99875,-0.19134,0.02411,-0.06888,0.97879,1,1,1],[-9.5,-0.603,-8.055,-0.20846,0.02627,-0.07504,0.97479,1,1,1],[-9.5,-0.603,-8.11125,-0.22549,0.02841,-0.08118,0.97042,1,1,1],[-9.5,-0.603,-8.1675,-0.24246,0.03055,-0.08729,0.96574,1,1,1],[-9.5,-0.603,-8.22375,-0.25933,0.03268,-0.09336,0.96069,1,1,1],[-9.5,-0.603,-8.28,-0.27612,0.03479,-0.0994,0.95534,1,1,1]]}};
  function posar(modelo, grupo, p) {
    for (const [nome, k] of Object.entries(ANIM[grupo])) {
      const no = modelo.getNode(nome); if (!no) continue;
      const x = Math.max(0, Math.min(1, p)) * (k.length - 1), i = Math.min(k.length - 2, Math.floor(x)), v = k[i].map((a, n) => a + (k[i + 1][n] - a) * (x - i));
      no.matrix = Cesium.Matrix4.fromTranslationQuaternionRotationScale(new Cesium.Cartesian3(v[0], v[1], v[2]),
        Cesium.Quaternion.normalize(new Cesium.Quaternion(v[3], v[4], v[5], v[6]), new Cesium.Quaternion()), new Cesium.Cartesian3(v[7], v[8], v[9]));
    }
  }
  const B767 = {
    id: 'b767', nome: '767-200', fabricante: 'Boeing', glb: 'b767.glb',
    // Massa e empuxo são estimativas, não dados certificados
    asa: 283, massa: 130000, empuxo: 440000, flaps: ['UP', '1', '5', '15', '20', '25', '30'], partida: false,
    altura: 4.62, cameras: [[100, 0, -10], [115, 90, -5], [240, 0, -35]], livre: 62,
    caixas: [[-30, 20, 4, -4.5, 4], [-14, 8, 25, -5, 3], [-30, -18, 10, 0, 12]],
    loops: ['motor'], efeitos: [], arquivo: n => 'b767-' + n + '.wav',
    som(set, s) { set('motor', .2 + s.n * .8, .65 + s.n * .6); },
    animar(modelo, an) { posar(modelo, 'trem', 1 - an.gear); posar(modelo, 'flap', an.flap); }
  };
  HUKI_PILOTO.registrar(B767);

  // ---------- Livery: troca a imagem de pintura dentro do GLB, só neste aparelho ----------
  const CHAVE = 'livery-b767.jpg';
  async function glbComPintura(imagem) {
    const r = await fetch('b767.glb'); if (!r.ok) throw new Error('b767.glb não encontrado');
    const d = await r.arrayBuffer(), h = new DataView(d), n = h.getUint32(12, true);
    const j = JSON.parse(new TextDecoder().decode(new Uint8Array(d, 20, n))), bin = new Uint8Array(d, 28 + n);
    const img = new Uint8Array(await imagem.arrayBuffer()), inicio = Math.ceil(bin.length / 4) * 4, total = inicio + Math.ceil(img.length / 4) * 4;
    const novo = new Uint8Array(total); novo.set(bin); novo.set(img, inicio);
    j.bufferViews.push({ buffer: 0, byteOffset: inicio, byteLength: img.length });
    j.images[0] = { bufferView: j.bufferViews.length - 1, mimeType: 'image/jpeg' };
    j.buffers[0].byteLength = total;
    let t = new TextEncoder().encode(JSON.stringify(j));
    const json = new Uint8Array(Math.ceil(t.length / 4) * 4).fill(32); json.set(t);
    const cab = (...v) => new Uint8Array(new Uint32Array(v).buffer);
    return new Blob([cab(0x46546C67, 2, 28 + json.length + total), cab(json.length, 0x4E4F534A), json, cab(total, 0x004E4942), novo], { type: 'model/gltf-binary' });
  }
  let minha = null, daEmpresa = null; // livery enviada pela pessoa e pintura da companhia escolhida
  const modeloCom = async imagem => imagem ? URL.createObjectURL(await glbComPintura(imagem)) : null;
  async function aplicar(imagem) {
    const url = await modeloCom(imagem);
    if (minha) URL.revokeObjectURL(minha);
    minha = B767.blob = url;
  }
  // Usada pela tela de companhias: com um arquivo, voa com a pintura dele; sem nada, volta para a sua
  B767.pintar = async arquivo => {
    let url = null;
    if (arquivo) { const r = await fetch(arquivo); if (!r.ok) throw new Error(arquivo); url = await modeloCom(await r.blob()); }
    if (daEmpresa) URL.revokeObjectURL(daEmpresa);
    daEmpresa = url; B767.blob = daEmpresa || minha;
  };
  // Ajusta a foto para 2048x2048 JPEG, o tamanho do gabarito
  function preparar(arquivo) {
    return new Promise((ok, erro) => {
      const i = new Image(), u = URL.createObjectURL(arquivo);
      i.onload = () => { URL.revokeObjectURL(u);
        if (Math.abs(i.width - i.height) > 2) return erro(new Error('A imagem precisa ser quadrada, no formato do gabarito.'));
        const c = document.createElement('canvas'); c.width = c.height = 2048; c.getContext('2d').drawImage(i, 0, 0, 2048, 2048);
        c.toBlob(b => b ? ok(b) : erro(new Error('Não consegui converter a imagem.')), 'image/jpeg', .9); };
      i.onerror = () => { URL.revokeObjectURL(u); erro(new Error('Não consegui abrir essa imagem.')); };
      i.src = u;
    });
  }
  const guardar = async imagem => { try { const c = await caches.open('huki-livery'); if (imagem) await c.put(CHAVE, new Response(imagem)); else await c.delete(CHAVE); return true; } catch { return false; } };

  const el = (t, pai, txt) => { const e = document.createElement(t); e.textContent = txt || ''; pai?.append(e); return e; };
  const estilo = el('style', document.head, '#liv{color:#fff;background:#0b1119;border:1px solid #456;border-radius:12px;width:min(90vw,340px)}#liv button,#liv input,#liv a{display:block;box-sizing:border-box;width:100%;margin:8px 0;padding:11px;color:inherit;text-align:center}#liv button{background:#1a2634;border:1px solid #456;border-radius:8px}');
  const jan = el('dialog', document.body); jan.id = 'liv';
  el('h3', jan, 'Livery do 767-200');
  el('p', jan, 'Pinte o gabarito sem mudar a posição das peças e envie a imagem.');
  const baixar = el('a', jan, 'Baixar gabarito'); baixar.href = 'b767-modelo-livery.jpg'; baixar.download = 'b767-modelo-livery.jpg';
  const entrada = el('input', jan); entrada.type = 'file'; entrada.accept = 'image/*';
  const voltar = el('button', jan, 'Voltar ao branco'), fechar = el('button', jan, 'Fechar'), msg = el('p', jan);
  const pronto = () => window.HUKI_PILOTO.estado()?.av === B767 ? ' Toque em Sair e nasça de novo para ver.' : ' Aparece quando você pilotar o 767.';
  entrada.onchange = async () => {
    const f = entrada.files[0]; if (!f) return; msg.textContent = 'Aplicando…';
    try { const imagem = await preparar(f); await aplicar(imagem); msg.textContent = 'Livery aplicada.' + pronto() + (await guardar(imagem) ? '' : ' Não foi possível salvar no aparelho.'); }
    catch (e) { msg.textContent = e.message; }
    entrada.value = '';
  };
  voltar.onclick = async () => { await aplicar(null); await guardar(null); msg.textContent = 'Voltou ao branco.' + pronto(); };
  fechar.onclick = () => jan.close();
  for (const [pai, antesDe] of [['.hk-cartoes', null], ['#itens', '#sair']]) {
    const p = document.querySelector(pai); if (!p) continue;
    const b = el('button', null, 'Livery do 767'); b.onclick = () => { msg.textContent = ''; jan.showModal(); };
    p.insertBefore(b, antesDe && document.querySelector(antesDe));
  }
  // Reaplica a última livery salva
  (async () => { try { const r = await (await caches.open('huki-livery')).match(CHAVE); if (r) await aplicar(await r.blob()); } catch (e) { console.error(e); } })();
})();
