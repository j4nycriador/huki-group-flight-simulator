// Sol: usa a efeméride do próprio Cesium, ajustando a cena por fora (sem editar o globo)
(() => {
  const espera = setInterval(() => {
    const v = window.Globo?.viewer || (typeof Globo !== 'undefined' && Globo.viewer);
    if (!v) return;
    clearInterval(espera);
    const g = v.scene.globe;
    g.enableLighting = true; g.dynamicAtmosphereLighting = true;
    g.lightingFadeOutDistance = 1; g.lightingFadeInDistance = 2;
    g.nightFadeOutDistance = 1; g.nightFadeInDistance = 2;
    g.vertexShadowDarkness = .25; // mantém o terreno visível à noite
    let desvio = 0;
    const acertar = () => v.clock.currentTime = Cesium.JulianDate.fromDate(new Date(Date.now() + desvio * 36e5));
    acertar(); setInterval(acertar, 1000);
    const r = document.createElement('label'), t = document.createElement('span'), i = document.createElement('input');
    Object.assign(i, { type: 'range', min: -12, max: 12, step: .5, value: 0 });
    r.style.cssText = 'position:fixed;left:max(12px,env(safe-area-inset-left));bottom:calc(120px + env(safe-area-inset-bottom));width:200px;background:var(--painel);padding:8px 10px;border-radius:6px;font-size:13px';
    t.textContent = 'Hora: agora'; i.style.width = '100%';
    i.oninput = () => { desvio = +i.value; t.textContent = desvio ? `Hora: agora ${desvio > 0 ? '+' : ''}${desvio} h` : 'Hora: agora'; acertar(); };
    r.append(t, i); document.querySelector('#voo').append(r);
  }, 500);
})();
