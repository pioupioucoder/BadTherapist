import * as THREE from 'three';

// ==========================================
// FENÊTRES EN TEMPS RÉEL (places/livewindow.js)
// ==========================================
// Les vitres affichent le VRAI monde du jeu (pas une 2e copie de la rue), avec la VRAIE neige (snow.withView).
// Les vitres du mur gauche regardent depuis la façade GAUCHE de l'immeuble, celles de droite depuis la façade DROITE.
// Pour ne pas ralentir le jeu :
//   - rien n'est calculé pour un côté dont aucune fenêtre n'est à l'écran
//   - image en résolution réduite (encore réduite si le jeu rame)
//   - distance de vue limitée, ombres non recalculées

export function createLiveWindows(o) {
  const scene = o.scene, renderer = o.renderer, camera = o.camera;
  const windows = o.windows, offset = o.offset, hide = o.hide || [];
  const newColor = parseInt(THREE.REVISION, 10) >= 152;

  const size = new THREE.Vector2();
  const sides = [-1, 1].map(function(s) {              // -1 = mur gauche, +1 = mur droit
    const target = new THREE.WebGLRenderTarget(4, 4, newColor ? { type: THREE.HalfFloatType } : {});
    if (!newColor) target.texture.encoding = renderer.outputEncoding;
    const material = new THREE.ShaderMaterial({
      uniforms: { map: { value: target.texture }, resolution: { value: new THREE.Vector2(1, 1) } },
      vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: [
        'uniform sampler2D map; uniform vec2 resolution;',
        'void main(){',
        '  gl_FragColor = vec4(texture2D(map, gl_FragCoord.xy / resolution).rgb, 1.0);',
        newColor ? '  #include <colorspace_fragment>' : '',
        '}'
      ].join('\n')
    });
    material.toneMapped = false;
    const list = windows.filter(function(w) { return (w.position.x - o.centerX) * s > 0; });
    list.forEach(function(w) {
      w.material = material;
      w.onBeforeRender = function(r) {
        const rt = r.getRenderTarget();
        if (rt) material.uniforms.resolution.value.set(rt.width, rt.height);
        else r.getDrawingBufferSize(material.uniforms.resolution.value);
      };
    });
    // la vitre (à halfWidth du centre) correspond à la façade (à facadeHalf du centre de l'immeuble)
    return { target: target, windows: list, shiftX: s * (o.facadeHalf - o.halfWidth) };
  });

  const virt = new THREE.PerspectiveCamera();
  virt.matrixAutoUpdate = false;
  const frustum = new THREE.Frustum();
  const viewProj = new THREE.Matrix4();
  const wasVisible = [];
  const eye = new THREE.Vector3();
  const clearColor = new THREE.Color();
  let slow = 0.016, scale = 0.6;

  function update(dt) {
    dt = Math.min(dt || 0.016, 0.1);
    camera.updateMatrixWorld();
    viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(viewProj);

    const seen = sides.filter(function(side) {
      return side.windows.some(function(w) {
        w.updateWorldMatrix(true, false);
        return Math.abs(w.position.y - camera.position.y) < 7 && frustum.intersectsObject(w);
      });
    });
    if (!seen.length) return;

    slow += (dt - slow) * 0.03;
    if (slow > 1 / 32) scale = 0.4; else if (slow < 1 / 50) scale = 0.6;
    renderer.getDrawingBufferSize(size);
    const w = Math.max(4, Math.round(size.x * scale)), h = Math.max(4, Math.round(size.y * scale));

    virt.fov = camera.fov; virt.aspect = camera.aspect; virt.zoom = camera.zoom;
    virt.near = camera.near; virt.far = 170;
    virt.updateProjectionMatrix();

    hide.forEach(function(obj, i) { wasVisible[i] = obj.visible; obj.visible = false; });
    windows.forEach(function(m) { m.visible = false; });
    const previous = renderer.getRenderTarget();
    const shadows = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    renderer.getClearColor(clearColor);

    seen.forEach(function(side) {
      if (side.target.width !== w || side.target.height !== h) side.target.setSize(w, h);
      virt.matrix.copy(camera.matrixWorld);
      virt.matrix.elements[12] += offset.x + side.shiftX;
      virt.matrix.elements[13] += offset.y;
      virt.matrix.elements[14] += offset.z;
      virt.matrixWorldNeedsUpdate = true;
      virt.updateMatrixWorld(true);
      eye.setFromMatrixPosition(virt.matrixWorld);

      renderer.setRenderTarget(side.target);
      renderer.clear();
      const draw = function() { renderer.render(scene, virt); };
      if (o.snow && o.snow.withView) o.snow.withView(scene, eye, o.snowBaseY, draw);   // la vraie neige du jeu
      else draw();
    });

    renderer.setRenderTarget(previous);
    renderer.setClearColor(clearColor, renderer.getClearAlpha());
    renderer.shadowMap.autoUpdate = shadows;
    windows.forEach(function(m) { m.visible = true; });
    hide.forEach(function(obj, i) { obj.visible = wasVisible[i]; });
  }

  return { update: update };
}
