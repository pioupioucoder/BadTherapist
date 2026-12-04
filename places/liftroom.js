import * as THREE from 'three';

// ==========================================
// BAD THERAPIST — SALLE ASCENSEUR + CAGE D'ESCALIER (liftroom.js)
// ==========================================
// Derrière une porte interactive du couloir (mur droit), une pièce avec :
//   - l'ascenseur (mur du fond de la pièce, construit par elevator.js)
//   - un passage vers la cage d'escalier : escalier en zigzag du rez-de-chaussée (étage 0)
//     jusqu'à l'étage 8, avec un palier par étage. Les étages sans pièce (1-5, 7, 8) ont une porte fermée.
//
// Utilisation (apartment.js) :
//   const lift = buildLiftRoom(scene, { camera, canvas, physics, level: 6, wallH, wallMaterial,
//                x0: -3, x1: 3, z0: -34, z1: -26, doorX: 0, stairDoorZ: -33.25,   // z1 = mur du fond du couloir
//                floorH: 3.15, baseFloor: 6, bottomFloor: 0, topFloor: 8 });
//   lift.update(dt);
//   lift.stairSurface(x, z, baseYactuelle) -> hauteur du sol dans l'escalier, ou null si on n'y est pas

export function buildLiftRoom(scene, o) {

  const camera = o.camera;
  const canvas = o.canvas;
  const physics = o.physics;
  const LV = o.level === undefined ? 6 : o.level;
  const H = o.wallH || 3.6;
  const FLOOR_H = o.floorH || 3.15;
  const BASE = o.baseFloor === undefined ? 6 : o.baseFloor;
  const BOTTOM = o.bottomFloor === undefined ? 0 : o.bottomFloor;
  const TOP = o.topFloor === undefined ? 8 : o.topFloor;
  const X0 = o.x0, X1 = o.x1, Z0 = o.z0, Z1 = o.z1;      // la pièce (étage de la chambre)
  const DOORX = o.doorX === undefined ? (X0 + X1) / 2 : o.doorX;   // porte du couloir : dans le mur sud (z = Z1), à ce x
  const SDZ = o.stairDoorZ;                                 // passage vers l'escalier (mur x = X1)
  const wallMat = o.wallMaterial || new THREE.MeshLambertMaterial({ color: 0x8a857c });

  function floorY(n) { return (n - BASE) * FLOOR_H; }
  function label(n) { return n === 0 ? 'G' : String(n); }

  // ---------- géométrie de la cage ----------
  const SW = 3.2;                       // largeur intérieure
  const SX0 = X1, SX1 = X1 + SW;
  const COL = 1.5;                      // largeur d'une volée
  const AX0 = SX0, AX1 = SX0 + COL;     // colonne A : on MONTE (en allant vers +z)
  const BX0 = SX1 - COL, BX1 = SX1;     // colonne B : on DESCEND (en allant vers +z)
  const NSTEP = 9, RUN = 0.3;
  const RISE = FLOOR_H / (2 * NSTEP);   // 0.175
  const ZN = Z0 + 1.5;                  // début des volées (fin du palier d'arrivée)
  const ZF = ZN + NSTEP * RUN;          // fin des volées (début du palier du bas de volée)
  const ZS = ZF + 1.3;                  // mur sud de la cage
  const YB = floorY(BOTTOM);
  const YT = floorY(TOP) + 3.3;         // plafond de la cage
  const DOOR_W = 1.2, DOOR_H = 2.3;

  let baseNow = floorY(LV);             // hauteur des pieds du joueur (mise à jour par stairSurface)

  // Hauteur du sol à (x, z) pour un joueur dont les pieds sont à curBase.
  // On prend la surface la plus haute qui n'est pas plus de 0.45 m au-dessus des pieds (marche franchissable).
  function stairSurface(x, z, curBase) {
    baseNow = curBase;
    if (x < SX0 - 0.05 || x > SX1 + 0.05 || z < Z0 || z > ZS) return null;
    const lim = curBase + 0.45;
    let best = null;
    function consider(y) { if (y <= lim && (best === null || y > best)) best = y; }
    for (let k = BOTTOM; k <= TOP; k++) {
      const y = floorY(k);
      if (z < ZN) {
        consider(y);                                            // palier d'arrivée de l'étage k
      } else if (k < TOP) {
        if (z < ZF) {
          let i = Math.floor((z - ZN) / RUN); if (i > NSTEP - 1) i = NSTEP - 1;
          if (x <= AX1) consider(y + (i + 1) * RISE);           // volée montante
          else if (x >= BX0) consider(y + FLOOR_H - (i + 1) * RISE);   // volée descendante
        } else {
          consider(y + FLOOR_H / 2);                            // palier intermédiaire
        }
      }
    }
    return best;
  }

  // ---------- outils ----------
  function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function tex(c, rx, ry) {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx || 1, ry || 1);
    return t;
  }
  const root = new THREE.Group();
  scene.add(root);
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
  function label3d(text, w, h, bg, fg, font) {
    const c = mk(128, 64), g = c.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, 128, 64);
    g.strokeStyle = fg; g.lineWidth = 3; g.strokeRect(3, 3, 122, 58);
    g.fillStyle = fg; g.font = font || 'bold 34px monospace';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 64, 34);
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c) }));
  }

  // ---------- matériaux ----------
  const concreteC = mk(256, 256);
  (function() {
    const g = concreteC.getContext('2d');
    g.fillStyle = '#7d7b76'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      const v = 95 + Math.random() * 50;
      g.fillStyle = 'rgba(' + v + ',' + v + ',' + (v - 4) + ',0.35)';
      g.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
    }
    g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = 2; g.strokeRect(0, 0, 256, 256);
  })();
  function concrete(rx, ry, color) {
    return new THREE.MeshLambertMaterial({ map: tex(concreteC, rx, ry), color: color || 0xb4b0a8, emissive: 0x1a1814 });
  }
  const mStep = concrete(1, 1, 0xa6a29a);
  const mWallS = function(w, h) { return concrete(Math.max(1, w / 2), Math.max(1, h / 2), 0xaaa69e); };
  const mDark = new THREE.MeshLambertMaterial({ color: 0x2f3236 });
  const mMetal = new THREE.MeshLambertMaterial({ color: 0x777c82 });
  const mDoorS = new THREE.MeshLambertMaterial({ color: 0x4d5a52, emissive: 0x0c100e });
  const mBulb = new THREE.MeshBasicMaterial({ color: 0xfff0d4 });

  // ==========================================
  // PIÈCE (étage de la chambre)
  // ==========================================
  const zMid = (Z0 + Z1) / 2, xMid = (X0 + X1) / 2;
  const floorC = mk(128, 128);
  (function() {
    const g = floorC.getContext('2d');
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      g.fillStyle = (r + c) % 2 ? '#3d3f3a' : '#4a4c46'; g.fillRect(c * 32, r * 32, 32, 32);
    }
    g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1; g.strokeRect(0, 0, 128, 128);
  })();
  plane(X1 - X0, Z1 - Z0, new THREE.MeshLambertMaterial({ map: tex(floorC, (X1 - X0) / 1.2, (Z1 - Z0) / 1.2), color: 0xcfcfcf }),
    xMid, -0.01, zMid, -Math.PI / 2, 0);
  plane(X1 - X0, Z1 - Z0, new THREE.MeshLambertMaterial({ color: 0x6d6a64 }), xMid, H, zMid, Math.PI / 2, 0);
  // mur sud (face visible côté pièce, -z) : c'est le mur du fond du couloir, percé pour la porte
  (function() {
    const a = DOORX - 0.625, b = DOORX + 0.625, dh = 2.35;
    plane(a - X0, H, wallMat, (X0 + a) / 2, H / 2, Z1, 0, Math.PI);
    plane(X1 - b, H, wallMat, (b + X1) / 2, H / 2, Z1, 0, Math.PI);
    plane(1.25, H - dh, wallMat, DOORX, dh + (H - dh) / 2, Z1, 0, Math.PI);
  })();
  // mur ouest (face +x)
  plane(Z1 - Z0, H, wallMat, X0, H / 2, zMid, 0, Math.PI / 2);
  // mur est (face -x) percé pour le passage de l'escalier
  (function() {
    const a = SDZ - DOOR_W / 2, b = SDZ + DOOR_W / 2;
    plane(a - Z0, H, wallMat, X1, H / 2, (Z0 + a) / 2, 0, -Math.PI / 2);
    plane(Z1 - b, H, wallMat, X1, H / 2, (b + Z1) / 2, 0, -Math.PI / 2);
    plane(DOOR_W, H - DOOR_H, wallMat, X1, DOOR_H + (H - DOOR_H) / 2, SDZ, 0, -Math.PI / 2);
    box(0.1, DOOR_H, 0.08, mDark, X1 - 0.05, DOOR_H / 2, a - 0.04);
    box(0.1, DOOR_H, 0.08, mDark, X1 - 0.05, DOOR_H / 2, b + 0.04);
    box(0.1, 0.08, DOOR_W + 0.16, mDark, X1 - 0.05, DOOR_H + 0.04, SDZ);
    const sg = label3d('STAIRS', 0.7, 0.26, '#1c5a34', '#f2f2f2', 'bold 26px monospace');
    sg.rotation.y = -Math.PI / 2;
    sg.position.set(X1 - 0.03, DOOR_H + 0.38, SDZ);
    root.add(sg);
  })();
  // plinthes
  box(0.05, 0.12, Z1 - Z0, mDark, X0 + 0.03, 0.06, zMid);
  box(X1 - X0, 0.12, 0.05, mDark, xMid, 0.06, Z0 + 0.03);

  // petit banc contre le mur ouest, pour que la pièce ne soit pas vide
  box(0.45, 0.06, 1.6, new THREE.MeshLambertMaterial({ color: 0x5a4632 }), X0 + 0.35, 0.46, Z1 - 1.6);
  box(0.4, 0.44, 0.06, mDark, X0 + 0.35, 0.22, Z1 - 0.9);
  box(0.4, 0.44, 0.06, mDark, X0 + 0.35, 0.22, Z1 - 2.3);

  // éclairage
  [Z0 + 2.2, Z1 - 2.2].forEach(function(z) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.35), mBulb);
    p.rotation.x = Math.PI / 2;
    p.position.set(xMid, H - 0.01, z);
    root.add(p);
  });
  const roomLight = new THREE.PointLight(0xffe6c4, 0.6, 11);
  roomLight.position.set(xMid, H - 0.4, zMid);
  root.add(roomLight);

  // ---------- PORTE DU COULOIR (interactive) ----------
  const doorGroup = new THREE.Group();
  root.add(doorGroup);
  const mFrame = new THREE.MeshLambertMaterial({ color: 0x3a2e24 });
  const mLeaf = new THREE.MeshLambertMaterial({ color: 0x4a5560 });
  const DW = 1.25, DH = 2.35;
  // chambranle (côté couloir, devant le mur)
  box(0.1, DH, 0.12, mFrame, DOORX - DW / 2 - 0.05, DH / 2, Z1 + 0.02, doorGroup);
  box(0.1, DH, 0.12, mFrame, DOORX + DW / 2 + 0.05, DH / 2, Z1 + 0.02, doorGroup);
  box(DW + 0.2, 0.1, 0.12, mFrame, DOORX, DH + 0.05, Z1 + 0.02, doorGroup);
  // plaque au-dessus de la porte (visible depuis le couloir)
  const plate = label3d('ELEVATOR / STAIRS', 1.05, 0.2, '#22262b', '#e8e8e8', 'bold 15px monospace');
  plate.position.set(DOORX, DH + 0.3, Z1 + 0.03);
  root.add(plate);
  // vantail articulé sur le bord gauche, s'ouvre vers l'intérieur de la pièce (-z)
  const hinge = new THREE.Group();
  hinge.position.set(DOORX - DW / 2, 0, Z1);
  root.add(hinge);
  const leaf = new THREE.Group();
  leaf.position.set(DW / 2, DH / 2, 0);
  hinge.add(leaf);
  box(DW - 0.02, DH - 0.03, 0.06, mLeaf, 0, 0, 0, leaf);
  box(DW - 0.3, DH - 0.4, 0.02, new THREE.MeshLambertMaterial({ color: 0x59656f }), 0, 0, 0.04, leaf);
  box(DW - 0.3, DH - 0.4, 0.02, new THREE.MeshLambertMaterial({ color: 0x59656f }), 0, 0, -0.04, leaf);
  const mHandle = new THREE.MeshLambertMaterial({ color: 0xc9a54a });
  box(0.16, 0.04, 0.04, mHandle, DW / 2 - 0.15, -0.05, 0.08, leaf);
  box(0.16, 0.04, 0.04, mHandle, DW / 2 - 0.15, -0.05, -0.08, leaf);

  let doorT = 0, doorTarget = 0;
  const OPEN_ANGLE = 1.75;

  const raycaster = new THREE.Raycaster();
  const mouse = new THREE.Vector2();
  function pickDoor(ev) {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((ev.clientX - r.left) / r.width) * 2 - 1;
    mouse.y = -((ev.clientY - r.top) / r.height) * 2 + 1;
    raycaster.setFromCamera(mouse, camera);
    const hits = raycaster.intersectObject(leaf, true);
    return (hits.length && hits[0].distance < 3.4) ? hits[0] : null;
  }
  canvas.addEventListener('mousemove', function(ev) { if (pickDoor(ev)) canvas.style.cursor = 'pointer'; });
  canvas.addEventListener('click', function(ev) { if (pickDoor(ev)) doorTarget = doorTarget ? 0 : 1; });

  // ==========================================
  // CAGE D'ESCALIER
  // ==========================================
  const SH = YT - YB, SYC = (YT + YB) / 2;
  const zC = (Z0 + ZS) / 2, zLen = ZS - Z0, xC = (SX0 + SX1) / 2;

  // sol du bas, plafond du haut
  plane(SW, zLen, concrete(SW / 1.5, zLen / 1.5, 0x8f8b84), xC, YB - 0.01, zC, -Math.PI / 2, 0);
  plane(SW, zLen, new THREE.MeshLambertMaterial({ color: 0x5f5c57 }), xC, YT, zC, Math.PI / 2, 0);
  // murs nord / sud / est
  plane(SW, SH, mWallS(SW, SH), xC, SYC, Z0, 0, 0);
  plane(SW, SH, mWallS(SW, SH), xC, SYC, ZS, 0, Math.PI);
  plane(zLen, SH, mWallS(zLen, SH), SX1, SYC, zC, 0, -Math.PI / 2);
  // mur ouest (face +x) : percé aux étages BOTTOM et BASE (les passages vers le hall et vers la pièce)
  (function() {
    const a = SDZ - DOOR_W / 2, b = SDZ + DOOR_W / 2;
    const m = mWallS(zLen, SH);
    plane(a - Z0, SH, m, SX0, SYC, (Z0 + a) / 2, 0, Math.PI / 2);          // bande nord
    plane(ZS - b, SH, m, SX0, SYC, (b + ZS) / 2, 0, Math.PI / 2);          // bande sud
    // colonne du passage : pleine sauf entre les seuils des étages ouverts
    const open = [BOTTOM, LV].map(floorY).sort(function(p, q) { return p - q; });
    let y0 = YB;
    open.forEach(function(oy) {
      if (oy - y0 > 0.01) plane(DOOR_W, oy - y0, m, SX0, (y0 + oy) / 2, SDZ, 0, Math.PI / 2);
      y0 = oy + DOOR_H;
    });
    if (YT - y0 > 0.01) plane(DOOR_W, YT - y0, m, SX0, (y0 + YT) / 2, SDZ, 0, Math.PI / 2);
  })();
  // noyau central (séparation entre les deux volées)
  box(CORE_W(), SH, ZF - ZN, concrete(1, SH / 2, 0x9c9890), (AX1 + BX0) / 2, SYC, (ZN + ZF) / 2);
  function CORE_W() { return BX0 - AX1; }

  // marches : un profil en escalier extrudé par volée
  function flightGeom(up) {
    const sh = new THREE.Shape();
    const T = 0.4;
    if (up) {
      sh.moveTo(0, RISE - T);
      for (let i = 0; i < NSTEP; i++) { sh.lineTo(i * RUN, (i + 1) * RISE); sh.lineTo((i + 1) * RUN, (i + 1) * RISE); }
      sh.lineTo(NSTEP * RUN, NSTEP * RISE - T);
    } else {
      sh.moveTo(0, -RISE - T);
      sh.lineTo(0, -RISE);
      for (let i = 0; i < NSTEP; i++) { sh.lineTo(i * RUN, -(i + 1) * RISE); sh.lineTo((i + 1) * RUN, -(i + 1) * RISE); }
      sh.lineTo(NSTEP * RUN, -NSTEP * RISE - T);
    }
    sh.closePath();
    return new THREE.ExtrudeGeometry(sh, { depth: COL, bevelEnabled: false });
  }
  const geoUp = flightGeom(true), geoDown = flightGeom(false);

  // pierre grise, un peu lumineuse
  for (let k = BOTTOM; k < TOP; k++) {
    const y = floorY(k);
    // volée montante : colonne A (extrusion vers -x depuis x = AX1)
    const up = new THREE.Mesh(geoUp, mStep);
    up.rotation.y = -Math.PI / 2;
    up.position.set(AX1, y, ZN);
    root.add(up);
    // volée descendante : colonne B
    const dn = new THREE.Mesh(geoDown, mStep);
    dn.rotation.y = -Math.PI / 2;
    dn.position.set(BX1, y + FLOOR_H, ZN);
    root.add(dn);
    // palier intermédiaire (côté sud)
    box(SW, 0.4, ZS - ZF, mStep, xC, y + FLOOR_H / 2 - 0.2, (ZF + ZS) / 2);
  }
  // paliers d'arrivée (côté nord) à chaque étage
  for (let k = BOTTOM; k <= TOP; k++) {
    if (k === BOTTOM) continue;     // le sol du bas est déjà là
    box(SW, 0.4, ZN - Z0, mStep, xC, floorY(k) - 0.2, (Z0 + ZN) / 2);
  }

  // ampoules à chaque étage (visuel) + 3 vraies lumières seulement
  for (let k = BOTTOM; k <= TOP; k++) {
    box(0.32, 0.08, 0.32, mBulb, xC, floorY(k) + 2.85, Z0 + 0.75);
    if (k < TOP) box(0.32, 0.08, 0.32, mBulb, xC, floorY(k) + FLOOR_H / 2 + 2.85, ZF + 0.65);
  }
  [BOTTOM, BASE, TOP].forEach(function(k) {
    const l = new THREE.PointLight(0xffe2b8, 0.7, 13);
    l.position.set(xC, floorY(k) + 2.7, (ZN + ZF) / 2);
    root.add(l);
  });

  // numéros d'étage + portes fermées (aux étages sans pièce)
  for (let k = BOTTOM; k <= TOP; k++) {
    const y = floorY(k);
    const n = label3d(label(k), 0.32, 0.2, '#1d2024', '#ff9a3c', 'bold 40px monospace');
    n.rotation.y = Math.PI / 2;
    n.position.set(SX0 + 0.02, y + 2.35, ZN + 0.55);
    root.add(n);
    if (k !== BOTTOM && k !== LV) {
      const dz = SDZ;
      box(0.06, DOOR_H, DOOR_W, mDoorS, SX0 + 0.03, y + DOOR_H / 2, dz);
      box(0.08, DOOR_H + 0.08, 0.08, mDark, SX0 + 0.04, y + DOOR_H / 2, dz - DOOR_W / 2 - 0.04);
      box(0.08, DOOR_H + 0.08, 0.08, mDark, SX0 + 0.04, y + DOOR_H / 2, dz + DOOR_W / 2 + 0.04);
      box(0.08, 0.08, DOOR_W + 0.16, mDark, SX0 + 0.04, y + DOOR_H + 0.04, dz);
      box(0.04, 0.04, 0.2, new THREE.MeshLambertMaterial({ color: 0xb8b8b8 }), SX0 + 0.08, y + 1.0, dz + 0.4);
    }
  }

  // ==========================================
  // COLLISIONS
  // ==========================================
  function atExit() {
    return Math.abs(baseNow - floorY(BOTTOM)) < 0.6 || Math.abs(baseNow - floorY(LV)) < 0.6;
  }
  if (physics) {
    // La pièce (niveau du couloir) : mur ouest, mur est côté pièce (z de ZS à Z1), porte du couloir
    physics.add({ x0: X0 - 0.6, x1: X0, z0: Z0 - 0.6, z1: Z1, level: LV });
    physics.add({ x0: X1 - 0.05, x1: X1 + 0.05, z0: ZS, z1: Z1, level: LV });
    physics.add({
      x0: DOORX - 0.625, x1: DOORX + 0.625, z0: Z1 - 0.1, z1: Z1 + 0.1, level: LV,
      active: function() { return doorT < 0.3; }
    });
    // La cage (valable à tous les étages)
    physics.add({ x0: SX0, x1: SX1 + 0.6, z0: Z0 - 0.6, z1: Z0 });
    physics.add({ x0: SX1, x1: SX1 + 0.6, z0: Z0 - 0.6, z1: ZS + 0.6 });
    physics.add({ x0: SX0, x1: SX1 + 0.6, z0: ZS, z1: ZS + 0.6 });
    // mur ouest : bande nord, bande sud, et le passage (fermé sauf aux étages ouverts)
    physics.add({ x0: SX0 - 0.05, x1: SX0 + 0.05, z0: Z0, z1: SDZ - DOOR_W / 2 });
    physics.add({ x0: SX0 - 0.05, x1: SX0 + 0.05, z0: SDZ + DOOR_W / 2, z1: ZS });
    physics.add({
      x0: SX0 - 0.05, x1: SX0 + 0.05, z0: SDZ - DOOR_W / 2, z1: SDZ + DOOR_W / 2,
      active: function() { return !atExit(); }
    });
    // noyau central
    physics.add({ x0: AX1, x1: BX0, z0: ZN, z1: ZF });
    // en haut : on ne tombe pas dans la volée montante qui n'existe plus au dernier étage
    physics.add({
      x0: AX0, x1: AX1, z0: ZN, z1: ZF,
      active: function() { return baseNow > floorY(TOP) - 0.5; }
    });
    // en bas : le vide sous la volée descendante et sous le palier
    physics.add({
      x0: BX0, x1: BX1, z0: ZN, z1: ZS,
      active: function() { return baseNow < floorY(BOTTOM) + 0.5; }
    });
    physics.add({
      x0: SX0, x1: SX1, z0: ZF, z1: ZS,
      active: function() { return baseNow < floorY(BOTTOM) + 0.5; }
    });
  }

  // ==========================================
  // UPDATE
  // ==========================================
  function update(dt) {
    if (doorT < doorTarget) doorT = Math.min(doorTarget, doorT + dt / 0.8);
    else if (doorT > doorTarget) doorT = Math.max(doorTarget, doorT - dt / 0.8);
    const e = doorT * doorT * (3 - 2 * doorT);
    hinge.rotation.y = OPEN_ANGLE * e;
  }

  return {
    update: update,
    stairSurface: stairSurface,
    root: root,
    bounds: { x0: X0, x1: X1, z0: Z0, z1: Z1, sx1: SX1, zs: ZS, yBottom: YB, yTop: YT },
    isInside: function(x, z) { return x > X0 && x < X1 && z > Z0 && z < Z1; },
    isInStairs: function(x, z) { return x >= SX0 - 0.05 && x <= SX1 + 0.05 && z >= Z0 && z <= ZS; },
    door: {
      isOpen: function() { return doorT > 0.6; },
      setOpen: function(v) { doorTarget = v ? 1 : 0; }
    }
  };
}
