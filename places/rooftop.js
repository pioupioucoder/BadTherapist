import * as THREE from 'three';

// ==========================================
// BAD THERAPIST — LE TOIT DE L'IMMEUBLE (places/rooftop.js)
// ==========================================
// !!! RAPPEL : le jeu est en ANGLAIS. Tout texte VISIBLE en jeu (panneaux, etc.) doit rester en anglais. !!!
//
// Le dernier étage (8) : un toit à l'air libre, fermé par un muret + un GRILLAGE, COUVERT DE NEIGE comme le toit vu de la rue
// (immeuble.js : 23 m de large, 9 m de profondeur, muret de 0,55 m, château d'eau, mâts + balise rouge).
// Ambiance : sombre, usée, délabrée (comme les chambres) : pas de plastique neuf ni de blanc éclatant.
// On y arrive depuis le sas de liftroom.js (escalier ou ascenseur) par une porte coupe-feu.
// Contenu : casquette d'escalier, porte interactive (clic), 3 climatiseurs (ventilos qui tournent), conduits,
// château d'eau, mât d'antenne (feu rouge qui clignote), parabole, fil à linge (draps qui bougent),
// chaises + table, caisses, panneau d'avertissement sur le grillage, neige posée un peu partout.
//
// Le toit fait 9 m de profondeur : de la face avant de la casquette d'escalier (zBack = z de la porte) jusqu'à la façade (zFront).
// Utilisation (voir apartment.js) :
//   const roof = buildRooftop(scene, { camera, canvas, physics, level: 8, y: LEVEL_Y[8],
//                                       x0, x1, zBack, zFront,                 // bords du toit
//                                       house: { x0, x1, zBack, zFront, top } }); // casquette d'escalier (cage de liftroom.js)
//   roof.update(dt, time);                // à chaque frame (seulement quand le joueur est sur le toit)
//   roof.setActive(true/false);           // affiche le toit (et ses lumières) seulement quand le joueur est à l'étage 8
//
// Pour AGRANDIR / RÉDUIRE le toit : change seulement x0, x1, zBack, zFront dans apartment.js.

export function buildRooftop(scene, o) {

  const camera = o.camera;
  const canvas = o.canvas;
  const physics = o.physics;
  const LV = o.level === undefined ? 8 : o.level;
  const Y = o.y;                                   // hauteur du sol du toit
  const X0 = o.x0, X1 = o.x1;                      // bords du toit (x)
  const ZB = o.zBack, ZF = o.zFront;               // bords du toit (z) : fond / côté rue
  const HX0 = o.house.x0, HX1 = o.house.x1;        // cage d'escalier (casquette)
  const HZB = o.house.zBack;                       // plan arrière de la cage d'escalier (lift.bounds.zBack)
  const HZ = o.house.zFront;                       // face avant de la casquette = z de la porte
  const HTOP = o.house.top;                        // plafond de la cage
  const DOORX = (HX0 + HX1) / 2;
  const DOOR_W = 1.5, DOOR_H = 2.3;                // doit correspondre à liftroom.js (roofExit)
  const WALL_T = 0.6;                              // épaisseur des murs de la casquette (= collisions de liftroom.js)
  const FRONT_T = 0.3;                             // épaisseur du mur avant
  const PH = 0.55, PT = 0.3;                       // muret : hauteur / épaisseur (comme immeuble.js)
  const FH = 2.2;                                  // hauteur du grillage au-dessus du muret

  const root = new THREE.Group();
  scene.add(root);

  // ---------- petit générateur pseudo-aléatoire (toujours le même toit à chaque chargement) ----------
  let seed = 8172;
  function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }

  // ---------- outils ----------
  function box(w, h, d, mat, x, y, z, parent) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    (parent || root).add(m);
    return m;
  }
  function cyl(rt, rb, h, mat, x, y, z, seg, parent) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 14), mat);
    m.position.set(x, y, z);
    (parent || root).add(m);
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
    const p = { color: color, emissive: emissive === undefined ? 0x000000 : emissive };
    if (map) p.map = map;
    return new THREE.MeshLambertMaterial(p);
  }
  function solid(cx, cz, w, d) {                    // collision rectangle (x/z) valable seulement sur le toit
    if (physics) physics.add({ x0: cx - w / 2, x1: cx + w / 2, z0: cz - d / 2, z1: cz + d / 2, level: LV });
  }

  // ---------- textures / matériaux ----------
  const tarTex = canvasTex(256, 256, function(g, w, h) {
    g.fillStyle = '#25272a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1600; i++) {
      const v = 28 + Math.random() * 40;
      g.fillStyle = 'rgba(' + v + ',' + v + ',' + (v + 3) + ',0.6)';
      g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2);
    }
    for (let i = 0; i < 7; i++) {                                   // taches d'eau / rouille
      g.fillStyle = 'rgba(' + (60 + Math.random() * 30) + ',34,18,' + (0.08 + Math.random() * 0.12) + ')';
      g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 12 + Math.random() * 30, 8 + Math.random() * 20, Math.random() * 3, 0, 6.3); g.fill();
    }
    g.strokeStyle = 'rgba(5,5,6,0.6)'; g.lineWidth = 1.5;          // fissures
    for (let i = 0; i < 8; i++) {
      g.beginPath(); let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y);
      for (let j = 0; j < 6; j++) { x += (Math.random() - 0.5) * 40; y += (Math.random() - 0.5) * 40; g.lineTo(x, y); }
      g.stroke();
    }
  }, 1, 1);
  const mTar = lambert(0xffffff, 0x08090b, tarTex);

  const concreteTex = canvasTex(256, 256, function(g, w, h) {
    g.fillStyle = '#5f6165'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      const v = 70 + Math.random() * 50;
      g.fillStyle = 'rgba(' + v + ',' + v + ',' + (v + 4) + ',0.4)';
      g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
    for (let i = 0; i < 14; i++) {                                    // coulures sombres
      g.fillStyle = 'rgba(20,20,22,' + (0.1 + Math.random() * 0.15) + ')';
      g.fillRect(Math.random() * w, 0, 3 + Math.random() * 9, 60 + Math.random() * 190);
    }
  }, 4, 1);
  const mConcrete = lambert(0xffffff, 0x0c0d0e, concreteTex);
  const mHouse = lambert(0x74777b, 0x0e0f10);
  const mMetal = lambert(0x5a6168, 0x0b0c0e);
  const mMetalDark = lambert(0x2a2e32, 0x050505);
  const mRust = lambert(0x6a3a22, 0x120905);
  const mBlack = lambert(0x16181a, 0x030303);
  const mWood = lambert(0x5e4630, 0x0e0905);
  const mBlue = lambert(0x24384f, 0x05090e);
  const mPlastic = lambert(0x8d8b84, 0x121211);            // plastique sale et jauni
  const mSnow = lambert(0xcfd8e4, 0x1b2330);               // neige sombre de nuit (pas de blanc éclatant)
  const mGlass = new THREE.MeshLambertMaterial({ color: 0x9fb8c2, emissive: 0x070c0e, transparent: true, opacity: 0.35, depthWrite: false });
  const mRed = new THREE.MeshBasicMaterial({ color: 0xff2a1a });

  // ==========================================
  // SOL DU TOIT (autour de la casquette d'escalier)
  // ==========================================
  function roofPlane(xa, xb, za, zb) {
    const w = xb - xa, d = zb - za;
    if (w <= 0 || d <= 0) return;
    const g = new THREE.PlaneGeometry(w, d);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 3, uv.getY(i) * d / 3);
    const m = new THREE.Mesh(g, mTar);
    m.rotation.x = -Math.PI / 2;
    m.position.set((xa + xb) / 2, Y, (za + zb) / 2);
    root.add(m);
  }
  roofPlane(X0, X1, ZB, ZF);                       // tout le toit (zBack = z de la porte : la casquette est derrière)

  // couche de neige sur tout le toit (comme vu de la rue), avec un chemin déneigé depuis la porte vers la table et le château d'eau
  (function() {
    const TW = 1024, TH = Math.max(256, Math.round(1024 * (ZF - ZB) / (X1 - X0)));
    const c = document.createElement('canvas'); c.width = TW; c.height = TH;
    const g = c.getContext('2d');
    const px = TW / (X1 - X0), pz = TH / (ZF - ZB);
    g.fillStyle = '#c3cddb'; g.fillRect(0, 0, TW, TH);
    for (let i = 0; i < 9000; i++) {
      const v = 175 + Math.random() * 65;
      g.fillStyle = 'rgba(' + v + ',' + (v + 6) + ',' + (v + 14) + ',0.35)';
      g.fillRect(Math.random() * TW, Math.random() * TH, 2 + Math.random() * 4, 1 + Math.random() * 3);
    }
    for (let i = 0; i < 40; i++) {                                    // creux gris-bleu
      g.fillStyle = 'rgba(95,108,128,' + (0.08 + Math.random() * 0.1) + ')';
      g.beginPath(); g.ellipse(Math.random() * TW, Math.random() * TH, 20 + Math.random() * 70, 8 + Math.random() * 25, Math.random() * 3, 0, 6.3); g.fill();
    }
    // chemin déneigé (le goudron sombre réapparaît) : on rend ces zones transparentes
    g.globalCompositeOperation = 'destination-out';
    function clear(xa, za, xb, zb, r) {
      g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = r * 2 * px;
      g.strokeStyle = 'rgba(0,0,0,0.92)';
      g.beginPath(); g.moveTo((xa - X0) * px, (za - ZB) * pz); g.lineTo((xb - X0) * px, (zb - ZB) * pz); g.stroke();
    }
    clear(DOORX, HZ + 0.3, DOORX, ZF - 2.4, 0.95);                 // de la porte vers le fond du toit
    clear(DOORX, ZF - 2.6, DOORX - 1.4, ZF - 2.4, 0.9);            // jusqu'à la table
    clear(DOORX + 0.5, HZ + 1.8, DOORX + 4.2, HZ + 2.0, 0.7);      // vers le château d'eau
    g.globalCompositeOperation = 'source-over';
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, ZF - ZB),
      new THREE.MeshLambertMaterial({ map: t, color: 0xffffff, emissive: 0x151b26, transparent: true, alphaTest: 0.05, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set((X0 + X1) / 2, Y + 0.025, (ZB + ZF) / 2);
    root.add(m);
  })();

  // ==========================================
  // MURET + GRILLAGE
  // ==========================================
  function parapet(xa, xb, za, zb) {
    const w = xb - xa, d = zb - za;
    const m = box(w, PH, d, mConcrete, (xa + xb) / 2, Y + PH / 2, (za + zb) / 2);
    // neige sur le dessus
    box(w + 0.02, 0.05, d + 0.02, mSnow, (xa + xb) / 2, Y + PH + 0.025, (za + zb) / 2);
    return m;
  }
  parapet(X0 - PT, X0, ZB - PT, ZF + PT);          // gauche
  parapet(X1, X1 + PT, ZB - PT, ZF + PT);          // droite
  parapet(X0, HX0 - WALL_T, ZB - PT, ZB);          // fond, à gauche de la casquette
  parapet(HX1 + WALL_T, X1, ZB - PT, ZB);          // fond, à droite de la casquette
  parapet(X0, X1, ZF, ZF + PT);                    // devant (côté rue)

  // grillage : texture losanges avec transparence
  const CELL = 0.26;
  const chainTex = (function() {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 64, 64);
    g.strokeStyle = 'rgba(200,207,214,1)';
    g.lineWidth = 3.4; g.lineCap = 'round';
    g.beginPath();
    for (let k = -2; k <= 2; k++) { g.moveTo(-32, -32 + k * 32); g.lineTo(96, 96 + k * 32); }      // diagonales ↘
    for (let k = 0; k <= 4; k++) { g.moveTo(-32, 32 + k * 32); g.lineTo(96, -96 + k * 32); }       // diagonales ↗
    g.stroke();
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  })();
  const mFence = new THREE.MeshLambertMaterial({
    map: chainTex, color: 0x8a929a, emissive: 0x12171a,
    transparent: true, alphaTest: 0.12, depthWrite: false, side: THREE.DoubleSide
  });

  function fencePlane(len, h, x, y, z, ry) {
    const g = new THREE.PlaneGeometry(len, h);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len / CELL, uv.getY(i) * h / CELL);
    const m = new THREE.Mesh(g, mFence);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    root.add(m);
  }
  const FY = Y + PH + FH / 2;                      // centre du grillage
  const postsAt = [];                              // positions des poteaux
  function fenceRun(xa, za, xb, zb) {              // un côté complet (grillage + lisses + poteaux)
    const len = Math.hypot(xb - xa, zb - za);
    const cx = (xa + xb) / 2, cz = (za + zb) / 2;
    const ry = Math.atan2(-(zb - za), (xb - xa));  // le plan est dans son axe x local
    fencePlane(len, FH, cx, FY, cz, ry);
    // lisses haute et basse
    [Y + PH + 0.03, Y + PH + FH].forEach(function(yy) {
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, len, 8), mMetal);
      r.rotation.z = Math.PI / 2;
      const holder = new THREE.Group();
      holder.position.set(cx, yy, cz);
      holder.rotation.y = ry;
      holder.add(r);
      root.add(holder);
    });
    const n = Math.max(1, Math.round(len / 2.4));
    for (let i = 0; i <= n; i++) postsAt.push([xa + (xb - xa) * i / n, za + (zb - za) * i / n]);
  }
  const fx0 = X0 - PT / 2, fx1 = X1 + PT / 2, fzb = ZB - PT / 2, fzf = ZF + PT / 2;
  fenceRun(fx0, fzb, HX0 - WALL_T, fzb);           // fond, à gauche de la casquette
  fenceRun(HX1 + WALL_T, fzb, fx1, fzb);           // fond, à droite de la casquette
  fenceRun(fx0, fzf, fx1, fzf);                    // côté rue
  fenceRun(fx0, fzb, fx0, fzf);                    // gauche
  fenceRun(fx1, fzb, fx1, fzf);                    // droite

  // poteaux (un seul InstancedMesh)
  (function() {
    const geo = new THREE.CylinderGeometry(0.045, 0.045, FH + 0.15, 8);
    const inst = new THREE.InstancedMesh(geo, mMetal, postsAt.length);
    const m4 = new THREE.Matrix4();
    postsAt.forEach(function(p, i) { m4.makeTranslation(p[0], Y + PH + (FH + 0.15) / 2, p[1]); inst.setMatrixAt(i, m4); });
    root.add(inst);
  })();

  // bras inclinés en haut du grillage (fil de fer vers l'extérieur) : seulement quelques poteaux, pour l'allure
  postsAt.forEach(function(p, i) {
    if (i % 2) return;
    const arm = box(0.05, 0.05, 0.45, mMetal, p[0], Y + PH + FH + 0.05, p[1]);
    // orienté vers l'extérieur du toit
    const dx = p[0] - (X0 + X1) / 2, dz = p[1] - (ZB + ZF) / 2;
    arm.rotation.order = 'YXZ';
    arm.rotation.y = Math.atan2(dx, dz);
    arm.rotation.x = -0.5;
    arm.position.x += Math.sin(arm.rotation.y) * 0.16;
    arm.position.z += Math.cos(arm.rotation.y) * 0.16;
  });

  // collisions : bords du toit
  if (physics) {
    physics.add({ x0: X0 - 1.5, x1: X0, z0: ZB - 1.5, z1: ZF + 1.5, level: LV });
    physics.add({ x0: X1, x1: X1 + 1.5, z0: ZB - 1.5, z1: ZF + 1.5, level: LV });
    physics.add({ x0: X0 - 1.5, x1: HX0 - WALL_T, z0: ZB - 1.5, z1: ZB, level: LV });
    physics.add({ x0: HX1 + WALL_T, x1: X1 + 1.5, z0: ZB - 1.5, z1: ZB, level: LV });
    physics.add({ x0: X0 - 1.5, x1: X1 + 1.5, z0: ZF, z1: ZF + 1.5, level: LV });
  }

  // panneau d'avertissement sur le grillage côté rue (face au toit)
  (function() {
    const tex = canvasTex(256, 160, function(g, w, h) {
      g.fillStyle = '#e8c21a'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#16120a';
      for (let i = -2; i < 12; i++) { g.beginPath(); g.moveTo(i * 28, 0); g.lineTo(i * 28 + 14, 0); g.lineTo(i * 28 - 20, 20); g.lineTo(i * 28 - 34, 20); g.fill(); }
      g.fillRect(0, 22, w, 4);
      g.font = 'bold 40px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('DANGER', w / 2, 62);
      g.font = 'bold 22px sans-serif';
      g.fillText('DO NOT LEAN', w / 2, 100);
      g.fillText('ON THE FENCE', w / 2, 128);
    });
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.5), new THREE.MeshBasicMaterial({ map: tex }));
    m.position.set(DOORX - 4.5, Y + PH + 1.2, ZF + PT / 2 - 0.02);     // accroché au grillage, face au toit (côté -z)
    m.rotation.y = Math.PI;
    root.add(m);
  })();

  // ==========================================
  // CASQUETTE D'ESCALIER (l'extérieur de la cage de liftroom.js)
  // ==========================================
  const hTop = HTOP + 0.3;                         // dessus de la dalle
  const hh = hTop - Y;
  const hx0 = HX0 - WALL_T, hx1 = HX1 + WALL_T;
  const hzb = HZB - 0.6, hzf = HZ + FRONT_T;
  // murs gauche / droit / fond (remplissent exactement les collisions de liftroom.js)
  box(WALL_T, hh, hzf - hzb, mHouse, HX0 - WALL_T / 2, Y + hh / 2, (hzb + hzf) / 2);
  box(WALL_T, hh, hzf - hzb, mHouse, HX1 + WALL_T / 2, Y + hh / 2, (hzb + hzf) / 2);
  box(HX1 - HX0, hh, 0.6, mHouse, DOORX, Y + hh / 2, HZB - 0.3);
  // mur avant avec l'ouverture de la porte
  box(DOORX - DOOR_W / 2 - HX0, hh, FRONT_T, mHouse, (HX0 + DOORX - DOOR_W / 2) / 2, Y + hh / 2, HZ + FRONT_T / 2);
  box(HX1 - (DOORX + DOOR_W / 2), hh, FRONT_T, mHouse, (HX1 + DOORX + DOOR_W / 2) / 2, Y + hh / 2, HZ + FRONT_T / 2);
  box(DOOR_W, hh - DOOR_H, FRONT_T, mHouse, DOORX, Y + DOOR_H + (hh - DOOR_H) / 2, HZ + FRONT_T / 2);
  // coins (les murs latéraux dépassent un peu devant la porte)
  // dalle + neige + petit rebord
  box(hx1 - hx0 + 0.2, 0.3, hzf - hzb + 0.2, mConcrete, DOORX, HTOP + 0.15, (hzb + hzf) / 2);
  box(hx1 - hx0 + 0.1, 0.06, hzf - hzb + 0.1, mSnow, DOORX, HTOP + 0.33, (hzb + hzf) / 2);
  // collisions de la face avant (la cage et ses côtés sont déjà dans liftroom.js, sans étage)
  if (physics) {
    physics.add({ x0: hx0, x1: DOORX - DOOR_W / 2, z0: HZ, z1: HZ + FRONT_T, level: LV });
    physics.add({ x0: DOORX + DOOR_W / 2, x1: hx1, z0: HZ, z1: HZ + FRONT_T, level: LV });
  }

  // ---------- PORTE COUPE-FEU (interactive, sans texte) ----------
  box(0.08, DOOR_H + 0.08, FRONT_T + 0.04, mMetalDark, DOORX - DOOR_W / 2 + 0.04, (DOOR_H + 0.08) / 2 + Y, HZ + FRONT_T / 2);
  box(0.08, DOOR_H + 0.08, FRONT_T + 0.04, mMetalDark, DOORX + DOOR_W / 2 - 0.04, (DOOR_H + 0.08) / 2 + Y, HZ + FRONT_T / 2);
  box(DOOR_W, 0.08, FRONT_T + 0.04, mMetalDark, DOORX, Y + DOOR_H - 0.04, HZ + FRONT_T / 2);
  const hinge = new THREE.Group();
  hinge.position.set(DOORX - DOOR_W / 2 + 0.08, Y, HZ + FRONT_T / 2);
  root.add(hinge);
  const leaf = new THREE.Group();
  const LW = DOOR_W - 0.16, LH = DOOR_H - 0.1;
  leaf.position.set(LW / 2, LH / 2 + 0.02, 0);
  hinge.add(leaf);
  box(LW, LH, 0.06, mBlue, 0, 0, 0, leaf);
  box(0.3, 0.5, 0.075, mGlass, 0.0, LH / 2 - 0.5, 0, leaf);                 // petit hublot
  box(LW - 0.1, 0.08, 0.08, mMetal, 0, -0.1, 0.0, leaf);                    // barre anti-panique
  box(0.05, 0.05, 0.12, mMetal, LW / 2 - 0.12, -0.1, 0.0, leaf);

  // L'état de la porte (ouverte / fermée) est sauvegardé dans le navigateur (clé bt_roof_door) et repris au chargement
  const DOOR_KEY = 'bt_roof_door';
  function loadDoor() { try { return localStorage.getItem(DOOR_KEY) === '1' ? 1 : 0; } catch (e) { return 0; } }
  function saveDoor(v) { try { localStorage.setItem(DOOR_KEY, v ? '1' : '0'); } catch (e) {} }
  let doorT = loadDoor(), doorTarget = doorT;
  const OPEN_ANGLE = -1.95;
  hinge.rotation.y = OPEN_ANGLE * doorT;             // porte déjà dans le bon état dès le chargement                        // s'ouvre vers le toit (portes coupe-feu : sens de la fuite)
  const raycaster = new THREE.Raycaster();
  const mouse = new THREE.Vector2();
  function pickDoor(ev) {
    if (!root.visible) return null;
    const r = canvas.getBoundingClientRect();
    mouse.x = ((ev.clientX - r.left) / r.width) * 2 - 1;
    mouse.y = -((ev.clientY - r.top) / r.height) * 2 + 1;
    raycaster.setFromCamera(mouse, camera);
    const hits = raycaster.intersectObject(leaf, true);
    return (hits.length && hits[0].distance < 3.4) ? hits[0] : null;
  }
  canvas.addEventListener('mousemove', function(ev) { if (pickDoor(ev)) canvas.style.cursor = 'pointer'; });
  canvas.addEventListener('click', function(ev) { if (pickDoor(ev)) { doorTarget = doorTarget ? 0 : 1; saveDoor(doorTarget); } });
  if (physics) {
    physics.add({ x0: DOORX - DOOR_W / 2, x1: DOORX + DOOR_W / 2, z0: HZ, z1: HZ + FRONT_T, level: LV,
      active: function() { return doorT < 0.3; } });
  }

  // lampe au-dessus de la porte
  box(0.3, 0.1, 0.12, mMetalDark, DOORX + 1.3, Y + 2.55, HZ + FRONT_T + 0.06);
  box(0.24, 0.05, 0.08, new THREE.MeshBasicMaterial({ color: 0xffd9a0 }), DOORX + 1.3, Y + 2.5, HZ + FRONT_T + 0.08);
  const DOOR_LIGHT_I = 0.9;
  const doorLight = new THREE.PointLight(0xffc98a, 0, 13);            // dans la scène, pas dans root (voir setActive)
  doorLight.position.set(DOORX + 1.3, Y + 2.3, HZ + FRONT_T + 0.6);
  scene.add(doorLight);

  // ==========================================
  // ÉQUIPEMENTS
  // ==========================================
  const fans = [];
  const sheets = [];

  // --- 3 climatiseurs contre le muret de gauche ---
  [0, 1, 2].forEach(function(i) {
    const cx = X0 + 0.7;
    const zc = ZB + 1.3 + i * 2.0;
    box(0.7, 1.05, 1.1, mPlastic, cx, Y + 0.65, zc);                         // caisson
    box(0.8, 0.1, 1.2, mMetalDark, cx, Y + 0.1, zc);                         // châssis
    box(0.06, 0.9, 0.9, mMetalDark, cx + 0.37, Y + 0.65, zc);                // grille de face
    const fan = new THREE.Group();
    fan.position.set(cx + 0.4, Y + 0.7, zc);
    root.add(fan);
    cyl(0.4, 0.4, 0.03, mBlack, 0, 0, 0, 20, fan).rotation.z = Math.PI / 2;
    for (let b = 0; b < 4; b++) {
      const bl = box(0.02, 0.62, 0.1, mMetal, 0, 0, 0, fan);
      bl.rotation.x = b * Math.PI / 4;
    }
    fans.push({ g: fan, sp: 3 + i * 0.7 });
    solid(cx, zc, 0.9, 1.3);
  });
  // tuyau qui longe le muret
  (function() {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 5.6, 10), mMetalDark);
    p.rotation.x = Math.PI / 2;
    p.position.set(X0 + 0.15, Y + 0.45, ZB + 3.0);
    root.add(p);
  })();

  // --- conduits de ventilation à gauche, devant ---
  [[X0 + 4.0, ZF - 2.2], [X0 + 5.6, ZF - 2.6]].forEach(function(p, i) {
    cyl(0.42, 0.42, 1.2 + i * 0.4, mMetal, p[0], Y + 0.6 + i * 0.2, p[1], 16);
    cyl(0.55, 0.38, 0.22, mMetalDark, p[0], Y + 1.3 + i * 0.4, p[1], 16);                 // chapeau
    box(0.9, 0.06, 0.9, mSnow, p[0], Y + 1.43 + i * 0.4, p[1]);
    solid(p[0], p[1], 1.0, 1.0);
  });

  // --- château d'eau à droite ---
  (function() {
    const tx = DOORX + 6.0, tz = ZB + 2.4;
    [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]].forEach(function(l) {
      box(0.12, 1.5, 0.12, mMetalDark, tx + l[0], Y + 0.75, tz + l[1]);
    });
    box(1.9, 0.08, 0.08, mMetalDark, tx, Y + 0.55, tz - 0.8);
    box(1.9, 0.08, 0.08, mMetalDark, tx, Y + 0.55, tz + 0.8);
    box(0.08, 0.08, 1.9, mMetalDark, tx - 0.8, Y + 0.95, tz);
    box(0.08, 0.08, 1.9, mMetalDark, tx + 0.8, Y + 0.95, tz);
    cyl(1.15, 1.15, 2.1, mRust, tx, Y + 1.5 + 1.05, tz, 24);
    cyl(1.2, 1.15, 0.1, mMetalDark, tx, Y + 1.5 + 0.05, tz, 24);
    cyl(1.0, 1.15, 0.2, mMetal, tx, Y + 3.7, tz, 24);                         // couvercle bombé
    cyl(0.9, 0.9, 0.06, mSnow, tx, Y + 3.82, tz, 24);
    for (let i = 0; i < 3; i++) cyl(1.17, 1.17, 0.06, mMetalDark, tx, Y + 1.9 + i * 0.7, tz, 24);   // cerclages
    // échelle
    box(0.05, 3.7, 0.05, mMetalDark, tx + 1.0, Y + 1.85, tz + 1.25);
    box(0.05, 3.7, 0.05, mMetalDark, tx + 1.35, Y + 1.85, tz + 1.25);
    for (let r = 0; r < 9; r++) box(0.4, 0.03, 0.03, mMetalDark, tx + 1.18, Y + 0.3 + r * 0.4, tz + 1.25);
    // tuyau d'arrivée
    cyl(0.07, 0.07, 1.5, mMetal, tx + 0.9, Y + 0.75, tz - 0.9, 10);
    solid(tx, tz, 2.6, 2.6);
  })();

  // --- local technique (petit cabanon) à droite ---
  (function() {
    const bx = X1 - 1.6, bz = ZB + 1.2;
    box(2.0, 2.2, 1.6, mHouse, bx, Y + 1.1, bz);
    box(2.2, 0.15, 1.8, mConcrete, bx, Y + 2.27, bz);
    box(2.1, 0.05, 1.7, mSnow, bx, Y + 2.37, bz);
    box(0.8, 1.9, 0.05, mBlue, bx - 0.3, Y + 0.97, bz - 0.83);                // porte
    box(0.05, 0.1, 0.07, mMetal, bx - 0.05, Y + 1.0, bz - 0.86);
    solid(bx, bz, 2.1, 1.7);
  })();

  // --- mât d'antenne sur la casquette, feu rouge clignotant ---
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), mRed);
  (function() {
    const mx = HX1 - 1.0, mz = HZB + 1.6;
    cyl(0.04, 0.05, 5.0, mMetal, mx, HTOP + 0.3 + 2.5, mz, 8);
    box(1.4, 0.04, 0.04, mMetal, mx, HTOP + 0.3 + 4.2, mz);
    box(1.0, 0.04, 0.04, mMetal, mx, HTOP + 0.3 + 3.6, mz);
    box(0.04, 0.04, 0.8, mMetal, mx, HTOP + 0.3 + 3.0, mz);
    beacon.position.set(mx, HTOP + 0.3 + 5.05, mz);
    root.add(beacon);
    // haubans
    [[1, 1], [-1, 1], [0, -1]].forEach(function(d) {
      const len = 3.0;
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, len, 4), mMetalDark);
      c.position.set(mx + d[0] * 0.9, HTOP + 0.3 + 1.7, mz + d[1] * 0.9);
      c.rotation.z = -d[0] * 0.5; c.rotation.x = d[1] * 0.5;
      root.add(c);
    });
  })();

  // --- parabole sur le muret de droite ---
  (function() {
    const px = X1 - 0.6, pz = ZF - 3.2;
    cyl(0.04, 0.04, 1.8, mMetalDark, px, Y + 0.9, pz, 8);
    box(0.5, 0.05, 0.5, mMetalDark, px, Y + 0.03, pz);
    solid(px, pz, 0.6, 0.6);
    const dish = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2.6), lambert(0xe4e6e8, 0x2a2b2c));
    dish.material.side = THREE.DoubleSide;
    dish.position.set(px, Y + 1.9, pz);
    dish.rotation.set(-1.9, 0, -0.5);
    root.add(dish);
    cyl(0.015, 0.015, 0.45, mMetalDark, px - 0.1, Y + 2.05, pz + 0.15, 6).rotation.x = 0.9;
  })();

  // --- fil à linge (draps qui bougent) ---
  (function() {
    const z = ZF - 3.4, xa = DOORX + 3.8, xb = X1 - 2.2;
    [xa, xb].forEach(function(x) { cyl(0.04, 0.05, 2.4, mMetalDark, x, Y + 1.2, z, 8); });
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, xb - xa, 4), mBlack);
    wire.rotation.z = Math.PI / 2;
    wire.position.set((xa + xb) / 2, Y + 2.3, z);
    root.add(wire);
    const cols = [0xdfe6ee, 0x9fb4cc, 0xcfc8b8, 0xb8c4b0];
    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group();
      g.position.set(xa + 0.8 + i * ((xb - xa - 1.6) / 3.2), Y + 2.3, z);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1.1),
        new THREE.MeshLambertMaterial({ color: cols[i], emissive: 0x15171a, side: THREE.DoubleSide }));
      m.position.y = -0.55;
      g.add(m);
      root.add(g);
      sheets.push({ g: g, ph: i * 1.7 });
    }
    solid(xa, z, 0.2, 0.2); solid(xb, z, 0.2, 0.2);
  })();

  // --- coin détente : table + deux chaises + seau de sable ---
  (function() {
    const tx = DOORX - 1.2, tz = ZF - 2.2;
    cyl(0.42, 0.42, 0.05, mWood, tx, Y + 0.72, tz, 16);
    cyl(0.04, 0.04, 0.72, mMetalDark, tx, Y + 0.36, tz, 8);
    cyl(0.25, 0.25, 0.04, mMetalDark, tx, Y + 0.02, tz, 12);
    function chair(x, z, ry) {
      const g = new THREE.Group(); g.position.set(x, Y, z); g.rotation.y = ry; root.add(g);
      box(0.42, 0.05, 0.42, mWood, 0, 0.45, 0, g);
      box(0.42, 0.45, 0.05, mWood, 0, 0.7, -0.2, g);
      [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]].forEach(function(l) { box(0.04, 0.45, 0.04, mRust, l[0], 0.22, l[1], g); });
    }
    chair(tx - 0.75, tz, Math.PI / 2 * 1);
    chair(tx + 0.7, tz + 0.1, -Math.PI / 2 * 1 + 0.25);
    solid(tx, tz, 2.3, 1.2);
    cyl(0.17, 0.14, 0.34, mRust, tx + 2.2, Y + 0.17, tz + 0.1, 12);
    cyl(0.15, 0.15, 0.03, lambert(0x8a8068, 0x0c0b08), tx + 2.2, Y + 0.33, tz + 0.1, 12);   // sable
    solid(tx + 2.2, tz + 0.1, 0.4, 0.4);
  })();

  // --- caisses empilées à côté de la casquette ---
  (function() {
    const cx = HX0 - WALL_T - 1.2, cz = ZB + 1.4;
    box(0.9, 0.7, 0.9, mWood, cx, Y + 0.35, cz);
    box(0.8, 0.6, 0.8, mWood, cx + 0.05, Y + 1.0, cz + 0.05).rotation.y = 0.3;
    box(0.7, 0.6, 1.0, mWood, cx - 0.1, Y + 0.3, cz + 1.1);
    box(0.95, 0.05, 0.95, mSnow, cx, Y + 0.72, cz);
    solid(cx, cz + 0.5, 1.3, 2.2);
  })();

  // --- grilles d'évacuation + plaques de réparation au sol ---
  for (let i = 0; i < 4; i++) {
    const dx = X0 + 4 + rnd() * (X1 - X0 - 8), dz = HZ + 1 + rnd() * (ZF - HZ - 2);
    cyl(0.3, 0.3, 0.03, mMetalDark, dx, Y + 0.015, dz, 14);
  }

  // --- neige : buttes douces (demi-sphères aplaties), pas de dalles plates ---
  const lumpGeo = new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  function lump(x, z, w, h, d) {
    const m = new THREE.Mesh(lumpGeo, mSnow);
    m.position.set(x, Y + 0.02, z);
    m.scale.set(w, h, d);
    m.rotation.y = rnd() * Math.PI;
    root.add(m);
  }
  for (let i = 0; i < 22; i++) {                                              // buttes au hasard
    const sx = X0 + 1 + rnd() * (X1 - X0 - 2), sz = ZB + 0.8 + rnd() * (ZF - ZB - 1.6);
    if (Math.abs(sx - DOORX) < 1.8) continue;                                // le chemin devant la porte reste dégagé
    lump(sx, sz, 0.6 + rnd() * 1.1, 0.07 + rnd() * 0.13, 0.5 + rnd() * 0.9);
  }
  for (let x = X0 + 0.5; x < X1; x += 1.3 + rnd() * 0.6) {                  // congères au pied du muret (devant et fond)
    lump(x, ZF - 0.35, 0.8 + rnd() * 0.6, 0.18 + rnd() * 0.14, 0.4 + rnd() * 0.2);
    if (x < HX0 - WALL_T - 0.6 || x > HX1 + WALL_T + 0.6) lump(x, ZB + 0.35, 0.8 + rnd() * 0.6, 0.18 + rnd() * 0.14, 0.4 + rnd() * 0.2);
  }
  for (let z = ZB + 0.8; z < ZF - 0.5; z += 1.3 + rnd() * 0.6) {            // côtés
    lump(X0 + 0.35, z, 0.4 + rnd() * 0.2, 0.18 + rnd() * 0.14, 0.8 + rnd() * 0.6);
    lump(X1 - 0.35, z, 0.4 + rnd() * 0.2, 0.18 + rnd() * 0.14, 0.8 + rnd() * 0.6);
  }

  // ==========================================
  // LUMIÈRE
  // ==========================================
  // une seule autre lumière ponctuelle (froide) au milieu du toit, le reste est en « emissive »
  const MID_LIGHT_I = 0.4;
  const midLight = new THREE.PointLight(0xaec6ff, 0, 22);
  midLight.position.set((X0 + X1) / 2, Y + 3.2, (HZ + ZF) / 2);
  scene.add(midLight);

  // Les 2 lumières restent toujours dans la scène (intensité 0 quand on n'est pas sur le toit) : ajouter / retirer une
  // lumière obligerait Three.js à recompiler tous les matériaux (petit gel d'écran à chaque montée).
  let active = false;
  function setActive(v) {
    v = !!v;
    if (v === active) return;
    active = v;
    root.visible = v;
    doorLight.intensity = v ? DOOR_LIGHT_I : 0;
    midLight.intensity = v ? MID_LIGHT_I : 0;
  }
  root.visible = false;

  // ==========================================
  // UPDATE
  // ==========================================
  function update(dt, time) {
    // porte
    if (doorT < doorTarget) doorT = Math.min(doorTarget, doorT + dt / 0.9);
    else if (doorT > doorTarget) doorT = Math.max(doorTarget, doorT - dt / 0.9);
    hinge.rotation.y = OPEN_ANGLE * doorT * doorT * (3 - 2 * doorT);
    // ventilos
    for (let i = 0; i < fans.length; i++) fans[i].g.rotation.x += fans[i].sp * dt;
    // feu rouge de l'antenne
    const on = (time % 2.4) < 0.35;
    beacon.visible = on;
    // draps
    for (let i = 0; i < sheets.length; i++) {
      const s = sheets[i];
      s.g.rotation.x = Math.sin(time * 1.3 + s.ph) * 0.08;
      s.g.rotation.z = Math.sin(time * 0.9 + s.ph * 1.4) * 0.05;
    }
  }

  return {
    update: update,
    setActive: setActive,
    root: root,
    bounds: { x0: X0, x1: X1, zBack: ZB, zFront: ZF, y: Y },
    isOnRoof: function(x, z) { return x > X0 && x < X1 && z > ZB && z < ZF; },
    door: {
      isOpen: function() { return doorT > 0.6; },
      isAjar: function() { return doorT > 0.02; },
      setOpen: function(v) { doorTarget = v ? 1 : 0; saveDoor(doorTarget); }
    }
  };
}
