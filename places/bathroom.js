import * as THREE from 'three';

// ==========================================
// BAD THERAPIST — SALLE DE BAIN (bathroom.js) v3
// ==========================================
// - Grande pièce tout en longueur, carrelage 50s fané, sang séché un peu partout.
// - Douche-baignoire ARRONDIE, sans eau : du sang sur le bord, à l'intérieur,
//   à l'extérieur (comme si ça avait coulé de la douche) et sur le tuyau.
// - Clic sur le tuyau / la robinetterie de la douche : l'eau rouge coule et remplit la baignoire.
// - Clic sur le bouchon (chaînette) : la baignoire se vide.
// - Clic à l'intérieur de la baignoire : on s'y installe ; bouton « Stand up » (ou E / Espace) pour se lever.
// - Lavabo avec miroir : clic sur le robinet = l'eau rouge coule ; clic sur le miroir = essuie la buée.
//
// Branchement (apartment.js) :
//   const bath = buildBathroom(scene, { camera, canvas, physics, doorX: 2.5, doorZ: -15.5, level: 6 });
//   bath.update(dt);
//   et dans updatePlayerPhysics : if (bath.isSitting()) { bath.holdSeat(); ... return; }

export function buildBathroom(scene, o) {

  o = o || {};
  const camera = o.camera;
  const canvas = o.canvas;
  const physics = o.physics;
  const level = (o.level === undefined) ? 6 : o.level;

  const DX = (o.doorX === undefined) ? 2.5 : o.doorX;
  const DZ = (o.doorZ === undefined) ? -15.5 : o.doorZ;
  const H = o.wallH || 3.6;
  const W = o.depth || 10.5;    // longueur de la pièce (sens x, vers le fond)
  const D = o.width || 6.5;     // largeur de la pièce (sens z)
  const X0 = DX, X1 = DX + W;
  const Z0 = DZ - D / 2, Z1 = DZ + D / 2;
  const DOOR_W = 1.25, DOOR_H = 2.35;

  // o.side = 'left' : la pièce (construite vers +x) est tournée d'un demi-tour, porte sur le mur gauche.
  // flip() convertit un point local <-> monde (la même formule dans les deux sens).
  const LEFT = o.side === 'left';
  function flip(x, z) { return LEFT ? { x: -x, z: 2 * DZ - z } : { x: x, z: z }; }

  console.log('[BT] salle de bain v4 : mur ' + (LEFT ? 'GAUCHE' : 'DROIT'));
  const root = new THREE.Group();
  if (LEFT) { root.rotation.y = Math.PI; root.position.z = 2 * DZ; }
  scene.add(root);

  // ─── état partagé (sauvegarde) ───────────────
  window.BadTherapist = window.BadTherapist || {};
  const BT = window.BadTherapist;
  if (typeof BT.bathDoorOpen !== 'boolean') BT.bathDoorOpen = false;
  BT.getState = function() { return { bathDoorOpen: !!BT.bathDoorOpen }; };
  BT.setState = function(st) {
    if (st && typeof st.bathDoorOpen === 'boolean') {
      BT.bathDoorOpen = st.bathDoorOpen;
      doorT = doorTarget = BT.bathDoorOpen ? 1 : 0;
      if (doorCollider) doorCollider.active = !BT.bathDoorOpen;
      applyDoor();
    }
  };

  // ─── outils ──────────────────────────────────
  function rng(seed) {
    let a = seed >>> 0;
    return function() {
      a += 0x6D2B79F5;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function mkCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  function tex(c, rx, ry, ox, oy) {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx || 1, ry || 1);
    t.offset.set(ox || 0, oy || 0);
    return t;
  }
  function box(w, h, d, mat, x, y, z, parent) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    (parent || root).add(m);
    return m;
  }
  function plane(w, h, mat, x, y, z, rx, ry, parent) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z);
    if (rx) m.rotation.x = rx;
    if (ry) m.rotation.y = ry;
    (parent || root).add(m);
    return m;
  }
  function cyl(rt, rb, h, seg, mat, x, y, z, parent) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
    m.position.set(x, y, z);
    (parent || root).add(m);
    return m;
  }
  function sph(r, mat, x, y, z, parent, sx, sy, sz) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), mat);
    m.position.set(x, y, z);
    if (sx) m.scale.set(sx, sy, sz);
    (parent || root).add(m);
    return m;
  }
  function decalMat(map) {
    return new THREE.MeshLambertMaterial({
      map: map, transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
    });
  }
  // rectangle à coins arrondis (centré), pour la baignoire
  function rr(path, w, d, r) {
    const x = -w / 2, y = -d / 2;
    path.moveTo(x + r, y);
    path.lineTo(x + w - r, y);
    path.quadraticCurveTo(x + w, y, x + w, y + r);
    path.lineTo(x + w, y + d - r);
    path.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
    path.lineTo(x + r, y + d);
    path.quadraticCurveTo(x, y + d, x, y + d - r);
    path.lineTo(x, y + r);
    path.quadraticCurveTo(x, y, x + r, y);
    return path;
  }
  function rrShape(w, d, r) { return rr(new THREE.Shape(), w, d, r); }

  // ==========================================
  // TEXTURES
  // ==========================================

  // Murs : carrelage 50s crème jaunie + soubassement vert d'eau fané, taches, moisissure (AUCUN sang sur les murs)
  function makeWallCanvas(withBlood) {
    const s = 1024, c = mkCanvas(s, s), g = c.getContext('2d'), r = rng(7);
    g.fillStyle = '#5f5c47'; g.fillRect(0, 0, s, s);
    const T = s / 12;
    for (let row = 0; row < 12; row++) {
      for (let col = 0; col < 12; col++) {
        let b;
        if (row < 7) b = [200, 194, 160];
        else if (row === 7) b = [58, 86, 78];
        else b = [104, 140, 126];
        const v = (r() - 0.5) * 18;
        g.fillStyle = 'rgb(' + Math.round(b[0] + v) + ',' + Math.round(b[1] + v) + ',' + Math.round(b[2] + v) + ')';
        g.fillRect(col * T + 2, row * T + 2, T - 4, T - 4);
      }
    }
    for (let i = 0; i < 38; i++) {
      const x = r() * s, y = r() * s, rad = 40 + r() * 140;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, 'rgba(70,55,20,' + (0.08 + r() * 0.16) + ')');
      gr.addColorStop(1, 'rgba(70,55,20,0)');
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 16; i++) {
      const x = r() * s, len = 120 + r() * 420, w = 6 + r() * 14;
      const gr = g.createLinearGradient(0, 0, 0, len);
      gr.addColorStop(0, 'rgba(60,50,25,0.18)');
      gr.addColorStop(1, 'rgba(60,50,25,0)');
      g.fillStyle = gr; g.fillRect(x, 0, w, len);
    }
    for (let i = 0; i < 14; i++) {
      const x = r() * s, y = s * (0.82 + r() * 0.18), rad = 30 + r() * 70;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, 'rgba(20,30,15,0.35)');
      gr.addColorStop(1, 'rgba(20,30,15,0)');
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    g.strokeStyle = 'rgba(30,25,15,0.6)'; g.lineWidth = 1.5;
    for (let i = 0; i < 10; i++) {
      let x = r() * s, y = r() * s;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 7; k++) { x += (r() - 0.5) * 40; y += r() * 36; g.lineTo(x, y); }
      g.stroke();
    }
    if (withBlood) {
    g.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      g.strokeStyle = 'rgba(80,8,10,0.26)';
      g.lineWidth = 18 + r() * 14;
      const x = r() * s, y = s * (0.25 + r() * 0.4);
      g.beginPath(); g.moveTo(x, y);
      g.bezierCurveTo(x + 60, y + 30, x + 40, y + 120, x + 110, y + 160 + r() * 80);
      g.stroke();
    }
    for (let i = 0; i < 26; i++) {
      const x = r() * s, y0 = r() * s * 0.55, len = 60 + r() * 330, w = 2 + r() * 3.5;
      const xe = x + (r() - 0.5) * 6;
      g.fillStyle = 'rgba(' + Math.floor(60 + r() * 25) + ',5,8,0.5)';
      g.beginPath(); g.ellipse(x, y0, 6 + r() * 14, 4 + r() * 5, 0, 0, 6.283); g.fill();
      g.strokeStyle = 'rgba(' + Math.floor(55 + r() * 25) + ',5,8,0.88)';
      g.lineWidth = w;
      g.beginPath(); g.moveTo(x, y0); g.lineTo(xe, y0 + len); g.stroke();
      g.fillStyle = 'rgba(60,4,8,0.92)';
      g.beginPath(); g.arc(xe, y0 + len, w * 1.3, 0, 6.283); g.fill();
    }
    }
    return c;
  }
  const wallCanvas = makeWallCanvas(false);   // AUCUN sang sur les murs (le sang reste sur le sol, la baignoire, le tuyau...)

  // Sol : damier noir / blanc cassé, sale
  const floorCanvas = (function() {
    const s = 512, c = mkCanvas(s, s), g = c.getContext('2d'), r = rng(11);
    const cell = s / 8;
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const dark = (row + col) % 2 === 0;
        const v = (r() - 0.5) * 14;
        const b = dark ? 22 : 168;
        g.fillStyle = 'rgb(' + Math.round(b + v) + ',' + Math.round(b + v - (dark ? 0 : 6)) + ',' + Math.round(b + v - (dark ? 2 : 24)) + ')';
        g.fillRect(col * cell, row * cell, cell, cell);
      }
    }
    g.strokeStyle = 'rgba(35,30,18,0.85)'; g.lineWidth = 2;
    for (let i = 0; i <= s; i += cell) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i, s); g.stroke();
      g.beginPath(); g.moveTo(0, i); g.lineTo(s, i); g.stroke();
    }
    for (let i = 0; i < 170; i++) {
      const x = r() * s, y = r() * s, rad = 8 + r() * 36;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, 'rgba(50,38,16,' + (0.07 + r() * 0.14) + ')');
      gr.addColorStop(1, 'rgba(50,38,16,0)');
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    g.strokeStyle = 'rgba(20,16,10,0.7)'; g.lineWidth = 1.3;
    for (let i = 0; i < 7; i++) {
      let x = r() * s, y = r() * s;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 50; y += (r() - 0.5) * 50; g.lineTo(x, y); }
      g.stroke();
    }
    return c;
  })();

  // Plafond : crème sale, auréoles d'eau
  const ceilCanvas = (function() {
    const s = 256, c = mkCanvas(s, s), g = c.getContext('2d'), r = rng(23);
    g.fillStyle = '#8b856e'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 24; i++) {
      const x = r() * s, y = r() * s, rad = 20 + r() * 70;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, 'rgba(60,45,15,' + (0.1 + r() * 0.2) + ')');
      gr.addColorStop(0.8, 'rgba(60,45,15,0.05)');
      gr.addColorStop(1, 'rgba(60,45,15,0)');
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    return c;
  })();

  // Sang séché sur le sol (calque transparent posé sur tout le sol)
  const tubX = X0 + 4.6;
  const TL = 2.3, TW = 1.05;
  const tubZ = Z0 + TW / 2 + 0.04;
  const bloodFloorCanvas = (function() {
    const cw = 1024, ch = Math.round(1024 * D / W);
    const c = mkCanvas(cw, ch), g = c.getContext('2d'), r = rng(31);
    function toC(wx, wz) { return [(wx - X0) / W * cw, (wz - Z0) / D * ch]; }
    // traînée : de la porte vers la baignoire
    const p0 = toC(X0 + 0.9, DZ + 0.5), p1 = toC(tubX - 0.3, tubZ + TW / 2 + 0.3), cp = toC(X0 + 2.2, DZ - 0.6);
    for (let i = 0; i <= 70; i++) {
      const t = i / 70;
      const x = (1 - t) * (1 - t) * p0[0] + 2 * (1 - t) * t * cp[0] + t * t * p1[0] + (r() - 0.5) * 8;
      const y = (1 - t) * (1 - t) * p0[1] + 2 * (1 - t) * t * cp[1] + t * t * p1[1] + (r() - 0.5) * 8;
      g.fillStyle = 'rgba(66,6,9,' + (0.16 + r() * 0.12) + ')';
      g.beginPath(); g.ellipse(x, y, 20 + r() * 14, 12 + r() * 8, r() * 3, 0, 6.283); g.fill();
    }
    function pool(wx, wz, rad) {
      const p = toC(wx, wz);
      const gr = g.createRadialGradient(p[0], p[1], 0, p[0], p[1], rad);
      gr.addColorStop(0, 'rgba(58,4,8,0.85)');
      gr.addColorStop(0.7, 'rgba(70,8,10,0.6)');
      gr.addColorStop(1, 'rgba(70,8,10,0)');
      g.fillStyle = gr; g.fillRect(p[0] - rad, p[1] - rad, rad * 2, rad * 2);
    }
    // sous la douche, devant la baignoire : le sang est tombé du bord
    pool(tubX + 0.6, tubZ + TW / 2 + 0.3, 100);
    pool(tubX - 0.4, tubZ + TW / 2 + 0.35, 70);
    pool(X1 - 1.3, DZ + 0.5, 85);
    pool(X0 + 3.0, Z1 - 1.3, 50);
    // gouttes qui ont coulé du bord de la baignoire
    for (let i = 0; i < 26; i++) {
      const p = toC(tubX - 0.9 + r() * 1.8, tubZ + TW / 2 + 0.1 + r() * 0.6);
      g.fillStyle = 'rgba(60,5,8,' + (0.5 + r() * 0.4) + ')';
      g.beginPath(); g.ellipse(p[0], p[1], 2 + r() * 6, 2 + r() * 8, 0, 0, 6.283); g.fill();
    }
    for (let i = 0; i < 120; i++) {
      const cx = [tubX, X1 - 1.3][i % 2];
      const cz = [tubZ + TW / 2 + 0.3, DZ + 0.5][i % 2];
      const p = toC(cx + (r() - 0.5) * 3.2, cz + (r() - 0.5) * 2.2);
      g.fillStyle = 'rgba(60,5,8,' + (0.4 + r() * 0.5) + ')';
      g.beginPath(); g.arc(p[0], p[1], 1.5 + r() * 5, 0, 6.283); g.fill();
    }
    for (let i = 0; i < 22; i++) {
      const p = toC(X0 + 1 + i * 0.35, DZ + 1.2 - i * 0.12 + (r() - 0.5) * 0.3);
      g.fillStyle = 'rgba(62,5,8,0.8)';
      g.beginPath(); g.arc(p[0], p[1], 3 + r() * 5, 0, 6.283); g.fill();
    }
    return c;
  })();

  // Fond de baignoire : sang séché
  const tubStainCanvas = (function() {
    const c = mkCanvas(256, 128), g = c.getContext('2d'), r = rng(41);
    const gr = g.createRadialGradient(128, 64, 0, 128, 64, 90);
    gr.addColorStop(0, 'rgba(48,4,7,0.95)');
    gr.addColorStop(0.6, 'rgba(70,10,10,0.7)');
    gr.addColorStop(1, 'rgba(70,10,10,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 30; i++) {
      g.fillStyle = 'rgba(60,6,9,' + (0.3 + r() * 0.5) + ')';
      g.beginPath(); g.arc(r() * 256, r() * 128, 2 + r() * 6, 0, 6.283); g.fill();
    }
    g.fillStyle = 'rgba(20,18,14,0.9)';
    g.beginPath(); g.arc(128, 64, 7, 0, 6.283); g.fill();      // bonde
    return c;
  })();

  // Coulures verticales courtes (parois de la baignoire)
  const streakCanvas = (function() {
    const c = mkCanvas(512, 128), g = c.getContext('2d'), r = rng(53);
    g.lineCap = 'round';
    for (let i = 0; i < 30; i++) {
      const x = r() * 512, len = 20 + r() * 100, w = 2 + r() * 5;
      g.strokeStyle = 'rgba(' + Math.floor(55 + r() * 25) + ',5,8,0.85)';
      g.lineWidth = w;
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (r() - 0.5) * 5, len); g.stroke();
      g.fillStyle = 'rgba(60,4,8,0.95)';
      g.beginPath(); g.arc(x, len, w * 1.2, 0, 6.283); g.fill();
    }
    return c;
  })();

  // ==========================================
  // MATÉRIAUX
  // ==========================================

  function wallMat(len, h, offU, offV, clean) {
    return new THREE.MeshLambertMaterial({
      map: tex(wallCanvas, len / 3.6, h / 3.6, offU || 0, offV || 0),
      color: 0xffffff
    });
  }
  const mPorc = new THREE.MeshStandardMaterial({ color: 0xcfc8ac, roughness: 0.38, metalness: 0.0 });
  const mChrome = new THREE.MeshStandardMaterial({ color: 0xa9aeb0, roughness: 0.35, metalness: 0.5 });
  const mGold = new THREE.MeshLambertMaterial({ color: 0x8a6f34 });
  const mDark = new THREE.MeshLambertMaterial({ color: 0x1a1410 });
  const mTeal = new THREE.MeshLambertMaterial({ color: 0x2f4a40 });
  const mBlood = new THREE.MeshLambertMaterial({ color: 0x3c0a0a });

  // ==========================================
  // SOL / PLAFOND / MURS
  // ==========================================

  plane(W, D, new THREE.MeshLambertMaterial({ map: tex(floorCanvas, W / 2.8, D / 2.8), color: 0xffffff }),
    X0 + W / 2, 0.0, DZ, -Math.PI / 2, 0);

  plane(W, D, decalMat(new THREE.CanvasTexture(bloodFloorCanvas)), X0 + W / 2, 0.012, DZ, -Math.PI / 2, 0);

  plane(W, D, new THREE.MeshLambertMaterial({ map: tex(ceilCanvas, W / 2, D / 2), color: 0xcfc8b0 }),
    X0 + W / 2, H, DZ, Math.PI / 2, 0);

  plane(D, H, wallMat(D, H, 0.13), X1, H / 2, DZ, 0, -Math.PI / 2);
  plane(W, H, wallMat(W, H, 0.31), X0 + W / 2, H / 2, Z0, 0, 0);
  plane(W, H, wallMat(W, H, 0.57), X0 + W / 2, H / 2, Z1, 0, Math.PI);
  const sideW = (D - DOOR_W) / 2;
  plane(sideW, H, wallMat(sideW, H, 0.7), X0 + 0.01, H / 2, Z0 + sideW / 2, 0, Math.PI / 2);
  plane(sideW, H, wallMat(sideW, H, 0.2), X0 + 0.01, H / 2, Z1 - sideW / 2, 0, Math.PI / 2);
  plane(DOOR_W, H - DOOR_H, wallMat(DOOR_W, H - DOOR_H, 0.4, 1 - (H - DOOR_H) / 3.6),
    X0 + 0.01, DOOR_H + (H - DOOR_H) / 2, DZ, 0, Math.PI / 2);

  box(W, 0.16, 0.05, mTeal, X0 + W / 2, 0.08, Z0 + 0.03);
  box(W, 0.16, 0.05, mTeal, X0 + W / 2, 0.08, Z1 - 0.03);
  box(0.05, 0.16, D, mTeal, X1 - 0.03, 0.08, DZ);
  box(0.05, 0.16, sideW, mTeal, X0 + 0.03, 0.08, Z0 + sideW / 2);
  box(0.05, 0.16, sideW, mTeal, X0 + 0.03, 0.08, Z1 - sideW / 2);

  // ==========================================
  // PORTE (pivote, état gardé)
  // ==========================================

  const frameMat = new THREE.MeshLambertMaterial({ color: 0x2a1a0a });
  box(0.14, DOOR_H + 0.3, 0.1, frameMat, DX, (DOOR_H + 0.3) / 2, DZ - DOOR_W / 2 - 0.05);
  box(0.14, DOOR_H + 0.3, 0.1, frameMat, DX, (DOOR_H + 0.3) / 2, DZ + DOOR_W / 2 + 0.05);
  box(0.14, 0.16, DOOR_W + 0.3, frameMat, DX, DOOR_H + 0.08, DZ);

  const doorPivot = new THREE.Group();
  doorPivot.position.set(DX, 0.02, DZ - DOOR_W / 2);   // charnière côté -z, poignée côté +z
  root.add(doorPivot);
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.1, DOOR_H, DOOR_W), new THREE.MeshLambertMaterial({ color: 0x6a3a5a }));
  leaf.position.set(0, DOOR_H / 2, DOOR_W / 2);
  leaf.userData.kind = 'door';
  doorPivot.add(leaf);
  const mPanelDoor = new THREE.MeshLambertMaterial({ color: 0x3a2a1a });
  [0.55, -0.1, -0.75].forEach(function(py) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.5, DOOR_W * 0.62), mPanelDoor);
    p.position.set(-0.06, DOOR_H / 2 + py, DOOR_W / 2); p.userData.kind = 'door'; doorPivot.add(p);
  });
  [-0.1, 0.1].forEach(function(kx) {
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), mGold);
    knob.position.set(kx, DOOR_H / 2 - 0.15, DOOR_W - 0.18);
    knob.userData.kind = 'door'; doorPivot.add(knob);
  });

  let doorT = BT.bathDoorOpen ? 1 : 0;
  let doorTarget = doorT;
  let doorCollider = null;
  function applyDoor() {
    const e = doorT * doorT * (3 - 2 * doorT);
    doorPivot.rotation.y = e * (Math.PI * 0.55);
  }
  applyDoor();

  // ==========================================
  // DOUCHE-BAIGNOIRE ARRONDIE
  // ==========================================

  const tub = new THREE.Group();
  tub.position.set(tubX, 0, tubZ);
  root.add(tub);

  const OPEN_W = TL - 0.2, OPEN_D = TW - 0.2;   // ouverture intérieure

  // paroi : anneau à coins arrondis
  const outer = rrShape(TL, TW, 0.42);
  outer.holes.push(rr(new THREE.Path(), OPEN_W, OPEN_D, 0.33));
  const ring = new THREE.Mesh(new THREE.ExtrudeGeometry(outer, { depth: 0.5, bevelEnabled: false, curveSegments: 18 }), mPorc);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.3;
  ring.userData.kind = 'tubwall';
  tub.add(ring);

  // fond
  const tubFloor = new THREE.Mesh(new THREE.ExtrudeGeometry(rrShape(OPEN_W, OPEN_D, 0.33), { depth: 0.06, bevelEnabled: false, curveSegments: 18 }), mPorc);
  tubFloor.rotation.x = -Math.PI / 2;
  tubFloor.position.y = 0.3;
  tubFloor.userData.kind = 'tubin';
  tub.add(tubFloor);

  // rebord légèrement débordant
  const rimShape = rrShape(TL + 0.08, TW + 0.08, 0.46);
  rimShape.holes.push(rr(new THREE.Path(), OPEN_W, OPEN_D, 0.33));
  const rim = new THREE.Mesh(new THREE.ExtrudeGeometry(rimShape, { depth: 0.04, bevelEnabled: false, curveSegments: 18 }), mPorc);
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = 0.8;
  tub.add(rim);

  // pieds
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function(s) {
    const fx = s[0] * (TL / 2 - 0.4), fz = s[1] * (TW / 2 - 0.22);
    cyl(0.045, 0.06, 0.26, 8, mGold, fx, 0.13, fz, tub);
    sph(0.07, mGold, fx, 0.04, fz, tub);
  });

  // sang : fond, parois intérieures, extérieur (coulé du bord), bord
  const stainBottom = new THREE.Mesh(new THREE.CircleGeometry(0.5, 32), decalMat(new THREE.CanvasTexture(tubStainCanvas)));
  stainBottom.scale.set(OPEN_W - 0.2, OPEN_D - 0.2, 1);
  stainBottom.rotation.x = -Math.PI / 2;
  stainBottom.position.y = 0.362;
  tub.add(stainBottom);

  const streakTex = new THREE.CanvasTexture(streakCanvas);
  const STREAK_W = TL - 0.95;
  plane(STREAK_W, 0.42, decalMat(streakTex), 0, 0.58, -(TW / 2 - 0.1) + 0.004, 0, 0, tub);          // intérieur, côté mur
  plane(STREAK_W, 0.42, decalMat(streakTex), 0, 0.58, (TW / 2 - 0.1) - 0.004, 0, Math.PI, tub);     // intérieur, côté pièce
  plane(0.3, 0.42, decalMat(streakTex), (TL / 2 - 0.1) - 0.004, 0.58, 0, 0, -Math.PI / 2, tub);     // intérieur, bout de la douche
  plane(STREAK_W, 0.5, decalMat(streakTex), 0, 0.55, TW / 2 + 0.004, 0, 0, tub);                    // EXTÉRIEUR : coulures du bord vers le sol
  plane(0.3, 0.5, decalMat(streakTex), TL / 2 + 0.004, 0.55, 0, 0, Math.PI / 2, tub);              // extérieur, bout de la douche

  const mRimBlood = new THREE.MeshLambertMaterial({ color: 0x3a0709, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const rbr = rng(77);
  for (let i = 0; i < 12; i++) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(0.05 + rbr() * 0.05, 14), mRimBlood);
    const onFront = i < 8;
    const px = onFront ? (-0.8 + rbr() * 1.6) : (TL / 2 - 0.08);
    const pz = onFront ? (TW / 2 - 0.02 - rbr() * 0.08) : (-0.25 + rbr() * 0.5);
    m.scale.set(1 + rbr() * 1.8, 0.7 + rbr() * 0.5, 1);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = rbr() * 3;
    m.position.set(px, 0.8425, pz);
    tub.add(m);
  }

  // ─── eau rouge (remplissage) ─────────────────
  const TUB_MIN = 0.37, TUB_MAX = 0.74;
  let tubLevel = TUB_MIN, tubFlow = false, tubDrain = false;
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x7a0a0f, emissive: 0x1a0000, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.88
  });
  const tubWater = new THREE.Mesh(new THREE.ShapeGeometry(rrShape(OPEN_W - 0.04, OPEN_D - 0.04, 0.31), 18), waterMat);
  tubWater.rotation.x = -Math.PI / 2;
  tubWater.position.y = TUB_MIN;
  tubWater.visible = false;
  tubWater.userData.kind = 'tubin';
  tub.add(tubWater);

  // ─── robinetterie / tuyau de douche (cliquable) ─────
  const tapParts = [];
  function tapPart(mesh) { mesh.userData.kind = 'tap'; tapParts.push(mesh); return mesh; }
  const showerX = tubX + TL / 2 - 0.55;
  tapPart(cyl(0.026, 0.026, 1.3, 10, mChrome, showerX, 1.45, Z0 + 0.07));
  tapPart(box(0.04, 0.04, 0.36, mChrome, showerX, 2.1, Z0 + 0.25));
  const showerHead = tapPart(cyl(0.12, 0.03, 0.06, 16, mChrome, showerX, 2.06, Z0 + 0.4));
  showerHead.rotation.x = 0.2;
  tapPart(box(0.2, 0.12, 0.1, mChrome, showerX, 1.0, Z0 + 0.07));
  [-1, 1].forEach(function(s) {
    const h = tapPart(cyl(0.018, 0.018, 0.12, 8, mChrome, showerX + s * 0.17, 1.0, Z0 + 0.09));
    h.rotation.z = Math.PI / 2;
    tapPart(sph(0.03, mChrome, showerX + s * 0.24, 1.0, Z0 + 0.09));
  });
  // sang sur le tuyau et la robinetterie
  [[1.75, 0.14], [1.4, 0.2], [1.12, 0.1]].forEach(function(b) {
    tapPart(cyl(0.031, 0.031, b[1], 10, mBlood, showerX, b[0], Z0 + 0.07));
  });
  tapPart(box(0.12, 0.05, 0.11, mBlood, showerX + 0.03, 1.07, Z0 + 0.075));
  // (pas de coulures de sang sur le mur de la douche)

  // jet d'eau rouge + goutte qui tombe de la pomme
  const streamMat = new THREE.MeshBasicMaterial({ color: 0x8a0f14, transparent: true, opacity: 0.85 });
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 8), streamMat);
  stream.visible = false;
  root.add(stream);
  const drip = sph(0.016, mBlood, showerX, 2.0, Z0 + 0.4, root, 1, 1.5, 1);

  // bouchon à chaînette (cliquable : vide la baignoire)
  const plugParts = [];
  const plugX = tubX - TL / 2 + 0.5, plugZ = tubZ + (TW / 2 - 0.16);
  const plugBall = sph(0.035, mChrome, plugX, 0.69, plugZ, root);
  plugBall.userData.kind = 'plug'; plugParts.push(plugBall);
  const chain = cyl(0.004, 0.004, 0.13, 4, mChrome, plugX, 0.755, plugZ);
  chain.userData.kind = 'plug'; plugParts.push(chain);

  // ==========================================
  // TOILETTES
  // ==========================================

  const toiletX = X0 + 3.0;

  // boîte à coins arrondis (pas « carré ») : forme rr() extrudée avec petit biseau
  function rrBox(w, h, d, r, mat) {
    const bv = Math.min(0.02, r * 0.5, d * 0.3);
    const g = new THREE.ExtrudeGeometry(rrShape(w - 2 * bv, h - 2 * bv, Math.max(r - bv, 0.004)), {
      depth: d - 2 * bv, bevelEnabled: true, bevelThickness: bv, bevelSize: bv, bevelSegments: 2, curveSegments: 10
    });
    g.translate(0, 0, -(d - 2 * bv) / 2);
    return new THREE.Mesh(g, mat);
  }
  function ellipseShape(rx, ry, hrx, hry) {
    const sh = new THREE.Shape();
    sh.absellipse(0, 0, rx, ry, 0, Math.PI * 2, false, 0);
    if (hrx) {
      const hole = new THREE.Path();
      hole.absellipse(0, 0, hrx, hry, 0, Math.PI * 2, true, 0);
      sh.holes.push(hole);
    }
    return sh;
  }

  // repère local : le mur du fond est en z = 0, la cuvette avance vers -z (vers la pièce)
  const toilet = new THREE.Group();
  toilet.position.set(toiletX, 0, Z1);
  toilet.scale.setScalar(1.12);           // un peu plus grand qu'avant
  root.add(toilet);

  const mSeat = new THREE.MeshLambertMaterial({ color: 0x4a3f2e });
  const mBowl = new THREE.MeshStandardMaterial({ color: 0xcfc8ac, roughness: 0.38, metalness: 0.0, side: THREE.DoubleSide });
  const BOWL_Z = -0.45;

  // cuvette ovale (révolution aplatie en profondeur), intérieur creux
  const bowlProfile = [
    [0.001, 0.13], [0.10, 0.145], [0.15, 0.20], [0.185, 0.29], [0.202, 0.37], [0.208, 0.405],
    [0.19, 0.418], [0.172, 0.405], [0.165, 0.37], [0.14, 0.29], [0.09, 0.22], [0.05, 0.18], [0.001, 0.17]
  ].map(function(p) { return new THREE.Vector2(p[0], p[1]); });
  const bowl = new THREE.Mesh(new THREE.LatheGeometry(bowlProfile, 30), mBowl);
  bowl.scale.set(1, 1, 1.4);
  bowl.position.set(0, 0, BOWL_Z);
  toilet.add(bowl);

  // pied de la cuvette (évasé, ovale) + embase
  const foot = cyl(0.115, 0.15, 0.16, 20, mPorc, 0, 0.08, BOWL_Z + 0.04, toilet);
  foot.scale.z = 1.25;
  const flange = cyl(0.17, 0.18, 0.02, 20, mPorc, 0, 0.01, BOWL_Z + 0.06, toilet);
  flange.scale.z = 1.3;

  // eau trouble au fond de la cuvette
  const bowlWater = new THREE.Mesh(new THREE.CircleGeometry(0.1, 18), new THREE.MeshLambertMaterial({ color: 0x2b1a14 }));
  bowlWater.scale.set(1, 1.4, 1);
  bowlWater.rotation.x = -Math.PI / 2;
  bowlWater.position.set(0, 0.215, BOWL_Z);
  toilet.add(bowlWater);

  // lunette ovale
  const seat = new THREE.Mesh(new THREE.ExtrudeGeometry(ellipseShape(0.215, 0.305, 0.14, 0.215), { depth: 0.03, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2, curveSegments: 28 }), mSeat);
  seat.rotation.x = -Math.PI / 2;
  seat.position.set(0, 0.412, BOWL_Z - 0.01);
  toilet.add(seat);

  // abattant relevé, appuyé contre le réservoir
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.44, BOWL_Z + 0.295);
  lidPivot.rotation.x = 1.5;
  toilet.add(lidPivot);
  const lid = new THREE.Mesh(new THREE.ExtrudeGeometry(ellipseShape(0.205, 0.295), { depth: 0.022, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 2, curveSegments: 28 }), mSeat);
  lid.rotation.x = -Math.PI / 2;
  lid.position.set(0, 0, -0.295);
  lidPivot.add(lid);

  // réservoir à coins arrondis + couvercle + bouton + manette
  const tank = rrBox(0.46, 0.44, 0.2, 0.06, mPorc);
  tank.position.set(0, 0.62, -0.12);
  toilet.add(tank);
  const tankLid = rrBox(0.5, 0.24, 0.035, 0.05, mPorc);
  tankLid.rotation.x = -Math.PI / 2;
  tankLid.position.set(0, 0.855, -0.12);
  toilet.add(tankLid);
  cyl(0.024, 0.024, 0.022, 12, mChrome, 0, 0.88, -0.12, toilet);
  const lever = cyl(0.011, 0.011, 0.07, 8, mChrome, -0.17, 0.77, -0.235, toilet);
  lever.rotation.z = Math.PI / 2;
  sph(0.018, mChrome, -0.2, 0.77, -0.235, toilet);

  // arrivée d'eau + vanne d'arrêt sur le mur
  cyl(0.011, 0.011, 0.34, 8, mChrome, -0.15, 0.2, -0.02, toilet);
  cyl(0.018, 0.018, 0.05, 8, mChrome, -0.15, 0.37, -0.02, toilet);

  // un peu de sang séché sur la face avant du réservoir
  box(0.03, 0.22, 0.008, mBlood, -0.1, 0.62, -0.226, toilet);
  box(0.018, 0.12, 0.008, mBlood, 0.08, 0.66, -0.226, toilet);

  // ==========================================
  // LAVABO + ROBINET (eau rouge) + MIROIR
  // ==========================================

  const sinkX = X1 - 0.34;
  cyl(0.08, 0.1, 0.8, 12, mPorc, sinkX, 0.4, DZ);
  cyl(0.38, 0.22, 0.16, 22, mPorc, sinkX, 0.88, DZ);
  box(0.05, 0.2, 0.95, mPorc, X1 - 0.03, 1.08, DZ);

  // robinet : bec courbé + deux manettes (cliquables)
  const sinkParts = [];
  function sinkPart(mesh) { mesh.userData.kind = 'sinktap'; sinkParts.push(mesh); return mesh; }
  sinkPart(box(0.28, 0.035, 0.035, mChrome, X1 - 0.19, 1.16, DZ));
  sinkPart(cyl(0.018, 0.018, 0.1, 8, mChrome, X1 - 0.33, 1.11, DZ));
  sinkPart(box(0.06, 0.07, 0.07, mChrome, X1 - 0.07, 1.14, DZ));
  [-1, 1].forEach(function(s) {
    sinkPart(cyl(0.012, 0.012, 0.07, 8, mChrome, X1 - 0.09, 1.1, DZ + s * 0.2));
    const k = sinkPart(cyl(0.016, 0.016, 0.1, 8, mChrome, X1 - 0.09, 1.17, DZ + s * 0.2));
    k.rotation.x = Math.PI / 2;
  });
  // eau du lavabo
  const SINK_MIN = 0.905, SINK_MAX = 0.955;
  let sinkLevel = SINK_MIN, sinkFlow = false;
  const sinkWater = new THREE.Mesh(new THREE.CircleGeometry(0.3, 24), waterMat);
  sinkWater.rotation.x = -Math.PI / 2;
  sinkWater.position.set(sinkX, SINK_MIN, DZ);
  sinkWater.visible = false;
  root.add(sinkWater);
  const sinkStream = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 1, 8), streamMat);
  sinkStream.visible = false;
  root.add(sinkStream);

  // cadre du miroir
  const mFrame = new THREE.MeshLambertMaterial({ color: 0x6f5a2c });
  box(0.07, 0.1, 1.15, mFrame, X1 - 0.035, 1.85 + 0.7, DZ);
  box(0.07, 0.1, 1.15, mFrame, X1 - 0.035, 1.85 - 0.7, DZ);
  box(0.07, 1.3, 0.1, mFrame, X1 - 0.035, 1.85, DZ - 0.525);
  box(0.07, 1.3, 0.1, mFrame, X1 - 0.035, 1.85, DZ + 0.525);

  // verre : buée qui revient, phrases, fissures, silhouette
  const MW = 512, MH = 700;
  const mc = mkCanvas(MW, MH), mg = mc.getContext('2d');
  const mirrorTex = new THREE.CanvasTexture(mc);
  const mirror = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.3), new THREE.MeshBasicMaterial({ map: mirrorTex }));
  mirror.position.set(X1 - 0.03, 1.85, DZ);
  mirror.rotation.y = -Math.PI / 2;
  mirror.userData.kind = 'mirror';
  root.add(mirror);

  const MESSAGES = ['tu es toujours là ?', 'ce n’est pas ton sang', 'ouvre la porte', 'elle te regarde', 'reste encore un peu', 'regarde derrière toi', 'tu as oublié'];
  let msgIdx = 0;
  const wipes = [];
  let fog = 1;
  const mr = rng(97);
  const specks = [];
  for (let i = 0; i < 60; i++) specks.push([mr() * MW, mr() * MH, 1 + mr() * 3]);
  const cracks = [];
  [[MW * 0.78, 0], [MW * 0.18, MH]].forEach(function(st) {
    for (let k = 0; k < 3; k++) {
      const pts = [[st[0], st[1]]];
      let x = st[0], y = st[1];
      for (let j = 0; j < 7; j++) { x += (mr() - 0.5) * 90; y += (st[1] === 0 ? 1 : -1) * (30 + mr() * 70); pts.push([x, y]); }
      cracks.push(pts);
    }
  });

  function drawMirror(t) {
    const g = mg;
    const gr = g.createLinearGradient(0, 0, 0, MH);
    gr.addColorStop(0, '#6d7a72'); gr.addColorStop(1, '#2d3834');
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = gr; g.fillRect(0, 0, MW, MH);
    g.fillStyle = 'rgba(20,16,10,0.45)'; g.fillRect(0, MH * 0.55, MW, MH * 0.45);
    const lg = g.createRadialGradient(MW / 2 + Math.sin(t * 0.6) * 6, 120, 0, MW / 2, 120, 150);
    lg.addColorStop(0, 'rgba(255,230,170,0.4)'); lg.addColorStop(1, 'rgba(255,230,170,0)');
    g.fillStyle = lg; g.fillRect(0, 0, MW, 300);
    const sx = MW * 0.5 + 100 + Math.sin(t * 0.3) * 12;
    g.fillStyle = 'rgba(8,6,6,0.65)';
    g.beginPath(); g.arc(sx, 300, 44, 0, 6.283); g.fill();
    g.beginPath(); g.ellipse(sx, 460, 80, 150, 0, 0, 6.283); g.fill();
    g.fillStyle = 'rgba(235,230,205,0.5)';
    g.beginPath(); g.arc(sx - 15, 296, 3, 0, 6.283); g.arc(sx + 15, 296, 3, 0, 6.283); g.fill();
    specks.forEach(function(sp) {
      g.fillStyle = 'rgba(15,12,8,0.5)';
      g.beginPath(); g.arc(sp[0], sp[1], sp[2], 0, 6.283); g.fill();
    });
    g.fillStyle = 'rgba(200,205,195,' + (0.62 * fog) + ')';
    g.fillRect(0, 0, MW, MH);
    g.globalCompositeOperation = 'destination-out';
    wipes.forEach(function(w) {
      const wg = g.createRadialGradient(w[0], w[1], 0, w[0], w[1], 90);
      wg.addColorStop(0, 'rgba(0,0,0,0.9)'); wg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = wg; g.fillRect(w[0] - 90, w[1] - 90, 180, 180);
    });
    g.globalCompositeOperation = 'source-over';
    g.font = '44px "Brush Script MT", "Segoe Script", cursive';
    g.textAlign = 'center';
    g.fillStyle = 'rgba(110,8,12,' + (0.55 + 0.25 * Math.sin(t * 1.3)) + ')';
    g.fillText(MESSAGES[msgIdx % MESSAGES.length], MW / 2, 560);
    g.strokeStyle = 'rgba(235,235,225,0.55)'; g.lineWidth = 1.5;
    cracks.forEach(function(pts) {
      g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
      g.stroke();
    });
    g.strokeStyle = 'rgba(30,22,10,0.8)'; g.lineWidth = 14; g.strokeRect(0, 0, MW, MH);
    mirrorTex.needsUpdate = true;
  }
  drawMirror(0);

  // néon au-dessus du miroir
  const tubeMat = new THREE.MeshBasicMaterial({ color: 0xe6f0d8 });
  box(0.1, 0.06, 1.1, tubeMat, X1 - 0.12, 2.78, DZ);
  box(0.12, 0.03, 1.2, mDark, X1 - 0.12, 2.83, DZ);

  // ampoule nue au plafond
  const bulbX = X0 + 5.2;
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe2a8 });
  cyl(0.005, 0.005, 0.7, 4, mDark, bulbX, H - 0.35, DZ);
  cyl(0.03, 0.03, 0.07, 8, mDark, bulbX, H - 0.72, DZ);
  sph(0.07, bulbMat, bulbX, H - 0.8, DZ);

  const bulbLight = new THREE.PointLight(0xffd9a0, 1.0, 13);
  bulbLight.position.set(bulbX, H - 0.9, DZ);
  root.add(bulbLight);
  const tubeLight = new THREE.PointLight(0xcfe6c0, 0.6, 9);
  tubeLight.position.set(X1 - 0.7, 2.7, DZ);
  root.add(tubeLight);

  // ==========================================
  // POUSSIÈRE EN SUSPENSION
  // ==========================================

  const N = 90;
  const dust = new Float32Array(N * 3);
  const dr = rng(5);
  for (let i = 0; i < N; i++) {
    dust[i * 3] = X0 + 0.4 + dr() * (W - 0.8);
    dust[i * 3 + 1] = 0.3 + dr() * (H - 0.6);
    dust[i * 3 + 2] = Z0 + 0.4 + dr() * (D - 0.8);
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dust, 3));
  root.add(new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xd8d0b8, size: 0.035, transparent: true, opacity: 0.5, depthWrite: false })));

  // ==========================================
  // CUTTERS MIGNONS : groupés au même endroit (vers X 11.22, Z -13.24), on clique dessus pour les prendre
  // ==========================================
  // L'objet « cutter » est défini dans engine/items.js (moteur commun de tous les objets).
  // Posés UNE SEULE FOIS par le moteur : après, le jeu se souvient de là où chacun est (ramassé ou jeté).
  // Pour les remettre : BadTherapist.store.set('placed:bathroom-cutters-v5', false) puis recharger.
  const CX = X1 - 1.78, CZ = Z1 - 0.99;
  const CUTTER_SPOTS = [[0, 0], [0.45, 0.15], [-0.4, 0.2], [0.12, -0.4], [-0.32, -0.33]].map(function(o) { return [CX + o[0], CZ + o[1]]; });
  if (window.BadTherapist && window.BadTherapist.whenItems) {
    window.BadTherapist.whenItems(function(items) {
      // Si la salle de bain a changé de côté, on remet les cutters à leur place (sinon ils restent derrière un mur)
      const KEY = 'bathroom-cutters-v5', side = LEFT ? 'left' : 'right';
      const store = window.BadTherapist.store;
      if (store && store.get('bathroom-cutters-side', null) !== side) {
        store.set('placed:' + KEY, false);
        store.set('bathroom-cutters-side', side);
      }
      items.placeOnce(KEY, 'cutter',
        CUTTER_SPOTS.map(function(s) { const p = flip(s[0], s[1]); return [p.x, p.z]; }), { floorY: 0, clean: true });
    });
  }

  // ==========================================
  // COLLISIONS
  // ==========================================

  if (physics) {
    const addCollider = function(c) {
      if (LEFT) {
        const a = flip(c.x1, c.z1), b = flip(c.x0, c.z0);
        c.x0 = a.x; c.z0 = a.z; c.x1 = b.x; c.z1 = b.z;
      }
      physics.add(c);
    };
    addCollider({ x0: X1, x1: X1 + 0.6, z0: Z0 - 0.6, z1: Z1 + 0.6, level: level });
    addCollider({ x0: X0, x1: X1 + 0.6, z0: Z0 - 0.6, z1: Z0, level: level });
    addCollider({ x0: X0, x1: X1 + 0.6, z0: Z1, z1: Z1 + 0.6, level: level });
    addCollider({ x0: tubX - TL / 2, x1: tubX + TL / 2, z0: Z0, z1: tubZ + TW / 2 + 0.04, level: level });
    addCollider({ x0: toiletX - 0.3, x1: toiletX + 0.3, z0: Z1 - 0.9, z1: Z1, level: level });   // (toilettes : ~0.8 m de profondeur)
    addCollider({ x0: sinkX - 0.42, x1: X1, z0: DZ - 0.42, z1: DZ + 0.42, level: level });
    doorCollider = { x0: DX - 0.15, x1: DX + 0.15, z0: DZ - DOOR_W / 2, z1: DZ + DOOR_W / 2, level: level, active: function() { return !BT.bathDoorOpen; } };
    addCollider(doorCollider);
  }

  // ==========================================
  // S'ASSEOIR DANS LA BAIGNOIRE / SE LEVER
  // ==========================================

  let sitting = false, seatT = 0, standY = 1.7;
  const seatFrom = { x: 0, y: 0, z: 0 };
  const SEAT = { x: tubX + 0.1, z: tubZ };
  const SEAT_EYE = 0.95;                  // hauteur des yeux au-dessus du sol quand on est assis dedans

  const standBtn = document.createElement('button');
  standBtn.textContent = 'Stand up';
  standBtn.style.cssText = 'position:fixed;left:50%;bottom:34px;transform:translateX(-50%);z-index:20;display:none;' +
    'padding:12px 30px;font:600 16px system-ui,sans-serif;color:#eee;background:rgba(20,20,26,0.88);' +
    'border:1px solid rgba(255,255,255,0.25);border-radius:12px;cursor:pointer;';
  document.body.appendChild(standBtn);

  function sit() {
    if (!camera || sitting) return;
    standY = camera.position.y;
    seatFrom.x = camera.position.x; seatFrom.y = camera.position.y; seatFrom.z = camera.position.z;
    sitting = true;
    seatT = 0;
    standBtn.style.display = 'block';
  }
  function standUp() {
    if (!sitting) return;
    sitting = false;
    standBtn.style.display = 'none';
    const out = flip(tubX - 0.2, tubZ + TW / 2 + 0.8);
    camera.position.set(out.x, standY, out.z);
  }
  standBtn.addEventListener('click', function(e) { e.stopPropagation(); standUp(); });
  standBtn.addEventListener('mousedown', function(e) { e.stopPropagation(); });
  window.addEventListener('keydown', function(e) {
    if (sitting && (e.code === 'KeyE' || e.code === 'Space')) { e.preventDefault(); standUp(); }
  });

  function holdSeat() {
    if (!sitting || !camera) return;
    const e = seatT * seatT * (3 - 2 * seatT);
    const baseY = standY - 1.7;
    const seat = flip(SEAT.x, SEAT.z);
    camera.position.x = seatFrom.x + (seat.x - seatFrom.x) * e;
    camera.position.z = seatFrom.z + (seat.z - seatFrom.z) * e;
    camera.position.y = seatFrom.y + ((baseY + SEAT_EYE) - seatFrom.y) * e;
  }

  // ==========================================
  // INTERACTION (clics)
  // ==========================================

  const ray = new THREE.Raycaster();
  ray.far = 3.2;
  const mouse = new THREE.Vector2();
  const nTmp = new THREE.Vector3();
  function pick(ev) {
    if (!camera || !canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const cx = (ev.clientX !== undefined && !document.pointerLockElement) ? ev.clientX : rect.left + rect.width / 2;
    const cy = (ev.clientY !== undefined && !document.pointerLockElement) ? ev.clientY : rect.top + rect.height / 2;
    mouse.set(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
    ray.setFromCamera(mouse, camera);
    const list = [mirror, ring, tubFloor].concat(doorPivot.children, tapParts, sinkParts, plugParts);
    if (tubWater.visible) list.push(tubWater);
    const hits = ray.intersectObjects(list, false);
    return hits.length ? hits[0] : null;
  }
  function onClick(ev) {
    if (sitting) return;
    const hit = pick(ev);
    if (!hit) return;
    let kind = hit.object.userData.kind;

    // un clic sur la face INTÉRIEURE de la paroi compte comme « dans la baignoire »
    if (kind === 'tubwall' && hit.face) {
      nTmp.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
      const center = flip(tubX, tubZ);
      const toCx = center.x - hit.point.x, toCz = center.z - hit.point.z;
      if (Math.abs(nTmp.y) < 0.9 && (nTmp.x * toCx + nTmp.z * toCz) > 0) kind = 'tubin';
    }

    if (kind === 'door') {
      BT.bathDoorOpen = !BT.bathDoorOpen;
      doorTarget = BT.bathDoorOpen ? 1 : 0;
      if (doorCollider) doorCollider.active = !BT.bathDoorOpen;
    } else if (kind === 'mirror') {
      const p = mirror.worldToLocal(hit.point.clone());
      wipes.push([(p.x / 0.95 + 0.5) * MW, (0.5 - p.y / 1.3) * MH]);
      if (wipes.length > 8) wipes.shift();
      msgIdx++;
      fog = 1;
    } else if (kind === 'tap') {
      tubFlow = !tubFlow;
      if (tubFlow && tubLevel >= TUB_MAX) tubFlow = false;
    } else if (kind === 'plug') {
      if (tubLevel > TUB_MIN + 0.01) tubDrain = !tubDrain;
    } else if (kind === 'sinktap') {
      sinkFlow = !sinkFlow;
    } else if (kind === 'tubin') {
      sit();
    }
  }
  if (canvas) canvas.addEventListener('click', onClick);

  // ==========================================
  // VIGNETTE DE TENSION (rouge sombre, monte quand on reste dedans)
  // ==========================================

  const veil = document.createElement('div');
  veil.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:5;opacity:0;transition:opacity .4s;' +
    'background:radial-gradient(ellipse at center, rgba(0,0,0,0) 45%, rgba(50,0,0,0.75) 100%);';
  document.body.appendChild(veil);
  let tension = 0;

  function inside() {
    if (!camera) return false;
    const l = flip(camera.position.x, camera.position.z);
    const p = { x: l.x, y: camera.position.y, z: l.z };
    return p.x > X0 + 0.2 && p.x < X1 && p.z > Z0 && p.z < Z1 && p.y < H + 1;
  }

  // ==========================================
  // UPDATE
  // ==========================================

  let clock = 0, mirrorTimer = 0;
  return {
    root: root,
    isSitting: function() { return sitting; },
    holdSeat: holdSeat,
    standUp: standUp,
    update: function(dt) {
      dt = Math.min(dt || 0.016, 0.1);
      clock += dt;

      // porte
      if (doorT !== doorTarget) {
        const step = dt * 2.2;
        doorT = doorT < doorTarget ? Math.min(doorTarget, doorT + step) : Math.max(doorTarget, doorT - step);
        applyDoor();
      }

      // s'installer dans la baignoire (glissement doux)
      if (sitting) {
        if (seatT < 1) seatT = Math.min(1, seatT + dt / 0.9);
        holdSeat();
      }

      // ampoule qui vacille, néon qui grésille
      const fl = (Math.sin(clock * 11) * Math.sin(clock * 5.3) > 0.82) ? 0.35 : 1;
      bulbLight.intensity = 0.95 * fl * (0.94 + 0.06 * Math.sin(clock * 3));
      bulbMat.color.setHex(fl < 1 ? 0x8a6a40 : 0xffe2a8);
      const buzz = (Math.sin(clock * 23) * Math.sin(clock * 7.1) > 0.9);
      tubeLight.intensity = buzz ? 0.15 : 0.6;
      tubeMat.color.setHex(buzz ? 0x5a6a58 : 0xe6f0d8);

      // ─── eau de la baignoire ───
      if (tubFlow) {
        tubLevel = Math.min(TUB_MAX, tubLevel + dt * 0.04);
        if (tubLevel >= TUB_MAX) tubFlow = false;     // pleine : le robinet se ferme
      }
      if (tubDrain) {
        tubLevel = Math.max(TUB_MIN, tubLevel - dt * 0.06);
        if (tubLevel <= TUB_MIN) tubDrain = false;
      }
      tubWater.visible = tubLevel > TUB_MIN + 0.005;
      tubWater.position.y = tubLevel;
      waterMat.opacity = 0.86 + 0.04 * Math.sin(clock * 2);

      // jet de la douche
      if (tubFlow) {
        const top = 2.0, bottom = tubWater.visible ? tubLevel : TUB_MIN;
        stream.visible = true;
        stream.position.set(showerX, (top + bottom) / 2, Z0 + 0.4);
        stream.scale.set(1, top - bottom, 1);
        drip.visible = false;
      } else {
        stream.visible = false;
        // goutte de sang séché qui tombe de la pomme
        const dp = (clock * 0.35) % 1;
        drip.position.y = 2.0 - dp * dp * 1.65;
        drip.visible = dp < 0.97 && !tubWater.visible;
      }

      // ─── eau du lavabo ───
      if (sinkFlow) sinkLevel = Math.min(SINK_MAX, sinkLevel + dt * 0.012);
      else sinkLevel = Math.max(SINK_MIN, sinkLevel - dt * 0.008);
      sinkWater.visible = sinkFlow || sinkLevel > SINK_MIN + 0.002;
      sinkWater.position.y = sinkLevel;
      if (sinkFlow) {
        const top = 1.1, bottom = sinkWater.visible ? sinkLevel : 0.96;
        sinkStream.visible = true;
        sinkStream.position.set(X1 - 0.33, (top + bottom) / 2, DZ);
        sinkStream.scale.set(1, top - bottom, 1);
        fog = Math.min(1, fog + dt * 0.12);           // la vapeur remonte sur le miroir
      } else {
        sinkStream.visible = false;
      }

      // poussière
      for (let i = 0; i < N; i++) {
        dust[i * 3 + 1] += dt * 0.03;
        dust[i * 3] += Math.sin(clock * 0.3 + i) * dt * 0.02;
        if (dust[i * 3 + 1] > H - 0.2) dust[i * 3 + 1] = 0.3;
      }
      dustGeo.attributes.position.needsUpdate = true;

      // miroir : la buée revient, redessin ~8 fois par seconde
      fog = Math.min(1, fog + dt * 0.03);
      mirrorTimer += dt;
      if (mirrorTimer > 0.12) { mirrorTimer = 0; drawMirror(clock); }

      // tension
      if (inside()) tension = Math.min(1, tension + dt * 0.025);
      else tension = Math.max(0, tension - dt * 0.15);
      veil.style.opacity = String(tension * 0.85);
    }
  };
}
