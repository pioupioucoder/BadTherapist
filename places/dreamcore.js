// places/dreamcore.js : la trappe et la première rencontre avec Es
import * as THREE from 'three';
const C = { x: 50, z: 50 };

export function createDreamcore(o) {
  const { scene, camera } = o;
  const room = new THREE.Group(); room.position.set(C.x, 0, C.z); room.visible = false; scene.add(room);
  const flat = (c, extra) => new THREE.MeshBasicMaterial(Object.assign({ color: c, fog: false }, extra));
  const box = (w, h, d, c, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), flat(c)); m.position.set(x, y, z); room.add(m); return m; };
  const shell = new THREE.Mesh(new THREE.BoxGeometry(10, 5, 10), flat(0x1b2240, { side: THREE.BackSide })); shell.position.y = 2.5; room.add(shell);
  box(10, 0.02, 10, 0x2e2a52, 0, 0.02, 0);
  box(1.2, 2.4, 0.05, 0xf4efd8, 0, 1.2, -4.9);                      // porte de lumière : le retour
  const es = new THREE.Group(); es.position.set(0, 0, 3); es.rotation.y = Math.PI; room.add(es);
  const ghost = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.35, 1.6, 12), flat(0x050308)); ghost.position.y = 0.8; es.add(ghost);
  import('three/addons/loaders/FBXLoader.js').then(({ FBXLoader }) => new FBXLoader().load('avatars/Es/Es.fbx', f => {
    const map = new THREE.TextureLoader().load('avatars/Es/texture_diffuse.png'); map.colorSpace = THREE.SRGBColorSpace;
    f.traverse(m => { if (m.isMesh) m.material = flat(0xffffff, { map }); });
    const b = new THREE.Box3().setFromObject(f); f.scale.multiplyScalar(1.65 / (b.max.y - b.min.y));
    es.remove(ghost); es.add(f);
  })).catch(e => console.warn('[Es]', e));

  const veil = document.createElement('div');
  veil.style.cssText = 'position:fixed;inset:0;background:#000;pointer-events:none;z-index:8000;opacity:0;transition:opacity .35s';
  document.body.appendChild(veil);
  let active = false, busy = false, met = false, back = { x: 0, z: -9 };
  function travel(fn) { busy = true; veil.style.opacity = 1; setTimeout(() => { fn(); veil.style.opacity = 0; busy = false; }, 450); }
  function fall() {
    if (active || busy) return;
    back = { x: camera.position.x, z: camera.position.z };
    travel(() => { active = true; met = false; room.visible = true; camera.position.set(C.x, 1.7, C.z - 1); if (o.setView) o.setView(Math.PI, 0); o.moveCat(C.x + 0.9, C.z); });
  }
  return {
    fall,
    update() {
      const p = camera.position;
      if (!active) { if (!busy && p.x > 40 && p.z > 40) { active = true; room.visible = true; } return; }   // partie sauvegardée ici
      if (busy) return;
      p.x = Math.max(C.x - 4.6, Math.min(C.x + 4.6, p.x)); p.z = Math.max(C.z - 4.6, Math.min(C.z + 4.6, p.z));
      if (!met && p.z > C.z + 1) { met = true; o.say('Chippy... this is Es. She has been waiting down here.'); }
      if (p.z < C.z - 4.4 && Math.abs(p.x - C.x) < 0.6) travel(() => {
        active = false; room.visible = false; if (window.Illusion) window.Illusion.hateDoorOpen = false;
        p.set(back.x, 1.7, back.z); o.moveCat(back.x, back.z); o.say('Wake up. And leave it closed.');
      });
    }
  };
}
