import * as THREE from 'three';

// ==========================================
// BAD THERAPIST — ÉTAGE 7 : LES TROIS CHAMBRES « RÊVE » (places/floor7.js)
// ==========================================
// On y arrive par la porte du sas de l'étage 7 (liftroom.js, option openFloors:[7]) ou par l'ascenseur.
// Plan (vu d'au-dessus, la porte du sas est en bas, la rue est en haut) :
//
//        façade côté rue (fenêtres temps réel)
//   +-----------+---------+---------------------+
//   |  CHAMBRE  |         |                     |
//   |  BLEUE    |  HALL   |   CHAMBRE DE LA     |
//   +-----------+         |   DANSEUSE          |
//   |  CHAMBRE  |         |   (boîte à musique) |
//   |  ROSE     |         |                     |
//   +-----------+----[sas]+---------------------+
//
// - Mêmes dimensions que le toit (23 m x 9 m) : l'étage 7 est juste sous le toit.
// - Toutes les fenêtres sont dans `windows` : apartment.js les donne à livewindow.js (le vrai dehors, avec la neige).
// - La boîte à musique (chambre de la danseuse) : clic = marche / arrêt. Elle joue les mp3 du dossier
//   audio/GirlPiano/ dans un ordre aléatoire, sans jamais rejouer deux fois de suite le même morceau.
//   La liste des mp3 est donnée par girlpiano.php (sinon on lit le listing du dossier par Apache).
//
//   const f7 = buildFloor7(scene, {...});
//   f7.update(dt, time, { active, onFloor });

const MUSIC_DIR = 'audio/GirlPiano/';     // dossier des mp3 (à créer)
const MUSIC_API = 'girlpiano.php';          // renvoie la liste des mp3 en JSON

// ==========================================
// LECTEUR DE PIANO ALÉATOIRE
// ==========================================
function createPianoPlayer() {
  let tracks = null, loading = null;
  let bag = [], last = null;
  let audio = null, ctx = null, gain = null, filter = null, graph = false;
  let wanted = true;                 // la boîte est « remontée » : elle joue dès qu'on est à l'étage
  let curVol = 0, curCut = 20000, cool = 0, fails = 0;

  function load() {
    if (loading) return loading;
    loading = fetch(MUSIC_API)
      .then(function(r) { if (!r.ok) throw new Error('php'); return r.json(); })
      .catch(function() {                                       // pas de PHP : on lit le listing du dossier
        return fetch(MUSIC_DIR).then(function(r) { if (!r.ok) throw new Error('dir'); return r.text(); }).then(function(html) {
          const out = [], re = /href="([^"?#]+\.mp3)"/gi;
          let m;
          while ((m = re.exec(html))) out.push(MUSIC_DIR + m[1].split('/').pop());
          return out;
        });
      })
      .then(function(list) { tracks = Array.isArray(list) ? list : []; })
      .catch(function() { tracks = []; });
    loading.then(function() {
      if (!tracks.length) console.warn('GirlPiano : aucun mp3 trouvé dans ' + MUSIC_DIR);
    });
    return loading;
  }

  function pick() {                                             // tirage au sort « sac » : tous les morceaux passent avant de recommencer
    if (!tracks || !tracks.length) return null;
    if (!bag.length) {
      bag = tracks.slice();
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const t = bag[i]; bag[i] = bag[j]; bag[j] = t;
      }
      if (bag.length > 1 && bag[bag.length - 1] === last) {     // pas le même morceau deux fois de suite
        const t = bag[0]; bag[0] = bag[bag.length - 1]; bag[bag.length - 1] = t;
      }
    }
    last = bag.pop();
    return last;
  }

  function ensureAudio() {
    if (audio) return;
    audio = new Audio();
    audio.preload = 'auto';
    audio.addEventListener('ended', function() { fails = 0; next(); });
    audio.addEventListener('error', function() { fails++; if (fails < 5) next(); });
    try {                                                       // filtre passe-bas : la musique est étouffée à travers les murs
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        ctx = new AC();
        const src = ctx.createMediaElementSource(audio);
        filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 20000;
        gain = ctx.createGain(); gain.gain.value = 0;
        src.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
        graph = true;
      }
    } catch (e) { graph = false; }
  }

  function play() {
    if (!audio) return;
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(function() {});
    const p = audio.play();
    if (p && p.catch) p.catch(function() {});                   // lecture bloquée par le navigateur : on réessaiera
  }

  function next() {
    load().then(function() {
      const t = pick();
      if (!t) return;
      ensureAudio();
      audio.src = t;
      play();
    });
  }

  // v = volume voulu (0..1), c = fréquence de coupure du filtre (Hz)
  function update(dt, v, c) {
    const target = wanted ? v : 0;
    const k = Math.min(1, dt * 3);
    curVol += (target - curVol) * k;
    curCut += (c - curCut) * k;
    if (graph) { gain.gain.value = curVol; filter.frequency.value = curCut; }
    else if (audio) audio.volume = Math.max(0, Math.min(1, curVol));
    cool -= dt;
    if (target > 0.001) {
      if (cool <= 0 && (!audio || audio.paused)) {
        cool = 1.5;
        if (!audio || !audio.src) next(); else play();
      }
    } else if (audio && !audio.paused && curVol < 0.004) {
      audio.pause();                                            // plus personne : on met en pause (reprise au même endroit)
    }
  }

  return {
    update: update,
    isWanted: function() { return wanted; },
    toggle: function() {                                        // appelé par un clic : le navigateur autorise le son
      wanted = !wanted;
      if (wanted) { ensureAudio(); if (ctx && ctx.state === 'suspended') ctx.resume().catch(function() {}); cool = 0; }
      return wanted;
    }
  };
}

// ==========================================
// L'ÉTAGE
// ==========================================
export function buildFloor7(scene, o) {

  const camera = o.camera, canvas = o.canvas, physics = o.physics;
  const LV = o.level === undefined ? 7 : o.level;
  const Y0 = o.y;                                   // hauteur du sol de l'étage 7
  const CX = o.cx;                                  // axe de l'immeuble
  const H = o.wallH;                                // hauteur sous plafond
  const HALF = o.halfWidth || 11.5;
  const XL = CX - HALF, XR = CX + HALF;             // façades gauche / droite
  const ZBK = o.zBack, ZFR = o.zFront;              // mur du fond (sas) / façade côté rue
  const HW = o.hallHalf || 3;                       // demi-largeur du hall (= celle de la cage d'escalier)
  const XA = CX - HW, XB = CX + HW;
  const ZD = ZBK + 4.5;                             // cloison entre la chambre rose et la chambre bleue
  const entry = o.entry || { x: CX, w: 1.25, h: 2.35 };
  const T = 0.12;                                   // épaisseur des murs

  const root = new THREE.Group();                   // tout ce qui se voit (masqué quand on est loin)
  scene.add(root);
  const lightsGroup = new THREE.Group();            // les lumières restent dans la scène (sinon les shaders se recompilent)
  scene.add(lightsGroup);
  const lights = [];
  const windows = [];

  // ---------- outils ----------
  // y = hauteur au-dessus du sol de l'étage (sauf si on donne un parent : alors coordonnées locales)
  function box(w, h, d, mat, x, y, z, parent) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, parent ? y : Y0 + y, z);
    (parent || root).add(m);
    return m;
  }
  function plane(w, h, mat, x, y, z, rx, ry) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, Y0 + y, z);
    if (rx) m.rotation.x = rx;
    if (ry) m.rotation.y = ry;
    root.add(m);
    return m;
  }
  function cyl(rt, rb, h, mat, x, y, z, seg, parent) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 12), mat);
    m.position.set(x, parent ? y : Y0 + y, z);
    (parent || root).add(m);
    return m;
  }
  function ball(r, mat, x, y, z, parent, sx, sy, sz) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat);
    m.position.set(x, parent ? y : Y0 + y, z);
    m.scale.set(sx || 1, sy || 1, sz || 1);
    (parent || root).add(m);
    return m;
  }
  function disc(r, mat, x, y, z) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 40), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, Y0 + y, z);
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
  function lam(color, emissive, map) {
    const p = { color: color, emissive: emissive || 0x000000 };
    if (map) p.map = map;
    return new THREE.MeshLambertMaterial(p);
  }
  function col(x0, x1, z0, z1, active) {
    if (!physics) return;
    const c = { x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), level: LV };
    if (active) c.active = active;
    physics.add(c);
  }
  function solid(cx, cz, w, d) { col(cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2); }
  function addLight(color, intensity, dist, x, y, z) {
    const l = new THREE.PointLight(color, 0, dist);
    l.position.set(x, Y0 + y, z);
    l.userData.base = intensity;
    lightsGroup.add(l);
    lights.push(l);
    return l;
  }

  // ---------- matériaux (ambiance « rêve » : pastel, doux, un peu irréel) ----------
  const mTrim = lam(0xe6dde8, 0x181519);
  const mHall = lam(0xc9bcd6, 0x1d1826);
  const mWallA = lam(0xe9bccf, 0x2e1b25);          // chambre rose
  const mWallB = lam(0xaecbe6, 0x141f2b);          // chambre bleue
  const starTex = canvasTex(256, 256, function(g, w, h) {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#6f69b8'); gr.addColorStop(1, '#a08fd8');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      const x = Math.random() * w, y = Math.random() * h, r = 0.8 + Math.random() * 1.6;
      g.fillStyle = 'rgba(255,248,230,' + (0.5 + Math.random() * 0.5) + ')';
      g.fillRect(x - r / 2, y - r / 2, r, r);
      if (r > 1.9) { g.fillRect(x - r * 2, y - 0.5, r * 4, 1); g.fillRect(x - 0.5, y - r * 2, 1, r * 4); }
    }
    g.strokeStyle = 'rgba(255,240,200,0.55)'; g.lineWidth = 3;            // petit croissant de lune
    g.beginPath(); g.arc(190, 70, 20, 0.6, 5.7); g.stroke();
  }, 4, 1.5);
  const mWallC = lam(0xffffff, 0x1d1b34, starTex);   // chambre de la danseuse : murs étoilés
  const mCeil = lam(0xefe6f3, 0x1d1a22);
  const mWoodP = lam(0xd8b8a0, 0x1d1510);
  const mCloth = lam(0xfbeaf1, 0x2a2024);
  const mCurtain = lam(0xf6dfe9, 0x2a2024);
  const mBlack = lam(0x2a2a30, 0x050506);
  const mSteel = lam(0xb4b8bd, 0x0b0b0c);
  const mGlow = new THREE.MeshBasicMaterial({ color: 0xffe2b0 });
  const mGlowPink = new THREE.MeshBasicMaterial({ color: 0xffc2dc });
  const parquetTex = function(rx, ry) {
    return canvasTex(256, 64, function(g, w, h) {
      g.fillStyle = '#a8825f'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 80; i++) {
        g.fillStyle = 'rgba(' + (Math.random() < 0.5 ? '70,44,24' : '200,160,120') + ',0.22)';
        g.fillRect(Math.random() * w, Math.random() * h, 30 + Math.random() * 90, 1 + Math.random() * 2);
      }
      g.fillStyle = 'rgba(40,24,12,0.5)'; g.fillRect(0, 0, w, 2);
    }, rx, ry);
  };
  const mFloorHall = lam(0xffffff, 0x120d0a, parquetTex(HW * 2 / 1.0, (ZFR - ZBK) / 0.25));
  const mFloorC = lam(0xffffff, 0x140f0b, parquetTex((XR - XB) / 1.0, (ZFR - ZBK) / 0.25));
  const mFloorA = lam(0xc78aa6, 0x23121a);          // moquette rose
  const mFloorB = lam(0xffffff, 0x0b0f14, canvasTex(128, 128, function(g, w, h) {     // damier crème / bleu
    g.fillStyle = '#efe6dc'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#9ec0e0'; g.fillRect(0, 0, w / 2, h / 2); g.fillRect(w / 2, h / 2, w / 2, h / 2);
  }, (XA - XL) / 1.0, (ZFR - ZD) / 1.0));
  const rugTex = canvasTex(256, 256, function(g, w, h) {
    const gr = g.createRadialGradient(128, 128, 10, 128, 128, 128);
    gr.addColorStop(0, '#f6c9dc'); gr.addColorStop(0.7, '#eaa6c4'); gr.addColorStop(1, '#d88cb0');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,245,250,0.8)'; g.lineWidth = 6;
    [40, 78, 112].forEach(function(r) { g.beginPath(); g.arc(128, 128, r, 0, Math.PI * 2); g.stroke(); });
  });
  rugTex.wrapS = rugTex.wrapT = THREE.ClampToEdgeWrapping;
  const mRug = lam(0xffffff, 0x2a1822, rugTex);
  const mRugB = lam(0xf4e4a8, 0x2a2410);
  const mirrorTex = canvasTex(128, 128, function(g, w, h) {
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#a9bccd'); gr.addColorStop(0.45, '#dfe9f1'); gr.addColorStop(0.55, '#a8bbcc'); gr.addColorStop(1, '#8da2b5');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  mirrorTex.wrapS = mirrorTex.wrapT = THREE.ClampToEdgeWrapping;
  const mMirror = new THREE.MeshBasicMaterial({ map: mirrorTex });
  const mView = new THREE.MeshBasicMaterial({ color: 0x8fa3bd });      // vitre : livewindow.js y pose le vrai dehors

  // ==========================================
  // MURS
  // ==========================================
  // mur le long de z, sur la ligne x : mp = face tournée vers +x, mm = face tournée vers -x
  function wallZ(x, za, zb, y0, y1, mp, mm) {
    return box(T, y1 - y0, zb - za, [mp, mm, mTrim, mTrim, mTrim, mTrim], x, (y0 + y1) / 2, (za + zb) / 2);
  }
  // mur le long de x, sur la ligne z : mp = face tournée vers +z, mm = face tournée vers -z
  function wallX(z, xa, xb, y0, y1, mp, mm) {
    return box(xb - xa, y1 - y0, T, [mTrim, mTrim, mTrim, mTrim, mp, mm], (xa + xb) / 2, (y0 + y1) / 2, z);
  }
  // mur le long de z avec des ouvertures [{c, w, h}] (portes) ; les collisions sont posées entre x0c et x1c
  function wallZOpen(x, za, zb, ops, mp, mm, x0c, x1c) {
    let cur = za;
    ops.forEach(function(op) {
      const a = op.c - op.w / 2, b = op.c + op.w / 2;
      if (a > cur + 0.001) { wallZ(x, cur, a, 0, H, mp, mm); col(x0c, x1c, cur, a); }
      wallZ(x, a, b, op.h, H, mp, mm);
      cur = b;
    });
    if (zb > cur + 0.001) { wallZ(x, cur, zb, 0, H, mp, mm); col(x0c, x1c, cur, zb); }
  }

  const DWD = 1.0, DHD = 2.2;                                   // portes des chambres
  const zA = ZBK + 2.25, zB = ZFR - 2.25, zC = (ZBK + ZFR) / 2; // centres des portes

  // façade gauche (chambres rose + bleue) et droite (chambre de la danseuse)
  wallZ(XL - T / 2, ZBK - T, ZD, 0, H, mWallA, mTrim);
  wallZ(XL - T / 2, ZD, ZFR + T, 0, H, mWallB, mTrim);
  col(XL - 0.7, XL, ZBK - 0.7, ZFR + 0.7);
  wallZ(XR + T / 2, ZBK - T, ZFR + T, 0, H, mTrim, mWallC);
  col(XR, XR + 0.7, ZBK - 0.7, ZFR + 0.7);
  // façade côté rue
  wallX(ZFR + T / 2, XL - T, XA, 0, H, mTrim, mWallB);
  wallX(ZFR + T / 2, XA, XB, 0, H, mTrim, mHall);
  wallX(ZFR + T / 2, XB, XR + T, 0, H, mTrim, mWallC);
  col(XL - 0.7, XR + 0.7, ZFR, ZFR + 0.7);
  // mur du fond : chambres (boîtes) ; la partie du hall est faite de plans (le sas dessine déjà sa face côté escalier)
  wallX(ZBK - T / 2, XL - T, XA, 0, H, mWallA, mTrim);
  wallX(ZBK - T / 2, XB, XR + T, 0, H, mWallC, mTrim);
  col(XL - 0.7, XA, ZBK - 0.7, ZBK);
  col(XB, XR + 0.7, ZBK - 0.7, ZBK);
  (function() {
    const a = entry.x - entry.w / 2, b = entry.x + entry.w / 2;
    plane(a - XA, H, mHall, (XA + a) / 2, H / 2, ZBK, 0, 0);
    plane(XB - b, H, mHall, (b + XB) / 2, H / 2, ZBK, 0, 0);
    plane(entry.w, H - entry.h, mHall, entry.x, entry.h + (H - entry.h) / 2, ZBK, 0, 0);
  })();
  // cloisons du hall (avec les portes) et cloison rose / bleue
  wallZOpen(XA, ZBK, ZD, [{ c: zA, w: DWD, h: DHD }], mHall, mWallA, XA - 0.1, XA + 0.1);
  wallZOpen(XA, ZD, ZFR, [{ c: zB, w: DWD, h: DHD }], mHall, mWallB, XA - 0.1, XA + 0.1);
  wallZOpen(XB, ZBK, ZFR, [{ c: zC, w: DWD, h: DHD }], mWallC, mHall, XB - 0.1, XB + 0.1);
  wallX(ZD, XL, XA, 0, H, mWallB, mWallA);
  col(XL, XA, ZD - 0.1, ZD + 0.1);

  // sols et plafonds
  function floorRect(x0, x1, z0, z1, mat) { plane(x1 - x0, z1 - z0, mat, (x0 + x1) / 2, 0, (z0 + z1) / 2, -Math.PI / 2); }
  function ceilRect(x0, x1, z0, z1) { plane(x1 - x0, z1 - z0, mCeil, (x0 + x1) / 2, H, (z0 + z1) / 2, Math.PI / 2); }
  floorRect(XA, XB, ZBK, ZFR, mFloorHall);
  floorRect(XL, XA, ZBK, ZD, mFloorA);
  floorRect(XL, XA, ZD, ZFR, mFloorB);
  floorRect(XB, XR, ZBK, ZFR, mFloorC);
  ceilRect(XL, XR, ZBK, ZFR);

  // ==========================================
  // FENÊTRES (vraies : on voit le dehors en temps réel)
  // ==========================================
  // mur latéral : dir = +1 façade gauche (regarde vers +x), -1 façade droite
  function winSide(dir, z, y, w, h) {
    const x = dir > 0 ? XL : XR;
    windows.push(plane(w, h, mView, x + dir * 0.012, y, z, 0, dir * Math.PI / 2));
    const fx = x + dir * 0.04;
    box(0.06, 0.07, w + 0.14, mTrim, fx, y + h / 2, z);
    box(0.16, 0.06, w + 0.2, mWoodP, x + dir * 0.09, y - h / 2, z);
    [-w / 2, 0, w / 2].forEach(function(dz) { box(0.05, h, 0.05, mTrim, fx, y, z + dz); });
    [-1, 1].forEach(function(s) { box(0.04, h + 0.3, 0.34, mCurtain, x + dir * 0.09, y + 0.05, z + s * (w / 2 + 0.22)); });
    box(0.04, 0.04, w + 1.0, mTrim, x + dir * 0.09, y + h / 2 + 0.22, z);
  }
  // façade côté rue
  function winFront(x, y, w, h) {
    windows.push(plane(w, h, mView, x, y, ZFR - 0.012, 0, Math.PI));
    const fz = ZFR - 0.04;
    box(w + 0.14, 0.07, 0.06, mTrim, x, y + h / 2, fz);
    box(w + 0.2, 0.06, 0.16, mWoodP, x, y - h / 2, ZFR - 0.09);
    [-w / 2, 0, w / 2].forEach(function(dx) { box(0.05, h, 0.05, mTrim, x + dx, y, fz); });
    [-1, 1].forEach(function(s) { box(0.34, h + 0.3, 0.04, mCurtain, x + s * (w / 2 + 0.22), y + 0.05, ZFR - 0.09); });
    box(w + 1.0, 0.04, 0.04, mTrim, x, y + h / 2 + 0.22, ZFR - 0.09);
  }

  winSide(1, zA, 1.45, 1.8, 2.0);                 // chambre rose
  winSide(1, zB, 1.45, 1.8, 2.0);                 // chambre bleue
  winFront(XL + 3.8, 1.45, 1.8, 2.0);
  winFront(CX, 1.5, 3.2, 2.2);                    // grande fenêtre du hall
  winSide(-1, ZBK + 3.0, 1.45, 1.8, 2.0);         // chambre de la danseuse : deux fenêtres à droite et deux sur la rue
  winSide(-1, ZBK + 6.0, 1.45, 1.8, 2.0);
  winFront(XB + 2.6, 1.45, 1.8, 2.0);
  winFront(XB + 6.2, 1.45, 1.8, 2.0);

  // ==========================================
  // PORTES DES CHAMBRES (interactives)
  // ==========================================
  const doors = {};
  const doorList = [];
  const ANGLE = 1.7;
  function addDoor(name, wallLine, zc, dir, mat) {          // dir = -1 : s'ouvre vers -x, +1 : vers +x
    box(0.08, DHD, 0.06, mTrim, wallLine, DHD / 2, zc - DWD / 2 - 0.03);
    box(0.08, DHD, 0.06, mTrim, wallLine, DHD / 2, zc + DWD / 2 + 0.03);
    box(0.08, 0.06, DWD + 0.12, mTrim, wallLine, DHD + 0.03, zc);
    const hinge = new THREE.Group();
    hinge.position.set(wallLine, Y0, zc - DWD / 2);
    root.add(hinge);
    const leaf = new THREE.Group();
    leaf.position.set(0, DHD / 2, DWD / 2);
    hinge.add(leaf);
    box(0.05, DHD - 0.03, DWD - 0.02, mat, 0, 0, 0, leaf);
    box(0.16, 0.05, 0.05, mSteel, 0, -0.05, DWD / 2 - 0.12, leaf);
    const d = { hinge: hinge, leaf: leaf, t: 0, target: 0, dir: dir };
    doors[name] = d;
    doorList.push(d);
    col(wallLine - 0.1, wallLine + 0.1, zc - DWD / 2, zc + DWD / 2, function() { return d.t < 0.3; });
  }
  addDoor('A', XA, zA, -1, lam(0xf0b8d0, 0x2a1620));
  addDoor('B', XA, zB, -1, lam(0xa9c9ee, 0x141c28));
  addDoor('C', XB, zC, 1, lam(0xcdb8f0, 0x1d1830));

  const raycaster = new THREE.Raycaster();
  const mouse = new THREE.Vector2();
  function ray(ev) {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((ev.clientX - r.left) / r.width) * 2 - 1;
    mouse.y = -((ev.clientY - r.top) / r.height) * 2 + 1;
    raycaster.setFromCamera(mouse, camera);
  }
  function pickDoor(ev) {
    ray(ev);
    for (let i = 0; i < doorList.length; i++) {
      const hits = raycaster.intersectObject(doorList[i].leaf, true);
      if (hits.length && hits[0].distance < 3.4) return doorList[i];
    }
    return null;
  }

  // ==========================================
  // MEUBLES
  // ==========================================
  function bed(x, z, frameMat, sheetMat, blanketMat, pillowMat) {      // tête contre le mur du fond (z -)
    const g = new THREE.Group();
    g.position.set(x, Y0, z);
    root.add(g);
    box(1.5, 0.25, 2.1, frameMat, 0, 0.125, 0, g);
    box(1.4, 0.18, 2.0, sheetMat, 0, 0.34, 0, g);
    box(1.44, 0.05, 1.3, blanketMat, 0, 0.46, 0.3, g);
    [-0.33, 0.33].forEach(function(px) { box(0.55, 0.12, 0.35, pillowMat, px, 0.5, -0.7, g); });
    box(1.5, 0.95, 0.08, frameMat, 0, 0.6, -1.04, g);
    solid(x, z, 1.5, 2.1);
    return g;
  }
  function plush(x, y, z, parent) {                                     // petit lapin en peluche
    const m = lam(0xf6ecdc, 0x2a2620);
    ball(0.1, m, x, y + 0.1, z, parent, 1, 1.1, 1);
    ball(0.075, m, x, y + 0.25, z + 0.02, parent);
    ball(0.025, m, x - 0.04, y + 0.36, z + 0.02, parent, 0.6, 2.2, 0.6);
    ball(0.025, m, x + 0.04, y + 0.36, z + 0.02, parent, 0.6, 2.2, 0.6);
  }
  function nightstand(x, z, glow, lightMat) {
    box(0.45, 0.5, 0.4, mWoodP, x, 0.25, z);
    cyl(0.04, 0.06, 0.12, mBlack, x, 0.56, z, 10);
    cyl(0.09, 0.14, 0.2, glow || mGlow, x, 0.74, z, 14);
    solid(x, z, 0.45, 0.4);
  }
  function wardrobe(x, z, w) {                                          // contre la cloison (face vers -z)
    box(w, 2.2, 0.55, mWoodP, x, 1.1, z);
    box(0.03, 2.0, 0.02, mBlack, x, 1.1, z - 0.285);
    box(0.04, 0.2, 0.04, mSteel, x - 0.1, 1.1, z - 0.3);
    box(0.04, 0.2, 0.04, mSteel, x + 0.1, 1.1, z - 0.3);
    solid(x, z, w, 0.55);
  }
  function bookshelf(x, z) {                                            // contre la cloison (face vers +z)
    box(1.2, 1.9, 0.35, mWoodP, x, 0.95, z);
    const cols = [0xe58fb2, 0x8fb4e5, 0xf2d28a, 0xa59be0, 0x9fd9c0];
    for (let r = 0; r < 4; r++) {
      box(1.14, 0.03, 0.34, mTrim, x, 0.3 + r * 0.45, z + 0.01);
      for (let i = 0; i < 9; i++) {
        const bh = 0.25 + (i * 7 % 5) * 0.02;
        box(0.09, bh, 0.22, lam(cols[(i + r) % cols.length], 0x151515), x - 0.5 + i * 0.125, 0.33 + r * 0.45 + bh / 2, z + 0.06);
      }
    }
    solid(x, z, 1.2, 0.35);
  }
  function stool(x, z) { cyl(0.17, 0.15, 0.04, mCloth, x, 0.42, z, 14); cyl(0.03, 0.03, 0.4, mWoodP, x, 0.2, z, 8); }
  function armchair(x, z, ry) {
    const g = new THREE.Group();
    g.position.set(x, Y0, z); g.rotation.y = ry;
    root.add(g);
    const m = lam(0xe8a8c6, 0x2a1620);
    box(0.9, 0.28, 0.85, m, 0, 0.24, 0, g);
    box(0.9, 0.7, 0.18, m, 0, 0.7, -0.33, g);
    box(0.16, 0.5, 0.85, m, -0.5, 0.4, 0, g);
    box(0.16, 0.5, 0.85, m, 0.5, 0.4, 0, g);
    box(0.7, 0.12, 0.6, lam(0xf6d4e4, 0x2a1a22), 0, 0.44, 0.05, g);
    solid(x, z, 1.2, 1.0);
  }
  function pendant(x, z, mat, len) {
    cyl(0.005, 0.005, len, mTrim, x, H - len / 2, z, 4);
    ball(0.13, mat || mGlow, x, H - len - 0.1, z);
  }
  function stars(x, z, n, spread, y) {                                  // étoiles en papier suspendues
    for (let i = 0; i < n; i++) {
      const a = i * 2.4, rr = (i % 3 + 1) * spread / 3;
      const sx = x + Math.cos(a) * rr, sz = z + Math.sin(a) * rr, sy = y - (i % 4) * 0.25;
      cyl(0.003, 0.003, H - sy, mTrim, sx, (H + sy) / 2, sz, 3);
      const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.09), i % 2 ? mGlow : mGlowPink);
      st.position.set(sx, Y0 + sy, sz);
      st.scale.set(1, 1.4, 1);
      root.add(st);
    }
  }
  function painting(x, z, ry, w, h, c1, c2) {                           // tableau sur une cloison (ry = +-PI/2)
    const t = canvasTex(128, 96, function(g, cw, ch) {
      const gr = g.createLinearGradient(0, 0, 0, ch);
      gr.addColorStop(0, c1); gr.addColorStop(1, c2);
      g.fillStyle = gr; g.fillRect(0, 0, cw, ch);
      g.fillStyle = 'rgba(255,248,225,0.95)'; g.beginPath(); g.arc(cw * 0.68, ch * 0.32, 13, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(30,25,60,0.55)'; g.fillRect(0, ch * 0.72, cw, ch * 0.28);
    });
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    plane(w, h, new THREE.MeshBasicMaterial({ map: t }), x, 1.6, z, 0, ry);
    const fr = lam(0xf1e6ee, 0x181519);
    box(0.03, h + 0.1, 0.05, fr, x, 1.6, z - w / 2 - 0.025);
    box(0.03, h + 0.1, 0.05, fr, x, 1.6, z + w / 2 + 0.025);
    box(0.03, 0.05, w + 0.1, fr, x, 1.6 + h / 2 + 0.025, z);
    box(0.03, 0.05, w + 0.1, fr, x, 1.6 - h / 2 - 0.025, z);
  }

  // ==========================================
  // HALL
  // ==========================================
  plane(1.5, ZFR - ZBK - 1.0, mRugB, CX, 0.01, (ZBK + ZFR) / 2, -Math.PI / 2);                  // tapis long
  painting(XA + 0.08, (zA + zB) / 2, Math.PI / 2, 1.3, 0.9, '#7c6fc0', '#e7a5c3');
  painting(XB - 0.08, ZBK + 1.6, -Math.PI / 2, 0.9, 0.7, '#5f8fd0', '#f3d6a8');
  painting(XB - 0.08, ZFR - 1.6, -Math.PI / 2, 0.9, 0.7, '#e59ab9', '#7a6bc0');
  [-1, 1].forEach(function(s) { pendant(CX + s * 1.4, (ZBK + ZFR) / 2 + s * 1.5, mGlowPink, 0.5); });
  box(1.6, 0.4, 0.5, lam(0xa88ccf, 0x1a1428), CX, 0.2, ZFR - 0.45);                             // banc devant la grande fenêtre
  box(1.5, 0.12, 0.46, lam(0xf1c4d8, 0x2a1a22), CX, 0.46, ZFR - 0.45);
  solid(CX, ZFR - 0.45, 1.6, 0.5);
  (function() {                                                                                    // plante
    const px = XA + 0.5, pz = ZFR - 0.5, leaf = lam(0x6fae78, 0x0f1f12);
    cyl(0.2, 0.15, 0.45, mBlack, px, 0.22, pz, 14);
    for (let i = 0; i < 7; i++) ball(0.13, leaf, px + Math.cos(i * 0.9) * 0.1, 0.65 + (i % 3) * 0.16, pz + Math.sin(i * 0.9) * 0.1, null, 0.7, 1.7, 0.7);
    solid(px, pz, 0.45, 0.45);
  })();
  addLight(0xffe0c0, 0.5, 11, CX, H - 0.4, (ZBK + ZFR) / 2);

  // ==========================================
  // CHAMBRE ROSE (rêve de poupée)
  // ==========================================
  const roseCx = (XL + XA) / 2;
  bed(roseCx + 1.4, ZBK + 1.05, lam(0xf6d4e4, 0x2a1a22), lam(0xfdf3f7, 0x30282c), lam(0xe98db4, 0x30121e), lam(0xffffff, 0x30282c));
  (function() { const g = new THREE.Group(); g.position.set(roseCx + 1.4, Y0 + 0.49, ZBK + 0.95); root.add(g); plush(0, 0, 0, g); })();
  nightstand(roseCx + 2.5, ZBK + 0.3, mGlowPink);
  wardrobe(roseCx - 1.4, ZD - 0.3, 1.7);
  disc(1.3, mRug, roseCx - 0.6, 0.012, ZBK + 3.0);
  stars(roseCx + 1.4, ZBK + 1.6, 7, 1.3, 2.4);
  pendant(roseCx - 0.6, ZBK + 3.0, mGlowPink, 0.6);
  addLight(0xffc4de, 0.6, 8, roseCx, H - 0.5, ZBK + 2.6);

  // ==========================================
  // CHAMBRE BLEUE (salon de thé)
  // ==========================================
  const bleuCx = (XL + XA) / 2;
  (function() {                                                                                    // banquette contre la cloison
    box(2.3, 0.4, 0.9, lam(0x7da6d8, 0x101a28), bleuCx - 1.2, 0.2, ZD + 0.55);
    box(2.3, 0.7, 0.18, lam(0x7da6d8, 0x101a28), bleuCx - 1.2, 0.65, ZD + 0.14);
    box(0.55, 0.14, 0.4, lam(0xfdf3d0, 0x2a2618), bleuCx - 1.9, 0.47, ZD + 0.6);
    solid(bleuCx - 1.2, ZD + 0.55, 2.3, 0.9);
  })();
  bookshelf(bleuCx + 2.2, ZD + 0.2);
  (function() {                                                                                    // table de thé + deux tabourets
    const tx = bleuCx - 0.8, tz = ZFR - 1.7;
    cyl(0.45, 0.45, 0.04, mCloth, tx, 0.66, tz, 24);
    cyl(0.05, 0.06, 0.64, mWoodP, tx, 0.32, tz, 10);
    cyl(0.22, 0.26, 0.04, mWoodP, tx, 0.02, tz, 18);
    cyl(0.1, 0.1, 0.08, lam(0xffffff, 0x2a2a2a), tx - 0.1, 0.72, tz, 14);                        // théière
    ball(0.1, lam(0xf5f5f5, 0x2a2a2a), tx - 0.1, 0.8, tz, null, 1, 0.9, 1);
    cyl(0.04, 0.03, 0.05, lam(0xf5f5f5, 0x2a2a2a), tx + 0.15, 0.71, tz + 0.1, 10);               // tasse
    stool(tx + 0.75, tz); stool(tx - 0.75, tz);
    solid(tx, tz, 1.0, 1.0);
  })();
  stars(bleuCx + 0.5, (ZD + ZFR) / 2, 6, 1.6, 2.35);
  pendant(bleuCx - 0.8, ZFR - 1.7, mGlow, 0.5);
  addLight(0xb8d4ff, 0.55, 8, bleuCx, H - 0.5, (ZD + ZFR) / 2);

  // ==========================================
  // CHAMBRE DE LA DANSEUSE
  // ==========================================
  const cCx = (XB + XR) / 2;
  const BOX_X = cCx, BOX_Z = (ZBK + ZFR) / 2 + 0.2;                 // table et boîte à musique : au centre
  disc(2.5, mRug, BOX_X, 0.012, BOX_Z);
  bed(XR - 1.1, ZBK + 1.05, lam(0xe0d4f6, 0x1a1628), lam(0xf6f0ff, 0x28242e), lam(0xb9a5e8, 0x1a1230), lam(0xffffff, 0x28242e));
  nightstand(XR - 2.3, ZBK + 0.3, mGlowPink);
  armchair(XR - 1.0, ZFR - 1.1, Math.PI + 0.8);
  (function() {                                                                                    // lampadaire
    const lx = XB + 0.7, lz = ZFR - 0.7;
    cyl(0.18, 0.2, 0.04, mBlack, lx, 0.02, lz, 14);
    cyl(0.015, 0.015, 1.5, mBlack, lx, 0.78, lz, 6);
    ball(0.17, mGlowPink, lx, 1.65, lz, null, 1, 1.2, 1);
    solid(lx, lz, 0.4, 0.4);
  })();
  (function() {                                                                                    // miroir mural + barre de danse
    const mx = cCx - 1.2;
    plane(3.2, 2.0, mMirror, mx, 1.35, ZBK + 0.012, 0, 0);
    box(3.36, 0.08, 0.04, mTrim, mx, 2.39, ZBK + 0.03);
    box(3.36, 0.08, 0.04, mTrim, mx, 0.31, ZBK + 0.03);
    box(0.08, 2.0, 0.04, mTrim, mx - 1.64, 1.35, ZBK + 0.03);
    box(0.08, 2.0, 0.04, mTrim, mx + 1.64, 1.35, ZBK + 0.03);
    const bar = cyl(0.025, 0.025, 3.0, mWoodP, mx, 1.0, ZBK + 0.5, 10);
    bar.rotation.z = Math.PI / 2;
    [-1.4, 1.4].forEach(function(dx) { box(0.04, 0.04, 0.45, mSteel, mx + dx, 1.0, ZBK + 0.27); });
    col(mx - 1.6, mx + 1.6, ZBK, ZBK + 0.6);
  })();
  stars(BOX_X, BOX_Z, 9, 2.2, 2.4);
  pendant(BOX_X, BOX_Z, mGlowPink, 0.7);
  addLight(0xffd2e8, 0.8, 12, BOX_X, H - 0.5, BOX_Z);

  // ----- table + boîte à musique + danseuse -----
  const tbl = new THREE.Group();
  tbl.position.set(BOX_X, Y0, BOX_Z);
  root.add(tbl);
  cyl(0.36, 0.44, 0.22, mCloth, 0, 0.55, 0, 24, tbl);                // nappe en dentelle
  cyl(0.38, 0.38, 0.04, mWoodP, 0, 0.66, 0, 28, tbl);
  cyl(0.04, 0.05, 0.5, mWoodP, 0, 0.3, 0, 10, tbl);
  cyl(0.22, 0.26, 0.04, mWoodP, 0, 0.02, 0, 20, tbl);
  solid(BOX_X, BOX_Z, 0.9, 0.9);

  const mb = new THREE.Group();                                       // la boîte, posée sur le plateau
  mb.position.set(0, 0.68, 0);
  tbl.add(mb);
  const mLacquer = lam(0xf2a8c6, 0x3a1a28);
  box(0.34, 0.11, 0.26, mLacquer, 0, 0.055, 0, mb);
  box(0.3, 0.012, 0.22, lam(0xc24468, 0x300c18), 0, 0.112, 0, mb);   // velours rouge
  box(0.36, 0.015, 0.28, mTrim, 0, 0.0075, 0, mb);
  const lid = new THREE.Group();                                      // couvercle ouvert, charnière à l'arrière
  lid.position.set(0, 0.11, -0.13);
  lid.rotation.x = -1.85;
  mb.add(lid);
  box(0.34, 0.02, 0.26, mLacquer, 0, 0.01, 0.13, lid);
  const lidMirror = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.22), mMirror);   // miroir à l'intérieur du couvercle
  lidMirror.rotation.x = Math.PI / 2;
  lidMirror.position.set(0, -0.001, 0.13);
  lid.add(lidMirror);
  cyl(0.03, 0.03, 0.012, new THREE.MeshBasicMaterial({ color: 0xe8c777 }), 0, 0.12, 0, 14, mb);   // socle doré

  const dancer = new THREE.Group();                                   // la danseuse (tourne sur elle-même)
  dancer.position.set(0, 0.126, 0);
  dancer.scale.set(1.5, 1.5, 1.5);
  mb.add(dancer);
  const mSkin = lam(0xf2cdb8, 0x2a1d18);
  const mTutu = lam(0xfff3f8, 0x3a3034);
  const mBodice = lam(0xf29cc0, 0x3a1a28);
  const mHair = lam(0x3a2418, 0x0a0605);
  cyl(0.004, 0.004, 0.05, mSkin, -0.01, 0.025, 0, 6, dancer);
  cyl(0.004, 0.004, 0.05, mSkin, 0.01, 0.025, 0, 6, dancer);
  cyl(0.056, 0.07, 0.012, mTutu, 0, 0.056, 0, 20, dancer);
  cyl(0.012, 0.014, 0.04, mBodice, 0, 0.082, 0, 10, dancer);
  ball(0.015, mSkin, 0, 0.113, 0, dancer);
  ball(0.009, mHair, 0, 0.127, -0.008, dancer);
  const arms = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.004, 6, 18), mSkin);   // bras arrondis au-dessus de la tête
  arms.position.set(0, 0.14, 0);
  arms.scale.set(1, 1.3, 1);
  dancer.add(arms);

  const piano = createPianoPlayer();
  let spin = 0, spinSpeed = 0;

  // clic sur la table / la boîte : marche / arrêt
  function pickBox(ev) {
    ray(ev);
    const hits = raycaster.intersectObject(tbl, true);
    return (hits.length && hits[0].distance < 3.4) ? hits[0] : null;
  }
  canvas.addEventListener('mousemove', function(ev) { if (pickDoor(ev) || pickBox(ev)) canvas.style.cursor = 'pointer'; });
  canvas.addEventListener('click', function(ev) {
    const d = pickDoor(ev);
    if (d) { d.target = d.target ? 0 : 1; return; }
    if (pickBox(ev)) piano.toggle();
  });

  // ==========================================
  // UPDATE
  // ==========================================
  let wasActive = null, wasLit = null;

  // son de la boîte à musique selon l'endroit : plein dans la chambre, étouffé dans le hall (plus fort porte ouverte)
  function soundTarget(px, pz, onFloor) {
    if (!onFloor) return { v: 0, c: 20000 };
    if (px > XB && px < XR && pz > ZBK && pz < ZFR) {
      const d = Math.hypot(px - BOX_X, pz - BOX_Z);
      return { v: 0.8 - 0.35 * Math.min(1, d / 9), c: 20000 };
    }
    if (pz > ZBK && Math.abs(px - CX) < HW) return { v: 0.12 + 0.35 * doors.C.t, c: 900 + 6000 * doors.C.t };
    if (pz > ZBK) return { v: 0.07, c: 700 };           // chambres rose et bleue
    return { v: 0.03, c: 600 };                         // sas, porte fermée
  }

  // st.active : l'étage est visible (on est à l'étage 7, dans l'escalier ou dans l'ascenseur) ; st.onFloor : on est à l'étage 7
  function update(dt, time, st) {
    const active = !!st.active, lit = !!st.onFloor;
    if (active !== wasActive) { root.visible = active; wasActive = active; }
    if (lit !== wasLit) {
      lights.forEach(function(l) { l.intensity = lit ? l.userData.base : 0; });
      wasLit = lit;
    }
    if (active) {
      doorList.forEach(function(d) {
        if (d.t < d.target) d.t = Math.min(d.target, d.t + dt / 0.8);
        else if (d.t > d.target) d.t = Math.max(d.target, d.t - dt / 0.8);
        d.hinge.rotation.y = d.dir * ANGLE * d.t * d.t * (3 - 2 * d.t);
      });
      spinSpeed += ((piano.isWanted() ? 1.8 : 0) - spinSpeed) * Math.min(1, dt * 1.5);     // elle accélère / ralentit en douceur
      spin += spinSpeed * dt;
      dancer.rotation.y = spin;
      dancer.position.y = 0.126 + Math.sin(time * 3) * 0.0012 * spinSpeed;
    }
    const s = soundTarget(camera.position.x, camera.position.z, lit);
    piano.update(dt, s.v, s.c);
  }

  return {
    update: update,
    root: root,
    windows: windows,
    doors: doors,
    music: piano,
    bounds: { x0: XL, x1: XR, z0: ZBK, z1: ZFR, y: Y0, yTop: Y0 + H },
    isInside: function(x, z) { return x > XL && x < XR && z > ZBK && z < ZFR; }
  };
}

// ==========================================
// ENVELOPPE DE L'ÉTAGE 7 : LE MÊME RECTANGLE QUE L'ÉTAGE 6 ET LE RDC
// ==========================================
// Le hall et les trois chambres ne bougent pas (23 m x 9 m, leurs fenêtres restent justes). On comble les vides
// autour avec des volumes fermés (jamais visités) pour que l'étage 7 ait la même emprise :
//   x de cx - halfW à cx + halfW, z de la cage d'escalier (zBack) jusqu'à la façade du rectangle (zFront).
// o = { y, wallH, cx, halfW, zBack, zFront, bounds (= floor7.bounds), coreHalf, color }
export function buildFloor7Shell(scene, o) {
  const Y0 = o.y, H = o.wallH;
  const CX = o.cx || 0, HWD = o.halfW;
  const ZB = o.zBack, ZF = o.zFront;
  const b = o.bounds;                       // façades (x0, x1), mur du fond (z0), façade côté rue (z1)
  const T = 0.12;                           // épaisseur des murs de floor7.js
  const CORE = o.coreHalf || 3.26;          // cage d'escalier (±3,2) + marge
  const xl = b.x0 - T, xr = b.x1 + T, zBk = b.z0 - T, zFr = b.z1 + T;   // faces extérieures des murs
  const mat = new THREE.MeshLambertMaterial({ color: o.color || 0x4d3a33, emissive: 0x0c0907 });
  const g = new THREE.Group();
  g.name = 'floor7-shell';
  scene.add(g);

  function slab(x0, x1, z0, z1) {
    if (x1 - x0 < 0.05 || z1 - z0 < 0.05) return;
    const y0 = -0.21, y1 = H + 0.19;        // du dessous du plancher jusqu'à 2 cm sous le sol du toit (étage 8) : pas de fente
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
    m.position.set((x0 + x1) / 2, Y0 + (y0 + y1) / 2, (z0 + z1) / 2);
    m.raycast = function() {};              // jamais cliquable
    g.add(m);
  }

  slab(CX - HWD, xl, ZB, ZF);               // bande gauche (toute la profondeur)
  slab(xr, CX + HWD, ZB, ZF);               // bande droite
  slab(CX - HWD, CX - CORE, ZB, zBk);       // derrière la chambre rose, à gauche de la cage d'escalier
  slab(CX + CORE, CX + HWD, ZB, zBk);       // derrière la chambre danseuse, à droite de la cage
  slab(xl, xr, zFr, ZF);                    // devant la façade, jusqu'au bord du rectangle

  return { group: g };
}
