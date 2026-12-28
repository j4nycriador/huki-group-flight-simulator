// Mundo 3D: CesiumJS + Cesium ion (satélite e relevo reais)
const Globo = {
  viewer: null,
  async iniciar(token, erroDetalhe) {
    Cesium.Ion.defaultAccessToken = token;
    const [relevo, imagem] = await Promise.all([
      Cesium.createWorldTerrainAsync(), Cesium.createWorldImageryAsync()]);
    const v = this.viewer = new Cesium.Viewer('globo', {
      terrainProvider: relevo, baseLayer: new Cesium.ImageryLayer(imagem),
      animation:false, timeline:false, geocoder:false, homeButton:false, sceneModePicker:false,
      baseLayerPicker:false, navigationHelpButton:false, fullscreenButton:false,
      infoBox:false, selectionIndicator:false });
    v.targetFrameRate = 30;
    v.scene.screenSpaceCameraController.enableInputs = false;
    v.scene.globe.tileCacheSize = 80;
    v.scene.fog.enabled = true;
    // Ponto inicial: ao sul de Congonhas (SBSP), olhando para o norte
    v.camera.setView({ destination: Cesium.Cartesian3.fromDegrees(-46.655, -23.68, 2200),
      orientation: { heading: 0, pitch: Cesium.Math.toRadians(-12), roll: 0 } });
  },
  qualidade(n) { if (this.viewer) this.viewer.scene.globe.maximumScreenSpaceError = n; }
};
