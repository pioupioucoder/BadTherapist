import * as THREE from 'three';

// ==========================================
// BAD THERAPIST — SALLE D'ASCENSEUR + ESCALIER AUTOUR DE L'ASCENSEUR (liftroom.js)
// VERSION « TOUT EN DUR » POUR TESTER LA LOGIQUE
// ==========================================
// Ici RIEN n'est calculé à partir des options d'apartment.js : toutes les dimensions et toutes les hauteurs d'étage
// sont écrites en dur juste en dessous (bloc « VALEURS FIGÉES »). apartment.js peut continuer à passer ses options :
// si elles ne correspondent pas à ces valeurs, un avertissement s'affiche dans la console (rien n'est modifié en silence).
//
// Les 9 étages (0 à 8) ont CHACUN leur salle d'ascenseur (sas), exactement de la même taille (6 m x 8 m) :
//   étage 0  (G)  : sas = hall du rez-de-chaussée (construit par rdc.js)
//   étage 1       : sas FANTÔME  - bleu,   banc               (l'étage n'existe pas encore : l'ascenseur s'y arrête, mais la porte de sortie reste fermée)
//   étage 2       : sas FANTÔME  - vert,   plante
//   étage 3       : sas FANTÔME  - ambre,  extincteur
//   étage 4       : sas FANTÔME  - violet, boîtes aux lettres
//   étage 5       : sas FANTÔME  - rouge,  portemanteau
//   étage 6       : sas = hall de la chambre (porte du couloir)
//   étage 7       : sas avec VRAIE porte vers l'étage des chambres rêve (floor7.js), porte rose pastel
//   étage 8       : sas avec ouverture vers le TOIT (rooftop.js), panneau vert « ROOF ACCESS »
// Chaque sas fantôme porte son numéro en grand (mur du fond + deux murs latéraux), sa couleur de murs / de moquette /
// de lisérés lumineux et son objet : on sait toujours à quel étage on est.
// Pour transformer un étage fantôme en vrai étage plus tard : on remplace son appel sasGhost(k) tout en bas du fichier.
//
// Montée / descente (inchangées dans leur principe) : dos à l'ascenseur, la volée de GAUCHE monte, celle de DROITE descend,
// elles se rejoignent sur un demi-palier derrière la gaine. On peut ainsi aller du rez-de-chaussée (0) au toit (8) et inversement.
//
//   lift.update(dt);
//   lift.stairSurface(x, z, baseYactuelle) -> hauteur du sol, ou null si on n'y est pas
//   lift.wallMaterial                      -> à donner à elevator.addLanding (étages 0, 6, 7, 8)
//   lift.floorWall(k)                      -> idem pour les étages 1 à 5 (mur de la couleur de l'étage)
//   lift.floors                            -> table des 9 étages { k, y, kind, label }
//
// NB : tout texte visible dans le jeu est en anglais.

export function buildLiftRoom(scene, o) {

  const camera = o.camera;
  const canvas = o.canvas;
  const physics = o.physics;

  // ==========================================
  // VALEURS FIGÉES (en dur)
  // ==========================================
  const LV = 6;                                   // étage du couloir / de la chambre (niveau physique du hall)
  const BOTTOM = 0, TOP = 8;                      // rez-de-chaussée et toit
  const FLOOR_H = 3.15;
  // Hauteur du sol de chaque étage (index = numéro d'étage). Étage 6 = 0.
  const FLOOR_Y = [-18.9, -15.75, -12.6, -9.45, -6.3, -3.15, 0, 3.15, 6.3];
  const X0 = -3, X1 = 3;                          // murs gauche / droit
  const Z0 = -34;                                 // mur de l'ascenseur
  const Z1 = -26;                                 // mur du fond du couloir (étage 6)
  const CX = 0;                                   // axe de l'ascenseur
  const DOORX = 0;                                // porte du couloir
  const SIGNS = o.floorSigns !== false;           // numéros d'étage sur les murs de la cage
  const ROOF_DOOR_W = 1.5, ROOF_DOOR_H = 2.3;     // ouverture vers le toit (rooftop.js y place la porte)
  const DW = 1.25, DH = 2.35;                     // porte (couloir étage 6, sas étage 7)

  const H = 2.94;                                 // hauteur sous plafond (sous la dalle de l'étage au-dessus)
  const SHX = 1.7;                                // demi-largeur de la gaine d'ascenseur
  const NSTEP = 9, RUN = 0.3, RISE = 0.175;       // 9 marches par volée, 0,175 m de haut chacune (2 volées = 3,15 m)
  const ZN = -34.2;                               // début des volées
  const ZE = -36.9;                               // fin des volées
  const ZSH = -37.25;                             // arrière de la gaine
  const ZB = -38.8;                               // mur arrière de la cage
  const LD = 8;                                   // profondeur du sas devant l'ascenseur, IDENTIQUE à chaque étage
  const COLW = 1.3;                               // largeur d'une volée
  const W = 6;                                    // largeur de la cage (X1 - X0)

  // Vérification : on prévient si apartment.js demande autre chose que ces valeurs figées
  (function() {
    const bad = [];
    if (o.x0 !== undefined && o.x0 !== X0) bad.push('x0');
    if (o.x1 !== undefined && o.x1 !== X1) bad.push('x1');
    if (o.z0 !== undefined && o.z0 !== Z0) bad.push('z0');
    if (o.z1 !== undefined && o.z1 !== Z1) bad.push('z1');
    if (o.floorH !== undefined && o.floorH !== FLOOR_H) bad.push('floorH');
    if (o.baseFloor !== undefined && o.baseFloor !== 6) bad.push('baseFloor');
    if (o.level !== undefined && o.level !== LV) bad.push('level');
    if (bad.length) console.warn('[liftroom] valeurs figées différentes de celles passées par apartment.js :', bad.join(', '));
  })();

  function floorY(n) { return FLOOR_Y[n]; }       // simple lecture dans la table
  const YB = FLOOR_Y[0];                          // sol du rez-de-chaussée
  const YT = 9.24;                                // plafond du dernier étage (6.3 + 2.94)
  const SH = YT - YB, SYC = (YT + YB) / 2;

  let baseNow = FLOOR_Y[LV];

  function stairSurface(x, z, curBase) {
    baseNow = curBase;
    if (x < X0 - 0.05 || x > X1 + 0.05 || z < ZB || z > Z0 + LD) return null;
    const side = Math.abs(x - CX) >= SHX;
    if (!side && z < Z0 && z > ZSH) return null;               // intérieur de la gaine
    // On garde la surface la plus PROCHE de la hauteur actuelle du joueur (jamais de saut vers un autre étage).
    let best = null, bestD = Infinity;
    function consider(y) { const d = Math.abs(y - curBase); if (d < bestD) { bestD = d; best = y; } }
    for (let k = BOTTOM; k <= TOP; k++) {
      const y = FLOOR_Y[k];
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
    return (best !== null && bestD < 1.5) ? best : null;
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
  function cyl(rt, rb, h, mat, x, y, z) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 14), mat);
    m.position.set(x, y, z);
    root.add(m);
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
  // Ambiance sombre et feutrée, comme les chambres : murs gris-brun, bois foncé, pierre sombre, lumière chaude et douce.
  const mWall = lambert(0x6a645d, 0x0f0e0c);
  const mCeil = lambert(0x4a4641, 0x0b0a09);
  const mBlack = lambert(0x17181a, 0x030303);
  const mSteel = lambert(0x6d7378, 0x0a0b0c);
  const mStone = lambert(0x504c47, 0x0a0908);
  const mShaft = lambert(0x24272b, 0x050506);
  const mLed = new THREE.MeshBasicMaterial({ color: 0x9c7648 });     // lignes de lumière : ambre doux, pas blanc
  const mGlass = new THREE.MeshLambertMaterial({ color: 0xbfe3ee, transparent: true, opacity: 0.2, depthWrite: false });
  const woodTex = canvasTex(256, 64, function(g, w, h) {
    g.fillStyle = '#5b3f2a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      g.fillStyle = 'rgba(' + (Math.random() < 0.5 ? '30,18,10' : '120,86,58') + ',0.25)';
      g.fillRect(Math.random() * w, Math.random() * h, 30 + Math.random() * 90, 1 + Math.random() * 2);
    }
  });
  const mWood = lambert(0xffffff, 0x0b0705, woodTex);
  const tileTex = canvasTex(256, 256, function(g) {
    g.fillStyle = '#403d39'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 500; i++) {
      g.fillStyle = 'rgba(255,255,255,' + Math.random() * 0.06 + ')';
      g.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 5, 2);
    }
    g.strokeStyle = '#242220'; g.lineWidth = 2; g.strokeRect(0, 0, 256, 256);
  }, 5, 6.667);                                   // (X1 - X0) / 1.2 et (Z1 - Z0) / 1.2, figés
  const mTile = lambert(0xffffff, 0x080807, tileTex);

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
  // HALL (étage 6, celui de la chambre)
  // ==========================================
  const zMid = -30;                               // milieu du hall (Z0 + Z1) / 2
  plane(W, 8, mTile, CX, -0.01, zMid, -Math.PI / 2);
  plane(W, 8, mCeil, CX, H, zMid, Math.PI / 2);
  plane(8, H, mWall, X0, H / 2, zMid, 0, Math.PI / 2);
  plane(8, H, mWall, X1, H / 2, zMid, 0, -Math.PI / 2);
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
    box(0.08, 0.02, 7.4, mLed, CX + s * 1.6, H - 0.012, zMid);
    box(0.03, 0.03, 8, mLed, CX + s * 2.984, 0.04, zMid);
  });
  // claustra bois de chaque côté de la porte du couloir
  [-1, 1].forEach(function(s) {
    for (let i = 0; i < 9; i++) box(0.08, H, 0.05, mWood, DOORX + s * (0.85 + i * 0.22), H / 2, Z1 - 0.03);
  });

  // banquettes entre les fenêtres + plantes dans les coins
  const mSeat = lambert(0x2a3d3d, 0x050909);
  const mLeafGreen = lambert(0x2f5a35, 0x060d07);
  function plant(px, py, pz) {                    // pot + feuillage
    cyl(0.2, 0.15, 0.45, mBlack, px, py + 0.22, pz);
    for (let i = 0; i < 7; i++) {
      const leafBall = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), mLeafGreen);
      leafBall.scale.set(0.7, 1.7, 0.7);
      leafBall.position.set(px + Math.cos(i * 0.9) * 0.1, py + 0.65 + (i % 3) * 0.16, pz + Math.sin(i * 0.9) * 0.1);
      root.add(leafBall);
    }
  }
  [-1, 1].forEach(function(s) {
    const x = CX + s * 2.75;
    box(0.4, 0.14, 1.0, mSeat, x, 0.45, Z0 + 4.0);
    box(0.34, 0.38, 0.06, mBlack, x, 0.19, Z0 + 3.6);
    box(0.34, 0.38, 0.06, mBlack, x, 0.19, Z0 + 4.4);
    plant(CX + s * 2.65, 0, Z1 - 0.45);
  });

  const roomLight = new THREE.PointLight(0xffd6a0, 0.3, 10);
  roomLight.position.set(CX, H - 0.3, zMid);
  root.add(roomLight);

  // ---------- PORTE DU COULOIR (interactive, sans texte) ----------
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
  // CAGE D'ESCALIER AUTOUR DE L'ASCENSEUR (commune aux 9 étages)
  // ==========================================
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

  // ---------- numéros d'étage (pour ne plus se perdre dans le U) ----------
  const signCache = {};
  function signMat(txt, css) {
    const key = txt + '|' + (css || '');
    if (!signCache[key]) {
      const edge = css || '#b08a55';
      const t = canvasTex(256, 128, function(g, w, h) {
        g.fillStyle = '#1b1c1e'; g.fillRect(0, 0, w, h);
        g.strokeStyle = edge; g.lineWidth = 4; g.strokeRect(5, 5, w - 10, h - 10);
        g.fillStyle = css || '#e6c58f'; g.font = 'bold 72px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(txt, w / 2, h / 2 + 4);
      });
      t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
      signCache[key] = new THREE.MeshBasicMaterial({ map: t });
    }
    return signCache[key];
  }
  function sign(txt, w, h, x, y, z, ry) { return plane(w, h, signMat(txt), x, y, z, 0, ry); }

  // grande plaque « FLOOR n » (sas fantômes) : fond sombre, cadre et texte de la couleur de l'étage
  function plaqueMat(txt, css) {
    const key = 'P|' + txt + '|' + css;
    if (!signCache[key]) {
      const t = canvasTex(512, 160, function(g, w, h) {
        g.fillStyle = '#17181a'; g.fillRect(0, 0, w, h);
        g.strokeStyle = css; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, h - 16);
        g.fillStyle = css; g.font = 'bold 84px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(txt, w / 2, h / 2 + 5);
      });
      t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
      signCache[key] = new THREE.MeshBasicMaterial({ map: t });
    }
    return signCache[key];
  }

  function floorLabel(n) { return n === 0 ? 'G' : String(n); }     // 0 = rez-de-chaussée (G)

  // ---------- la partie « escalier » d'un étage : volées, demi-palier, dalle du sas, numéros sur les murs ----------
  function stairLevel(k) {
    const y = FLOOR_Y[k];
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
      // dalle devant l'ascenseur (= plafond du sas de l'étage du dessous)
      box(W, 0.18, LD, mStone, CX, y - (k === LV ? 0.11 : 0.09), Z0 + LD / 2);
    }
    if (SIGNS) {
      const lbl = floorLabel(k);
      if (k < TOP) sign(floorLabel(k + 1) + ' \u25B2', 0.8, 0.4, X0 + 0.015, y + 2.15, ZN - 0.9, Math.PI / 2);        // mur gauche : volée qui monte -> étage où elle mène
      if (k > BOTTOM) sign(floorLabel(k - 1) + ' \u25BC', 0.8, 0.4, X1 - 0.015, y + 2.15, ZN - 0.9, -Math.PI / 2);   // mur droit : volée qui descend -> étage où elle mène
      if (k < TOP) sign(lbl + ' \u2013 ' + (k + 1), 0.9, 0.45, CX, y + FLOOR_H / 2 + 1.7, ZB + 0.015, 0);            // demi-palier
    }
  }

  // ==========================================
  // LES SAS, ÉTAGE PAR ÉTAGE (tout écrit en dur)
  // ==========================================
  const openDoors = [];                                    // { k, hinge, leaf, t, target } : portes vraies (étage 7)
  const ghostProps = [];                                   // collisions des objets des sas fantômes
  const ghostWalls = {};                                   // matériau de mur de chaque sas fantôme (pour le mur de l'ascenseur)

  function nearFloor(k) { return Math.abs(baseNow - FLOOR_Y[k]) < 0.6; }

  // --- étages 1 à 5 : sas FANTÔMES (l'étage n'existe pas encore : l'ascenseur s'y arrête, la porte de sortie reste fermée) ---
  // Une fiche par étage : couleur des murs, de la moquette, des lisérés, de la porte, et l'objet posé dans le sas.
  const GHOST = {
    1: { wall: 0x56697d, wallEm: 0x0d1118, accent: 0x4f9bff, css: '#6fb0ff', door: 0x2f4f7a, doorEm: 0x070d14, carpet: 0x23364f, carpetEm: 0x04070b },
    2: { wall: 0x4f7358, wallEm: 0x0b140d, accent: 0x5bdc7a, css: '#7dffa0', door: 0x2d6a3e, doorEm: 0x06100a, carpet: 0x21402a, carpetEm: 0x040a06 },
    3: { wall: 0x7d6a3e, wallEm: 0x16120a, accent: 0xffc04a, css: '#ffd070', door: 0x8a6a1a, doorEm: 0x140f04, carpet: 0x4a3c18, carpetEm: 0x0a0802 },
    4: { wall: 0x6b4f7d, wallEm: 0x120d16, accent: 0xc77dff, css: '#d8a0ff', door: 0x5a2f7a, doorEm: 0x0e0713, carpet: 0x3a2850, carpetEm: 0x080510 },
    5: { wall: 0x7d4a45, wallEm: 0x170d0c, accent: 0xff6a5a, css: '#ff8a7c', door: 0x7a2f2a, doorEm: 0x140706, carpet: 0x502624, carpetEm: 0x0a0404 }
  };

  function sasGhost(k) {
    const T = GHOST[k], y = FLOOR_Y[k], zz = Z0 + LD, zm = Z0 + LD / 2;
    const mW = lambert(T.wall, T.wallEm);
    const mAcc = new THREE.MeshBasicMaterial({ color: T.accent });
    const mDoor = lambert(T.door, T.doorEm);
    const mCarpet = lambert(T.carpet, T.carpetEm);
    const word = 'FLOOR ' + k;

    // l'ascenseur est VRAI à cet étage : son mur avec l'ouverture et ses portes sont posés par elevator.addLanding (apartment.js),
    // avec la couleur de mur de l'étage = lift.floorWall(k)
    ghostWalls[k] = mW;
    // murs du sas (couleur de l'étage)
    plane(LD, H, mW, X0, y + H / 2, zm, 0, Math.PI / 2);
    plane(LD, H, mW, X1, y + H / 2, zm, 0, -Math.PI / 2);
    plane(W, H, mW, CX, y + H / 2, zz, 0, Math.PI);
    // porte de sortie fermée (couleur de l'étage)
    box(1.1, 2.25, 0.06, mDoor, CX, y + 1.125, zz - 0.04);
    box(0.04, 0.5, 0.04, mSteel, CX + 0.4, y + 1.1, zz - 0.09);
    // fenêtres
    windowOn(1, zm, y + 1.45, 1.4, 1.8);
    windowOn(-1, zm, y + 1.45, 1.4, 1.8);
    // moquette + lisérés lumineux de la couleur de l'étage
    box(1.6, 0.02, LD - 1.2, mCarpet, CX, y + 0.01, zm);
    [-1, 1].forEach(function(s) {
      box(0.08, 0.02, LD - 0.6, mAcc, CX + s * 1.6, y + H - 0.012, zm);
      box(0.03, 0.03, LD, mAcc, CX + s * 2.984, y + 0.04, zm);
    });
    // numéro de l'étage en grand : au-dessus de la porte et sur les deux murs, près de l'ascenseur
    plane(1.0, 0.32, plaqueMat(word, T.css), CX, y + 2.62, zz - 0.012, 0, Math.PI);
    plane(1.0, 0.32, plaqueMat(word, T.css), X0 + 0.015, y + 2.2, Z0 + 1.0, 0, Math.PI / 2);
    plane(1.0, 0.32, plaqueMat(word, T.css), X1 - 0.015, y + 2.2, Z0 + 1.0, 0, -Math.PI / 2);

    // l'objet de l'étage
    if (k === 1) {                                 // banc contre le mur gauche
      box(0.45, 0.08, 1.4, mWood, X0 + 0.35, y + 0.45, Z0 + 6.4);
      box(0.4, 0.4, 0.06, mBlack, X0 + 0.35, y + 0.2, Z0 + 5.8);
      box(0.4, 0.4, 0.06, mBlack, X0 + 0.35, y + 0.2, Z0 + 7.0);
      ghostProps.push({ k: k, x0: X0, x1: X0 + 0.6, z0: Z0 + 5.65, z1: Z0 + 7.15 });
    } else if (k === 2) {                          // grande plante dans le coin
      plant(X1 - 0.55, y, zz - 0.55);
      ghostProps.push({ k: k, x0: X1 - 0.8, x1: X1, z0: zz - 0.8, z1: zz });
    } else if (k === 3) {                          // extincteur rouge sur le mur gauche
      box(0.04, 0.7, 0.3, mBlack, X0 + 0.03, y + 1.15, Z0 + 6.4);
      cyl(0.09, 0.09, 0.45, new THREE.MeshLambertMaterial({ color: 0xb02020, emissive: 0x200404 }), X0 + 0.16, y + 1.1, Z0 + 6.4);
      cyl(0.03, 0.03, 0.12, mSteel, X0 + 0.16, y + 1.38, Z0 + 6.4);
    } else if (k === 4) {                          // boîtes aux lettres sur le mur droit
      box(0.14, 0.95, 1.4, mSteel, X1 - 0.08, y + 1.3, Z0 + 6.4);
      for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) {
        box(0.02, 0.24, 0.6, mBlack, X1 - 0.16, y + 1.0 + r * 0.3, Z0 + 6.1 + c * 0.66);
      }
    } else if (k === 5) {                          // portemanteau dans le coin gauche
      cyl(0.03, 0.03, 1.7, mBlack, X0 + 0.45, y + 0.85, zz - 0.5);
      cyl(0.18, 0.18, 0.04, mBlack, X0 + 0.45, y + 0.02, zz - 0.5);
      [0, 1, 2, 3].forEach(function(i) {
        box(0.22, 0.03, 0.03, mBlack, X0 + 0.45 + Math.cos(i * 1.57) * 0.11, y + 1.6, zz - 0.5 + Math.sin(i * 1.57) * 0.11).rotation.y = -i * 1.57;
      });
      box(0.34, 0.8, 0.1, lambert(0x5a1f24, 0x0c0405), X0 + 0.45, y + 1.15, zz - 0.5 + 0.12);
      ghostProps.push({ k: k, x0: X0 + 0.2, x1: X0 + 0.7, z0: zz - 0.75, z1: zz - 0.25 });
    }
  }

  // --- étage 0 (G) : le hall est construit par rdc.js (rien à ajouter ici) ---
  function sasGround() { }

  // --- étage 6 : le sas est le hall de la chambre, construit plus haut dans ce fichier ---
  function sasHall() { }

  // --- étage 7 : sas avec une VRAIE porte vers l'étage des chambres rêve (floor7.js) ---
  const mDoorOpen = lambert(0xd9b8cc, 0x20141b);          // porte pastel (étage rêve), différente de la porte du couloir
  function sasOpen(k) {
    const y = FLOOR_Y[k], zz = Z0 + LD;
    plane(LD, H, mWall, X0, y + H / 2, Z0 + LD / 2, 0, Math.PI / 2);
    plane(LD, H, mWall, X1, y + H / 2, Z0 + LD / 2, 0, -Math.PI / 2);
    const a = CX - DW / 2, b = CX + DW / 2;
    plane(a - X0, H, mWall, (X0 + a) / 2, y + H / 2, zz, 0, Math.PI);
    plane(X1 - b, H, mWall, (b + X1) / 2, y + H / 2, zz, 0, Math.PI);
    plane(DW, H - DH, mWall, CX, y + DH + (H - DH) / 2, zz, 0, Math.PI);
    box(0.08, DH, 0.14, mBlack, a - 0.04, y + DH / 2, zz);
    box(0.08, DH, 0.14, mBlack, b + 0.04, y + DH / 2, zz);
    box(DW + 0.16, 0.08, 0.14, mBlack, CX, y + DH + 0.04, zz);
    const hinge = new THREE.Group();
    hinge.position.set(a, y, zz);
    root.add(hinge);
    const lf = new THREE.Group();
    lf.position.set(DW / 2, DH / 2, 0);
    hinge.add(lf);
    box(DW - 0.02, DH - 0.03, 0.06, mDoorOpen, 0, 0, 0, lf);
    const mBrass = new THREE.MeshBasicMaterial({ color: 0xc9a05a });
    box(0.05, 0.05, 0.16, mBrass, DW / 2 - 0.14, -0.05, 0, lf);                  // poignée
    const plate = plane(0.34, 0.17, signMat(floorLabel(k)), 0, 0, 0, 0, Math.PI);   // plaque du numéro, côté sas
    root.remove(plate); plate.position.set(0, 0.55, -0.034); lf.add(plate);
    windowOn(1, Z0 + LD / 2, y + 1.45, 1.4, 1.8);
    windowOn(-1, Z0 + LD / 2, y + 1.45, 1.4, 1.8);
    openDoors.push({ k: k, hinge: hinge, leaf: lf, t: 0, target: 0 });
  }

  // --- étage 8 : sas devant l'ascenseur, puis ouverture vers le toit (la porte est dans rooftop.js) ---
  function sasRoof(k) {
    const y = FLOOR_Y[k], zz = Z0 + LD;
    plane(LD, H, mWall, X0, y + H / 2, Z0 + LD / 2, 0, Math.PI / 2);
    plane(LD, H, mWall, X1, y + H / 2, Z0 + LD / 2, 0, -Math.PI / 2);
    const sw = (W - ROOF_DOOR_W) / 2;
    plane(sw, H, mWall, X0 + sw / 2, y + H / 2, zz, 0, Math.PI);
    plane(sw, H, mWall, X1 - sw / 2, y + H / 2, zz, 0, Math.PI);
    plane(ROOF_DOOR_W, H - ROOF_DOOR_H, mWall, CX, y + ROOF_DOOR_H + (H - ROOF_DOOR_H) / 2, zz, 0, Math.PI);
    // panneau vert « ROOF » au-dessus de l'ouverture (face au sas)
    const signTex = canvasTex(256, 64, function(g, w, h) {
      g.fillStyle = '#0c3b22'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#7dffb0'; g.lineWidth = 4; g.strokeRect(4, 4, w - 8, h - 8);
      g.fillStyle = '#9dffc4'; g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('ROOF ACCESS', w / 2, h / 2 + 2);
    });
    signTex.wrapS = signTex.wrapT = THREE.ClampToEdgeWrapping;
    plane(0.9, 0.225, new THREE.MeshBasicMaterial({ map: signTex }), CX, y + ROOF_DOOR_H + 0.3, zz - 0.012, 0, Math.PI);
  }

  // ---------- L'IMMEUBLE, ÉTAGE PAR ÉTAGE : escalier + sas ----------
  stairLevel(0); sasGround();
  stairLevel(1); sasGhost(1);
  stairLevel(2); sasGhost(2);
  stairLevel(3); sasGhost(3);
  stairLevel(4); sasGhost(4);
  stairLevel(5); sasGhost(5);
  stairLevel(6); sasHall();
  stairLevel(7); sasOpen(7);
  stairLevel(8); sasRoof(8);

  // dernier étage : garde-corps devant le vide, à gauche
  box(COLW, 0.95, 0.03, mGlass, X0 + COLW / 2, FLOOR_Y[8] + 0.48, ZN);
  box(COLW, 0.05, 0.06, mBlack, X0 + COLW / 2, FLOOR_Y[8] + 0.98, ZN);
  // rez-de-chaussée : le côté droit (pas de sous-sol) est fermé
  box(COLW, H, 0.06, mWood, CX + SHX + COLW / 2, YB + H / 2, Z0 - 0.03);

  [0, 6, 8].forEach(function(k) {                  // lumières de la cage : bas, étage de la chambre, haut
    const l = new THREE.PointLight(0xffd6a0, 0.35, 12);
    l.position.set(CX, FLOOR_Y[k] + 2.5, ZB + 0.8);
    root.add(l);
  });

  // ==========================================
  // COLLISIONS
  // ==========================================
  // Sas dont le mur du fond a une vraie sortie : rez-de-chaussée, étage 6, étage 7, étage 8 (les étages 1 à 5 ont le fond fermé)
  function atExit() {
    return Math.abs(baseNow - FLOOR_Y[0]) < 0.6 || Math.abs(baseNow - FLOOR_Y[6]) < 0.6 ||
      Math.abs(baseNow - FLOOR_Y[7]) < 0.6 || Math.abs(baseNow - FLOOR_Y[8]) < 0.6;
  }
  function atBottom() { return baseNow < FLOOR_Y[0] + 0.5; }
  function atTop() { return baseNow > FLOOR_Y[8] - 0.5; }
  if (physics) {
    // porte du couloir (étage 6)
    physics.add({ x0: DOORX - 0.625, x1: DOORX + 0.625, z0: Z1 - 0.1, z1: Z1 + 0.1, level: LV,
      active: function() { return doorT < 0.3; } });
    [-1, 1].forEach(function(s) {                 // banquettes du hall
      const x = CX + s * 2.75;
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
    // L'ascenseur dessert maintenant les 9 étages : ses portes et leurs collisions sont gérées par elevator.js (par étage).
    // étages fantômes : mur du fond fermé (la porte de sortie ne s'ouvre pas, l'étage n'existe pas encore)
    physics.add({ x0: X0, x1: X1, z0: Z0 + LD, z1: Z0 + LD + 0.1,
      active: function() { return !atExit(); } });
    // pas de descente au rez-de-chaussée, pas de montée au dernier étage
    physics.add({ x0: CX + SHX, x1: X1, z0: ZE, z1: Z0, active: atBottom });
    physics.add({ x0: X0, x1: CX - SHX, z0: ZE, z1: ZN, active: atTop });
    // étage 7 : mur du sas avec la porte (valable seulement à cet étage)
    openDoors.forEach(function(d) {
      const zz = Z0 + LD;
      physics.add({ x0: X0, x1: CX - DW / 2, z0: zz - 0.1, z1: zz + 0.1, level: d.k });
      physics.add({ x0: CX + DW / 2, x1: X1, z0: zz - 0.1, z1: zz + 0.1, level: d.k });
      physics.add({ x0: CX - DW / 2, x1: CX + DW / 2, z0: zz - 0.1, z1: zz + 0.1, level: d.k,
        active: function() { return d.t < 0.3; } });
    });
    // objets des sas fantômes : actifs seulement quand le joueur est à CET étage (sinon ils bloqueraient tous les autres étages)
    ghostProps.forEach(function(p) {
      physics.add({ x0: p.x0, x1: p.x1, z0: p.z0, z1: p.z1, active: function() { return nearFloor(p.k); } });
    });
  }

  // clic sur la porte d'un étage ouvert
  function pickSas(ev) {
    if (!openDoors.length) return null;
    const r = canvas.getBoundingClientRect();
    mouse.x = ((ev.clientX - r.left) / r.width) * 2 - 1;
    mouse.y = -((ev.clientY - r.top) / r.height) * 2 + 1;
    raycaster.setFromCamera(mouse, camera);
    for (let i = 0; i < openDoors.length; i++) {
      const hits = raycaster.intersectObject(openDoors[i].leaf, true);
      if (hits.length && hits[0].distance < 3.4) return openDoors[i];
    }
    return null;
  }
  canvas.addEventListener('mousemove', function(ev) { if (pickSas(ev)) canvas.style.cursor = 'pointer'; });
  canvas.addEventListener('click', function(ev) { const d = pickSas(ev); if (d) d.target = d.target ? 0 : 1; });

  function update(dt) {
    if (doorT < doorTarget) doorT = Math.min(doorTarget, doorT + dt / 0.8);
    else if (doorT > doorTarget) doorT = Math.max(doorTarget, doorT - dt / 0.8);
    hinge.rotation.y = OPEN_ANGLE * doorT * doorT * (3 - 2 * doorT);
    openDoors.forEach(function(d) {
      if (d.t < d.target) d.t = Math.min(d.target, d.t + dt / 0.8);
      else if (d.t > d.target) d.t = Math.max(d.target, d.t - dt / 0.8);
      d.hinge.rotation.y = -OPEN_ANGLE * d.t * d.t * (3 - 2 * d.t);     // s'ouvre vers l'étage (z croissant)
    });
  }

  return {
    update: update,
    stairSurface: stairSurface,
    root: root,
    wallMaterial: mWall,
    floorWall: function(k) { return ghostWalls[k] || mWall; },   // mur de l'ascenseur de l'étage k (couleur de l'étage pour 1 à 5)
    windows: windows,
    wallH: H,
    landingWidth: SHX * 2,
    bounds: { x0: X0, x1: X1, z0: Z0, z1: Z1, zBack: ZB, yBottom: YB, yTop: YT, landingZ: Z0 + LD },
    entry: { x: CX, w: DW, h: DH },                       // ouverture du sas de l'étage 7 (floor7.js y découpe son mur)
    sasDoor: function(k) { for (let i = 0; i < openDoors.length; i++) if (openDoors[i].k === k) return openDoors[i]; return null; },
    roofExit: { x: CX, z: Z0 + LD, w: ROOF_DOOR_W, h: ROOF_DOOR_H, y: FLOOR_Y[8] },
    // table des 9 étages (en dur) : pratique pour tester / afficher / téléporter
    floors: [
      { k: 0, y: FLOOR_Y[0], kind: 'ground', label: 'G' },
      { k: 1, y: FLOOR_Y[1], kind: 'ghost', label: '1' },
      { k: 2, y: FLOOR_Y[2], kind: 'ghost', label: '2' },
      { k: 3, y: FLOOR_Y[3], kind: 'ghost', label: '3' },
      { k: 4, y: FLOOR_Y[4], kind: 'ghost', label: '4' },
      { k: 5, y: FLOOR_Y[5], kind: 'ghost', label: '5' },
      { k: 6, y: FLOOR_Y[6], kind: 'hall', label: '6' },
      { k: 7, y: FLOOR_Y[7], kind: 'open', label: '7' },
      { k: 8, y: FLOOR_Y[8], kind: 'roof', label: '8' }
    ],
    isInside: function(x, z) { return x > X0 && x < X1 && z > Z0 && z < Z1; },
    isInStairs: function(x, z) { return x >= X0 && x <= X1 && z >= ZB && z < Z0; },
    door: {
      isOpen: function() { return doorT > 0.6; },
      isAjar: function() { return doorT > 0.02; },
      setOpen: function(v) { doorTarget = v ? 1 : 0; }
    }
  };
}
