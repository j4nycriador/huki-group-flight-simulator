const $ = s => document.querySelector(s);
const ler = k => { try { return localStorage.getItem(k) } catch { return null } };
const gravar = (k, v) => { try { localStorage.setItem(k, v) } catch {} };
const config = $('#config'), token = $('#token'), qual = $('#qual'), aviso = $('#aviso');
let voando = false, subida = 0, antes = 0, carregando = false, tokenUsado = '';
token.value = ler('huki.token') || ''; qual.value = ler('huki.qual') || '4';
lucide.createIcons();
const avisar = t => { aviso.textContent = t; setTimeout(() => aviso.textContent = '', 6000) };
document.querySelectorAll('[data-config]').forEach(b => b.onclick = () => config.showModal());

async function carregar() {
  const t = token.value.trim();
  if (!t) { config.showModal(); return false; }
  if (Globo.viewer) return true;
  if (carregando) return false;
  carregando = true; $('#voar').disabled = true;
  try { await Globo.iniciar(t); tokenUsado = t; Globo.qualidade(+qual.value);
    Globo.viewer.scene.postRender.addEventListener(quadro); return true; }
  catch (e) { console.error(e); avisar('O mapa não carregou. Confira o token e a internet.'); return false; }
  finally { carregando = false; $('#voar').disabled = false; }
}
config.onclose = () => {
  gravar('huki.token', token.value.trim()); gravar('huki.qual', qual.value);
  Globo.qualidade(+qual.value);
  if (Globo.viewer && token.value.trim() !== tokenUsado) location.reload(); else carregar();
};
const tela = v => { voando = v; subida = 0; $('#inicio').hidden = v; $('#voo').hidden = !v; };
$('#voar').onclick = async () => { if (await carregar()) { antes = performance.now(); tela(true); } };
$('#sair').onclick = () => tela(false);
$('#seta').onclick = () => { const a = $('#menu').classList.toggle('aberto'); $('#seta').setAttribute('aria-expanded', a); };
$('#nav').onclick = () => $('#dados').hidden = !$('#dados').hidden;
$('#vel input').oninput = e => $('#vel b').textContent = e.target.value;
document.querySelectorAll('[data-h]').forEach(b => {
  b.onpointerdown = e => { b.setPointerCapture(e.pointerId); subida = +b.dataset.h; };
  b.onpointerup = b.onpointercancel = () => subida = 0;
});
// Arrastar o dedo muda o rumo e a inclinação
let toque = null;
const g = $('#globo');
g.onpointerdown = e => toque = { x: e.clientX, y: e.clientY, id: e.pointerId };
g.onpointerup = g.onpointercancel = () => toque = null;
g.onpointermove = e => {
  if (!voando || !toque || e.pointerId !== toque.id) return;
  const c = Globo.viewer.camera, lim = Cesium.Math.toRadians;
  c.setView({ orientation: { heading: c.heading + (e.clientX - toque.x) * .004,
    pitch: Cesium.Math.clamp(c.pitch - (e.clientY - toque.y) * .003, lim(-80), lim(30)), roll: 0 } });
  toque.x = e.clientX; toque.y = e.clientY;
};
function quadro() {
  const agora = performance.now(), dt = Math.min((agora - antes) / 1000, .1); antes = agora;
  if (!voando || config.open) return;
  const v = Globo.viewer, c = v.camera, p = c.positionCartographic;
  const kt = +$('#vel input').value, d = kt * .514444 * dt, R = 6371000;
  const lat = p.latitude + d * Math.cos(c.heading) / R;
  const lon = p.longitude + d * Math.sin(c.heading) / (R * Math.cos(lat));
  const chao = v.scene.globe.getHeight(p) || 0;
  const h = Math.max(p.height + subida * 150 * dt, chao + 30);
  c.setView({ destination: Cesium.Cartesian3.fromRadians(lon, lat, h),
    orientation: { heading: c.heading, pitch: c.pitch, roll: 0 } });
  const graus = Cesium.Math.toDegrees;
  $('#dados').textContent = `${graus(lat).toFixed(4)}°, ${graus(lon).toFixed(4)}°\nAltura ${Math.round(h * 3.28084)} ft (elipsoide)\nRumo verdadeiro ${Math.round(graus(c.heading)) % 360}°`;
}

$('#sbsp').onclick = async () => {
  const b = $('#sbsp'), rel = $('#rel'); b.disabled = true;
  rel.hidden = false; rel.textContent = 'Carregando Congonhas…';
  if (!SBSP.pronto) {
    $('#vel input').value = 0; $('#vel b').textContent = 0;
    Globo.viewer.camera.setView({ destination: Cesium.Cartesian3.fromDegrees(-46.6554, -23.6276, 3600),
      orientation: { heading: 0, pitch: Cesium.Math.toRadians(-80), roll: 0 } });
  }
  try { rel.textContent = await SBSP.alternar(); }
  catch (e) { console.error(e); rel.hidden = true; avisar('Dados de Congonhas não carregaram. Tente de novo.'); }
  b.disabled = false;
};
