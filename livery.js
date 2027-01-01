// Trocador de livery do 777: guarda suas pinturas no aparelho e aplica no modelo
(() => {
  const $ = q => document.querySelector(q), el = (t, p, txt) => { const e = document.createElement(t); e.textContent = txt || ''; p?.append(e); return e; };
  const aviao = () => window.HUKI_PILOTO?.frota.find(a => a.id === 'b777');
  const guarda = () => caches.open('huki-liveries'), url = n => 'https://huki.invalid/livery/' + encodeURIComponent(n);
  const atual = v => { try { if (v !== undefined) localStorage.setItem('huki.livery777', v); return localStorage.getItem('huki.livery777') || ''; } catch { return ''; } };
  async function aplicar(nome) {
    const a = aviao(); if (!a) return;
    if (a.blob) { URL.revokeObjectURL(a.blob); delete a.blob; }
    if (!nome) return atual('');
    const r = await (await guarda()).match(url(nome)); if (!r) return atual('');
    const imagem = await r.text(), glb = await (await fetch('b777.glb')).arrayBuffer();
    const n = new DataView(glb).getUint32(12, true), json = JSON.parse(new TextDecoder().decode(new Uint8Array(glb, 20, n)));
    json.images = [{ uri: imagem }];
    let t = new TextEncoder().encode(JSON.stringify(json)); const j = new Uint8Array(Math.ceil(t.length / 4) * 4).fill(32); j.set(t);
    const resto = new Uint8Array(glb, 20 + n), cab = new DataView(new ArrayBuffer(20));
    [0x46546C67, 2, 20 + j.length + resto.length, j.length, 0x4E4F534A].forEach((x, i) => cab.setUint32(i * 4, x, true));
    a.blob = URL.createObjectURL(new Blob([cab.buffer, j, resto])); atual(nome);
  }
  async function importar(arquivo) {
    const img = new Image(); img.src = URL.createObjectURL(arquivo); await img.decode();
    const c = el('canvas'); c.width = c.height = 2048; c.getContext('2d').drawImage(img, 0, 0, 2048, 2048); URL.revokeObjectURL(img.src);
    const nome = arquivo.name.replace(/\.\w+$/, '').slice(0, 30) || 'Pintura';
    await (await guarda()).put(url(nome), new Response(c.toDataURL('image/jpeg', .92)));
    await aplicar(nome);
  }
  const d = el('dialog', document.body); d.style.cssText = 'color:#fff;background:#0b1119;border:1px solid #456;border-radius:12px;width:min(92vw,360px)';
  async function abrir() {
    d.textContent = ''; el('h3', d, 'Livery do 777-300ER');
    const bt = (t, f) => { const b = el('button', d, t); b.style.cssText = 'width:100%;margin:4px 0;padding:11px;color:#fff;background:#182433;border:0;border-radius:8px;justify-content:center'; b.onclick = f; return b; };
    const msg = el('p'), feito = () => { msg.textContent = 'Pronto. Toque em "Pilotar 777-300ER" para ver.'; };
    bt((atual() ? '' : '✓ ') + 'Branco original', async () => { await aplicar(''); await abrir(); });
    for (const r of await (await guarda()).keys()) { const n = decodeURIComponent(r.url.split('/').pop()); bt((n === atual() ? '✓ ' : '') + n, async () => { await aplicar(n); await abrir(); }); }
    el('p', d, 'Nova pintura (imagem quadrada, feita sobre o guia):');
    const i = el('input', d); i.type = 'file'; i.accept = 'image/*';
    i.onchange = async () => { msg.textContent = 'Aplicando…'; try { await importar(i.files[0]); await abrir(); } catch { msg.textContent = 'Não consegui usar essa imagem.'; } };
    d.append(msg); feito(); bt('Fechar', () => d.close()); if (!d.open) d.showModal();
  }
  aplicar(atual()).catch(console.error);
  for (const p of ['.hk-cartoes', '#itens']) if ($(p)) { const b = el('button', $(p), 'Livery do 777'); b.onclick = abrir; }
})();
