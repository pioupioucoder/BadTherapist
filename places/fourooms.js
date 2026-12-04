import * as THREE from 'three';

// ====================================================================
// BAD THERAPIST — CHAMBRE DREAMCORE (places/fourooms.js)
// ====================================================================
// ⚠ RAPPEL : le jeu est en ANGLAIS. Tout texte VISIBLE en jeu (papier, étiquettes,
//   boutons...) doit être en anglais. Les commentaires du code peuvent rester en français.
//
// Une des 4 portes du couloir devient VRAIE : on l'ouvre / la ferme par clic, et derrière
// il y a une chambre vintage délabrée (ambiance dreamcore / liminale) :
//   - AUCUNE fenêtre : une seule ampoule au milieu, les bords de la pièce restent sombres
//   - un grand tableau vert d'école qui affiche images/tableau.png (taille adaptée à l'image)
//   - un carton vintage par terre, avec deux rabats qui s'ouvrent / se ferment par clic ;
//     un bout de papier (images/cartonnote.png) est collé sur le dessus d'un rabat ;
//     dedans : 2 enveloppes (realitem/0001.html = Blue Butterfly, realitem/0006.html = Friend) :
//     un clic ouvre la page HTML en grand par-dessus le jeu (petit écran vintage déplaçable ; bouton Close / Échap pour fermer)
//   - une armoire à 2 portes cliquables (une peluche My Melody à l'intérieur), un fauteuil, un tapis usé, du papier peint qui se décolle
//   - le jeu RETIENT l'état de la porte, des 2 rabats et de l'armoire (localStorage + getSaveState)
//
// ── UTILISATION (dans apartment.js, là où tu appelles buildCorridor) ──
//   const corridor = buildCorridor(scene, { wallH: 3.6, nearZ: 0, physics: physics, skipDoors: [-2.5, -7.5] });
//   const fourooms = buildFourooms(scene, { camera: camera, canvas: canvas, physics: physics,
//                                          corridor: corridor, doorIndex: 0, level: 6 });
//   ... et dans la boucle : fourooms.update(dt, time);
//
//   skipDoors: [..., -7.5]  (dans corridor.js) perce le mur et retire la porte décorative à ce z
//   (-2.5 = salle de bain, déjà à toi ; -7.5 = cette pièce).
//   doorIndex 0 = porte z -7.5 (gauche) | 1 = z -2.5 (droite) | 2 = z 2.5 (gauche) | 3 = z 7.5 (droite)
//
// Options facultatives : boardImage ('images/tableau.png'), paperImage ('images/cartonnote.png'),
//   messages ([{ id, title, url, seal }, ...] : les enveloppes du carton),
//   useLocalStorage (true), wallH (3.2 : hauteur sous plafond)
//
// Sauvegarde : fourooms.getSaveState() / fourooms.applySaveState(s) si apartment.js a son propre système.

export const FOUR_DOORS = [
    { z: -7.5, right: false, color: 0x8a4a2a },
    { z: -2.5, right: true,  color: 0x6a3a5a },
    { z:  2.5, right: false, color: 0x5a5a3a },
    { z:  7.5, right: true,  color: 0x7a4a4a }
];

const HALL_W = 5;          // largeur du couloir (corridor.js)
export const ROOM_D = 7;   // profondeur de la pièce (u : on s'éloigne de la porte)
export const ROOM_W = 6;   // largeur de la pièce (v : de gauche à droite en entrant)
const OPEN_HW = 0.625;     // demi-largeur libre de la porte (= GAP_W / 2 du trou dans corridor.js)
const OPEN_H = 2.35;       // hauteur libre de la porte (= GAP_H du trou dans corridor.js)

function makeRng(seed) {
    let a = seed >>> 0;
    return function() {
        a |= 0; a = a + 0x6D2B79F5 | 0;
        let t = Math.imul(a ^ a >>> 15, 1 | a);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
}

function setSRGB(t) {
    if (THREE.SRGBColorSpace !== undefined && 'colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace;
    else if (THREE.sRGBEncoding !== undefined) t.encoding = THREE.sRGBEncoding;
}

function approach(cur, target, step) {
    const d = target - cur;
    return cur + Math.sign(d) * Math.min(Math.abs(d), step);
}
function ease(t) { return t * t * (3 - 2 * t); }

// o = { camera, canvas, physics, corridor, doorIndex, level, boardImage, paperImage, useLocalStorage, wallH }
export function buildFourooms(scene, o) {
    o = o || {};
    const camera = o.camera;
    const canvas = o.canvas;
    const physics = o.physics;
    const level = (o.level === undefined) ? 6 : o.level;
    const idx = o.doorIndex || 0;
    // o.side = 'left' | 'right' : permet de placer la pièce sur l'autre mur du couloir
    const D = Object.assign({}, FOUR_DOORS[idx] || FOUR_DOORS[0]);
    if (o.side) D.right = o.side === 'right';
    console.log('[BT] fourooms v3 : mur ' + (D.right ? 'DROIT' : 'GAUCHE'));
    const H = o.wallH || 3.2;
    // legacyIndex : garde l'ancien numéro pour la sauvegarde et l'aspect (taches...) quand la porte change d'emplacement
    const keyIdx = (o.legacyIndex !== undefined) ? o.legacyIndex : idx;
    const rnd = makeRng(4242 + keyIdx * 77);

    const rootPos = (o.corridor && o.corridor.root) ? o.corridor.root.position : new THREE.Vector3(0, 0, 0);
    const wallX = rootPos.x + (D.right ? HALL_W / 2 : -HALL_W / 2);
    const doorZ = rootPos.z + D.z;

    // Repère local de la pièce : x = u (vers l'intérieur), z = v (latéral), y = haut. Origine = seuil de la porte.
    const room = new THREE.Group();
    room.position.set(wallX, 0, doorZ);
    room.rotation.y = D.right ? 0 : Math.PI;
    scene.add(room);

    function toWorld(u, v) { return D.right ? { x: wallX + u, z: doorZ + v } : { x: wallX - u, z: doorZ - v }; }
    function toLocal(x, z) { return D.right ? { u: x - wallX, v: z - doorZ } : { u: wallX - x, v: doorZ - z }; }
    function rect(u0, u1, v0, v1, extra) {
        if (!physics || !physics.add) return;
        const a = toWorld(u0, v0), b = toWorld(u1, v1);
        const r = { x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), z0: Math.min(a.z, b.z), z1: Math.max(a.z, b.z), level: level };
        physics.add(Object.assign(r, extra || {}));
    }

    // ─── OUTILS ──────────────────────────────────────────────────
    function canvasTex(w, h, fn) {
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        fn(c.getContext('2d'), w, h);
        const t = new THREE.CanvasTexture(c);
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        return t;
    }
    function lam(color, extra) { return new THREE.MeshLambertMaterial(Object.assign({ color: color }, extra || {})); }
    function box(w, h, d, mat, u, y, v, parent) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        m.position.set(u, y, v);
        (parent || room).add(m);
        return m;
    }
    function plane(w, h, mat, u, y, v, rx, ry, parent) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
        m.position.set(u, y, v);
        if (rx) m.rotation.x = rx;
        if (ry) m.rotation.y = ry;
        (parent || room).add(m);
        return m;
    }
    function hex(c) { return '#' + ('000000' + c.toString(16)).slice(-6); }
    function noop() {}

    // ─── TEXTURES ────────────────────────────────────────────────
    // Papier peint jaune passé + soubassement en bois, taches, coulures, plaques arrachées
    const wallTex = canvasTex(256, 512, function(ctx, w, h) {
        ctx.fillStyle = '#8f8458'; ctx.fillRect(0, 0, w, h);
        for (let x = 0; x < w; x += 32) { ctx.fillStyle = 'rgba(70,58,24,0.16)'; ctx.fillRect(x, 0, 16, h); }
        const dy = Math.floor(h * 0.72);
        ctx.fillStyle = 'rgba(50,66,42,0.30)';
        for (let row = 0, y = 20; y < dy - 10; y += 48, row++) {
            for (let i = 0; i < 8; i++) {
                const cx = (16 + 32 * i + (row % 2) * 16) % w;
                [cx, cx - w].forEach(function(px) {
                    ctx.beginPath();
                    ctx.moveTo(px, y - 9); ctx.lineTo(px + 6, y); ctx.lineTo(px, y + 9); ctx.lineTo(px - 6, y);
                    ctx.closePath(); ctx.fill();
                });
            }
        }
        for (let i = 0; i < 9; i++) {
            const x = rnd() * w, y = rnd() * dy, r = 30 + rnd() * 70;
            const g = ctx.createRadialGradient(x, y, 2, x, y, r);
            g.addColorStop(0, 'rgba(40,28,10,0.38)'); g.addColorStop(1, 'rgba(40,28,10,0)');
            ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
        }
        for (let i = 0; i < 6; i++) {
            const x = rnd() * w, len = 120 + rnd() * 220, wd = 8 + rnd() * 12;
            const g = ctx.createLinearGradient(0, 0, 0, len);
            g.addColorStop(0, 'rgba(30,24,10,0.5)'); g.addColorStop(1, 'rgba(30,24,10,0)');
            ctx.fillStyle = g; ctx.fillRect(x, 0, wd, len);
        }
        for (let i = 0; i < 4; i++) {
            const cx = rnd() * w, cy = rnd() * (dy - 60), r = 14 + rnd() * 26;
            ctx.fillStyle = '#a9a08a'; ctx.beginPath();
            for (let k = 0; k < 6; k++) {
                const a = k / 6 * Math.PI * 2, rr = r * (0.6 + rnd() * 0.6);
                ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
            }
            ctx.closePath(); ctx.fill();
        }
        ctx.fillStyle = '#32231a'; ctx.fillRect(0, dy, w, h - dy);
        for (let x = 0; x < w; x += 64) {
            ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(x, dy, 3, h - dy);
            ctx.strokeStyle = 'rgba(255,220,170,0.07)'; ctx.strokeRect(x + 10, dy + 18, 44, h - dy - 36);
        }
        ctx.fillStyle = '#4a3424'; ctx.fillRect(0, dy - 6, w, 10);
        const mg = ctx.createLinearGradient(0, h - 90, 0, h);
        mg.addColorStop(0, 'rgba(10,20,10,0)'); mg.addColorStop(1, 'rgba(10,20,10,0.55)');
        ctx.fillStyle = mg; ctx.fillRect(0, h - 90, w, 90);
        for (let i = 0; i < 500; i++) { ctx.fillStyle = 'rgba(0,0,0,0.08)'; ctx.fillRect(rnd() * w, rnd() * h, 2, 2); }
    });
    function wallMat(len) {
        const t = wallTex.clone();
        t.needsUpdate = true;
        t.repeat.set(Math.max(0.3, len / 2), 1);
        return lam(0xb8ae92, { map: t });
    }

    const floorTex = canvasTex(512, 512, function(ctx, w, h) {
        ctx.fillStyle = '#2c2016'; ctx.fillRect(0, 0, w, h);
        for (let r = 0; r < 8; r++) {
            let x = -rnd() * 120;
            while (x < w) {
                const len = 110 + rnd() * 150, v = 52 + rnd() * 34;
                ctx.fillStyle = 'rgb(' + (v + 22) + ',' + (v + 2) + ',' + (v - 14) + ')';
                ctx.fillRect(x + 1, r * 64 + 1, len - 2, 62);
                ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x, r * 64, 2, 64);
                x += len;
            }
            ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(0, r * 64, w, 2);
        }
        for (let i = 0; i < 14; i++) {
            const x = rnd() * w, y = rnd() * h, rr = 25 + rnd() * 60;
            const g = ctx.createRadialGradient(x, y, 2, x, y, rr);
            g.addColorStop(0, 'rgba(10,6,2,0.5)'); g.addColorStop(1, 'rgba(10,6,2,0)');
            ctx.fillStyle = g; ctx.fillRect(x - rr, y - rr, rr * 2, rr * 2);
        }
        for (let i = 0; i < 40; i++) {
            ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath();
            const x = rnd() * w, y = rnd() * h;
            ctx.moveTo(x, y); ctx.lineTo(x + (rnd() - 0.5) * 50, y + (rnd() - 0.5) * 8); ctx.stroke();
        }
    });
    floorTex.repeat.set(ROOM_D / 2.5, ROOM_W / 2.5);

    const ceilTex = canvasTex(256, 256, function(ctx, w, h) {
        ctx.fillStyle = '#58503f'; ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 8; i++) {
            const x = rnd() * w, y = rnd() * h, rr = 30 + rnd() * 60;
            const g = ctx.createRadialGradient(x, y, 4, x, y, rr);
            g.addColorStop(0, 'rgba(40,28,8,0.5)'); g.addColorStop(0.7, 'rgba(40,28,8,0.2)'); g.addColorStop(1, 'rgba(40,28,8,0)');
            ctx.fillStyle = g; ctx.fillRect(x - rr, y - rr, rr * 2, rr * 2);
        }
        ctx.strokeStyle = 'rgba(15,10,5,0.6)'; ctx.lineWidth = 1.5; ctx.beginPath();
        let cx = rnd() * w, cy = 0; ctx.moveTo(cx, cy);
        while (cy < h) { cx += (rnd() - 0.5) * 30; cy += 14 + rnd() * 16; ctx.lineTo(cx, cy); }
        ctx.stroke();
    });
    ceilTex.repeat.set(2, 2);

    const rugTex = canvasTex(256, 256, function(ctx, w, h) {
        ctx.fillStyle = '#4a1b1b'; ctx.fillRect(0, 0, w, h);
        const cols = ['#5a2a1a', '#2a3a2a', '#6a5a2a', '#3a1a2a', '#5a2a1a'];
        for (let i = 5; i >= 0; i--) {
            ctx.fillStyle = cols[i % cols.length]; ctx.beginPath();
            ctx.arc(w / 2, h / 2, 14 + i * 20, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = 'rgba(210,180,110,0.35)'; ctx.lineWidth = 2; ctx.stroke();
        }
        for (let i = 0; i < 30; i++) {
            const x = rnd() * w, y = rnd() * h, rr = 8 + rnd() * 24;
            const g = ctx.createRadialGradient(x, y, 1, x, y, rr);
            g.addColorStop(0, 'rgba(20,14,8,0.55)'); g.addColorStop(1, 'rgba(20,14,8,0)');
            ctx.fillStyle = g; ctx.fillRect(x - rr, y - rr, rr * 2, rr * 2);
        }
    });

    const doorTex = canvasTex(128, 256, function(ctx, w, h) {
        ctx.fillStyle = hex(D.color); ctx.fillRect(0, 0, w, h);
        for (let x = 0; x < w; x += 3) { ctx.fillStyle = 'rgba(0,0,0,' + (0.05 + rnd() * 0.1) + ')'; ctx.fillRect(x, 0, 1, h); }
        for (let i = 0; i < 22; i++) {
            ctx.fillStyle = '#3a2a1c';
            ctx.fillRect(rnd() * w, rnd() * h, 3 + rnd() * 14, 2 + rnd() * 9);
        }
        const g = ctx.createLinearGradient(0, h * 0.6, 0, h);
        g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.5)');
        ctx.fillStyle = g; ctx.fillRect(0, h * 0.6, w, h * 0.4);
    });

    const cardTex = canvasTex(128, 128, function(ctx, w, h) {
        ctx.fillStyle = '#a07e52'; ctx.fillRect(0, 0, w, h);
        for (let y = 0; y < h; y += 3) { ctx.fillStyle = 'rgba(60,40,15,' + (0.05 + rnd() * 0.1) + ')'; ctx.fillRect(0, y, w, 1); }
        for (let i = 0; i < 7; i++) {
            const x = rnd() * w, y = rnd() * h, rr = 10 + rnd() * 25;
            const g = ctx.createRadialGradient(x, y, 1, x, y, rr);
            g.addColorStop(0, 'rgba(60,35,10,0.4)'); g.addColorStop(1, 'rgba(60,35,10,0)');
            ctx.fillStyle = g; ctx.fillRect(x - rr, y - rr, rr * 2, rr * 2);
        }
    });

    // ─── MATÉRIAUX ───────────────────────────────────────────────
    const mFloor = lam(0x9a8a78, { map: floorTex });
    const mCeil = lam(0x9a9080, { map: ceilTex });
    const mBase = lam(0x24160c);
    const mWood = lam(0x3b2a1c);
    const mWoodLight = lam(0x5a4028);
    const mFrame = lam(0x2a1a0a);
    const mBrass = lam(0xb89040, { emissive: 0x2a1a00, emissiveIntensity: 0.15 });
    const mIron = lam(0x1a1a1a);

    // ─── PIÈCE : sol, plafond, murs, plinthes ────────────────────
    plane(ROOM_D, ROOM_W, mFloor, ROOM_D / 2, -0.01, 0, -Math.PI / 2);
    plane(ROOM_D, ROOM_W, mCeil, ROOM_D / 2, H, 0, Math.PI / 2);
    plane(ROOM_W, H, wallMat(ROOM_W), ROOM_D, H / 2, 0, 0, -Math.PI / 2);                 // fond
    plane(ROOM_D, H, wallMat(ROOM_D), ROOM_D / 2, H / 2, ROOM_W / 2, 0, Math.PI);          // côté +v
    plane(ROOM_D, H, wallMat(ROOM_D), ROOM_D / 2, H / 2, -ROOM_W / 2, 0, 0);               // côté -v
    // Mur de la porte (vu de l'intérieur) : deux pans + linteau
    const sideLen = ROOM_W / 2 - 0.70;
    plane(sideLen, H, wallMat(sideLen), 0.01, H / 2, -(0.70 + sideLen / 2), 0, Math.PI / 2);
    plane(sideLen, H, wallMat(sideLen), 0.01, H / 2, (0.70 + sideLen / 2), 0, Math.PI / 2);
    plane(1.4, H - OPEN_H, wallMat(1.4), 0.01, OPEN_H + (H - OPEN_H) / 2, 0, 0, Math.PI / 2);

    box(0.05, 0.18, ROOM_W, mBase, ROOM_D - 0.025, 0.09, 0);
    box(ROOM_D, 0.18, 0.05, mBase, ROOM_D / 2, 0.09, ROOM_W / 2 - 0.025);
    box(ROOM_D, 0.18, 0.05, mBase, ROOM_D / 2, 0.09, -ROOM_W / 2 + 0.025);
    box(0.05, 0.18, sideLen, mBase, 0.025, 0.09, -(0.70 + sideLen / 2));
    box(0.05, 0.18, sideLen, mBase, 0.025, 0.09, (0.70 + sideLen / 2));

    // Papier peint qui se décolle (languettes recourbées)
    const mPeel = lam(0x8f8458, { side: THREE.DoubleSide });
    function peel(u, y, v, ry, w, h, tilt) {
        const g = new THREE.Group();
        g.position.set(u, y, v);
        g.rotation.y = ry;
        const geo = new THREE.PlaneGeometry(w, h);
        geo.translate(0, -h / 2, 0);
        const m = new THREE.Mesh(geo, mPeel);
        m.rotation.x = -tilt;
        m.raycast = noop;
        g.add(m);
        room.add(g);
    }
    peel(1.5, H - 0.1, ROOM_W / 2 - 0.02, Math.PI, 0.4, 1.2, 0.28);
    peel(5.8, H - 0.1, ROOM_W / 2 - 0.02, Math.PI, 0.35, 0.9, 0.22);
    peel(2.6, H - 0.1, -ROOM_W / 2 + 0.02, 0, 0.45, 1.4, 0.3);
    peel(0.03, H - 0.1, -2.2, Math.PI / 2, 0.4, 1.0, 0.25);
    peel(0.03, H - 0.1, 2.0, Math.PI / 2, 0.3, 1.3, 0.3);
    peel(ROOM_D - 0.03, H - 0.1, 2.7, -Math.PI / 2, 0.4, 0.8, 0.2);

    // ─── PORTE (clic = ouvrir / fermer) ──────────────────────────
    const leafMat = lam(0xffffff, { map: doorTex });
    const doorPivot = new THREE.Group();
    doorPivot.position.set(0, 0.02, -0.625);          // charnière côté -v ; le battant s'ouvre vers l'intérieur
    doorPivot.userData.kind = 'door';
    room.add(doorPivot);
    box(0.07, 2.32, 1.25, leafMat, 0, 1.16, 0.625, doorPivot);
    [0.05, -0.05].forEach(function(side) {
        [1.65, 1.05, 0.45].forEach(function(py) {
            box(0.02, 0.5, 0.78, lam(0x3a2a1a), side * 0.75, py, 0.625, doorPivot);
        });
        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), mBrass);
        knob.position.set(side * 1.9, 1.0, 1.07);
        doorPivot.add(knob);
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.1, 8), mBrass);
        stem.rotation.set(0, 0, Math.PI / 2);
        stem.position.set(side * 1.1, 1.0, 1.07);
        doorPivot.add(stem);
    });
    // Cadre + seuil
    box(0.24, 2.56, 0.10, mFrame, 0, 1.28, -(OPEN_HW + 0.05));   // montants : bord intérieur pile sur le bord du trou
    box(0.24, 2.56, 0.10, mFrame, 0, 1.28, OPEN_HW + 0.05);
    box(0.24, 0.16, 1.62, mFrame, 0, OPEN_H + 0.07, 0);
    box(0.26, 0.03, 1.4, mWoodLight, 0, 0.005, 0);

    // ─── LAMPE UNIQUE (ampoule au bout d'un fil) ─────────────────
    const LAMP_U = 3.9, LAMP_Y = 2.45, LAMP_I = 2.4;
    const lamp = new THREE.PointLight(0xffc98a, LAMP_I, 6.5, 2);
    lamp.position.set(LAMP_U, LAMP_Y - 0.12, 0);
    room.add(lamp);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, H - LAMP_Y - 0.1, 5), mIron);
    cord.position.set(LAMP_U, (H + LAMP_Y + 0.1) / 2, 0);
    room.add(cord);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.17, 14, 1, true),
        lam(0x8a7d5c, { side: THREE.DoubleSide, emissive: 0x1a1408, emissiveIntensity: 0.4 }));
    shade.position.set(LAMP_U, LAMP_Y + 0.02, 0);
    room.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe6b8 }));
    bulb.position.set(LAMP_U, LAMP_Y - 0.1, 0);
    room.add(bulb);
    const glowTex = canvasTex(64, 64, function(ctx) {
        const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 32);
        g.addColorStop(0, 'rgba(255,220,160,1)'); g.addColorStop(0.35, 'rgba(255,190,110,0.35)'); g.addColorStop(1, 'rgba(255,170,90,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
    });
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.scale.set(1.1, 1.1, 1);
    glow.position.copy(bulb.position);
    glow.raycast = noop;
    room.add(glow);


    // ─── TAPIS + PAPIERS PAR TERRE ───────────────────────────────
    const rug = new THREE.Mesh(new THREE.CircleGeometry(1.7, 48), lam(0xb0a090, { map: rugTex }));
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(LAMP_U, 0.004, 0);
    room.add(rug);
    const mLoose = lam(0xc9c0a0, { side: THREE.DoubleSide });
    for (let i = 0; i < 9; i++) {
        const p = plane(0.2 + rnd() * 0.06, 0.27, mLoose, 3.2 + rnd() * 3.2, 0.008 + i * 0.0005, -1.6 + rnd() * 3.2, -Math.PI / 2);
        p.rotation.z = rnd() * Math.PI * 2;
        p.raycast = noop;
    }

    // ─── GRAND TABLEAU VERT (images/tableau.png) ─────────────────
    const BOARD_W = 4.4, BOARD_H = 2.3;
    const board = new THREE.Group();
    board.position.set(ROOM_D - 0.06, 1.85, 0);
    board.rotation.y = -Math.PI / 2;            // regarde vers l'intérieur de la pièce
    room.add(board);
    const greenTex = canvasTex(256, 128, function(ctx, w, h) {
        ctx.fillStyle = '#2f4d3d'; ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 18; i++) {
            ctx.strokeStyle = 'rgba(230,235,225,' + (0.03 + rnd() * 0.05) + ')'; ctx.lineWidth = 6 + rnd() * 14;
            ctx.beginPath(); const y = rnd() * h; ctx.moveTo(rnd() * w * 0.3, y); ctx.lineTo(w * (0.5 + rnd() * 0.5), y + (rnd() - 0.5) * 20); ctx.stroke();
        }
    });
    const mBoardGreen = lam(0x9ab8a4, { map: greenTex });
    box(BOARD_W, 0.12, 0.08, mWood, 0, BOARD_H / 2 - 0.06, 0, board);
    box(BOARD_W, 0.12, 0.08, mWood, 0, -BOARD_H / 2 + 0.06, 0, board);
    box(0.12, BOARD_H, 0.08, mWood, -BOARD_W / 2 + 0.06, 0, 0, board);
    box(0.12, BOARD_H, 0.08, mWood, BOARD_W / 2 - 0.06, 0, 0, board);
    plane(BOARD_W - 0.2, BOARD_H - 0.2, mBoardGreen, 0, 0, 0.03, 0, 0, board);
    box(BOARD_W, 0.05, 0.14, mWood, 0, -BOARD_H / 2 - 0.02, 0.06, board);          // rebord à craie
    [-1.2, -0.9, 1.4].forEach(function(cx, i) {
        const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.07, 6), lam(0xe8e4d8));
        ch.rotation.z = Math.PI / 2; ch.rotation.y = 0.3 * i;
        ch.position.set(cx, -BOARD_H / 2 + 0.02, 0.08);
        board.add(ch);
    });
    box(0.14, 0.04, 0.06, lam(0x2a2a30), 1.7, -BOARD_H / 2 + 0.03, 0.08, board);   // brosse
    const imgUrl = o.boardImage || 'images/tableau.png';
    new THREE.TextureLoader().load(imgUrl, function(tex) {
        setSRGB(tex);
        const asp = (tex.image && tex.image.width && tex.image.height) ? tex.image.width / tex.image.height : 1.6;
        const maxW = BOARD_W - 0.36, maxH = BOARD_H - 0.36;
        let w = maxW, h = w / asp;
        if (h > maxH) { h = maxH; w = h * asp; }
        // un peu d'émission pour que l'image reste lisible dans la pénombre du fond
        const m = lam(0xffffff, { map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.35 });
        plane(w, h, m, 0, 0, 0.045, 0, 0, board);
    }, undefined, function() { console.warn('fourooms : image du tableau introuvable (' + imgUrl + ')'); });

    // ─── PELUCHE MY MELODY (lapin blanc, capuche rose, nez jaune, fleur blanche) ───
    function buildMelody() {
        const g = new THREE.Group();
        const mPink = lam(0xf29bb8, { emissive: 0x3a1020, emissiveIntensity: 0.5 });
        const mWhite = lam(0xfff4f6, { emissive: 0x3a3034, emissiveIntensity: 0.5 });
        const mYellow = lam(0xf3c640, { emissive: 0x3a2a08, emissiveIntensity: 0.5 });
        const mEye = lam(0x4a2a1a);
        const mCheek = lam(0xffb6c8, { emissive: 0x3a1020, emissiveIntensity: 0.4 });
        function ell(mat, sx, sy, sz, x, y, z, rz) {
            const m = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), mat);
            m.scale.set(sx, sy, sz);
            m.position.set(x, y, z);
            if (rz) m.rotation.z = rz;
            g.add(m);
            return m;
        }
        // corps, ventre, pieds, bras (la peluche regarde vers -z)
        ell(mPink, 0.15, 0.14, 0.12, 0, 0.14, 0.01);
        ell(mWhite, 0.09, 0.09, 0.03, 0, 0.13, -0.10);
        ell(mWhite, 0.06, 0.04, 0.08, -0.07, 0.04, -0.07);
        ell(mWhite, 0.06, 0.04, 0.08, 0.07, 0.04, -0.07);
        ell(mPink, 0.04, 0.07, 0.04, -0.16, 0.16, -0.04, -0.4);
        ell(mPink, 0.04, 0.07, 0.04, 0.16, 0.16, -0.04, 0.4);
        // tête blanche + capuche rose par-dessus et derrière
        ell(mWhite, 0.17, 0.145, 0.13, 0, 0.36, 0);
        ell(mPink, 0.185, 0.16, 0.14, 0, 0.375, 0.03);
        // oreilles de la capuche (retombantes)
        ell(mPink, 0.05, 0.14, 0.03, -0.12, 0.58, 0.03, 0.45);
        ell(mPink, 0.05, 0.14, 0.03, 0.12, 0.58, 0.03, -0.45);
        // visage
        ell(mEye, 0.018, 0.024, 0.01, -0.07, 0.37, -0.128);
        ell(mEye, 0.018, 0.024, 0.01, 0.07, 0.37, -0.128);
        ell(mWhite, 0.006, 0.006, 0.006, -0.075, 0.38, -0.136);
        ell(mWhite, 0.006, 0.006, 0.006, 0.065, 0.38, -0.136);
        ell(mYellow, 0.022, 0.016, 0.012, 0, 0.335, -0.133);
        ell(mCheek, 0.03, 0.02, 0.01, -0.105, 0.325, -0.115);
        ell(mCheek, 0.03, 0.02, 0.01, 0.105, 0.325, -0.115);
        // fleur blanche à cœur jaune sur la capuche
        const fl = new THREE.Group();
        fl.position.set(-0.12, 0.5, -0.1);
        for (let k = 0; k < 5; k++) {
            const a = k / 5 * Math.PI * 2;
            const pt = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), mWhite);
            pt.position.set(Math.cos(a) * 0.028, Math.sin(a) * 0.028, 0);
            fl.add(pt);
        }
        const fc = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), mYellow);
        fc.position.z = -0.01;
        fl.add(fc);
        g.add(fl);
        return g;
    }

    // ─── ARMOIRE (2 portes cliquables, peluche à l'intérieur) ────
    const ward = new THREE.Group();
    ward.position.set(5.4, 0, 2.7);
    ward.userData.kind = 'ward';
    room.add(ward);
    const WW = 1.3, WH = 2.3, WD = 0.6, WT = 0.04;
    box(WW, WH, 0.03, mWoodLight, 0, WH / 2, WD / 2 - 0.015, ward);                    // fond
    box(WT, WH, WD, mWood, -WW / 2 + WT / 2, WH / 2, 0, ward);                          // côtés
    box(WT, WH, WD, mWood, WW / 2 - WT / 2, WH / 2, 0, ward);
    box(WW, 0.06, WD, mWood, 0, 0.03, 0, ward);                                         // plancher
    box(WW + 0.04, 0.06, WD + 0.04, mWoodLight, 0, WH + 0.03, 0, ward);                 // dessus
    const SHELF_Y = 1.0;
    box(WW - 2 * WT, 0.03, WD - 0.05, mWoodLight, 0, SHELF_Y, 0.01, ward);              // étagère
    const melody = buildMelody();
    melody.position.set(0, SHELF_Y + 0.015, 0.02);
    ward.add(melody);
    const mWardDoor = lam(0x3b2a1c);
    const mWardPanel = lam(0x2c1e13);
    function makeWardDoor(side) {                  // side : -1 = battant gauche, +1 = battant droit
        const pivot = new THREE.Group();
        pivot.position.set(side * (WW / 2), 0, -WD / 2 + 0.015);
        ward.add(pivot);
        const dw = WW / 2 - 0.01, dh = WH - 0.12;
        box(dw, dh, 0.03, mWardDoor, -side * dw / 2, 0.06 + dh / 2, 0, pivot);
        box(dw - 0.14, dh - 0.2, 0.012, mWardPanel, -side * dw / 2, 0.06 + dh / 2, -0.018, pivot);
        const kn = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), mBrass);
        kn.position.set(-side * (dw - 0.06), 1.1, -0.04);
        pivot.add(kn);
        return pivot;
    }
    const wardL = makeWardDoor(-1);
    const wardR = makeWardDoor(1);
    rect(4.7, 6.1, 2.35, 3.0);

    // ─── FAUTEUIL ────────────────────────────────────────────────
    const chair = new THREE.Group();
    chair.position.set(2.0, 0, 2.2);
    chair.rotation.y = Math.atan2(LAMP_U - 2.0, 0 - 2.2);
    room.add(chair);
    const mFabric = lam(0x3d4a35);
    box(0.7, 0.18, 0.7, mFabric, 0, 0.38, 0, chair);
    box(0.62, 0.12, 0.6, lam(0x4a5a40), 0, 0.5, 0.02, chair);
    const cback = box(0.7, 0.68, 0.14, mFabric, 0, 0.78, -0.3, chair);
    cback.rotation.x = -0.12;
    box(0.12, 0.3, 0.64, mFabric, -0.41, 0.55, 0, chair);
    box(0.12, 0.3, 0.64, mFabric, 0.41, 0.55, 0, chair);
    [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]].forEach(function(p) {
        const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.02, 0.28, 6), mWood);
        lg.position.set(p[0], 0.14, p[1]);
        chair.add(lg);
    });
    rect(1.5, 2.5, 1.7, 2.7);

    // ─── CARTON VINTAGE PAR TERRE (2 rabats cliquables) ──────────
    const BL = 1.0, BW = 0.7, BH = 0.5, BT = 0.012;
    const cardbox = new THREE.Group();
    cardbox.position.set(5.2, 0, 0.65);
    cardbox.rotation.y = Math.PI / 2 + 0.2;         // rabat A côté porte, rabat B vers le tableau
    room.add(cardbox);
    const mCard = lam(0xc8b090, { map: cardTex });
    box(BL, BT, BW, mCard, 0, BT / 2, 0, cardbox);
    box(BL, BH, BT, mCard, 0, BH / 2, -BW / 2 + BT / 2, cardbox);
    box(BL, BH, BT, mCard, 0, BH / 2, BW / 2 - BT / 2, cardbox);
    box(BT, BH, BW - 2 * BT, mCard, -BL / 2 + BT / 2, BH / 2, 0, cardbox);
    box(BT, BH, BW - 2 * BT, mCard, BL / 2 - BT / 2, BH / 2, 0, cardbox);
    // Texte discret sur le côté du carton : brun un peu plus foncé que le carton, presque invisible
    const sideText = canvasTex(1024, 256, function(ctx, w, h) {
        ctx.clearRect(0, 0, w, h);
        const label = 'HAPPY BIRTHDAY';
        let fs = 150, sp = 0, ws = [], tot = 0;
        function measureLabel() {
            ctx.font = 'bold ' + fs + 'px "Arial Black", Impact, "Helvetica Neue", Arial, sans-serif';
            sp = fs * 0.1;
            ws = label.split('').map(function(c) { return ctx.measureText(c).width + sp; });
            tot = ws.reduce(function(a, b) { return a + b; }, 0) - sp;
        }
        measureLabel();
        while (tot > w * 0.9 && fs > 40) { fs -= 4; measureLabel(); }
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        let x = (w - tot) / 2;
        ctx.fillStyle = 'rgba(92,64,34,0.42)';
        for (let i = 0; i < label.length; i++) { ctx.fillText(label[i], x, h / 2); x += ws[i]; }
        ctx.globalCompositeOperation = 'destination-out';          // encre usée, par endroits
        for (let i = 0; i < 260; i++) {
            ctx.fillStyle = 'rgba(0,0,0,' + (0.25 + rnd() * 0.5) + ')';
            ctx.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 9, 1 + rnd() * 3);
        }
        ctx.globalCompositeOperation = 'source-over';
    });
    sideText.wrapS = sideText.wrapT = THREE.ClampToEdgeWrapping;
    setSRGB(sideText);
    const mSideText = new THREE.MeshLambertMaterial({ map: sideText, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    [1, -1].forEach(function(sgn) {                                  // sur les deux grands côtés
        const decal = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.165), mSideText);
        decal.position.set(0, 0.27, sgn * (BW / 2 + 0.002));
        if (sgn < 0) decal.rotation.y = Math.PI;
        decal.raycast = noop;
        cardbox.add(decal);
    });
    // Contenu du carton : 2 enveloppes (messages HTML) posées chacune sur une pile de papiers jaunis.
    // Enveloppe 1 sous le rabat A (côté porte), enveloppe 2 sous le rabat B.
    const SECRETS = {
        '0001': { pass: '1203', hint: [
            { w: 'a', t: "Sorry if I was a bit late for wishing you, you not angry?" },
            { w: 'b', t: "I don't really care." } ] },
        '0006': { pass: '170905september', hint: [
            { w: 'b', t: "I'll always be waiting for you\u2026 With open arms." },
            { w: 'a', t: "I don't want to lose you, (if only you knew)" } ] }
    };
    const MSGS = o.messages || [
        { id: '0001', title: 'Blue Butterfly', url: 'realitem/0001.html', seal: '#2f5fa8', stripe2: '#c9d9ee', ink: '#1d2f5a', stampBg: '#2f5fa8', motif: 'butterfly' },
        { id: '0006', title: 'Friend Forever', url: 'realitem/0006.html', seal: '#a8323f', stripe2: '#f0cdd2', ink: '#5a1d2a', stampBg: '#a8323f', motif: 'heart' }
    ];
    const msgMats = [];
    const SCRIPT = '"Segoe Script","Brush Script MT","Lucida Handwriting","Apple Chancery",cursive';
    function drawButterfly(ctx, cx, cy, sc, col, dark) {
        ctx.save(); ctx.translate(cx, cy); ctx.scale(sc, sc);
        ctx.fillStyle = col;
        [-1, 1].forEach(function(k) {
            ctx.beginPath(); ctx.ellipse(k * 16, -10, 17, 11, -k * 0.6, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.ellipse(k * 12, 10, 11, 8, k * 0.6, 0, Math.PI * 2); ctx.fill();
        });
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        [-1, 1].forEach(function(k) { ctx.beginPath(); ctx.arc(k * 19, -12, 3.2, 0, Math.PI * 2); ctx.fill(); });
        ctx.fillStyle = dark; ctx.fillRect(-1.6, -16, 3.2, 34);
        ctx.strokeStyle = dark; ctx.lineWidth = 1.4; ctx.beginPath();
        ctx.moveTo(0, -16); ctx.quadraticCurveTo(-8, -30, -14, -28);
        ctx.moveTo(0, -16); ctx.quadraticCurveTo(8, -30, 14, -28); ctx.stroke();
        ctx.restore();
    }
    function drawHeart(ctx, cx, cy, sc, col) {
        ctx.save(); ctx.translate(cx, cy); ctx.scale(sc, sc); ctx.fillStyle = col;
        ctx.beginPath(); ctx.moveTo(0, 18);
        ctx.bezierCurveTo(-36, -4, -22, -32, 0, -12);
        ctx.bezierCurveTo(22, -32, 36, -4, 0, 18); ctx.fill();
        ctx.restore();
    }
    function envelopeTex(d) {
        const t = canvasTex(1024, 512, function(ctx, w, h) {
            const PAPER = '#f3efe4', INK = '#1c1814';
            ctx.fillStyle = PAPER; ctx.fillRect(0, 0, w, h);
            for (let i = 0; i < 6; i++) {                                   // très légères taches de vieillissement
                const x = rnd() * w, y = rnd() * h, rr = 60 + rnd() * 120;
                const g = ctx.createRadialGradient(x, y, 2, x, y, rr);
                g.addColorStop(0, 'rgba(150,125,80,0.10)'); g.addColorStop(1, 'rgba(150,125,80,0)');
                ctx.fillStyle = g; ctx.fillRect(x - rr, y - rr, rr * 2, rr * 2);
            }
            for (let i = 0; i < 450; i++) {
                ctx.fillStyle = 'rgba(120,105,80,' + (0.03 + rnd() * 0.05) + ')';
                ctx.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
            }
            ctx.strokeStyle = 'rgba(28,24,20,0.55)'; ctx.lineWidth = 3;     // cadre fin
            ctx.strokeRect(22, 22, w - 44, h - 44);
            const cx = w / 2, cy = h * 0.46;
            ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(28,24,20,0.6)';    // rabat
            ctx.beginPath(); ctx.moveTo(22, 22); ctx.lineTo(cx, cy); ctx.lineTo(w - 22, 22); ctx.stroke();
            ctx.fillStyle = PAPER; ctx.beginPath(); ctx.arc(cx, cy + 6, 44, 0, 6.3); ctx.fill();   // médaillon + cadenas
            ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy + 6, 44, 0, 6.3); ctx.stroke();
            ctx.strokeStyle = INK; ctx.lineWidth = 7;
            ctx.beginPath(); ctx.arc(cx, cy - 2, 13, Math.PI, 0); ctx.stroke();
            ctx.fillStyle = INK; ctx.fillRect(cx - 22, cy - 2, 44, 34);
            ctx.fillStyle = PAPER; ctx.beginPath(); ctx.arc(cx, cy + 12, 4.5, 0, 6.3); ctx.fill(); ctx.fillRect(cx - 1.8, cy + 12, 3.6, 10);
            // nom à la machine à écrire
            const name = d.title.toUpperCase().split('');
            let fs = 64, sp = 0, widths = [], total = 0;
            function measure() {
                ctx.font = 'bold ' + fs + 'px "Courier New", monospace'; sp = fs * 0.18;
                widths = name.map(function(c) { return ctx.measureText(c).width + sp; });
                total = widths.reduce(function(a, b) { return a + b; }, 0) - sp;
            }
            measure();
            while (total > w * 0.74 && fs > 30) { fs -= 3; measure(); }
            ctx.fillStyle = INK; ctx.textAlign = 'left';
            let x = (w - total) / 2; const by = h * 0.82;
            for (let i = 0; i < name.length; i++) { ctx.globalAlpha = 0.85 + rnd() * 0.15; ctx.fillText(name[i], x, by + (rnd() - 0.5) * 3); x += widths[i]; }
            ctx.globalAlpha = 1;
            ctx.strokeStyle = 'rgba(28,24,20,0.6)'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo((w - total) / 2, by + 16); ctx.lineTo((w + total) / 2, by + 14); ctx.stroke();
            ctx.fillStyle = 'rgba(28,24,20,0.6)'; ctx.font = '24px "Courier New", monospace';
            ctx.fillText('No. ' + d.id, 44, h - 44);
        });
        setSRGB(t);
        t.anisotropy = 4;
        return t;
    }
    function makeMessage(i, d, x, z, rot) {
        const g = new THREE.Group();
        g.position.set(x, 0, z);
        g.rotation.y = rot;
        g.userData.kind = 'msg' + i;
        cardbox.add(g);
        const tilt = new THREE.Group();                                    // enveloppe penchée vers le joueur : texte lisible
        tilt.position.set(0, BT + 0.014, 0);
        tilt.rotation.x = -0.1;
        g.add(tilt);
        const tex = envelopeTex(d);
        const top = lam(0xffffff, { map: tex, emissive: 0x4a4a4a, emissiveMap: tex });
        const side = lam(0xe0d6b4);
        const env = box(0.44, 0.006, 0.22, [side, side, top, side, side, side], 0, 0, 0, tilt);
        env.rotation.y = Math.PI;                                          // texte à l'endroit vu depuis la porte
        msgMats[i] = { top: top, side: side };
    }
    makeMessage(0, MSGS[0], -0.2, -0.17, 0.1);
    if (MSGS[1]) makeMessage(1, MSGS[1], 0.2, 0.17, -0.12);
    const mTape = lam(0xb59a62, { transparent: true, opacity: 0.9 });
    const flapMats = { A: lam(0xc8b090, { map: cardTex }), B: lam(0xc8b090, { map: cardTex }) };
    function makeFlap(sign, kind) {
        const pivot = new THREE.Group();
        pivot.position.set(0, BH + 0.007, sign * BW / 2);       // charnière en haut de la paroi
        pivot.userData.kind = kind;
        cardbox.add(pivot);
        const flap = new THREE.Mesh(new THREE.BoxGeometry(BL - 0.02, 0.014, BW / 2 - 0.003), flapMats[kind === 'flapA' ? 'A' : 'B']);
        flap.position.set(0, 0, -sign * BW / 4);
        pivot.add(flap);
        const tape = new THREE.Mesh(new THREE.PlaneGeometry(BL - 0.04, 0.05), mTape);
        tape.rotation.x = -Math.PI / 2;
        tape.position.set(0, 0.0085, -sign * (BW / 4 - 0.04));
        tape.raycast = noop;
        flap.add(tape);
        return { pivot: pivot, flap: flap };
    }
    const flapA = makeFlap(-1, 'flapA');
    const flapB = makeFlap(1, 'flapB');

    // Bout de papier collé sur le dessus du rabat A
    const PAPER_MAX_W = 0.5, PAPER_MAX_H = 0.3;
    const paperGroup = new THREE.Group();
    paperGroup.position.set(-0.08, 0.0095, 0.0);
    paperGroup.rotation.y = Math.PI + 0.08;
    flapA.flap.add(paperGroup);
    const fallbackPaper = canvasTex(256, 160, function(ctx, w, h) {
        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = '#d8cfae'; ctx.beginPath(); ctx.moveTo(6, 8);
        for (let x = 6; x < w - 6; x += 12) ctx.lineTo(x, 4 + rnd() * 8);
        for (let y = 8; y < h - 8; y += 12) ctx.lineTo(w - 6 - rnd() * 6, y);
        for (let x = w - 6; x > 6; x -= 12) ctx.lineTo(x, h - 4 - rnd() * 8);
        for (let y = h - 8; y > 8; y -= 12) ctx.lineTo(6 + rnd() * 6, y);
        ctx.closePath(); ctx.fill();
        const g = ctx.createRadialGradient(190, 110, 4, 190, 110, 50);
        g.addColorStop(0, 'rgba(90,60,20,0.35)'); g.addColorStop(1, 'rgba(90,60,20,0)');
        ctx.fillStyle = g; ctx.fillRect(130, 60, 120, 100);
        ctx.fillStyle = '#2b2418'; ctx.textAlign = 'center';
        ctx.font = 'italic 54px Georgia, serif'; ctx.fillText('Zephyr', w / 2, 76);
        ctx.font = 'italic 30px Georgia, serif'; ctx.fillText('Memoirs', w / 2, 116);
    });
    setSRGB(fallbackPaper);
    const paperMat = new THREE.MeshLambertMaterial({ map: fallbackPaper, transparent: true, alphaTest: 0.05, side: THREE.DoubleSide });
    const paperMesh = new THREE.Mesh(new THREE.PlaneGeometry(PAPER_MAX_W, PAPER_MAX_H), paperMat);
    paperMesh.rotation.x = -Math.PI / 2;
    paperGroup.add(paperMesh);
    (function() {
        const aspF = 256 / 160;
        let w = PAPER_MAX_W, h = w / aspF;
        if (h > PAPER_MAX_H) { h = PAPER_MAX_H; w = h * aspF; }
        paperMesh.geometry.dispose();
        paperMesh.geometry = new THREE.PlaneGeometry(w, h);
    })();
    const paperUrl = o.paperImage || 'images/cartonnote.png';
    new THREE.TextureLoader().load(paperUrl, function(tex) {
        setSRGB(tex);
        const asp = (tex.image && tex.image.width && tex.image.height) ? tex.image.width / tex.image.height : 1.5;
        let w = PAPER_MAX_W, h = w / asp;
        if (h > PAPER_MAX_H) { h = PAPER_MAX_H; w = h * asp; }
        paperMesh.geometry.dispose();
        paperMesh.geometry = new THREE.PlaneGeometry(w, h);
        paperMat.map = tex;
        paperMat.needsUpdate = true;
    }, undefined, function() { /* pas d'image : on garde le papier dessiné par défaut */ });
    rect(4.95, 5.45, 0.25, 1.05);          // collision réduite : on peut s'approcher et se pencher au-dessus du carton

    // ─── ÉTAT (porte + 2 rabats), mémorisé ───────────────────────
    const SAVE_KEY = 'bt_fourooms_' + keyIdx;
    const useLS = o.useLocalStorage !== false;
    const state = { door: 0, flapA: 0, flapB: 0, ward: 0 };
    let doorT = 0, fAT = 0, fBT = 0, wT = 0;
    function save() {
        if (!useLS) return;
        try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) {}
    }
    function applySaveState(s) {
        if (!s) return;
        state.door = s.door ? 1 : 0; state.flapA = s.flapA ? 1 : 0; state.flapB = s.flapB ? 1 : 0; state.ward = s.ward ? 1 : 0;
        doorT = state.door; fAT = state.flapA; fBT = state.flapB; wT = state.ward;   // immédiat, sans animation
    }
    if (useLS) {
        try { applySaveState(JSON.parse(localStorage.getItem(SAVE_KEY) || 'null')); } catch (e) {}
    }

    // Collisions de la pièce (les passages sont gérés avec la porte)
    rect(ROOM_D, ROOM_D + 0.6, -ROOM_W / 2 - 0.6, ROOM_W / 2 + 0.6);
    rect(0, ROOM_D + 0.6, ROOM_W / 2, ROOM_W / 2 + 0.6);
    rect(0, ROOM_D + 0.6, -ROOM_W / 2 - 0.6, -ROOM_W / 2);
    rect(0, 0.6, -ROOM_W / 2 - 0.6, -0.70);
    rect(0, 0.6, 0.70, ROOM_W / 2 + 0.6);
    rect(-0.15, 0.55, -0.70, 0.70, { active: function() { return doorT < 0.55; } });   // porte fermée = bloque
    rect(0, 1.3, -0.80, -0.52, { active: function() { return doorT >= 0.55; } });      // battant ouvert

    // ─── VISIONNEUSE (petit écran vintage déplaçable, le jeu reste utilisable autour) ───
    const viewer = (function() {
        let root = null, panel = null, frame = null, titleEl = null, shown = false, current = -1, dx = 0, dy = 0, gate = null, gateFit = null, unlocked = {};
        function close() {
            if (!root || !shown) return;
            shown = false;
            root.style.display = 'none';
            if (canvas && canvas.focus) { try { canvas.focus(); } catch (e) {} }
        }
        function onKey(e) { if (e.key === 'Escape' && shown) { e.stopPropagation(); close(); } }
        function build() {
            const st = document.createElement('style');
            st.textContent = '@keyframes btOn{0%{opacity:0;transform:scale(.94,.88)}100%{opacity:1;transform:scale(1)}}@keyframes btShake{0%,100%{transform:translateX(0)}20%{transform:translateX(-9px)}40%{transform:translateX(8px)}60%{transform:translateX(-6px)}80%{transform:translateX(4px)}}';
            document.head.appendChild(st);
            root = document.createElement('div');
            root.style.cssText = 'position:fixed;left:0;top:0;right:0;bottom:0;z-index:99999;display:none;' +
                'align-items:center;justify-content:center;pointer-events:none;';
            panel = document.createElement('div');
            panel.style.cssText = 'pointer-events:auto;position:relative;box-sizing:border-box;width:min(820px,92vw);height:min(600px,70vh);' +
                'display:flex;flex-direction:column;padding:10px 14px 14px;border-radius:20px;border:2px solid #6f6140;' +
                'background:linear-gradient(145deg,#d8cdae,#b9ab86 60%,#a69873);' +
                'box-shadow:0 10px 40px rgba(0,0,0,0.65),inset 0 2px 3px rgba(255,255,255,0.35),inset 0 -3px 6px rgba(60,45,20,0.45);' +
                'animation:btOn .28s ease-out;';
            const head = document.createElement('div');
            head.style.cssText = 'display:flex;align-items:center;justify-content:space-between;padding:2px 2px 9px;cursor:move;user-select:none;touch-action:none;';
            const left = document.createElement('div');
            left.style.cssText = 'display:flex;align-items:center;';
            const led = document.createElement('span');
            led.style.cssText = 'width:10px;height:10px;border-radius:50%;background:#c33;box-shadow:0 0 7px #f55;margin-right:10px;';
            titleEl = document.createElement('span');
            titleEl.style.cssText = 'font:bold 14px "Courier New",monospace;letter-spacing:1px;color:#3a2e1c;';
            left.appendChild(led); left.appendChild(titleEl);
            const btn = document.createElement('button');
            btn.textContent = '\u2715 CLOSE';
            btn.style.cssText = 'background:linear-gradient(#8a7a55,#6a5c3c);color:#f0e6c8;border:2px outset #3a2e1c;border-radius:4px;' +
                'font:bold 13px "Courier New",monospace;padding:5px 12px;cursor:pointer;';
            btn.addEventListener('click', close);
            head.appendChild(left); head.appendChild(btn);
            const screen = document.createElement('div');
            screen.style.cssText = 'position:relative;flex:1;min-height:0;border-radius:14px;overflow:hidden;border:3px solid #2a2114;background:#000;' +
                'box-shadow:inset 0 0 25px rgba(0,0,0,0.6),0 0 0 2px #8a7a58;';
            frame = document.createElement('iframe');
            frame.style.cssText = 'width:100%;height:100%;border:0;background:#fff;filter:sepia(0.3) contrast(0.96) brightness(0.97);';
            frame.addEventListener('load', function() {
                try { frame.contentWindow.addEventListener('keydown', onKey, true); } catch (e) {}
            });
            const fx = document.createElement('div');
            fx.style.cssText = 'position:absolute;left:0;top:0;right:0;bottom:0;pointer-events:none;' +
                'background:repeating-linear-gradient(0deg,rgba(0,0,0,0.07) 0,rgba(0,0,0,0.07) 1px,transparent 1px,transparent 3px),' +
                'radial-gradient(ellipse at center,transparent 62%,rgba(20,10,0,0.35) 100%);';
            gate = document.createElement('div');
            gate.style.cssText = 'position:absolute;left:0;top:0;right:0;bottom:0;z-index:2;display:none;flex-direction:column;align-items:center;justify-content:center;' +
                'background:radial-gradient(ellipse at center,#c9ad82,#a98f66);padding:8px;box-sizing:border-box;overflow:hidden;transition:opacity .38s ease;';
            screen.appendChild(frame); screen.appendChild(gate); screen.appendChild(fx);
            panel.appendChild(head); panel.appendChild(screen);
            root.appendChild(panel);
            // déplacer la fenêtre en tirant la barre du haut
            head.addEventListener('pointerdown', function(ev) {
                if (ev.target === btn) return;
                const sx = ev.clientX - dx, sy = ev.clientY - dy;
                frame.style.pointerEvents = 'none';
                function mv(e) { dx = e.clientX - sx; dy = e.clientY - sy; panel.style.left = dx + 'px'; panel.style.top = dy + 'px'; }
                function up() {
                    frame.style.pointerEvents = '';
                    document.removeEventListener('pointermove', mv);
                    document.removeEventListener('pointerup', up);
                }
                document.addEventListener('pointermove', mv);
                document.addEventListener('pointerup', up);
                ev.preventDefault();
            });
            document.addEventListener('keydown', onKey, true);
            window.addEventListener('resize', function() { if (shown && gateFit) gateFit(); });
            document.body.appendChild(root);
        }
        function showGate(i) {
            const d = MSGS[i], sec = SECRETS[d.id] || {};
            let pass = String(d.pass || sec.pass || ''), hint = d.hint || sec.hint || [];
            if (typeof hint === 'string') hint = [{ w: 'a', t: hint }];
            while (gate.firstChild) gate.removeChild(gate.firstChild);
            gate.style.display = 'flex'; gate.style.opacity = '1';
            const inner = document.createElement('div');
            inner.style.cssText = 'display:flex;flex-direction:column;align-items:center;width:100%;transform-origin:center center;';
            const narrow = window.innerWidth < 560;                    // téléphone : carte plus compacte
            const hintEl = document.createElement('div');
            hintEl.style.cssText = 'display:flex;flex-direction:column;gap:7px;width:min(520px,94%);margin-bottom:12px;';
            let wk = 0;
            hint.forEach(function(ln) {
                const me = ln.w === 'b';
                const bub = document.createElement('div');
                bub.setAttribute('data-fade', '1');
                bub.style.cssText = 'max-width:86%;padding:7px 13px;font:16px/1.35 Georgia,serif;color:#201b14;box-shadow:0 1px 3px rgba(40,25,5,.3);opacity:0;transform:translateY(7px);' +
                    'transition:opacity .7s ease,transform .7s ease;transition-delay:' + (0.15 + wk * 0.08) + 's;' +
                    (me ? 'align-self:flex-end;background:#dfe6f2;border-radius:14px 4px 14px 14px;' : 'align-self:flex-start;background:#fbf8ef;border-radius:4px 14px 14px 14px;');
                ln.t.split(' ').forEach(function(wd) {
                    const sp = document.createElement('span');
                    sp.textContent = wd + '\u00a0';
                    sp.setAttribute('data-fade', '1');
                    sp.style.cssText = 'display:inline-block;opacity:0;transition:opacity .9s ease;transition-delay:' + (0.3 + wk * 0.08) + 's;';
                    bub.appendChild(sp); wk++;
                });
                wk += 5;
                hintEl.appendChild(bub);
            });
            const card = document.createElement('div');
            card.style.cssText = 'background:#f3efe4;border:1px solid #8a7a58;box-shadow:0 6px 18px rgba(40,25,5,.45);padding:12px 16px;width:min(480px,94%);box-sizing:border-box;display:flex;align-items:center;gap:14px;font-family:"Courier New",monospace;color:#1c1814;';
            card.innerHTML = '<svg width="' + (narrow ? 26 : 34) + '" height="' + (narrow ? 30 : 40) + '" viewBox="0 0 38 44" style="flex:none"><path d="M9 20V13a10 10 0 0 1 20 0v7" fill="none" stroke="#1c1814" stroke-width="4"/><rect x="3" y="20" width="32" height="22" fill="#1c1814"/><circle cx="19" cy="29" r="3.2" fill="#f3efe4"/><rect x="17.5" y="29" width="3" height="8" fill="#f3efe4"/></svg>' +
                '<div style="flex:1;min-width:0"><div style="font-size:11px;opacity:.6">No. ' + d.id + '</div>' +
                '<div style="font-weight:bold;font-size:' + (narrow ? 16 : 20) + 'px;letter-spacing:2px;margin:1px 0 8px">' + d.title.toUpperCase() + '</div>' +
                '<div class="btRow" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"></div>' +
                '<div class="btMsg" style="font-size:12px;min-height:15px;margin-top:5px;opacity:.7"></div></div>';
            const input = document.createElement('input');
            input.type = 'text'; input.maxLength = 24; input.placeholder = new Array(pass.length + 1).join('\u2022');   // un point par caractère
            input.enterKeyHint = 'go';
            input.autocomplete = 'off'; input.spellcheck = false;
            input.setAttribute('autocapitalize', 'off'); input.setAttribute('autocorrect', 'off');
            input.style.cssText = 'width:calc(' + pass.length + ' * (1ch + 2px) + 10px);min-width:80px;max-width:100%;box-sizing:border-box;text-align:center;font:bold ' + (narrow ? 16 : 20) + 'px "Courier New",monospace;letter-spacing:2px;padding:2px 0;border:0;border-bottom:2px solid #1c1814;background:transparent;color:#1c1814;outline:none;';
            const ok = document.createElement('button');
            ok.textContent = 'OPEN';
            ok.style.cssText = 'flex:none;background:#1c1814;color:#f3efe4;border:0;border-radius:3px;font:bold 13px "Courier New",monospace;letter-spacing:2px;padding:8px 18px;cursor:pointer;';
            const msg = card.querySelector('.btMsg');
            card.querySelector('.btRow').appendChild(input); card.querySelector('.btRow').appendChild(ok);
            inner.appendChild(hintEl); inner.appendChild(card);
            gate.appendChild(inner);
            gateFit = function() {                       // tout doit tenir sur un seul écran, sans défilement
                inner.style.transform = 'none';
                const avail = gate.clientHeight - 16, need = inner.offsetHeight;
                if (avail > 0 && need > avail) inner.style.transform = 'scale(' + Math.max(0.5, avail / need) + ')';
            };
            requestAnimationFrame(gateFit); setTimeout(gateFit, 350);
            function tryOpen() {
                if (input.value.trim().toLowerCase() === pass.toLowerCase()) {
                    unlocked[i] = true;
                    gate.style.opacity = '0';
                    setTimeout(function() { if (unlocked[i] && current === -1 || current !== i) { frame.src = d.url; current = i; } gate.style.display = 'none'; try { frame.focus(); } catch (e) {} }, 380);
                } else {
                    msg.textContent = 'wrong code'; input.value = '';
                    card.style.animation = 'none'; void card.offsetWidth; card.style.animation = 'btShake .35s';
                }
            }
            input.addEventListener('input', function() { input.value = input.value.replace(/\s/g, '').slice(0, 24); msg.textContent = ''; });
            input.addEventListener('keydown', function(ev) { if (ev.key === 'Escape') return; ev.stopPropagation(); if (ev.key === 'Enter') tryOpen(); });
            input.addEventListener('keyup', function(ev) { ev.stopPropagation(); });
            ok.addEventListener('click', tryOpen);
            requestAnimationFrame(function() { requestAnimationFrame(function() {
                Array.prototype.forEach.call(hintEl.querySelectorAll('[data-fade]'), function(s) { s.style.opacity = '1'; s.style.transform = 'none'; });
            }); });
            setTimeout(function() { try { input.focus(); } catch (e) {} }, 60);
        }
        function open(i) {
            const d = MSGS[i];
            if (!d) return;
            if (!root) build();
            if (document.exitPointerLock) { try { document.exitPointerLock(); } catch (e) {} }
            titleEl.textContent = (d.id + ' \u2014 ' + d.title).toUpperCase();
            root.style.display = 'flex';
            panel.style.animation = 'none'; void panel.offsetWidth; panel.style.animation = 'btOn .28s ease-out';
            shown = true;
            if (unlocked[i]) {
                gate.style.display = 'none';
                if (current !== i) { frame.src = d.url; current = i; }
                try { frame.focus(); } catch (e) {}
            } else {
                if (current !== -1) { frame.src = 'about:blank'; current = -1; }
                showGate(i);
            }
        }
        return { open: open, close: close, isOpen: function() { return shown; } };
    })();

    // ─── INTERACTIONS (souris et doigt) ──────────────────────────
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const tmpV = new THREE.Vector3();
    const BOX_U = 5.2, BOX_V = 0.65;
    let hoverKind = null, setPointer = false;

    function camLocal() {
        camera.getWorldPosition(tmpV);
        const l = toLocal(tmpV.x, tmpV.z);
        l.y = tmpV.y;
        return l;
    }
    function allowed(kind, l) {
        if (Math.abs(l.y - 1.7) > 1.3) return false;
        if (kind === 'door') return Math.hypot(l.u, l.v) < 3.2;
        const inside = l.u > 0.2 && l.u < ROOM_D && Math.abs(l.v) < ROOM_W / 2;
        if (kind === 'ward') return inside && Math.hypot(l.u - 5.4, l.v - 2.7) < 3.4;
        return inside && Math.hypot(l.u - BOX_U, l.v - BOX_V) < 3.4;
    }
    function pick(ev) {
        if (!camera || !canvas) return null;
        const l = camLocal();
        if (Math.hypot(l.u, l.v) > 9 && l.u < 0.2) return null;
        const r = canvas.getBoundingClientRect();
        if (!r.width || !r.height) return null;
        ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
        raycaster.setFromCamera(ndc, camera);
        raycaster.far = 4.5;
        const hits = raycaster.intersectObject(room, true);   // le premier objet touché gagne : le mobilier cache bien
        if (!hits.length) return null;
        let obj = hits[0].object;
        while (obj && !obj.userData.kind) obj = obj.parent;
        if (!obj) return null;
        return allowed(obj.userData.kind, l) ? obj.userData.kind : null;
    }
    if (canvas) {
        canvas.addEventListener('mousemove', function(ev) {
            hoverKind = pick(ev);
            if (hoverKind) { canvas.style.cursor = 'pointer'; setPointer = true; }
            else if (setPointer) { canvas.style.cursor = 'default'; setPointer = false; }
        });
        canvas.addEventListener('mouseleave', function() { hoverKind = null; });
        let downX = 0, downY = 0;
        canvas.addEventListener('pointerdown', function(ev) { downX = ev.clientX; downY = ev.clientY; });
        canvas.addEventListener('click', function(ev) {
            if (Math.hypot(ev.clientX - downX, ev.clientY - downY) > 8) return;   // fin d'un glissé de caméra
            const kind = pick(ev);
            if (kind === 'door') state.door = state.door ? 0 : 1;
            else if (kind === 'flapA') state.flapA = state.flapA ? 0 : 1;
            else if (kind === 'flapB') state.flapB = state.flapB ? 0 : 1;
            else if (kind === 'ward') state.ward = state.ward ? 0 : 1;
            else if (typeof kind === 'string' && kind.indexOf('msg') === 0) { viewer.open(parseInt(kind.slice(3), 10)); return; }
            else return;
            save();
        });
    }

    // ─── ANIMATION ───────────────────────────────────────────────
    const DOOR_OPEN = 1.7, FLAP_OPEN = 2.15, WARD_OPEN = 1.9;
    let clock = 0, gate = 0;
    const HOVER = new THREE.Color(0x2a1c0c), NONE = new THREE.Color(0x000000), HOVER_MSG = new THREE.Color(0x5a4820),
        MSG_TOP_BASE = new THREE.Color(0x4a4a4a), MSG_TOP_HOVER = new THREE.Color(0x9a8a60);

    function update(dt) {
        dt = Math.min(dt || 0, 0.1);
        clock += dt;
        doorT = approach(doorT, state.door, dt / 0.8);
        fAT = approach(fAT, state.flapA, dt / 0.55);
        fBT = approach(fBT, state.flapB, dt / 0.55);
        wT = approach(wT, state.ward, dt / 0.7);
        wardL.rotation.y = ease(wT) * WARD_OPEN;
        wardR.rotation.y = -ease(wT) * WARD_OPEN;
        doorPivot.rotation.y = ease(doorT) * DOOR_OPEN;
        flapA.pivot.rotation.x = -ease(fAT) * FLAP_OPEN;
        flapB.pivot.rotation.x = ease(fBT) * FLAP_OPEN;

        leafMat.emissive.copy(hoverKind === 'door' ? HOVER : NONE);
        flapMats.A.emissive.copy(hoverKind === 'flapA' ? HOVER : NONE);
        flapMats.B.emissive.copy(hoverKind === 'flapB' ? HOVER : NONE);
        mWardDoor.emissive.copy(hoverKind === 'ward' ? HOVER : NONE);
        msgMats.forEach(function(ms, i) {
            const hv = hoverKind === 'msg' + i;
            ms.top.emissive.copy(hv ? MSG_TOP_HOVER : MSG_TOP_BASE);
            ms.side.emissive.copy(hv ? HOVER_MSG : NONE);
        });
        mWardPanel.emissive.copy(hoverKind === 'ward' ? HOVER : NONE);

        // La lampe ne s'allume que si la porte est ouverte ou si on est dedans (pas de lueur à travers le mur)
        let inside = false;
        if (camera) {
            const l = camLocal();
            inside = l.u > 0.15 && l.u < ROOM_D && Math.abs(l.v) < ROOM_W / 2;
        }
        const target = Math.max(doorT, inside ? 1 : 0);
        gate += (target - gate) * Math.min(1, dt * 5);
        let f = 1 + 0.03 * Math.sin(clock * 37) + 0.02 * Math.sin(clock * 11.3);
        if (Math.sin(clock * 0.9) * Math.sin(clock * 2.3 + 1) > 0.93) f *= 0.55 + 0.3 * Math.random();   // petit sursaut rare
        lamp.intensity = LAMP_I * gate * f;
        glow.material.opacity = 0.75 * gate * f;

    }

    return {
        group: room,
        update: update,
        pick: pick,
        isDoorOpen: function() { return !!state.door; },
        closeViewer: viewer.close,
        isViewerOpen: viewer.isOpen,
        isInside: function() {
            const l = camLocal();
            return l.u > 0.15 && l.u < ROOM_D && Math.abs(l.v) < ROOM_W / 2;
        },
        getSaveState: function() { return { door: state.door, flapA: state.flapA, flapB: state.flapB, ward: state.ward }; },
        applySaveState: applySaveState
    };
}
