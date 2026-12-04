import * as THREE from 'three';

// ==========================================
// BAD THERAPIST — HALL D'ASCENSEUR MODERNE + ESCALIER AUTOUR DE L'ASCENSEUR (liftroom.js)
// ==========================================
// Vu depuis la porte du couloir, face à l'ascenseur :
//   - à GAUCHE de l'ascenseur : la volée qui MONTE
//   - à DROITE de l'ascenseur : la volée qui DESCEND
//   - les deux se rejoignent sur un palier intermédiaire DERRIÈRE la gaine
// Étages 0 à 8. Fenêtres à gauche et à droite.
//
//   lift.update(dt);
//   lift.stairSurface(x, z, baseYactuelle) -> hauteur du sol, ou null si on n'y est pas
//   lift.wallMaterial                      -> à donner à elevator.addLanding

export function buildLiftRoom(scene, o) {

  const camera = o.camera;
  const canvas = o.canvas;
  const physics = o.physics;
  const LV = o.level === undefined ? 6 : o.level;
  const FLOOR_H = o.floorH || 3.15;
  const BASE = o.baseFloor === undefined ? 6 : o.baseFloor;
  const BOTTOM = o.bottomFloor === undefined ? 0 : o.bottomFloor;
  const TOP = o.topFloor === undefined ? 8 : o.topFloor;
  const X0 = o.x0, X1 = o.x1, Z0 = o.z0, Z1 = o.z1;     // Z0 = mur de l'ascenseur, Z1 = mur du fond du couloir
  const CX = (X0 + X1) / 2;
  const DOORX = o.doorX === undefined ? CX : o.doorX;

  const H = FLOOR_H - 0.21;                // plafond (sous la dalle de l'étage au-dessus)
  const SHX = 1.7;                         // demi-largeur de la gaine d'ascenseur
  const NSTEP = 9, RUN = 0.3;
  const RISE = FLOOR_H / (2 * NSTEP);
  const ZN = Z0 - 0.2;                     // début des volées
  const ZE = ZN - NSTEP * RUN;             // fin des volées
  const ZSH = Z0 - 3.25;                   // arrière de la gaine
  const ZB = Z0 - 4.8;                     // mur arrière de la cage
  const LD = 2.0;                          // profondeur des paliers devant l'ascenseur (autres étages)
  const COLW = (X1 - CX) - SHX;            // largeur d'une volée

  function floorY(n) { return (n - BASE) * FLOOR_H; }
  const YB = floorY(BOTTOM);
  const YT = floorY(TOP) + H;

  let baseNow = floorY(LV);

  function stairSurface(x, z, curBase) {
    baseNow = curBase;
    if (x < X0 - 0.05 || x > X1 + 0.05 || z < ZB || z > Z0 + LD) return null;
    const side = Math.abs(x - CX) >= SHX;
    if (!side && z < Z0 && z > ZSH) return null;               // intérieur de la gaine
    const lim = curBase + 0.45;
    let best = null;
    function consider(y) { if (y <= lim && (best === null || y > best)) best = y; }
    for (let k = BOTTOM; k <= TOP; k++) {
      const y = floorY(k);
      if (z >= ZN) {
        consider(y);                                           // palier d'étage
      } else if (z >= ZE) {
        const i = Math.min(NSTEP - 1, Math.floor((ZN - z) / RUN));
        if (x < CX) { if (k < TOP) consider(y + (i + 1) * RISE); }        // gauche : monte
        else if (k > BOTTOM) consider(y - (i + 1) * RISE);                // droite : descend
      } else if (k < TOP) {
        consider(y + FLOOR_H / 2);                             // palier derrière la gaine
      }
    }
    return best;
  }

  // ---------- outils ----------
  const root = new THREE.Group();
  scene.add(root);
  function box(w, h, d, mat, x, y, z, parent) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    (parent || root).add(m);
    return m;
  }
  function plane(w, h, mat, x, y, z, rx, ry) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z);
    if (rx) m.rotation.x = rx;
    if (ry) m.rotation.y = ry;
    root.add(m);
    return m;
  }
  function canvasTex(w, h, fn, rx, ry) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    fn(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx || 1, ry || 1);
    t.anisotropy = 4;
    return t;
  }
  function lambert(color, emissive, map) {
    const p = { color: color, emissive: emissive || 0x000000 };
    if (map) p.map = map;
    return new THREE.MeshLambertMaterial(p);
  }

  // ---------- matériaux ----------
  const mWall = lambert(0xe8e4dc, 0x2a2926);
  const mCeil = lambert(0xf2f0ec, 0x33322f);
  const mBlack = lambert(0x1d1f22, 0x050505);
  const mSteel = lambert(0xaeb4ba, 0x14161a);
  const mStone = lambert(0xcbc7bf, 0x1c1b19);
  const mShaft = lambert(0x3a3e44, 0x0c0d0f);
  const mLed = new THREE.MeshBasicMaterial({ color: 0xffe6bd });
  const mGlass = new THREE.MeshLambertMaterial({ color: 0xbfe3ee, transparent: true, opacity: 0.2, depthWrite: false });
  const woodTex = canvasTex(256, 64, function(g, w, h) {
    g.fillStyle = '#9a6b43'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      g.fillStyle = 'rgba(' + (Math.random() < 0.5 ? '60,35,18' : '190,145,100') + ',0.25)';
      g.fillRect(Math.random() * w, Math.random() * h, 30 + Math.random() * 90, 1 + Math.random() * 2);
    }
  });
  const mWood = lambert(0xffffff, 0x1a120a, woodTex);
  const tileTex = canvasTex(256, 256, function(g) {
    g.fillStyle = '#b9b6b0'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 500; i++) {
      g.fillStyle = 'rgba(255,255,255,' + Math.random() * 0.18 + ')';
      g.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 5, 2);
    }
    g.strokeStyle = '#8d8a85'; g.lineWidth = 2; g.strokeRect(0, 0, 256, 256);
  }, (X1 - X0) / 1.2, (Z1 - Z0) / 1.2);
  const mTile = lambert(0xffffff, 0x151514, tileTex);

  // vitres : l'image du dehors en temps réel est posée dessus par livewindow.js
  const mView = new THREE.MeshBasicMaterial({ color: 0x8fa3bd });
  const windows = [];

  // fenêtre sur un mur latéral ; dir = +1 mur gauche, -1 mur droit
  function windowOn(dir, z, y, w, h) {
    const x = dir > 0 ? X0 : X1;
    windows.push(plane(w, h, mView, x + dir * 0.012, y, z, 0, dir * Math.PI / 2));
    const fx = x + dir * 0.03;
    box(0.06, 0.07, w + 0.14, mBlack, fx, y + h / 2, z);
    box(0.14, 0.07, w + 0.14, mWood, x + dir * 0.07, y - h / 2, z);
    [-w / 2, -w / 6, w / 6, w / 2].forEach(function(dz) { box(0.06, h, 0.05, mBlack, fx, y, z + dz); });
  }

  // ==========================================
  // HALL (étage de la chambre)
  // ==========================================
  const zMid = (Z0 + Z1) / 2;
  plane(X1 - X0, Z1 - Z0, mTile, CX, -0.01, zMid, -Math.PI / 2);
  plane(X1 - X0, Z1 - Z0, mCeil, CX, H, zMid, Math.PI / 2);
  plane(Z1 - Z0, H, mWall, X0, H / 2, zMid, 0, Math.PI / 2);
  plane(Z1 - Z0, H, mWall, X1, H / 2, zMid, 0, -Math.PI / 2);
  (function() {
    const a = DOORX - 0.625, b = DOORX + 0.625, dh = 2.35;
    plane(a - X0, H, mWall, (X0 + a) / 2, H / 2, Z1, 0, Math.PI);
    plane(X1 - b, H, mWall, (b + X1) / 2, H / 2, Z1, 0, Math.PI);
    plane(1.25, H - dh, mWall, DOORX, dh + (H - dh) / 2, Z1, 0, Math.PI);
  })();

  // fenêtres : deux à gauche, deux à droite
  [Z0 + 2.4, Z0 + 5.6].forEach(function(z) {
    windowOn(1, z, 1.45, 2.3, 2.0);
    windowOn(-1, z, 1.45, 2.3, 2.0);
  });

  // lignes LED au plafond, plinthes lumineuses
  [-1, 1].forEach(function(s) {
    box(0.08, 0.02, Z1 - Z0 - 0.6, mLed, CX + s * 1.6, H - 0.012, zMid);
    box(0.03, 0.03, Z1 - Z0, mLed, CX + s * ((X1 - X0) / 2 - 0.016), 0.04, zMid);
  });
  // claustra bois de chaque côté de la porte du couloir
  [-1, 1].forEach(function(s) {
    for (let i = 0; i < 9; i++) box(0.08, H, 0.05, mWood, DOORX + s * (0.85 + i * 0.22), H / 2, Z1 - 0.03);
  });

  // banquettes entre les fenêtres + plantes dans les coins
  const mSeat = lambert(0x2f4a4a, 0x081010);
  const mLeafGreen = lambert(0x3f7a45, 0x0c1a0d);
  [-1, 1].forEach(function(s) {
    const x = CX + s * ((X1 - X0) / 2 - 0.25);
    box(0.4, 0.14, 1.0, mSeat, x, 0.45, Z0 + 4.0);
    box(0.34, 0.38, 0.06, mBlack, x, 0.19, Z0 + 3.6);
    box(0.34, 0.38, 0.06, mBlack, x, 0.19, Z0 + 4.4);
    const px = CX + s * ((X1 - X0) / 2 - 0.35), pz = Z1 - 0.45;
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.45, 14), mBlack);
    pot.position.set(px, 0.22, pz); root.add(pot);
    for (let i = 0; i < 7; i++) {
      const leafBall = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), mLeafGreen);
      leafBall.scale.set(0.7, 1.7, 0.7);
      leafBall.position.set(px + Math.cos(i * 0.9) * 0.1, 0.65 + (i % 3) * 0.16, pz + Math.sin(i * 0.9) * 0.1);
      root.add(leafBall);
    }
  });

  const roomLight = new THREE.PointLight(0xfff0dc, 0.45, 10);
  roomLight.position.set(CX, H - 0.3, zMid);
  root.add(roomLight);

  // ---------- PORTE DU COULOIR (interactive, sans texte) ----------
  const DW = 1.25, DH = 2.35;
  box(0.1, DH, 0.12, mBlack, DOORX - DW / 2 - 0.05, DH / 2, Z1 + 0.02);
  box(0.1, DH, 0.12, mBlack, DOORX + DW / 2 + 0.05, DH / 2, Z1 + 0.02);
  box(DW + 0.2, 0.1, 0.12, mBlack, DOORX, DH + 0.05, Z1 + 0.02);
  const hinge = new THREE.Group();
  hinge.position.set(DOORX - DW / 2, 0, Z1);
  root.add(hinge);
  const leaf = new THREE.Group();
  leaf.position.set(DW / 2, DH / 2, 0);
  hinge.add(leaf);
  box(DW - 0.02, DH - 0.03, 0.06, mWood, 0, 0, 0, leaf);
  box(0.18, DH - 0.5, 0.075, mGlass, 0.12, 0, 0, leaf);
  box(0.04, 0.7, 0.04, mSteel, DW / 2 - 0.14, -0.05, 0.07, leaf);
  box(0.04, 0.7, 0.04, mSteel, DW / 2 - 0.14, -0.05, -0.07, leaf);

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
  // CAGE D'ESCALIER AUTOUR DE L'ASCENSEUR
  // ==========================================
  const SH = YT - YB, SYC = (YT + YB) / 2;
  const W = X1 - X0;

  // murs extérieurs, sol du bas, plafond du haut
  plane(Z0 - ZB, SH, mWall, X0, SYC, (ZB + Z0) / 2, 0, Math.PI / 2);
  plane(Z0 - ZB, SH, mWall, X1, SYC, (ZB + Z0) / 2, 0, -Math.PI / 2);
  plane(W, SH, mWall, CX, SYC, ZB, 0, 0);
  plane(W, Z0 - ZB, mStone, CX, YB - 0.012, (ZB + Z0) / 2, -Math.PI / 2);
  plane(W, Z0 + LD - ZB, mCeil, CX, YT, (ZB + Z0 + LD) / 2, Math.PI / 2);

  // gaine d'ascenseur habillée (panneaux sombres + lignes de lumière)
  [-1, 1].forEach(function(s) {
    box(0.04, SH, Z0 - ZSH, mShaft, CX + s * (SHX - 0.02), SYC, (ZSH + Z0) / 2);
    box(0.02, SH, 0.04, mLed, CX + s * (SHX + 0.005), SYC, ZSH + 0.06);
  });
  box(SHX * 2, SH, 0.04, mShaft, CX, SYC, ZSH + 0.02);

  function flightGeom(dir) {                       // dir = +1 monte, -1 descend (en s'éloignant du hall)
    const sh = new THREE.Shape();
    const T = 0.24;
    sh.moveTo(0, dir > 0 ? -T : -T - RISE);
    for (let i = 0; i < NSTEP; i++) {
      sh.lineTo(i * RUN, dir * (i + 1) * RISE);
      sh.lineTo((i + 1) * RUN, dir * (i + 1) * RISE);
    }
    sh.lineTo(NSTEP * RUN, dir * NSTEP * RISE - T - (dir > 0 ? RISE : 0));
    sh.closePath();
    return new THREE.ExtrudeGeometry(sh, { depth: COLW, bevelEnabled: false });
  }
  const geoUp = flightGeom(1), geoDown = flightGeom(-1);

  // une volée : marches pierre, dessus bois, nez lumineux, garde-corps vitré côté gaine
  function flight(dir, y) {
    const left = dir > 0;
    const x0 = left ? X0 : CX + SHX;
    const m = new THREE.Mesh(left ? geoUp : geoDown, mStone);
    m.rotation.y = Math.PI / 2;                    // x local -> -z, extrusion -> +x
    m.position.set(x0, y, ZN);
    root.add(m);
    for (let i = 0; i < NSTEP; i++) {
      const top = y + dir * (i + 1) * RISE;
      const zc = ZN - (i + 0.5) * RUN;
      box(COLW - 0.04, 0.03, RUN, mWood, x0 + COLW / 2, top + 0.004, zc);
      box(COLW - 0.2, 0.012, 0.02, mLed, x0 + COLW / 2, top - 0.03, zc + (dir > 0 ? RUN / 2 + 0.006 : -RUN / 2 - 0.006));
    }
    const len = Math.hypot(NSTEP * RUN, NSTEP * RISE);
    const ang = Math.atan2(dir * NSTEP * RISE, NSTEP * RUN);
    const gx = left ? CX - SHX - 0.07 : CX + SHX + 0.07;
    const midY = y + dir * NSTEP * RISE / 2, midZ = (ZN + ZE) / 2;
    box(0.025, 0.8, len, mGlass, gx, midY + 0.55, midZ).rotation.x = ang;
    box(0.06, 0.05, len, mBlack, gx, midY + 1.0, midZ).rotation.x = ang;
  }

  for (let k = BOTTOM; k <= TOP; k++) {
    const y = floorY(k);
    if (k < TOP) {
      flight(1, y);                                // à gauche : monte vers le palier arrière
      const mid = y + FLOOR_H / 2;                 // palier derrière la gaine
      box(W, 0.2, ZSH - ZB, mStone, CX, mid - 0.1, (ZB + ZSH) / 2);
      [-1, 1].forEach(function(s) {
        box(COLW, 0.2, ZE - ZSH, mStone, CX + s * (SHX + COLW / 2), mid - 0.1, (ZSH + ZE) / 2);
      });
      windowOn(1, (ZB + ZSH) / 2, mid + 1.4, 1.3, 1.9);
      windowOn(-1, (ZB + ZSH) / 2, mid + 1.4, 1.3, 1.9);
      box(1.8, 0.04, 0.03, mLed, CX, mid + 2.3, ZB + 0.02);
    }
    if (k > BOTTOM) {
      flight(-1, y);                               // à droite : descend
      [-1, 1].forEach(function(s) {                // seuil des volées
        box(COLW, 0.2, Z0 - ZN, mStone, CX + s * (SHX + COLW / 2), y - 0.1, (ZN + Z0) / 2);
      });
    }

    // paliers devant l'ascenseur
    if (k > BOTTOM) box(W, 0.18, LD, mStone, CX, y - (k === LV ? 0.11 : 0.09), Z0 + LD / 2);
    if (k !== BOTTOM && k !== LV) {                // autres étages : ascenseur et porte fermés
      box(SHX * 2, H, 0.04, mWall, CX, y + H / 2, Z0 + 0.02);
      box(1.5, 2.3, 0.03, mSteel, CX, y + 1.15, Z0 + 0.05);
      box(0.015, 2.3, 0.035, mBlack, CX, y + 1.15, Z0 + 0.052);
      plane(LD, H, mWall, X0, y + H / 2, Z0 + LD / 2, 0, Math.PI / 2);
      plane(LD, H, mWall, X1, y + H / 2, Z0 + LD / 2, 0, -Math.PI / 2);
      plane(W, H, mWall, CX, y + H / 2, Z0 + LD, 0, Math.PI);
      box(1.1, 2.25, 0.06, mWood, CX, y + 1.125, Z0 + LD - 0.04);
      box(0.04, 0.5, 0.04, mSteel, CX + 0.4, y + 1.1, Z0 + LD - 0.09);
      windowOn(1, Z0 + LD / 2, y + 1.45, 1.4, 1.8);
      windowOn(-1, Z0 + LD / 2, y + 1.45, 1.4, 1.8);
    }
  }
  // dernier étage : garde-corps devant le vide, à gauche
  box(COLW, 0.95, 0.03, mGlass, X0 + COLW / 2, floorY(TOP) + 0.48, ZN);
  box(COLW, 0.05, 0.06, mBlack, X0 + COLW / 2, floorY(TOP) + 0.98, ZN);
  // rez-de-chaussée : le côté droit (pas de sous-sol) est fermé
  box(COLW, H, 0.06, mWood, CX + SHX + COLW / 2, YB + H / 2, Z0 - 0.03);

  [BOTTOM, BASE, TOP].forEach(function(k) {
    const l = new THREE.PointLight(0xfff0dc, 0.5, 12);
    l.position.set(CX, floorY(k) + 2.5, ZB + 0.8);
    root.add(l);
  });

  // ==========================================
  // COLLISIONS
  // ==========================================
  function atExit() {
    return Math.abs(baseNow - floorY(BOTTOM)) < 0.6 || Math.abs(baseNow - floorY(LV)) < 0.6;
  }
  function atBottom() { return baseNow < floorY(BOTTOM) + 0.5; }
  function atTop() { return baseNow > floorY(TOP) - 0.5; }
  if (physics) {
    // hall : murs latéraux et porte du couloir
    physics.add({ x0: X0 - 0.6, x1: X0, z0: Z0 + LD, z1: Z1, level: LV });
    physics.add({ x0: X1, x1: X1 + 0.6, z0: Z0 + LD, z1: Z1, level: LV });
    physics.add({ x0: DOORX - 0.625, x1: DOORX + 0.625, z0: Z1 - 0.1, z1: Z1 + 0.1, level: LV,
      active: function() { return doorT < 0.3; } });
    [-1, 1].forEach(function(s) {                 // banquettes
      const x = CX + s * ((X1 - X0) / 2 - 0.25);
      physics.add({ x0: x - 0.2, x1: x + 0.2, z0: Z0 + 3.5, z1: Z0 + 4.5, level: LV });
    });
    // cage et paliers (valables à tous les étages)
    physics.add({ x0: X0 - 0.6, x1: X0, z0: ZB - 0.6, z1: Z0 + LD });
    physics.add({ x0: X1, x1: X1 + 0.6, z0: ZB - 0.6, z1: Z0 + LD });
    physics.add({ x0: X0 - 0.6, x1: X1 + 0.6, z0: ZB - 0.6, z1: ZB });
    [-1, 1].forEach(function(s) {                 // flancs de la gaine
      const x = CX + s * (SHX - 0.02);
      physics.add({ x0: x - 0.04, x1: x + 0.04, z0: ZSH, z1: Z0 });
    });
    physics.add({ x0: CX - SHX, x1: CX + SHX, z0: ZSH, z1: ZSH + 0.06 });
    // autres étages : ascenseur fermé et mur du palier
    physics.add({ x0: CX - SHX, x1: CX + SHX, z0: Z0 - 0.05, z1: Z0 + 0.07,
      active: function() { return !atExit(); } });
    physics.add({ x0: X0, x1: X1, z0: Z0 + LD, z1: Z0 + LD + 0.1,
      active: function() { return !atExit(); } });
    // pas de descente au rez-de-chaussée, pas de montée au dernier étage
    physics.add({ x0: CX + SHX, x1: X1, z0: ZE, z1: Z0, active: atBottom });
    physics.add({ x0: X0, x1: CX - SHX, z0: ZE, z1: ZN, active: atTop });
  }

  function update(dt) {
    if (doorT < doorTarget) doorT = Math.min(doorTarget, doorT + dt / 0.8);
    else if (doorT > doorTarget) doorT = Math.max(doorTarget, doorT - dt / 0.8);
    hinge.rotation.y = OPEN_ANGLE * doorT * doorT * (3 - 2 * doorT);
  }

  return {
    update: update,
    stairSurface: stairSurface,
    root: root,
    wallMaterial: mWall,
    windows: windows,
    wallH: H,
    landingWidth: SHX * 2,
    bounds: { x0: X0, x1: X1, z0: Z0, z1: Z1, zBack: ZB, yBottom: YB, yTop: YT, landingZ: Z0 + LD },
    isInside: function(x, z) { return x > X0 && x < X1 && z > Z0 && z < Z1; },
    isInStairs: function(x, z) { return x >= X0 && x <= X1 && z >= ZB && z < Z0; },
    door: {
      isOpen: function() { return doorT > 0.6; },
      isAjar: function() { return doorT > 0.02; },
      setOpen: function(v) { doorTarget = v ? 1 : 0; }
    }
  };
}
