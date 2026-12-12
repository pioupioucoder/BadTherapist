
// ── FENETRES DE LA MAISON : LA SEULE LISTE A MODIFIER. Le trou dans le mur est le MEME dedans (cuisine, dreamcore, piece secrete : lu ici) et dehors (exterieur.js : briques, cadre, fuite de lumiere). ──
// side : 'left' (x = -13) ou 'right' (x = +13) ; z = centre ; halfW = demi-largeur ; y0 / y1 = bas / haut (m). Changer une valeur ici deplace la fenetre des deux cotes. (Une NOUVELLE fenetre : ajoute la ligne ici, puis lis-la avec HW('id') dans la piece concernee.)
export const HOUSE_WINDOWS = [
  { id: 'kitchen', side: 'left',  z: -9.75, halfW: 0.7, y0: 0.95, y1: 2.15 },   // cuisine
  { id: 'dream',   side: 'left',  z: -3.17, halfW: 0.7, y0: 0.95, y1: 2.15 },   // dreamcore
  { id: 'secret',  side: 'right', z: -3.3,  halfW: 1.3, y0: 1.9,  y1: 3.25 }    // grande fenetre haute a barreaux (piece secrete)
];
const HW = function (id) { return HOUSE_WINDOWS.filter(function (w) { return w.id === id; })[0]; };
const zToRowV = function (z) { return -z - 9.75; };   // rangees cuisine / dreamcore : coordonnee v = -z - 9,75 (cuisine z -9,75 -> v 0 ; dreamcore z -3,17 -> v -6,58)
import './dreambedroom.js';   // le reve
import { createJournal } from '../objects/journal.js';
import * as THREE from 'three';
import { buildPhone } from '../objects/phone.js';
import { buildTV } from '../objects/tv.js';
import { buildComputer } from '../objects/computer.js';
import { createGuardianCat } from '../engine/guardian-cat.js';   // le chat gardien (engine/guardian-cat.js)

// ==========================================================================
// ÉTAGE 6 (places/immeuble/floor6.js)
// ==========================================================================
// Fusion de : bedroom.js + corridor.js + bathroom.js + fourooms.js
//
// Utilisation (apartment.js) :
//   import { buildFloor6 } from './floor6.js';
//   const floor6 = buildFloor6(scene, { camera, canvas, physics, windowView, level: 6 });
//   ... dans la boucle : floor6.update(dt, time); outside.update(dt);
//   floor6.bedroom / floor6.corridor / floor6.bathroom / floor6.fourooms
//   donnent accès à chaque pièce (isSitting, holdSeat, getSaveState, etc.).
//
// Changements dus à la fusion :
//   - ROOM_W / ROOM_D de fourooms.js sont devenus FOUR_ROOM_W / FOUR_ROOM_D
//     (ceux de la chambre gardent leur nom : 16 x 16).
//   - buildWorld de corridor.js (mode autonome) est devenu buildCorridorWorld.
//   - Les builders buildBedroom / buildCorridor / buildBathroom / buildFourooms
//     restent exportés si tu veux encore les appeler séparément.
// ==========================================================================


// ######################################################################
// CHAMBRE (ex bedroom.js)
// ######################################################################

// ==========================================
// LA CHAMBRE (places/bedroom.js)
// ==========================================
// Uniquement la chambre : murs, lit, télévision, porte, table de chevet, téléphone.
// Ce qui relie la chambre au reste de l'immeuble (couloir, ascenseur, hall, rue, collisions du joueur,
// sauvegarde) est dans apartment.js. La vue par la fenêtre est dans windowview.js.

export const WALL_H = 3.6;
export const ROOM_W = 17;    // toute la largeur de l'immeuble
export const ROOM_D = 16;
export const HALF_D = ROOM_D / 2;

// Départ du joueur : dans la chambre
export const BEDROOM_SPAWN = { x: 0, y: 1.7, z: 6 };

// ACOUSTIQUE : un son qui vient de la chambre (télé, boîte à musique) est étouffé quand on en sort.
// Dans la chambre : plein son. Dehors : filtre passe-bas (voix « à travers un mur ») + volume réduit ;
// un peu moins étouffé si la porte est ouverte, et de plus en plus faible en s'éloignant de la porte.
// Renvoie { gain, cut } : gain = multiplicateur de volume, cut = fréquence de coupure (Hz).
export function roomAcoustics(camera) {
    const x = camera.position.x, z = camera.position.z;
    const inside = Math.abs(x) <= ROOM_W / 2 && z >= 0 && z <= HALF_D && camera.position.y < 4;
    if (inside) return { gain: 1, cut: 20000 };
    const open = !!window._doorOpen;
    const away = Math.hypot(x, z);                       // distance à la porte (0, 0)
    return {
        gain: (open ? 0.5 : 0.22) / (1 + away * (open ? 0.05 : 0.1)),
        cut: open ? 1600 : 500
    };
}

// Collisions de la chambre (niveau 6) : à ajouter à l'objet physics de apartment.js
export function addBedroomColliders(physics) {
    // Chambre (niveau 6) : murs extérieurs, mur d'entrée avec la porte au milieu
    const doorOpenBlock = function() { return !(window._doorOpen && !window._doorAnimating); };
    physics.add({ x0: -ROOM_W / 2 - 0.6, x1: -ROOM_W / 2, z0: -1, z1: HALF_D + 0.6, level: 6 });
    physics.add({ x0: ROOM_W / 2, x1: ROOM_W / 2 + 0.6, z0: -1, z1: HALF_D + 0.6, level: 6 });
    physics.add({ x0: -ROOM_W / 2 - 0.6, x1: ROOM_W / 2 + 0.6, z0: HALF_D, z1: HALF_D + 0.6, level: 6 });
    physics.add({ x0: -ROOM_W / 2 - 0.6, x1: -2.5, z0: -1, z1: 0, level: 6 });
    physics.add({ x0: 2.5, x1: ROOM_W / 2 + 0.6, z0: -1, z1: 0, level: 6 });
    physics.add({ x0: -2.5, x1: -0.6, z0: -0.15, z1: 0.15, level: 6 });
    physics.add({ x0: 0.6, x1: 2.5, z0: -0.15, z1: 0.15, level: 6 });
    physics.add({ x0: -0.6, x1: 0.6, z0: -0.15, z1: 0.15, level: 6, active: doorOpenBlock });
}

// o = { camera, canvas, physics, windowView, floorNumber, corridorWallMaterial }
export function buildBedroom(scene, o) {
    const camera = o.camera;
    const canvas = o.canvas;
    const physics = o.physics;
    
    const FLOOR_NUMBER = o.floorNumber;
    // Hauteur sous plafond de la chambre : apartment.js passe wallH = CEIL_6 (2,94 m, comme les autres pièces de l'étage 6).
    // Sans ça la chambre montait à 3,6 m et sortait dans la dalle de l'étage 7 (le « toit gris » vu depuis la chambre).
    const WALL_H = o.wallH || 3.6;
    const firstChild = scene.children.length;   // tout ce qui est ajouté à la scène à partir d'ici appartient à la chambre (mode « noir complet »)

    // ─── LUMIÈRES (ambiance morne, sans lampe) ───────────────────────
    const ambient = new THREE.AmbientLight(0x6f747a, 0.10);
    scene.add(ambient);

    // Faible lueur froide qui vient de la fenêtre
    // Faible lueur froide qui vient de la fenêtre (RESTAUREE telle qu'elle etait a l'origine : meme position, meme force, meme portee).
    // C'est elle qui fait les reflets de la lumiere de dehors dans la chambre, et la facade la lit pour la fuite de lumiere vers le dehors.
    const windowGlow = new THREE.PointLight(0x9aa6b0, 0.55, 14, 2);
    windowGlow.position.set(0, 2.4, 6.6);
    scene.add(windowGlow);

    // ─── TEXTURES ────────────────────────────────────────────────────
    function makeTex(fn, size) {
        size = size || 128;
        const c = document.createElement('canvas');
        c.width = c.height = size;
        const ctx = c.getContext('2d');
        fn(ctx, size);
        const t = new THREE.CanvasTexture(c);
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        return t;
    }

    const stoneTex = makeTex(function(ctx, s) {
        ctx.fillStyle = '#b8a888';
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 60; i++) {
            const x = Math.random() * s,
                y = Math.random() * s;
            const r = 180 + Math.random() * 40,
                g = 160 + Math.random() * 30,
                b = 130 + Math.random() * 30;
            ctx.fillStyle = 'rgb(' + r + ',' + g + ',' + b + ')';
            ctx.fillRect(x, y, 6 + Math.random() * 14, 6 + Math.random() * 12);
        }
        ctx.strokeStyle = 'rgba(80,70,55,0.12)';
        ctx.lineWidth = 1.5;
        for (let i = 0; i < s; i += 20) {
            ctx.beginPath();
            ctx.moveTo(i, 0);
            ctx.lineTo(i, s);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(0, i);
            ctx.lineTo(s, i);
            ctx.stroke();
        }
    }, 128);
    stoneTex.repeat.set(3, 3);

    const floorTex = makeTex(function(ctx, s) {
        ctx.fillStyle = '#4a3828';
        ctx.fillRect(0, 0, s, s);
        for (let row = 0; row < 10; row++) {
            for (let col = 0; col < 10; col++) {
                const v = 70 + Math.random() * 30;
                ctx.fillStyle = 'rgb(' + (v + 20) + ',' + (v - 10) + ',' + (v - 30) + ')';
                ctx.fillRect(col * 12 + 1, row * 12 + 1, 10, 10);
            }
        }
        ctx.strokeStyle = 'rgba(0,0,0,0.08)';
        ctx.lineWidth = 1;
        for (let i = 0; i <= s; i += 12) {
            ctx.beginPath();
            ctx.moveTo(i, 0);
            ctx.lineTo(i, s);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(0, i);
            ctx.lineTo(s, i);
            ctx.stroke();
        }
    }, 120);
    floorTex.repeat.set(13, 8);

    const woodTex = makeTex(function(ctx, s) {
        ctx.fillStyle = '#5a3a20';
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < s; i += 3) {
            ctx.fillStyle = 'hsl(28,' + (25 + Math.random() * 15) + '%,' + (20 + Math.random() * 12) + '%)';
            ctx.fillRect(0, i, s, 2);
        }
    }, 64);
    woodTex.repeat.set(4, 4);

    // ─── FONCTION POUR LES CHEMINS D'IMAGES ──────────────────────
    function getImagePath(filename) {
        return 'images/' + filename;
    }

    // ─── TEXTURE D'HORREUR (image darkwall.png sur fond noir) ────
    function createHorrorTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = 1024;
        canvas.height = 1024;
        const ctx = canvas.getContext('2d');

        // Fond noir (transparent pour l'émission)
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(3, 3); // répète pour couvrir tout le mur

        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = function() {
            // Effacer en noir
            ctx.fillStyle = '#000000';
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            // 10 occurrences aléatoires
            for (let i = 0; i < 10; i++) {
                const x = Math.random() * canvas.width;
                const y = Math.random() * canvas.height;
                const scale = 0.3 + Math.random() * 0.8;
                const angle = Math.random() * Math.PI * 2;
                const w = img.width * scale;
                const h = img.height * scale;

                ctx.save();
                ctx.translate(x, y);
                ctx.rotate(angle);
                if (Math.random() > 0.5) ctx.scale(-1, 1);
                ctx.drawImage(img, -w/2, -h/2, w, h);
                ctx.restore();
            }

            tex.needsUpdate = true;
        };
        img.src = getImagePath('darkwall.png');

        return tex;
    }


    // ─── MATÉRIAUX ──────────────────────────────────────────────────
    const mWall = new THREE.MeshStandardMaterial({
        map: stoneTex,
        color: 0xa39e96,
        roughness: 0.6,
        metalness: 0.1
    });
    const mFloor = new THREE.MeshLambertMaterial({ map: floorTex, color: 0x6a5848 });
    const mWood = new THREE.MeshLambertMaterial({ map: woodTex, color: 0x7a5a38 });
    const mGlass = new THREE.MeshLambertMaterial({ color: 0x88bbdd, transparent: true, opacity: 0.2, side: THREE.DoubleSide });
    // Plafond : papier peint vintage rose poudre, treillis creme et petites fleurs. Doux et vivant, different des murs (pas de poutres, de lampe ni de taches).
    const ceilTex = makeTex(function(ctx, s) {
        ctx.fillStyle = '#e2c6bd';                         // rose poudre
        ctx.fillRect(0, 0, s, s);
        ctx.strokeStyle = 'rgba(247,232,214,0.75)';        // treillis creme en losanges
        ctx.lineWidth = 3;
        const step = s / 4;
        for (let i = -4; i <= 8; i++) {
            ctx.beginPath(); ctx.moveTo(i * step, 0); ctx.lineTo(i * step + s, s); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(i * step, s); ctx.lineTo(i * step + s, 0); ctx.stroke();
        }
        for (let gx = 0; gx < 4; gx++) for (let gy = 0; gy < 4; gy++) {   // petite fleur au centre de chaque losange
            const cx = gx * step + step / 2, cy = gy * step;
            for (let k = 0; k < 5; k++) {
                const an = k * Math.PI * 2 / 5;
                ctx.fillStyle = 'rgba(196,120,122,0.8)';
                ctx.beginPath(); ctx.arc(cx + Math.cos(an) * 6, cy + Math.sin(an) * 6, 4.2, 0, Math.PI * 2); ctx.fill();
            }
            ctx.fillStyle = 'rgba(240,206,120,0.95)';
            ctx.beginPath(); ctx.arc(cx, cy, 3.6, 0, Math.PI * 2); ctx.fill();
        }
        for (let i = 0; i < 70; i++) {                     // grain tres doux du papier
            const x = Math.random() * s, y = Math.random() * s, r = 8 + Math.random() * 18;
            const g = ctx.createRadialGradient(x, y, 0, x, y, r);
            g.addColorStop(0, 'rgba(255,240,225,0.06)'); g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
        }
    }, 256);
    ceilTex.repeat.set(14, 7);
    const mCeil = new THREE.MeshLambertMaterial({ map: ceilTex, color: 0xd9cbc3 });
    const mDoor = new THREE.MeshLambertMaterial({ map: woodTex, color: 0x6a4a30 });
    const mHandle = new THREE.MeshLambertMaterial({ color: 0xccaa88 });
    const mDoorFrame = new THREE.MeshLambertMaterial({ color: 0x4a3a2a });
    const mDoorHighlight = new THREE.MeshLambertMaterial({ map: woodTex, color: 0x8a6a50, emissive: 0x442200, emissiveIntensity: 0.3 });

    // ─── HELPERS ──────────────────────────────────────────────────
    function box(w, h, d, mat, x, y, z, rx, ry, rz) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        m.position.set(x, y, z);
        if (rx) m.rotation.x = rx;
        if (ry) m.rotation.y = ry;
        if (rz) m.rotation.z = rz;
        m.castShadow = true;
        m.receiveShadow = true;
        scene.add(m);
        return m;
    }

    function plane(w, h, mat, x, y, z, rx, ry, rz) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
        m.position.set(x, y, z);
        if (rx) m.rotation.x = rx;
        if (ry) m.rotation.y = ry;
        if (rz) m.rotation.z = rz;
        scene.add(m);
        return m;
    }

    function cylinder(rt, rb, h, seg, mat, x, y, z, rx, ry, rz) {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
        m.position.set(x, y, z);
        if (rx) m.rotation.x = rx;
        if (ry) m.rotation.y = ry;
        if (rz) m.rotation.z = rz;
        m.castShadow = true;
        scene.add(m);
        return m;
    }

    // ─── SOL ──────────────────────────────────────────────────────
    const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(ROOM_W + 0.12, HALF_D + 0.12),   // un peu plus grand que la pièce : les coins sont fermés
        mFloor
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, -0.01, HALF_D / 2 + 0.06);   // le débord part vers le fond, jamais vers le couloir
    floor.receiveShadow = true;
    scene.add(floor);

    // ─── MUR DU FOND : FENÊTRE SUR L'IMMEUBLE ─────────────────────
    (function() {
        const fw = 2.05, fh = 1.72;   // meme taille que les fenetres de la facade (immeuble.js)
        const fz = HALF_D + 0.01;
        const yc = 1.75;   // meme hauteur que la facade (etage x 3,15 + 1,75)
        const yTop = yc + fh / 2, yBot = yc - fh / 2;

        // les 7 colonnes de la façade (immeuble.js : x = (c - 3) * 3.05)
        const winXs = [-2.49];
        // Face extérieure du mur (côté +z, vue de dehors) : NOIRE et sans lumière. Avant, elle utilisait mWall (lit par la lumière
        // ambiante de la chambre) : le mur « brillait » dans la nuit noire. Les autres faces (dont celle de l'intérieur) ne changent pas.
        // MAINTENANT : meme regle de nuit que le dehors de la maison (noir total, sauf lampe torche + fuite de lumiere de la fenetre de la chambre).
        const mWallOut = new THREE.MeshLambertMaterial({ map: stoneTex, color: 0x6e675d });
        mWallOut.onBeforeCompile = function(sh) {
            if (window.IllusionNightPatch) window.IllusionNightPatch(sh);
            else sh.fragmentShader = sh.fragmentShader.replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb = vec3(0.0);\n#include <tonemapping_fragment>');
        };
        mWallOut.customProgramCacheKey = function() { return 'bedroom-wall-out-v1'; };
        const mWallWin = [mWall, mWall, mWall, mWall, mWallOut, mWall];   // +x, -x, +y, -y, +z (dehors), -z (dedans)
        let from = -ROOM_W / 2 - 0.06;          // déborde de 6 cm dans les murs latéraux : plus de fente lumineuse dans les coins
        winXs.forEach(function(wx) {
            const a = wx - fw / 2, b = wx + fw / 2;
            box(a - from, WALL_H, 0.05, mWallWin, (from + a) / 2, WALL_H / 2, fz);     // trumeau
            box(fw, WALL_H - yTop, 0.05, mWallWin, wx, (yTop + WALL_H) / 2, fz);      // linteau
            box(fw, yBot, 0.05, mWallWin, wx, yBot / 2, fz);                          // allège
            from = b;
        });
        box(ROOM_W / 2 + 0.06 - from, WALL_H, 0.05, mWallWin, (from + ROOM_W / 2 + 0.06) / 2, WALL_H / 2, fz);

        const mGlass2 = new THREE.MeshLambertMaterial({ color: 0x88bbdd, transparent: true, opacity: 0.12, side: THREE.DoubleSide });
        const frameMat = new THREE.MeshLambertMaterial({ color: 0x15171b });
        winXs.forEach(function(wx) {
            plane(fw, fh, mGlass2, wx, yc, fz + 0.01);
            [
                [fw + 0.2, 0.06, 0, fh / 2],
                [fw + 0.2, 0.06, 0, -fh / 2],
                [0.06, fh + 0.2, -fw / 2, 0],
                [0.06, fh + 0.2, fw / 2, 0]
            ].forEach(function(opt) {
                box(opt[0], opt[1], 0.05, frameMat, wx + opt[2], yc + opt[3], fz + 0.02);
            });
            box(fw, 0.04, 0.05, frameMat, wx, yc, fz + 0.02);
            box(0.04, fh, 0.05, frameMat, wx, yc, fz + 0.02);
        });

    })();

    // ─── MUR D'ENTRÉE (en face du joueur) : PORTE AU MILIEU → COULOIR ──
    (function() {
        const doorW = 1.2, doorH = 2.2;
        const doorX = 0;
        const wz = 0;
        const doorZ = wz + 0.01;

        // Face +z = côté chambre, face -z = côté couloir
        const mBoth = [mWall, mWall, mWall, mWall, mWall, o.corridorWallMaterial];
        function wallPiece(w, h, x, y) {
            const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), mBoth);
            m.position.set(x, y, wz);
            scene.add(m);
        }
        const sideW = ROOM_W / 2 - doorW / 2;
        wallPiece(sideW + 0.06, WALL_H, -(ROOM_W / 2 + doorW / 2) / 2 - 0.03, WALL_H / 2);   // +6 cm vers l'extérieur : coins fermés
        wallPiece(sideW + 0.06, WALL_H, (ROOM_W / 2 + doorW / 2) / 2 + 0.03, WALL_H / 2);
        wallPiece(doorW, WALL_H - doorH, doorX, (doorH + WALL_H) / 2);

        const frameMatDoor = mDoorFrame;
        box(0.08, doorH, 0.08, frameMatDoor, doorX - doorW / 2 - 0.04, doorH / 2 + 0.025, doorZ);
        box(0.08, doorH, 0.08, frameMatDoor, doorX + doorW / 2 + 0.04, doorH / 2 + 0.025, doorZ);
        box(doorW + 0.16, 0.08, 0.08, frameMatDoor, doorX, doorH + 0.025 + 0.04, doorZ);

        // Porte interactive
        const pivot = new THREE.Group();
        pivot.position.set(doorX - doorW / 2, doorH / 2 + 0.025, doorZ);
        scene.add(pivot);

        const doorGroup = new THREE.Group();
        doorGroup.position.set(doorW / 2, 0, 0);
        const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(doorW, doorH, 0.04), mDoor);
        doorMesh.castShadow = true; doorMesh.receiveShadow = true;
        doorGroup.add(doorMesh);

        // Poignées des deux côtés
        [1, -1].forEach(function(side) {
            const handle = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), mHandle);
            handle.position.set(0.35, -0.2, 0.06 * side);
            doorGroup.add(handle);
            const handleBase = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 6), mHandle);
            handleBase.rotation.x = Math.PI / 2;
            handleBase.position.set(0.35, -0.2, 0.04 * side);
            doorGroup.add(handleBase);
        });

        const clickArea = new THREE.Mesh(new THREE.PlaneGeometry(doorW * 1.2, doorH * 1.2),
            new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, side: THREE.DoubleSide }));
        clickArea.position.set(0, 0, 0.02);
        clickArea.userData.isClickArea = true;
        doorGroup.add(clickArea);
        pivot.add(doorGroup);

        window._doorPivot = pivot;
        window._doorGroup = doorGroup;
        window._doorMesh = doorMesh;
        window._doorMat = mDoor;
        window._doorHighlightMat = mDoorHighlight;
        window._doorOpen = false;
        window._doorAnimating = false;
        window._doorData = {
            localX: doorX,
            localZ: doorZ,
            halfWidth: doorW / 2,
            isOpen: false
        };
    })();

    // Murs latéraux (et plafond) : ils débordent de quelques cm dans les coins. Avant, les surfaces s'arrêtaient pile
    // sur l'arête : de fines fentes laissaient passer la lumière du dehors = les « bords lumineux » de la chambre.
    plane(HALF_D + 0.06, WALL_H, mWall, -ROOM_W / 2, WALL_H / 2, HALF_D / 2 + 0.03, 0, Math.PI / 2);
    plane(HALF_D + 0.06, WALL_H, mWall, ROOM_W / 2, WALL_H / 2, HALF_D / 2 + 0.03, 0, -Math.PI / 2);

    // ─── PLAFOND ─────────────────────────────────────────────────
    // Le plafond déborde sur les côtés et vers le fond, mais PAS vers le couloir (z < 0) : sinon il se superposerait
    // au plafond du couloir, à la même hauteur, et scintillerait.
    plane(ROOM_W + 0.08, HALF_D + 0.06, mCeil, 0, WALL_H, HALF_D / 2 + 0.03, Math.PI / 2);

    // ─── PLINTHES ────────────────────────────────────────────────
    const mBaseboard = new THREE.MeshStandardMaterial({ color: 0x6a1a1a, roughness: 0.7 });
    const baseH = 0.12;
    const baseDepth = 0.03;
    box(ROOM_W / 2 - 0.6, baseH, baseDepth, mBaseboard, -(ROOM_W / 2 + 0.6) / 2, baseH / 2, 0.02);
    box(ROOM_W / 2 - 0.6, baseH, baseDepth, mBaseboard, (ROOM_W / 2 + 0.6) / 2, baseH / 2, 0.02);
    box(ROOM_W, baseH, baseDepth, mBaseboard, 0, baseH / 2, HALF_D - 0.02);
    box(baseDepth, baseH, HALF_D, mBaseboard, -ROOM_W / 2 + 0.02, baseH / 2, HALF_D / 2);
    box(baseDepth, baseH, HALF_D, mBaseboard, ROOM_W / 2 - 0.02, baseH / 2, HALF_D / 2);

    // ─── LIT ──────────────────────────────────────────────────────
    // Cadre arrondi en bois, tête de lit capitonnée en arche, matelas biseauté, deux oreillers
    // bombés et une couette qui retombe sur les côtés. Cliquer dessus (de près) : le joueur
    // s'allonge, regarde le plafond, ses yeux se ferment, puis o.onSleep() est appelé (le rêve).
    // Au retour du rêve : bed.wakeUp() (les yeux s'ouvrent, le joueur se lève à côté du lit).
    function createBed() {
        const group = new THREE.Group();

        // Dalle à coins ronds et bords biseautés (cadre, matelas)
        function roundedSlab(w, d, h, r, bv, mat) {
            const sw = w - 2 * bv, sd = d - 2 * bv, x = -sw / 2, y = -sd / 2;
            const rr = Math.min(r, sw / 2 - 0.001, sd / 2 - 0.001);
            const s = new THREE.Shape();
            s.moveTo(x + rr, y);
            s.lineTo(x + sw - rr, y);       s.quadraticCurveTo(x + sw, y, x + sw, y + rr);
            s.lineTo(x + sw, y + sd - rr);  s.quadraticCurveTo(x + sw, y + sd, x + sw - rr, y + sd);
            s.lineTo(x + rr, y + sd);       s.quadraticCurveTo(x, y + sd, x, y + sd - rr);
            s.lineTo(x, y + rr);            s.quadraticCurveTo(x, y, x + rr, y);
            const g = new THREE.ExtrudeGeometry(s, {
                depth: Math.max(0.002, h - 2 * bv), bevelEnabled: true,
                bevelThickness: bv, bevelSize: bv, bevelSegments: 4, curveSegments: 8
            });
            g.rotateX(-Math.PI / 2);
            g.translate(0, bv, 0);
            const m = new THREE.Mesh(g, mat);
            m.castShadow = true; m.receiveShadow = true;
            return m;
        }

        // Panneau en arche (tête de lit)
        function archPanel(hw, y0, y1, depth, bv, mat, z) {
            const s = new THREE.Shape();
            const a = hw - bv, b0 = y0 + bv, b1 = y1 - bv;
            s.moveTo(-a, b0); s.lineTo(a, b0); s.lineTo(a, b1 - 0.38);
            s.quadraticCurveTo(a, b1, 0, b1);
            s.quadraticCurveTo(-a, b1, -a, b1 - 0.38);
            s.lineTo(-a, b0);
            const g = new THREE.ExtrudeGeometry(s, {
                depth: depth - 2 * bv, bevelEnabled: true,
                bevelThickness: bv, bevelSize: bv, bevelSegments: 3, curveSegments: 16
            });
            g.translate(0, 0, bv);
            const m = new THREE.Mesh(g, mat);
            m.position.z = z;
            m.castShadow = true; m.receiveShadow = true;
            return m;
        }

        function createPatternTexture(colors, stripeWidth, bgColor) {
            const c = document.createElement('canvas');
            c.width = 256; c.height = 256;
            const ctx = c.getContext('2d');
            ctx.fillStyle = bgColor || '#f0e0d0';
            ctx.fillRect(0, 0, 256, 256);
            ctx.save();
            ctx.translate(128, 128);
            ctx.rotate(0.4);
            for (let i = -300; i < 300; i += 20) {
                ctx.fillStyle = colors[Math.abs(i / 20) % colors.length];
                ctx.fillRect(i, -300, stripeWidth || 8, 600);
            }
            ctx.restore();
            for (let i = 0; i < 80; i++) {
                ctx.fillStyle = colors[(i + 3) % colors.length];
                ctx.beginPath();
                ctx.arc(20 + Math.random() * 216, 20 + Math.random() * 216, 6 + Math.random() * 8, 0, Math.PI * 2);
                ctx.fill();
            }
            const t = new THREE.CanvasTexture(c);
            t.wrapS = t.wrapT = THREE.RepeatWrapping;
            t.repeat.set(2, 2);
            return t;
        }
        const blanketTex = createPatternTexture(['#e8a0b0', '#d08090', '#f0c0c8', '#c06070'], 10, '#f5e0e0');

        const woodMat = new THREE.MeshLambertMaterial({ map: woodTex, color: 0xb98a5e });
        const fabricMat = new THREE.MeshLambertMaterial({ color: 0xb48a94 });
        const buttonMat = new THREE.MeshLambertMaterial({ color: 0x8e6672 });
        const mattressMat = new THREE.MeshLambertMaterial({ color: 0xf6efe6 });
        const pillowMat = new THREE.MeshLambertMaterial({ color: 0xf3ece4 });
        const blanketMat = new THREE.MeshLambertMaterial({ map: blanketTex, color: 0xf0e0e0, side: THREE.DoubleSide });

        // Pieds tournés
        const legGeo = new THREE.LatheGeometry([
            new THREE.Vector2(0.03, 0), new THREE.Vector2(0.05, 0.03), new THREE.Vector2(0.034, 0.12),
            new THREE.Vector2(0.06, 0.2), new THREE.Vector2(0.05, 0.28), new THREE.Vector2(0.0, 0.3)
        ], 12);
        [[-0.58, -0.78], [0.58, -0.78], [-0.58, 1.78], [0.58, 1.78]].forEach(function(p) {
            const leg = new THREE.Mesh(legGeo, woodMat);
            leg.position.set(p[0], 0, p[1]);
            leg.castShadow = true;
            group.add(leg);
        });

        // Cadre
        const frame = roundedSlab(1.34, 2.7, 0.24, 0.06, 0.04, woodMat);
        frame.position.set(0, 0.28, 0.5);
        group.add(frame);

        // Tête de lit : arche en bois + coussin capitonné + boutons
        group.add(archPanel(0.74, 0.12, 1.5, 0.1, 0.03, woodMat, -0.95));
        group.add(archPanel(0.62, 0.4, 1.36, 0.07, 0.025, fabricMat, -0.86));
        for (let row = 0; row < 3; row++) {
            for (let col = 0; col < 4; col++) {
                const bx = -0.45 + col * 0.3 + (row % 2 ? 0.15 : 0);
                if (Math.abs(bx) > 0.5) continue;
                const btn = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), buttonMat);
                btn.position.set(bx, 0.82 + row * 0.19, -0.785);
                group.add(btn);
            }
        }

        // Matelas
        const mattress = roundedSlab(1.24, 2.5, 0.26, 0.1, 0.07, mattressMat);
        mattress.position.set(0, 0.52, 0.55);
        group.add(mattress);

        // Oreillers bombés
        [-0.3, 0.3].forEach(function(px, i) {
            const p = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), pillowMat);
            p.scale.set(0.27, 0.1, 0.2);
            p.position.set(px, 0.88, -0.38);
            p.rotation.y = i ? -0.07 : 0.07;
            p.rotation.z = i ? -0.03 : 0.03;
            p.castShadow = true; p.receiveShadow = true;
            group.add(p);
        });

        // Couette : plan ondulé qui retombe sur les côtés et au pied du lit
        const duvetGeo = new THREE.PlaneGeometry(1.56, 2.0, 40, 56);
        duvetGeo.rotateX(-Math.PI / 2);
        duvetGeo.translate(0, 0, 0.97);
        const pa = duvetGeo.attributes.position;
        for (let i = 0; i < pa.count; i++) {
            const u = pa.getX(i), v = pa.getZ(i);
            const dS = Math.max(0, Math.abs(u) - 0.62), dF = Math.max(0, v - 1.78);
            const dd = Math.sqrt(dS * dS + dF * dF);
            const t = Math.min(dd / 0.16, 1), k = 1 - t;
            let y = 0.8 - 0.4 * t * t * (3 - 2 * t);
            y += k * (0.011 * Math.sin(u * 11 + Math.sin(v * 3) * 2) + 0.016 * Math.sin(v * 6 + u * 2));
            const rv = (v - 0.12) / 0.09;
            y += k * 0.055 * Math.exp(-rv * rv);          // pli rabattu vers les oreillers
            pa.setY(i, y);
        }
        duvetGeo.computeVertexNormals();
        const duvet = new THREE.Mesh(duvetGeo, blanketMat);
        duvet.castShadow = true; duvet.receiveShadow = true;
        group.add(duvet);

        group.position.set(-7, 0, 0.8);
        group.rotation.y = Math.PI / 2;
        scene.add(group);
        group.updateMatrixWorld(true);
        window._bedPosition = group.position.clone();

        // ─── SE COUCHER : clic sur le lit → plafond → yeux fermés → o.onSleep() ───
        const S = { phase: 'idle', t: 0, clock: 0 };
        const startPos = new THREE.Vector3(), startQ = new THREE.Quaternion();
        const lyingPos = new THREE.Vector3(), lyingQ = new THREE.Quaternion();
        const standPos = new THREE.Vector3(), standQ = new THREE.Quaternion();
        const _m = new THREE.Matrix4(), _v = new THREE.Vector3();
        const ease = function(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
        function lookQ(eye, target, up) {
            _m.lookAt(eye, target, up);
            return new THREE.Quaternion().setFromRotationMatrix(_m);
        }

        // Paupières : deux bandes noires qui se rejoignent au milieu de l'écran
        let lidsEl = null, lidTop = null, lidBot = null;
        function setLids(a) {
            if (!lidsEl) {
                lidsEl = document.createElement('div');
                lidsEl.style.cssText = 'position:fixed;inset:0;z-index:40;pointer-events:none;display:none;overflow:hidden';
                const bar = 'position:absolute;left:0;right:0;height:0;background:#000;box-shadow:0 0 60px 36px #000';
                lidTop = document.createElement('div'); lidTop.style.cssText = bar + ';top:0';
                lidBot = document.createElement('div'); lidBot.style.cssText = bar + ';bottom:0';
                lidsEl.appendChild(lidTop); lidsEl.appendChild(lidBot);
                document.body.appendChild(lidsEl);
            }
            lidsEl.style.display = a <= 0.001 ? 'none' : 'block';
            lidTop.style.height = (a * 50.5) + '%';
            lidBot.style.height = (a * 50.5) + '%';
        }

        function next(phase) { S.phase = phase; S.t = 0; }

        // Tête sur l'oreiller, regard vers le plafond, le haut de l'écran vers la tête de lit
        function computeLying() {
            lyingPos.copy(group.localToWorld(new THREE.Vector3(0, 1.04, -0.12)));
            const head = group.localToWorld(new THREE.Vector3(0, 0, -1)).sub(group.localToWorld(new THREE.Vector3(0, 0, 0)));
            lyingQ.copy(lookQ(lyingPos, _v.copy(lyingPos).add(new THREE.Vector3(0, 1, 0)), head));
        }

        function startSleep() {
            if (S.phase !== 'idle') return;
            startPos.copy(camera.position);
            startQ.copy(camera.quaternion);
            computeLying();
            next('lying');
        }

        // Rechargement de la page pendant un rêve : on est déjà endormi, yeux fermés (pas d'animation)
        function resumeSleep() {
            if (S.phase !== 'idle') return;
            computeLying();
            camera.position.copy(lyingPos);
            camera.quaternion.copy(lyingQ);
            setLids(1);
            next('asleep');
        }

        function wakeUp() {
            if (S.phase !== 'asleep' && S.phase !== 'closing') return;
            // On se lève du côté du lit qui donne sur la pièce, face au milieu de la chambre
            standPos.copy(group.localToWorld(new THREE.Vector3(-1.05, 1.7, 0.4)));
            standQ.copy(lookQ(standPos, new THREE.Vector3(0, 1.5, 4.5), new THREE.Vector3(0, 1, 0)));
            next('waking');
        }

        function update(dt) {
            if (S.phase === 'idle') return;
            S.t += dt; S.clock += dt;
            let k;
            if (S.phase === 'lying') {
                k = Math.min(S.t / 2.0, 1);
                const e = ease(k);
                camera.position.lerpVectors(startPos, lyingPos, e);
                camera.position.y += Math.sin(Math.PI * e) * 0.12;
                camera.quaternion.copy(startQ).slerp(lyingQ, e);
                if (k >= 1) next('rest');
            } else if (S.phase === 'rest') {
                camera.position.copy(lyingPos);
                camera.position.y += Math.sin(S.clock * 1.6) * 0.008;
                camera.quaternion.copy(lyingQ);
                if (S.t >= 1.4) next('closing');
            } else if (S.phase === 'closing') {
                k = Math.min(S.t / 1.8, 1);
                camera.position.copy(lyingPos);
                camera.quaternion.copy(lyingQ);
                setLids(ease(k));
                if (k >= 1) {
                    next('asleep');
                    if (o.onSleep) o.onSleep(); else setTimeout(wakeUp, 1500);
                }
            } else if (S.phase === 'asleep') {
                camera.position.copy(lyingPos);
                camera.quaternion.copy(lyingQ);
            } else if (S.phase === 'waking') {
                k = Math.min(S.t / 2.2, 1);
                camera.position.copy(lyingPos);
                camera.quaternion.copy(lyingQ);
                setLids(1 - ease(k));
                if (k >= 1) next('rising');
            } else if (S.phase === 'rising') {
                k = Math.min(S.t / 1.6, 1);
                const e = ease(k);
                camera.position.lerpVectors(lyingPos, standPos, e);
                camera.position.y += Math.sin(Math.PI * e) * 0.15;
                camera.quaternion.copy(lyingQ).slerp(standQ, e);
                if (k >= 1) { setLids(0); S.phase = 'idle'; }
            }
        }

        // Clic sur le lit (à moins de 4,5 m)
        const bedMeshes = [];
        group.traverse(function(c) { if (c.isMesh) bedMeshes.push(c); });
        const bedRay = new THREE.Raycaster(), bedNdc = new THREE.Vector2();
        canvas.addEventListener('click', function(ev) {
            if (S.phase !== 'idle' || window._doorAnimating) return;
            const rect = canvas.getBoundingClientRect();
            bedNdc.set(((ev.clientX - rect.left) / rect.width) * 2 - 1, -((ev.clientY - rect.top) / rect.height) * 2 + 1);
            bedRay.setFromCamera(bedNdc, camera);
            const hit = bedRay.intersectObjects(bedMeshes, false);
            if (!hit.length || hit[0].distance > 4.5) return;
            startSleep();
        });

        return {
            group: group,
            update: update,
            startSleep: startSleep,
            wakeUp: wakeUp,
            resumeSleep: resumeSleep,
            isSleeping: function() { return S.phase !== 'idle'; }
        };
    }
    const bed = createBed();



    // ─── INTERRUPTEUR + CHAMBRE « MAUDITE » ─────────────────────────
    // Un interrupteur ancien (bakélite brune + laiton) sur le mur d'entrée, du côté de la poignée de la porte.
    // Un clic : la chambre devient sombre et des inscriptions rouges, des coulures, des mains, des yeux, des pas
    // apparaissent partout (murs, plafond, sol). Rien ne clignote. Un autre clic : retour à la normale.
    // Tout est dessiné au premier clic seulement (puis gardé).
    const scare = (function() {
        let dark = false, k = 0, built = false, hover = 0, hoverTarget = 0, eCur = 0, darkClock = 0;
        const group = new THREE.Group();
        group.visible = false;
        scene.add(group);
        const surfMats = [];
        const baseAmbient = ambient.intensity, baseGlow = windowGlow.intensity;

        // Lueur rouge déjà dans la scène (intensité 0) : le nombre de lumières ne change jamais, donc pas de saccade
        const redGlow = new THREE.PointLight(0x8a0000, 0, 18, 2);
        redGlow.position.set(0, 2.6, 4);
        scene.add(redGlow);

        // ── L'interrupteur : bakélite brune, anneau et levier en laiton (éclairé comme le reste de la chambre)
        const SW_X = 1.05, SW_Y = 1.25;
        const baseMat = new THREE.MeshPhongMaterial({ color: 0x3a281c, shininess: 18, specular: 0x221810 });
        const brassMat = new THREE.MeshPhongMaterial({ color: 0xa88a45, shininess: 55, specular: 0x7a6030 });
        const slotMat = new THREE.MeshLambertMaterial({ color: 0x1d130b });
        const sw = new THREE.Group();
        sw.position.set(SW_X, SW_Y, 0.026);
        scene.add(sw);
        function disc(r0, r1, h, z, mat) {
            const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 28), mat);
            m.rotation.x = Math.PI / 2;
            m.position.z = z;
            sw.add(m);
            return m;
        }
        disc(0.07, 0.075, 0.018, 0.009, baseMat);
        disc(0.052, 0.056, 0.012, 0.024, brassMat);
        disc(0.031, 0.031, 0.006, 0.03, slotMat);
        [-1, 1].forEach(function(s) {
            const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.006, 10), brassMat);
            sc.rotation.x = Math.PI / 2;
            sc.position.set(0, s * 0.064, 0.021);
            sw.add(sc);
        });
        const lever = new THREE.Group();
        lever.position.z = 0.03;
        lever.rotation.x = Math.PI / 3;                  // allumé : le levier pointe vers le haut
        sw.add(lever);
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.011, 0.075, 10), brassMat);
        stem.position.y = 0.0375;
        lever.add(stem);
        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.017, 12, 10), brassMat);
        knob.position.y = 0.078;
        lever.add(knob);
        // Zone de clic invisible, bien plus large que l'interrupteur
        const hitBox = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.36, 0.14), new THREE.MeshBasicMaterial({ visible: false }));
        hitBox.position.set(0, 0, 0.05);
        sw.add(hitBox);

        // Dans le noir l'interrupteur garde une faible lueur rouge ; au survol de la souris il s'éclaire doucement
        function tint() {
            const e = eCur, h = hover;
            baseMat.emissive.setRGB(0.2 * e + 0.2 * h, 0.045 * e + 0.12 * h, 0.04 * e + 0.05 * h);
            brassMat.emissive.setRGB(0.3 * e + 0.3 * h, 0.07 * e + 0.2 * h, 0.05 * e + 0.08 * h);
        }

        // ── NOIR COMPLET : quand l'interrupteur est sur « scare », tout ce qui appartient à la chambre (murs, sol, plafond,
        //    lit, télé, ordinateur, table de chevet, porte...) prend un matériau noir pur, non éclairé. On ne voit plus
        //    AUCUN objet : seules les inscriptions rouges (et l'interrupteur, faiblement rouge) restent visibles.
        //    Les lumières ne sont plus touchées (avant, la lumière ambiante baissait dans TOUTE la maison).
        // La lampe torche eclaire la chambre meme en mode scare : chaque materiau a un « jumeau » noir qui n'utilise AUCUNE lumiere de la scene
        // (donc noir total) et ne reagit qu'au faisceau de la torche (meme calcul que le dehors : IllusionNightPatch, defini plus bas dans ce fichier).
        const blackMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
        const twins = new Map(), twinSet = new Set();
        function twinOf(m) {
            let t = twins.get(m);
            if (t) return t;
            t = new THREE.MeshLambertMaterial({ color: (m && m.color) ? m.color.clone() : 0xffffff, map: (m && m.map) || null, side: m ? m.side : THREE.FrontSide,
                transparent: !!(m && m.transparent), opacity: (m && m.opacity !== undefined) ? m.opacity : 1, alphaTest: (m && m.alphaTest) || 0 });
            t.onBeforeCompile = function(sh) {
                if (window.IllusionNightPatch) window.IllusionNightPatch(sh);
                else sh.fragmentShader = sh.fragmentShader.replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb = vec3(0.0);\n#include <tonemapping_fragment>');   // pas de torche chargee : noir total
            };
            t.customProgramCacheKey = function() { return 'scare-torch-v1'; };
            twins.set(m, t); twinSet.add(t);
            return t;
        }
        function hasTwin(cur) { return twinSet.has(cur) || (Array.isArray(cur) && cur.some(function(x) { return twinSet.has(x); })); }
        const saved = new Map();          // mesh -> son vrai matériau
        let roots = [];
        function setRoots(list) { roots = list; }
        function keepsOwn(m) {            // matériaux qu'on ne noircit pas : invisibles (zones de clic) ou face couloir du mur d'entrée
            if (!m) return true;
            if (m.visible === false) return true;
            if (m.transparent && m.opacity <= 0.01) return true;
            return m === o.corridorWallMaterial;
        }
        function blackOf(m) {
            if (Array.isArray(m)) return m.map(function(x) { return keepsOwn(x) ? x : twinOf(x); });
            return keepsOwn(m) ? m : twinOf(m);
        }
        function walk(obj, fn) {
            if (obj === group || obj === sw) return;     // inscriptions et interrupteur : jamais noircis
            if (obj.isMesh && !obj.isSkinnedMesh) fn(obj);
            for (let i = 0; i < obj.children.length; i++) walk(obj.children[i], fn);
        }
        function blackout(on) {
            if (on) {
                roots.forEach(function(r) { walk(r, function(m) {
                    if (saved.has(m)) return;
                    saved.set(m, m.material);
                    m.material = blackOf(m.material);
                }); });
            } else {
                saved.forEach(function(mat, m) { m.material = mat; });
                saved.clear();
            }
        }
        function keepBlack() {            // si un objet change de matériau pendant le noir (survol...), on retient le nouveau et on le remet en noir
            saved.forEach(function(mat, m) {
                const cur = m.material;
                if (hasTwin(cur)) return;
                saved.set(m, cur);
                m.material = blackOf(cur);
            });
        }

        // ── Générateur pseudo-aléatoire (mêmes inscriptions à chaque partie)
        function rng(seed) {
            let a = seed >>> 0;
            return function() {
                a = (a + 0x6D2B79F5) >>> 0;
                let t = a;
                t = Math.imul(t ^ (t >>> 15), t | 1);
                t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
                return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
            };
        }
        const COLS = ['#b3001b', '#cf0f22', '#e8202f', '#8f0012', '#5a0009', '#ff3040', '#d4152a'];
        const FONT = '"Segoe Script","Bradley Hand","Brush Script MT","Comic Sans MS",cursive';
        const pick = function(r, arr) { return arr[(r() * arr.length) | 0]; };

        // ── Briques de dessin
        let CUR = null;   // { list, ctx } : coulures de la surface en cours, dessinées sur un calque à part (animé par un shader)
        function addDrip(x, y, dx, len, lw, col) {
            CUR.list.push({ x: x, y: y, dx: dx, len: len, lw: lw });
            const c = CUR.ctx;                    // même dessin que les anciennes coulures : trait de la couleur de la lettre + goutte ronde au bout
            c.save();
            c.strokeStyle = col; c.fillStyle = col; c.lineWidth = lw; c.lineCap = 'butt';
            c.beginPath(); c.moveTo(x, y); c.lineTo(x + dx, y + len); c.stroke();
            c.beginPath(); c.arc(x + dx, y + len, lw * 0.85, 0, Math.PI * 2); c.fill();
            c.restore();
        }
        function drip(ctx, x, y, size, col, r) {
            const len = size * (0.4 + r() * 2.6);
            const lw = Math.max(2, size * (0.03 + r() * 0.04));
            const dx = (r() - 0.5) * lw * 0.6;
            if (CUR) { addDrip(x, y, dx, len, lw, col); return; }
            ctx.save();
            ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dx, y + len); ctx.stroke();
            ctx.beginPath(); ctx.arc(x + dx, y + len, lw * 0.85, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
        }
        function splat(ctx, x, y, rad, col, r) {
            ctx.save();
            ctx.fillStyle = col;
            ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
            const n = 6 + ((r() * 8) | 0);
            for (let i = 0; i < n; i++) {
                const a = r() * Math.PI * 2, d = rad * (1.2 + r() * 3.2);
                ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, rad * (0.12 + r() * 0.35), 0, Math.PI * 2); ctx.fill();
            }
            ctx.restore();
        }
        function zigzag(ctx, x, y, len, size, ang, col, r) {
            ctx.save();
            ctx.translate(x, y); ctx.rotate(ang);
            ctx.strokeStyle = col; ctx.lineWidth = size * 0.05; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
            ctx.beginPath(); ctx.moveTo(0, 0);
            const n = 8 + ((r() * 8) | 0);
            for (let i = 1; i <= n; i++) ctx.lineTo(len * i / n, (i % 2 ? -1 : 1) * size * (0.1 + r() * 0.25));
            ctx.stroke();
            ctx.restore();
        }

        // Une lettre tremblante (légèrement tournée, étirée, décalée)
        function glyph(ctx, ch, w, size, r, mode) {
            ctx.save();
            ctx.translate(0, (r() - 0.5) * size * 0.14);
            ctx.rotate((r() - 0.5) * 0.35);
            ctx.scale(1, 0.9 + r() * 0.3);
            if (mode === 'thin') {
                ctx.lineWidth = Math.max(1, size * 0.022); ctx.strokeText(ch, -w / 2, 0);
            } else {
                ctx.lineWidth = size * 0.045;
                ctx.fillText(ch, -w / 2, 0);
                ctx.strokeText(ch, -w / 2, 0);
                if (mode === 'double') { ctx.translate(size * 0.025, size * 0.02); ctx.fillText(ch, -w / 2, 0); }
            }
            ctx.restore();
        }

        // Écrit un texte centré en (cx, cy). o.mode : 'fill' | 'thin' | 'double'
        function scrawl(S, text, cx, cy, size, ang, col, o) {
            const ctx = S.ctx, r = S.r;
            ctx.save();
            ctx.font = 'bold ' + size + 'px ' + FONT;
            ctx.textBaseline = 'alphabetic';
            const total = ctx.measureText(text).width * 0.92;
            const ca = Math.cos(ang), sa = Math.sin(ang);
            const ox = cx - (ca * total / 2 + sa * 0.3 * size), oy = cy - (sa * total / 2 - ca * 0.3 * size);
            ctx.translate(ox, oy);
            ctx.rotate(ang);
            ctx.globalAlpha = o.alpha || 1;
            ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineJoin = 'round';
            ctx.shadowColor = col; ctx.shadowBlur = o.mode === 'thin' ? 0 : size * 0.05;
            let x = 0;
            const drips = [];
            for (const ch of text) {
                const w = ctx.measureText(ch).width;
                ctx.save();
                ctx.translate(x + w / 2, 0);
                glyph(ctx, ch, w, size, r, o.mode);
                ctx.restore();
                if (ch !== ' ' && o.drips && r() < 0.38) drips.push([x + w * (0.2 + r() * 0.6), size * 0.08]);
                x += w * (0.85 + r() * 0.2);
            }
            if (o.strike && r() < o.strike) {             // trait rageur à travers le texte
                ctx.shadowBlur = 0; ctx.lineWidth = size * 0.05; ctx.lineCap = 'round';
                ctx.beginPath();
                const yy = -size * 0.25 + r() * size * 0.4;
                ctx.moveTo(-size * 0.1, yy);
                for (let i = 1; i <= 7; i++) ctx.lineTo(x * i / 7, yy + (r() - 0.5) * size * 0.2);
                ctx.stroke();
            }
            ctx.restore();
            drips.forEach(function(d) {   // les coulures tombent toujours vers le bas du mur
                drip(ctx, ox + ca * d[0] - sa * d[1], oy + sa * d[0] + ca * d[1], size * 0.8, col, r);
            });
            return total;
        }

        // Place un texte sans trop chevaucher les autres (un léger chevauchement reste possible)
        function putText(S, text, sizeM, o) {
            o = o || {};
            const r = S.r, size = sizeM * S.ppm;
            S.ctx.save(); S.ctx.font = 'bold ' + size + 'px ' + FONT;
            const w = S.ctx.measureText(text).width * 0.92;
            S.ctx.restore();
            const rad = Math.hypot(w, size * 1.15) / 2 * 0.8;
            const ang = o.ang !== undefined ? o.ang : (S.free ? r() * Math.PI * 2 : (r() - 0.5) * 0.5);
            let cx = o.x, cy = o.y;
            if (cx === undefined) {
                let ok = false;
                for (let t = 0; t < 70 && !ok; t++) {
                    cx = r() * S.W; cy = r() * S.H;
                    ok = S.fits(cx, cy, rad);
                }
                if (!ok) return false;
            }
            scrawl(S, text, cx, cy, size, ang, o.col || pick(r, COLS), {
                mode: o.mode || 'fill', alpha: o.alpha, drips: o.drips !== undefined ? o.drips : S.gravity, strike: o.strike !== undefined ? o.strike : 0.25
            });
            S.placed.push({ x: cx, y: cy, r: rad });
            return true;
        }

        const PHRASES = ['I love you', 'I love you', 'Zephyr', 'Zephyr', 'I love Zephyr', 'I love you Zephyr'];
        // Remplit les espaces libres : surtout du petit/moyen texte lisible, quelques gros
        function fillTexts(S, n, minM, maxM) {
            const r = S.r;
            for (let i = 0; i < n; i++) {
                const sz = minM + (maxM - minM) * Math.pow(r(), 2.2);
                const q = r();
                putText(S, pick(r, PHRASES), sz, { mode: q < 0.65 ? 'fill' : q < 0.85 ? 'thin' : 'double', alpha: 0.72 + r() * 0.28 });
            }
        }

        function heart(S, x, y, s, col) {
            const ctx = S.ctx, r = S.r;
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate((r() - 0.5) * 0.25);
            ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
            ctx.shadowColor = col; ctx.shadowBlur = s * 0.04;
            for (let p = 0; p < 4; p++) {                 // repassé plusieurs fois, comme au feutre
                ctx.lineWidth = s * (0.035 + r() * 0.03);
                ctx.beginPath();
                for (let i = 0; i <= 48; i++) {
                    const t = i / 48 * Math.PI * 2;
                    const hx = 16 * Math.pow(Math.sin(t), 3);
                    const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
                    const px = hx / 17 * s * 0.5 + (r() - 0.5) * s * 0.03, py = hy / 17 * s * 0.5 + (r() - 0.5) * s * 0.03;
                    if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
                }
                ctx.stroke();
            }
            ctx.lineWidth = s * 0.04;                     // une estafilade en travers
            ctx.beginPath();
            ctx.moveTo(-s * 0.55, -s * 0.3);
            for (let i = 1; i <= 6; i++) ctx.lineTo(-s * 0.55 + s * 1.1 * i / 6, -s * 0.3 + s * 0.7 * i / 6 + (r() - 0.5) * s * 0.1);
            ctx.stroke();
            ctx.restore();
            S.placed.push({ x: x, y: y, r: s * 0.55 });
            if (S.gravity) for (let i = 0; i < 3; i++) drip(ctx, x + (r() - 0.5) * s * 0.3, y + s * 0.4, s * 0.5, col, r);
        }

        // Main : paume étroite, quatre doigts effilés avec leurs plis, pouce, traînée du bras
        // et du sang qui coule des bouts de doigts. mirror = main inversée.
        function hand(S, x, y, s, ang, col, mirror) {
            const ctx = S.ctx, r = S.r;
            const ca = Math.cos(ang), sa = Math.sin(ang), mx = mirror ? -1 : 1;
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(ang);
            if (mirror) ctx.scale(-1, 1);
            ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
            ctx.shadowColor = col; ctx.shadowBlur = s * 0.025;

            // traînée du poignet / de l'avant-bras vers le bas
            const g = ctx.createLinearGradient(0, s * 0.45, 0, s * 1.8);
            g.addColorStop(0, col); g.addColorStop(1, 'rgba(120,0,16,0)');
            ctx.save();
            ctx.globalAlpha = 0.6; ctx.fillStyle = g; ctx.shadowBlur = 0;
            ctx.beginPath(); ctx.moveTo(-0.15 * s, 0.45 * s); ctx.lineTo(0.15 * s, 0.45 * s);
            ctx.lineTo(0.2 * s, 1.8 * s); ctx.lineTo(-0.2 * s, 1.8 * s); ctx.fill();
            ctx.restore();

            // paume
            ctx.beginPath();
            ctx.moveTo(-0.14 * s, 0.62 * s);
            ctx.bezierCurveTo(-0.27 * s, 0.4 * s, -0.27 * s, 0.1 * s, -0.24 * s, -0.08 * s);
            ctx.lineTo(0.24 * s, -0.08 * s);
            ctx.bezierCurveTo(0.29 * s, 0.1 * s, 0.24 * s, 0.4 * s, 0.14 * s, 0.62 * s);
            ctx.closePath(); ctx.fill();

            // doigt effilé : base (x0,y0), longueur, largeur base → bout, inclinaison
            function finger(x0, y0, len, w0, w1, bend) {
                const tx = x0 + bend * len, ty = y0 - len;
                ctx.beginPath();
                ctx.moveTo(x0 - w0 / 2, y0);
                ctx.quadraticCurveTo((x0 + tx) / 2 - w0 / 2 * 0.9, (y0 + ty) / 2, tx - w1 / 2, ty);
                ctx.arc(tx, ty, w1 / 2, Math.PI, 0, false);
                ctx.quadraticCurveTo((x0 + tx) / 2 + w0 / 2 * 0.9, (y0 + ty) / 2, x0 + w0 / 2, y0);
                ctx.closePath(); ctx.fill();
                return [tx, ty];
            }
            // index, majeur, annulaire, auriculaire
            const spec = [[0.175, 0.52, 0.1, 0.07, 0.05], [0.065, 0.6, 0.1, 0.07, 0.02], [-0.05, 0.55, 0.095, 0.068, -0.03], [-0.165, 0.42, 0.085, 0.06, -0.08]];
            const tips = [];
            spec.forEach(function(f) {
                const len = f[1] * s * (0.96 + r() * 0.08), bend = f[4] + (r() - 0.5) * 0.06;
                const t = finger(f[0] * s, -0.06 * s, len, f[2] * s, f[3] * s, bend);
                tips.push(t);
            });
            // pouce, plus court et plus large, écarté
            const th = finger(0.2 * s, 0.34 * s, 0.4 * s, 0.12 * s, 0.09 * s, 0.62);
            tips.push(th);

            // plis des doigts et lignes de la paume : traits sombres (sang qui a séché dans les creux)
            ctx.shadowBlur = 0;
            ctx.strokeStyle = 'rgba(55,0,8,0.55)'; ctx.lineWidth = s * 0.011;
            spec.forEach(function(f, i) {
                [0.33, 0.66].forEach(function(q) {
                    const cx = f[0] * s + f[4] * f[1] * s * q, cy = -0.06 * s - f[1] * s * q, w = f[2] * s * 0.36;
                    ctx.beginPath(); ctx.moveTo(cx - w, cy); ctx.quadraticCurveTo(cx, cy + s * 0.012, cx + w, cy); ctx.stroke();
                });
            });
            ctx.beginPath(); ctx.moveTo(-0.2 * s, 0.1 * s); ctx.quadraticCurveTo(0, 0.2 * s, 0.22 * s, 0.05 * s); ctx.stroke();   // ligne de cœur
            ctx.beginPath(); ctx.moveTo(0.08 * s, 0.04 * s); ctx.quadraticCurveTo(0.0 * s, 0.28 * s, 0.1 * s, 0.5 * s); ctx.stroke(); // ligne de vie
            ctx.restore();

            // du sang coule des bouts de doigts (en repère mur : toujours vers le bas)
            if (S.gravity) {
                tips.forEach(function(t, i) {
                    if (r() < 0.75) {
                        const lx = t[0] * mx;
                        drip(ctx, x + ca * lx - sa * t[1], y + sa * lx + ca * t[1], s * (0.45 + r() * 0.5), col, r);
                    }
                });
                drip(ctx, x + ca * 0.05 * s * mx - sa * 0.6 * s, y + sa * 0.05 * s * mx + ca * 0.6 * s, s * 0.9, col, r);   // poignet
            }
            S.placed.push({ x: x, y: y - 0.05 * s, r: 0.8 * s });
        }

        function eye(S, x, y, s, col) {
            const ctx = S.ctx, r = S.r;
            ctx.save();
            ctx.translate(x, y);
            ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
            ctx.shadowColor = col; ctx.shadowBlur = s * 0.04;
            for (let p = 0; p < 3; p++) {
                const j = (r() - 0.5) * s * 0.08;
                ctx.lineWidth = s * (0.035 + r() * 0.03);
                ctx.beginPath(); ctx.moveTo(-s, j);
                ctx.quadraticCurveTo(0, -s * 0.8 + j, s, j);
                ctx.quadraticCurveTo(0, s * 0.8 + j, -s, j);
                ctx.stroke();
            }
            ctx.lineWidth = s * 0.05;
            ctx.beginPath(); ctx.arc(0, 0, s * 0.34, 0, Math.PI * 2); ctx.stroke();
            ctx.beginPath(); ctx.arc(0, 0, s * 0.17, 0, Math.PI * 2); ctx.fill();
            ctx.lineWidth = s * 0.035;
            for (let i = 0; i < 9; i++) {                 // cils
                const a = -Math.PI * (0.15 + 0.7 * i / 8);
                ctx.beginPath(); ctx.moveTo(Math.cos(a) * s * 0.85, Math.sin(a) * s * 0.55);
                ctx.lineTo(Math.cos(a) * s * 1.1, Math.sin(a) * s * 0.85); ctx.stroke();
            }
            ctx.restore();
            S.placed.push({ x: x, y: y, r: s * 1.1 });
            if (S.gravity) { drip(ctx, x - s * 0.1, y + s * 0.5, s * 0.9, col, r); drip(ctx, x + s * 0.3, y + s * 0.45, s * 0.6, col, r); }
        }

        function tally(S, x, y, s, groups, col) {         // traits de comptage : combien de jours ?
            const ctx = S.ctx, r = S.r;
            ctx.save();
            ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.lineWidth = s * 0.07;
            ctx.shadowColor = col; ctx.shadowBlur = s * 0.04;
            for (let g = 0; g < groups; g++) {
                const gx = x + (g % 4) * s * 1.35, gy = y + Math.floor(g / 4) * s * 1.5;
                for (let i = 0; i < 4; i++) {
                    ctx.beginPath(); ctx.moveTo(gx + i * s * 0.28, gy + (r() - 0.5) * s * 0.06);
                    ctx.lineTo(gx + i * s * 0.28 + (r() - 0.5) * s * 0.06, gy + s); ctx.stroke();
                }
                ctx.beginPath(); ctx.moveTo(gx - s * 0.12, gy + s * 0.85); ctx.lineTo(gx + s * 0.95, gy + s * 0.12); ctx.stroke();
            }
            ctx.restore();
            S.placed.push({ x: x + s * 2, y: y + s * 0.8, r: s * (1.5 + Math.min(groups, 4) * 0.2) });
        }

        // Le même texte recopié ligne après ligne, de plus en plus déglingué (« punition »)
        function lines(S, text, cx, y0, rows, sizeM, col) {
            const r = S.r, size = sizeM * S.ppm;
            for (let i = 0; i < rows; i++) {
                const m = i / (rows - 1 || 1);
                const w = scrawl(S, text, cx + (r() - 0.5) * m * size * 1.2, y0 + i * size * 1.25, size * (1 + m * 0.35), (r() - 0.5) * m * 0.22, col,
                    { mode: 'fill', alpha: 0.95 - m * 0.2, drips: i === rows - 1 || r() < 0.2, strike: 0.1 + m * 0.4 });
                S.placed.push({ x: cx, y: y0 + i * size * 1.25, r: w / 2 * 0.8 });
            }
        }

        // Texte en cercle / en spirale. r1 === r0 : cercle ; sinon spirale qui s'ouvre vers l'extérieur
        function ringText(S, text, cx, cy, r0, r1, sizeM, col, turns) {
            const ctx = S.ctx, r = S.r, size = sizeM * S.ppm;
            ctx.save();
            ctx.font = 'bold ' + size + 'px ' + FONT;
            ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineJoin = 'round';
            ctx.shadowColor = col; ctx.shadowBlur = size * 0.04;
            let th = r() * 6.28, rad = r0 * S.ppm, i = 0;
            const R0 = r0 * S.ppm, R1 = r1 * S.ppm, end = th + Math.PI * 2 * (turns || 1);
            while (th < end && i < 2500) {
                const ch = text[i % text.length]; i++;
                const w = ctx.measureText(ch).width;
                if (ch !== ' ') {
                    ctx.save();
                    ctx.translate(cx + Math.cos(th) * rad, cy + Math.sin(th) * rad);
                    ctx.rotate(th + Math.PI / 2);
                    glyph(ctx, ch, w, size, r, 'fill');
                    ctx.restore();
                }
                const dth = (w * 0.9) / Math.max(rad, 1);
                th += dth;
                rad = R0 + (R1 - R0) * ((th - (end - Math.PI * 2 * (turns || 1))) / (Math.PI * 2 * (turns || 1)));
            }
            ctx.restore();
            S.placed.push({ x: cx, y: cy, r: Math.max(R0, R1) });
        }

        // Pas nus de (x0,y0) à (x1,y1) (pixels), pied gauche / pied droit
        function footprints(S, x0, y0, x1, y1, step, col, wob) {
            const ctx = S.ctx, r = S.r, ppm = S.ppm;
            const L = Math.hypot(x1 - x0, y1 - y0), n = Math.floor(L / step);
            const hd = Math.atan2(y1 - y0, x1 - x0), nx = -Math.sin(hd), ny = Math.cos(hd);
            for (let i = 0; i <= n; i++) {
                const t = i * step, side = i % 2 ? 1 : -1;
                const off = side * 0.11 * ppm + Math.sin(i * 0.7) * wob * ppm;
                const px = x0 + Math.cos(hd) * t + nx * off, py = y0 + Math.sin(hd) * t + ny * off;
                ctx.save();
                ctx.translate(px, py);
                ctx.rotate(hd + Math.PI / 2 + (r() - 0.5) * 0.25);
                ctx.globalAlpha = 0.9 - (i / (n + 1)) * 0.45;   // l'empreinte s'estompe en s'éloignant
                ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = ppm * 0.01;
                ctx.beginPath(); ctx.ellipse(0, 0, 0.05 * ppm, 0.115 * ppm, 0, 0, Math.PI * 2); ctx.fill();     // plante
                ctx.beginPath(); ctx.arc(0, 0.1 * ppm, 0.04 * ppm, 0, Math.PI * 2); ctx.fill();                  // talon
                for (let f = 0; f < 5; f++) {
                    ctx.beginPath();
                    ctx.arc((f - 2) * 0.022 * ppm * side, -0.125 * ppm + Math.abs(f - 1) * 0.006 * ppm, (0.021 - f * 0.0016) * ppm, 0, Math.PI * 2);
                    ctx.fill();
                }
                ctx.restore();
                S.placed.push({ x: px, y: py, r: 0.12 * ppm });
            }
        }

        // Longues coulures qui partent du haut du mur (comme si ça avait coulé du plafond)
        function streaks(S, n) {
            const ctx = S.ctx, r = S.r;
            for (let i = 0; i < n; i++) {
                const x = r() * S.W, len = (0.3 + r() * 2.2) * S.ppm, lw = (0.012 + r() * 0.03) * S.ppm;
                const col = pick(r, COLS);
                addDrip(x, 0, (r() - 0.5) * lw, len, lw, col);
            }
        }

        // ── Carte des coulures : chaque coulure est un trait vertical dont les canaux codent
        //    R = avancement le long de la coulure (0 en haut → 1 au bout), G = retard de départ, B = vitesse.
        //    Le shader la fait couler : elle s'allonge peu à peu, puis une goutte glisse sans fin le long du trait.
        function renderDrips(S, holes) {
            const c = document.createElement('canvas');
            c.width = S.cw; c.height = S.ch;
            const ctx = c.getContext('2d');
            ctx.scale(1, S.ch / S.H);
            S.drips.forEach(function(d) {
                const vel = 0.04 + Math.random() * 0.1;                      // mètres par seconde
                const rate = Math.min(0.3, Math.max(0.015, vel / Math.max(d.len / S.ppm, 0.05)));
                const dB = Math.round(Math.random() * 255), rB = Math.round(rate / 0.3 * 255);
                const g = ctx.createLinearGradient(0, d.y, 0, d.y + d.len);
                g.addColorStop(0, 'rgb(0,' + dB + ',' + rB + ')');
                g.addColorStop(1, 'rgb(255,' + dB + ',' + rB + ')');
                ctx.strokeStyle = g; ctx.lineWidth = d.lw; ctx.lineCap = 'butt';
                ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + d.dx, d.y + d.len); ctx.stroke();
                ctx.fillStyle = 'rgb(255,' + dB + ',' + rB + ')';             // la goutte au bout
                ctx.beginPath(); ctx.arc(d.x + d.dx, d.y + d.len, d.lw * 0.85, 0, Math.PI * 2); ctx.fill();
            });
            holes.forEach(function(h) { ctx.clearRect(h[0], h[1], h[2] - h[0], h[3] - h[1]); });
            return flatTex(c);
        }
        function flatTex(c) {      // pas de mipmaps : les canaux codés ne doivent pas se mélanger
            const tex = new THREE.CanvasTexture(c);
            tex.generateMipmaps = false;
            tex.minFilter = THREE.LinearFilter;
            tex.magFilter = THREE.LinearFilter;
            return tex;
        }
        const DRIP_VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
        // dripColor = les coulures telles qu'elles étaient dessinées (couleur de la lettre, bout rond) ;
        // dripInfo = avancement / retard / vitesse. On garde les couleurs d'origine telles quelles (pas de conversion).
        const DRIP_FS = [
            'uniform sampler2D dripColor; uniform sampler2D dripInfo; uniform float uTime; uniform float uOpacity; varying vec2 vUv;',
            'void main(){',
            '  vec4 c = texture2D(dripColor, vUv);',
            '  vec4 d = texture2D(dripInfo, vUv);',
            '  if (c.a < 0.02 || d.a < 0.02) discard;',
            '  float p = d.r;',
            '  float t0 = uTime - d.g * 8.0;',
            '  float rate = max(d.b * 0.3, 0.012);',
            '  float g = clamp(t0 * rate, 0.0, 1.0);',
            '  if (t0 <= 0.0 || p > g) discard;',
            '  float done = step(0.999, g);',
            '  float cyc = fract(t0 * rate * 0.5 + fract(d.g * 37.1));',
            '  float bead = done * smoothstep(0.06, 0.0, abs(p - cyc));',
            '  float tip = (1.0 - done) * smoothstep(0.05, 0.0, g - p);',
            '  vec3 col = mix(c.rgb, min(c.rgb * 1.3 + vec3(0.05, 0.02, 0.03), vec3(1.0)), 0.8 * (bead + tip));',
            '  gl_FragColor = vec4(col, c.a * uOpacity);',
            '}'
        ].join('\n');
        const dripMats = [];

        // ── Une surface = un canvas. wm × hm en mètres ; spec.holes = [u0, v0, u1, v1] laissés vides ; spec.compose(S)
        function makeSurface(wm, hm, cw, ch, seed, spec) {
            const c = document.createElement('canvas');
            c.width = cw; c.height = ch;
            const ctx = c.getContext('2d');
            const ppm = cw / wm;
            ctx.scale(1, ch / (hm * ppm));             // on dessine en pixels « carrés »
            const holes = (spec.holes || []).map(function(h) { return [h[0] * ppm, h[1] * ppm, h[2] * ppm, h[3] * ppm]; });
            const S = {
                ctx: ctx, r: rng(seed), W: cw, H: hm * ppm, ppm: ppm, free: !!spec.free, gravity: !spec.free,
                cw: cw, ch: ch, placed: [], tol: 0.62,
                fits: function(x, y, rad) {
                    for (let i = 0; i < holes.length; i++) {
                        const h = holes[i], pad = rad * 0.5;
                        if (x > h[0] - pad && x < h[2] + pad && y > h[1] - pad && y < h[3] + pad) return false;
                    }
                    for (let i = 0; i < S.placed.length; i++) {
                        const p = S.placed[i], dx = p.x - x, dy = p.y - y, m = (p.r + rad) * S.tol;
                        if (dx * dx + dy * dy < m * m) return false;
                    }
                    return true;
                }
            };
            const dcv = document.createElement('canvas');       // calque des coulures (mêmes dimensions)
            dcv.width = cw; dcv.height = ch;
            const dctx = dcv.getContext('2d');
            dctx.scale(1, ch / (hm * ppm));
            CUR = { list: [], ctx: dctx };
            S.drips = CUR.list;
            spec.compose(S);
            CUR = null;
            holes.forEach(function(h) { ctx.clearRect(h[0], h[1], h[2] - h[0], h[3] - h[1]); });
            const tex = new THREE.CanvasTexture(c);
            tex.encoding = THREE.sRGBEncoding;
            tex.anisotropy = 8;
            let dripColor = null, dripInfo = null;
            if (S.drips.length) {
                holes.forEach(function(h) { dctx.clearRect(h[0], h[1], h[2] - h[0], h[3] - h[1]); });
                dripColor = flatTex(dcv);
                dripInfo = renderDrips(S, holes);
            }
            return { tex: tex, dripColor: dripColor, dripInfo: dripInfo };
        }

        function addSurface(w, h, cw, ch, seed, spec, px, py, pz, rx, ry) {
            const res = makeSurface(w, h, cw, ch, seed, spec);
            const mat = new THREE.MeshBasicMaterial({
                map: res.tex, transparent: true, opacity: 0, depthWrite: false,
                polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
            });
            surfMats.push(mat);
            const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
            m.position.set(px, py, pz);
            m.rotation.x = rx || 0;
            m.rotation.y = ry || 0;
            m.renderOrder = 5;
            group.add(m);
            if (res.dripInfo) {                      // calque des coulures animées, posé sur la même surface
                const dm = new THREE.ShaderMaterial({
                    uniforms: { dripColor: { value: res.dripColor }, dripInfo: { value: res.dripInfo }, uTime: { value: 0 }, uOpacity: { value: 0 } },
                    vertexShader: DRIP_VS, fragmentShader: DRIP_FS, transparent: true, depthWrite: false,
                    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
                });
                dripMats.push(dm);
                const dmesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), dm);
                dmesh.renderOrder = 6;
                m.add(dmesh);
            }
        }

        function scribbles(S, n) {
            const r = S.r;
            for (let i = 0; i < n; i++) zigzag(S.ctx, r() * S.W, r() * S.H, (0.4 + r() * 1.2) * S.ppm, 0.2 * S.ppm, S.free ? r() * 6.283 : (r() - 0.5) * 1.2, pick(r, COLS), r);
        }
        function splats(S, n, maxM) {
            const r = S.r;
            for (let i = 0; i < n; i++) splat(S.ctx, r() * S.W, r() * S.H, (0.01 + r() * maxM) * S.ppm, pick(r, COLS), r);
        }

        const jobs = [];
        function queueJobs() {
            const W = 16, H = WALL_H;           // les inscriptions restent sur les 16 m du milieu

            // Mur d'entrée (z = 0). u = x + 8, v = 3,6 − hauteur. On laisse libres la porte et l'interrupteur.
            jobs.push(function() { addSurface(W, H, 2048, 512, 11, {
                holes: [[W / 2 - 0.9, H - 2.5, W / 2 + 0.9, H], [W / 2 + SW_X - 0.2, H - SW_Y - 0.22, W / 2 + SW_X + 0.2, H - SW_Y + 0.22]],
                compose: function(S) {
                    const p = S.ppm;
                    putText(S, 'I love you Zephyr', 0.6, { x: 8 * p, y: 0.62 * p, ang: -0.015, col: '#d3101f', drips: true });   // au-dessus de la porte
                    hand(S, 6.7 * p, 2.3 * p, 0.55 * p, -0.2, '#b3001b');          // des mains accrochées au chambranle
                    hand(S, 9.6 * p, 1.9 * p, 0.5 * p, 0.25, '#cf0f22', true);
                    heart(S, 2.6 * p, 1.9 * p, 1.1 * p, '#d4152a');
                    putText(S, 'Zephyr', 0.2, { x: 2.6 * p, y: 1.95 * p, ang: -0.1, col: '#ff3040', drips: false });
                    eye(S, 4.9 * p, 1.15 * p, 0.45 * p, '#b3001b');
                    eye(S, 12.3 * p, 0.95 * p, 0.55 * p, '#cf0f22');
                    tally(S, 13.6 * p, 2.2 * p, 0.38 * p, 7, '#8f0012');
                    lines(S, 'I love you Zephyr', 11.2 * p, 1.4 * p, 5, 0.2, '#e8202f');
                    fillTexts(S, 60, 0.14, 0.5);
                    streaks(S, 16); scribbles(S, 8); splats(S, 34, 0.05);
                }
            }, 0, H / 2, 0.045, 0, 0); });

            // Mur du fond (z = HALF_D). u = 8 − x. On laisse libre la fenêtre.
            jobs.push(function() { addSurface(W, H, 2048, 512, 23, {
                holes: [[W / 2 - (-2.49) - 1.025, 0.7, W / 2 - (-2.49) + 1.025, 2.9]],   // les fenêtres
                compose: function(S) {
                    const p = S.ppm;
                    putText(S, 'I love you Zephyr', 0.5, { x: 8 * p, y: 0.36 * p, ang: 0.01, col: '#d3101f', drips: true });   // au-dessus de la fenêtre
                    eye(S, 5.5 * p, 1.7 * p, 0.55 * p, '#cf0f22');                  // des yeux qui guettent de chaque côté
                    eye(S, 10.5 * p, 1.7 * p, 0.55 * p, '#cf0f22');
                    heart(S, 3.0 * p, 1.9 * p, 0.95 * p, '#b3001b');
                    hand(S, 12.9 * p, 2.2 * p, 0.55 * p, 0.2, '#8f0012');
                    tally(S, 0.9 * p, 2.3 * p, 0.38 * p, 6, '#cf0f22');
                    fillTexts(S, 58, 0.14, 0.5);
                    streaks(S, 16); scribbles(S, 8); splats(S, 34, 0.05);
                }
            }, 0, H / 2, HALF_D - 0.045, 0, Math.PI); });

            // Mur de gauche, côté lit (u = 8 − z) : un grand cœur lacéré juste au-dessus du lit
            jobs.push(function() { addSurface(HALF_D, H, 1024, 512, 37, {
                compose: function(S) {
                    const p = S.ppm;
                    heart(S, 7.0 * p, 1.0 * p, 1.5 * p, '#d4152a');
                    putText(S, 'Zephyr', 0.34, { x: 7.0 * p, y: 1.05 * p, ang: -0.08, col: '#ff3040', drips: false, strike: 0 });
                    lines(S, 'I love you Zephyr', 3.3 * p, 0.55 * p, 7, 0.22, '#e8202f');
                    hand(S, 0.9 * p, 2.0 * p, 0.5 * p, 0.1, '#b3001b');
                    fillTexts(S, 30, 0.14, 0.45);
                    streaks(S, 8); scribbles(S, 5); splats(S, 20, 0.05);
                }
            }, -ROOM_W / 2 + 0.045, H / 2, HALF_D / 2, 0, Math.PI / 2); });

            // Mur de droite (u = z) : « Zephyr » en grand, griffé
            jobs.push(function() { addSurface(HALF_D, H, 1024, 512, 41, {
                compose: function(S) {
                    const p = S.ppm;
                    putText(S, 'Zephyr', 0.85, { x: 4.2 * p, y: 1.2 * p, ang: -0.06, col: '#cf0f22', drips: true });
                    eye(S, 1.3 * p, 2.3 * p, 0.45 * p, '#b3001b');
                    tally(S, 5.6 * p, 2.3 * p, 0.36 * p, 5, '#8f0012');
                    hand(S, 7.2 * p, 1.3 * p, 0.5 * p, -0.15, '#cf0f22', true);
                    fillTexts(S, 32, 0.14, 0.45);
                    streaks(S, 8); scribbles(S, 5); splats(S, 20, 0.05);
                }
            }, ROOM_W / 2 - 0.045, H / 2, HALF_D / 2, 0, -Math.PI / 2); });

            // Plafond (u = x + 8, v = 8 − z) : une spirale d'écriture juste au-dessus de l'oreiller, un anneau au milieu
            jobs.push(function() { addSurface(W, HALF_D, 2048, 1024, 53, {
                free: true,
                compose: function(S) {
                    const p = S.ppm;
                    ringText(S, 'I love you Zephyr  ', 1.2 * p, 7.1 * p, 0.12, 1.0, 0.11, '#e8202f', 5);   // spirale (au-dessus du lit)
                    ringText(S, 'I love you Zephyr  ', 8.0 * p, 4.0 * p, 2.4, 2.4, 0.26, '#cf0f22', 1);                        // anneau au centre
                    heart(S, 8.0 * p, 4.0 * p, 1.5 * p, '#d4152a');
                    putText(S, 'Zephyr', 0.4, { x: 8.0 * p, y: 4.05 * p, ang: 0.15, col: '#ff3040', strike: 0 });
                    fillTexts(S, 38, 0.16, 0.5);
                    scribbles(S, 10); splats(S, 50, 0.05);
                }
            }, 0, WALL_H - 0.02, HALF_D / 2, Math.PI / 2, 0); });

            // Sol (u = x + 8, v = z) : des pas qui vont de la porte au lit, puis du lit à la fenêtre
            jobs.push(function() { addSurface(W, HALF_D, 2048, 1024, 67, {
                free: true,
                compose: function(S) {
                    const p = S.ppm;
                    footprints(S, 8.0 * p, 0.7 * p, 3.0 * p, 1.0 * p, 0.55 * p, '#8f0012', 0.05);       // porte → pied du lit
                    splat(S.ctx, 3.0 * p, 1.05 * p, 0.2 * p, '#8f0012', S.r);
                    footprints(S, 2.7 * p, 1.5 * p, 8.2 * p, 7.2 * p, 0.55 * p, '#7d0010', 0.1);        // lit → fenêtre
                    ringText(S, 'I love you Zephyr  ', 11.0 * p, 4.0 * p, 1.7, 1.7, 0.22, '#b3001b', 1);
                    heart(S, 11.0 * p, 4.0 * p, 1.2 * p, '#cf0f22');
                    fillTexts(S, 34, 0.16, 0.5);
                    scribbles(S, 8); splats(S, 60, 0.06);
                }
            }, 0, 0.006, HALF_D / 2, -Math.PI / 2, 0); });
        }

        // Les 6 surfaces sont dessinées en douceur, une toutes les 0,6 s à partir de 3 s après le chargement
        // (pas de saccade) ; si on clique avant, le reste est dessiné d'un coup.
        queueJobs();
        function buildStep() { const j = jobs.shift(); if (j) j(); }
        function ensureBuilt() { while (jobs.length) jobs.shift()(); }
        for (let i = 0; i < jobs.length; i++) setTimeout(buildStep, 3000 + i * 600);

        function toggle() {
            dark = !dark;
            if (dark) { ensureBuilt(); darkClock = 0; }      // les coulures repartent du début à chaque extinction
            lever.rotation.x = dark ? (2 * Math.PI) / 3 : Math.PI / 3;      // éteint : le levier pointe vers le bas
            blackout(dark);
        }

        function applyLook() {
            // plus de lumière rouge ni de baisse des lumières : la chambre est déjà noire (matériau noir), seules les inscriptions apparaissent
            for (let i = 0; i < surfMats.length; i++) surfMats[i].opacity = eCur;
            group.visible = k > 0.001;
        }

        // Pour la sauvegarde : lire l'état, et le rétablir d'un coup au chargement (sans animation).
        // Les coulures sont alors déjà arrivées au bout (la lumière est éteinte « depuis un moment »).
        function isDark() { return dark; }
        function setDark(v) {
            v = !!v;
            if (v === dark) return;
            dark = v;
            lever.rotation.x = dark ? (2 * Math.PI) / 3 : Math.PI / 3;
            if (dark) { ensureBuilt(); darkClock = 90; }
            k = dark ? 1 : 0;
            eCur = k;
            blackout(dark);
            applyLook();
        }

        function update(dt) {
            const target = dark ? 1 : 0;
            if (k !== target) {
                k += Math.sign(target - k) * Math.min(Math.abs(target - k), dt / 0.8);
                eCur = k * k * (3 - 2 * k);
                applyLook();
            }
            if (dark) { darkClock += dt; keepBlack(); }
            for (let i = 0; i < dripMats.length; i++) {
                dripMats[i].uniforms.uTime.value = darkClock;
                dripMats[i].uniforms.uOpacity.value = eCur;
            }
            hover += (hoverTarget - hover) * Math.min(1, dt * 10);
            tint();
        }

        // Clic / survol sur l'interrupteur (zone de clic large, jusqu'à 5 m)
        const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
        function overSwitch(ev) {
            const rect = canvas.getBoundingClientRect();
            ndc.set(((ev.clientX - rect.left) / rect.width) * 2 - 1, -((ev.clientY - rect.top) / rect.height) * 2 + 1);
            ray.setFromCamera(ndc, camera);
            const hit = ray.intersectObject(hitBox, false);
            return hit.length > 0 && hit[0].distance <= 5;
        }
        canvas.addEventListener('click', function(ev) { if (overSwitch(ev)) toggle(); });
        canvas.addEventListener('mousemove', function(ev) { hoverTarget = overSwitch(ev) ? 1 : 0; });

        return { update: update, toggle: toggle, isDark: isDark, setDark: setDark, setRoots: setRoots };
    })();

    // ─── TÉLÉVISION (objects/tv.js) ──────────────────────────────
    buildTV(scene, { camera: camera, canvas: canvas });



    // ─── PORTE EXTÉRIEURE – INTERACTION (sans redirection) ──────────────
    function setupDoorInteraction() {
        const raycaster = new THREE.Raycaster();
        const mouse = new THREE.Vector2();
        let doorHover = false;

        canvas.addEventListener('mousemove', function(event) {
            const rect = canvas.getBoundingClientRect();
            mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
            mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
            raycaster.setFromCamera(mouse, camera);

            const pivot = window._doorPivot;
            if (!pivot) return;
            const doorGroup = window._doorGroup;
            const meshes = [];
            doorGroup.children.forEach(child => {
                if (child.isMesh && (child === window._doorMesh || child.userData.isClickArea)) {
                    meshes.push(child);
                }
            });
            const intersects = raycaster.intersectObjects(meshes);
            if (intersects.length > 0) {
                canvas.style.cursor = 'pointer';
                if (!doorHover) {
                    window._doorMesh.material = mDoorHighlight;
                    doorHover = true;
                }
            } else {
                canvas.style.cursor = 'default';
                if (doorHover) {
                    window._doorMesh.material = mDoor;
                    doorHover = false;
                }
            }
        });

       canvas.addEventListener('click', function(event) {
    if (!doorHover) return;
    const pivot = window._doorPivot;
    if (!pivot || window._doorAnimating) return;

    // État actuel
    const isOpen = window._doorOpen;
    // Angle cible : 0 si fermé, +PI/2 si ouvert (la porte s'ouvre vers le couloir)
    const targetAngle = isOpen ? 0 : Math.PI / 2;
    // Inverser l'état
    window._doorOpen = !isOpen;
    window._doorData.isOpen = window._doorOpen;
    window._doorAnimating = true;

    const startAngle = pivot.rotation.y;
    const duration = 600;
    const startTime = performance.now();

    function animateDoor(time) {
        const elapsed = time - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        const angle = startAngle + (targetAngle - startAngle) * eased;
        pivot.rotation.y = angle;
        if (progress < 1) {
            requestAnimationFrame(animateDoor);
        } else {
            pivot.rotation.y = targetAngle;
            window._doorAnimating = false;
        }
    }
    requestAnimationFrame(animateDoor);
});
    }
    setupDoorInteraction();

    // ─── TABLE DE CHEVET : tiroir + livre-journal (nightstand.js / journal.js) ───
    const nightstand = buildNightstand(scene, {
        camera: camera,
        canvas: canvas,
        physics: physics,
        level: FLOOR_NUMBER
    });

    // ─── TÉLÉPHONE D'EVELYN, posé sur la table de chevet (phone.js) ───
    const phone = buildPhone(scene, {
        camera: camera,
        canvas: canvas,
        anchor: nightstand.group
    });

    // ─── ORDINATEUR VINTAGE + CHAISE (objects/computer.js) ───
    const computer = buildComputer(scene, {
        camera: camera,
        canvas: canvas,
        physics: physics,
        level: FLOOR_NUMBER,
        seatX: 6.56,
        seatZ: 6.39,
        wallX: 8,                              // l'ordinateur reste à sa place
        // URL de ton Cloudflare Worker (worker.js), qui garde la clé YouTube secrète. Exemple : 'https://bt-youtube.xxx.workers.dev'
        youtubeProxy: 'https://bt-youtube.kristenanjavidy.workers.dev',
        // Permet à l'ordinateur de noter quand tu dors / éteins la lumière (affiché dans « Recent activity »)
        isSleeping: function() { return bed.isSleeping(); },
        isDark: function() { return scare.isDark(); },
        canUse: function() { return !bed.isSleeping(); }
    });

    // ─── TABLE VINTAGE + BOÎTE À MUSIQUE ───
    const musicBox = buildMusicBox(scene, {
        x: 6.59, z: 0.29, top: 0.88, bare: true, scale: 1.15,      // sur la table du théâtre (à gauche)
        camera: camera, canvas: canvas, physics: physics, level: FLOOR_NUMBER,
        canUse: function() { return !bed.isSleeping() && !computer.isUsing(); }
    });

    // ─── PETIT THÉÂTRE DES SOUVENIRS (cadres + livre) ───
    const memory = buildMemoryCorner(scene, {
        camera: camera, canvas: canvas, physics: physics, level: FLOOR_NUMBER,
        canUse: function() { return !bed.isSleeping() && !computer.isUsing(); }
    });

    // Tout ce que la chambre a ajouté à la scène (murs, lit, télé, chevet, ordinateur...) : noirci en mode scare
    scare.setRoots(scene.children.slice(firstChild));

    return {
        update(dt, time) {
            window._roomAcoustics = roomAcoustics(camera);
            bed.update(dt, time);
            scare.update(dt);
            nightstand.update(dt, time);
            phone.update(dt, time);
            computer.update(dt, time);
            musicBox.update(dt);
            memory.update(dt);
        },
        // Pour apartment.js : bloquer la marche pendant qu'on dort, réveil au retour du rêve
        isSleeping: function() { return bed.isSleeping(); },
        // Vrai quand le joueur est assis a l ordinateur (objects/computer.js)
        isBusy: function() { return computer.isUsing() || memory.isOpen(); },
        wakeUp: function() { bed.wakeUp(); },
        resumeSleep: function() { bed.resumeSleep(); },
        // Interrupteur : état sauvegardé par apartment.js (getSaveState / applySaveState)
        isDark: function() { return scare.isDark(); },
        setDark: function(v) { scare.setDark(v); }
    };
}

// ════════════════════════════════════════════════════════════
// LE PETIT THÉÂTRE DES SOUVENIRS : une maisonnette-autel vintage contre le mur d'entrée.
// Le RIDEAU reste fermé tant que la boîte à musique n'a pas joué une première fois : il s'ouvre alors et révèle tout le contenu (récompense).
// Deux cadres (images/giftzephyr/) : clic = l'image en grand + bouton « Download ».
// Un livre sur son coussin : clic = il s'ouvre en vrai livre à pages qui se tournent, lu depuis le PDF (realitem/).
// ════════════════════════════════════════════════════════════
const MEMORY_PHOTOS = ['images/giftzephyr/giftzephyr1.jpg', 'images/giftzephyr/giftzephyr2.jpg'];
const MEMORY_PDF = 'realitem/In Search of Lost Time (Complete Volumes).pdf';
const MEMORY_QUOTE = ["It's okay to want to dim. When that dim soul is ready to shine,", "it's brighter than anything else."];

const CURTAIN_KEY = 'memory-curtain-v1';   // Illusion.store : le rideau du petit theatre s'est deja ouvert (1re musique)
const CURTAIN_OPEN_DUR = 4.6;             // duree de l'ouverture du rideau (secondes)

function buildMemoryCorner(scene, o) {
    const camera = o.camera, canvas = o.canvas;
    const X = 7.54, Z = 0.29, TOP = 0.88;
    const root = new THREE.Group();
    root.position.set(X, 0, Z);
    scene.add(root);

    function mat(color, shin, extra) {
        const m = new THREE.MeshPhongMaterial(Object.assign({ color: color, shininess: shin || 10, specular: 0x221a10 }, extra || {}));
        m.emissive.copy(m.color).multiplyScalar(0.17);
        if (m.map) m.emissiveMap = m.map;
        m.onBeforeCompile = function(sh) {
            sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>',
                '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 0.45 + 1.3 * pow(max(dot(normal, normalize(vec3(0.35, 0.75, 0.55))), 0.0), 2.0);');
        };
        m.customProgramCacheKey = function() { return 'memory-v1'; };
        return m;
    }
    function glow(color, extra) { return new THREE.MeshBasicMaterial(Object.assign({ color: color }, extra || {})); }
    function tex(w, h, fn) {
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        fn(c.getContext('2d'), w, h);
        const t = new THREE.CanvasTexture(c); setSRGB(t); t.anisotropy = 4;
        return t;
    }
    function add(geo, m, x, y, z, parent) {
        const me = new THREE.Mesh(geo, m);
        me.position.set(x || 0, y || 0, z || 0);
        (parent || root).add(me);
        return me;
    }
    function bx(w, h, d, m, x, y, z, p) { return add(new THREE.BoxGeometry(w, h, d), m, x, y, z, p); }
    function cy(r0, r1, h, m, x, y, z, p) { return add(new THREE.CylinderGeometry(r0, r1, h, 14), m, x, y, z, p); }
    function sp(r, m, x, y, z, p) { return add(new THREE.SphereGeometry(r, 12, 9), m, x, y, z, p); }
    function shape(pts, depth, m, x, y, z, p) {
        const s = new THREE.Shape(pts.map(function(q) { return new THREE.Vector2(q[0], q[1]); }));
        return add(new THREE.ExtrudeGeometry(s, { depth: depth, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2 }), m, x, y, z, p);
    }

    // Tout ce qui est CACHE derriere le rideau (cadres, phrase, livre, bougies, fleurs) est range dans un groupe qui « pop » a l'ouverture.
    // reveal(debut, fin, px, py, pz, t0) : les enfants de root entre debut et fin (indices) gonflent depuis le point (px,py,pz) a t0 secondes.
    const pops = [];
    function reveal(from, to, px, py, pz, t0) {
        const items = root.children.slice(from, to);
        const pivot = new THREE.Group(), holder = new THREE.Group();
        pivot.position.set(px, py, pz); holder.position.set(-px, -py, -pz);   // pivot + holder = position d'origine inchangee a l'echelle 1
        root.add(pivot); pivot.add(holder);
        items.forEach(function(m) { holder.add(m); });
        pops.push({ g: pivot, x: px, y: py, z: pz, t0: t0 });
        return pivot;
    }

    const mWood = mat(0x6e4128, 35), mDark = mat(0x45271a, 30), mBrass = mat(0xc9a24e, 80);
    const mCream = mat(0xe8dcc0, 8), mVelvet = mat(0x7a1730, 4), mRoof = mat(0x3d4a5e, 15);

    // ── LA TABLE : plateau, ceinture à deux tiroirs, pieds tournés
    bx(1.9, 0.04, 0.46, mWood, -0.34, TOP - 0.02, 0);
    bx(1.8, 0.12, 0.40, mDark, -0.34, TOP - 0.1, -0.005);
    [-0.95, -0.28, 0.28].forEach(function(x) { bx(0.46, 0.075, 0.012, mWood, x, TOP - 0.1, 0.198); sp(0.017, mBrass, x, TOP - 0.1, 0.215); });
    const leg = new THREE.LatheGeometry([[0.016, 0], [0.03, 0.04], [0.018, 0.08], [0.022, 0.3], [0.038, 0.4], [0.02, 0.44], [0.03, 0.55], [0.036, 0.68], [0.03, 0.73]]
        .map(function(q) { return new THREE.Vector2(q[0], q[1]); }), 16);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function(c) { add(leg, mWood, c[0] < 0 ? -1.2 : 0.53, 0, c[1] * 0.16); });

    // ── LE THÉÂTRE : fond peint en ciel de rêve
    const sky = tex(512, 512, function(g, w, h) {
        const gr = g.createLinearGradient(0, 0, 0, h);
        gr.addColorStop(0, '#141a3c'); gr.addColorStop(0.55, '#4a3a68'); gr.addColorStop(0.82, '#a8677c'); gr.addColorStop(1, '#e0a878');
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 220; i++) {
            g.fillStyle = 'rgba(255,246,220,' + (0.2 + Math.random() * 0.7) + ')';
            g.beginPath(); g.arc(Math.random() * w, Math.random() * h * 0.7, Math.random() * 1.7, 0, Math.PI * 2); g.fill();
        }
        for (let i = 0; i < 34; i++) {                      // nuages
            const x = Math.random() * w, y = h * 0.74 + Math.random() * h * 0.24, r = 26 + Math.random() * 50;
            const c = g.createRadialGradient(x, y, 0, x, y, r);
            c.addColorStop(0, 'rgba(255,222,214,0.35)'); c.addColorStop(1, 'rgba(255,222,214,0)');
            g.fillStyle = c; g.fillRect(x - r, y - r, r * 2, r * 2);
        }
    });
    add(new THREE.PlaneGeometry(1.08, 1.02), mat(0xcccccc, 2, { map: sky }), 0, TOP + 0.51, -0.215);
    bx(1.14, 1.04, 0.012, mDark, 0, TOP + 0.52, -0.228);
    // colonnes
    [-0.55, 0.55].forEach(function(x) {
        cy(0.026, 0.03, 1.0, mCream, x, TOP + 0.5, -0.06);
        [0.015, 0.99].forEach(function(y) { bx(0.085, 0.03, 0.085, mBrass, x, TOP + y, -0.06); });
        sp(0.032, mBrass, x, TOP + 1.12, -0.06);
    });
    // corniche, fronton en pointe et toit de maisonnette
    bx(1.24, 0.045, 0.24, mWood, 0, TOP + 1.03, -0.11);
    shape([[-0.6, 0], [0.6, 0], [0, 0.34]], 0.012, mat(0x243056, 6), 0, TOP + 1.05, -0.17);
    const slope = Math.atan2(0.36, 0.64), len = Math.hypot(0.64, 0.36);
    [-1, 1].forEach(function(s) {
        const r = bx(len, 0.045, 0.25, mRoof, s * 0.32, TOP + 1.24, -0.1);
        r.rotation.z = -s * slope;
    });
    sp(0.035, mBrass, 0, TOP + 1.45, -0.04);
    // feston de velours sous la corniche
    for (let i = 0; i < 9; i++) {
        const d = add(new THREE.CircleGeometry(0.064, 20, Math.PI, Math.PI), mat(0x7a1730, 4, { side: THREE.DoubleSide }), -0.5 + i * 0.125, TOP + 1.008, 0.012);
        d.scale.y = 0.85;
        sp(0.008, mBrass, -0.5 + i * 0.125, TOP + 0.95, 0.015);
    }
    // rideaux plissés : FERMÉS au départ, ils s'ouvrent à la 1re musique (voir « LE RIDEAU » plus bas) et restent retenus par une embrasse
    const curtains = [];
    [-1, 1].forEach(function(s) {
        const g = new THREE.PlaneGeometry(1, 0.98, 28, 30);
        const base = g.attributes.position.array.slice();                       // grille de départ (u, y) : la forme est recalculée à chaque image de l'ouverture
        const mesh = add(g, mat(0x8a1c36, 6, { side: THREE.DoubleSide }), 0, TOP + 0.5, -0.025 + (s > 0 ? 0.006 : 0));   // le panneau droit est un poil devant : pas de scintillement au milieu
        const ring = add(new THREE.TorusGeometry(0.036, 0.007, 8, 20), mBrass, s * 0.5, TOP + 0.4, -0.025);
        ring.rotation.x = Math.PI / 2;
        curtains.push({ s: s, g: g, base: base, mesh: mesh, ring: ring });
    });

    // ── LA PHRASE, sur un parchemin
    const note = tex(1400, 220, function(g, w, h) {
        g.fillStyle = '#eadcb8'; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 500; i++) { g.fillStyle = 'rgba(120,85,45,0.07)'; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
        g.strokeStyle = '#8a6a35'; g.lineWidth = 4; g.strokeRect(12, 12, w - 24, h - 24);
        g.lineWidth = 1.5; g.strokeRect(22, 22, w - 44, h - 44);
        g.fillStyle = '#3a2214'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = 'italic 56px Georgia, "Times New Roman", serif';
        MEMORY_QUOTE.forEach(function(t, i) { g.fillText(t, w / 2, 76 + i * 72, w - 80); });
    });
    const aNote = root.children.length;
    add(new THREE.PlaneGeometry(0.96, 0.151), glow(0xb8ad98, { map: note }), 0, TOP + 0.855, 0.02);
    reveal(aNote, root.children.length, 0, TOP + 0.855, 0.02, 2.5);

    // ── LUNE ET ÉTOILES EN PAPIER (suspendues, elles se balancent)
    const hung = [];
    const mGold = glow(0xe8c878, { side: THREE.DoubleSide }), mThread = glow(0x8a7a60);
    function star(r) {
        const pts = [];
        for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + Math.PI / 2, q = i % 2 ? r * 0.45 : r; pts.push([Math.cos(a) * q, Math.sin(a) * q]); }
        return new THREE.ShapeGeometry(new THREE.Shape(pts.map(function(q) { return new THREE.Vector2(q[0], q[1]); })));
    }
    function hang(x, y, z, drop, geo) {
        const g = new THREE.Group(); g.position.set(x, y, z); root.add(g);
        cy(0.0012, 0.0012, drop, mThread, 0, -drop / 2, 0, g);
        add(geo, mGold, 0, -drop - 0.012, 0, g);
        hung.push({ g: g, phase: x * 9 + drop * 20 });
    }
    hang(-0.37, TOP + 0.78, -0.12, 0.09, star(0.03));
    hang(0.0, TOP + 0.78, -0.13, 0.2, star(0.022));
    hang(0.37, TOP + 0.78, -0.12, 0.13, star(0.027));
    hang(-0.03, TOP + 0.78, -0.17, 0.4, star(0.016));
    const moon = new THREE.Shape();
    moon.absarc(0, 0, 0.075, Math.PI * 0.42, Math.PI * 1.58, false);
    moon.quadraticCurveTo(-0.075, 0, Math.cos(Math.PI * 0.42) * 0.075, Math.sin(Math.PI * 0.42) * 0.075);
    add(new THREE.ShapeGeometry(moon, 24), mGold, 0.02, TOP + 1.18, -0.14);
    [[-0.2, 1.13, 0.018], [0.2, 1.14, 0.022], [-0.34, 1.09, 0.012], [0.35, 1.09, 0.013]].forEach(function(q) { add(star(q[2]), mGold, q[0], TOP + q[1], -0.14); });

    // ── LES DEUX CADRES : moulure dorée à deux niveaux, passe-partout crème, rosettes aux coins, couronne, plaque, verre brillant
    const hits = [], loader = new THREE.TextureLoader();
    function hitZone(w, h, d, x, y, z, kind, index) {
        const m = bx(w, h, d, new THREE.MeshBasicMaterial({ visible: false }), x, y, z);
        m.userData.kind = kind; m.userData.index = index; hits.push(m);
        return m;
    }
    const giltTex = tex(256, 256, function(g, w, h) {
        const gr = g.createLinearGradient(0, 0, w, h);
        gr.addColorStop(0, '#f2d680'); gr.addColorStop(0.28, '#b88a30'); gr.addColorStop(0.5, '#efcf72'); gr.addColorStop(0.76, '#9a6e22'); gr.addColorStop(1, '#dcb558');
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
        g.strokeStyle = 'rgba(80,48,8,0.22)'; g.lineWidth = 2;
        for (let k = -h; k < w; k += 12) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + h, h); g.stroke(); }
        for (let k = 0; k < 900; k++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(255,240,170,0.18)' : 'rgba(70,40,5,0.16)'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    });
    const mGilt = mat(0xffffff, 100, { map: giltTex }), mCard = mat(0xf0e6cc, 4);
    const mGlass = new THREE.MeshPhongMaterial({ color: 0xffffff, transparent: true, opacity: 0.07, shininess: 220, specular: 0xffffff, depthWrite: false });
    MEMORY_PHOTOS.forEach(function(url, i) {
        const side = i ? 1 : -1;
        const aFrame = root.children.length;
        const f = new THREE.Group();
        f.rotation.set(-0.08, -side * 0.1, 0);
        root.add(f);
        const M = 0.026, IN = 0.012, OUT = 0.034, FRONT = 0.016;
        const back = bx(1, 1, 0.012, mDark, 0, 0, -0.012, f);
        const board = add(new THREE.PlaneGeometry(1, 1), mCard, 0, 0, 0.0005, f);
        const photoMat = glow(0x6a5a50);
        const photo = add(new THREE.PlaneGeometry(1, 1), photoMat, 0, 0, 0.002, f);
        add(new THREE.PlaneGeometry(1, 1), mGlass, 0, 0, FRONT + 0.004, f).userData.glass = true;
        const glassMesh = f.children[f.children.length - 1];
        const outer = [0, 1, 2, 3].map(function() { return bx(1, 1, 0.034, mGilt, 0, 0, 0.008, f); });
        const inner = [0, 1, 2, 3].map(function() { return bx(1, 1, 0.022, mGilt, 0, 0, 0.006, f); });
        const rosettes = [0, 1, 2, 3].map(function() { const r = sp(0.027, mGilt, 0, 0, 0.022, f); r.scale.z = 0.55; sp(0.009, mBrass, 0, 0, 0.034, f); return r; });
        const rosCore = f.children.slice(-8).filter(function(c, k) { return k % 2 === 1; });
        const crest = new THREE.Group(); f.add(crest);
        sp(0.026, mGilt, 0, 0.016, 0.01, crest).scale.set(1.5, 0.8, 0.5);
        sp(0.012, mBrass, 0, 0.036, 0.016, crest);
        [-1, 1].forEach(function(q) { const lf = sp(0.014, mGilt, q * 0.04, 0.008, 0.008, crest); lf.scale.set(1.9, 0.6, 0.5); lf.rotation.z = q * 0.5; });
        const plaque = bx(0.08, 0.018, 0.006, mBrass, 0, 0, 0.026, f);
        function fit(w, h) {                      // le cadre épouse les proportions de l'image : jamais déformée
            const hx = w / 2 + M, hy = h / 2 + M;
            photo.scale.set(w, h, 1); board.scale.set(2 * hx, 2 * hy, 1); glassMesh.scale.set(w, h, 1);
            const ox = hx + IN + OUT, oy = hy + IN + OUT;
            back.scale.set(2 * ox, 2 * oy, 1);
            [[outer, OUT / 2 + IN, 0.034], [inner, IN / 2, 0.022]].forEach(function(set) {
                const off = set[1], bars = set[0], thick = set[0] === outer ? OUT : IN;
                bars[0].scale.set(2 * (hx + off + thick / 2), thick, 1); bars[0].position.y = hy + off;
                bars[1].scale.set(2 * (hx + off + thick / 2), thick, 1); bars[1].position.y = -hy - off;
                bars[2].scale.set(thick, 2 * (hy + off + thick / 2), 1); bars[2].position.x = -hx - off;
                bars[3].scale.set(thick, 2 * (hy + off + thick / 2), 1); bars[3].position.x = hx + off;
            });
            rosettes.forEach(function(r, k) {
                const x = (k % 2 ? 1 : -1) * (hx + IN + OUT / 2), y = (k < 2 ? 1 : -1) * (hy + IN + OUT / 2);
                r.position.x = x; r.position.y = y; rosCore[k].position.x = x; rosCore[k].position.y = y;
            });
            crest.position.y = oy; plaque.position.y = -(hy + IN + OUT / 2);
            f.position.set(side * 0.23, TOP + 0.085 + oy, -0.07);
        }
        fit(0.22, 0.3);
        loader.load(url, function(t) {
            setSRGB(t);
            const r = t.image.width / t.image.height;
            const w = Math.min(0.26, 0.34 * r);
            fit(w, w / r);
            photoMat.map = t; photoMat.color.setHex(0xbbbbbb); photoMat.needsUpdate = true;
        }, undefined, function() { console.warn('[souvenirs] image introuvable : ' + url); });
        bx(0.12, 0.03, 0.06, mDark, side * 0.23, TOP + 0.045, -0.07);         // petit support
        cy(0.012, 0.016, 0.07, mBrass, side * 0.23, TOP + 0.065, -0.085);
        hitZone(0.42, 0.52, 0.05, side * 0.23, TOP + 0.3, -0.05, 'photo', i);
        reveal(aFrame, root.children.length, side * 0.23, TOP + 0.3, -0.07, 1.7 + i * 0.3);
    });

    // ── LE LIVRE sur son coussin de velours
    const aBook = root.children.length;
    const cushion = sp(0.16, mVelvet, 0, TOP + 0.022, 0.1);
    cushion.scale.set(1.15, 0.17, 0.82);
    [-1, 1].forEach(function(s) { [-1, 1].forEach(function(t) { sp(0.012, mBrass, s * 0.15, TOP + 0.018, 0.1 + t * 0.09); }); });
    const book = new THREE.Group();
    book.position.set(0, TOP + 0.052, 0.1);
    book.rotation.set(0.16, -0.14, 0);
    root.add(book);
    const cover = tex(512, 360, function(g, w, h) {
        g.fillStyle = '#1f3d34'; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 1400; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.1)'; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
        g.strokeStyle = '#d4af5a'; g.lineWidth = 6; g.strokeRect(22, 22, w - 44, h - 44); g.lineWidth = 2; g.strokeRect(36, 36, w - 72, h - 72);
        g.fillStyle = '#e6c46e'; g.textAlign = 'center';
        g.font = 'bold 46px Georgia, serif'; g.fillText('In Search of', w / 2, 128); g.fillText('Lost Time', w / 2, 188);
        g.font = 'italic 30px Georgia, serif'; g.fillText('Marcel Proust', w / 2, 276);
    });
    const mLeather = mat(0x1f3d34, 20);
    bx(0.25, 0.008, 0.18, mLeather, 0, -0.022, 0, book);
    bx(0.238, 0.034, 0.168, mCream, 0.004, -0.001, 0, book);
    bx(0.25, 0.008, 0.18, mLeather, 0, 0.02, 0, book);
    bx(0.012, 0.05, 0.18, mLeather, -0.123, -0.001, 0, book);
    add(new THREE.PlaneGeometry(0.248, 0.178), mat(0xffffff, 25, { map: cover }), 0, 0.0245, 0, book).rotation.x = -Math.PI / 2;
    bx(0.014, 0.002, 0.07, mat(0xb0304a, 20), 0.05, -0.012, 0.11, book);        // marque-page
    hitZone(0.32, 0.12, 0.25, 0, TOP + 0.06, 0.1, 'book', 0);
    reveal(aBook, root.children.length, 0, TOP + 0.03, 0.1, 2.9);

    // ── BOUGIES, FLEURS SÉCHÉES, GUIRLANDE
    const flames = [];
    [[-0.5, 0.15, 0.13], [-0.42, 0.17, 0.08], [0.5, 0.15, 0.11]].forEach(function(c, i) {
        const aCandle = root.children.length;
        cy(0.034, 0.04, 0.012, mBrass, c[0], TOP + 0.006, c[1]);
        cy(0.019, 0.021, c[2], mCream, c[0], TOP + 0.012 + c[2] / 2, c[1]);
        const fl = sp(0.012, glow(0xffc255), c[0], TOP + c[2] + 0.03, c[1]);
        const halo = sp(0.032, glow(0xff9a30, { transparent: true, opacity: 0.16, depthWrite: false }), c[0], TOP + c[2] + 0.03, c[1]);
        flames.push({ f: fl, h: halo, phase: i * 2.1 });
        reveal(aCandle, root.children.length, c[0], TOP, c[1], 3.3 + i * 0.2);
    });
    const mStem = mat(0x6a6a44, 4), petals = [mat(0xc9808e, 6), mat(0xe8c9b8, 6), mat(0x9a7aa8, 6)];
    const aFlowers = root.children.length;
    cy(0.032, 0.024, 0.09, mat(0x9fb4b8, 80), 0.34, TOP + 0.045, 0.14);
    for (let i = 0; i < 11; i++) {
        const a = i * 2.4, r = 0.015 + (i % 4) * 0.016, h = 0.17 + (i % 3) * 0.03;
        const st = cy(0.0018, 0.0018, h, mStem, 0.34 + Math.cos(a) * r / 2, TOP + 0.05 + h / 2, 0.14 + Math.sin(a) * r / 2);
        st.rotation.set(Math.sin(a) * r * 3, 0, -Math.cos(a) * r * 3);
        sp(0.016, petals[i % 3], 0.34 + Math.cos(a) * r * 1.4, TOP + 0.05 + h, 0.14 + Math.sin(a) * r * 1.4).scale.y = 0.75;
    }
    reveal(aFlowers, root.children.length, 0.34, TOP, 0.14, 3.5);
    const bulbs = [];
    for (let i = 0; i <= 22; i++) {
        const u = i / 22 * 2 - 1;
        const b = sp(0.011, glow(0xffd98a), u * 0.6, TOP + 1.42 - Math.abs(u) * 0.36 - 0.015 * Math.abs(Math.sin(i * 1.6)), 0.035);
        bulbs.push(b);
    }

    // ══ LE RIDEAU ═══════════════════════════════════════════════════════════
    // Fermé tant que la boîte à musique n'a JAMAIS joué : on ne voit que le petit théâtre et ses rideaux rouges.
    // À la 1re musique (événement 'illusion-musicbox-play'), il s'ouvre doucement (le bas de l'étoffe traîne, des vagues la parcourent),
    // une lueur chaude sort de la scène, des étincelles montent, puis cadres, phrase, livre, bougies, fleurs et guirlande apparaissent un à un.
    // État gardé dans Illusion.store ('memory-curtain-v1'). Pour le revoir : IllusionCurtain.replay() dans la console du navigateur.
    function storeOpened() {
        try { return !!(window.Illusion && window.Illusion.store && window.Illusion.store.get(CURTAIN_KEY, false)); } catch (e) { return false; }
    }
    function smooth01(x) { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }
    function easeOutBack(x) { const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); }

    // c = 0 fermé … 1 ouvert. À c = 1 la forme est EXACTEMENT celle du rideau d'origine (retenu par l'embrasse).
    function shapeCurtain(cu, c, time) {
        const p = cu.g.attributes.position, b = cu.base, s = cu.s;
        for (let i = 0; i < p.count; i++) {
            const u = b[i * 3] + 0.5, y = b[i * 3 + 1];
            let k = (c - (0.49 - y) / 0.98 * 0.24) / 0.76;                    // le bas de l'étoffe est en retard sur le haut
            k = k < 0 ? 0 : k > 1 ? 1 : k; k = k * k * (3 - 2 * k);
            const tie = Math.exp(-Math.pow((y + 0.1) / 0.17, 2));
            const wOpen = 0.17 * (1 - 0.62 * tie) + (y > 0 ? y * 0.05 : 0);    // largeur ouvert (identique à l'ancien rideau)
            const w = 0.56 + (wOpen - 0.56) * k;                                // fermé : 0,56 par panneau, ils se rejoignent au milieu
            const swing = Math.sin(Math.PI * k);                                // 0 fermé, 0 ouvert, max pendant le mouvement
            const z = Math.sin(u * Math.PI * 7) * (0.016 + 0.014 * (1 - k))      // plis plus marqués quand l'étoffe est tendue
                + swing * (0.03 * Math.sin(Math.PI * u) + 0.012 * Math.sin(u * 11 - k * 9 + y * 3))   // le rideau se gonfle et ondule en glissant
                + (1 - k) * 0.0035 * Math.sin(time * 1.3 + u * 6 + y * 2);      // petit souffle quand il est fermé
            p.setXYZ(i, s * (0.53 - u * w), y, z);
        }
        p.needsUpdate = true;
        cu.g.computeVertexNormals();
        const r = smooth01((c - 0.72) / 0.28);                                  // l'embrasse se met en place à la fin
        cu.ring.visible = r > 0.001; cu.ring.scale.setScalar(Math.max(0.001, r));
    }
    function applyPops(time) {
        pops.forEach(function(p) {
            const x = Math.max(0, Math.min(1, (time - p.t0) / 0.95));
            p.g.visible = x > 0;
            p.g.scale.setScalar(Math.max(0.0001, x >= 1 ? 1 : easeOutBack(x)));
            p.g.position.set(p.x, p.y - (1 - x) * 0.05, p.z);                 // ils montent un peu en gonflant
        });
    }
    // guirlande : s'allume ampoule par ampoule
    const bulbK = bulbs.map(function() { return 0; });
    function applyBulbs(time) { bulbs.forEach(function(b, i) { bulbK[i] = smooth01((time - (3.8 + i * 0.07)) / 0.35); }); }

    // étincelles dorées + lueur chaude
    const dotTex = tex(64, 64, function(g, w, h) {
        const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
        r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,0.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = r; g.fillRect(0, 0, w, h);
    });
    const NS = 90, sPos = new Float32Array(NS * 3), sCol = new Float32Array(NS * 3), seeds = [];
    for (let i = 0; i < NS; i++) seeds.push({ x: (Math.random() - 0.5) * 0.95, y: TOP + 0.08 + Math.random() * 0.85, z: -0.06 + Math.random() * 0.3,
        vx: (Math.random() - 0.5) * 0.05, vy: 0.035 + Math.random() * 0.08, ph: Math.random() * 6.28, b: 1.6 + Math.random() * 2.6, life: 2.4 + Math.random() * 3 });
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    sGeo.setAttribute('color', new THREE.BufferAttribute(sCol, 3));
    const sparks = new THREE.Points(sGeo, new THREE.PointsMaterial({ size: 0.03, map: dotTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    sparks.frustumCulled = false; sparks.visible = false; root.add(sparks);
    const stageGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: 0xffc878, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    stageGlow.position.set(0, TOP + 0.5, -0.17); stageGlow.scale.set(1.5, 1.5, 1); stageGlow.visible = false; root.add(stageGlow);
    function applyFx(time) {
        let any = false;
        for (let i = 0; i < NS; i++) {
            const d = seeds[i], age = time - (1.5 + d.b * 0.6), k = age / d.life;
            if (k <= 0 || k >= 1) { sCol[i * 3] = sCol[i * 3 + 1] = sCol[i * 3 + 2] = 0; continue; }
            any = true;
            const f = Math.sin(Math.PI * k) * (0.65 + 0.35 * Math.sin(age * 9 + d.ph));
            sPos[i * 3] = d.x + d.vx * age + Math.sin(age * 1.3 + d.ph) * 0.02; sPos[i * 3 + 1] = d.y + d.vy * age; sPos[i * 3 + 2] = d.z;
            sCol[i * 3] = f; sCol[i * 3 + 1] = f * 0.82; sCol[i * 3 + 2] = f * 0.45;
        }
        sparks.visible = any;
        sGeo.attributes.position.needsUpdate = true; sGeo.attributes.color.needsUpdate = true;
        const gl = smooth01((time - 1.2) / 1.6) * (1 - smooth01((time - 3.8) / 4.5)) * 0.55;
        stageGlow.visible = gl > 0.002; stageGlow.material.opacity = gl;
    }

    // son : étoffe qui glisse, puis petit scintillement
    function curtainSound() {
        try {
            const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
            if (!actx) actx = new AC();
            if (actx.state === 'suspended') actx.resume();
            const T = actx.currentTime, dur = CURTAIN_OPEN_DUR + 0.4;
            const n = Math.floor(actx.sampleRate * dur), buf = actx.createBuffer(1, n, actx.sampleRate), dd = buf.getChannelData(0);
            let lp = 0;
            for (let k = 0; k < n; k++) { lp += ((Math.random() * 2 - 1) - lp) * 0.18; dd[k] = lp * 1.6; }   // bruit adouci = froissement de velours
            const src = actx.createBufferSource(), fl = actx.createBiquadFilter(), g = actx.createGain();
            src.buffer = buf; fl.type = 'bandpass'; fl.Q.value = 0.7;
            fl.frequency.setValueAtTime(380, T); fl.frequency.exponentialRampToValueAtTime(1500, T + dur * 0.55); fl.frequency.exponentialRampToValueAtTime(520, T + dur);
            g.gain.setValueAtTime(0.0001, T); g.gain.exponentialRampToValueAtTime(0.3, T + dur * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, T + dur);
            src.connect(fl); fl.connect(g); g.connect(actx.destination); src.start(T);
            [88, 91, 95, 100, 103].forEach(function(m, k) {
                const osc = actx.createOscillator(), og = actx.createGain(), t0 = T + 1.7 + k * 0.15;
                osc.type = 'sine'; osc.frequency.value = 440 * Math.pow(2, (m - 69) / 12);
                og.gain.setValueAtTime(0.0001, t0); og.gain.exponentialRampToValueAtTime(0.03, t0 + 0.01); og.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.3);
                osc.connect(og); og.connect(actx.destination); osc.start(t0); osc.stop(t0 + 1.4);
            });
        } catch (e) {}
    }

    let cState = storeOpened() ? 'open' : 'closed', cT = 0, cWait = -1, cSway = 0, cLate = false;
    function setBulbsVisible() { bulbs.forEach(function(b, i) { b.visible = bulbK[i] > 0.001; }); }
    function openInstant() {
        cState = 'open'; cWait = -1; cT = 99;
        curtains.forEach(function(cu) { shapeCurtain(cu, 1, 0); });
        applyPops(99); applyBulbs(99); setBulbsVisible(); applyFx(99);
    }
    function closeInstant(silent) {
        cState = 'closed'; cWait = -1; cT = 0;
        curtains.forEach(function(cu) { shapeCurtain(cu, 0, 0); });
        applyPops(-1); applyBulbs(-1); setBulbsVisible(); applyFx(-1);
        if (silent !== true) { try { window.Illusion.store.set(CURTAIN_KEY, false); } catch (e) {} }
    }
    function startOpening() {
        cState = 'opening'; cT = 0;
        try { window.Illusion.store.set(CURTAIN_KEY, true); } catch (e) {}      // gardé tout de suite : si on recharge en plein milieu, il est ouvert
        curtainSound();
    }
    if (cState === 'open') openInstant(); else closeInstant(true);      // à la construction on n'écrit rien dans l'état sauvegardé
    window.addEventListener('illusion-musicbox-play', function() { if (cState === 'closed' && cWait < 0) cWait = 1.4; });   // la musique commence, puis le rideau s'ouvre
    window.IllusionCurtain = {
        replay: function() { closeInstant(); cWait = 0.3; },
        open: function() { if (cState === 'closed') cWait = 0.01; },
        reset: function() { closeInstant(); },
        state: function() { return cState; }
    };
    function curtainTick(dt, time) {
        if (!cLate) { cLate = true; if (cState === 'closed' && cWait < 0 && storeOpened()) openInstant(); }   // le magasin d'état peut arriver un peu après la construction
        if (cState === 'closed') {
            if (cWait >= 0) { cWait -= dt; if (cWait < 0) startOpening(); return; }
            if (camera.position.distanceTo(root.position) < 6) {                 // petit souffle dans le rideau fermé, seulement si on est près
                cSway += dt;
                if (cSway > 0.05) { cSway = 0; curtains.forEach(function(cu) { shapeCurtain(cu, 0, time); }); }
            }
            return;
        }
        if (cState !== 'opening') return;
        cT += dt;
        const x = Math.min(1, cT / CURTAIN_OPEN_DUR), c = x * x * x * (x * (x * 6 - 15) + 10);
        if (x < 1 || cT < CURTAIN_OPEN_DUR + dt * 2) curtains.forEach(function(cu) { shapeCurtain(cu, c, time); });
        applyPops(cT); applyBulbs(cT); setBulbsVisible(); applyFx(cT);
        if (cT > 10) openInstant();
    }

    if (o.physics) o.physics.add({ x0: X - 1.3, x1: X + 0.62, z0: 0, z1: Z + 0.24, level: o.level });

    // ── AFFICHAGE À L'ÉCRAN (photo en grand / lecture du livre)
    let overlay = null;
    function el(tag, css, text, parent) {
        const e = document.createElement(tag);
        e.style.cssText = css || '';
        if (text) e.textContent = text;
        if (parent) parent.appendChild(e);
        return e;
    }
    // Gros boutons faciles à toucher (téléphone compris)
    const BTN = 'font:clamp(16px,4.4vw,20px) Georgia,serif;color:#f3e6c8;background:#4a2c1c;border:1px solid #c9a24e;border-radius:24px;padding:10px 24px;min-height:46px;box-sizing:border-box;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;justify-content:center;';
    function close() {
        if (!overlay) return;
        document.body.removeChild(overlay); overlay = null;
        window.removeEventListener('keydown', onKey, true);
        if (window.BTLocks) window.BTLocks.delete('memory-overlay');      // le joueur peut de nouveau bouger
    }
    function onKey(e) {
        e.stopPropagation();
        if (e.key === 'Escape') close();
        else if (overlay && overlay.turn) { if (e.key === 'ArrowRight') overlay.turn(1); if (e.key === 'ArrowLeft') overlay.turn(-1); }
    }
    function openOverlay() {
        close();
        if (document.exitPointerLock) { try { document.exitPointerLock(); } catch (e) {} }
        // IMPORTANT : cet écran NE COUVRE PAS les boutons de world_base.html (Home / Position / Items / Map / argent / cœur en haut, joysticks en bas).
        // Il s'arrête 70 px au-dessus du bas de la page (la barre des joysticks) et passe SOUS les boutons du haut (z-index 10 < 30), avec une marge en haut.
        overlay = el('div', 'position:fixed;left:0;right:0;top:0;bottom:70px;z-index:10;background:rgba(12,8,18,0.92);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:62px 12px 12px;box-sizing:border-box;overflow:auto;', '', document.body);
        if (window.BTLocks) window.BTLocks.add('memory-overlay');           // pendant la lecture, les joysticks ne déplacent plus le joueur
        ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'wheel', 'click'].forEach(function(n) {
            overlay.addEventListener(n, function(e) { e.stopPropagation(); });
        });
        window.addEventListener('keydown', onKey, true);
        return overlay;
    }
    function showPhoto(i) {
        const box = openOverlay(), url = MEMORY_PHOTOS[i];
        const img = el('img', 'max-width:92vw;max-height:calc(100vh - 70px - 62px - 120px);object-fit:contain;border:10px solid #b8923e;border-radius:4px;box-shadow:0 0 60px rgba(255,200,120,0.35);', '', box);
        img.src = url; img.alt = 'memory ' + (i + 1);
        const bar = el('div', 'display:flex;gap:12px;', '', box);
        const dl = el('a', BTN, '⬇ Download', bar);
        dl.href = url; dl.download = url.split('/').pop();
        el('button', BTN, '✕ Close', bar).onclick = close;
        box.addEventListener('click', function(e) { if (e.target === box) close(); });
    }
    // ── LE LIVRE : le PDF s'ouvre comme un vrai livre (deux pages, feuille qui se tourne), lu par pdf.js
    const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
    let pdfLib = null, pdfDoc = null, actx = null;
    function loadPdf() {
        if (pdfDoc) return pdfDoc;
        pdfDoc = new Promise(function(res, rej) {
            function go() {
                fetch(PDFJS + 'pdf.worker.min.js').then(function(r) { return r.text(); }).then(function(t) {      // worker via blob : marche aussi hors du site du CDN
                    window.pdfjsLib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(new Blob([t], { type: 'text/javascript' }));
                    return window.pdfjsLib.getDocument({ url: encodeURI(MEMORY_PDF) }).promise;
                }).then(res, rej);
            }
            if (window.pdfjsLib) return go();
            const sc = document.createElement('script');
            sc.src = PDFJS + 'pdf.min.js'; sc.onload = go; sc.onerror = rej;
            document.head.appendChild(sc);
        });
        pdfDoc.catch(function() { pdfDoc = null; });
        return pdfDoc;
    }
    function pageSound() {                      // froissement de papier
        try {
            const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
            if (!actx) actx = new AC();
            if (actx.state === 'suspended') actx.resume();
            const n = Math.floor(actx.sampleRate * 0.4), b = actx.createBuffer(1, n, actx.sampleRate), d = b.getChannelData(0);
            for (let k = 0; k < n; k++) { const u = k / n; d[k] = (Math.random() * 2 - 1) * Math.sin(Math.PI * u) * (0.5 + 0.5 * Math.sin(k * 0.002)); }
            const src = actx.createBufferSource(), fl = actx.createBiquadFilter(), g = actx.createGain();
            src.buffer = b; fl.type = 'bandpass'; fl.frequency.value = 2600; fl.Q.value = 0.5; g.gain.value = 0.16;
            src.connect(fl); fl.connect(g); g.connect(actx.destination); src.start();
        } catch (e) {}
    }
    // ── LE LIVRE : même apparence que les autres livres. Le texte est lu dans le PDF puis coulé page après page.
    const BOOK_CSS = '.mbk{position:fixed;left:0;top:0;width:100%;height:100%;z-index:200;display:flex;align-items:center;justify-content:center;background:rgba(6,4,4,.84);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);font-family:Georgia,serif}' +
        '.mbk-book{position:relative;display:flex;width:min(94vw,124.7vh,1000px);aspect-ratio:1.45/1}' +
        '.mbk-page{position:relative;width:50%;height:100%;padding:6% 6.5% 8%;box-sizing:border-box;background:linear-gradient(100deg,#e6d7b6,#efe3c6 40%,#e4d4af);cursor:pointer}' +
        '.mbk-left{border-radius:6px 0 0 6px;box-shadow:0 22px 50px rgba(0,0,0,.6),inset -22px 0 26px -16px rgba(60,35,10,.45)}' +
        '.mbk-right{border-radius:0 6px 6px 0;box-shadow:0 22px 50px rgba(0,0,0,.6),inset 22px 0 26px -16px rgba(60,35,10,.45)}' +
        '.mbk-text{width:100%;height:100%;overflow:hidden;color:#2a1d12;line-height:1.65;text-align:left;overflow-wrap:break-word;transition:opacity .12s}' +
        '.mbk-text p{margin:0 0 1.65em}.mbk-turning .mbk-text{opacity:0}' +
        '.mbk-num{position:absolute;left:0;right:0;bottom:3.2%;text-align:center;font-size:12px;color:rgba(60,40,20,.55)}' +
        '.mbk-nav{position:absolute;bottom:2.5%;width:40px;height:40px;border-radius:50%;border:1px solid rgba(60,40,20,.35);background:rgba(240,228,200,.75);color:#3a2616;font:24px/1 Georgia,serif;cursor:pointer;padding:0;z-index:2}' +
        '.mbk-nav:disabled{opacity:.25;cursor:default}' +
        '.mbk-close{position:absolute;top:14px;right:16px;width:44px;height:44px;border-radius:50%;border:1px solid rgba(214,174,92,.5);background:rgba(20,10,10,.7);color:#e8d6a8;font:20px/1 Arial,sans-serif;cursor:pointer;padding:0}' +
        // couverture : le livre arrive FERMÉ, on clique dessus pour l'ouvrir
        '.mbk-book{perspective:1800px;transition:transform 1s cubic-bezier(.45,0,.2,1)}' +
        '.mbk-closed{transform:translateX(-25%)}.mbk-closed .mbk-left,.mbk-closed .mbk-nav{visibility:hidden}' +
        '.mbk-cover{position:absolute;left:50%;top:0;width:50%;height:100%;transform-origin:left center;transform-style:preserve-3d;transition:transform 1s cubic-bezier(.45,0,.2,1);cursor:pointer;z-index:3}' +
        '.mbk-cover>div{position:absolute;inset:0;backface-visibility:hidden;-webkit-backface-visibility:hidden;box-sizing:border-box}' +
        '.mbk-front{border-radius:0 6px 6px 0;background:radial-gradient(120% 90% at 30% 20%,#2f5a4c,#1f3d34 55%,#10241e);box-shadow:inset 0 0 40px rgba(0,0,0,.55),0 22px 50px rgba(0,0,0,.6);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:9%;text-align:center;color:#e6c46e;padding:12%}' +
        '.mbk-front::before{content:"";position:absolute;inset:6% 8%;border:2px solid rgba(214,174,92,.8);border-radius:3px}' +
        '.mbk-front b{font-size:clamp(24px,5.5vh,44px);line-height:1.3}.mbk-front i{font-size:clamp(16px,3vh,24px)}' +
        '.mbk-back{transform:rotateY(180deg);border-radius:6px 0 0 6px;background:linear-gradient(100deg,#e6d7b6,#efe3c6 40%,#e4d4af)}' +
        '.mbk-open .mbk-cover{transform:rotateY(-180deg);pointer-events:none}.mbk-done .mbk-cover{visibility:hidden}' +
        '.mbk-one.mbk-closed{transform:none}.mbk-one .mbk-cover{left:0;width:100%}.mbk-one.mbk-closed .mbk-page{visibility:hidden}.mbk-one.mbk-open .mbk-cover{opacity:0;transition:transform 1s,opacity .8s}' +
        '.mbk-one{width:min(94vw,65vh,520px);aspect-ratio:.74/1}.mbk-one .mbk-left{width:100%;border-radius:6px}.mbk-one .mbk-right{display:none}';

    const textCache = {};
    function pageWords(pdf, n) {            // mots de la page n du PDF ; p = le mot commence un paragraphe
        if (textCache[n]) return textCache[n];
        textCache[n] = pdf.getPage(n).then(function(pg) { return pg.getTextContent(); }).then(function(tc) {
            const lines = [];
            let cur = null;
            tc.items.forEach(function(it) {
                if (!it.str) return;
                const x = it.transform[4], y = it.transform[5];
                if (!cur || Math.abs(cur.y - y) > 2) { cur = { x: x, y: y, s: '' }; lines.push(cur); }
                cur.s += it.str;
            });
            const full = lines.filter(function(l) { return l.s.trim() && !/^\s*\d+\s*$/.test(l.s); });
            const left = Math.min.apply(null, full.map(function(l) { return l.x; }));
            const gaps = full.slice(1).map(function(l, i) { return full[i].y - l.y; }).filter(function(g) { return g > 0; }).sort(function(a, b) { return a - b; });
            const gap = gaps[Math.floor(gaps.length / 2)] || 14;
            const words = [];
            full.forEach(function(l, i) {
                const para = l.x > left + 6 || (i > 0 && full[i - 1].y - l.y > gap * 1.5);
                const w = l.s.trim().split(/\s+/);
                // mot coupé par un trait d'union en fin de ligne (chestnut-/tree) : on le recolle
                if (!para && words.length && /-$/.test(words[words.length - 1].w)) words[words.length - 1].w += w.shift();
                w.forEach(function(t, k) { words.push({ w: t, p: para && !k }); });
            });
            return words;
        });
        textCache[n].catch(function() { delete textCache[n]; });
        return textCache[n];
    }
    function showBook() {
        const box = openOverlay();
        box.style.cssText = '';
        box.className = 'mbk';
        if (!document.getElementById('memory-css')) {
            const st = document.createElement('style'); st.id = 'memory-css';
            st.textContent = BOOK_CSS;
            document.head.appendChild(st);
        }
        const x = el('button', '', '✕', box); x.className = 'mbk-close'; x.onclick = close;
        const status = el('div', 'color:#e9dcb8;font-size:22px;text-align:center;padding:20px;', 'Opening the book…', box);
        box.addEventListener('click', function(e) { if (e.target === box) close(); });
        loadPdf().then(function(pdf) {
            if (overlay !== box) return;
            status.remove();
            const N = pdf.numPages, single = window.innerWidth < 720;
            const book = el('div', '', '', box); book.className = 'mbk-book mbk-closed' + (single ? ' mbk-one' : '');
            const faces = ['left', 'right'].map(function(side) {
                const s = el('section', '', '', book); s.className = 'mbk-page mbk-' + side;
                const t = el('div', '', '', s); t.className = 'mbk-text';
                const num = el('span', '', '', s); num.className = 'mbk-num';
                return { page: s, text: t, num: num };
            });
            const prev = el('button', 'left:1.5%;', '‹', book), next = el('button', (single ? 'right' : 'right') + ':1.5%;', '›', book);
            prev.className = next.className = 'mbk-nav';
            function sizeText() {
                const px = Math.max(14, Math.min(19, Math.round(faces[0].page.offsetWidth * 0.041)));
                faces.forEach(function(f) { f.text.style.fontSize = px + 'px'; });
            }
            sizeText();

            const cover = el('div', '', '', book); cover.className = 'mbk-cover';
            const front = el('div', '', '', cover); front.className = 'mbk-front';
            el('b', '', 'In Search of Lost Time', front); el('i', '', 'Marcel Proust', front);
            el('div', '', '', cover).className = 'mbk-back';
            function openCover() {
                if (!book.classList.contains('mbk-closed')) return;
                book.classList.remove('mbk-closed'); book.classList.add('mbk-open'); pageSound();
                setTimeout(function() { book.classList.add('mbk-done'); }, 1000);
            }
            cover.onclick = openCover;

            // position dans le texte : page n du PDF, mot i
            function same(a, b) { return a.n === b.n && a.i === b.i; }
            function ahead(c) {                 // le mot à la position c, puis la position d'après
                return pageWords(pdf, c.n).then(function(ws) {
                    if (c.i < ws.length) return { word: ws[c.i], at: c, next: { n: c.n, i: c.i + 1 } };
                    return c.n < N ? ahead({ n: c.n + 1, i: 0 }) : null;
                });
            }
            function behind(c) {                // le mot juste avant la position c
                return pageWords(pdf, c.n).then(function(ws) {
                    const i = Math.min(c.i, ws.length) - 1;
                    if (i >= 0) return { word: ws[i], at: { n: c.n, i: i } };
                    return c.n > 1 ? behind({ n: c.n - 1, i: 1e9 }) : null;
                });
            }
            function html(target, words) {
                target.textContent = '';
                let p = null;
                words.forEach(function(w) {
                    if (!p || w.p) p = el('p', '', w.w, target); else p.textContent += ' ' + w.w;
                });
            }
            // remplit une page (invisible) depuis le curseur, en avant (dir=1) ou en arrière (dir=-1)
            function fill(cursor, dir) {
                const probe = el('div', 'position:absolute;left:0;top:0;visibility:hidden;', '', faces[0].page);
                probe.className = 'mbk-text';
                probe.style.fontSize = faces[0].text.style.fontSize;
                probe.style.width = faces[0].text.offsetWidth + 'px';
                probe.style.height = faces[0].text.offsetHeight + 'px';
                const words = [];
                let c = cursor;
                function more() {
                    return (dir > 0 ? ahead(c) : behind(c)).then(function(r) {
                        if (!r) return;
                        if (dir > 0) words.push(r.word); else words.unshift(r.word);
                        html(probe, words);
                        const last = probe.lastChild;
                        if (last.offsetTop + last.offsetHeight - probe.firstChild.offsetTop > probe.clientHeight && words.length > 1) {
                            if (dir > 0) words.pop(); else words.shift();
                            return;
                        }
                        c = dir > 0 ? r.next : r.at;
                        return more();
                    });
                }
                return more().then(function() { probe.remove(); return { words: words, start: dir > 0 ? cursor : c, end: dir > 0 ? c : cursor }; });
            }

            let start = { n: 1, i: 0 }, shown = [], busy = true;
            try {
                start.n = Math.max(1, Math.min(N, parseInt(localStorage.getItem('memory-pdf-page'), 10) || 1));
                start.i = parseInt(localStorage.getItem('memory-pdf-word'), 10) || 0;
            } catch (e) {}
            function show(cursor) {
                start = cursor;
                try { localStorage.setItem('memory-pdf-page', cursor.n); localStorage.setItem('memory-pdf-word', cursor.i); } catch (e) {}
                return fill(cursor, 1).then(function(a) {
                    return (single ? Promise.resolve(null) : fill(a.end, 1)).then(function(b) {
                        shown = b ? [a, b] : [a];
                        shown.forEach(function(s, k) {
                            html(faces[k].text, s.words);
                            faces[k].num.textContent = s.words.length ? s.start.n : '';
                        });
                        prev.disabled = cursor.n === 1 && cursor.i === 0;
                        return ahead(shown[shown.length - 1].end).then(function(r) { next.disabled = !r; });
                    });
                });
            }
            function flip(dir) {
                if (book.classList.contains('mbk-closed')) { if (dir > 0) openCover(); return; }
                if (busy || (dir > 0 ? next.disabled : prev.disabled)) return;
                busy = true; pageSound();
                book.classList.add('mbk-turning');
                const target = dir > 0 ? Promise.resolve(shown[shown.length - 1].end)
                    : fill(start, -1).then(function(a) { return single ? a.start : fill(a.start, -1).then(function(b) { return b.start; }); });
                target.then(show).catch(function() {}).then(function() { book.classList.remove('mbk-turning'); busy = false; });
            }
            box.turn = flip;
            prev.onclick = function() { flip(-1); }; next.onclick = function() { flip(1); };
            faces[0].page.onclick = function(ev) {
                const r = faces[0].page.getBoundingClientRect();
                flip(single && ev.clientX > r.left + r.width / 2 ? 1 : -1);
            };
            faces[1].page.onclick = function() { flip(1); };
            return show(start).then(function() { busy = false; });
        }).catch(function(err) {
            console.warn('[memory book]', err);
            if (overlay !== box) return;
            box.appendChild(status);
            status.textContent = 'The book could not be found (' + MEMORY_PDF + ') or cannot be opened here.';
        });
    }

    // ── CLIC / SURVOL
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
    function pick(ev) {
        if (!(cState === 'open' || (cState === 'opening' && cT > 6.4))) return null;      // rideau fermé : rien à toucher derrière
        if (camera.position.z < 0 || (o.canUse && !o.canUse())) return null;
        const r = canvas.getBoundingClientRect(), locked = !!document.pointerLockElement;
        if (locked) ndc.set(0, 0);
        else ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
        ray.setFromCamera(ndc, camera);
        const h = ray.intersectObjects(hits, false);
        return h.length && h[0].distance <= 3.2 ? h[0].object.userData : null;
    }
    let downX = 0, downY = 0, hovering = false;
    canvas.addEventListener('pointerdown', function(ev) { downX = ev.clientX; downY = ev.clientY; });
    canvas.addEventListener('click', function(ev) {
        if (Math.hypot(ev.clientX - downX, ev.clientY - downY) > 8) return;
        const k = pick(ev);
        if (!k) return;
        if (k.kind === 'photo') showPhoto(k.index); else showBook();
    });
    canvas.addEventListener('mousemove', function(ev) {
        const h = !!pick(ev);
        if (h) canvas.style.cursor = 'pointer'; else if (hovering) canvas.style.cursor = 'default';
        hovering = h;
    });

    let t = 0;
    return {
        isOpen: function() { return !!overlay; },
        update: function(dt) {
            t += dt;
            hung.forEach(function(h) { h.g.rotation.z = Math.sin(t * 1.1 + h.phase) * 0.07; h.g.rotation.y = Math.sin(t * 0.5 + h.phase) * 0.6; });
            flames.forEach(function(c) {
                const k = 1 + 0.18 * Math.sin(t * 11 + c.phase) + 0.12 * Math.sin(t * 17 + c.phase * 3);
                c.f.scale.set(0.8, 1.5 * k, 0.8); c.h.scale.setScalar(k);
            });
            bulbs.forEach(function(b, i) { b.scale.setScalar(Math.max(0.0001, bulbK[i] * (0.85 + 0.25 * Math.sin(t * 1.8 + i * 1.7)))); });
            curtainTick(dt, t);
        }
    };
}

// ════════════════════════════════════════════════════════════
// BOITE A MUSIQUE A BALLERINE, sur une petite table vintage, contre le mur d'entrée de la chambre.
// Clic sur la boîte ou la manivelle = on remonte le ressort : la manivelle tourne, la danseuse tourne, la musique joue,
// puis tout ralentit doucement jusqu'à l'arrêt. Chaque clic remonte encore un peu.
// La mélodie est le thème du « Lac des cygnes » (Tchaïkovski, 1876, domaine public), arrangé pour boîte à musique. Pour jouer TON fichier audio (dont tu as les droits),
// mets son chemin dans MUSIC_BOX_FILE.
// ════════════════════════════════════════════════════════════
const MUSIC_BOX_FILE = '';

function buildMusicBox(scene, o) {
    const camera = o.camera, canvas = o.canvas;
    const X = (o.x === undefined) ? 4.06 : o.x, Z = (o.z === undefined) ? 0.29 : o.z, TOP = (o.top === undefined) ? 1.10 : o.top;
    const BARE = !!o.bare;                       // true : pas de table à elle, elle est posée sur une autre table
    const root = new THREE.Group();
    root.position.set(X, 0, Z);
    scene.add(root);

    // La chambre est très sombre : une petite lueur propre à chaque matériau (sans ajouter de lumière dans la maison)
    function mat(color, shin, spec, extra) {
        const m = new THREE.MeshPhongMaterial(Object.assign({ color: color, shininess: shin || 10, specular: spec || 0x111111 }, extra || {}));
        m.emissive.copy(m.color).multiplyScalar(0.15);
        if (m.map && !m.transparent) m.emissiveMap = m.map;
        m.onBeforeCompile = function(sh) {      // ombrage doux dans la lueur : on voit les volumes même dans le noir
            sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>',
                '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 0.35 + 1.5 * pow(max(dot(normal, normalize(vec3(0.35, 0.75, 0.55))), 0.0), 2.0);');
        };
        m.customProgramCacheKey = function() { return 'music-box-v1'; };
        return m;
    }
    function tex(w, h, fn) {
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        fn(c.getContext('2d'), w, h);
        return new THREE.CanvasTexture(c);
    }
    const grain = tex(256, 256, function(g, w, h) {
        g.fillStyle = '#c9b49a'; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 90; i++) {
            const y = Math.random() * h;
            g.strokeStyle = 'rgba(70,40,20,' + (0.08 + Math.random() * 0.25) + ')'; g.lineWidth = 0.5 + Math.random() * 2;
            g.beginPath(); g.moveTo(0, y);
            g.bezierCurveTo(w * 0.3, y + Math.random() * 10 - 5, w * 0.7, y + Math.random() * 10 - 5, w, y);
            g.stroke();
        }
    });
    grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
    grain.repeat.set(2.5, 2.5);

    const mTable = mat(0x8a5532, 40, 0x332010, { map: grain });
    const mBox = mat(0x7a3d28, 70, 0x55301c, { map: grain });
    const mBrass = mat(0xc9a24e, 80, 0xaa8844);
    const mSteel = mat(0xb8b8b0, 90, 0x999999);
    const mVelvet = mat(0x7c1830, 4, 0x1a0508);
    const mIvory = mat(0xefe3c8, 20, 0x222222);

    function add(parent, geo, m, x, y, z) {
        const me = new THREE.Mesh(geo, m);
        me.position.set(x || 0, y || 0, z || 0);
        parent.add(me);
        return me;
    }
    function ball(parent, r, m, x, y, z) { return add(parent, new THREE.SphereGeometry(r, 14, 10), m, x, y, z); }
    function cyl(parent, r0, r1, h, m, x, y, z) { return add(parent, new THREE.CylinderGeometry(r0, r1, h, 16), m, x, y, z); }
    // Plaque aux coins adoucis et aux bords biseautés (ni trop ronde, ni trop carrée). y = dessous de la plaque.
    function slab(parent, w, d, h, r, bv, m, x, y, z) {
        const sw = w - 2 * bv, sd = d - 2 * bv, a = -sw / 2, b = -sd / 2, s = new THREE.Shape();
        s.moveTo(a + r, b);
        s.lineTo(a + sw - r, b); s.quadraticCurveTo(a + sw, b, a + sw, b + r);
        s.lineTo(a + sw, b + sd - r); s.quadraticCurveTo(a + sw, b + sd, a + sw - r, b + sd);
        s.lineTo(a + r, b + sd); s.quadraticCurveTo(a, b + sd, a, b + sd - r);
        s.lineTo(a, b + r); s.quadraticCurveTo(a, b, a + r, b);
        const g = new THREE.ExtrudeGeometry(s, { depth: h - 2 * bv, bevelEnabled: true, bevelThickness: bv, bevelSize: bv, bevelSegments: 3, curveSegments: 8 });
        g.rotateX(-Math.PI / 2); g.translate(0, bv, 0);
        return add(parent, g, m, x, y, z);
    }

    if (!BARE) {
    // ── LA TABLE : plateau mouluré, ceinture, tiroir, pieds tournés, tablette basse
    slab(root, 0.64, 0.44, 0.032, 0.07, 0.01, mTable, 0, TOP - 0.032, 0);
    slab(root, 0.55, 0.35, 0.085, 0.02, 0.006, mTable, 0, TOP - 0.115, 0);
    slab(root, 0.30, 0.012, 0.055, 0.004, 0.003, mTable, 0, TOP - 0.102, 0.178);
    ball(root, 0.015, mBrass, 0, TOP - 0.074, 0.195);
    const legPts = [[0.011, 0], [0.019, 0.025], [0.012, 0.05], [0.015, 0.2], [0.024, 0.26], [0.014, 0.28], [0.02, 0.34], [0.027, 0.46], [0.018, 0.54], [0.025, 0.57], [0.025, 0.61]]
        .map(function(p) { return new THREE.Vector2(p[0], p[1]); });
    const legGeo = new THREE.LatheGeometry(legPts, 18);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function(c) { add(root, legGeo, mTable, c[0] * 0.245, 0, c[1] * 0.145).scale.y = (TOP - 0.11) / 0.61; });
    slab(root, 0.50, 0.30, 0.018, 0.05, 0.005, mTable, 0, 0.34, 0);

    }

    // Napperon en dentelle
    const lace = tex(256, 256, function(g) {
        g.translate(128, 128);
        g.fillStyle = 'rgba(240,232,214,0.95)';
        g.beginPath(); g.arc(0, 0, 108, 0, Math.PI * 2); g.fill();
        for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; g.beginPath(); g.arc(Math.cos(a) * 108, Math.sin(a) * 108, 15, 0, Math.PI * 2); g.fill(); }
        g.globalCompositeOperation = 'destination-out';
        [[110, 28, 4.5], [92, 30, 6], [72, 20, 7], [50, 16, 5]].forEach(function(r) {
            for (let i = 0; i < r[1]; i++) { const a = i / r[1] * Math.PI * 2; g.beginPath(); g.arc(Math.cos(a) * r[0], Math.sin(a) * r[0], r[2], 0, Math.PI * 2); g.fill(); }
        });
    });
    const doily = add(root, new THREE.PlaneGeometry(0.46, 0.38), mat(0xded4bd, 4, 0x111111, { map: lace, transparent: true, alphaTest: 0.4 }), 0, TOP + 0.001, 0.01);
    doily.rotation.x = -Math.PI / 2;

    // ── LA BOITE
    const music = new THREE.Group();
    music.position.set(-0.03, TOP + 0.003, 0.01);
    music.scale.setScalar(o.scale || 1.3);                  // boîte et danseuse plus grandes : on les voit bien
    root.add(music);
    const BW = 0.30, BD = 0.20;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function(c) { ball(music, 0.014, mBrass, c[0] * 0.125, 0.012, c[1] * 0.075); });
    slab(music, BW + 0.012, BD + 0.012, 0.018, 0.028, 0.005, mBox, 0, 0.02, 0);   // socle mouluré
    slab(music, BW - 0.008, BD - 0.008, 0.07, 0.022, 0.004, mBox, 0, 0.036, 0);   // coffre
    slab(music, BW + 0.004, BD + 0.004, 0.012, 0.026, 0.004, mBox, 0, 0.102, 0);  // rebord
    slab(music, BW - 0.03, BD - 0.03, 0.004, 0.018, 0.001, mVelvet, 0, 0.113, 0); // velours
    const DECK = 0.117;
    // filet de laiton et écusson de serrure en façade
    [0.048, 0.092].forEach(function(y) { add(music, new THREE.BoxGeometry(BW - 0.07, 0.0022, 0.002), mBrass, 0, y, BD / 2 - 0.003); });
    const plate = add(music, new THREE.CircleGeometry(0.016, 20), mBrass, 0, 0.07, BD / 2 - 0.002);
    plate.scale.set(0.85, 1.15, 1);
    add(music, new THREE.CircleGeometry(0.004, 10), mat(0x1a0f08), 0, 0.071, BD / 2 - 0.0015);

    // Couvercle ouvert : charnières à l'arrière, miroir ovale dans un cadre de laiton
    const lid = new THREE.Group();
    lid.position.set(0, 0.116, -BD / 2 + 0.006);
    lid.rotation.x = 1.5708;                      // fermé : le couvercle est couché sur la boîte (miroir vers le bas)
    music.add(lid);
    const panel = slab(lid, BW + 0.004, 0.19, 0.022, 0.028, 0.005, mBox, 0, 0, 0);
    panel.rotation.x = Math.PI / 2;                 // debout
    panel.position.set(0, 0.095, -0.011);
    const glass = tex(128, 128, function(g, w, h) {
        const gr = g.createLinearGradient(0, 0, w, h);
        gr.addColorStop(0, '#6d7f8c'); gr.addColorStop(0.42, '#c9d6dc'); gr.addColorStop(0.55, '#8d9ea8'); gr.addColorStop(1, '#4c5a66');
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    const mirror = add(lid, new THREE.CircleGeometry(0.072, 36), mat(0xffffff, 120, 0xffffff, { map: glass }), 0, 0.098, 0.0125);
    mirror.scale.set(1.45, 1, 1);
    const ring = add(lid, new THREE.TorusGeometry(0.072, 0.005, 8, 48), mBrass, 0, 0.098, 0.0135);
    ring.scale.set(1.45, 1, 1);
    [-0.09, 0.09].forEach(function(x) { const h = cyl(lid, 0.006, 0.006, 0.035, mBrass, x, 0, 0); h.rotation.z = Math.PI / 2; });

    // ── LA MANIVELLE (côté droit)
    cyl(music, 0.021, 0.021, 0.006, mBrass, BW / 2, 0.067, 0.025).rotation.z = Math.PI / 2;
    const crank = new THREE.Group();
    crank.position.set(BW / 2 + 0.006, 0.067, 0.025);
    music.add(crank);
    cyl(crank, 0.0055, 0.0055, 0.03, mSteel, 0.014, 0, 0).rotation.z = Math.PI / 2;
    add(crank, new THREE.BoxGeometry(0.006, 0.05, 0.01), mSteel, 0.03, 0.022, 0);
    cyl(crank, 0.003, 0.003, 0.02, mSteel, 0.042, 0.044, 0).rotation.z = Math.PI / 2;
    const grip = cyl(crank, 0.008, 0.008, 0.026, mIvory, 0.057, 0.044, 0);
    grip.rotation.z = Math.PI / 2;
    ball(crank, 0.008, mIvory, 0.07, 0.044, 0);
    // La manivelle n'est PAS livrée avec la boîte : c'est un objet (engine/items.js : 'music_crank') caché dans la peluche My Melody
    // de l'armoire du dreamcore (il faut la découper avec le cutter). Tant qu'on ne l'a pas posée sur l'axe, la boîte s'ouvre mais ne joue pas.
    // L'état est gardé dans Illusion.store (clé 'musicbox-crank-v1'). Pour la remettre à zéro : Illusion.store.set('musicbox-crank-v1', false) puis recharger.
    const stub = cyl(music, 0.0045, 0.0045, 0.012, mSteel, BW / 2 + 0.009, 0.067, 0.025);
    stub.rotation.z = Math.PI / 2;
    const CRANK_KEY = 'musicbox-crank-v1';
    let crankOn = false;
    try { crankOn = !!(window.Illusion && window.Illusion.store && window.Illusion.store.get(CRANK_KEY, false)); } catch (e) {}
    crank.visible = crankOn; stub.visible = !crankOn;

    // ── LA BALLERINE (originale) : sur une pointe, l'autre pied au genou, bras en couronne
    cyl(music, 0.045, 0.048, 0.006, mBrass, 0, DECK + 0.003, 0.01);
    const dancer = new THREE.Group();
    dancer.position.set(0, DECK + 0.006, 0.01);
    music.add(dancer);
    const mSkin = mat(0xf0c8ae, 18, 0x332222);
    const mSatin = mat(0xf2a9bd, 60, 0x886070);
    const mHair = mat(0x4a2616, 40, 0x442a18);
    const V = function(x, y, z) { return new THREE.Vector3(x, y, z); };
    function limb(pts, r0, r1, m) {                       // membre effilé le long d'une courbe
        const curve = new THREE.CatmullRomCurve3(pts);
        const N = 22, R = 10, g = new THREE.TubeGeometry(curve, N, 1, R, false), p = g.attributes.position, v = new THREE.Vector3();
        for (let i = 0; i <= N; i++) {
            const c = curve.getPointAt(i / N), r = r0 + (r1 - r0) * i / N;
            for (let j = 0; j <= R; j++) {
                const k = i * (R + 1) + j;
                v.fromBufferAttribute(p, k).sub(c).multiplyScalar(r).add(c);
                p.setXYZ(k, v.x, v.y, v.z);
            }
        }
        add(dancer, g, m);
        ball(dancer, r0, m, pts[0].x, pts[0].y, pts[0].z);
        const e = pts[pts.length - 1];
        ball(dancer, r1, m, e.x, e.y, e.z);
    }
    // jambes et chaussons
    limb([V(-0.006, 0.092, 0), V(-0.004, 0.052, 0.001), V(-0.002, 0.013, 0)], 0.0065, 0.0028, mSkin);
    limb([V(-0.002, 0.014, 0), V(-0.001, 0.001, 0.001)], 0.0038, 0.002, mSatin);
    limb([V(0.006, 0.092, 0), V(0.027, 0.063, 0.012), V(0.003, 0.049, 0.004)], 0.0065, 0.0028, mSkin);
    limb([V(0.004, 0.0495, 0.0045), V(-0.004, 0.039, 0.003)], 0.0035, 0.002, mSatin);
    // bustier et buste
    const bodice = add(dancer, new THREE.LatheGeometry([[0.002, 0.086], [0.012, 0.092], [0.0085, 0.106], [0.012, 0.122], [0.013, 0.128], [0.0115, 0.131]]
        .map(function(p) { return new THREE.Vector2(p[0], p[1]); }), 20), mSatin);
    bodice.scale.z = 0.8;
    const chest = ball(dancer, 0.0115, mSkin, 0, 0.131, 0);
    chest.scale.set(1.05, 0.75, 0.75);
    cyl(dancer, 0.0038, 0.0045, 0.016, mSkin, 0, 0.144, 0);
    // tête, chignon, diadème, visage
    const head = ball(dancer, 0.0128, mSkin, 0, 0.161, 0.001);
    head.scale.set(0.92, 1.08, 0.95);
    const cap = add(dancer, new THREE.SphereGeometry(0.0136, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), mHair, 0, 0.163, -0.0006);
    cap.rotation.x = -0.5;
    ball(dancer, 0.0085, mHair, 0, 0.173, -0.009);
    const tiara = add(dancer, new THREE.TorusGeometry(0.0085, 0.0012, 6, 20, Math.PI), mBrass, 0, 0.169, 0.007);
    tiara.rotation.x = -0.35;
    ball(dancer, 0.0022, mSteel, 0, 0.1772, 0.0045);
    [-0.0042, 0.0042].forEach(function(x) { ball(dancer, 0.0013, mat(0x23150f), x, 0.1625, 0.0128); });
    ball(dancer, 0.0017, mat(0xc4546a), 0, 0.1545, 0.0118).scale.set(1.5, 0.6, 0.6);
    // bras en couronne
    [-1, 1].forEach(function(s) {
        limb([V(s * 0.012, 0.132, 0), V(s * 0.033, 0.147, 0.004), V(s * 0.030, 0.176, 0.008), V(s * 0.007, 0.191, 0.006)], 0.0037, 0.002, mSkin);
    });
    // tutu : trois volants froncés en tulle
    function frill(r, y, drop, color, opacity, phase) {
        const SEG = 96, pos = [], idx = [];
        for (let i = 0; i <= SEG; i++) {
            const a = i / SEG * Math.PI * 2, wave = Math.sin(a * 16 + phase);
            pos.push(Math.cos(a) * 0.01, y, Math.sin(a) * 0.009);
            const rr = r * (1 + 0.05 * wave);
            pos.push(Math.cos(a) * rr, y - drop + 0.0045 * wave, Math.sin(a) * rr);
        }
        for (let i = 0; i < SEG; i++) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setIndex(idx); g.computeVertexNormals();
        add(dancer, g, mat(color, 8, 0x222222, { transparent: true, opacity: opacity, side: THREE.DoubleSide, depthWrite: false }));
    }
    frill(0.047, 0.098, 0.016, 0xf7c3d2, 0.8, 0);
    frill(0.052, 0.100, 0.010, 0xfbdbe4, 0.65, 2);
    frill(0.042, 0.102, 0.004, 0xffeef2, 0.65, 4);
    add(dancer, new THREE.TorusGeometry(0.0108, 0.0016, 6, 24), mSatin, 0, 0.101, 0).rotation.x = Math.PI / 2;

    // Zone de clic invisible (boîte + manivelle + danseuse)
    const hit = add(music, new THREE.BoxGeometry(0.44, 0.36, 0.26), new THREE.MeshBasicMaterial({ visible: false }), 0.03, 0.17, 0);

    if (o.physics && !BARE) o.physics.add({ x0: X - 0.32, x1: X + 0.32, z0: 0, z1: Z + 0.22, level: o.level });

    // ── SON : lames de peigne (partiels de métal) + petits crans du ressort
    let ac = null, master = null, file = null, muffle = null;
    function audio() {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        if (!ac) {
            ac = new AC();
            muffle = ac.createBiquadFilter(); muffle.type = 'lowpass'; muffle.frequency.value = 20000; muffle.connect(ac.destination);   // étouffe le son quand on sort de la chambre
            master = ac.createGain(); master.connect(muffle);
            const echo = ac.createDelay(), fb = ac.createGain();
            echo.delayTime.value = 0.13; fb.gain.value = 0.22;
            master.connect(echo); echo.connect(fb); fb.connect(echo); fb.connect(muffle);
        }
        if (ac.state === 'suspended') ac.resume();
        return true;
    }
    function tine(midi, t, vol) {
        const f = 440 * Math.pow(2, (midi - 69) / 12);
        [[1, 1, 1.8], [2, 0.12, 0.8], [5.43, 0.16, 0.25]].forEach(function(h) {
            const osc = ac.createOscillator(), g = ac.createGain();
            osc.frequency.value = f * h[0];
            g.gain.setValueAtTime(0.0001, t);
            g.gain.exponentialRampToValueAtTime(vol * h[1], t + 0.004);
            g.gain.exponentialRampToValueAtTime(0.0001, t + h[2]);
            osc.connect(g); g.connect(master);
            osc.start(t); osc.stop(t + h[2] + 0.05);
        });
    }
    function ratchet(t) {
        const osc = ac.createOscillator(), g = ac.createGain();
        osc.type = 'square'; osc.frequency.setValueAtTime(1700, t); osc.frequency.exponentialRampToValueAtTime(300, t + 0.02);
        g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.025);
        osc.connect(g); g.connect(master);
        osc.start(t); osc.stop(t + 0.03);
    }
    // « Le Lac des cygnes » : mélodie = [note, durée en croches] (note 0 = silence), 8 croches par mesure
    const THEME = [[78,4],[71,1],[73,1],[74,1],[76,1],  [78,3],[74,1],[78,3],[74,1],  [78,3],[71,1],[74,1],[71,1],[67,1],[74,1],  [71,6],[76,1],[74,1]];
    const BRIDGE = [[73,1],[74,1],[76,1],[78,1],[79,3],[78,1],  [76,1],[78,1],[79,1],[81,1],[83,3],[81,1],  [79,3],[78,1],[76,3],[74,1],  [73,4],[70,2],[73,2]];
    const Bm = [47,54,59,62], G = [43,50,55,59], Em = [40,47,52,55], Fs = [42,49,54,58];
    // un passage complet : thème, thème en octaves, montée, thème final (16 mesures)
    const SONG = [], CHORDS = [Bm,Bm,G,Bm,  Bm,Bm,G,Bm,  Fs,Em,Em,Fs,  Bm,Bm,G,Bm];
    [[THEME, false], [THEME, true], [BRIDGE, false], [THEME, true]].forEach(function(part) {
        part[0].forEach(function(n) {
            SONG.push({ note: n[0], octave: part[1] });
            for (let k = 1; k < n[1]; k++) SONG.push(null);
        });
    });

    // ── MECANIQUE : wind = secondes de ressort restantes
    let wind = 0, winding = 0, step = 0, nextNote = 0, spin = 0, openT = 0, openV = 0;
    dancer.scale.y = 0.02; dancer.visible = false;   // la danseuse est couchée sous le couvercle
    function openBox() {                                         // 1er clic : le couvercle s'ouvre, la danseuse se redresse, petit carillon
        if (openT) return;
        openT = 1;
        if (audio()) [0, 4, 7, 12].forEach(function(n, k) { tine(76 + n, ac.currentTime + 0.15 + k * 0.16, 0.08); });
    }
    function fitCrank() {                                        // pose la manivelle (objet de l'inventaire) sur l'axe de la boîte
        const it = window.Illusion && window.Illusion.items;
        if (it && it.has && it.has('music_crank') && it.remove('music_crank', 1)) {
            crankOn = true; crank.visible = true; stub.visible = false; winding = 0.9;
            try { window.Illusion.store.set(CRANK_KEY, true); } catch (e) {}
            for (let i = 0; i < 6; i++) ratchet(ac.currentTime + i * 0.08);
            return;
        }
        try { if (it && it.toast) it.toast('Something is missing. The winding key.'); } catch (e) {}
    }
    function turnKey() {
        if (openV < 0.95 || !audio()) return;
        if (!crankOn) { fitCrank(); return; }
        winding = 0.9;                                           // la manivelle fait un tour
        for (let i = 0; i < 9; i++) ratchet(ac.currentTime + i * 0.095);
        if (wind <= 0) { step = 0; spin = 0; nextNote = ac.currentTime + 1.0; wordsNext = 1.2; loadWords(); try { window.dispatchEvent(new CustomEvent('illusion-musicbox-play')); } catch (e) {} }      // nouveau tour de musique : le 1er mot monte au bout d'1 s
        wind = Math.min(300, wind + 150);                      // un clic = environ 2 min 30
        if (MUSIC_BOX_FILE && !file) { file = new Audio(MUSIC_BOX_FILE); file.loop = true; }
        if (file) file.play().catch(function() {});              // dans le clic : autorisé aussi sur téléphone
    }

    // ── MOTS DE ZEPHYR : tant que la musique joue, ses mots gentils montent de la boîte, un à un (texte flottant qui apparaît, monte et s'efface).
    //    Liste : json/zephyr-words.json ({ "words": [ ... ] }) : ajoutes-en autant que tu veux. Pioche au hasard dans un SAC MÉLANGÉ :
    //    on ne revoit un mot qu'après avoir vu tous les autres, donc chaque nouveau tour de manivelle sort d'autres mots. Le sac restant est retenu entre les parties.
    const WORDS_ENABLED = false;   // false = plus aucun mot qui monte quand la danseuse joue (remets true pour les retrouver)
    const WORDS_URL = 'json/zephyr-words.json';
    const WORDS_BAG_KEY = 'illusion-zephyr-words-bag-v1';
    const WORDS_FALLBACK = ["I believe in you!!!", "You're really strong.", "It's okay to make mistakes."];
    let wordsAll = null, wordsLoading = false, wordsBag = [], wordsLast = '', wordsNext = 0;
    const floating = [];
    function loadWords() {
        if (!WORDS_ENABLED || wordsAll || wordsLoading) return;
        wordsLoading = true;
        fetch(WORDS_URL + '?t=' + Date.now()).then(function(r) { return r.ok ? r.json() : null; }).catch(function() { return null; }).then(function(d) {
            const list = Array.isArray(d) ? d : (d && Array.isArray(d.words) ? d.words : []);
            const clean = list.filter(function(w) { return typeof w === 'string' && w.trim(); }).map(function(w) { return w.trim(); });
            wordsAll = clean.length ? clean : WORDS_FALLBACK.slice();
            try { const saved = JSON.parse(localStorage.getItem(WORDS_BAG_KEY) || '[]'); if (Array.isArray(saved)) wordsBag = saved.filter(function(w) { return wordsAll.indexOf(w) >= 0; }); } catch (e) {}
            wordsLoading = false;
        });
    }
    function nextWord() {
        if (!wordsAll || !wordsAll.length) return null;
        if (!wordsBag.length) {                                  // sac vide : on le remplit et on le mélange
            wordsBag = wordsAll.slice();
            for (let i = wordsBag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = wordsBag[i]; wordsBag[i] = wordsBag[j]; wordsBag[j] = t; }
            const last = wordsBag.length - 1;                    // pop() prend le dernier : pas le même mot deux fois de suite
            if (wordsBag.length > 1 && wordsBag[last] === wordsLast) { const t = wordsBag[0]; wordsBag[0] = wordsBag[last]; wordsBag[last] = t; }
        }
        const w = wordsBag.pop();
        wordsLast = w;
        try { localStorage.setItem(WORDS_BAG_KEY, JSON.stringify(wordsBag)); } catch (e) {}
        return w;
    }
    function makeWordSprite(text) {
        const W = 1024, PAD = 36, FS = 46, FONT = 'italic ' + FS + 'px Georgia, "Times New Roman", serif';
        const cv = document.createElement('canvas'); cv.width = W; cv.height = 64;
        let g = cv.getContext('2d'); g.font = FONT;
        const lines = []; let cur = '';
        text.split(' ').forEach(function(w) {
            const test = cur ? cur + ' ' + w : w;
            if (g.measureText(test).width > W - 2 * PAD && cur) { lines.push(cur); cur = w; } else cur = test;
        });
        if (cur) lines.push(cur);
        cv.height = Math.ceil(lines.length * FS * 1.35 + 2 * PAD);          // redimensionner remet le contexte à zéro
        g = cv.getContext('2d'); g.font = FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
        for (let pass = 0; pass < 2; pass++) {                                // 1re passe : halo bleuté ; 2e : texte net
            g.shadowColor = 'rgba(140,185,255,0.95)'; g.shadowBlur = pass ? 8 : 26; g.fillStyle = '#eef4ff';
            lines.forEach(function(l, i) { g.fillText(l, W / 2, PAD + FS * 0.68 + i * FS * 1.35); });
        }
        const tex = new THREE.CanvasTexture(cv);
        const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, fog: false });
        const sp = new THREE.Sprite(mat);
        sp.userData.aspect = cv.height / cv.width;
        return sp;
    }
    function spawnWord(text) {
        const sp = makeWordSprite(text);
        const x0 = X - 0.15 - Math.random() * 0.9, z0 = Z + 0.5 + Math.random() * 0.5;       // vers l'intérieur de la chambre, loin du mur
        sp.position.set(x0, TOP + 0.45, z0);
        scene.add(sp);
        floating.push({ sp: sp, t: 0, life: 7 + Math.min(5, text.length * 0.06), x0: x0, y0: TOP + 0.45, ph: Math.random() * 6.28 });
    }
    function wordsTick(dt, playing) {
        if (playing && WORDS_ENABLED) {
            if (!wordsAll) loadWords();
            wordsNext -= dt;
            if (wordsNext <= 0 && wordsAll) { const w = nextWord(); if (w) spawnWord(w); wordsNext = 5 + Math.random() * 3; }
        }
        for (let i = floating.length - 1; i >= 0; i--) {
            const f = floating[i]; f.t += dt;
            const k = f.t / f.life;
            if (k >= 1) { scene.remove(f.sp); f.sp.material.map.dispose(); f.sp.material.dispose(); floating.splice(i, 1); continue; }
            f.sp.position.set(f.x0 + Math.sin(f.t * 0.7 + f.ph) * 0.12, f.y0 + k * 1.25, f.sp.position.z);      // monte doucement, léger balancement
            f.sp.material.opacity = Math.min(1, f.t / 1.2) * Math.min(1, (1 - k) / 0.3) * 0.95;                  // apparaît puis s'efface
            const d = camera.position.distanceTo(f.sp.position);
            const w = 1.5 * Math.min(2.4, Math.max(1, d / 2.5));                                                 // plus grand quand on est loin : reste lisible dans toute la chambre
            f.sp.scale.set(w, w * f.sp.userData.aspect, 1);
        }
    }

    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
    function over(ev) {
        if (camera.position.z < 0 || (o.canUse && !o.canUse())) return false;
        const r = canvas.getBoundingClientRect();
        if (document.pointerLockElement) ndc.set(0, 0);
        else ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
        ray.setFromCamera(ndc, camera);
        const h = ray.intersectObject(hit, false);
        return h.length > 0 && h[0].distance <= 3;
    }
    let downX = 0, downY = 0, hovering = false;
    canvas.addEventListener('pointerdown', function(ev) { downX = ev.clientX; downY = ev.clientY; });
    canvas.addEventListener('click', function(ev) {
        if (Math.hypot(ev.clientX - downX, ev.clientY - downY) > 8) return;   // on tournait la tête
        if (over(ev)) { if (openV < 0.95) openBox(); else turnKey(); }
    });
    canvas.addEventListener('mousemove', function(ev) {
        const h = over(ev);
        if (h) canvas.style.cursor = 'pointer'; else if (hovering) canvas.style.cursor = 'default';
        hovering = h;
    });

    return {
        update: function(dt) {
            openV += Math.sign(openT - openV) * Math.min(Math.abs(openT - openV), dt / 1.5);
            const e = openV * openV * (3 - 2 * openV);
            lid.rotation.x = 1.5708 + (-0.18 - 1.5708) * e;
            lid.position.y = 0.118 + 0.018 * (1 - e);
            dancer.visible = openV > 0.5;
            dancer.scale.y = Math.max(0.02, Math.min(1, (openV - 0.5) / 0.5));
            const dreaming = !!(window.IllusionDream && window.IllusionDream.active);
            const slow = wind > 0 ? 0.5 + 0.5 * Math.min(1, wind / 6) : 0;     // fin du ressort : tout ralentit
            const d = Math.hypot(camera.position.x - X, camera.position.z - Z);
            const room = roomAcoustics(camera);                         // dehors de la chambre : plus faible et étouffé
            const vol = dreaming ? 0 : room.gain / (1 + Math.max(0, d - 2) * 0.35);
            if (muffle) muffle.frequency.value += (room.cut - muffle.frequency.value) * Math.min(1, dt * 5);
            if (master) master.gain.value = vol * 0.9;
            if (file) {
                file.volume = Math.min(1, vol);
                if (wind <= 0 && !file.paused) file.pause();
            }
            wordsTick(dt, wind > 0 && !dreaming);
            if (winding > 0) {
                winding = Math.max(0, winding - dt);
                crank.rotation.x += dt / 0.9 * Math.PI * 2;
            } else if (wind > 0) {
                crank.rotation.x -= dt * 0.8 * slow;
            }
            if (wind <= 0) return;
            wind -= dt;
            spin = Math.min(1, spin + dt * 1.5);
            dancer.rotation.y += dt * 1.9 * slow * spin;
            if (!ac || MUSIC_BOX_FILE || nextNote > ac.currentTime + 0.1) return;
            if (nextNote < ac.currentTime) nextNote = ac.currentTime + 0.02;   // après une pause : pas de rattrapage
            const i = step % SONG.length, bar = CHORDS[Math.floor(i / 8)], n = SONG[i];
            tine(bar[[0,1,2,3,2,3,2,1][i % 8]] + 12, nextNote, i % 8 ? 0.035 : 0.07);     // accompagnement en arpèges
            if (n) {
                tine(n.note, nextNote, 0.14);
                if (n.octave) tine(n.note + 12, nextNote + 0.012, 0.05);
            }
            step++;
            nextNote += 0.29 / slow;
            if (wind <= 0) spin = 0;
        }
    };
}

// ════════════════════════════════════════════════════════════
// nightstand.js – table de chevet près du lit, avec un tiroir et un livre dedans.
// Clic sur le tiroir = il s'ouvre / se ferme. Quand il est ouvert, le livre brille doucement ;
// on le survole = il brille plus fort ; clic = il s'ouvre en grand et on écrit dedans (journal.js).


function buildNightstand(scene, opts) {
    opts = opts || {};
    const camera = opts.camera;
    const canvas = opts.canvas;
    const physics = opts.physics;
    const level = opts.level;

    // Emplacement (monde) : contre le mur de gauche, côté libre du lit (le lit occupe z 0.2 → 1.4)
    const CX = opts.x !== undefined ? opts.x : -7.72;
    const CZ = opts.z !== undefined ? opts.z : 1.75;

    // Dimensions (repère local : la façade du tiroir regarde +z, le meuble est ensuite tourné vers +x)
    const W = 0.50, D = 0.46;
    const SLIDE = 0.36;          // course du tiroir

    const ns = new THREE.Group();
    ns.position.set(CX, 0, CZ);
    ns.rotation.y = Math.PI / 2;
    scene.add(ns);

    // ─── TEXTURES ────────────────────────────────────────────────
    function tex(w, h, draw) {
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        draw(c.getContext('2d'), w, h);
        const t = new THREE.CanvasTexture(c);
        t.encoding = THREE.sRGBEncoding;
        return t;
    }

    const woodTex = tex(128, 128, function(x, w, h) {
        x.fillStyle = '#7a5434';
        x.fillRect(0, 0, w, h);
        for (let i = 0; i < h; i += 2) {
            x.fillStyle = 'hsla(26,' + (30 + Math.random() * 15) + '%,' + (20 + Math.random() * 14) + '%,0.55)';
            x.fillRect(0, i, w, 1 + Math.random() * 2);
        }
    });
    woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping;

    const coverTex = tex(256, 384, function(x, w, h) {
        const g = x.createRadialGradient(90, 80, 10, 128, 192, 260);
        g.addColorStop(0, '#7c2431');
        g.addColorStop(0.6, '#521320');
        g.addColorStop(1, '#2e0a12');
        x.fillStyle = g;
        x.fillRect(0, 0, w, h);
        for (let i = 0; i < 1400; i++) {
            x.fillStyle = 'rgba(0,0,0,' + (Math.random() * 0.07) + ')';
            x.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2);
        }
        x.strokeStyle = 'rgba(214,174,92,0.85)';
        x.lineWidth = 3;
        x.strokeRect(20, 24, 216, 336);
        x.lineWidth = 1.2;
        x.strokeRect(28, 32, 200, 320);
        x.lineWidth = 2.5;
        x.beginPath();
        x.moveTo(128, 152); x.lineTo(164, 192); x.lineTo(128, 232); x.lineTo(92, 192);
        x.closePath();
        x.stroke();
    });

    const edgeTex = tex(8, 64, function(x, w, h) {
        x.fillStyle = '#e8dcbc';
        x.fillRect(0, 0, w, h);
        x.fillStyle = 'rgba(120,95,60,0.35)';
        for (let i = 0; i < h; i += 3) x.fillRect(0, i, w, 1);
    });

    const haloTex = tex(128, 128, function(x, w, h) {
        const g = x.createRadialGradient(64, 64, 2, 64, 64, 62);
        g.addColorStop(0, 'rgba(255,214,140,1)');
        g.addColorStop(0.35, 'rgba(255,190,100,0.45)');
        g.addColorStop(1, 'rgba(255,170,80,0)');
        x.fillStyle = g;
        x.fillRect(0, 0, w, h);
    });

    // ─── MATÉRIAUX ───────────────────────────────────────────────
    function wood(color) { return new THREE.MeshLambertMaterial({ map: woodTex, color: color }); }
    const mBody = wood(0x9a7650);
    const mDark = wood(0x5a4028);
    const mTop = wood(0x8a6444);
    const mFrontDoor = wood(0xa88258);
    const mInset = wood(0x7d5a3a);
    const mFront = wood(0xa88258);                // façade du tiroir (matériau à part : elle s'éclaire au survol)
    mFront.emissive = new THREE.Color(0xffd9a0);
    mFront.emissiveIntensity = 0;
    const mBrass = new THREE.MeshLambertMaterial({ color: 0xd2a95e, emissive: 0x2a1c08 });

    const mLeather = new THREE.MeshLambertMaterial({ color: 0x4a111c });
    const mCoverTop = new THREE.MeshLambertMaterial({ map: coverTex });
    const mPages = new THREE.MeshLambertMaterial({ map: edgeTex });
    const mRibbon = new THREE.MeshLambertMaterial({ color: 0xa31d2b });
    const bookMats = [mLeather, mCoverTop, mPages, mRibbon];
    bookMats.forEach(function(m) {
        m.emissive = new THREE.Color(0xffc470);
        m.emissiveIntensity = 0;
    });

    function bx(w, h, d, mat, x, y, z, parent) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        m.position.set(x, y, z);
        (parent || ns).add(m);
        return m;
    }

    // ─── MEUBLE ──────────────────────────────────────────────────
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function(s) {
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.022, 0.08, 6), mDark);
        foot.position.set(s[0] * (W / 2 - 0.05), 0.04, s[1] * (D / 2 - 0.05));
        ns.add(foot);
    });
    bx(W - 0.02, 0.02, D - 0.02, mDark, 0, 0.09, 0);                     // fond
    bx(0.02, 0.50, D, mBody, -(W / 2 - 0.01), 0.33, 0);                  // côtés
    bx(0.02, 0.50, D, mBody, (W / 2 - 0.01), 0.33, 0);
    bx(W - 0.04, 0.48, 0.012, mDark, 0, 0.34, -D / 2 + 0.006);           // dos
    bx(W - 0.04, 0.02, D - 0.02, mBody, 0, 0.35, -0.01);                 // tablette sur laquelle glisse le tiroir
    bx(W - 0.04, 0.03, 0.02, mBody, 0, 0.355, D / 2 - 0.01);             // traverse entre la porte et le tiroir
    bx(W - 0.04, 0.24, 0.02, mFrontDoor, 0, 0.22, D / 2 - 0.01);         // porte du bas (décor)
    bx(W - 0.12, 0.16, 0.006, mInset, 0, 0.22, D / 2 + 0.003);
    const doorKnob = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), mBrass);
    doorKnob.position.set(W / 2 - 0.07, 0.30, D / 2 + 0.018);
    ns.add(doorKnob);
    bx(W + 0.03, 0.03, D + 0.02, mTop, 0, 0.585, 0);                     // plateau

    // ─── TIROIR ──────────────────────────────────────────────────
    const drawer = new THREE.Group();
    ns.add(drawer);

    const front = bx(W - 0.045, 0.19, 0.02, mFront, 0, 0.47, D / 2 - 0.01, drawer);
    front.userData.kind = 'drawer';
    const frontInset = bx(W - 0.11, 0.11, 0.006, mFront, 0, 0.47, D / 2 + 0.003, drawer);
    frontInset.userData.kind = 'drawer';
    const knobBase = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.03, 8), mBrass);
    knobBase.rotation.x = Math.PI / 2;
    knobBase.position.set(0, 0.47, D / 2 + 0.018);
    knobBase.userData.kind = 'drawer';
    drawer.add(knobBase);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), mBrass);
    knob.position.set(0, 0.47, D / 2 + 0.036);
    knob.userData.kind = 'drawer';
    drawer.add(knob);

    // Caisse du tiroir : fond + trois parois (intérieur libre : 0.39 de large, 0.39 de profondeur)
    bx(W - 0.08, 0.01, 0.40, mDark, 0, 0.365, 0.01, drawer);
    bx(0.012, 0.10, 0.40, mDark, -(W / 2 - 0.046), 0.42, 0.01, drawer);
    bx(0.012, 0.10, 0.40, mDark, (W / 2 - 0.046), 0.42, 0.01, drawer);
    bx(W - 0.08, 0.10, 0.012, mDark, 0, 0.42, -0.184, drawer);

    // ─── LIVRE (posé à plat dans le tiroir) ──────────────────────
    const book = new THREE.Group();
    book.position.set(0.0, 0.39, -0.035);
    book.rotation.y = 0.07;
    book.userData.kind = 'book';
    drawer.add(book);

    bx(0.17, 0.006, 0.25, mLeather, 0, -0.017, 0, book);                                    // plat du dessous
    bx(0.172, 0.006, 0.252, [mLeather, mLeather, mCoverTop, mLeather, mLeather, mLeather], 0, 0.017, 0, book);   // couverture
    bx(0.010, 0.040, 0.252, mLeather, -0.080, 0, 0, book);                                  // dos
    bx(0.155, 0.028, 0.238, mPages, 0.0025, 0, 0, book);                                    // tranche des pages
    bx(0.008, 0.002, 0.04, mRibbon, 0.03, -0.012, 0.139, book);                             // marque-page qui dépasse

    // Zone de clic un peu plus grande que le livre (plus facile à viser, surtout au doigt)
    const hit = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.10, 0.29), new THREE.MeshBasicMaterial());
    hit.position.y = 0.03;
    hit.visible = false;
    hit.userData.kind = 'book';
    book.add(hit);

    // Halo doux au-dessus du livre + petite lueur chaude dans le tiroir
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: haloTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending
    }));
    halo.scale.set(0.55, 0.55, 1);
    halo.position.set(0, 0.06, 0);
    halo.raycast = function() {};          // le halo ne doit jamais intercepter les clics
    book.add(halo);

    const glowLight = new THREE.PointLight(0xffd9a8, 0, 1.8, 2);
    glowLight.position.set(0.02, 0.62, 0.0);
    drawer.add(glowLight);

    // ─── COLLISIONS ──────────────────────────────────────────────
    if (physics && physics.add) {
        physics.add({ x0: CX - D / 2 - 0.02, x1: CX + D / 2 + 0.02, z0: CZ - W / 2 - 0.02, z1: CZ + W / 2 + 0.02, level: level });
        // tiroir ouvert : il sort dans la pièce
        physics.add({ x0: CX + D / 2, x1: CX + D / 2 + SLIDE + 0.02, z0: CZ - W / 2, z1: CZ + W / 2, level: level,
            active: function() { return openT > 0.15; } });
    }

    // ─── LIVRE-JOURNAL (interface d'écriture) ────────────────────
    const journal = createJournal({ id: 'player' });

    window.Illusion = window.Illusion || {};
    window.Illusion.getJournal = function() { return journal.exportData(); };
    window.Illusion.setJournal = function(d) { journal.importData(d); };

    // ─── ÉTAT + ANIMATION ────────────────────────────────────────
    let openT = 0;              // 0 = fermé, 1 = ouvert (avancement de l'animation)
    let openTarget = 0;
    let hover = null;           // 'drawer' | 'book' | null
    let glow = 0, frontGlow = 0;
    let clock = 0;

    function setGlow(g) {
        bookMats.forEach(function(m) { m.emissiveIntensity = g * 0.9; });
        halo.material.opacity = Math.min(1, g * 0.9);
    }

    function update(dt) {
        dt = Math.min(dt || 0, 0.1);
        clock += dt;

        const diff = openTarget - openT;
        if (diff !== 0) openT += Math.sign(diff) * Math.min(Math.abs(diff), dt / 0.6);
        drawer.position.z = openT * openT * (3 - 2 * openT) * SLIDE;

        const ready = openT > 0.85;
        let gTarget = 0;
        if (ready && !journal.isOpen()) gTarget = (hover === 'book') ? 0.75 : 0.16 + 0.1 * Math.sin(clock * 2.2);
        glow += (gTarget - glow) * Math.min(1, dt * 8);
        setGlow(Math.max(0, glow));

        const fTarget = (hover === 'drawer') ? 0.3 : 0;
        frontGlow += (fTarget - frontGlow) * Math.min(1, dt * 10);
        mFront.emissiveIntensity = frontGlow;

        const lTarget = (openT > 0.3 && !journal.isOpen()) ? 0.5 : 0;
        glowLight.intensity += (lTarget - glowLight.intensity) * Math.min(1, dt * 4);
    }

    // ─── INTERACTIONS (souris et doigt) ──────────────────────────
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();

    // Seulement depuis la chambre, à portée de main
    function reachable() {
        const q = camera.position;
        if (q.x > 100 || Math.abs(q.y - 1.7) > 1.2 || q.z < 0.3) return false;
        return Math.hypot(q.x - CX, q.z - CZ) < 3.4;
    }

    function pick(ev) {
        if (journal.isOpen() || !reachable()) return null;
        const r = canvas.getBoundingClientRect();
        if (!r.width || !r.height) return null;
        ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
        raycaster.setFromCamera(ndc, camera);
        raycaster.far = 4;
        // On vise tout le meuble : ce qui est devant (paroi, plateau) cache bien ce qui est derrière
        const hits = raycaster.intersectObject(ns, true);
        if (!hits.length) return null;
        let o = hits[0].object;
        while (o && !o.userData.kind) o = o.parent;
        if (!o) return null;
        if (o.userData.kind === 'book' && openT <= 0.85) return null;   // livre pas encore sorti
        return o.userData.kind;
    }

    canvas.addEventListener('mousemove', function(ev) {
        hover = pick(ev);
        if (hover) canvas.style.cursor = 'pointer';
    });
    canvas.addEventListener('mouseleave', function() { hover = null; });

    // On ignore le clic qui termine un glissé (regard autour de soi)
    let downX = 0, downY = 0;
    canvas.addEventListener('pointerdown', function(ev) { downX = ev.clientX; downY = ev.clientY; });

    canvas.addEventListener('click', function(ev) {
        if (Math.hypot(ev.clientX - downX, ev.clientY - downY) > 8) return;
        const kind = pick(ev);
        if (kind === 'drawer') {
            openTarget = openTarget ? 0 : 1;
        } else if (kind === 'book') {
            hover = null;
            journal.open();
        }
    });

    return {
        update: update,
        group: ns,
        journal: journal,
        isDrawerOpen: function() { return openTarget === 1; },
        // utile pour tester : quel objet est visé à cet endroit de l'écran
        pick: pick
    };
}


// ######################################################################
// COULOIR (ex corridor.js)
// ######################################################################

// ==========================================
// COULOIR (corridor.js)
// ==========================================
// Reprend de corridor.html : le sol en carreaux, les murs, les portes,
// les cadres photo et l'ascenseur.
//
// Images des 6 cadres (dossier images/, à côté de world_base.html) :
//   images/corridor1.png  ... images/corridor6.png
//   (si le .png est introuvable : essaie .jpg puis .webp, sinon image de secours)
//
// Utilisation depuis bedroom.js :
//   const corridor = buildCorridor(scene, { wallH: 3.6, nearZ: 0 });
//   -> le mur "proche" du couloir (celui de la porte) est placé en z = nearZ,
//      le couloir part ensuite vers -z jusqu'à l'ascenseur.

export function buildCorridor(parent, opts) {

  opts = opts || {};

  const WALL_H = opts.wallH || 3.8;
  const HALL_W = 5;
  const HALL_LEN = opts.length || 26;   // longueur du couloir (apartment.js passe FLOOR6_CORR_LEN = 13)
  const Z_FAR = -HALL_LEN / 2;
  const Z_NEAR = HALL_LEN / 2;
  const DZ = Z_FAR + 3.25;              // z local des portes face à face (salle de bain / dreamcore) : collées au hall, au bout du couloir
  const FLOOR_Y = -0.01;

  // Tout le couloir vit dans ce groupe (coordonnées locales de corridor.html)
  const root = new THREE.Group();
  root.position.set(opts.x || 0, 0, (opts.nearZ || 0) - Z_NEAR);
  parent.add(root);

  // ==========================================
  // TEXTURES
  // ==========================================

  function makeTex(fn, size) {
    size = size || 128;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    fn(c.getContext('2d'), size);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  // Carreaux du sol
  const floorTex = makeTex(function(ctx, s) {
    ctx.fillStyle = '#2a0606';
    ctx.fillRect(0, 0, s, s);
    const cell = s / 4;
    for (let r = 0; r < 4; r++) {
      for (let col = 0; col < 4; col++) {
        const dark = (r + col) % 2 === 0;
        ctx.fillStyle = dark ? '#7a0f10' : '#160303';
        ctx.save();
        ctx.translate(col * cell + cell / 2, r * cell + cell / 2);
        ctx.rotate(Math.PI / 4);
        const d = cell * 0.62;
        ctx.fillRect(-d / 2, -d / 2, d, d);
        ctx.restore();
      }
    }
    ctx.strokeStyle = 'rgba(180,120,40,0.25)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i <= s; i += cell) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, s); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(s, i); ctx.stroke();
    }
  }, 128);
  floorTex.repeat.set(3, 14 * HALL_LEN / 26);

  // Pierre des murs
  const stoneTex = makeTex(function(ctx, s) {
    ctx.fillStyle = '#7a5a48';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 60; i++) {
      const x = Math.random() * s, y = Math.random() * s;
      const v = 90 + Math.random() * 35;
      ctx.fillStyle = 'rgb(' + (v + 20) + ',' + v + ',' + (v - 25) + ')';
      ctx.fillRect(x, y, 6 + Math.random() * 12, 6 + Math.random() * 10);
    }
    ctx.strokeStyle = 'rgba(100,80,60,0.2)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < s; i += 22) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, s); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(s, i); ctx.stroke();
    }
  }, 128);
  stoneTex.repeat.set(4, 2);

  // Bois des portes
  const woodTex = makeTex(function(ctx, s) {
    ctx.fillStyle = '#3a1810';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < s; i += 3) {
      ctx.fillStyle = 'hsl(12,' + (30 + Math.random() * 15) + '%,' + (14 + Math.random() * 10) + '%)';
      ctx.fillRect(0, i, s, 2);
    }
  }, 64);

  // ==========================================
  // MATÉRIAUX
  // ==========================================

  const mWall = new THREE.MeshLambertMaterial({ map: stoneTex, color: 0x9a6858 });
  const mFloor = new THREE.MeshLambertMaterial({ map: floorTex, color: 0xa06060 });
  const mCeil = new THREE.MeshLambertMaterial({ color: 0x2a1818 });
  const mPanel = new THREE.MeshLambertMaterial({ color: 0x5a1810 });
  const mGold = new THREE.MeshLambertMaterial({ color: 0xd4a840, emissive: 0x3a2600, emissiveIntensity: 0.3 });
  const mFrameGold = new THREE.MeshLambertMaterial({ color: 0xb89040, emissive: 0x2a1a00, emissiveIntensity: 0.15 });
  const mMetal = new THREE.MeshLambertMaterial({ color: 0x9aa0a8 });
  const mMetalDark = new THREE.MeshLambertMaterial({ color: 0x4a5058 });

  // ==========================================
  // HELPERS
  // ==========================================

  function box(w, h, d, mat, x, y, z) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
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

  // ==========================================
  // SOL / PLAFOND / MURS
  // ==========================================

  plane(HALL_W, HALL_LEN, mFloor, 0, FLOOR_Y, 0, -Math.PI / 2);
  plane(HALL_W, HALL_LEN, mCeil, 0, WALL_H, 0, Math.PI / 2);

  // Plinthes : elles s'arrêtent de chaque côté des portes (rien ne traverse le seuil)
  const DOOR_GAP = 0.85;   // demi-largeur libre autour du centre de chaque porte
  const doorZsAll = { left: [DZ, 2.5], right: [DZ, -2.5, 2.5, 7.5] };   // DZ des deux côtés : face à face, collées au hall (le mur du fond est à Z_FAR)
  const doorZsLeft = doorZsAll.left;     // portes sur le mur gauche
  const doorZsRight = doorZsAll.right;   // portes sur le mur droit
  // opts.blankDoors = [2.5, 7.5] : emplacements SANS porte et SANS trou (mur plein, plinthe continue)
  const blank = opts.blankDoors || [];

  function plinthSide(x, doorZs) {
    let start = -HALL_LEN / 2;
    function seg(a, b) {
      if (b - a > 0.05) box(0.12, 0.35, b - a, mPanel, x, 0.17, (a + b) / 2);
    }
    doorZs.slice().sort(function(a, b) { return a - b; }).forEach(function(dz) {
      seg(start, dz - DOOR_GAP);
      start = dz + DOOR_GAP;
    });
    seg(start, HALL_LEN / 2);
  }
  function notBlank(z) { return blank.indexOf(z) === -1; }
  plinthSide(-HALL_W / 2 + 0.06, doorZsLeft.filter(notBlank));
  plinthSide(HALL_W / 2 - 0.06, doorZsRight.filter(notBlank));

  // Murs latéraux : on y perce un vrai passage là où une pièce a sa porte interactive (skipDoors)
  //   skipDoors: [-2.5] -> salle de bain (mur droit) ; skipDoors: [-2.5, -7.5] -> + pièce de fourooms.js (mur gauche)
  const GAP_W = 1.25, GAP_H = 2.35;
  const gapsRight = (opts.skipDoors || []).filter(function(z) { return doorZsRight.indexOf(z) !== -1; })
    .sort(function(a, b) { return a - b; });
  const gapsLeft = (opts.skipDoors || []).filter(function(z) { return doorZsLeft.indexOf(z) !== -1; })
    .sort(function(a, b) { return a - b; });
  function sideWall(x, ry, gaps) {
    let start = -HALL_LEN / 2;
    function seg(a, b) {
      if (b - a > 0.05) plane(b - a, WALL_H, mWall, x, WALL_H / 2, (a + b) / 2, 0, ry);
    }
    gaps.forEach(function(gz) {
      seg(start, gz - GAP_W / 2);
      plane(GAP_W, WALL_H - GAP_H, mWall, x, GAP_H + (WALL_H - GAP_H) / 2, gz, 0, ry);   // linteau
      start = gz + GAP_W / 2;
    });
    seg(start, HALL_LEN / 2);
  }
  sideWall(-HALL_W / 2, Math.PI / 2, gapsLeft);
  sideWall(HALL_W / 2, -Math.PI / 2, gapsRight);

  // Mur proche (côté porte) : seulement si demandé (mode autonome).
  // Dans la chambre, c'est le mur de la chambre qui sert de mur proche.
  if (opts.closeNearWall) {
    plane(HALL_W, WALL_H, mWall, 0, WALL_H / 2, Z_NEAR, 0, Math.PI);
  }

  // ==========================================
  // 4 PORTES DÉCORATIVES (sans l'arche dorée)
  // ==========================================

  function makeDoor(z, facingRight, doorColor) {

    const doorW = 1.25, doorH = 2.35, thick = 0.1;

    const g = new THREE.Group();
    const wallX = facingRight ? HALL_W / 2 - 0.02 : -HALL_W / 2 + 0.02;
    g.position.set(wallX, doorH / 2 + 0.02, z);
    g.rotation.y = facingRight ? -Math.PI / 2 : Math.PI / 2;

    // Cadre
    const mFrameVar = new THREE.MeshLambertMaterial({ color: 0x2a1a0a });

    const fL = new THREE.Mesh(new THREE.BoxGeometry(0.1, doorH + 0.3, 0.14), mFrameVar);
    fL.position.set(-doorW / 2 - 0.08, 0, 0);
    g.add(fL);

    const fR = new THREE.Mesh(new THREE.BoxGeometry(0.1, doorH + 0.3, 0.14), mFrameVar);
    fR.position.set(doorW / 2 + 0.08, 0, 0);
    g.add(fR);

    const fT = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.36, 0.16, 0.14), mFrameVar);
    fT.position.set(0, doorH / 2 + 0.15, 0);
    g.add(fT);

    // Battant
    const leaf = new THREE.Mesh(
      new THREE.BoxGeometry(doorW, doorH, thick),
      new THREE.MeshLambertMaterial({ color: doorColor })
    );
    g.add(leaf);

    // Panneaux
    const mPanelVar = new THREE.MeshLambertMaterial({ color: 0x3a2a1a });
    [0.55, -0.1, -0.75].forEach(function(py) {
      const pane = new THREE.Mesh(new THREE.BoxGeometry(doorW * 0.62, 0.5, 0.04), mPanelVar);
      pane.position.set(0, py, thick / 2 + 0.01);
      g.add(pane);
    });

    // Poignée
    const handle = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), mGold);
    handle.position.set(doorW / 2 - 0.18, -0.15, thick / 2 + 0.06);
    g.add(handle);

    const hb = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.1, 8), mGold);
    hb.rotation.x = Math.PI / 2;
    hb.position.set(doorW / 2 - 0.18, -0.15, thick / 2 + 0.02);
    g.add(hb);

    root.add(g);
  }

  // z = -7.5, -2.5, 2.5, 7.5 — alternance gauche / droite
  const doorPositions = [
    { z: DZ, facingRight: false, color: 0x8a4a2a },
    { z: -2.5, facingRight: true,  color: 0x6a3a5a },
    { z: 2.5,  facingRight: false, color: 0x5a5a3a },
    { z: 7.5,  facingRight: true,  color: 0x7a4a4a }
  ];
  // opts.skipDoors = [-2.5] : ne dessine pas la porte décorative à ces z
  // (la salle de bain construit sa propre porte interactive à cet endroit)
  const skip = opts.skipDoors || [];
  doorPositions.forEach(function(d) {
    if (skip.indexOf(d.z) !== -1 || blank.indexOf(d.z) !== -1) return;
    makeDoor(d.z, d.facingRight, d.color);
  });

  // ==========================================
  // 6 CADRES PHOTO (entre les portes)
  // images/corridor1.png ... images/corridor6.png
  // ==========================================

  const FRAME_IMAGES = [];

  function generateFallbackTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 256, 256);
    grad.addColorStop(0, '#8a7a5a');
    grad.addColorStop(1, '#5a4a2a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#d4a840';
    ctx.lineWidth = 12;
    ctx.strokeRect(20, 20, 216, 216);
    return new THREE.CanvasTexture(c);
  }

  function photoMaterial(tex) {
    return new THREE.MeshLambertMaterial({
      map: tex,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    });
  }

  function makePictureFrame(z, facingRight, imageIndex) {

    const frameW = 0.8;
    const frameH = 1.0;
    const borderW = 0.02;
    const depth = 0.12;

    const group = new THREE.Group();
    const wallX = facingRight ? HALL_W / 2 - 0.02 : -HALL_W / 2 + 0.02;
    const offsetX = facingRight ? -0.1 : 0.1;
    group.position.set(wallX + offsetX, 1.7, z);
    group.rotation.y = facingRight ? -Math.PI / 2 : Math.PI / 2;

    // Image
    const imageMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(frameW - borderW * 2.4, frameH - borderW * 2.4),
      photoMaterial(generateFallbackTexture())
    );
    imageMesh.position.set(0, 0, depth * 0.2);
    group.add(imageMesh);

    // Chargement : .png, puis .jpg, puis .webp
    const base = 'images/corridor' + imageIndex;
    const exts = ['.jpg'];   // tes images sont des .jpg : plus d'essais .png/.webp (ils faisaient des 404 dans la console)
    FRAME_IMAGES.push(base + '.jpg');

    function tryLoad(i) {
      if (i >= exts.length) {
        console.warn('Image introuvable pour le cadre ' + imageIndex + ' (' + base + '.png)');
        return;
      }
      new THREE.TextureLoader().load(
        base + exts[i],
        function(tex) {
          tex.encoding = THREE.sRGBEncoding;
          imageMesh.material = photoMaterial(tex);
        },
        undefined,
        function() { tryLoad(i + 1); }
      );
    }
    tryLoad(0);

    // Bordure du cadre
    const top = new THREE.Mesh(new THREE.BoxGeometry(frameW + 0.04, borderW, depth * 0.8), mFrameGold);
    top.position.set(0, frameH / 2 - borderW / 2, 0);
    group.add(top);

    const bot = new THREE.Mesh(new THREE.BoxGeometry(frameW + 0.04, borderW, depth * 0.8), mFrameGold);
    bot.position.set(0, -frameH / 2 + borderW / 2, 0);
    group.add(bot);

    const left = new THREE.Mesh(new THREE.BoxGeometry(borderW, frameH - borderW * 2, depth * 0.8), mFrameGold);
    left.position.set(-frameW / 2 + borderW / 2, 0, 0);
    group.add(left);

    const right = new THREE.Mesh(new THREE.BoxGeometry(borderW, frameH - borderW * 2, depth * 0.8), mFrameGold);
    right.position.set(frameW / 2 - borderW / 2, 0, 0);
    group.add(right);

    root.add(group);
  }

  // 2 cadres dans chaque intervalle entre les portes
  const framePositions = (HALL_LEN === 26) ? [
    { z: -7.5 + 5 / 3,  facingRight: false, idx: 1 },
    { z: -7.5 + 10 / 3, facingRight: true,  idx: 2 },
    { z: -2.5 + 5 / 3,  facingRight: false, idx: 3 },
    { z: -2.5 + 10 / 3, facingRight: true,  idx: 4 },
    { z: 2.5 + 5 / 3,   facingRight: false, idx: 5 },
    { z: 2.5 + 10 / 3,  facingRight: true,  idx: 6 }
  ] : [
    // couloir raccourci (13 m, portes face à face à z = DZ) : les 6 cadres sont répartis, 3 par mur, hors des portes
    { z: DZ - 2.0,       facingRight: false, idx: 1 },
    { z: DZ - 2.0,       facingRight: true,  idx: 2 },
    { z: DZ + 2.4,       facingRight: false, idx: 3 },
    { z: DZ + 4.2,       facingRight: true,  idx: 4 },
    { z: DZ + 6.0,       facingRight: false, idx: 5 },
    { z: DZ + 7.6,       facingRight: true,  idx: 6 }
  ];
  framePositions.forEach(function(f) {
    if (Math.abs(f.z) > Z_NEAR - 0.5) return;                                              // pas de cadre hors du couloir (couloir raccourci)
    if (skip.some(function(sz) { return Math.abs(sz - f.z) < 1.3; })) return;              // ni devant une porte
    makePictureFrame(f.z, f.facingRight, f.idx);
  });

  // ==========================================
  // FOND DU COULOIR
  // ==========================================
  // L'ascenseur (elevator.js) construit lui-même le mur du fond avec sa porte.
  // Mur plein seulement en mode autonome.
  if (opts.farWall !== false) {
    if (opts.farGap) {
      // Mur du fond percé d'un passage central (porte de la salle ascenseur, construite par liftroom.js)
      const fw = (HALL_W - GAP_W) / 2;
      plane(fw, WALL_H, mWall, -(GAP_W / 2 + fw / 2), WALL_H / 2, Z_FAR, 0, 0);
      plane(fw, WALL_H, mWall, (GAP_W / 2 + fw / 2), WALL_H / 2, Z_FAR, 0, 0);
      plane(GAP_W, WALL_H - GAP_H, mWall, 0, GAP_H + (WALL_H - GAP_H) / 2, Z_FAR, 0, 0);
    } else {
      plane(HALL_W, WALL_H, mWall, 0, WALL_H / 2, Z_FAR, 0, 0);
    }
  }

  // ==========================================
  // COLLISIONS (si le monde fournit physics)
  // ==========================================
  if (opts.physics) {
    const lvl = (opts.level === undefined) ? 6 : opts.level;
    const zN = opts.nearZ || 0;
    const zF = zN - HALL_LEN;
    // colliders latéraux découpés aux passages (z monde = z local + z du groupe)
    function collSide(x0, x1, gaps) {
      let cz0 = zF - 0.6;
      gaps.forEach(function(gz) {
        const wz = root.position.z + gz;
        opts.physics.add({ x0: x0, x1: x1, z0: cz0, z1: wz - GAP_W / 2, level: lvl });
        cz0 = wz + GAP_W / 2;
      });
      opts.physics.add({ x0: x0, x1: x1, z0: cz0, z1: zN, level: lvl });
    }
    collSide(-HALL_W / 2 - 0.6, -HALL_W / 2, gapsLeft);
    collSide(HALL_W / 2, HALL_W / 2 + 0.6, gapsRight);
    // Mur du fond (plein) : on ne le traverse pas
    if (opts.farWall !== false) {
      if (opts.farGap) {
        opts.physics.add({ x0: -HALL_W / 2 - 0.6, x1: -GAP_W / 2, z0: zF - 0.6, z1: zF, level: lvl });
        opts.physics.add({ x0: GAP_W / 2, x1: HALL_W / 2 + 0.6, z0: zF - 0.6, z1: zF, level: lvl });
      } else {
        opts.physics.add({ x0: -HALL_W / 2 - 0.6, x1: HALL_W / 2 + 0.6, z0: zF - 0.6, z1: zF, level: lvl });
      }
    }
  }

  // ==========================================
  // LAMPES DE PLAFOND
  // ==========================================

  const LAMP_ZS = (HALL_LEN === 26) ? [-9, 0, 9] : [-HALL_LEN / 4, HALL_LEN / 4];
  for (let li = 0; li < LAMP_ZS.length; li++) {
    const z = LAMP_ZS[li];
    const pl = new THREE.PointLight(0xffd8b0, 0.5, 10);
    pl.position.set(0, WALL_H - 0.4, z);
    root.add(pl);

    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffe0b0 })
    );
    bulb.position.set(0, WALL_H - 0.35, z);
    root.add(bulb);
  }

  return {
    root: root,
    wallMaterial: mWall,
    imageNames: FRAME_IMAGES,
    update: function(dt, time) {}
  };
}

// ==========================================
// MODE AUTONOME : world_base.html?world=corridor.js
// ==========================================

export function buildCorridorWorld(scene, opts) {

  const corridor = buildCorridor(scene, { nearZ: 13, closeNearWall: true });

  if (opts && opts.camera) {
    opts.camera.position.set(0, 1.7, 11);
  }

  return corridor;
}


// ######################################################################
// SALLE DE BAIN (ex bathroom.js)
// ######################################################################

// ==========================================
// SALLE DE BAIN (bathroom.js) v3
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
  window.Illusion = window.Illusion || {};
  const BT = window.Illusion;
  if (typeof BT.bathDoorOpen !== 'boolean') BT.bathDoorOpen = false;
  if (typeof BT.hateDoorShown !== 'boolean') BT.hateDoorShown = false;
  if (typeof BT.hateDoorOpen !== 'boolean') BT.hateDoorOpen = false;
  if (typeof BT.mirrorBroken !== 'boolean') BT.mirrorBroken = false;
  if (typeof BT.mirrorStage !== 'number') BT.mirrorStage = BT.mirrorBroken ? 3 : 0;   // 0 intact, 1 fissuré, 2 très fissuré + sang, 3 brisé (mécanisme visible)
  BT.getState = function() {
    return { bathDoorOpen: !!BT.bathDoorOpen, hateDoorShown: !!BT.hateDoorOpen, hateDoorOpen: !!BT.hateDoorOpen, mirrorBroken: !!BT.mirrorBroken, mirrorStage: BT.mirrorStage, mirrorDmg: BT.mirrorDmg || null };
  };
  BT.setState = function(st) {
    if (st) {                                       // porte secrète coulissante : ouverte ou fermée (plus de porte « cachée / montrée »)
      BT.hateDoorOpen = !!st.hateDoorOpen;
      BT.mirrorStage = (typeof st.mirrorStage === 'number') ? st.mirrorStage : (st.mirrorBroken ? 3 : 0);
      if (BT.hateDoorOpen) BT.mirrorStage = 3;                  // porte ouverte = le miroir a forcément été brisé
      BT.mirrorBroken = BT.mirrorStage >= 3;
      if (st.mirrorDmg) BT.mirrorDmg = st.mirrorDmg;
      hateT = BT.hateDoorOpen ? 1 : 0;
      applyHateDoor();
      applyMirrorBroken();
    }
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
    function pool(wx, wz, rad) {
      const p = toC(wx, wz);
      const gr = g.createRadialGradient(p[0], p[1], 0, p[0], p[1], rad);
      gr.addColorStop(0, 'rgba(58,4,8,0.85)');
      gr.addColorStop(0.7, 'rgba(70,8,10,0.6)');
      gr.addColorStop(1, 'rgba(70,8,10,0)');
      g.fillStyle = gr; g.fillRect(p[0] - rad, p[1] - rad, rad * 2, rad * 2);
    }
    // INDICE : traînée de sang qui part de la baignoire et mène au pied du mur de la porte secrète (comme si on avait traîné quelque chose)
    (function() {
      const q0 = toC(tubX + 0.55, tubZ + TW / 2 + 0.3);      // devant la baignoire
      const qc = toC(X0 + 5.5, DZ + 0.45);                   // courbe douce au milieu de la pièce
      const q1 = toC(X0 + 4.9, Z1 - 0.3);                    // pied du mur, en face de la porte secrète (X0 + 4.9 = HX, défini plus bas)
      const r2 = rng(907);
      for (let i = 0; i <= 90; i++) {
        const t = i / 90, k = 1 - t;
        const x = k * k * q0[0] + 2 * k * t * qc[0] + t * t * q1[0];
        const y = k * k * q0[1] + 2 * k * t * qc[1] + t * t * q1[1];
        const tx = 2 * k * (qc[0] - q0[0]) + 2 * t * (q1[0] - qc[0]);
        const ty = 2 * k * (qc[1] - q0[1]) + 2 * t * (q1[1] - qc[1]);
        const len = Math.hypot(tx, ty) || 1, nx = -ty / len, ny = tx / len;
        g.fillStyle = 'rgba(62,5,8,' + (0.26 + r2() * 0.14) + ')';                       // large frottement
        g.beginPath(); g.ellipse(x + (r2() - 0.5) * 4, y + (r2() - 0.5) * 4, 15 + r2() * 6, 8 + r2() * 4, Math.atan2(ty, tx), 0, 6.283); g.fill();
        if (i % 2 === 0) {                                                               // deux sillons (talons traînés)
          [-1, 1].forEach(function(s) {
            g.fillStyle = 'rgba(46,3,6,0.6)';
            g.beginPath(); g.arc(x + nx * s * 13 + (r2() - 0.5) * 3, y + ny * s * 13 + (r2() - 0.5) * 3, 2.2 + r2() * 2.2, 0, 6.283); g.fill();
          });
        }
        if (r2() < 0.18) {                                                               // gouttes sur le côté
          g.fillStyle = 'rgba(58,4,7,0.8)';
          g.beginPath(); g.arc(x + nx * (18 + r2() * 14) * (r2() < 0.5 ? -1 : 1), y + ny * (18 + r2() * 14), 1.5 + r2() * 3, 0, 6.283); g.fill();
        }
      }
      pool(X0 + 4.9, Z1 - 0.3, 55);                                                      // flaque au pied du mur
    })();
    // sous la douche, devant la baignoire : le sang est tombé du bord
    pool(tubX + 0.6, tubZ + TW / 2 + 0.3, 100);
    pool(tubX - 0.4, tubZ + TW / 2 + 0.35, 70);
    // gouttes qui ont coulé du bord de la baignoire
    for (let i = 0; i < 26; i++) {
      const p = toC(tubX - 0.9 + r() * 1.8, tubZ + TW / 2 + 0.1 + r() * 0.6);
      g.fillStyle = 'rgba(60,5,8,' + (0.5 + r() * 0.4) + ')';
      g.beginPath(); g.ellipse(p[0], p[1], 2 + r() * 6, 2 + r() * 8, 0, 0, 6.283); g.fill();
    }
    for (let i = 0; i < 120; i++) {
      const cx = tubX;
      const cz = tubZ + TW / 2 + 0.3;
      const p = toC(cx + (r() - 0.5) * 3.2, cz + (r() - 0.5) * 2.2);
      g.fillStyle = 'rgba(60,5,8,' + (0.4 + r() * 0.5) + ')';
      g.beginPath(); g.arc(p[0], p[1], 1.5 + r() * 5, 0, 6.283); g.fill();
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

  plane(D, H, wallMat(D, H, 0.13), X1 - 0.02, H / 2, DZ, 0, -Math.PI / 2);   // -0.02 : décalé du plan de la façade (x = 13), sinon le gris de la façade passe devant le carrelage
  plane(W, H, wallMat(W, H, 0.31), X0 + W / 2, H / 2, Z0, 0, 0);
  // Mur côté toilettes : découpé autour de la porte SECRÈTE. Le bouchon (hatePlug) est la continuité exacte du mur.
  const HX = X0 + 4.9;                              // centre de la porte secrète (à côté du lavabo / miroir, pour la voir s'ouvrir)
  const HW0 = HX - DOOR_W / 2, HW1 = HX + DOOR_W / 2;
  const z1Mat = wallMat(W, H, 0.57);
  function z1Piece(x0, x1, y0, y1) {
    const g = new THREE.PlaneGeometry(x1 - x0, y1 - y0);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, (X1 - x1) / W + uv.getX(i) * (x1 - x0) / W, y0 / H + uv.getY(i) * (y1 - y0) / H);
    }
    const m = new THREE.Mesh(g, z1Mat);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, Z1);
    m.rotation.y = Math.PI;
    root.add(m);
    return m;
  }
  z1Piece(X0, HW0, 0, H);
  z1Piece(HW1, X1, 0, H);
  z1Piece(HW0, HW1, DOOR_H, H);
  const hatePlug = z1Piece(HW0, HW1, 0, DOOR_H);
  const sideW = (D - DOOR_W) / 2;
  plane(sideW, H, wallMat(sideW, H, 0.7), X0 + 0.01, H / 2, Z0 + sideW / 2, 0, Math.PI / 2);
  plane(sideW, H, wallMat(sideW, H, 0.2), X0 + 0.01, H / 2, Z1 - sideW / 2, 0, Math.PI / 2);
  plane(DOOR_W, H - DOOR_H, wallMat(DOOR_W, H - DOOR_H, 0.4, 1 - (H - DOOR_H) / 3.6),
    X0 + 0.01, DOOR_H + (H - DOOR_H) / 2, DZ, 0, Math.PI / 2);

  box(W, 0.16, 0.05, mTeal, X0 + W / 2, 0.08, Z0 + 0.03);
  box(HW0 - X0, 0.16, 0.05, mTeal, (X0 + HW0) / 2, 0.08, Z1 - 0.03);
  box(X1 - HW1, 0.16, 0.05, mTeal, (HW1 + X1) / 2, 0.08, Z1 - 0.03);
  const hateBase = box(DOOR_W, 0.16, 0.05, mTeal, HX, 0.08, Z1 - 0.03);
  box(0.05, 0.16, D, mTeal, X1 - 0.03, 0.08, DZ);
  box(0.05, 0.16, sideW, mTeal, X0 + 0.03, 0.08, Z0 + sideW / 2);
  box(0.05, 0.16, sideW, mTeal, X0 + 0.03, 0.08, Z1 - sideW / 2);

  // ==========================================
  // PORTE (pivote, état gardé)
  // ==========================================

  // Vieille porte à lames verticales (lambris), vert sauge passé et usé, bouton en porcelaine jaunie,
  // entrée de serrure en laiton bruni. Mat, sans brillance. Cadre affleurant : rien ne dépasse.
  const frameMat = new THREE.MeshLambertMaterial({ color: 0x45413a });
  const BFW = 0.06, BFD = 0.12;
  box(BFD, DOOR_H, BFW, frameMat, DX, DOOR_H / 2, DZ - DOOR_W / 2 - BFW / 2);
  box(BFD, DOOR_H, BFW, frameMat, DX, DOOR_H / 2, DZ + DOOR_W / 2 + BFW / 2);
  box(BFD, BFW, DOOR_W + 2 * BFW, frameMat, DX, DOOR_H + BFW / 2, DZ);

  const plankCanvas = mkCanvas(256, 256);
  (function(ctx) {
    const r = rng(77);
    ctx.fillStyle = '#5b6457'; ctx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 2) { ctx.fillStyle = 'rgba(0,0,0,' + (0.02 + r() * 0.04) + ')'; ctx.fillRect(x, 0, 1, 256); }
    for (let x = 0; x < 256; x += 32) {                    // joints des lames
      ctx.fillStyle = 'rgba(10,8,6,0.45)'; ctx.fillRect(x, 0, 2, 256);
      ctx.fillStyle = 'rgba(255,255,240,0.05)'; ctx.fillRect(x + 2, 0, 1, 256);
    }
    for (let i = 0; i < 16; i++) { ctx.fillStyle = 'rgba(110,95,70,0.3)'; ctx.fillRect(r() * 256, r() * 256, 1 + r() * 4, 1 + r() * 3); }
    const g = ctx.createLinearGradient(0, 170, 0, 256);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(20,14,8,0.45)');
    ctx.fillStyle = g; ctx.fillRect(0, 170, 256, 86);
  })(plankCanvas.getContext('2d'));

  const doorPivot = new THREE.Group();
  doorPivot.position.set(DX, 0.02, DZ - DOOR_W / 2);   // charnière côté -z, poignée côté +z
  root.add(doorPivot);
  function doorPart(mesh, x, y, z) { mesh.position.set(x, y, z); mesh.userData.kind = 'door'; doorPivot.add(mesh); return mesh; }
  doorPart(new THREE.Mesh(new THREE.BoxGeometry(0.05, DOOR_H - 0.03, DOOR_W - 0.01),
    new THREE.MeshLambertMaterial({ map: tex(plankCanvas) })), 0, (DOOR_H - 0.03) / 2, DOOR_W / 2);
  const mOldBrassB = new THREE.MeshLambertMaterial({ color: 0x6e5a34 });
  const mPorcB = new THREE.MeshLambertMaterial({ color: 0xc9c1ae });
  [-1, 1].forEach(function(sx) {
    doorPart(new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.18, 1.1), mOldBrassB), sx * 0.028, 0.13, DOOR_W / 2);   // plaque de propreté en laiton bruni, en bas
    const rose = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.01, 14), mOldBrassB);
    rose.rotation.z = Math.PI / 2; doorPart(rose, sx * 0.03, DOOR_H / 2 - 0.15, DOOR_W - 0.16);
    doorPart(new THREE.Mesh(new THREE.SphereGeometry(0.035, 14, 10), mPorcB), sx * 0.07, DOOR_H / 2 - 0.15, DOOR_W - 0.16);
    doorPart(new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.05, 0.03), mOldBrassB), sx * 0.028, DOOR_H / 2 - 0.27, DOOR_W - 0.16);   // entrée de serrure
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
  // PIÈCE SECRÈTE (vide pour l'instant) + SA PORTE
  // ==========================================

  const HATE_D = (o.hateDepth === undefined) ? 6 : o.hateDepth;   // longueur de la pièce cible (au-delà du mur Z1) ; apartment.js la fait aller jusqu'à la chambre
  const HZ0 = Z1 + 0.02, HZ1 = Z1 + HATE_D;
  // murs : vieux plâtre sombre, taches d'humidité, coulures, bande basse noircie (plus de gris uni)
  const hateWallCanvas = (function() {
    const sz = 512, c = mkCanvas(sz, sz), g = c.getContext('2d'), r = rng(88);
    g.fillStyle = '#6a5d56'; g.fillRect(0, 0, sz, sz);
    for (let i = 0; i < 420; i++) {
      g.fillStyle = 'rgba(' + (r() < 0.5 ? '30,24,22' : '125,112,100') + ',' + (0.03 + r() * 0.07) + ')';
      g.fillRect(r() * sz, r() * sz, 2 + r() * 22, 2 + r() * 22);
    }
    for (let i = 0; i < 16; i++) {
      const x = r() * sz, y = r() * sz * 0.8, rad = 30 + r() * 90;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, 'rgba(34,26,18,' + (0.18 + r() * 0.22) + ')'); gr.addColorStop(1, 'rgba(34,26,18,0)');
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 12; i++) {
      const x = r() * sz, len = 80 + r() * 260, w = 4 + r() * 10;
      const gr = g.createLinearGradient(0, 0, 0, len);
      gr.addColorStop(0, 'rgba(30,22,16,0.32)'); gr.addColorStop(1, 'rgba(30,22,16,0)');
      g.fillStyle = gr; g.fillRect(x, 0, w, len);
    }
    const band = g.createLinearGradient(0, sz * 0.62, 0, sz);                       // le bas du mur est noirci (canvas bas = pied du mur)
    band.addColorStop(0, 'rgba(12,9,8,0)'); band.addColorStop(1, 'rgba(12,9,8,0.7)');
    g.fillStyle = band; g.fillRect(0, sz * 0.62, sz, sz * 0.38);
    g.strokeStyle = 'rgba(14,10,8,0.7)'; g.lineWidth = 1.4;
    for (let i = 0; i < 7; i++) {
      let x = r() * sz, y = r() * sz * 0.7; g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 8; k++) { x += (r() - 0.5) * 34; y += 12 + r() * 30; g.lineTo(x, y); }
      g.stroke();
    }
    return c;
  })();
  function hw(len, h, u0, y0) {
    return new THREE.MeshLambertMaterial({ map: tex(hateWallCanvas, Math.max(0.2, len / 3.6), Math.max(0.1, h / 3.6), (u0 || 0) / 3.6, (y0 || 0) / 3.6), color: 0xffffff });
  }
  const mHateCeil = new THREE.MeshLambertMaterial({ color: 0x332c2c });
  const HL = X1 - X0 - 0.06, HCX = X0 + 0.06 + HL / 2, HCZ = (HZ0 + HZ1) / 2, HD = HZ1 - HZ0;
  // sol : vieux parquet sombre, planches inégales, clous, crasse et taches de sang séché (plus de couleur unie)
  const hateFloorCanvas = (function() {
    const sz = 512, c = mkCanvas(sz, sz), g = c.getContext('2d'), r = rng(404);
    const rows = 8, ph = sz / rows;
    g.fillStyle = '#1c1514'; g.fillRect(0, 0, sz, sz);
    for (let row = 0; row < rows; row++) {
      let x = -r() * 200;
      while (x < sz) {
        const len = 150 + r() * 230, L = 22 + Math.floor(r() * 16);
        g.fillStyle = 'rgb(' + (L + 16) + ',' + (L + 7) + ',' + (L + 3) + ')';
        g.fillRect(x, row * ph, len, ph);
        for (let i = 0; i < 16; i++) {                                           // veines du bois
          const gy = row * ph + 3 + r() * (ph - 6);
          g.strokeStyle = 'rgba(8,5,4,' + (0.12 + r() * 0.26) + ')'; g.lineWidth = 0.8 + r();
          g.beginPath(); g.moveTo(x + r() * 10, gy);
          g.bezierCurveTo(x + len * 0.3, gy + (r() - 0.5) * 5, x + len * 0.7, gy + (r() - 0.5) * 5, x + len - r() * 10, gy + (r() - 0.5) * 3);
          g.stroke();
        }
        g.fillStyle = 'rgba(4,2,2,0.95)'; g.fillRect(x, row * ph, 2.5, ph);       // joint entre deux planches
        g.fillStyle = 'rgba(90,76,64,0.55)';                                        // têtes de clous
        g.fillRect(x + 7, row * ph + 7, 2.5, 2.5); g.fillRect(x + 7, row * ph + ph - 10, 2.5, 2.5);
        x += len;
      }
      g.fillStyle = 'rgba(4,2,2,0.95)'; g.fillRect(0, row * ph, sz, 2.5);          // joint entre deux rangées
    }
    for (let i = 0; i < 18; i++) {                                                // crasse et humidité
      const x = r() * sz, y = r() * sz, rad = 25 + r() * 80;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, 'rgba(8,6,5,' + (0.25 + r() * 0.3) + ')'); gr.addColorStop(1, 'rgba(8,6,5,0)');
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 5; i++) {                                                 // sang séché
      const x = r() * sz, y = r() * sz, rad = 14 + r() * 36;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, 'rgba(78,10,10,0.8)'); gr.addColorStop(0.6, 'rgba(56,8,8,0.5)'); gr.addColorStop(1, 'rgba(56,8,8,0)');
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    g.strokeStyle = 'rgba(6,4,3,0.7)'; g.lineWidth = 1.2;                         // fissures
    for (let i = 0; i < 8; i++) {
      let x = r() * sz, y = r() * sz; g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += 10 + r() * 22; y += (r() - 0.5) * 12; g.lineTo(x, y); }
      g.stroke();
    }
    return c;
  })();
  const mHateFloor = new THREE.MeshLambertMaterial({ map: tex(hateFloorCanvas, HL / 3.2, HD / 3.2), color: 0xffffff });
  plane(HL, HD, mHateFloor, HCX, 0.0, HCZ, -Math.PI / 2, 0);
  plane(HL, HD, mHateCeil, HCX, H, HCZ, Math.PI / 2, 0);

  // mur extérieur (côté +x) : grande FENÊTRE HAUTE à barreaux de fer (z = HCZ ± 1,3 ; y de 1,9 m à 3,25 m : rien en bas)
  const sW = HW('secret'), WIN_Z0 = sW.z - sW.halfW, WIN_Z1 = sW.z + sW.halfW, WIN_Y0 = sW.y0, WIN_Y1 = sW.y1;   // meme fenetre que la facade (HOUSE_WINDOWS)
  function hwX(z0, z1, y0, y1) { plane(z1 - z0, y1 - y0, hw(z1 - z0, y1 - y0, z0, y0), X1 - 0.02, (y0 + y1) / 2, (z0 + z1) / 2, 0, -Math.PI / 2); }
  if (WIN_Z0 < HZ0 || WIN_Z1 > HZ1) console.warn('[maison] la fenetre « secret » (HOUSE_WINDOWS) sort de la piece (z ' + HZ0.toFixed(2) + ' -> ' + HZ1.toFixed(2) + ') : ajuste son z');
  hwX(HZ0, WIN_Z0, 0, H); hwX(WIN_Z1, HZ1, 0, H);
  hwX(WIN_Z0, WIN_Z1, 0, WIN_Y0); hwX(WIN_Z0, WIN_Z1, WIN_Y1, H);
  const mBars = new THREE.MeshStandardMaterial({ color: 0x1a1b1d, roughness: 0.55, metalness: 0.75 });
  const BAR_X = X1 + 0.08;                                                              // au milieu de l'épaisseur du mur de briques (exterieur.js : x 13,05 -> 13,17)
  const WIN_W = WIN_Z1 - WIN_Z0, WIN_CZ = (WIN_Z0 + WIN_Z1) / 2;
  box(0.16, 0.08, WIN_W + 0.16, mBars, BAR_X, WIN_Y1 + 0.04, WIN_CZ);                    // cadre : haut, appui, deux montants
  box(0.16, 0.08, WIN_W + 0.16, mBars, BAR_X, WIN_Y0 - 0.04, WIN_CZ);
  box(0.16, WIN_Y1 - WIN_Y0, 0.08, mBars, BAR_X, (WIN_Y0 + WIN_Y1) / 2, WIN_Z0 - 0.04);
  box(0.16, WIN_Y1 - WIN_Y0, 0.08, mBars, BAR_X, (WIN_Y0 + WIN_Y1) / 2, WIN_Z1 + 0.04);
  const NBARS = Math.round(WIN_W / 0.16);
  for (let i = 1; i < NBARS; i++) cyl(0.014, 0.014, WIN_Y1 - WIN_Y0, 8, mBars, BAR_X, (WIN_Y0 + WIN_Y1) / 2, WIN_Z0 + WIN_W * i / NBARS);
  box(0.04, 0.035, WIN_W, mBars, BAR_X - 0.02, WIN_Y0 + (WIN_Y1 - WIN_Y0) * 0.33, WIN_CZ);   // deux traverses
  box(0.04, 0.035, WIN_W, mBars, BAR_X - 0.02, WIN_Y0 + (WIN_Y1 - WIN_Y0) * 0.72, WIN_CZ);
  box(0.12, 0.05, WIN_W + 0.2, mBars, X1 - 0.06, WIN_Y0 - 0.075, WIN_CZ);               // appui intérieur
  const moonLight = new THREE.PointLight(0x86a2dc, 0, 6.5, 2);                          // clair de lune froid : ne s'allume que dans la pièce (comme hateLight)
  moonLight.position.set(X1 - 0.5, 3.0, WIN_CZ);
  root.add(moonLight);

  plane(HD, H, hw(HD, H, 0, 0), X0 + 0.06, H / 2, HCZ, 0, Math.PI / 2);
  plane(HL, H, hw(HL, H, 0, 0), HCX, H / 2, HZ1, 0, Math.PI);
  plane(HW0 - X0 - 0.06, H, hw(HW0 - X0 - 0.06, H, 0, 0), (X0 + 0.06 + HW0) / 2, H / 2, HZ0, 0, 0);
  plane(X1 - HW1, H, hw(X1 - HW1, H, 0, 0), (HW1 + X1) / 2, H / 2, HZ0, 0, 0);
  plane(DOOR_W, H - DOOR_H, hw(DOOR_W, H - DOOR_H, 0, DOOR_H), HX, DOOR_H + (H - DOOR_H) / 2, HZ0, 0, 0);
  const hateBackPlug = plane(DOOR_W, DOOR_H, hw(DOOR_W, DOOR_H, 0, 0), HX, DOOR_H / 2, HZ0, 0, 0);

  const hateLight = new THREE.PointLight(0xffc9a0, 0, 14, 2);
  hateLight.position.set(HX, H - 0.5, HCZ);
  hateLight.userData.spillIntensity = 1.4;   // idem pour la fenetre a barreaux de la piece secrete
  root.add(hateLight);

  // PORTE SECRÈTE COULISSANTE : un morceau du mur de carrelage (hatePlug) recule, puis glisse sur le côté, comme dans les films.
  // Aucune porte visible : tant que l'engrenage du miroir n'a pas été tourné, ce n'est qu'un mur.
  const hatePanel = new THREE.Group();
  root.add(hatePanel);
  hatePanel.add(hatePlug);
  hatePanel.add(hateBase);
  box(DOOR_W - 0.02, DOOR_H - 0.02, 0.12, mDark, HX, DOOR_H / 2, Z1 + 0.07, hatePanel);   // épaisseur du panneau (dos sombre)

  let hateT = BT.hateDoorOpen ? 1 : 0;
  function applyHateDoor() {
    const e = hateT * hateT * (3 - 2 * hateT);
    hatePanel.position.z = Math.min(1, e / 0.3) * 0.16;                  // 1re phase : le carreau recule dans le mur
    hatePanel.position.x = Math.max(0, (e - 0.3) / 0.7) * (DOOR_W + 0.1);   // 2e phase : il glisse sur le côté
    hateBackPlug.visible = hateT < 0.001;
  }
  applyHateDoor();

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
  const waterMat = new THREE.MeshStandardMaterial({            // eau normale (claire, légèrement bleutée) : lavabo et baignoire
    color: 0xa9cddb, emissive: 0x0b1a20, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.6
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


  // jet d'eau normale + goutte qui tombe de la pomme
  const streamMat = new THREE.MeshBasicMaterial({ color: 0xe4f2f8, transparent: true, opacity: 0.7 });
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
  toilet.position.set(X1, 0, DZ);         // toilettes au mur du fond, au centre
  toilet.rotation.y = Math.PI / 2;        // la cuvette avance vers la pièce (-x)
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

  const XS = X0 + 3.0;                         // position du lavabo + miroir le long du mur z = Z1 (ancienne place des toilettes)
  const sinkN0 = root.children.length;         // tout ce qui est ajouté à partir d'ici (lavabo, miroir, mécanisme, néon) est déplacé en bloc plus bas
  const sinkX = X1 - 0.34;
  cyl(0.08, 0.1, 0.8, 12, mPorc, sinkX, 0.4, DZ);
  const sinkBasin = cyl(0.38, 0.22, 0.16, 22, mPorc, sinkX, 0.88, DZ);
  box(0.05, 0.2, 0.95, mPorc, X1 - 0.03, 1.08, DZ);

  // robinet : bec courbé + deux manettes (cliquables)
  const sinkParts = [];
  function sinkPart(mesh) { mesh.userData.kind = 'sinktap'; sinkParts.push(mesh); return mesh; }
  sinkPart(sinkBasin);                           // un clic sur la cuvette ouvre / ferme aussi l'eau
  sinkPart(box(0.28, 0.035, 0.035, mChrome, X1 - 0.19, 1.16, DZ));
  sinkPart(cyl(0.018, 0.018, 0.1, 8, mChrome, X1 - 0.33, 1.11, DZ));
  sinkPart(box(0.06, 0.07, 0.07, mChrome, X1 - 0.07, 1.14, DZ));
  [-1, 1].forEach(function(s) {
    sinkPart(cyl(0.012, 0.012, 0.07, 8, mChrome, X1 - 0.09, 1.1, DZ + s * 0.2));
    const k = sinkPart(cyl(0.016, 0.016, 0.1, 8, mChrome, X1 - 0.09, 1.17, DZ + s * 0.2));
    k.rotation.x = Math.PI / 2;
  });
  // cuvette creusee : bord arrondi + fond ombre (degrade) + bonde chromee + trop-plein.
  // Avant : le dessus de la cuvette etait un disque plat d'une seule couleur, donc meme avec de l'eau on ne voyait pas que c'etait un bassin.
  const basinTex = (function() {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 3, 64, 64, 64);
    gr.addColorStop(0.00, '#4d493c');   // fond de la cuvette : sombre
    gr.addColorStop(0.30, '#716c5a');
    gr.addColorStop(0.65, '#a39c82');
    gr.addColorStop(0.90, '#c4bd9f');
    gr.addColorStop(1.00, '#cfc8ac');   // pres du bord : couleur de la porcelaine
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = 'rgba(40,34,24,0.35)'; g.lineWidth = 2;     // fine ligne d'ombre sous le bord
    g.beginPath(); g.arc(64, 64, 58, 0, 6.283); g.stroke();
    return new THREE.CanvasTexture(c);
  })();
  const basinIn = new THREE.Mesh(new THREE.CircleGeometry(0.34, 32), new THREE.MeshLambertMaterial({ map: basinTex, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  basinIn.rotation.x = -Math.PI / 2;
  basinIn.position.set(sinkX, 0.9625, DZ);
  root.add(basinIn);
  const basinRim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.03, 8, 34), mPorc);   // bord arrondi, un peu plus clair
  basinRim.rotation.x = Math.PI / 2;
  basinRim.position.set(sinkX, 0.963, DZ);
  root.add(basinRim);
  cyl(0.04, 0.04, 0.012, 14, mChrome, sinkX, 0.968, DZ);                   // bonde
  cyl(0.022, 0.022, 0.014, 10, mDark, sinkX, 0.9695, DZ);                  // trou de la bonde
  sph(0.012, mDark, sinkX - 0.24, 0.972, DZ, root, 1, 0.5, 1);            // trop-plein

  // eau du lavabo
  const SINK_MIN = 0.972, SINK_MAX = 0.992;      // l'eau monte AU-DESSUS du dessus de la cuvette (0.96) : avant elle restait cachée dedans
  let sinkLevel = SINK_MIN, sinkFlow = false;
  const sinkWater = new THREE.Mesh(new THREE.CircleGeometry(0.3, 24), waterMat);
  sinkWater.rotation.x = -Math.PI / 2;
  sinkWater.position.set(sinkX, SINK_MIN, DZ);
  sinkWater.visible = false;
  root.add(sinkWater);
  const sinkStream = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 8), streamMat);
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

  // Au 3e coup, TOUT le verre tombe sauf quelques morceaux restés accrochés autour du cadre. Tout est déterministe : pas de scintillement.
  const HOLE_CX = MW / 2, HOLE_CY = MH / 2;                   // centre FIXE de la manivelle (elle ne bouge pas, quel que soit l'endroit frappé)
  const hcx = HOLE_CX, hcy = HOLE_CY;
  const remnants = (function() {
    const r = rng(777), out = [];
    [[0, 0, 1, 1], [MW, 0, -1, 1], [0, MH, 1, -1], [MW, MH, -1, -1]].forEach(function(c) {      // un gros morceau dans chaque coin
      const sx = c[2], sy = c[3], a = 90 + r() * 80, b = 110 + r() * 100;
      out.push([[c[0], c[1]], [c[0] + sx * a, c[1]], [c[0] + sx * a * 0.6, c[1] + sy * b * 0.3], [c[0] + sx * a * 0.28, c[1] + sy * b * 0.62],
        [c[0] + sx * a * 0.4, c[1] + sy * b * 0.85], [c[0], c[1] + sy * b]]);
    });
    for (let i = 0; i < 2; i++) {                             // quelques éclats le long des bords haut / bas
      const x = 180 + i * 60 + r() * 20, w = 30 + r() * 40, d = 40 + r() * 50;
      out.push([[x, 0], [x + w, 0], [x + w * 0.4, d]]);
      out.push([[x, MH], [x + w, MH], [x + w * 0.6, MH - d * 1.2]]);
    }
    for (let i = 0; i < 2; i++) {                             // et gauche / droite
      const y = 230 + i * 110 + r() * 30, h = 50 + r() * 40, d = 30 + r() * 40;
      out.push([[0, y], [0, y + h], [d, y + h * 0.45]]);
      out.push([[MW, y + 20], [MW, y + 20 + h], [MW - d * 1.2, y + 20 + h * 0.55]]);
    }
    return out;
  })();
  const crackExt = (function() {                              // les fissures déjà présentes s'allongent et se ramifient quand on frappe
    const r = rng(404), out = [];
    cracks.forEach(function(pts) {
      const last = pts[pts.length - 1], dirY = (pts[0][1] === 0 ? 1 : -1);
      let x = last[0], y = last[1];
      const ext = [[x, y]];
      for (let j = 0; j < 6; j++) { x += (r() - 0.5) * 90; y += dirY * (30 + r() * 70); ext.push([x, y]); }
      out.push(ext);
      const b0 = pts[2 + Math.floor(r() * 3)];
      let bx = b0[0], by = b0[1];
      const br = [[bx, by]];
      for (let j = 0; j < 4; j++) { bx += (r() < 0.5 ? -1 : 1) * (30 + r() * 50); by += dirY * (10 + r() * 50); br.push([bx, by]); }
      out.push(br);
    });
    return out;
  })();

  // Dégâts du miroir par étapes (1 : fissures ; 2 : fissures étendues + sang qui coule ; 3 : trou). Tout est déterministe : pas de scintillement.
  const impacts = [[MW * 0.42, 250], [MW * 0.62, 400]];       // remplacés par l'endroit réellement frappé
  function web(g, cx, cy, seed, R) {                            // toile de fissures qui part du point d'impact
    const r = rng(seed), n = 11, rays = [];
    for (let i = 0; i < n; i++) {
      let a = i / n * 6.283 + (r() - 0.5) * 0.35, x = cx, y = cy;
      const pts = [[x, y]], segs = 5 + Math.floor(r() * 3);
      for (let j = 0; j < segs; j++) { const l = R / segs * (0.6 + r() * 0.8); a += (r() - 0.5) * 0.3; x += Math.cos(a) * l; y += Math.sin(a) * l; pts.push([x, y]); }
      rays.push(pts);
    }
    const fg = g.createRadialGradient(cx, cy, 0, cx, cy, R * 0.45);
    fg.addColorStop(0, 'rgba(255,255,255,0.55)'); fg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = fg; g.fillRect(cx - R, cy - R, R * 2, R * 2);
    g.lineJoin = 'round';
    [['rgba(15,15,15,0.55)', 4.5], ['rgba(252,252,248,0.95)', 2]].forEach(function(s) {
      g.strokeStyle = s[0]; g.lineWidth = s[1];
      rays.forEach(function(p) { g.beginPath(); p.forEach(function(q, k) { if (k) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }); g.stroke(); });
      for (let k = 1; k <= 3; k++) {                            // anneaux de la toile
        g.beginPath();
        rays.forEach(function(p, i) { const q = p[Math.min(k, p.length - 1)]; if (i === 0) g.moveTo(q[0], q[1]); else g.lineTo(q[0], q[1]); });
        g.closePath(); g.stroke();
      }
    });
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.arc(cx, cy, 5, 0, 6.283); g.fill();
  }
  function drawDamage(g) {
    const st = BT.mirrorStage || 0;
    if (st < 1) return;
    g.lineJoin = 'round'; g.lineCap = 'round';
    [['rgba(15,15,15,0.5)', st >= 2 ? 5.5 : 4.5], ['rgba(252,252,248,0.95)', st >= 2 ? 3 : 2.4]].forEach(function(s) {   // les fissures d'origine deviennent plus larges
      g.strokeStyle = s[0]; g.lineWidth = s[1];
      const draw = function(pts) { g.beginPath(); pts.forEach(function(q, k) { if (k) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }); g.stroke(); };
      cracks.forEach(draw);
      crackExt.forEach(function(pts) { draw(pts.slice(0, st >= 2 ? 7 : 4)); });                                           // et s'allongent
    });
    web(g, impacts[0][0], impacts[0][1], 11, st >= 2 ? 300 : 190);
    if (st >= 2) web(g, impacts[1][0], impacts[1][1], 29, 230);
    if (st >= 3) {                                                 // tout le verre est tombé : fond sombre, sauf les morceaux restés dans le cadre
      g.save();
      const bg = g.createRadialGradient(MW / 2, MH / 2, 20, MW / 2, MH / 2, 420);
      bg.addColorStop(0, '#1d1713'); bg.addColorStop(1, '#070504');
      g.beginPath(); g.rect(0, 0, MW, MH);
      remnants.forEach(function(poly) { poly.forEach(function(p, i) { if (i === 0) g.moveTo(p[0], p[1]); else g.lineTo(p[0], p[1]); }); g.closePath(); });
      g.fillStyle = bg; g.fill('evenodd');
      g.strokeStyle = 'rgba(228,233,223,0.8)'; g.lineWidth = 2.5; g.lineJoin = 'round';          // arêtes du verre qui reste
      remnants.forEach(function(poly) { g.beginPath(); poly.forEach(function(p, i) { if (i === 0) g.moveTo(p[0], p[1]); else g.lineTo(p[0], p[1]); }); g.closePath(); g.stroke(); });
      g.restore();
    }
  }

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
    drawDamage(g);
    g.strokeStyle = 'rgba(30,22,10,0.8)'; g.lineWidth = 14; g.strokeRect(0, 0, MW, MH);
    mirrorTex.needsUpdate = true;
  }
  drawMirror(0);

  // ─── MÉCANISME DERRIÈRE LE MIROIR (visible au 3e coup de marteau, quand le miroir cède) ───
  // Une manivelle à deux bras sur un gros engrenage rouillé. On la tourne en cliquant : le carrelage de la porte secrète s'ouvre / se referme.
  const GEAR_Y = 1.85;                                          // centre du miroir (fixe)
  const gearPivot = new THREE.Group();
  gearPivot.position.set(X1 - 0.04, GEAR_Y, DZ);
  gearPivot.rotation.y = -Math.PI / 2;                         // la face regarde dans la pièce (-x)
  gearPivot.visible = false;
  root.add(gearPivot);
  const mRustG = new THREE.MeshStandardMaterial({ color: 0x6a5230, metalness: 0.55, roughness: 0.6, emissive: 0x1c1208 });
  const mGrip = new THREE.MeshLambertMaterial({ color: 0x2a1a10, emissive: 0x0d0805 });
  box(0.38, 0.38, 0.012, mDark, 0, 0, -0.004, gearPivot);                                  // fond sombre du logement
  [[-0.16, -0.16], [0.16, -0.16], [-0.16, 0.16], [0.16, 0.16]].forEach(function(p) { sph(0.013, mChrome, p[0], p[1], 0.004, gearPivot); });   // boulons
  const gear = new THREE.Group();                                                          // tout ce qui tourne
  gearPivot.add(gear);
  const gearShape = (function() {
    const R = 0.13, r0 = 0.108, teeth = 12, step = Math.PI * 2 / teeth, sh = new THREE.Shape();
    for (let i = 0; i < teeth; i++) {
      const a = i * step;
      [[r0, 0], [R, 0.15], [R, 0.45], [r0, 0.6]].forEach(function(p, j) {
        const x = Math.cos(a + step * p[1]) * p[0], y = Math.sin(a + step * p[1]) * p[0];
        if (i === 0 && j === 0) sh.moveTo(x, y); else sh.lineTo(x, y);
      });
    }
    sh.closePath();
    const hole = new THREE.Path(); hole.absarc(0, 0, 0.03, 0, Math.PI * 2, true); sh.holes.push(hole);
    return sh;
  })();
  gear.add(new THREE.Mesh(new THREE.ExtrudeGeometry(gearShape, { depth: 0.014, bevelEnabled: false }), mRustG));   // engrenage : à fleur du fond, tout dans le logement
  const hub = cyl(0.036, 0.036, 0.03, 16, mGold, 0, 0, 0.03, gear);      hub.rotation.x = Math.PI / 2;
  box(0.42, 0.034, 0.022, mChrome, 0, 0, 0.042, gear);                                     // la barre à deux bras, plate, au ras du cadre
  [-1, 1].forEach(function(s) {                                                            // une poignée ronde au bout de chaque bras
    const gp = cyl(0.026, 0.026, 0.03, 14, mGrip, s * 0.19, 0, 0.044, gear); gp.rotation.x = Math.PI / 2;
  });
  const gearHit = sph(0.26, new THREE.MeshBasicMaterial({ visible: false }), X1 - 0.09, GEAR_Y, DZ);   // zone de clic (invisible)
  gearHit.userData.kind = 'gear';


  // ─── éclats de verre et gouttes de sang qui TOMBENT petit à petit, puis restent dans le lavabo / par terre ───
  const chipMat = new THREE.MeshBasicMaterial({ color: 0xc9d3cd, side: THREE.DoubleSide, transparent: true, opacity: 0.88 });
  const dropMat = new THREE.MeshBasicMaterial({ color: 0x5a0608, side: THREE.DoubleSide });
  const chipGroup = new THREE.Group();
  root.add(chipGroup);
  const chips = [];
  const rc = rng(515);
  let lastTink = 0;
  function landY(x, z) { const dx = x - sinkX, dz = z - DZ; return (dx * dx + dz * dz < 0.3 * 0.3) ? 0.995 : 0.022; }   // 0.99 = au-dessus de l'eau de la cuvette
  function glassY(cy) { return 1.85 + (0.5 - cy / MH) * 1.3; }
  function glassZ(cx) { return DZ + (cx / MW - 0.5) * 0.95; }
  function newChip(blood, big) {
    let m;
    if (blood) m = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), dropMat);
    else {
      const sz = (big ? 0.07 : 0.03) + rc() * (big ? 0.11 : 0.07), tri = new THREE.Shape();
      tri.moveTo(0, 0); tri.lineTo(sz, rc() * sz * 0.4); tri.lineTo(sz * (0.2 + rc() * 0.5), sz * (0.6 + rc() * 0.8)); tri.closePath();
      m = new THREE.Mesh(new THREE.ShapeGeometry(tri), chipMat);
    }
    chipGroup.add(m);
    return m;
  }
  function settle(c) {
    const m = c.m, ly = landY(m.position.x, m.position.z);
    c.falling = false;
    if (c.blood) { m.geometry.dispose(); m.geometry = new THREE.CircleGeometry(0.03 + rc() * 0.04, 12); }
    m.rotation.set(-Math.PI / 2, 0, rc() * 6.283);
    m.position.y = ly + (c.blood ? 0.006 : 0);
    if (!c.blood && c.sound && performance.now() - lastTink > 70) { lastTink = performance.now(); sndTink(0.05 + rc() * 0.06); }
  }
  function dropChip(cx, cy, blood, delay, big) {
    const m = newChip(blood, big);
    m.position.set(X1 - 0.07, glassY(cy), glassZ(cx));
    m.rotation.set(rc() * 3, rc() * 3, rc() * 3);
    m.visible = false;
    chips.push({ m: m, delay: delay, vx: blood ? -0.05 : -(0.15 + rc() * 0.7), vy: blood ? 0 : rc() * 0.6, vz: (rc() - 0.5) * (blood ? 0.1 : 0.9),
      wx: (rc() - 0.5) * 12, wy: (rc() - 0.5) * 12, falling: true, blood: blood, sound: true });
  }
  function placeChip(blood) {                                  // pièce déjà tombée (chargement d'une sauvegarde)
    const m = newChip(blood);
    if (rc() < 0.35) m.position.set(sinkX + (rc() - 0.5) * 0.4, 0, DZ + (rc() - 0.5) * 0.4);      // une partie dans le lavabo
    else m.position.set(X1 - 0.12 - rc() * 0.9, 0, DZ + (rc() - 0.5) * 1.1);
    const c = { m: m, falling: false, blood: blood };
    settle(c); chips.push(c);
  }
  function clearChips() { chips.forEach(function(c) { chipGroup.remove(c.m); c.m.geometry.dispose(); }); chips.length = 0; }
  function restoreChips(st) {
    const n = [0, 5, 14, 34][st] || 0;
    for (let i = 0; i < n; i++) placeChip(false);
  }
  function spawnBurst(st) {
    const im = impacts[st <= 1 ? 0 : 1], n = [0, 5, 10, 40][st] || 0, span = st >= 3 ? 2.6 : 1.2;
    for (let i = 0; i < n; i++) {
      const cx = st >= 3 ? 30 + rc() * (MW - 60) : im[0] + (rc() - 0.5) * 140;      // 3e coup : tout le verre tombe
      const cy = st >= 3 ? 30 + rc() * (MH - 60) : im[1] + (rc() - 0.5) * 170;
      dropChip(cx, cy, false, rc() * span, st >= 3);
    }
  }

  // ─── sons (WebAudio, rien à charger) ───
  const ACtx = window.AudioContext || window.webkitAudioContext;
  let actx = null;
  function audio() {
    if (!ACtx) return null;
    if (!actx) { try { actx = new ACtx(); } catch (e) { return null; } }
    if (actx.state === 'suspended') { try { actx.resume(); } catch (e) { /* ignore */ } }
    return actx;
  }
  function sndThump(a, t, f, v) {
    const o = a.createOscillator(), g = a.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.25);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + 0.32);
  }
  function sndTink(v) {
    const a = audio(); if (!a) return;
    const t = a.currentTime, o = a.createOscillator(), g = a.createGain();
    o.type = 'sine'; o.frequency.value = 2400 + Math.random() * 3600;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + 0.22);
  }
  function sndSmash(st) {                                      // coup de marteau + verre qui se fend / éclate
    const a = audio(); if (!a) return;
    const t0 = a.currentTime, big = st >= 3, dur = big ? 1.1 : 0.45;
    const b = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, big ? 3 : 5);
    const s = a.createBufferSource(); s.buffer = b;
    const hp = a.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = big ? 1800 : 3200;
    const g = a.createGain(); g.gain.value = big ? 0.9 : 0.55;
    s.connect(hp); hp.connect(g); g.connect(a.destination); s.start(t0);
    sndThump(a, t0, 150, 0.6);
    for (let i = 0; i < 2 + st * 3; i++) setTimeout(function() { sndTink(0.04 + Math.random() * 0.06); }, 80 + Math.random() * dur * 1300);
  }
  function sndGrind(dur) {                                     // pierre qui racle : grondement grave + grincement + gros « clac » au début et à la fin
    const a = audio(); if (!a) return;
    const t0 = a.currentTime, n = Math.floor(a.sampleRate * dur);
    const buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < n; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }   // bruit brun
    const s = a.createBufferSource(); s.buffer = buf;
    const lp = a.createBiquadFilter(); lp.type = 'lowpass';
    lp.frequency.setValueAtTime(140, t0); lp.frequency.linearRampToValueAtTime(420, t0 + dur * 0.5); lp.frequency.linearRampToValueAtTime(160, t0 + dur);
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(1.0, t0 + 0.3); g.gain.setValueAtTime(1.0, t0 + dur - 0.6); g.gain.linearRampToValueAtTime(0.0001, t0 + dur);
    s.connect(lp); lp.connect(g); g.connect(a.destination); s.start(t0);
    const w = a.createBuffer(1, n, a.sampleRate), wd = w.getChannelData(0);
    for (let i = 0; i < n; i++) wd[i] = Math.random() * 2 - 1;
    const ws = a.createBufferSource(); ws.buffer = w;
    const bp = a.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 3;
    const sg = a.createGain(); sg.gain.value = 0.14;
    const lfo = a.createOscillator(), lg = a.createGain(); lfo.frequency.value = 5.5; lg.gain.value = 0.12; lfo.connect(lg); lg.connect(sg.gain);
    ws.connect(bp); bp.connect(sg); sg.connect(a.destination); ws.start(t0); lfo.start(t0); ws.stop(t0 + dur); lfo.stop(t0 + dur);
    sndThump(a, t0, 90, 0.9); sndThump(a, t0 + dur - 0.35, 70, 0.8);
  }

  function placeGear() {                                       // la manivelle suit le trou, donc l'endroit frappé
    gearPivot.position.set(X1 - 0.04, glassY(hcy), glassZ(hcx));
    gearHit.position.set(X1 - 0.09, glassY(hcy), glassZ(hcx));
  }
  function applyMirrorBroken() {                               // remet l'aspect d'après l'état (chargement / sauvegarde)
    const st = BT.mirrorStage || 0, dm = BT.mirrorDmg;
    if (dm) { impacts[0] = dm.i0; impacts[1] = dm.i1; }
    placeGear();
    gearPivot.visible = st >= 3;
    gear.rotation.z = -hateT * Math.PI * 2.5;
    clearChips();
    if (st > 0) restoreChips(st);
    drawMirror(0);
  }
  function hitMirror(point) {                                  // un coup de marteau sur le miroir : une étape de plus, là où on a frappé
    if ((BT.mirrorStage || 0) >= 3) return;
    BT.mirrorStage = (BT.mirrorStage || 0) + 1;
    BT.mirrorBroken = BT.mirrorStage >= 3;
    const p = mirror.worldToLocal(point.clone());              // même repère que l'essuyage de la buée
    const cx = (p.x / 0.95 + 0.5) * MW, cy = (0.5 - p.y / 1.3) * MH;
    if (BT.mirrorStage <= 2) impacts[BT.mirrorStage - 1] = [cx, cy];
    BT.mirrorDmg = { i0: impacts[0], i1: impacts[1] };
    placeGear();
    gearPivot.visible = BT.mirrorStage >= 3;
    drawMirror(0);
    spawnBurst(BT.mirrorStage);
    sndSmash(BT.mirrorStage);
  }
  applyMirrorBroken();

  // néon au-dessus du miroir
  const tubeMat = new THREE.MeshBasicMaterial({ color: 0xe6f0d8 });
  box(0.1, 0.06, 1.1, tubeMat, X1 - 0.12, 2.78, DZ);
  box(0.12, 0.03, 1.2, mDark, X1 - 0.12, 2.83, DZ);

  // Lavabo + miroir + néon construits contre le mur du fond, puis posés en bloc sur le mur des toilettes (z = Z1), à la place des toilettes.
  const sinkGrp = new THREE.Group();
  root.children.slice(sinkN0).forEach(function(c) { sinkGrp.add(c); });
  root.add(sinkGrp);
  sinkGrp.rotation.y = -Math.PI / 2;
  sinkGrp.position.set(XS + DZ, 0, Z1 - X1);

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
  sinkGrp.add(tubeLight);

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
  // Pour les remettre : Illusion.store.set('placed:bathroom-cutters-v5', false) puis recharger.
  const CX = X1 - 1.78, CZ = Z1 - 0.99;
  const CUTTER_SPOTS = [[0, 0], [0.45, 0.15], [-0.4, 0.2], [0.12, -0.4], [-0.32, -0.33]].map(function(o) { return [CX + o[0], CZ + o[1]]; });
  if (window.Illusion && window.Illusion.whenItems) {
    window.Illusion.whenItems(function(items) {
      // Si la salle de bain a changé de côté, on remet les cutters à leur place (sinon ils restent derrière un mur)
      const KEY = 'bathroom-cutters-v5', side = LEFT ? 'left' : 'right';
      const store = window.Illusion.store;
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
    // mur côté toilettes : ouvert seulement à l'endroit de la porte secrète
    addCollider({ x0: X0, x1: HW0, z0: Z1, z1: Z1 + 0.15, level: level });
    addCollider({ x0: HW1, x1: X1 + 0.6, z0: Z1, z1: Z1 + 0.15, level: level });
    addCollider({ x0: HW0, x1: HW1, z0: Z1, z1: Z1 + 0.15, level: level, active: function() { return hateT < 0.9; } });
    // pièce secrète
    addCollider({ x0: X1, x1: X1 + 0.6, z0: Z1, z1: HZ1 + 0.6, level: level });
    addCollider({ x0: X0, x1: X1 + 0.6, z0: HZ1, z1: HZ1 + 0.6, level: level });
    addCollider({ x0: X0, x1: X0 + 0.6, z0: Z1, z1: HZ1, level: level });
    addCollider({ x0: tubX - TL / 2, x1: tubX + TL / 2, z0: Z0, z1: tubZ + TW / 2 + 0.04, level: level });
    addCollider({ x0: X1 - 0.95, x1: X1, z0: DZ - 0.32, z1: DZ + 0.32, level: level });   // toilettes au fond (~0.9 m de profondeur)
    addCollider({ x0: XS - 0.42, x1: XS + 0.42, z0: Z1 - 0.76, z1: Z1, level: level });   // lavabo sur le mur des toilettes
    doorCollider = { x0: DX - 0.15, x1: DX + 0.15, z0: DZ - DOOR_W / 2, z1: DZ + DOOR_W / 2, level: level, active: function() { return !BT.bathDoorOpen; } };
    addCollider(doorCollider);
  }

  // ==========================================
  // CONTENU DE LA PIÈCE SECRÈTE (hateroom.js)
  // ==========================================
  // Robin + Burned Toast (FBX), table avec pistolet, poupée vaudou sur pentagramme.
  // Tout est construit dans `root` (donc suit la rotation si la salle de bain est à gauche).
  let hateProps = null;
  function playerInHateRoom() {
    if (!camera) return false;
    const c = flip(camera.position.x, camera.position.z);
    return c.x > X0 && c.x < X1 && c.z > Z1 && c.z < HZ1;
  }
  hateProps = buildHateRoomProps({
    scene: scene, root: root, camera: camera, canvas: canvas,
    X0: X0, X1: X1, HZ0: HZ0, HZ1: HZ1, H: H, HX: HX,
    toWorld: function(x, z) { const p = flip(x, z); return [p.x, p.z]; },   // repère de la pièce -> monde (si la salle de bain est à gauche)
    isActive: function() { return hateT > 0.02 || playerInHateRoom(); },
    isBusy: function() { return sitting; },
    addCollider: physics ? function(c) {
      c.level = level;
      if (LEFT) {
        const a = flip(c.x1, c.z1), b = flip(c.x0, c.z0);
        c.x0 = a.x; c.z0 = a.z; c.x1 = b.x; c.z1 = b.z;
      }
      physics.add(c);
    } : null
  });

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
    if (BT.mirrorBroken) list.push(gearHit);   // l'engrenage ne se voit et ne se tourne qu'une fois le miroir cassé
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

    if (kind === 'gear') {
      if (hateT !== (BT.hateDoorOpen ? 1 : 0)) return;   // déjà en mouvement
      BT.hateDoorOpen = !BT.hateDoorOpen;                // on tourne la manivelle : le carrelage s'ouvre / se referme
      sndGrind(3.7);                                     // grondement de pierre, pour qu'on sache que quelque chose s'est ouvert
    } else if (kind === 'door') {
      BT.bathDoorOpen = !BT.bathDoorOpen;
      doorTarget = BT.bathDoorOpen ? 1 : 0;
      if (doorCollider) doorCollider.active = !BT.bathDoorOpen;
    } else if (kind === 'mirror') {
      if (BT.mirrorBroken) return;          // miroir cassé : plus de buée à essuyer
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

  // Coup de marteau (événement envoyé par engine/items.js) : si on vise le miroir de près, il se brise.
  window.addEventListener('bt-attack', function(ev) {
    const d = ev && ev.detail;
    if (!d || d.id !== 'hammer' || BT.mirrorBroken || !d.origin || !d.dir) return;
    ray.set(d.origin, d.dir);
    const hits = ray.intersectObject(mirror, false);
    if (hits.length && hits[0].distance < 2.6) hitMirror(hits[0].point);
  });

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
  let flkIn = 0;   // 0 = dehors (lumiere stable), 1 = dans la salle de bain (ampoule qui vacille, neon qui gresille)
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

      // porte secrète + lumière de la pièce (éteinte tant que la porte est fermée et qu'on est dehors)
      const hGoal = BT.hateDoorOpen ? 1 : 0;
      if (hateT !== hGoal) {
        hateT = hateT < hGoal ? Math.min(hGoal, hateT + dt * 0.28) : Math.max(hGoal, hateT - dt * 0.28);   // ~3,5 s : lent et lourd, comme dans les films
        applyHateDoor();
      }
      for (let i = 0; i < chips.length; i++) {                     // éclats et gouttes qui tombent
        const c = chips[i];
        if (!c.falling) continue;
        if (c.delay > 0) { c.delay -= dt; if (c.delay <= 0) c.m.visible = true; continue; }
        c.vy -= 9.8 * dt;
        const p = c.m.position;
        p.x += c.vx * dt; p.y += c.vy * dt; p.z += c.vz * dt;
        if (!c.blood) { c.m.rotation.x += c.wx * dt; c.m.rotation.y += c.wy * dt; }
        if (p.y <= landY(p.x, p.z)) settle(c);
      }
      gear.rotation.z = -hateT * Math.PI * 2.5;      // la manivelle tourne avec le carrelage
      let inHate = false;
      if (camera) {
        const c = flip(camera.position.x, camera.position.z);
        inHate = c.x > X0 && c.x < X1 && c.z > Z1 && c.z < HZ1;
      }
      hateLight.intensity = 1.4 * Math.max(hateT, inHate ? 1 : 0);
      moonLight.intensity = 0.9 * Math.max(hateT, inHate ? 1 : 0);
      if (hateProps) hateProps.update(dt);

      // s'installer dans la baignoire (glissement doux)
      if (sitting) {
        if (seatT < 1) seatT = Math.min(1, seatT + dt / 0.9);
        holdSeat();
      }

      // ampoule qui vacille, néon qui grésille
      // Les PointLight de three.js traversent les murs : si elles vacillent, le couloir et les autres chambres vacillent aussi.
      // Donc le vacillement ne se sent QUE si la camera est dans la salle de bain ; dehors (couloir, autres pieces) la lumiere reste stable.
      let inBath = false;
      if (camera) {
        const cb = flip(camera.position.x, camera.position.z);
        inBath = cb.x > X0 + 0.1 && cb.x < X1 && cb.z > Z0 && cb.z < Z1;
      }
      flkIn += ((inBath ? 1 : 0) - flkIn) * Math.min(1, dt * 6);     // fondu doux a l'entree / sortie
      const fl0 = (Math.sin(clock * 11) * Math.sin(clock * 5.3) > 0.82) ? 0.35 : 1;
      const bulbLive = fl0 * (0.94 + 0.06 * Math.sin(clock * 3));
      bulbLight.intensity = 0.95 * (1 + (bulbLive - 1) * flkIn);
      bulbMat.color.setHex((fl0 < 1 && flkIn > 0.5) ? 0x8a6a40 : 0xffe2a8);
      const buzz = (Math.sin(clock * 23) * Math.sin(clock * 7.1) > 0.9);
      tubeLight.intensity = 0.6 + ((buzz ? 0.15 : 0.6) - 0.6) * flkIn;
      tubeMat.color.setHex((buzz && flkIn > 0.5) ? 0x5a6a58 : 0xe6f0d8);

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
      waterMat.opacity = 0.58 + 0.04 * Math.sin(clock * 2);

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
        const top = 1.1, bottom = sinkWater.visible ? sinkLevel : 0.97;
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


// ######################################################################
// CONTENU DE LA PIÈCE SECRÈTE (ex hateroom.js) : Robin + Burned Toast (modèles FBX), pistolet, poupée vaudou
// ######################################################################

// ==========================================================================
// CONTENU DE LA PIÈCE SECRÈTE (hateroom.js)
// ==========================================================================
// Robin et Burned Toast sont de vrais modèles FBX (avatars/Robin, avatars/BurnedToast), posés par code et figés ;
// le reste (table, pistolet, poupée, sang...) est fabriqué en code.
//
//  - Robin : assise par terre, le dos au mur du fond, les poignets enchaînés au mur
//  - Burned Toast : pendue par le cou à une corde fixée au plafond
//      * figées (pas d'animation) ; on peut leur tirer dessus : le sang gicle et laisse des taches / flaques
//  - une table sur le côté avec un pistolet (on le prend en cliquant dessus)
//  - une poupée vaudou sur un symbole satanique peint au sol (pentagramme inversé + bougies)
//
// COMMANDES (plus de touche F : tout se prend au clic, comme les autres objets) :
//   Clic gauche  : - sur la poupée : la prendre dans la main
//                  - en tenant un objet : le LANCER fort
//                  - sur le pistolet de la table : le prendre ; sur une boîte de balles en carton : la ramasser
//                  - pistolet en main : tirer
//   Clic droit   : - en tenant un objet : le poser / le lâcher ; sinon (même pistolet en main) : prendre la poupée visée
//   R : recharger avec les balles ramassées      G : reposer le pistolet sur la table
//
// o = { scene, root, camera, canvas, X0, X1, HZ0, HZ1, H, HX, isActive(), isBusy(), addCollider(c) }
// Tout est en coordonnées LOCALES de `root` (la salle de bain peut être tournée : c'est géré par root).
// ==========================================================================

function buildHateRoomProps(o) {
  const root = o.root, scene = o.scene, camera = o.camera, canvas = o.canvas;
  const X0 = o.X0, X1 = o.X1, Z0 = o.HZ0, Z1 = o.HZ1, H = o.H, HX = o.HX;
  const isActive = o.isActive || function() { return true; };
  const isBusy = o.isBusy || function() { return false; };

  const KEY_RELOAD = 'KeyR', KEY_PUTBACK = 'KeyG';
  const MAG = 12;
  const THROW_SPEED = 13;   // m/s quand on lance un mannequin / la poupée

  const BX0 = X0 + 0.14, BX1 = X1 - 0.1, BZ0 = Z0 + 0.14, BZ1 = Z1 - 0.1;   // limites de la pièce (pour la physique)
  const CX = (X0 + X1) / 2, CZ = (Z0 + Z1) / 2;

  const g = new THREE.Group();
  root.add(g);

  const UP = new THREE.Vector3(0, 1, 0), ZAX = new THREE.Vector3(0, 0, 1);
  const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _v4 = new THREE.Vector3();
  const _m = new THREE.Matrix4(), _inv = new THREE.Matrix4();

  // ─── outils ──────────────────────────────────────────────────────────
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
  function canvasTex(w, h, fn) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    fn(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (THREE.SRGBColorSpace !== undefined && 'colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace;
    else if (THREE.sRGBEncoding !== undefined) t.encoding = THREE.sRGBEncoding;
    return t;
  }
  function std(color, rough, metal, extra) {
    const p = { color: color, roughness: rough === undefined ? 0.8 : rough, metalness: metal || 0 };
    if (extra) for (const k in extra) p[k] = extra[k];
    return new THREE.MeshStandardMaterial(p);
  }
  function ellipsoid(rx, ry, rz, mat, x, y, z, parent) {
    const geo = new THREE.SphereGeometry(1, 20, 14);
    geo.scale(rx, ry, rz);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (parent) parent.add(m);
    return m;
  }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function getInv() { g.updateWorldMatrix(true, false); return _inv.copy(g.matrixWorld).invert(); }

  // ======================================================================
  // MUR DES PHOTOS : obsession jalouse (style yandere). L'antagoniste ne connait PAS ces gens : elle les hait
  // seulement parce qu'ils sont trop proches du joueur (Zephyr). Au milieu : un AUTEL a Zephyr = un vrai COEUR qui BAT,
  // cloue au mur, plante d'un couteau, avec des bougies qui vacillent dessous. Des VEINES epaisses relient le coeur
  // aux 2 photos (images/die/) : elles sont DECOUPEES en bandes et recollees au scotch, lacerees, poignardees,
  // avec une meche de leurs cheveux (blancs pour Robin, roses pour Burned Toast) scotchee dessus, et leur NOM barre.
  // Texte du mur = jalousie / possession (MINE, STAY AWAY, TOO CLOSE...) : pas de « LIAR », pas de « WHY », pas de mains.
  // ======================================================================
  (function() {
    const PHOTOS = [
      { file: 'images/die/robin.jpg',       name: 'ROBIN',        x: -1.55, tilt:  0.035, seed: 11, hair: ['#f4f4ff', '#aeb4d2'] },
      { file: 'images/die/burnedtoast.jpg', name: 'BURNED TOAST', x:  1.55, tilt: -0.04,  seed: 29, hair: ['#f7a8c6', '#b8507a'] }
    ];
    const wall = new THREE.Group();
    wall.position.set(X0 + 0.07, 0, CZ);        // contre le mur de gauche de la pièce
    wall.rotation.y = Math.PI / 2;              // le groupe regarde vers l'intérieur de la pièce
    g.add(wall);
    const glue = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
    const BLOOD = '#6e0a0a', BLOOD2 = 'rgba(150,24,24,0.6)';
    function mesh(geo, mat, x, y, z, parent) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); (parent || wall).add(m); return m; }

    function heartPath(c, x, y, s) {            // (x, y) = creux du haut, la pointe est à y + s
      c.beginPath(); c.moveTo(x, y + s * 0.3);
      c.bezierCurveTo(x, y - s * 0.1, x - s * 0.5, y - s * 0.1, x - s * 0.5, y + s * 0.25);
      c.bezierCurveTo(x - s * 0.5, y + s * 0.55, x, y + s * 0.78, x, y + s);
      c.bezierCurveTo(x, y + s * 0.78, x + s * 0.5, y + s * 0.55, x + s * 0.5, y + s * 0.25);
      c.bezierCurveTo(x + s * 0.5, y - s * 0.1, x, y - s * 0.1, x, y + s * 0.3);
    }

    // le mur : écriture noire / rouge / rose, griffures, coulures, + AURÉOLE de rayons autour du coeur (comme une icône de saint)
    // repère : le plan fait 5,8 x 2,42 m pour 1536 x 640 px ; le coeur 3D est à y = 2,25 m -> px (w/2, ~240)
    const scrawlTex = canvasTex(1536, 640, function(c, w, h) {
      const r = rng(1313);
      c.clearRect(0, 0, w, h);
      c.textAlign = 'center'; c.textBaseline = 'middle';
      // RÈGLE : « MINE » n'apparait JAMAIS seul (sinon on croirait que Robin / Burned Toast sont « à elle ») : toujours « ZEPHYR IS MINE ».
      // Les phrases avec ZEPHYR sont posées seulement dans les zones VISIBLES (pas derrière le coeur, les rayons, les photos, les bougies).
      const words = ['I HATE YOU', 'DIE', 'STAY AWAY', 'TOO CLOSE', 'WHO ARE YOU?', 'DIE DIE DIE', 'GET AWAY', 'LOOK AT ME', 'I HATE YOU', 'DIE'];
      function inkColor() { const k = r(); return k < 0.5 ? 'rgba(16,10,10,' + (0.55 + r() * 0.35) + ')' : (k < 0.82 ? 'rgba(120,10,12,' + (0.5 + r() * 0.35) + ')' : 'rgba(205,60,115,' + (0.5 + r() * 0.3) + ')'); }
      for (let i = 0; i < 30; i++) {
        const x = 90 + r() * (w - 180), y = 36 + r() * (h - 72), sz = 24 + r() * 56;
        c.save(); c.translate(x, y); c.rotate((r() - 0.5) * 0.6);
        c.font = 'bold ' + sz + 'px "Courier New", monospace';
        c.fillStyle = inkColor();
        c.fillText(words[Math.floor(r() * words.length)], 0, 0);
        c.restore();
      }
      const hidden = [[w / 2 - 175, 90, w / 2 + 175, 510], [185, 105, 530, 530], [1006, 105, 1351, 530], [460, 465, 1076, 610]];   // coeur + rayons + texte central / photo gauche / photo droite / étagère
      function visibleSpot(x, y, bw, bh) {
        if (x - bw / 2 < 8 || x + bw / 2 > w - 8 || y - bh / 2 < 6 || y + bh / 2 > h - 6) return false;
        for (let i = 0; i < hidden.length; i++) {
          const q = hidden[i];
          if (x + bw / 2 > q[0] && x - bw / 2 < q[2] && y + bh / 2 > q[1] && y - bh / 2 < q[3]) return false;
        }
        return true;
      }
      const zeph = ['ZEPHYR IS MINE', "DON'T TOUCH ZEPHYR", 'ZEPHYR IS MINE FOREVER', 'ZEPHYR IS MINE', 'MY ZEPHYR', 'ZEPHYR IS MINE', "DON'T TOUCH ZEPHYR", 'ZEPHYR IS MINE'];
      zeph.forEach(function(txt) {
        const sz = 30 + r() * 16;
        c.font = 'bold ' + sz + 'px "Courier New", monospace';
        const tw = c.measureText(txt).width * 1.06, th = sz * 1.15;
        for (let tries = 0; tries < 120; tries++) {
          const vert = r() < 0.5, rot = vert ? (r() < 0.5 ? -1 : 1) * (Math.PI / 2 + (r() - 0.5) * 0.12) : (r() - 0.5) * 0.12;
          const bw = vert ? th : tw + 14, bh = vert ? tw : th + 14, x = r() * w, y = r() * h;
          if (!visibleSpot(x, y, bw, bh)) continue;
          c.save(); c.translate(x, y); c.rotate(rot); c.font = 'bold ' + sz + 'px "Courier New", monospace'; c.fillStyle = inkColor(); c.fillText(txt, 0, 0); c.restore();
          break;
        }
      });
      for (let i = 0; i < 12; i++) {            // petits coeurs roses rageurs, certains barrés
        const x = 60 + r() * (w - 120), y = 40 + r() * (h - 120), s = 30 + r() * 40;
        c.fillStyle = 'rgba(205,60,115,' + (0.35 + r() * 0.3) + ')'; heartPath(c, x, y, s); c.fill();
        if (r() < 0.5) { c.strokeStyle = 'rgba(16,10,10,0.8)'; c.lineWidth = 5; c.beginPath(); c.moveTo(x - s * 0.5, y); c.lineTo(x + s * 0.5, y + s); c.stroke(); }
      }
      for (let k = 0; k < 4; k++) {             // griffures (4 traits parallèles)
        const ox = 120 + r() * (w - 240), oy = 20 + r() * 90, a = 0.9 + r() * 0.5;
        for (let j = 0; j < 4; j++) {
          c.strokeStyle = 'rgba(10,6,6,0.7)'; c.lineWidth = 3;
          c.beginPath(); c.moveTo(ox + j * 16, oy); c.quadraticCurveTo(ox + j * 16 + 20 * a, oy + 170, ox + j * 16 + 8, oy + 300 + r() * 80); c.stroke();
        }
      }
      // AURÉOLE : lueur rose + rayons tout autour du coeur = un autel, une idole
      const cx = w / 2, cy = 272;
      const glow = c.createRadialGradient(cx, cy, 8, cx, cy, 170);
      glow.addColorStop(0, 'rgba(230,60,110,0.55)'); glow.addColorStop(0.5, 'rgba(160,20,60,0.28)'); glow.addColorStop(1, 'rgba(160,20,60,0)');
      c.fillStyle = glow; c.fillRect(cx - 180, cy - 180, 360, 360);
      for (let i = 0; i < 44; i++) {
        const a = i * Math.PI * 2 / 44 + r() * 0.05, r0 = 62 + r() * 12, r1 = 120 + r() * 140;
        c.strokeStyle = i % 2 ? 'rgba(16,8,10,0.75)' : 'rgba(205,60,115,0.7)'; c.lineWidth = 2 + r() * 3;
        c.beginPath(); c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 0.9); c.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 * 0.9); c.stroke();
      }
      // dédicace sous le coeur (au-dessus des bougies)
      c.fillStyle = 'rgba(16,8,10,0.94)';
      c.font = 'bold 78px "Courier New", monospace'; c.fillText('ZEPHYR', cx, 372);
      c.font = 'bold 54px "Courier New", monospace'; c.fillText('+ ME', cx, 428);
      c.font = 'bold 42px "Courier New", monospace'; c.fillStyle = 'rgba(130,10,16,0.95)'; c.fillText('FOREVER', cx, 474);
      for (let i = 0; i < 14; i++) {            // le sang coule du coeur vers les bougies
        const x = cx - 40 + r() * 80, y = cy + 40 + r() * 20, len = 40 + r() * 190;
        c.strokeStyle = 'rgba(110,8,12,0.85)'; c.lineWidth = 3 + r() * 5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 6, y + len); c.stroke();
        c.fillStyle = 'rgba(110,8,12,0.9)'; c.beginPath(); c.arc(x, y + len, 4 + r() * 3, 0, 6.3); c.fill();
      }
      for (let i = 0; i < 36; i++) {            // coulures du reste du mur
        const x = 100 + r() * (w - 200), y = h * 0.3 + r() * h * 0.35, len = 25 + r() * 170;
        c.strokeStyle = 'rgba(100,8,8,' + (0.35 + r() * 0.3) + ')'; c.lineWidth = 2 + r() * 4;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 3, y + len); c.stroke();
        c.fillStyle = 'rgba(100,8,8,0.6)'; c.beginPath(); c.arc(x, y + len, 2.5 + r() * 3, 0, 6.3); c.fill();
      }
    });
    mesh(new THREE.PlaneGeometry(5.8, 2.42), std(0xffffff, 0.95, 0, Object.assign({ map: scrawlTex }, glue)), 0, 1.95, 0.004);

    // dégâts sur une photo : croix rouge, entailles qui déchirent le papier, trous de coups de couteau qui saignent
    function damageTex(seed) {
      return canvasTex(512, 512, function(c, w, h) {
        const r = rng(seed);
        c.clearRect(0, 0, w, h); c.lineCap = 'round';
        [[[40, 40], [470, 480]], [[472, 36], [38, 478]]].forEach(function(l) {
          for (let k = 0; k < 3; k++) {
            c.strokeStyle = k ? BLOOD2 : BLOOD; c.lineWidth = k ? 10 : 24;
            c.beginPath(); c.moveTo(l[0][0] + (r() - 0.5) * 12, l[0][1] + (r() - 0.5) * 12); c.lineTo(l[1][0] + (r() - 0.5) * 12, l[1][1] + (r() - 0.5) * 12); c.stroke();
          }
        });
        for (let i = 0; i < 8; i++) {
          const x = r() * w, y = r() * h, a = r() * 6.3, len = 90 + r() * 200, dx = Math.cos(a) * len, dy = Math.sin(a) * len;
          c.strokeStyle = 'rgba(20,8,8,0.85)'; c.lineWidth = 6; c.beginPath(); c.moveTo(x, y); c.lineTo(x + dx, y + dy); c.stroke();
          c.strokeStyle = 'rgba(244,236,218,0.95)'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x + 1, y + 1); c.lineTo(x + dx + 1, y + dy + 1); c.stroke();
        }
        for (let i = 0; i < 11; i++) {
          const x = 30 + r() * (w - 60), y = 30 + r() * (h - 120), rad = 7 + r() * 9;
          for (let j = 0; j < 7; j++) {
            const a = r() * 6.3; c.strokeStyle = 'rgba(244,236,218,0.9)'; c.lineWidth = 2;
            c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * (rad + 10 + r() * 10), y + Math.sin(a) * (rad + 10 + r() * 10)); c.stroke();
          }
          const gr = c.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.7, 'rgba(10,0,0,0.95)'); gr.addColorStop(1, 'rgba(10,0,0,0)');
          c.fillStyle = gr; c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
          const len = 40 + r() * 190;
          c.strokeStyle = 'rgba(120,8,10,0.95)'; c.lineWidth = 3 + r() * 3; c.beginPath(); c.moveTo(x, y + rad * 0.6); c.lineTo(x + (r() - 0.5) * 6, y + len); c.stroke();
          c.fillStyle = 'rgba(120,8,10,0.95)'; c.beginPath(); c.arc(x, y + len, 3.5 + r() * 3, 0, 6.3); c.fill();
        }
      });
    }
    // une mèche de cheveux (blancs / roses) qui pend, scotchée sur la photo
    function hairTex(cols, seed) {
      return canvasTex(256, 512, function(c, w, h) {
        const r = rng(seed); c.clearRect(0, 0, w, h); c.lineCap = 'round';
        for (let i = 0; i < 52; i++) {
          const x0 = w / 2 + (r() - 0.5) * 56, y1 = 300 + r() * 200;
          c.strokeStyle = cols[i % 3 === 0 ? 1 : 0]; c.globalAlpha = 0.75 + r() * 0.25; c.lineWidth = 1.6 + r() * 2.2;
          c.beginPath(); c.moveTo(x0, 0);
          c.bezierCurveTo(x0 + (r() - 0.5) * 100, 150, x0 + (r() - 0.5) * 130, 300, x0 + (r() - 0.5) * 150, y1); c.stroke();
        }
        c.globalAlpha = 1;
      });
    }
    // le sang qui coule jusqu'au sol, et la flaque
    const dripTex = canvasTex(256, 512, function(c, w, h) {
      const r = rng(555); c.clearRect(0, 0, w, h);
      for (let i = 0; i < 14; i++) {
        const x = 12 + r() * (w - 24), len = 120 + r() * (h - 130);
        c.strokeStyle = 'rgba(100,8,10,' + (0.7 + r() * 0.25) + ')'; c.lineWidth = 3 + r() * 6;
        c.beginPath(); c.moveTo(x, 0); c.lineTo(x + (r() - 0.5) * 4, len); c.stroke();
        c.fillStyle = 'rgba(100,8,10,0.9)'; c.beginPath(); c.arc(x, len, 4 + r() * 4, 0, 6.3); c.fill();
      }
    });
    const poolTex = canvasTex(256, 256, function(c, w, h) {
      const gr = c.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
      gr.addColorStop(0, 'rgba(70,4,6,0.95)'); gr.addColorStop(0.7, 'rgba(85,6,8,0.85)'); gr.addColorStop(1, 'rgba(85,6,8,0)');
      c.fillStyle = gr; c.fillRect(0, 0, w, h);
    });

    // COUTEAU de cuisine bien visible : lame d'acier avec du sang, manche noir qui dépasse du mur
    function makeKnife(len, wd) {
      const k = new THREE.Group();
      const blade = mesh(new THREE.BoxGeometry(wd, len, 0.008), std(0xc7ccd4, 0.22, 0.9, { emissive: 0x2a2d33 }), 0, -len / 2, 0, k);
      mesh(new THREE.BoxGeometry(wd * 1.02, len * 0.45, 0.0095), std(0x6e0a0a, 0.5, 0.2, { transparent: true, opacity: 0.9 }), 0, -len * 0.72, 0, k);
      mesh(new THREE.BoxGeometry(wd * 1.8, 0.016, 0.022), std(0x8a8e95, 0.3, 0.8), 0, 0.008, 0, k);
      mesh(new THREE.BoxGeometry(wd * 0.85, len * 0.55, 0.034), std(0x15110e, 0.6), 0, len * 0.275 + 0.016, 0, k);
      return k;
    }

    // ───────── LE COEUR QUI BAT : un coeur ANATOMIQUE (ventricules, oreillettes, aorte, artere pulmonaire, veines caves, coronaires),
    //           petit et realiste, cloue au mur et plante d'un couteau ─────────
    const heartGroup = new THREE.Group(); heartGroup.position.set(0, 2.1, 0.13); wall.add(heartGroup);
    const anat = new THREE.Group(); anat.scale.setScalar(0.16); anat.rotation.set(0, -0.25, 0.38); heartGroup.add(anat);   // la pointe penche d'un côté, comme un vrai coeur
    function sstep(e0, e1, v) { const t = Math.max(0, Math.min(1, (v - e0) / (e1 - e0))); return t * t * (3 - 2 * t); }
    function ventPos(dx, dy, dz) {                // direction unité -> point sur les ventricules (cône arrondi, dos aplati, surface irrégulière)
      const t = Math.max(0, -dy), taper = 1 - 0.64 * Math.pow(t, 1.4);
      let x = dx * 0.5 * taper, y = dy * 0.62 * (dy > 0 ? (1 - 0.2 * dy * dy) : 1), z = dz * 0.42 * taper * (dz < 0 ? 0.78 : 1);
      x += 0.2 * t * t - 0.04 * dy;
      const n = 1 + 0.02 * Math.sin(dx * 7 + dy * 5) + 0.015 * Math.sin(dz * 9 - dy * 6) + 0.01 * Math.sin(dx * 17 + dz * 13);
      return new THREE.Vector3(x * n, y * n, z * n);
    }
    const heartMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, clearcoat: 0.85, clearcoatRoughness: 0.18, emissive: 0x3a0408, emissiveIntensity: 0.5 });
    (function() {                                 // ventricules : muscle rouge sombre + graisse jaunâtre le long des sillons
      const geo = new THREE.SphereGeometry(1, 64, 48), pa = geo.attributes.position, cols = new Float32Array(pa.count * 3), v = new THREE.Vector3();
      for (let i = 0; i < pa.count; i++) {
        v.fromBufferAttribute(pa, i).normalize();
        const dx = v.x, dy = v.y, dz = v.z, P = ventPos(dx, dy, dz);
        pa.setXYZ(i, P.x, P.y, P.z);
        const m = 0.5 + 0.5 * Math.sin(dx * 13 + dy * 9) * Math.sin(dz * 11 - dx * 5), back = dz < 0 ? 0.8 : 1;
        let fat = sstep(0.3, 0.62, dy) * (0.4 + 0.6 * Math.abs(Math.sin(dx * 9 + dz * 7)));
        fat += (dz > 0.2 ? 1 : 0) * Math.max(0, 1 - Math.abs(dx - 0.15 + 0.2 * dy) * 6) * 0.5 * sstep(-0.5, 0.4, dy);
        fat = Math.min(0.85, fat);
        cols[i * 3]     = (0.36 + 0.22 * m) * back * (1 - fat) + 0.86 * fat;
        cols[i * 3 + 1] = (0.03 + 0.06 * m) * back * (1 - fat) + 0.68 * fat;
        cols[i * 3 + 2] = (0.05 + 0.04 * m) * back * (1 - fat) + 0.36 * fat;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(cols, 3)); geo.computeVertexNormals();
      anat.add(new THREE.Mesh(geo, heartMat));
    })();
    function blob(cx, cy, cz, rx, ry, rz, base, seed) {   // oreillette : masse ridée, plus sombre / violacée
      const geo = new THREE.SphereGeometry(1, 36, 26), pa = geo.attributes.position, cols = new Float32Array(pa.count * 3), v = new THREE.Vector3();
      for (let i = 0; i < pa.count; i++) {
        v.fromBufferAttribute(pa, i).normalize();
        const n = 1 + 0.07 * Math.sin(v.x * 9 + seed) * Math.sin(v.y * 8 + seed * 2) + 0.04 * Math.sin(v.z * 12 + seed);
        pa.setXYZ(i, v.x * rx * n, v.y * ry * n, v.z * rz * n);
        const f = 0.5 + 0.5 * Math.sin(v.x * 10 + v.y * 7 + seed), fat = f > 0.8 ? (f - 0.8) * 3 : 0;
        cols[i * 3] = base[0] * (0.8 + 0.35 * f) * (1 - fat) + 0.86 * fat; cols[i * 3 + 1] = base[1] * (0.8 + 0.35 * f) * (1 - fat) + 0.68 * fat; cols[i * 3 + 2] = base[2] * (0.8 + 0.35 * f) * (1 - fat) + 0.36 * fat;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(cols, 3)); geo.computeVertexNormals();
      mesh(geo, heartMat, cx, cy, cz, anat);
    }
    blob(-0.36, 0.5, 0.05, 0.24, 0.27, 0.22, [0.33, 0.04, 0.09], 3);     // oreillette droite
    blob(0.34, 0.56, 0.12, 0.17, 0.13, 0.15, [0.4, 0.05, 0.09], 7);      // auricule gauche
    blob(0.14, 0.62, -0.2, 0.3, 0.15, 0.2, [0.36, 0.04, 0.09], 5);       // oreillette gauche (derrière)
    const aortaMat = new THREE.MeshPhysicalMaterial({ color: 0x9a2220, roughness: 0.35, clearcoat: 0.6, emissive: 0x2a0406, emissiveIntensity: 0.4 });
    const venaMat = new THREE.MeshPhysicalMaterial({ color: 0x4a1636, roughness: 0.4, clearcoat: 0.5, emissive: 0x16040f, emissiveIntensity: 0.4 });
    const coronMat = std(0xa01a18, 0.35, 0, { emissive: 0x300404 });
    const capMat = std(0x3a0507, 0.55);
    function vessel(pts, rad, mat) {              // vaisseau tubulaire, bouts sectionnés (intérieur sombre)
      const cv = new THREE.CatmullRomCurve3(pts.map(function(q) { return new THREE.Vector3(q[0], q[1], q[2]); }));
      mesh(new THREE.TubeGeometry(cv, 36, rad, 12, false), mat, 0, 0, 0, anat);
      [pts[0], pts[pts.length - 1]].forEach(function(q) { mesh(new THREE.SphereGeometry(rad * 0.98, 12, 8), capMat, q[0], q[1], q[2], anat); });
    }
    vessel([[0.04, 0.5, 0], [0.06, 0.82, -0.03], [0.16, 1.05, -0.08], [0.34, 1.02, -0.12], [0.44, 0.82, -0.14], [0.46, 0.58, -0.16]], 0.1, aortaMat);   // crosse de l'aorte
    vessel([[0.12, 1.04, -0.07], [0.1, 1.27, -0.05]], 0.04, aortaMat);
    vessel([[0.22, 1.08, -0.09], [0.22, 1.32, -0.08]], 0.035, aortaMat);
    vessel([[0.3, 1.05, -0.1], [0.34, 1.26, -0.1]], 0.04, aortaMat);
    vessel([[-0.02, 0.5, 0.2], [-0.04, 0.8, 0.22], [0.04, 1.0, 0.14], [0.2, 1.06, 0.02]], 0.08, venaMat);   // artère pulmonaire
    vessel([[-0.4, 0.62, 0], [-0.42, 0.95, -0.01], [-0.42, 1.17, -0.02]], 0.075, venaMat);                  // veine cave supérieure
    vessel([[-0.3, -0.3, -0.06], [-0.3, -0.56, -0.07]], 0.07, venaMat);                                     // veine cave inférieure
    vessel([[0.3, 0.55, -0.2], [0.56, 0.62, -0.3]], 0.05, venaMat);                                         // veine pulmonaire
    function coronary(fn, n, rad) {               // artère coronaire : suit la surface du muscle
      const pts = [];
      for (let i = 0; i <= n; i++) { const d = fn(i / n).normalize(), P = ventPos(d.x, d.y, d.z); pts.push([P.x * 1.03, P.y * 1.03, P.z * 1.03]); }
      vessel(pts, rad, coronMat);
    }
    coronary(function(t) { return new THREE.Vector3(0.1 + 0.4 * t, 0.55 - 1.45 * t, 0.82 - 0.25 * t); }, 14, 0.011);   // descendante antérieure
    coronary(function(t) { return new THREE.Vector3(0.35 + 0.5 * t, 0.5 - 0.2 * t, 0.8 - 1.7 * t); }, 14, 0.01);      // circonflexe
    coronary(function(t) { return new THREE.Vector3(-0.15 - 0.7 * t, 0.5 - 0.1 * t, 0.82 - 1.1 * t); }, 14, 0.01);    // coronaire droite
    coronary(function(t) { return new THREE.Vector3(0.55 - 0.1 * t, 0.25 - 0.9 * t, 0.6 - 0.2 * t); }, 10, 0.007);    // branche marginale
    const dripMat = std(0x6e0a10, 0.25, 0, { emissive: 0x200204 });                                         // le sang goutte de la pointe
    [[0.065, 0.12], [0.05, 0.07], [0.08, 0.17]].forEach(function(d) {
      mesh(new THREE.CylinderGeometry(0.003, 0.003, d[1], 5), dripMat, d[0], -0.085 - d[1] / 2, 0.03, heartGroup);
      mesh(new THREE.SphereGeometry(0.006, 8, 6), dripMat, d[0], -0.085 - d[1], 0.03, heartGroup);
    });
    const heartKnife = makeKnife(0.3, 0.05);                                            // couteau PLANTÉ dans le coeur : la lame entre dans le muscle (puis dans le mur), seul le manche dépasse
    heartKnife.position.set(0.03, 0.035, 0.07); heartKnife.rotation.set(1.05, 0, -0.5); heartGroup.add(heartKnife);

    // veines épaisses : le coeur est relié aux 2 photos (« ils sont trop proches de Zephyr »)
    const veinMat = std(0x5c0a12, 0.3, 0.1, { emissive: 0x1c0306 });
    [-1, 1].forEach(function(sd, si) {
      [2.55, 2.0, 1.5].forEach(function(y, i) {
        const pts = [
          new THREE.Vector3(sd * 0.11, 2.12 + (i - 1) * 0.04, 0.12),
          new THREE.Vector3(sd * 0.5, (y + 2.12) / 2 - 0.1 - i * 0.03, 0.09 + 0.03 * i),
          new THREE.Vector3(sd * 0.78, y + 0.05 * (i - 1), 0.05),
          new THREE.Vector3(sd * 0.98, y, 0.035)
        ];
        const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 28, 0.008 + (i === 1 ? 0.003 : 0), 6, false), veinMat);
        wall.add(tube);
        mesh(new THREE.SphereGeometry(0.02, 8, 6), std(0x2a2a2e, 0.4, 0.7), sd * 0.98, y, 0.04);   // clou qui retient la veine sur la photo
      });
    });

    // ───────── AUTEL : étagère + bougies qui vacillent sous le coeur ─────────
    mesh(new THREE.BoxGeometry(1.1, 0.045, 0.24), std(0x2a1a12, 0.85), 0, 1.1, 0.12);
    const flames = [];
    [[-0.45, 0.16], [-0.28, 0.09], [-0.1, 0.2], [0.08, 0.12], [0.26, 0.18], [0.44, 0.1]].forEach(function(cd, i) {
      const cx = cd[0], hh = cd[1];
      mesh(new THREE.CylinderGeometry(0.024, 0.026, hh, 10), std(0xe8dcc0, 0.8), cx, 1.1225 + hh / 2, 0.12);
      mesh(new THREE.CylinderGeometry(0.008, 0.008, hh * 0.6, 6), std(0xe8dcc0, 0.8), cx + 0.022, 1.1225 + hh * 0.7, 0.14);   // coulée de cire
      const f = mesh(new THREE.SphereGeometry(0.014, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffc070 }), cx, 1.1225 + hh + 0.022, 0.12);
      f.scale.set(1, 1.9, 1); f.userData.b = f.position.y; f.userData.i = i; flames.push(f);
    });
    const altarLight = new THREE.PointLight(0xff6a50, 0, 5.5, 2);
    altarLight.position.set(0, 1.45, 0.5); wall.add(altarLight);

    // vie : le coeur bat (lub-dub), les bougies vacillent ; seulement quand la pièce est ouverte / visitée
    (function() {
      const t0 = performance.now();
      (function tick() {
        requestAnimationFrame(tick);
        const on = isActive();
        if (!on) { altarLight.intensity = 0; return; }
        const t = (performance.now() - t0) / 1000;
        const ph = (t % 1.05) / 1.05;
        const b = Math.exp(-Math.pow((ph - 0.08) * 14, 2)) + 0.65 * Math.exp(-Math.pow((ph - 0.30) * 14, 2));
        anat.scale.setScalar(0.16 * (1 + 0.07 * b));
        heartMat.emissiveIntensity = 0.5 + 1.0 * b;
        altarLight.intensity = 1.05 + 0.3 * Math.sin(t * 13) + 0.18 * Math.sin(t * 31.7);
        for (let i = 0; i < flames.length; i++) {
          const f = flames[i], k = 1 + 0.25 * Math.sin(t * (9 + i * 2.3) + i);
          f.scale.set(k, 1.9 * (0.85 + 0.3 * Math.sin(t * (11 + i * 1.7))), k);
          f.position.x += 0; f.rotation.z = 0.15 * Math.sin(t * (7 + i));
        }
      })();
    })();

    function build(ph, texture, asp) {
      const maxW = 1.1, maxH = 1.45;
      let w = maxW, h = w / asp; if (h > maxH) { h = maxH; w = h * asp; }
      const grp = new THREE.Group(); grp.position.set(ph.x, 1.95, 0.014); grp.rotation.z = ph.tilt; wall.add(grp);
      mesh(new THREE.PlaneGeometry(w + 0.12, h + 0.12), std(0xcfc4aa, 0.95), 0, 0, 0, grp);          // bord de papier jauni
      mesh(new THREE.PlaneGeometry(w + 0.02, h + 0.02), std(0x1a0507, 0.9), 0, 0, 0.0015, grp);       // fond sombre : on le voit dans les coupures
      if (texture) {
        // la photo est DÉCOUPÉE en 3 bandes, décalées et de travers, recollées au scotch
        const cuts = [[0, 0.36, 0.0, 0.02], [0.36, 0.68, -0.055, -0.05], [0.68, 1, 0.03, 0.035]];
        cuts.forEach(function(ct, i) {
          const tx = texture.clone(); tx.needsUpdate = true;
          tx.repeat.set(ct[1] - ct[0], 1); tx.offset.set(ct[0], 0);
          const sw = w * (ct[1] - ct[0]);
          const m = mesh(new THREE.PlaneGeometry(sw, h), std(0xffffff, 0.85, 0, { map: tx, emissive: 0xffffff, emissiveMap: tx, emissiveIntensity: 0.16 }),
            -w / 2 + (ct[0] + ct[1]) / 2 * w + 0.012 * (i - 1), ct[2], 0.003 + i * 0.0008, grp);
          m.rotation.z = ct[3];
        });
        [0.36, 0.68].forEach(function(u, i) {                                                          // scotch en travers des coupures
          [-0.22, 0.2].forEach(function(yy, j) {
            const tape = mesh(new THREE.PlaneGeometry(0.17, 0.05), std(0xb9a77a, 0.9, 0, { transparent: true, opacity: 0.82 }), -w / 2 + u * w, yy * h + (j ? 0.03 : -0.02), 0.012, grp);
            tape.rotation.z = 1.35 + i * 0.25 + j * 0.2;
          });
        });
      } else {
        mesh(new THREE.PlaneGeometry(w, h), std(0x201a1a, 0.9), 0, 0, 0.003, grp);
      }
      mesh(new THREE.PlaneGeometry(w * 1.04, h * 1.04), std(0xffffff, 0.8, 0, Object.assign({ map: damageTex(ph.seed) }, glue)), 0, 0, 0.015, grp);
      [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(function(sg) {
        mesh(new THREE.SphereGeometry(0.016, 8, 6), std(0x8a0f0f, 0.4, 0.2), sg[0] * (w / 2 + 0.035), sg[1] * (h / 2 + 0.035), 0.02, grp);
      });
      [[w * 0.22, -h * 0.12, -0.55], [-w * 0.26, h * 0.22, 0.7], [w * 0.05, -h * 0.34, 0.15]].forEach(function(kp, i) {
        const kn = makeKnife(0.26 - i * 0.03, 0.05);
        kn.position.set(kp[0], kp[1], 0.035); kn.rotation.set(0.45, 0, kp[2]); grp.add(kn);
      });
      // mèche de cheveux de la victime, scotchée en haut sur le côté extérieur
      const sd = ph.x < 0 ? -1 : 1;
      const hair = mesh(new THREE.PlaneGeometry(0.34, 0.68), std(0xffffff, 0.7, 0, Object.assign({ map: hairTex(ph.hair, ph.seed + 3) }, glue)), sd * (w / 2 + 0.09), h / 2 - 0.3, 0.022, grp);
      hair.rotation.z = sd * 0.06;
      const ht = mesh(new THREE.PlaneGeometry(0.16, 0.05), std(0xb9a77a, 0.9, 0, { transparent: true, opacity: 0.85 }), sd * (w / 2 + 0.09), h / 2 + 0.02, 0.03, grp);
      ht.rotation.z = -sd * 0.15;
      const nameTex = canvasTex(512, 128, function(c, cw, ch) {
        c.fillStyle = '#d8cdb0'; c.fillRect(0, 0, cw, ch);
        for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(90,70,40,' + (0.03 + Math.random() * 0.06) + ')'; c.fillRect(Math.random() * cw, Math.random() * ch, 30, 12); }
        c.strokeStyle = 'rgba(70,50,30,0.5)'; c.lineWidth = 3; c.strokeRect(2, 2, cw - 4, ch - 4);
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = 'bold ' + (ph.name.length > 8 ? 56 : 76) + 'px "Courier New", monospace';
        c.fillStyle = '#14090a'; c.fillText(ph.name, cw / 2, ch / 2 + 2);
        c.strokeStyle = 'rgba(110,10,10,0.95)'; c.lineWidth = 6;
        c.beginPath(); c.moveTo(cw * 0.1, ch * 0.5); c.lineTo(cw * 0.9, ch * 0.44); c.stroke();
        c.beginPath(); c.moveTo(cw * 0.12, ch * 0.88); c.lineTo(cw * 0.88, ch * 0.82); c.stroke();
      });
      const label = mesh(new THREE.PlaneGeometry(0.86, 0.215), std(0xffffff, 0.9, 0, { map: nameTex }), 0, -h / 2 - 0.2, 0.004, grp);
      label.rotation.z = -ph.tilt * 2 + 0.02;
      [[-1, 0.1], [1, 0.1]].forEach(function(sg) {
        const tape = mesh(new THREE.PlaneGeometry(0.1, 0.04), std(0xb9a77a, 0.9, 0, { transparent: true, opacity: 0.8 }), sg[0] * 0.42, -h / 2 - 0.12, 0.007, grp);
        tape.rotation.z = sg[0] * 0.6;
      });
      const botY = 1.95 - h / 2 - 0.3;
      mesh(new THREE.PlaneGeometry(0.92, botY), std(0xffffff, 0.5, 0, Object.assign({ map: dripTex }, glue)), ph.x, botY / 2, 0.008);
      const pool = mesh(new THREE.PlaneGeometry(1.1, 1.1), std(0xffffff, 0.3, 0.1, Object.assign({ map: poolTex }, glue)), ph.x, 0.006, 0.32);
      pool.rotation.x = -Math.PI / 2;
    }
    PHOTOS.forEach(function(ph) {
      new THREE.TextureLoader().load(ph.file, function(t) {
        if (THREE.SRGBColorSpace !== undefined && 'colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace;
        else if (THREE.sRGBEncoding !== undefined) t.encoding = THREE.sRGBEncoding;
        const im = t.image;
        build(ph, t, (im && im.width && im.height) ? im.width / im.height : 0.75);
      }, undefined, function() {
        console.warn('[hateroom] photo introuvable : ' + ph.file);
        build(ph, null, 0.75);
      });
    });
  })();

  // ─── sons (WebAudio, rien à charger) ─────────────────────────────────
  const ACtx = window.AudioContext || window.webkitAudioContext;
  let actx = null;
  function audio() {
    if (!ACtx) return null;
    if (!actx) { try { actx = new ACtx(); } catch (e) { return null; } }
    if (actx.state === 'suspended') { try { actx.resume(); } catch (e) { /* ignore */ } }
    return actx;
  }
  function sndTone(f0, f1, dur, vol, type) {
    const a = audio(); if (!a) return;
    const t = a.currentTime, os = a.createOscillator(), gn = a.createGain();
    os.type = type || 'sine';
    os.frequency.setValueAtTime(f0, t);
    os.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    gn.gain.setValueAtTime(vol, t);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    os.connect(gn); gn.connect(a.destination);
    os.start(t); os.stop(t + dur + 0.02);
  }
  function sndNoise(dur, vol, lp, power) {
    const a = audio(); if (!a) return;
    const t = a.currentTime, len = Math.floor(a.sampleRate * dur);
    const buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, power || 3);
    const s = a.createBufferSource(), f = a.createBiquadFilter(), gn = a.createGain();
    s.buffer = buf; f.type = 'lowpass'; f.frequency.value = lp || 3000; gn.gain.value = vol;
    s.connect(f); f.connect(gn); gn.connect(a.destination);
    s.start(t);
  }
  function sndShot() { sndNoise(0.35, 0.8, 4200, 3); sndTone(140, 40, 0.28, 0.6); }
  function sndClick() { sndTone(1800, 900, 0.05, 0.12, 'square'); }
  function sndReload() { sndTone(700, 400, 0.06, 0.15, 'square'); setTimeout(function() { sndTone(500, 250, 0.08, 0.18, 'square'); }, 380); }
  let thudCool = 0;
  function sndThud(v) { if (thudCool > 0) return; thudCool = 0.12; sndTone(120, 45, 0.2, clamp(v, 0.04, 0.35)); sndNoise(0.08, clamp(v * 0.5, 0.02, 0.15), 900, 2); }
  
  // ======================================================================
  // SANG : gouttes qui volent, flaques par terre, taches sur les murs
  // ======================================================================
  const decalGeo = new THREE.CircleGeometry(1, 14);
  const dropGeo = new THREE.SphereGeometry(0.012, 6, 5);
  const bloodMat = new THREE.MeshBasicMaterial({ color: 0x5c0707 });
  const puddleMat = new THREE.MeshBasicMaterial({ color: 0x4a0505, transparent: true, opacity: 0.93, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const splatMat = new THREE.MeshBasicMaterial({ color: 0x500606, transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const holeMat = new THREE.MeshBasicMaterial({ color: 0x0b0908, transparent: true, opacity: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 });
  const woundMat = new THREE.MeshBasicMaterial({ color: 0x300303, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
  const haloMat = new THREE.MeshBasicMaterial({ color: 0x7d0d0d, transparent: true, opacity: 0.85, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 });

  const drops = [], dropPool = [];
  const puddles = [];
  const wallDecals = [];
  const FLOOR_DECAL_Y = 0.02;

  function spawnDrop(x, y, z, vx, vy, vz, s) {
    let d = dropPool.pop();
    if (!d) {
      if (drops.length > 240) return;
      d = { m: new THREE.Mesh(dropGeo, bloodMat), vx: 0, vy: 0, vz: 0 };
      g.add(d.m);
    }
    d.m.visible = true;
    d.m.position.set(x, y, z);
    d.m.scale.setScalar(s || 1);
    d.vx = vx; d.vy = vy; d.vz = vz;
    drops.push(d);
  }
  function landOnFloor(x, z) {
    for (let i = 0; i < puddles.length; i++) {
      const p = puddles[i], dx = x - p.x, dz = z - p.z;
      if (dx * dx + dz * dz < p.r * p.r * 0.7) {
        p.r = Math.min(0.42, p.r + 0.007);
        p.m.scale.set(p.r * p.ex, p.r * p.ey, 1);
        return;
      }
    }
    let m;
    if (puddles.length >= 90) { const old = puddles.shift(); m = old.m; } else { m = new THREE.Mesh(decalGeo, puddleMat); m.rotation.x = -Math.PI / 2; g.add(m); }
    const p = { m: m, x: x, z: z, r: 0.03 + Math.random() * 0.03, ex: 0.8 + Math.random() * 0.5, ey: 0.8 + Math.random() * 0.5 };
    m.position.set(x, FLOOR_DECAL_Y + (puddles.length % 7) * 0.0004, z);
    m.rotation.z = Math.random() * 6.28;
    m.scale.set(p.r * p.ex, p.r * p.ey, 1);
    puddles.push(p);
  }
  function wallDecal(px, py, pz, nx, ny, nz, size, mat) {
    let m;
    if (wallDecals.length >= 80) m = wallDecals.shift(); else { m = new THREE.Mesh(decalGeo, mat); g.add(m); }
    m.material = mat;
    _v1.set(nx, ny, nz);
    m.quaternion.setFromUnitVectors(ZAX, _v1);
    m.position.set(px + nx * 0.006, py + ny * 0.006, pz + nz * 0.006);
    m.scale.set(size * (0.8 + Math.random() * 0.5), size * (0.8 + Math.random() * 0.5), 1);
    wallDecals.push(m);
  }
  function hitWall(px, py, pz, nx, ny, nz) {   // une goutte touche un mur / le plafond
    wallDecal(px, py, pz, nx, ny, nz, 0.015 + Math.random() * 0.03, splatMat);
  }
  function updateDrops(dt) {
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i], p = d.m.position;
      d.vy -= 9.8 * dt;
      p.x += d.vx * dt; p.y += d.vy * dt; p.z += d.vz * dt;
      let dead = false;
      if (p.y <= FLOOR_DECAL_Y) { landOnFloor(p.x, p.z); dead = true; }
      else if (p.x < BX0) { hitWall(BX0, p.y, p.z, 1, 0, 0); dead = true; }
      else if (p.x > BX1) { hitWall(BX1, p.y, p.z, -1, 0, 0); dead = true; }
      else if (p.z < BZ0) { hitWall(p.x, p.y, BZ0, 0, 0, 1); dead = true; }
      else if (p.z > BZ1) { hitWall(p.x, p.y, BZ1, 0, 0, -1); dead = true; }
      else if (p.y > H - 0.03) { hitWall(p.x, H - 0.03, p.z, 0, -1, 0); dead = true; }
      if (dead) { d.m.visible = false; dropPool.push(d); drops.splice(i, 1); }
    }
  }
  function spray(x, y, z, dx, dy, dz, n, power) {   // d = direction du tir (repère local)
    for (let i = 0; i < n; i++) {
      const sp = power * (0.4 + Math.random());
      spawnDrop(x, y, z,
        dx * sp + (Math.random() - 0.5) * 1.6,
        dy * sp + 0.3 + Math.random() * 1.2,
        dz * sp + (Math.random() - 0.5) * 1.6,
        0.6 + Math.random() * 1.3);
    }
  }

  // Table (boîte immobile : le joueur et la poupée ne passent pas à travers)
  const TH = 0.78, TX0 = X1 - 0.95, TX1 = X1 - 0.2, TZ0 = CZ + 0.6, TZ1 = CZ + 2.2;

  // objet tenu en main (la poupée vaudou)
  let held = null;              // { doll: true }
  let heldDist = 1.4;
  const target = new THREE.Vector3();

  function updateTarget() {
    camera.getWorldPosition(_v1);
    camera.getWorldDirection(_v2);
    target.copy(_v1).addScaledVector(_v2, heldDist);
    target.y = Math.max(0.25, target.y - 0.15);
    g.worldToLocal(target);
  }

  // ======================================================================
  // ROBIN + BURNED TOAST : les vrais modèles FBX (avatars/Robin/base.fbx, avatars/BurnedToast/base.fbx)
  // Ils sont posés UNE SEULE FOIS par code, en tournant leurs os : aucune animation, ils restent figés.
  //   Robin        : assise par terre, le dos contre le mur du fond, les poignets enchaînés au mur
  //   Burned Toast : pendue par le cou à une corde fixée au plafond
  // Si des os ne sont pas reconnus, leurs noms s'affichent dans la console du navigateur (F12) : le modèle
  // reste alors en T-pose, et il suffit de me copier cette liste pour que j'adapte les noms.
  // Réglages : « height » = taille du personnage en mètres, « lift » = hauteur des pieds au-dessus du sol.
  // ======================================================================
  const ACTOR_DIR = 'avatars/';
  const XAX = new THREE.Vector3(1, 0, 0);
  const actorBoxes = [];      // boîtes de tir autour des membres (repère local de g)
  const _qr = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _qc = new THREE.Quaternion();
  const metalMat = std(0x8c9096, 0.45, 0.35);
  const ropeMat = std(0x6b5a3a, 0.95);

  // ─── outils de pose : marchent quel que soit le repère local des os ───
  function V(x, y, z) { return new THREE.Vector3(x, y, z); }
  function wpos(obj) { return obj.getWorldPosition(new THREE.Vector3()); }
  function applyWorldRot(bone, q) {           // tourne un os avec une rotation donnée dans le repère du monde
    bone.getWorldQuaternion(_qb);
    _qb.premultiply(q);
    if (bone.parent) { bone.parent.getWorldQuaternion(_qc); _qc.invert(); _qb.premultiply(_qc); }
    bone.quaternion.copy(_qb);
    bone.updateMatrixWorld(true);
  }
  function aimBone(bone, child, dir) {            // l'os pointe vers `dir` (de lui vers son enfant)
    const from = wpos(child).sub(wpos(bone));
    if (from.lengthSq() < 1e-10 || dir.lengthSq() < 1e-10) return;
    _qr.setFromUnitVectors(from.normalize(), dir.clone().normalize());
    applyWorldRot(bone, _qr);
  }
  function tilt(bone, axis, ang) {            // penche un os autour d'un axe du monde
    if (!bone) return;
    _qr.setFromAxisAngle(axis, ang);
    applyWorldRot(bone, _qr);
  }
  function reach(upper, fore, hand, T, hint) { // bras à 2 os : le poignet va en T, le coude plie vers `hint`
    const S = wpos(upper), E = wpos(fore), W = wpos(hand);
    const a = S.distanceTo(E), b = E.distanceTo(W);
    const dir = T.clone().sub(S);
    let d = dir.length();
    if (d < 1e-6) return;
    dir.multiplyScalar(1 / d);
    d = Math.min(Math.max(d, Math.abs(a - b) + 0.005), a + b - 0.002);
    const x = (a * a - b * b + d * d) / (2 * d), hh = Math.sqrt(Math.max(0, a * a - x * x));
    const pole = hint.clone().addScaledVector(dir, -hint.dot(dir));
    if (pole.lengthSq() < 1e-6) pole.set(0, -1, 0);
    pole.normalize();
    const elbow = S.clone().addScaledVector(dir, x).addScaledVector(pole, hh);
    aimBone(upper, fore, elbow.clone().sub(S));
    aimBone(fore, hand, S.clone().addScaledVector(dir, d).sub(wpos(fore)));
  }

  // ─── reconnaissance des os (Mixamo, Blender, Hyper3D... : on cherche par le nom) ───
  function boneDepth(b) { let d = 0; while (b.parent) { b = b.parent; d++; } return d; }
  function plainName(b) { return b.name.replace(/^mixamorig[:_]?/i, '').toLowerCase(); }
  function sideOf(name) {                     // 1 = gauche du personnage, -1 = droite, 0 = au milieu
    const n = name.replace(/^mixamorig[:_]?/i, '');
    if (/left/i.test(n) || /(^|[^A-Za-z])l([^A-Za-z]|$)/i.test(n) || /[a-z]L(\d|$)/.test(n)) return 1;
    if (/right/i.test(n) || /(^|[^A-Za-z])r([^A-Za-z]|$)/i.test(n) || /[a-z]R(\d|$)/.test(n)) return -1;
    return 0;
  }
  function pick(list, side, test) {           // l'os dont le nom convient, le plus « simple » (nom le plus court)
    let best = null, bn = '';
    for (let i = 0; i < list.length; i++) {
      const b = list[i], n = plainName(b);
      if (sideOf(b.name) !== side || !test(n)) continue;
      if (!best || n.length < bn.length || (n.length === bn.length && boneDepth(b) < boneDepth(best))) { best = b; bn = n; }
    }
    return best;
  }
  const NOT_LIMB = /thumb|index|middle|ring|pinky|pinkie|finger|toe|twist|roll|nub|end$/;
  function rigOf(root) {
    const list = [];
    root.traverse(function(b) { if (b.isBone) list.push(b); });
    const R = { all: list, L: {}, R: {} };
    R.head = pick(list, 0, function(n) { return /head/.test(n) && !/top|end|nub|tip/.test(n); });
    R.neck = pick(list, 0, function(n) { return /neck/.test(n) && !/twist/.test(n); });
    R.hips = pick(list, 0, function(n) { return /hips|pelvis/.test(n); });
    R.spine = list.filter(function(b) { return /spine|chest|torso/.test(plainName(b)) && sideOf(b.name) === 0; })
      .sort(function(a, b) { return boneDepth(a) - boneDepth(b); });
    [[R.L, 1], [R.R, -1]].forEach(function(p) {
      const l = p[0], s = p[1];
      l.arm = pick(list, s, function(n) { return /arm/.test(n) && !/fore|lower|armature|hand|twist|roll/.test(n) && !NOT_LIMB.test(n); });
      l.fore = pick(list, s, function(n) { return /fore_?arm|lower_?arm/.test(n) && !/twist|roll/.test(n); });
      l.hand = pick(list, s, function(n) { return /hand|wrist/.test(n) && !NOT_LIMB.test(n); });
      l.thigh = pick(list, s, function(n) { return /upleg|up_leg|upper_?leg|thigh/.test(n) && !/twist|roll/.test(n); });
      l.shin = pick(list, s, function(n) { return (/calf|shin|lower_?leg/.test(n) || (/leg/.test(n) && !/up|thigh/.test(n))) && !/twist|roll/.test(n); });
      l.foot = pick(list, s, function(n) { return /foot|ankle/.test(n) && !/toe/.test(n); });
    });
    return R;
  }
  function rigOK(R) {
    if (!R.head) return false;
    return [R.L, R.R].every(function(l) { return l.arm && l.fore && l.hand && l.thigh && l.shin; });
  }

  // ─── boîte englobante du corps DANS SA POSE (en tenant compte des os) ───
  function posedBounds(root) {
    root.updateMatrixWorld(true);
    const box = new THREE.Box3(), v = new THREE.Vector3(), acc = new THREE.Vector3(), tmp = new THREE.Vector3();
    root.traverse(function(m) {
      if (!m.isMesh || !m.geometry || !m.geometry.attributes.position) return;
      const pos = m.geometry.attributes.position, A = m.geometry.attributes;
      if (m.isSkinnedMesh && m.skeleton && A.skinIndex && A.skinWeight) {
        const bones = m.skeleton.bones, inv = m.skeleton.boneInverses, bm = [];
        for (let j = 0; j < bones.length; j++) bm.push(new THREE.Matrix4().multiplyMatrices(bones[j].matrixWorld, inv[j]));
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i).applyMatrix4(m.bindMatrix);
          acc.set(0, 0, 0);
          for (let k = 0; k < 4; k++) {
            const w = A.skinWeight.array[i * 4 + k], mat = bm[A.skinIndex.array[i * 4 + k]];
            if (w > 0 && mat) acc.addScaledVector(tmp.copy(v).applyMatrix4(mat), w);
          }
          acc.applyMatrix4(m.bindMatrixInverse).applyMatrix4(m.matrixWorld);
          box.expandByPoint(acc);
        }
      } else {
        for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); box.expandByPoint(v); }
      }
    });
    return box;
  }

  // ─── textures du dossier du personnage (texture_diffuse / normal / roughness / metallic) ───
  function dressModel(model, dir) {
    const tl = new THREE.TextureLoader();
    function load(file, srgb, apply) {
      tl.load(dir + file, function(t) {
        if (srgb) {
          if (THREE.SRGBColorSpace !== undefined && 'colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace;
          else if (THREE.sRGBEncoding !== undefined) t.encoding = THREE.sRGBEncoding;
        }
        apply(t);
      }, undefined, function() { /* pas de fichier : on garde la texture du FBX */ });
    }
    model.traverse(function(m) {
      if (!m.isMesh) return;
      if (m.isSkinnedMesh) m.frustumCulled = false;     // le corps est posé hors de sa boîte d'origine : on ne le masque jamais
      // FBXLoader fabrique des MeshPhongMaterial (brillants, avec « shininess ») : c'est ça qui donne l'effet peau huileuse.
      // On les remplace par un matériau mat (MeshStandardMaterial, rugosité haute, aucun métal).
      const old = Array.isArray(m.material) ? m.material : [m.material];
      const fresh = old.map(function(o) {
        const mt = new THREE.MeshStandardMaterial({
          color: 0xffffff, roughness: 0.92, metalness: 0,
          side: o && o.side !== undefined ? o.side : THREE.FrontSide,
          transparent: !!(o && o.transparent), opacity: o && o.opacity !== undefined ? o.opacity : 1,
          alphaTest: o && o.alphaTest ? o.alphaTest : 0
        });
        if (m.isSkinnedMesh) mt.skinning = true;                  // indispensable avec les anciennes versions de three : sans ça le corps reste dans sa pose d'origine
        if (o && o.map) mt.map = o.map;                           // texture d'origine du FBX en attendant celle du dossier
        load('texture_diffuse.png', true, function(t) { mt.map = t; mt.needsUpdate = true; });
        load('texture_normal.png', false, function(t) { mt.normalMap = t; mt.normalScale.set(0.6, 0.6); mt.needsUpdate = true; });
        return mt;
      });
      m.material = Array.isArray(m.material) ? fresh : fresh[0];
    });
  }

  // ─── accessoires : chaîne (maillons), menotte ───
  function buildChain(parent, a, b, u) {
    const len = a.distanceTo(b), n = Math.max(3, Math.round(len / (0.026 * u)));
    const sag = Math.min(0.05 * u, len * 0.25), pts2 = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, p = new THREE.Vector3().lerpVectors(a, b, t);
      p.y -= sag * 4 * t * (1 - t);
      pts2.push(p);
    }
    const geo = new THREE.TorusGeometry(0.011 * u, 0.0028 * u, 6, 10);
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(geo, metalMat);
      const d = new THREE.Vector3().subVectors(pts2[i + 1], pts2[i]);
      m.position.addVectors(pts2[i], pts2[i + 1]).multiplyScalar(0.5);
      m.scale.set(1.5, 1, 1);
      m.quaternion.setFromUnitVectors(XAX, d.normalize());
      if (i % 2) m.rotateOnAxis(XAX, Math.PI / 2);
      parent.add(m);
    }
  }
  // chaîne posée le long d'une ligne brisée (maillons réguliers, orientés selon la ligne)
  function chainAlong(parent, pts, u) {
    const step = 0.019 * u, geo = new THREE.TorusGeometry(0.0105 * u, 0.0028 * u, 6, 10);
    let carry = 0, k = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], d = new THREE.Vector3().subVectors(b, a), L = d.length();
      if (L < 1e-6) continue;
      d.normalize();
      let t = step - carry;
      while (t <= L) {
        const m = new THREE.Mesh(geo, metalMat);
        m.position.copy(a).addScaledVector(d, t);
        m.scale.set(1.5, 1, 1);
        m.quaternion.setFromUnitVectors(XAX, d);
        if (k++ % 2) m.rotateOnAxis(XAX, Math.PI / 2);
        parent.add(m);
        t += step;
      }
      carry = L - (t - step);
    }
  }
  // menotte + chaîne qui descend de l'anneau du mur, puis s'ENROULE plusieurs fois autour du poignet
  function buildCuff(parent, wrist, towardElbow, u, anchor) {
    const r = 0.044 * u;                                          // un peu plus large que le poignet, pour qu'on la voie
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.0085 * u, 8, 18), metalMat);
    ring.position.copy(wrist).addScaledVector(towardElbow, 0.02 * u);
    ring.quaternion.setFromUnitVectors(ZAX, towardElbow);
    parent.add(ring);
    const e1 = new THREE.Vector3().crossVectors(towardElbow, XAX);
    if (e1.lengthSq() < 1e-4) e1.crossVectors(towardElbow, ZAX);
    e1.normalize();
    const e2 = new THREE.Vector3().crossVectors(towardElbow, e1).normalize();
    const helix = [], N = 40, turns = 2.4;
    for (let i = 0; i <= N; i++) {
      const t = i / N, ang = t * turns * Math.PI * 2, c = wrist.clone().addScaledVector(towardElbow, (0.045 + 0.13 * t) * u);
      helix.push(c.addScaledVector(e1, Math.cos(ang) * r * 1.02).addScaledVector(e2, Math.sin(ang) * r * 1.02));
    }
    const path = [], n = 10, start = helix[0];
    for (let i = 0; i <= n; i++) {                                // du mur jusqu'au début de l'enroulement, un peu détendue
      const t = i / n, p = new THREE.Vector3().lerpVectors(anchor, start, t);
      p.y -= 0.05 * u * 4 * t * (1 - t);
      path.push(p);
    }
    chainAlong(parent, path.concat(helix), u);
  }


  // ─── enregistre les boîtes de tir + le collider du personnage (une fois placé) ───
  function registerActor(holder, R, bounds, u, seg) {
    holder.updateMatrix();
    seg.forEach(function(s) {
      const bx = new THREE.Box3().setFromPoints([s[0].clone().applyMatrix4(holder.matrix), s[1].clone().applyMatrix4(holder.matrix)]);
      bx.expandByScalar(s[2] * u);
      actorBoxes.push(bx);
    });
    const bb = bounds.clone().applyMatrix4(holder.matrix);
    if (o.addCollider) o.addCollider({ x0: bb.min.x - 0.05, x1: bb.max.x + 0.05, z0: bb.min.z - 0.05, z1: bb.max.z + 0.05 });
  }
  function segmentsOf(R) {                    // [point A, point B, rayon] pour chaque membre, dans le repère du modèle
    const seg = [];
    function add(a, c, r) { if (a) seg.push([wpos(a), wpos(c || a), r]); }
    add(R.head, null, 0.13);
    add(R.hips, R.neck || R.head, 0.17);
    [R.L, R.R].forEach(function(l) {
      add(l.arm, l.fore, 0.06); add(l.fore, l.hand, 0.05);
      add(l.thigh, l.shin, 0.09); add(l.shin, l.foot, 0.07); add(l.foot, null, 0.08);
    });
    return seg;
  }

  // ======================================================================
  // ROBIN : assise par terre, dos au mur, poignets enchaînés
  // ======================================================================
  function poseRobin(R, u, holder) {
    [[R.L, 1], [R.R, -1]].forEach(function(p) {
      const l = p[0], s = p[1];
      aimBone(l.thigh, l.shin, V(s * 0.20, 0.10, 1));                  // jambes devant elle, un peu écartées
      if (l.foot) aimBone(l.shin, l.foot, V(s * 0.26, -0.06, 1));
    });
    R.spine.slice(0, 3).forEach(function(sp) { tilt(sp, XAX, 0.06); });   // dos un peu voûté
    tilt(R.neck, XAX, 0.15);
    tilt(R.head, XAX, 0.42);                                      // la tête tombe en avant
    tilt(R.head, ZAX, -0.16);
    const backZ = posedBounds(holder).min.z;                      // le dos : c'est là qu'est le mur
    [[R.L, 1], [R.R, -1]].forEach(function(p) {                   // bras levés en V, poignets contre le mur
      const l = p[0], s = p[1];
      const S = wpos(l.arm), len = S.distanceTo(wpos(l.fore)) + wpos(l.fore).distanceTo(wpos(l.hand));
      reach(l.arm, l.fore, l.hand, V(S.x + s * 0.55 * len, S.y + 0.52 * len, backZ + 0.05 * u), V(s * 0.4, -1, 0.1));
    });
  }
  function finishRobin(holder, R, bounds, u, ok) {
    const wallZ = bounds.min.z - 0.012;                           // plan du mur (repère du modèle)
    if (ok) {
      [[R.L, 1], [R.R, -1]].forEach(function(p) {
        const l = p[0], s = p[1];
        const W = wpos(l.hand), E = wpos(l.fore), dir = E.clone().sub(W).normalize();
        const A = V(W.x + s * 0.03 * u, W.y + 0.17 * u, wallZ + 0.01);
        const plate = new THREE.Mesh(new THREE.BoxGeometry(0.09 * u, 0.09 * u, 0.012), metalMat);
        plate.position.set(A.x, A.y, wallZ + 0.006); holder.add(plate);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.022 * u, 0.005 * u, 8, 14), metalMat);
        ring.position.set(A.x, A.y, wallZ + 0.02); holder.add(ring);
        buildCuff(holder, W, dir, u, V(A.x, A.y - 0.02 * u, A.z + 0.01));
      });
    }
    const seg = segmentsOf(R);
    holder.rotation.y = Math.PI;                                  // elle regarde vers la porte
    holder.position.set(HX + 1.0 + (bounds.min.x + bounds.max.x) / 2, 0, Z1 - 0.005 + wallZ);
    registerActor(holder, R, bounds, u, seg);
  }

  // ======================================================================
  // BURNED TOAST : pendue par le cou à une corde fixée au plafond
  // ======================================================================
  function poseToast(R, u, holder) {
    [[R.L, 1], [R.R, -1]].forEach(function(p) {
      const l = p[0], s = p[1];
      aimBone(l.arm, l.fore, V(s * 0.10, -1, 0.05));                  // bras qui pendent
      aimBone(l.fore, l.hand, V(s * 0.06, -1, 0.12));
      aimBone(l.thigh, l.shin, V(s * 0.03, -1, 0));                   // jambes droites
      if (l.foot) { aimBone(l.shin, l.foot, V(s * 0.02, -1, 0.04)); tilt(l.foot, XAX, 0.7); }   // pointes des pieds vers le bas
    });
    R.spine.slice(0, 2).forEach(function(sp) { tilt(sp, XAX, 0.05); });
    tilt(R.head, XAX, 0.55);                                      // tête penchée
    tilt(R.head, ZAX, 0.22);
  }
  function finishToast(holder, R, bounds, u, ok) {
    const nk = R.neck ? wpos(R.neck) : null, hd = R.head ? wpos(R.head) : null;
    const mid = (nk && hd) ? nk.clone().add(hd).multiplyScalar(0.5) : (hd ? hd.clone().sub(V(0, 0.06 * u, 0)) : V(0, bounds.max.y - 0.2 * u, 0));
    const top = H - 0.02;
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.03, 14), metalMat);
    plate.position.set(mid.x, H - 0.015, mid.z); holder.add(plate);
    const rl = top - (mid.y + 0.03 * u);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, rl, 8), ropeMat);
    rope.position.set(mid.x, mid.y + 0.03 * u + rl / 2, mid.z); holder.add(rope);
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.05 * u, 0.012, 8, 18), ropeMat);
    loop.rotation.x = Math.PI / 2; loop.position.set(mid.x, mid.y, mid.z); holder.add(loop);
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), ropeMat);
    knot.position.set(mid.x, mid.y + 0.04 * u, mid.z); holder.add(knot);
    const seg = segmentsOf(R);
    holder.rotation.y = Math.PI;                                  // elle regarde vers la porte
    holder.position.set(HX - 2.4 + mid.x, 0, Z1 - 1.35 + mid.z);
    registerActor(holder, R, bounds, u, seg);
  }

  // ─── chargement + mise en place ───
  function buildActor(fbx, cfg) {
    const holder = new THREE.Group();
    holder.add(fbx);
    dressModel(fbx, ACTOR_DIR + cfg.dir + '/');
    let b = posedBounds(holder);
    const h0 = b.max.y - b.min.y;
    if (h0 > 1e-4) fbx.scale.multiplyScalar(cfg.height / h0);     // quelle que soit l'échelle du FBX : on la ramène à la taille voulue
    holder.updateMatrixWorld(true);
    const u = cfg.height / 1.6;
    const R = rigOf(fbx);
    const names = R.all.map(function(x) { return x.name; });
    const hl = R.L.hand || R.L.arm, hr = R.R.hand || R.R.arm;
    if (hl && hr && wpos(hl).x < wpos(hr).x) { fbx.rotation.y += Math.PI; holder.updateMatrixWorld(true); }   // il doit regarder vers +z
    const ok = rigOK(R);
    if (ok) cfg.pose(R, u, holder);
    else console.warn('[hateroom] ' + cfg.name + ' : os non reconnus (' + names.length + ' os). Liste :', names.join(', '));
    b = posedBounds(holder);
    fbx.position.y += cfg.lift - b.min.y;                         // pieds / fesses sur le sol (ou un peu au-dessus)
    holder.updateMatrixWorld(true);
    b = posedBounds(holder);
    cfg.finish(holder, R, b, u, ok);
    g.add(holder);
  }
  function importFirst(list, key, cb) {
    (function essayer(i) {
      if (i >= list.length) { cb(null); return; }
      import(list[i]).then(function(m) { const L = m[key] || (m.default && m.default[key]); if (L) cb(L); else essayer(i + 1); })
        .catch(function() { essayer(i + 1); });
    })(0);
  }
  const FBX_SRC = ['three/addons/loaders/FBXLoader.js', 'three/examples/jsm/loaders/FBXLoader.js', 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/FBXLoader.js'];
  const GLTF_SRC = ['three/addons/loaders/GLTFLoader.js', 'three/examples/jsm/loaders/GLTFLoader.js', 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js'];
  // Lit le fichier, regarde ce qu'il contient VRAIMENT (FBX binaire, FBX texte, GLB...) et le charge avec le bon chargeur.
  function loadActor(cfg, done) {
    const url = ACTOR_DIR + cfg.dir + '/base.fbx', path = ACTOR_DIR + cfg.dir + '/';
    function fail(msg, extra) { console.warn('[hateroom] ' + cfg.name + ' : ' + msg, extra || ''); done(); }
    function place(obj) { try { buildActor(obj, cfg); } catch (e) { console.warn('[hateroom] ' + cfg.name + ' : erreur pendant la mise en place', e); } done(); }
    // XMLHttpRequest + paramètre d'URL : hors-ligne.js/loader.js interceptent fetch et se souviennent des FBX déjà échoués ("ne sera plus redemandé")
    new Promise(function(res, rej) {
      const x = new XMLHttpRequest();
      x.open('GET', url + '?bt=' + Date.now()); x.responseType = 'arraybuffer';
      x.onload = function() { if (x.status >= 200 && x.status < 300) res(x.response); else rej(new Error('HTTP ' + x.status)); };
      x.onerror = function() { rej(new Error('erreur réseau')); };
      x.send();
    }).then(function(buf) {
      const head = new Uint8Array(buf, 0, Math.min(64, buf.byteLength));
      const txt = Array.prototype.map.call(head, function(c) { return (c >= 32 && c < 127) ? String.fromCharCode(c) : '.'; }).join('');
      console.log('[hateroom] ' + cfg.name + ' : fichier de ' + buf.byteLength + ' octets, début = "' + txt + '"');
      if (buf.byteLength < 1000) { fail('fichier vide ou trop petit (' + buf.byteLength + ' octets) : ce n\'est pas un vrai modèle'); return; }
      if (txt.indexOf('glTF') === 0) {                                   // c'est en fait un GLB renommé en .fbx
        importFirst(GLTF_SRC, 'GLTFLoader', function(G) {
          if (!G) { fail('GLTFLoader introuvable'); return; }
          new G().parse(buf, path, function(gltf) { place(gltf.scene); }, function(e) { fail('GLB illisible', e); });
        });
      } else if (txt.indexOf('<') === 0 || txt.toLowerCase().indexOf('version https://git-lfs') === 0) {
        fail('ce fichier n\'est PAS un modèle 3D (page web ou pointeur Git LFS)');
      } else {
        importFirst(FBX_SRC, 'FBXLoader', function(F) {
          if (!F) { fail('FBXLoader introuvable'); return; }
          let obj = null;
          try { obj = new F().parse(buf, path); } catch (e) { fail('FBX illisible : ' + e.message + ' (ré-exporte le modèle en FBX binaire 7.4)'); return; }
          place(obj);
        });
      }
    }).catch(function(e) { fail(url + ' introuvable : ' + (e && e.message ? e.message : String(e))); });
  }
  const ACTORS = [
    { name: 'Robin', dir: 'Robin', height: 1.45, lift: 0, pose: poseRobin, finish: finishRobin },
    { name: 'Burned Toast', dir: 'BurnedToast', height: 1.6, lift: 0.3, pose: poseToast, finish: finishToast }
  ];
  if (window.BTLoad && BTLoad.hold) BTLoad.hold('hateroom');
  (function next(i) {
    if (i < ACTORS.length) loadActor(ACTORS[i], function() { next(i + 1); });
    else if (window.BTLoad && BTLoad.release) BTLoad.release('hateroom');   // les deux sont prêts : l'écran de chargement peut partir
  })(0);

  // ======================================================================
  // TABLE + PISTOLET
  // ======================================================================
  const wood = std(0x3b2a1c, 0.85);
  const table = new THREE.Group(); g.add(table);
  const tw = TX1 - TX0, td = TZ1 - TZ0, tcx = (TX0 + TX1) / 2, tcz = (TZ0 + TZ1) / 2;
  const top = new THREE.Mesh(new THREE.BoxGeometry(tw, 0.06, td), wood);
  top.position.set(tcx, TH - 0.03, tcz); table.add(top);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function(s) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, TH - 0.06, 0.07), wood);
    leg.position.set(tcx + s[0] * (tw / 2 - 0.06), (TH - 0.06) / 2, tcz + s[1] * (td / 2 - 0.06)); table.add(leg);
  });
  const apronA = new THREE.Mesh(new THREE.BoxGeometry(tw - 0.1, 0.08, 0.03), wood);
  apronA.position.set(tcx, TH - 0.1, TZ0 + 0.06); table.add(apronA);
  const apronB = apronA.clone(); apronB.position.z = TZ1 - 0.06; table.add(apronB);
  // vieille tache sombre sur la table
  const stain = new THREE.Mesh(decalGeo, puddleMat);
  stain.rotation.x = -Math.PI / 2; stain.position.set(tcx + 0.05, TH + 0.004, tcz - 0.35); stain.scale.set(0.16, 0.11, 1); table.add(stain);

  function buildPistol(overlay) {
    const grp = new THREE.Group();
    const extra = overlay ? { depthTest: false } : null;
    const steel = std(0x202327, 0.35, 0.6, extra), grip = std(0x16161a, 0.7, 0.1, extra);
    function bx(w, h, d, m, x, y, z, rx) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); if (rx) b.rotation.x = rx; if (overlay) b.renderOrder = 1000; grp.add(b); return b; }
    bx(0.032, 0.036, 0.19, steel, 0, 0.05, 0);                    // culasse
    bx(0.03, 0.026, 0.15, grip, 0, 0.016, -0.01);                 // carcasse
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 0.03, 10), steel);
    barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.05, -0.108); if (overlay) barrel.renderOrder = 1000; grp.add(barrel);
    bx(0.031, 0.1, 0.046, grip, 0, -0.04, 0.062, 0.22);           // crosse
    bx(0.006, 0.02, 0.006, steel, 0, 0.073, -0.088);              // guidon
    bx(0.014, 0.01, 0.008, steel, 0, 0.072, 0.085);               // cran de mire
    const guard = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.0035, 6, 12, Math.PI), steel);
    guard.rotation.z = Math.PI; guard.rotation.y = Math.PI / 2; guard.position.set(0, 0.0, 0.015); if (overlay) guard.renderOrder = 1000; grp.add(guard);
    bx(0.006, 0.02, 0.006, steel, 0, 0.002, 0.025, 0.3);          // gâchette
    return grp;
  }
  const pistolTable = buildPistol(false);
  pistolTable.rotation.order = 'YXZ';
  pistolTable.rotation.z = Math.PI / 2;          // couché sur le côté
  pistolTable.rotation.y = 0.6;
  pistolTable.position.set(tcx - 0.05, TH + 0.018, tcz + 0.1);
  pistolTable.children.forEach(function(c) { c.userData.kind = 'pistol'; });
  table.add(pistolTable);
  // boîte de munitions + quelques douilles
  const brass = std(0xb08a3a, 0.35, 0.8);
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.03, 8), brass);
    b.rotation.z = Math.PI / 2; b.rotation.y = i * 1.1;
    b.position.set(tcx - 0.18 + i * 0.04, TH + 0.006, tcz - 0.28 + (i % 2) * 0.03); table.add(b);
  }
  const tableLight = new THREE.PointLight(0xffb070, 0.55, 3.6, 2);
  tableLight.position.set(tcx - 0.3, TH + 0.9, tcz); g.add(tableLight);

  if (o.addCollider) o.addCollider({ x0: TX0, x1: TX1, z0: TZ0, z1: TZ1 });

  // ─── pistolet en main (accroché à la caméra) ───
  let armed = false, ammo = MAG, recoil = 0, flash = 0;
  const view = buildPistol(true);
  view.position.set(0.2, -0.17, -0.42);
  view.visible = false;
  const muzzleFlash = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.12), new THREE.MeshBasicMaterial({ color: 0xffd080, transparent: true, opacity: 0.95, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  muzzleFlash.position.set(0, 0.05, -0.16); muzzleFlash.renderOrder = 1001; muzzleFlash.visible = false;
  view.add(muzzleFlash);
  const viewLight = new THREE.PointLight(0xfff0d8, 0.35, 1.2, 2);
  viewLight.position.set(0, 0.12, 0.05);
  view.add(viewLight);
  if (camera) { if (!camera.parent) scene.add(camera); camera.add(view); }
  const flashLight = new THREE.PointLight(0xffc070, 0, 9, 2);
  g.add(flashLight);

  const hud = document.createElement('div');
  hud.style.cssText = 'position:fixed;right:28px;bottom:28px;z-index:20;display:none;padding:8px 14px;font:600 15px system-ui,sans-serif;color:#eee;background:rgba(20,20,26,0.8);border:1px solid rgba(255,255,255,0.2);border-radius:10px;pointer-events:none;';
  document.body.appendChild(hud);
  const hint = document.createElement('div');
  hint.style.cssText = 'position:fixed;left:50%;bottom:90px;transform:translateX(-50%);z-index:20;display:none;padding:7px 14px;font:500 14px system-ui,sans-serif;color:#ddd;background:rgba(20,20,26,0.72);border-radius:9px;pointer-events:none;white-space:nowrap;';
  document.body.appendChild(hint);
  const note = document.createElement('div');
  note.style.cssText = 'position:fixed;left:50%;bottom:140px;transform:translateX(-50%);z-index:21;display:none;padding:7px 14px;font:600 14px system-ui,sans-serif;color:#f1e6c8;background:rgba(20,20,26,0.82);border-radius:9px;pointer-events:none;white-space:nowrap;';
  document.body.appendChild(note);
  function say(t) { note.textContent = t; note.style.display = 'block'; clearTimeout(note._t); note._t = setTimeout(function() { note.style.display = 'none'; }, 1700); }
  let reserve = 0;
  function updateHud() { hud.style.display = armed ? 'block' : 'none'; hud.textContent = 'Pistol  ' + ammo + ' / ' + MAG + '   ·   Spare bullets ' + reserve + '   (R reload · G put back)'; }

  // ─── BOÎTES DE BALLES EN CARTON : plein sur la table et par terre ; un clic = on la ramasse (12 balles chacune), R = recharger ───
  const AMMO_PER_BOX = 12;
  const cardTex = canvasTex(64, 64, function(c, w, h) {
    const r = rng(5);
    c.fillStyle = '#a9824f'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 3) { c.fillStyle = 'rgba(70,45,18,' + (0.05 + r() * 0.1) + ')'; c.fillRect(0, y, w, 1); }
    for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(60,38,14,' + (0.05 + r() * 0.1) + ')'; c.fillRect(r() * w, r() * h, 2 + r() * 6, 1 + r() * 3); }
  });
  const cardMat = std(0xffffff, 0.95, 0, { map: cardTex });
  const labelTex = canvasTex(128, 64, function(c, w, h) {
    c.fillStyle = '#e9dcb6'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#7a1f1a'; c.lineWidth = 4; c.strokeRect(3, 3, w - 6, h - 6);
    c.fillStyle = '#7a1f1a'; c.font = 'bold 22px "Courier New", monospace'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('BULLETS', w / 2, 22); c.font = 'bold 18px "Courier New", monospace'; c.fillText('x ' + AMMO_PER_BOX, w / 2, 46);
  });
  const labelMat = std(0xffffff, 0.9, 0, { map: labelTex });
  const ammoBoxes = [];
  function makeAmmoBox(x, y, z, ry) {
    const b = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.05, 0.07), cardMat); body.position.y = 0.025; b.add(body);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(0.114, 0.012, 0.074), cardMat); lip.position.y = 0.044; b.add(lip);
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.035), labelMat); lab.rotation.x = -Math.PI / 2; lab.position.y = 0.0512; b.add(lab);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.1, 0.13), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = 0.04; hit.userData.ammo = b; b.add(hit); b.userData.hit = hit;
    b.position.set(x, y, z); b.rotation.y = ry; g.add(b);
    ammoBoxes.push(b);
  }
  (function() {
    const rr = rng(321);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) makeAmmoBox(tcx - 0.15 + c * 0.3 + (rr() - 0.5) * 0.03, TH, tcz - 0.72 + r * 0.14, (rr() - 0.5) * 0.4);
    makeAmmoBox(tcx - 0.15, TH + 0.05, tcz - 0.72, 0.1); makeAmmoBox(tcx + 0.15, TH + 0.05, tcz - 0.44, -0.15);   // deux boîtes empilées
    [[TX0 - 0.4, tcz - 0.5, 0.4], [TX0 - 0.6, tcz + 0.6, 2.0], [BX1 - 0.3, BZ0 + 0.5, 1.0], [X0 + 1.0, BZ1 - 0.5, 2.6], [CX, BZ0 + 0.4, 0.8], [HX + 1.8, BZ1 - 0.4, 0.2]]
      .forEach(function(p) { makeAmmoBox(p[0], 0.0, p[1], p[2]); });                                            // et d'autres par terre
  })();
  // ─── NOUVEAU : le pistolet de la table et les boîtes de balles sont maintenant des OBJETS de items.js ───
  //     (revolver + « Box of Bullets » = 50 balles, rechargement en glissant les balles sur le revolver dans l'inventaire).
  //     Posés UNE SEULE FOIS ; pour les remettre : Illusion.store.set('placed:hateroom-revolver-v1', false) puis recharger.
  pistolTable.visible = false;
  (function() {
    const bx = ammoBoxes.map(function(b) { return { x: b.position.x, y: b.position.y, z: b.position.z }; });
    ammoBoxes.forEach(function(b) { b.visible = false; });          // les anciennes boîtes en carton disparaissent
    const W = o.toWorld || function(x, z) { return [x, z]; };
    const pick = [0, 2, 5, 7, 10, 12];                              // 4 boîtes sur la table, 2 par terre
    if (window.Illusion && window.Illusion.whenItems) {
      window.Illusion.whenItems(function(items) {
        items.placeOnce('hateroom-revolver-v1', 'pistol', [W(tcx - 0.05, tcz + 0.1)], { floorY: TH });
        items.placeOnce('hateroom-ammo-table-v1', 'ammo_box', pick.filter(function(i) { return bx[i].y > 0.01; }).map(function(i) { return W(bx[i].x, bx[i].z); }), { floorY: TH });
        items.placeOnce('hateroom-ammo-floor-v1', 'ammo_box', pick.filter(function(i) { return bx[i].y <= 0.01; }).map(function(i) { return W(bx[i].x, bx[i].z); }), { floorY: 0 });
      });
    }
  })();
  function pickAmmo() {
    aim(); ray.far = 2.8;
    const list = [];
    for (let i = 0; i < ammoBoxes.length; i++) if (ammoBoxes[i].visible) list.push(ammoBoxes[i].userData.hit);
    const hits = ray.intersectObjects(list, false);
    return hits.length ? hits[0].object.userData.ammo : null;
  }
  function takeAmmo(b) {
    b.visible = false;
    reserve += AMMO_PER_BOX;
    sndTone(500, 700, 0.07, 0.12, 'triangle');
    say('+' + AMMO_PER_BOX + ' bullets  (spare: ' + reserve + ')');
    updateHud();
  }
  function reload() {
    if (!armed) return;
    if (ammo >= MAG) { say('Magazine already full'); return; }
    if (reserve <= 0) { say('No spare bullets. Look for cardboard boxes.'); sndClick(); return; }
    const n = Math.min(MAG - ammo, reserve);
    ammo += n; reserve -= n;
    sndReload(); updateHud();
  }

  // ======================================================================
  // POUPÉE VAUDOU + SYMBOLE SATANIQUE AU SOL
  // ======================================================================
  const PX = X0 + 2.6, PZ = CZ, PSIZE = 2.7;
  const pentaK = PSIZE / 1024;
  const pentaTex = canvasTex(1024, 1024, function(c, w, h) {
    const r = rng(666);
    const cx = w / 2, cy = h / 2;
    c.clearRect(0, 0, w, h);
    c.lineCap = 'round'; c.lineJoin = 'round';
    function stroke(fn, lw) {
      c.strokeStyle = '#4a0707'; c.lineWidth = lw; fn(); c.stroke();
      c.strokeStyle = 'rgba(140,22,22,0.55)'; c.lineWidth = lw * 0.35; fn(); c.stroke();
    }
    function circle(R, lw) { stroke(function() { c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); }, lw); }
    circle(455, 11); circle(430, 6); circle(352, 9);
    const V = [];
    for (let k = 0; k < 5; k++) { const a = Math.PI / 2 + k * Math.PI * 2 / 5; V.push([cx + 340 * Math.cos(a), cy + 340 * Math.sin(a)]); }   // pointe vers le bas = inversé
    stroke(function() { c.beginPath(); c.moveTo(V[0][0], V[0][1]); [2, 4, 1, 3, 0].forEach(function(i) { c.lineTo(V[i][0], V[i][1]); }); }, 12);
    // glyphes entre les anneaux
    for (let k = 0; k < 26; k++) {
      const a = k * Math.PI * 2 / 26, rr = 392;
      c.save(); c.translate(cx + rr * Math.cos(a), cy + rr * Math.sin(a)); c.rotate(a + Math.PI / 2);
      const segs = 3 + Math.floor(r() * 3);
      c.beginPath(); c.moveTo((r() - 0.5) * 30, (r() - 0.5) * 34);
      for (let s = 0; s < segs; s++) c.lineTo((r() - 0.5) * 30, (r() - 0.5) * 34);
      c.strokeStyle = '#4a0707'; c.lineWidth = 5; c.stroke();
      c.restore();
    }
    // coulures
    for (let i = 0; i < 40; i++) {
      const a = r() * Math.PI * 2, rr = [455, 352, 340][Math.floor(r() * 3)];
      const x = cx + rr * Math.cos(a), y = cy + rr * Math.sin(a), len = 14 + r() * 60;
      c.strokeStyle = '#4a0707'; c.lineWidth = 2 + r() * 3;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 3, y + len); c.stroke();
      c.fillStyle = '#4a0707'; c.beginPath(); c.arc(x, y + len, 2.6 + r() * 2, 0, 6.3); c.fill();
    }
    for (let i = 0; i < 70; i++) {   // éclaboussures
      c.fillStyle = 'rgba(74,7,7,0.8)';
      const a = r() * Math.PI * 2, rr = 200 + r() * 290;
      c.beginPath(); c.arc(cx + rr * Math.cos(a), cy + rr * Math.sin(a), 1 + r() * 4, 0, 6.3); c.fill();
    }
  });
  const penta = new THREE.Mesh(new THREE.PlaneGeometry(PSIZE, PSIZE),
    new THREE.MeshLambertMaterial({ map: pentaTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  penta.rotation.x = -Math.PI / 2; penta.position.set(PX, 0.014, PZ); g.add(penta);

  // bougies aux 5 pointes
  const candleMat = std(0xd8cdb0, 0.9), flameMat = new THREE.MeshBasicMaterial({ color: 0xffc060 });
  const flames = [];
  for (let k = 0; k < 5; k++) {
    const a = Math.PI / 2 + k * Math.PI * 2 / 5;
    const cxp = PX + 340 * Math.cos(a) * pentaK, czp = PZ + 340 * Math.sin(a) * pentaK;
    const ch = 0.09 + (k % 3) * 0.04;
    const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.034, ch, 10), candleMat);
    wax.position.set(cxp, ch / 2, czp); g.add(wax);
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), flameMat);
    fl.scale.set(1, 1.9, 1); fl.position.set(cxp, ch + 0.025, czp); g.add(fl);
    flames.push(fl);
  }
  const candleLight = new THREE.PointLight(0xff8a40, 0.9, 5.5, 2);
  candleLight.position.set(PX, 0.55, PZ); g.add(candleLight);

  // la poupée (toile de jute, boutons à la place des yeux, coutures, épingles)
  const burlap = canvasTex(64, 64, function(c, w, h) {
    c.fillStyle = '#b79a6a'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < w; i += 3) { c.fillStyle = 'rgba(90,65,30,0.25)'; c.fillRect(i, 0, 1, h); c.fillRect(0, i, w, 1); }
    for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(70,50,25,0.2)'; c.fillRect(Math.random() * w, Math.random() * h, 3, 2); }
  });
  const cloth = std(0xffffff, 1, 0, { map: burlap });
  const thread = std(0x1a1210, 0.9);
  const doll = new THREE.Group();
  const dollBody = new THREE.Group(); doll.add(dollBody);
  function dollPart(m) { m.userData.kind = 'doll'; return m; }
  dollPart(ellipsoid(0.055, 0.075, 0.035, cloth, 0, 0, 0, dollBody));              // corps
  dollPart(ellipsoid(0.05, 0.05, 0.045, cloth, 0, 0.115, 0, dollBody));            // tête
  [-1, 1].forEach(function(s) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.1, 8), cloth);
    arm.rotation.z = s * 1.15; arm.position.set(s * 0.085, 0.035, 0); dollBody.add(dollPart(arm));
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.015, 0.11, 8), cloth);
    leg.rotation.z = s * 0.12; leg.position.set(s * 0.032, -0.105, 0); dollBody.add(dollPart(leg));
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.006, 12), std(0x0d0b0a, 0.3, 0.2));
    btn.rotation.x = Math.PI / 2; btn.position.set(s * 0.02, 0.125, 0.044); dollBody.add(btn);
  });
  // bouche cousue en zigzag
  const mouthPts = []; for (let i = 0; i <= 8; i++) mouthPts.push(new THREE.Vector3(-0.026 + i * 0.0065, 0.092 + (i % 2) * 0.008, 0.044));
  dollBody.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(mouthPts), new THREE.LineBasicMaterial({ color: 0x1a1210 })));
  // grande couture rouge sur le torse
  const seam = [new THREE.Vector3(0, 0.05, 0.036), new THREE.Vector3(0, -0.06, 0.036)];
  dollBody.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(seam), new THREE.LineBasicMaterial({ color: 0x7a0f0f })));
  // épingles
  [[0.02, 0.03, 0.038, 0.4], [-0.025, -0.01, 0.036, -0.5], [0, 0.145, 0.02, 0.2], [0.09, 0.05, 0.012, 1.2]].forEach(function(p, i) {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.0016, 0.0016, 0.06, 5), std(0xc8c8cc, 0.3, 0.9));
    pin.position.set(p[0], p[1], p[2] + 0.025); pin.rotation.x = Math.PI / 2 + 0.2; pin.rotation.z = p[3];
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 5), std(i % 2 ? 0xaa1111 : 0x111111, 0.4));
    head.position.set(0, 0.032, 0); pin.add(head);
    dollBody.add(pin);
  });
  const dollState = { x: PX, y: 0.04, z: PZ, vx: 0, vy: 0, vz: 0, yaw: 0.3, grounded: true, pvx: 0, pvy: 0, pvz: 0 };
  const dollFlat = new THREE.Quaternion(), dollQ = new THREE.Quaternion();
  doll.position.set(dollState.x, dollState.y, dollState.z);
  g.add(doll);
  function dollFlatQuat(yaw) { return dollFlat.setFromEuler(new THREE.Euler(-Math.PI / 2, yaw, 0, 'YXZ')); }
  doll.quaternion.copy(dollFlatQuat(dollState.yaw));
  const dollMeshes = []; dollBody.traverse(function(m) { if (m.isMesh && m.userData.kind === 'doll') dollMeshes.push(m); });

  function updateDoll(dt) {
    const s = dollState;
    if (held && held.doll) {
      const f = 1 - Math.exp(-14 * dt);
      const nx = s.x + (target.x - s.x) * f, ny = s.y + (target.y - s.y) * f, nz = s.z + (target.z - s.z) * f;
      s.pvx = (nx - s.x) / dt; s.pvy = (ny - s.y) / dt; s.pvz = (nz - s.z) / dt;
      s.x = nx; s.y = ny; s.z = nz; s.grounded = false;
      // elle se redresse et nous regarde
      camera.getWorldPosition(_v1); g.worldToLocal(_v1);
      const yaw = Math.atan2(_v1.x - s.x, _v1.z - s.z);
      dollQ.setFromEuler(new THREE.Euler(-0.15, yaw, 0, 'YXZ'));
      doll.quaternion.slerp(dollQ, 1 - Math.exp(-8 * dt));
      s.yaw = yaw;
    } else if (!s.grounded) {
      s.vy -= 9.8 * dt;
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      doll.rotateX(dt * 6 * (s.vx + s.vz) * 0.3 + dt * 2);
      if (s.x < BX0 + 0.1) { s.x = BX0 + 0.1; s.vx = Math.abs(s.vx) * 0.4; }
      if (s.x > BX1 - 0.1) { s.x = BX1 - 0.1; s.vx = -Math.abs(s.vx) * 0.4; }
      if (s.z < BZ0 + 0.1) { s.z = BZ0 + 0.1; s.vz = Math.abs(s.vz) * 0.4; }
      if (s.z > BZ1 - 0.1) { s.z = BZ1 - 0.1; s.vz = -Math.abs(s.vz) * 0.4; }
      // dessus de la table
      const onTable = s.x > TX0 && s.x < TX1 && s.z > TZ0 && s.z < TZ1;
      const floorY = onTable ? TH + 0.04 : 0.04;
      if (s.y <= floorY) {
        s.y = floorY;
        if (s.vy < -1) sndThud(0.08);
        s.vy = -s.vy * 0.25;
        s.vx *= 0.7; s.vz *= 0.7;
        if (Math.abs(s.vy) < 0.4) { s.vy = 0; s.grounded = true; s.vx = s.vz = 0; }
      }
      doll.quaternion.slerp(dollFlatQuat(s.yaw + s.x), 1 - Math.exp(-2.5 * dt));
    } else {
      doll.quaternion.slerp(dollFlatQuat(s.yaw), 1 - Math.exp(-6 * dt));
    }
    doll.position.set(s.x, s.y, s.z);
  }

  // ======================================================================
  // INTERACTIONS
  // ======================================================================
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let mouseX = 0, mouseY = 0;
  window.addEventListener('mousemove', function(e) { mouseX = e.clientX; mouseY = e.clientY; });
  function aim() {
    const rect = canvas.getBoundingClientRect();
    const locked = !!document.pointerLockElement;
    const cx = locked ? rect.left + rect.width / 2 : mouseX, cy = locked ? rect.top + rect.height / 2 : mouseY;
    ndc.set(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
  }
  function grabbables() {
    return dollMeshes;
  }
  function pickGrab(far) {
    aim(); ray.far = far;
    const hits = ray.intersectObjects(grabbables(), false);
    return hits.length ? hits[0] : null;
  }
  function pickPistol() {
    return null;   // le pistolet de la table est maintenant un objet de items.js
  }
  function pickPistolOld() {
    if (armed) return null;
    aim(); ray.far = 3.2;
    const hits = ray.intersectObjects(pistolTable.children, false);
    return hits.length ? hits[0] : null;
  }

  // prendre dans la main ce qu'on vise (mannequin, même accroché à la corde / poupée)
  function grab() {
    if (held || isBusy()) return false;
    const hit = pickGrab(2.8);
    if (!hit) return false;
    heldDist = clamp(hit.distance, 0.9, 2.0);
    held = { doll: true };
    dollState.grounded = false;
    updateTarget();
    sndTone(320, 230, 0.06, 0.08, 'triangle');
    return true;
  }
  // mode : 'throw' (lancer fort), 'drop' (poser / lâcher)
  function release(mode) {
    if (!held) return;
    camera.getWorldDirection(_v2);
    _v2.transformDirection(getInv());
    const dx = _v2.x, dy = _v2.y + 0.12, dz = _v2.z;
    if (held.doll) {
      const s = dollState;
      if (mode === 'throw') {
        s.vx = dx * THROW_SPEED * 0.8; s.vy = dy * THROW_SPEED * 0.8; s.vz = dz * THROW_SPEED * 0.8;
        sndNoise(0.1, 0.08, 1800, 2);
      } else {
        s.vx = clamp(s.pvx, -3, 3); s.vy = clamp(s.pvy, -3, 3); s.vz = clamp(s.pvz, -3, 3);
      }
      s.grounded = false;
    }
    held = null;
  }

  function wallDistance(ox, oy, oz, dx, dy, dz) {   // distance jusqu'au mur le plus proche (repère local), et sa normale
    let best = Infinity, nx = 0, ny = 0, nz = 0;
    function t(tt, ax, ay, az) { if (tt > 0 && tt < best) { best = tt; nx = ax; ny = ay; nz = az; } }
    if (dx > 1e-6) t((BX1 - ox) / dx, -1, 0, 0); else if (dx < -1e-6) t((BX0 - ox) / dx, 1, 0, 0);
    if (dz > 1e-6) t((BZ1 - oz) / dz, 0, 0, -1); else if (dz < -1e-6) t((BZ0 - oz) / dz, 0, 0, 1);
    if (dy > 1e-6) t((H - oy) / dy, 0, -1, 0); else if (dy < -1e-6) t((0 - oy) / dy, 0, 1, 0);
    return { t: best, nx: nx, ny: ny, nz: nz };
  }

  function shoot() { /* ancien pistolet de la table : remplacé par le revolver de items.js (voir le bt-attack plus bas) */ }
  function shotImpact(origin, dir) {                 // impact d'un tir du revolver (origine + direction dans le monde) : mannequins, poupée, murs de la pièce
    ray.set(origin, dir); ray.far = 40;
    const hits = ray.intersectObjects(grabbables(), false);
    const inv = getInv();
    const lo = origin.clone().applyMatrix4(inv), ld = dir.clone().transformDirection(inv);
    const inside = lo.x > BX0 && lo.x < BX1 && lo.z > BZ0 && lo.z < BZ1 && lo.y > 0 && lo.y < H;
    const wall = inside ? wallDistance(lo.x, lo.y, lo.z, ld.x, ld.y, ld.z) : { t: Infinity };
    const hit = hits.length ? hits[0] : null;
    // Robin / Burned Toast : le tir touche des boîtes autour de leurs membres (un FBX posé ne se touche pas au rayon)
    let aDist = Infinity;
    if (inside && actorBoxes.length) {
      const rr = new THREE.Ray(lo, ld);
      for (let i = 0; i < actorBoxes.length; i++) {
        const p = rr.intersectBox(actorBoxes[i], _v3);
        if (p) { const dd = p.distanceTo(lo); if (dd < aDist) { aDist = dd; _v4.copy(p); } }
      }
    }
    if (aDist < wall.t && (!hit || aDist < hit.distance)) {
      spray(_v4.x, _v4.y, _v4.z, ld.x, ld.y, ld.z, 18, 2.6);
      spray(_v4.x, _v4.y, _v4.z, -ld.x * 0.3, ld.y, -ld.z * 0.3, 6, 1.2);
      sndThud(0.12);
    } else if (hit && hit.distance < wall.t) {
      dollState.grounded = false; dollState.vy = 2.2; dollState.vx = ld.x * 3; dollState.vz = ld.z * 3;
    } else if (wall.t < 40) {
      const hx = lo.x + ld.x * wall.t, hy = lo.y + ld.y * wall.t, hz = lo.z + ld.z * wall.t;
      wallDecal(hx, hy, hz, wall.nx, wall.ny, wall.nz, 0.013, holeMat);
    }
  }

  window.addEventListener('bt-attack', function(ev) {   // tir du revolver (items.js) : on applique l'impact dans la salle secrète
    const d = ev && ev.detail;
    if (!d || d.id !== 'pistol' || !d.origin || !d.dir || !isActive()) return;
    shotImpact(d.origin.clone(), d.dir.clone().normalize());
  });

  function equip() {
    armed = true; view.visible = true; pistolTable.visible = false; updateHud();
    sndReload();
  }
  function putBack() {
    if (!armed) return;
    armed = false; view.visible = false; pistolTable.visible = true; updateHud();
  }

  let downWasLocked = false, everLocked = false;
  document.addEventListener('pointerlockchange', function() { if (document.pointerLockElement) everLocked = true; });
  if (canvas) {
    canvas.addEventListener('mousedown', function(e) {
      downWasLocked = !!document.pointerLockElement;
      if (!isActive() || isBusy()) return;
      if (e.button === 2) {                            // clic droit : lâcher ce qu'on tient, sinon prendre ce qu'on vise (même pistolet en main)
        if (held) release('drop'); else grab();
        return;
      }
      if (e.button !== 0) return;
      if (held) { release('throw'); return; }
      if (everLocked && !downWasLocked) return;       // ce clic sert à recapturer la souris
      if (pickPistol()) { equip(); return; }
      const box = pickAmmo();
      if (box) { takeAmmo(box); return; }
      if (armed) { shoot(); return; }
      grab();
    });
    canvas.addEventListener('contextmenu', function(e) { if (isActive()) e.preventDefault(); });
  }
  window.addEventListener('keydown', function(e) {
    if (!isActive() || e.repeat) return;
    if (e.code === KEY_RELOAD) reload();
    else if (e.code === KEY_PUTBACK) putBack();
  });

  // ======================================================================
  // UPDATE
  // ======================================================================
  let clock = 0, hintTimer = 0;
  function showHint(t) { if (t) { hint.textContent = t; hint.style.display = 'block'; } else hint.style.display = 'none'; }

  return {
    group: g,
    isHolding: function() { return !!held; },
    update: function(dt) {
      dt = Math.min(dt || 0.016, 0.05);
      const act = isActive();
      g.visible = act;
      if (!act) { if (held) release('drop'); showHint(null); if (armed) view.visible = false; return; }
      if (armed) view.visible = true;
      clock += dt;
      thudCool = Math.max(0, thudCool - dt);

      if (held) updateTarget();
      updateDoll(dt);
      updateDrops(dt);

      // bougies
      for (let i = 0; i < flames.length; i++) {
        const f = 0.85 + 0.25 * Math.sin(clock * (9 + i * 1.7) + i) * Math.sin(clock * 3.1 + i * 2);
        flames[i].scale.set(f, 1.9 * f, f);
      }
      candleLight.intensity = 0.8 + 0.18 * Math.sin(clock * 11) * Math.sin(clock * 4.3);

      // pistolet en main : recul + flash
      if (armed) {
        recoil = Math.max(0, recoil - dt * 7);
        view.position.set(0.2, -0.17 + recoil * 0.015, -0.42 + recoil * 0.07);
        view.rotation.x = recoil * 0.22;
        flash = Math.max(0, flash - dt);
        muzzleFlash.visible = flash > 0;
        if (flash > 0) {
          muzzleFlash.rotation.z = Math.random() * 6;
          _v1.set(0, 0.05, -0.17); view.localToWorld(_v1); g.worldToLocal(_v1);
          flashLight.position.copy(_v1); flashLight.intensity = 2.8;
        } else flashLight.intensity = 0;
      }

      // indications à l'écran
      hintTimer += dt;
      if (hintTimer > 0.1) {
        hintTimer = 0;
        if (isBusy()) showHint(null);
        else if (held) showHint('Click: throw  ·  Right click: drop');
        else if (pickPistol()) showHint('Click: take the pistol');
        else if (pickAmmo()) showHint('Click: pick up the box of bullets');
        else {
          const h = pickGrab(2.8);
          showHint(h ? (armed ? 'Right click: pick up' : 'Click: pick up') : null);
        }
      }
    }
  };
}


// ######################################################################
// PIÈCE DREAMCORE (ex fourooms.js)
// ######################################################################

// ====================================================================
// CHAMBRE DREAMCORE (places/fourooms.js)
// ====================================================================
// ⚠ RAPPEL : le jeu est en ANGLAIS. Tout texte VISIBLE en jeu (papier, étiquettes,
//   boutons...) doit être en anglais. Les commentaires du code peuvent rester en français.
//
// Une des 4 portes du couloir devient VRAIE : on l'ouvre / la ferme par clic, et derrière
// il y a une chambre vintage délabrée (ambiance dreamcore / liminale) :
//   - une seule ampoule au milieu, les bords de la pièce restent sombres ; une vraie fenêtre (trou) sur le mur extérieur, comme la cuisine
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

// ⚠ ÉCHANGE CUISINE ↔ DREAMCORE : la porte du couloir mène maintenant à la CUISINE (rangée côté hall, avec la fenêtre).
//   Le DREAMCORE est dans la rangée côté chambre, derrière la porte K (celle qui relie les deux pièces). Les portes n'ont pas bougé.
//   Dans le code, « door » = porte du couloir (cuisine), « kitchen / kdoor » = porte K (dreamcore) : noms d'origine gardés pour la sauvegarde.

export const FOUR_DOORS = [
    { z: -3.25, right: false, color: 0x8a4a2a },   // z LOCAL du couloir raccourci (13 m) : monde -9,75 (collée au hall)
    { z: -2.5, right: true,  color: 0x6a3a5a },
    { z:  2.5, right: false, color: 0x5a5a3a },
    { z:  7.5, right: true,  color: 0x7a4a4a }
];

const HALL_W = 5;          // largeur du couloir (corridor.js)
export const FOUR_ROOM_D = 10.5;   // profondeur de la pièce (u : on s'éloigne de la porte) : 10,5 m = jusqu'au mur extérieur de l'immeuble (comme la salle de bain et la cuisine)
export const FOUR_ROOM_W = 6;   // largeur de la pièce (v : de gauche à droite en entrant)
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
    const D = FOUR_DOORS[idx] || FOUR_DOORS[0];
    const H = o.wallH || 3.2;
    const seedIdx = (o.seedIndex === undefined) ? idx : o.seedIndex;      // garde le même décor / la même sauvegarde / la même couleur quand la pièce change de porte
    const rnd = makeRng(4242 + seedIdx * 77);

    // ── ÉCHANGE CUISINE ↔ DREAMCORE : dimensions et emplacements ──
    // Les murs et les portes n'ont pas bougé. Rangée 1 (côté hall, porte du couloir) = CUISINE ; rangée 2 (côté chambre) = DREAMCORE.
    const KIT_U = FOUR_ROOM_D;                                                 // les deux rangées vont jusqu'au mur extérieur
    const R2DEPTH = (o.kitchenDepth === undefined) ? 6 : o.kitchenDepth;      // option gardée sous son ancien nom : largeur de la rangée 2 (= le dreamcore)
    const R2V0 = -FOUR_ROOM_W / 2 - 0.02, R2V1 = -FOUR_ROOM_W / 2 - R2DEPTH;   // rangée 2 : mur de la porte K / mur du fond
    const R2W = R2V0 - R2V1, R2L = KIT_U - 0.06, R2CU = 0.06 + R2L / 2, R2CV = (R2V0 + R2V1) / 2;
    // contenu du dreamcore (rangée 2)
    const LAMP_U = 5.25, LAMP_V = R2CV;                 // ampoule au centre de la pièce
    const BOARD_U = 4.0;                                // tableau vert : mur du fond, face à la porte K
    const WARD_U = 8.4, WARD_V = R2V1 + 0.3;            // armoire contre le mur du fond (elle regarde la pièce)
    const CHAIR_U = 1.9, CHAIR_V = R2V0 - 1.2;          // fauteuil près du mur de la porte, vers le bout de la pièce
    const BOX_U = 7.2, BOX_V = R2CV - 0.5;              // carton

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
        return r;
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
    floorTex.repeat.set(R2L / 2.5, R2W / 2.5);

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
        ctx.fillStyle = hex((FOUR_DOORS[seedIdx] || D).color); ctx.fillRect(0, 0, w, h);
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

    // ─── ÉCHANGE CUISINE ↔ DREAMCORE : MURS, SOLS, PLAFONDS ───────
    // Rangée 1 (côté hall, porte du couloir)  = la CUISINE, avec sa fenêtre sur le mur extérieur.
    // Rangée 2 (côté chambre)                 = le DREAMCORE (avec une vraie fenêtre sur le mur extérieur), qu'on atteint par la porte K entre les deux pièces.
    const KU = 4.0, K0 = KU - OPEN_HW, K1 = KU + OPEN_HW;      // position de la porte K entre les deux pièces (inchangée)

    // matériaux de la cuisine
    const mKWall = lam(0x6b5a3c), mKCeil = lam(0x2a2018);
    function kTex(w, h, fn, rx, ry) {
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        fn(c.getContext('2d'), w, h);
        const t = new THREE.CanvasTexture(c);
        t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4;
        return t;
    }
    const kWallTex = kTex(256, 512, function (g, w, h) {
        g.fillStyle = '#5e4f36'; g.fillRect(0, 0, w, h);
        for (let x = 0; x < w; x += 32) { g.fillStyle = '#524429'; g.fillRect(x, 0, 14, 350); }
        for (let y = 20; y < 340; y += 48) for (let x = 16; x < w; x += 32) { g.fillStyle = '#6b5a3c'; g.fillRect(x - 2, y, 4, 4); }
        g.fillStyle = '#1f3a30'; g.fillRect(0, 360, w, h - 360);
        g.strokeStyle = '#14261f'; g.lineWidth = 2;
        for (let y = 360; y < h; y += 38) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
        for (let x = 0; x < w; x += 64) { g.beginPath(); g.moveTo(x, 360); g.lineTo(x, h); g.stroke(); }
        g.fillStyle = '#3a2c1c'; g.fillRect(0, 350, w, 10);
        g.fillStyle = '#24160c'; g.fillRect(0, h - 14, w, 14);
    }, 1, 1);
    function kw(width) {
        const t = kWallTex.clone(); t.needsUpdate = true; t.repeat.set(Math.max(1, width / 2), 1);
        return lam(0xffffff, { map: t });
    }
    function kFloor(w, d) {                                    // sol de la cuisine : damier, répété selon la taille de la pièce
        return lam(0xffffff, { map: kTex(128, 128, function (g, tw, th) {
            g.fillStyle = '#17150f'; g.fillRect(0, 0, tw, th);
            g.fillStyle = '#6e6552'; g.fillRect(0, 0, tw / 2, th / 2); g.fillRect(tw / 2, th / 2, tw / 2, th / 2);
        }, w / 1.2, d / 1.2) });
    }
    function cutWall(mat, vPos, ry, flip) {                    // mur plein avec le trou de la porte K ; le motif continue de part et d'autre
        [[0, K0, 0, H], [K1, KIT_U, 0, H], [K0, K1, OPEN_H, H]].forEach(function (r) {
            const g = new THREE.PlaneGeometry(r[1] - r[0], r[3] - r[2]);
            const uv = g.attributes.uv;
            for (let i = 0; i < uv.count; i++) {
                const uu = flip ? (r[1] - uv.getX(i) * (r[1] - r[0])) : (r[0] + uv.getX(i) * (r[1] - r[0]));
                uv.setXY(i, uu / KIT_U, (r[2] + uv.getY(i) * (r[3] - r[2])) / H);
            }
            const m = new THREE.Mesh(g, mat);
            m.position.set((r[0] + r[1]) / 2, (r[2] + r[3]) / 2, vPos);
            m.rotation.y = ry;
            room.add(m);
        });
    }

    // ── RANGÉE 1 : CUISINE ──
    const kW = HW('kitchen'), kVW = zToRowV(kW.z), kWH = kW.halfW, kWB = kW.y0, kWT = kW.y1;   // fenêtre : lue dans HOUSE_WINDOWS (centre v, demi-largeur, bas, haut)
    const kBU = KIT_U - 0.02;                                   // mur extérieur (décalé du plan de la façade)
    plane(FOUR_ROOM_D, FOUR_ROOM_W, kFloor(FOUR_ROOM_D, FOUR_ROOM_W), FOUR_ROOM_D / 2, -0.01, 0, -Math.PI / 2);
    plane(FOUR_ROOM_D, FOUR_ROOM_W, mKCeil, FOUR_ROOM_D / 2, H, 0, Math.PI / 2);
    const kwA = kVW - kWH + FOUR_ROOM_W / 2, kwB = FOUR_ROOM_W / 2 - (kVW + kWH);
    plane(kwA, H, kw(kwA), kBU, H / 2, (-FOUR_ROOM_W / 2 + kVW - kWH) / 2, 0, -Math.PI / 2);       // mur extérieur, à gauche de la fenêtre
    plane(kwB, H, kw(kwB), kBU, H / 2, (kVW + kWH + FOUR_ROOM_W / 2) / 2, 0, -Math.PI / 2);        // à droite de la fenêtre
    plane(2 * kWH, kWB, lam(0x1f3a30), kBU, kWB / 2, kVW, 0, -Math.PI / 2);                        // sous la fenêtre
    plane(2 * kWH, H - kWT, mKWall, kBU, (kWT + H) / 2, kVW, 0, -Math.PI / 2);                     // au-dessus
    plane(FOUR_ROOM_D, H, kw(FOUR_ROOM_D), FOUR_ROOM_D / 2, H / 2, FOUR_ROOM_W / 2, 0, Math.PI);   // mur du fond (côté +v) : le plan de travail est contre lui
    cutWall(kw(KIT_U), -FOUR_ROOM_W / 2, 0, false);             // mur de la porte K (côté cuisine)
    // mur du couloir (vu de l'intérieur) : deux pans + linteau autour de la porte du couloir
    const sideLen = FOUR_ROOM_W / 2 - 0.70;
    plane(sideLen, H, kw(sideLen), 0.01, H / 2, -(0.70 + sideLen / 2), 0, Math.PI / 2);
    plane(sideLen, H, kw(sideLen), 0.01, H / 2, (0.70 + sideLen / 2), 0, Math.PI / 2);
    plane(1.4, H - OPEN_H, mKWall, 0.01, OPEN_H + (H - OPEN_H) / 2, 0, 0, Math.PI / 2);

    // ── RANGÉE 2 : DREAMCORE (papier peint jaune passé, plinthes, une fenêtre) ──
    plane(R2L, R2W, mFloor, R2CU, -0.01, R2CV, -Math.PI / 2);
    plane(R2L, R2W, mCeil, R2CU, H, R2CV, Math.PI / 2);
    // mur extérieur avec une VRAIE fenêtre (trou), à la place de l'ancienne fenêtre de la cuisine : elle tombe en face du trou de la façade (exterieur.js, z = -3,17)
    const dW = HW('dream'), dVW = zToRowV(dW.z), dWH = dW.halfW, dWB = dW.y0, dWT = dW.y1;
    const dwA = (dVW - dWH) - R2V1, dwB = R2V0 - (dVW + dWH);
    plane(dwA, H, wallMat(dwA), kBU, H / 2, (R2V1 + dVW - dWH) / 2, 0, -Math.PI / 2);
    plane(dwB, H, wallMat(dwB), kBU, H / 2, (dVW + dWH + R2V0) / 2, 0, -Math.PI / 2);
    plane(2 * dWH, dWB, lam(0x32231a), kBU, dWB / 2, dVW, 0, -Math.PI / 2);                // sous la fenêtre
    plane(2 * dWH, H - dWT, lam(0x8f8458), kBU, (dWT + H) / 2, dVW, 0, -Math.PI / 2);      // au-dessus
    const dWo = KIT_U - 0.05;                                                              // cadre, appui, rideaux usés
    box(0.1, 0.07, 2 * dWH + 0.2, mFrame, dWo, dWT + 0.03, dVW);
    box(0.1, 0.07, 2 * dWH + 0.2, mFrame, dWo, dWB - 0.02, dVW);
    box(0.1, dWT - dWB + 0.1, 0.07, mFrame, dWo, (dWB + dWT) / 2, dVW - dWH - 0.05);
    box(0.1, dWT - dWB + 0.1, 0.07, mFrame, dWo, (dWB + dWT) / 2, dVW + dWH + 0.05);
    box(0.26, 0.05, 2 * dWH + 0.4, mWood, KIT_U - 0.14, dWB + 0.01, dVW);
    box(0.05, 1.5, 0.28, lam(0x3a2a22), KIT_U - 0.1, 1.5, dVW - dWH - 0.22);
    box(0.05, 1.5, 0.28, lam(0x3a2a22), KIT_U - 0.1, 1.5, dVW + dWH + 0.22);
    plane(R2W, H, wallMat(R2W), 0.06, H / 2, R2CV, 0, Math.PI / 2);                 // mur du bout (côté couloir)
    plane(R2L, H, wallMat(R2L), R2CU, H / 2, R2V1, 0, 0);                           // mur du fond
    cutWall(wallMat(KIT_U), R2V0, Math.PI, true);                                   // mur de la porte K (côté dreamcore)
    box(0.05, 0.18, R2W, mBase, KIT_U - 0.045, 0.09, R2CV);
    box(0.05, 0.18, R2W, mBase, 0.085, 0.09, R2CV);
    box(KIT_U, 0.18, 0.05, mBase, KIT_U / 2, 0.09, R2V1 + 0.025);
    box(K0, 0.18, 0.05, mBase, K0 / 2, 0.09, R2V0 - 0.025);
    box(KIT_U - K1, 0.18, 0.05, mBase, (K1 + KIT_U) / 2, 0.09, R2V0 - 0.025);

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
    peel(1.5, H - 0.1, R2V0 - 0.03, Math.PI, 0.4, 1.2, 0.28);                 // mur de la porte
    peel(6.4, H - 0.1, R2V0 - 0.03, Math.PI, 0.35, 0.9, 0.22);
    peel(6.9, H - 0.1, R2V1 + 0.03, 0, 0.45, 1.4, 0.3);                       // mur du fond, entre le tableau et l'armoire
    peel(0.09, H - 0.1, R2CV - 2.2, Math.PI / 2, 0.4, 1.0, 0.25);             // mur du bout
    peel(0.09, H - 0.1, R2CV + 2.0, Math.PI / 2, 0.3, 1.3, 0.3);
    peel(KIT_U - 0.05, H - 0.1, R2CV + 0.7, -Math.PI / 2, 0.4, 0.8, 0.2);     // mur extérieur

    // ─── PORTE DU COULOIR → CUISINE (clic = ouvrir / fermer) ─────
    // Vieille porte de cuisine vitrée (années 40) : peinture vert-de-gris terne et usée, six petits carreaux de verre
    // ambré sombre en haut, un panneau en bas, poignée-béquille en laiton bruni sur une longue plaque.
    // Couleurs sourdes, matériaux mats (Lambert, aucune brillance). Cadre affleurant : rien ne dépasse.
    const sRnd = makeRng(4417);
    function oldPaint(base, chips) {               // peinture ancienne : coups de pinceau à peine visibles, éclats, crasse en bas
        return canvasTex(128, 256, function(ctx, w, h) {
            ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
            for (let x = 0; x < w; x += 2) { ctx.fillStyle = 'rgba(0,0,0,' + (0.02 + sRnd() * 0.05) + ')'; ctx.fillRect(x, 0, 1, h); }
            for (let i = 0; i < 14; i++) { ctx.fillStyle = chips; ctx.fillRect(sRnd() * w, sRnd() * h, 1 + sRnd() * 4, 1 + sRnd() * 3); }
            const g = ctx.createLinearGradient(0, h * 0.65, 0, h);
            g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(18,12,8,0.45)');
            ctx.fillStyle = g; ctx.fillRect(0, h * 0.65, w, h * 0.35);
        });
    }
    const leafMat = lam(0xffffff, { map: oldPaint('#4f584b', 'rgba(105,88,62,0.35)') });
    const mLeafPanel = lam(0x3e463b);
    const mOldGlass = lam(0x2a261d);
    const mOldBrass = lam(0x6e5a34);
    const mKeyhole = lam(0x0d0a08);
    const mFrameOld = lam(0x372c23);
    const doorPivot = new THREE.Group();
    doorPivot.position.set(0, 0.02, -0.625);          // charnière côté -v ; le battant s'ouvre vers l'intérieur
    doorPivot.userData.kind = 'door';
    room.add(doorPivot);
    box(0.06, 2.31, 1.24, leafMat, 0, 1.155, 0.625, doorPivot);
    [1.47, 1.76, 2.05].forEach(function(py) {          // 6 carreaux : 2 colonnes x 3 rangées (le bois du battant fait les petits bois)
        [0.39, 0.86].forEach(function(pv) { box(0.064, 0.25, 0.4, mOldGlass, 0, py, pv, doorPivot); });
    });
    [-1, 1].forEach(function(s) {
        box(0.008, 0.86, 0.9, mLeafPanel, s * 0.034, 0.68, 0.625, doorPivot);           // panneau du bas
        box(0.008, 0.24, 0.05, mOldBrass, s * 0.034, 0.97, 1.07, doorPivot);            // longue plaque
        box(0.01, 0.03, 0.012, mKeyhole, s * 0.039, 0.9, 1.07, doorPivot);              // trou de serrure
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.05, 8), mOldBrass);
        stem.rotation.z = Math.PI / 2; stem.position.set(s * 0.058, 1.03, 1.07); doorPivot.add(stem);
        box(0.02, 0.022, 0.13, mOldBrass, s * 0.082, 1.03, 1.015, doorPivot);           // béquille, vers la charnière
    });
    const FW = 0.07, FD = 0.12;
    box(FD, OPEN_H, FW, mFrameOld, 0, OPEN_H / 2, -(OPEN_HW + FW / 2));
    box(FD, OPEN_H, FW, mFrameOld, 0, OPEN_H / 2, OPEN_HW + FW / 2);
    box(FD, FW, 2 * (OPEN_HW + FW), mFrameOld, 0, OPEN_H + FW / 2, 0);
    box(FD, 0.012, 2 * OPEN_HW, mFrameOld, 0, 0.006, 0);

    // ─── CUISINE (rangée 1) : fenêtre, table, chaises, plan de travail + PORTE K vers le dreamcore ───
    const KFAR = FOUR_ROOM_W / 2;                               // mur du fond de la cuisine (côté +v) : plan de travail contre ce mur
    const kLight = new THREE.PointLight(0xffa860, 0, 9, 2);
    kLight.position.set(KU + 1.0, H - 0.4, 0);
    kLight.userData.spillIntensity = 1.0;   // la fuite de lumiere par la fenetre de la cuisine lit cette valeur meme quand la lampe reelle est coupee
    room.add(kLight);

    const kWoodM = lam(0x3b2616), kWoodD = lam(0x24160c);
    // fenetre ouverte : cadre, appui, rideaux
    const kWo = KIT_U - 0.05;
    box(0.1, 0.07, 2 * kWH + 0.2, kWoodD, kWo, kWT + 0.03, kVW);
    box(0.1, 0.07, 2 * kWH + 0.2, kWoodD, kWo, kWB - 0.02, kVW);
    box(0.1, kWT - kWB + 0.1, 0.07, kWoodD, kWo, (kWB + kWT) / 2, kVW - kWH - 0.05);
    box(0.1, kWT - kWB + 0.1, 0.07, kWoodD, kWo, (kWB + kWT) / 2, kVW + kWH + 0.05);
    box(0.26, 0.05, 2 * kWH + 0.4, kWoodM, KIT_U - 0.14, kWB + 0.01, kVW);
    box(0.05, 1.7, 0.3, lam(0x5a1f1f), KIT_U - 0.1, 1.5, kVW - kWH - 0.25);
    box(0.05, 1.7, 0.3, lam(0x5a1f1f), KIT_U - 0.1, 1.5, kVW + kWH + 0.25);
    box(0.04, 0.04, 2.2, kWoodD, KIT_U - 0.1, 2.4, kVW);

    // table au milieu, nappe vichy, 4 chaises
    const kTU = 5.25, kTV = 0;
    const kCloth = lam(0xffffff, { map: kTex(64, 64, function (g, w, h) {
        g.fillStyle = '#7a3a34'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#b8a98c'; g.fillRect(0, 0, w / 2, h / 2); g.fillRect(w / 2, h / 2, w / 2, h / 2);
    }, 4, 3) });
    box(1.7, 0.06, 1.1, kWoodM, kTU, 0.78, kTV);
    box(1.5, 0.015, 0.9, kCloth, kTU, 0.82, kTV);
    [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(function (s) { box(0.07, 0.78, 0.07, kWoodD, kTU + s[0] * 0.78, 0.39, kTV + s[1] * 0.48); });
    const kLampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.16, 10), mBrass);
    kLampBase.position.set(kTU, 0.91, kTV); kLampBase.raycast = noop; room.add(kLampBase);
    function kChair(u, v, s) {
        box(0.42, 0.05, 0.42, kWoodM, u, 0.46, v);
        box(0.42, 0.5, 0.04, kWoodM, u, 0.73, v + s * 0.2);
        [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(function (q) { box(0.04, 0.46, 0.04, kWoodD, u + q[0] * 0.17, 0.23, v + q[1] * 0.17); });
    }
    kChair(kTU - 0.4, kTV + 0.95, 1); kChair(kTU + 0.4, kTV + 0.95, 1);
    kChair(kTU - 0.4, kTV - 0.95, -1); kChair(kTU + 0.4, kTV - 0.95, -1);

    // plan de travail, placards, etagere contre le mur du fond
    box(6.0, 0.85, 0.6, kWoodD, 6.4, 0.425, KFAR - 0.3);       // plan de travail raccourci : 6 m au lieu de 8,2 m (le frigo prend la place a gauche)
    box(6.1, 0.05, 0.66, lam(0x4a4a44), 6.4, 0.875, KFAR - 0.3);
    // marteau posé UNE SEULE FOIS sur le plan de travail : on le ramasse pour casser le miroir de la salle de bain
    if (window.Illusion && window.Illusion.whenItems) {
        window.Illusion.whenItems(function (items) {
            const hp = toWorld(6.2, KFAR - 0.33);
            items.placeOnce('kitchen-hammer', 'hammer', [[hp.x, hp.z]], { floorY: 0.9 });
        });
    }
    for (let i = 0; i <= 5; i++) box(0.02, 0.7, 0.02, lam(0x0e0804), 3.4 + i * 1.2, 0.45, KFAR - 0.61);
    for (let i = 0; i < 5; i++) box(0.03, 0.1, 0.03, mBrass, 4.0 + i * 1.2, 0.6, KFAR - 0.63);
    box(6.0, 0.04, 0.28, kWoodM, 6.4, 1.7, KFAR - 0.15);
    for (let i = 0; i < 5; i++) {
        const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 10), lam(0x6a5a3a));
        jar.position.set(3.9 + i * 1.15, 1.82, KFAR - 0.15); jar.raycast = noop; room.add(jar);
    }

    // ─── FRIGO (contre le mur du fond, a gauche du plan de travail) : on clique sur la porte = ouvrir / fermer, le jeu s'en souvient (state.fridge) ───
    // Sur la porte, EN HAUT (a hauteur d'yeux) : mini emploi du temps + liste de comptes Pinterest ; EN BAS : deux photos (nikolajfrigo1 / 2), tenues par des aimants.
    const FR_U = 2.6, FR_W = 1.0, FR_D = 0.7, FR_H = 2.1;         // centre u, largeur (en u), profondeur (en v), hauteur
    const FR_FRONT = KFAR - FR_D;                                    // plan de la facade (v)
    const mFrBody = lam(0xcfc8b2, { emissive: 0x15140f });
    const mFrDoor = lam(0xd8d2bd, { emissive: 0x000000 });
    const mFrShelf = lam(0xaecbd0, { transparent: true, opacity: 0.55 });
    const mFrChrome = lam(0xbdbdb6);
    box(FR_W, FR_H - 0.08, 0.04, mFrBody, FR_U, 0.08 + (FR_H - 0.08) / 2, KFAR - 0.02);            // fond
    box(0.04, FR_H - 0.08, FR_D, mFrBody, FR_U - FR_W / 2 + 0.02, 0.08 + (FR_H - 0.08) / 2, KFAR - FR_D / 2);   // cote gauche
    box(0.04, FR_H - 0.08, FR_D, mFrBody, FR_U + FR_W / 2 - 0.02, 0.08 + (FR_H - 0.08) / 2, KFAR - FR_D / 2);   // cote droit
    box(FR_W, 0.05, FR_D, mFrBody, FR_U, FR_H - 0.025, KFAR - FR_D / 2);                              // dessus
    box(FR_W, 0.05, FR_D, mFrBody, FR_U, 0.105, KFAR - FR_D / 2);                                     // dessous
    box(FR_W - 0.04, 0.08, FR_D - 0.06, lam(0x24160c), FR_U, 0.04, KFAR - FR_D / 2 + 0.02);           // plinthe sombre
    [0.58, 0.98, 1.38, 1.78].forEach(function (sy) { box(FR_W - 0.08, 0.014, FR_D - 0.08, mFrShelf, FR_U, sy, KFAR - FR_D / 2 - 0.01); });
    // quelques restes a l'interieur
    const mFrMilk = lam(0xf2efe6), mFrBlue = lam(0x4a6fa5), mFrJar = lam(0x7a8f5a), mFrEgg = lam(0xcdb89a);
    box(0.08, 0.2, 0.08, mFrMilk, FR_U - 0.3, 0.7, KFAR - 0.25);
    box(0.082, 0.05, 0.082, mFrBlue, FR_U - 0.3, 0.78, KFAR - 0.25);
    const frJar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 10), mFrJar);
    frJar.position.set(FR_U + 0.05, 1.05, KFAR - 0.3); room.add(frJar);
    box(0.24, 0.07, 0.16, mFrEgg, FR_U + 0.22, 0.64, KFAR - 0.4);
    const frPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.015, 14), lam(0xe8e4d8));
    frPlate.position.set(FR_U - 0.1, 1.455, KFAR - 0.35); room.add(frPlate);
    const frLight = new THREE.PointLight(0xdfeee6, 0, 2.8, 2);
    frLight.position.set(FR_U, 1.3, KFAR - 0.4);
    room.add(frLight);

    // la porte : pivot sur le bord gauche (u = FR_U - FR_W / 2), s'ouvre vers la piece (-v)
    const frPivot = new THREE.Group();
    frPivot.position.set(FR_U - FR_W / 2, 0, FR_FRONT - 0.03);
    frPivot.userData.kind = 'fridge';
    room.add(frPivot);
    box(FR_W, FR_H - 0.12, 0.06, mFrDoor, FR_W / 2, 0.1 + (FR_H - 0.12) / 2, 0, frPivot);
    box(0.03, 0.9, 0.035, mFrChrome, FR_W - 0.06, 1.1, -0.06, frPivot);                                // poignee (le long du bord droit, loin des papiers)

    // petites aides pour accrocher : papier / photo / aimant, tous enfants de la porte (donc cliquables = la porte)
    const FR_FACE = -0.036;                                          // face avant de la porte (z local)
    function frFace(w, h, mat, x, y, rz, dz) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
        m.position.set(x, y, FR_FACE - (dz || 0));
        m.rotation.y = Math.PI;                                      // la face visible regarde vers la piece (-v)
        m.rotation.z = rz || 0;
        frPivot.add(m);
        return m;
    }
    function frMagnet(x, y, color) {
        const mg = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.012, 12), lam(color));
        mg.rotation.x = Math.PI / 2; mg.position.set(x, y, FR_FACE - 0.012); frPivot.add(mg);
    }
    function frPaper(w, h, cw, ch, draw, x, y, rz, magnets) {
        const t = canvasTex(cw, ch, draw); setSRGB(t);
        const m = frFace(w, h, lam(0xffffff, { map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.3 }), x, y, rz, 0.004);
        (magnets || []).forEach(function (mg) { frMagnet(x + mg[0], y + mg[1], mg[2]); });
        return m;
    }
    function frWrap(g, text, x, y, maxW, lh) {                      // retour a la ligne simple ; renvoie le y suivant
        const words = text.split(' '); let line = '';
        for (let i = 0; i < words.length; i++) {
            const test = line ? line + ' ' + words[i] : words[i];
            if (g.measureText(test).width > maxW && line) { g.fillText(line, x, y); y += lh; line = words[i]; } else line = test;
        }
        if (line) { g.fillText(line, x, y); y += lh; }
        return y;
    }
    function frFit(g, text, x, y, maxW, px, weight) {               // une seule ligne : on reduit la police jusqu'a ce que ca rentre (rien n'est coupe)
        let size = px;
        for (; size > 10; size--) { g.font = (weight || '') + size + 'px ' + FR_HAND; if (g.measureText(text).width <= maxW) break; }
        g.fillText(text, x, y);
        return { size: size, width: g.measureText(text).width };
    }
    const FR_HAND = "'Caveat', 'Segoe Print', 'Bradley Hand', 'Comic Sans MS', cursive";

    // ── EN HAUT : mini emploi du temps (papier ligne) ──
    const FR_SCHEDULE = [
        ['03:00', 'dreaming about Zephyr'],
        ['07:00', 'waking up thinking about Zephyr'],
        ['08:30', 'verifying new post, or edit of Zephyr'],
        ['12:00', 'verifying if Zephyr was online by looking at her last pinterest saved'],
        ['16:00', 'verifying new Zephyr post on pinterest'],
        ['22:00', 'listening to her new music on the playlist'],
        ['23:30', 'regretting my choice again and again and missing her'],
        ['all day', 'feeling jealousy all day and wanna die for feeling like nothing']
    ];
    frPaper(0.42, 0.66, 420, 660, function (g, w, h) {
        g.fillStyle = '#f4efdc'; g.fillRect(0, 0, w, h);
        g.strokeStyle = 'rgba(70,110,170,0.3)'; g.lineWidth = 1;
        for (let y = 62; y < h; y += 25) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
        g.strokeStyle = 'rgba(200,60,60,0.45)'; g.beginPath(); g.moveTo(74, 0); g.lineTo(74, h); g.stroke();
        g.textBaseline = 'alphabetic';
        g.fillStyle = '#7a1f2b'; g.font = "bold 32px " + FR_HAND; g.fillText('my day', 86, 42);
        g.strokeStyle = '#7a1f2b'; g.lineWidth = 2; g.beginPath(); g.moveTo(86, 50); g.lineTo(210, 48); g.stroke();
        let y = 88;
        FR_SCHEDULE.forEach(function (it) {
            g.fillStyle = '#7a1f2b'; frFit(g, it[0], 6, y, 62, 20, 'bold ');
            g.fillStyle = '#1c2a4a'; g.font = "22px " + FR_HAND;
            y = frWrap(g, it[1], 84, y, w - 96, 25) + 12;
        });
    }, 0.26, 1.58, 0.025, [[-0.13, 0.325, 0xe0b020], [0.13, 0.325, 0x3a9b5a]]);

    // ── EN HAUT : liste des comptes pinterest (le dernier : on n'est pas sur que ce soit son compte) ──
    const FR_ACCOUNTS = [['SoukokuDarling'], ['CallmeZephyrofficial'], ['callmeZephyrFXXX'], ['DazaiFXXX'], ['iwasbornfromnothingness', true]];   // true = on n'est pas sur que ce soit son compte : « ? » rouge a part
    frPaper(0.34, 0.42, 340, 420, function (g, w, h) {
        g.fillStyle = '#fbf6f0'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#d4202f'; g.beginPath(); g.arc(30, 36, 16, 0, Math.PI * 2); g.fill();          // petit logo "pin"
        g.fillStyle = '#fff'; g.font = "bold 22px Arial, sans-serif"; g.textAlign = 'center'; g.fillText('P', 30, 44); g.textAlign = 'left';
        g.fillStyle = '#1c2a4a';
        frFit(g, 'her pinterest', 58, 34, w - 70, 28, 'bold ');
        frFit(g, 'account :', 58, 62, w - 70, 28, 'bold ');
        g.strokeStyle = '#d4202f'; g.lineWidth = 2; g.beginPath(); g.moveTo(14, 78); g.lineTo(w - 14, 76); g.stroke();
        let y = 118;
        FR_ACCOUNTS.forEach(function (a) {
            g.fillStyle = '#1c2a4a'; g.font = "24px " + FR_HAND; g.fillText('\u2022', 14, y);
            const r = frFit(g, a[0], 34, y, w - 46 - (a[1] ? 34 : 0), 24);
            if (a[1]) {                                              // point d'interrogation separe du nom, en rouge, un peu plus gros
                g.fillStyle = '#d4202f'; g.font = 'bold ' + (r.size + 12) + 'px ' + FR_HAND;
                g.fillText('?', 34 + r.width + 12, y + 2);
            }
            y += 48;
        });
    }, 0.67, 1.72, -0.03, [[0, 0.215, 0xd4202f]]);

    // ── EN BAS : photos (nikolajfrigo1 / nikolajfrigo2), style polaroid + aimant ──
    function frPhoto(url, x, y, rz, magColor, BW, BH, cutout) {
        // cutout = PNG sans fond : pas de cadre blanc, on voit directement le dessin decoupe sur la porte
        if (!cutout) frFace(BW + 0.028, BH + 0.06, lam(0xf1ede2, { emissive: 0x2a2822 }), x, y, rz, 0.002);
        const mImg = cutout ? lam(0x555555, { transparent: true, alphaTest: 0.02, depthWrite: false }) : lam(0x555555);
        const img = frFace(BW, BH, mImg, x, y + (cutout ? 0 : 0.014), rz, 0.006);
        new THREE.TextureLoader().load(url, function (tex) {
            setSRGB(tex);
            const asp = (tex.image && tex.image.width && tex.image.height) ? tex.image.width / tex.image.height : BW / BH;
            let w = BW, h = w / asp; if (h > BH) { h = BH; w = h * asp; }
            img.scale.set(w / BW, h / BH, 1);
            mImg.map = tex; mImg.color.set(0xffffff); mImg.emissive.set(0xffffff); mImg.emissiveMap = tex; mImg.emissiveIntensity = 0.25; mImg.needsUpdate = true;
        }, undefined, function () { console.warn('frigo : photo introuvable (' + url + ')'); });
        frMagnet(x, y + BH / 2 + (cutout ? 0 : 0.02), magColor);
    }
    frPhoto('images/nikolajfrigo1.jpg', 0.67, 1.2, 0.04, 0xc0392b, 0.24, 0.28, false);    // juste sous la liste pinterest (il y avait de la place)
    frPhoto('images/nikolajfrigo2.png', 0.4, 0.66, -0.03, 0x2e6fb0, 0.34, 0.4, true);     // PNG sans fond : decoupe, sans cadre

    // ─── PORTE K (cuisine → dreamcore) : vieille porte à quatre panneaux, peinte d'un vieux rose poussiéreux,
    //     panneaux un ton plus sombre, bouton en porcelaine jaunie sur rosace de laiton bruni. Mat, couleurs sourdes.
    const kLeafMat = lam(0xffffff, { map: oldPaint('#6f5a63', 'rgba(150,135,120,0.3)') });
    const mKPanel = lam(0x5a4950);
    const mKFrame = lam(0x4e4540);
    const mPorcelain = lam(0xc9c1ae);
    const kPivot = new THREE.Group();
    kPivot.position.set(K0, 0.02, -FOUR_ROOM_W / 2 - 0.01);   // le battant s'ouvre vers la cuisine
    kPivot.userData.kind = 'kdoor';
    room.add(kPivot);
    box(1.24, 2.31, 0.05, kLeafMat, 0.625, 1.155, 0, kPivot);
    [-1, 1].forEach(function(s) {
        [0.355, 0.895].forEach(function(pu) {
            box(0.42, 0.95, 0.006, mKPanel, pu, 1.68, s * 0.028, kPivot);     // grands panneaux du haut
            box(0.42, 0.72, 0.006, mKPanel, pu, 0.58, s * 0.028, kPivot);     // petits panneaux du bas
        });
        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 14, 10), mPorcelain);
        knob.position.set(1.08, 1.0, s * 0.07); kPivot.add(knob);
        const rose = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.01, 14), mOldBrass);
        rose.rotation.x = Math.PI / 2; rose.position.set(1.08, 1.0, s * 0.03); kPivot.add(rose);
        const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.03, 8), mOldBrass);
        neck.rotation.x = Math.PI / 2; neck.position.set(1.08, 1.0, s * 0.048); kPivot.add(neck);
    });
    const KFW = 0.06, KFD = 0.12, KV = -FOUR_ROOM_W / 2 - 0.01;     // KV : milieu du mur (cuisine v = -3, dreamcore v = -3,02)
    box(KFW, OPEN_H, KFD, mKFrame, K0 - KFW / 2, OPEN_H / 2, KV);
    box(KFW, OPEN_H, KFD, mKFrame, K1 + KFW / 2, OPEN_H / 2, KV);
    box(K1 - K0 + 2 * KFW, KFW, KFD, mKFrame, KU, OPEN_H + KFW / 2, KV);

    // ─── LAMPE UNIQUE (ampoule au bout d'un fil) ─────────────────
    const LAMP_Y = 2.45, LAMP_I = 2.4;          // LAMP_U / LAMP_V : voir le début de la fonction
    const lamp = new THREE.PointLight(0xffc98a, LAMP_I, 6.5, 2);
    lamp.position.set(LAMP_U, LAMP_Y - 0.12, LAMP_V);
    lamp.userData.spillIntensity = LAMP_I * 0.9;   // idem pour la fenetre du dreamcore
    room.add(lamp);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, H - LAMP_Y - 0.1, 5), mIron);
    cord.position.set(LAMP_U, (H + LAMP_Y + 0.1) / 2, LAMP_V);
    room.add(cord);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.17, 14, 1, true),
        lam(0x8a7d5c, { side: THREE.DoubleSide, emissive: 0x1a1408, emissiveIntensity: 0.4 }));
    shade.position.set(LAMP_U, LAMP_Y + 0.02, LAMP_V);
    room.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe6b8 }));
    bulb.position.set(LAMP_U, LAMP_Y - 0.1, LAMP_V);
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
    rug.position.set(LAMP_U, 0.004, LAMP_V);
    room.add(rug);
    const mLoose = lam(0xc9c0a0, { side: THREE.DoubleSide });
    for (let i = 0; i < 9; i++) {
        const p = plane(0.2 + rnd() * 0.06, 0.27, mLoose, 3.6 + rnd() * 3.2, 0.008 + i * 0.0005, LAMP_V - 1.6 + rnd() * 3.2, -Math.PI / 2);
        p.rotation.z = rnd() * Math.PI * 2;
        p.raycast = noop;
    }

    // ─── GRAND TABLEAU VERT (images/tableau.png) ─────────────────
    const BOARD_W = 4.4, BOARD_H = 2.3;
    const board = new THREE.Group();
    board.position.set(BOARD_U, 1.85, R2V1 + 0.06);
    board.rotation.y = 0;                       // sur le mur du fond, regarde vers la porte K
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
        // fond transparent de l'image : le vert du tableau doit se voir à travers (sinon les pixels transparents deviennent noirs)
        const m = lam(0xffffff, { map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.35, transparent: true, alphaTest: 0.02, depthWrite: false });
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
    ward.position.set(WARD_U, 0, WARD_V);
    ward.rotation.y = Math.PI;                  // dos au mur du fond, les portes regardent la pièce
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
    melody.userData.kind = 'plush';                 // cliquable / visable (armoire ouverte)
    ward.add(melody);

    // ── LA PELUCHE SE DÉCOUD : la manivelle de la boîte à musique (objet 'music_crank') est cachée dedans.
    // Armoire ouverte + cutter en main, lame SORTIE, on vise la peluche et on tape : elle s'ouvre (fente + bourre de coton, pas de sang),
    // elle parle (texte + petite voix si le navigateur sait parler), et la manivelle tombe sur l'étagère : on la prend en cliquant dessus.
    // État sauvegardé (state.plush) ; la manivelle n'apparaît qu'une seule fois (items.placeOnce).
    const mSlitP = lam(0x2a1822), mStuff = lam(0xfffaf5, { emissive: 0x3a3634, emissiveIntensity: 0.5 });
    const plushCut = new THREE.Group(); plushCut.visible = false; melody.add(plushCut);
    const pSlit = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.012, 0.006), mSlitP);
    pSlit.position.set(0, 0.13, -0.133); pSlit.rotation.z = -0.25; plushCut.add(pSlit);
    [[-0.03, 0.125, -0.14, 0.022], [0.02, 0.13, -0.145, 0.028], [0.045, 0.12, -0.138, 0.018], [-0.005, 0.118, -0.15, 0.02]].forEach(function(s) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(s[3], 8, 6), mStuff); m.position.set(s[0], s[1], s[2]); plushCut.add(m);
    });
    const puffs = [];
    let plushT = -1;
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
    rect(WARD_U - 0.7, WARD_U + 0.7, R2V1, R2V1 + 0.65);

    // ─── FAUTEUIL ────────────────────────────────────────────────
    const chair = new THREE.Group();
    chair.position.set(CHAIR_U, 0, CHAIR_V);
    chair.rotation.y = Math.atan2(LAMP_U - CHAIR_U, LAMP_V - CHAIR_V);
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
    const chairRect = rect(CHAIR_U - 0.5, CHAIR_U + 0.5, CHAIR_V - 0.5, CHAIR_V + 0.5);
    chair.userData.kind = 'chair';                  // cliquable : on s'assoit (aucune lueur), puis un seul bouton « Stand up »

    // ─── S'ASSEOIR SUR LE FAUTEUIL ───────────────────────────────
    // Clic sur le fauteuil -> la caméra glisse jusqu'à l'assise et le joueur ne bouge plus ; bouton « Stand up » pour se lever.
    // L'état « assis » est sauvegardé (le jeu se rouvre dans cette position).
    // Pour geler les commandes du joueur ailleurs dans le jeu : options o.onSit / o.onStand, ou événements window 'bt-sit' / 'bt-stand'.
    let seatMode = 0, seatT = 0, seatBtn = null, chairSaved = null;      // 0 debout | 1 s'assoit | 2 assis | 3 se lève
    const seatFrom = new THREE.Vector3(), seatPos = new THREE.Vector3(), seatOut = new THREE.Vector3(), seatTmp = new THREE.Vector3();
    const qFrom = new THREE.Quaternion(), qSeat = new THREE.Quaternion(), qTmp = new THREE.Quaternion(), mTmp = new THREE.Matrix4();
    function setCamWorldPos(v) {
        if (!camera) return;
        if (camera.parent) { camera.parent.updateWorldMatrix(true, false); seatTmp.copy(v); camera.parent.worldToLocal(seatTmp); camera.position.copy(seatTmp); }
        else camera.position.copy(v);
    }
    function setCamWorldQuat(q) {
        if (!camera) return;
        if (camera.parent) { camera.parent.getWorldQuaternion(qTmp); camera.quaternion.copy(qTmp.invert().multiply(q)); }
        else camera.quaternion.copy(q);
    }
    function chairPoints() {
        room.updateWorldMatrix(true, true);
        seatPos.set(0, 1.12, 0.04); chair.localToWorld(seatPos);              // yeux assis
        seatOut.set(0, 1.7, 1.25); chair.localToWorld(seatOut);               // debout, devant le fauteuil
        seatTmp.set(0, 1.0, 2.5); chair.localToWorld(seatTmp);                // on regarde droit devant
        mTmp.lookAt(seatPos, seatTmp, new THREE.Vector3(0, 1, 0)); qSeat.setFromRotationMatrix(mTmp);
    }
    function showSeatBtn(on) {
        if (!seatBtn && on) {
            seatBtn = document.createElement('button');
            seatBtn.textContent = 'Stand up';
            seatBtn.style.cssText = 'position:fixed;left:50%;bottom:24%;transform:translateX(-50%);z-index:30;padding:12px 30px;font:bold 16px Arial,sans-serif;' +
                'color:#f3efe4;background:rgba(20,16,12,.85);border:1px solid rgba(243,239,228,.45);border-radius:10px;cursor:pointer;display:none;touch-action:manipulation;';
            ['pointerdown', 'mousedown', 'touchstart'].forEach(function(ev) { seatBtn.addEventListener(ev, function(e) { e.stopPropagation(); }); });
            seatBtn.addEventListener('click', function(e) { e.stopPropagation(); standUp(); });
            document.body.appendChild(seatBtn);
        }
        if (seatBtn) seatBtn.style.display = on ? 'block' : 'none';
    }
    function chairCollision(on) {                                            // la collision du fauteuil ne gêne pas quand on est dedans
        if (!chairRect) return;
        if (on) { if (chairSaved) { chairRect.x1 = chairSaved.x1; chairRect.z1 = chairSaved.z1; chairSaved = null; } }
        else if (!chairSaved) { chairSaved = { x1: chairRect.x1, z1: chairRect.z1 }; chairRect.x1 = chairRect.x0; chairRect.z1 = chairRect.z0; }
    }
    function sitDown() {
        if (seatMode !== 0 || !camera) return;
        chairPoints();
        camera.getWorldPosition(seatFrom); camera.getWorldQuaternion(qFrom);
        seatMode = 1; seatT = 0; state.seated = 1; chairCollision(false); save();
        try { window.dispatchEvent(new CustomEvent('bt-sit', { detail: { place: 'fourooms' } })); } catch (e) {}
        if (typeof o.onSit === 'function') { try { o.onSit(); } catch (e) {} }
    }
    function standUp() {
        if (seatMode !== 2) return;
        chairPoints();
        seatFrom.copy(seatPos); seatMode = 3; seatT = 0; state.seated = 0; showSeatBtn(false); save();
    }
    function seatTick(dt) {
        if (seatMode === 0) return;
        chairPoints();
        if (seatMode === 1) {
            seatT = Math.min(1, seatT + dt / 0.7); const e = ease(seatT);
            seatTmp.copy(seatFrom).lerp(seatPos, e); setCamWorldPos(seatTmp);
            qTmp.copy(qFrom).slerp(qSeat, e); setCamWorldQuat(qTmp);
            if (seatT >= 1) { seatMode = 2; showSeatBtn(true); }
        } else if (seatMode === 2) {
            setCamWorldPos(seatPos);                                          // on ne bouge plus : la caméra reste sur l'assise (on peut regarder autour)
            showSeatBtn(true);
        } else if (seatMode === 3) {
            seatT = Math.min(1, seatT + dt / 0.6); const e = ease(seatT);
            seatTmp.copy(seatPos).lerp(seatOut, e); setCamWorldPos(seatTmp);
            if (seatT >= 1) {
                seatMode = 0; chairCollision(true);
                try { window.dispatchEvent(new CustomEvent('bt-stand', { detail: { place: 'fourooms' } })); } catch (e2) {}
                if (typeof o.onStand === 'function') { try { o.onStand(); } catch (e3) {} }
            }
        }
    }

    // ─── CARTON VINTAGE PAR TERRE (2 rabats cliquables) ──────────
    const BL = 1.0, BW = 0.7, BH = 0.5, BT = 0.012;
    const cardbox = new THREE.Group();
    cardbox.position.set(BOX_U, 0, BOX_V);
    cardbox.rotation.y = Math.PI + 0.2;             // rabat A côté porte K, rabat B vers le tableau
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
        '0001': { len: 4, hint: [
            { w: 'a', t: "Sorry if I was a bit late for wishing you, you not angry?" },
            { w: 'b', t: "I don't really care." } ] },
        '0006': { len: 15, hint: [
            { w: 'b', t: "I'll always be waiting for you\u2026 With open arms." },
            { w: 'a', t: "I don't want to lose you, (if only you knew)" } ] }
    };
    const MSGS = o.messages || [
        { id: '0001', title: 'Blue Butterfly', url: 'realitem/0001.bin', seal: '#2f5fa8', stripe2: '#c9d9ee', ink: '#1d2f5a', stampBg: '#2f5fa8', motif: 'butterfly' },
        { id: '0006', title: 'Friend Forever', url: 'realitem/0006.bin', seal: '#a8323f', stripe2: '#f0cdd2', ink: '#5a1d2a', stampBg: '#a8323f', motif: 'heart' }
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
    const mSeal = lam(0xc6ab6e, { transparent: true, opacity: 0.96 });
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
        // demi-ruban de scotch qui ferme le carton : bord extérieur = charnière, il se soulève quand il est coupé
        const half = new THREE.Group();
        half.position.set(0, 0.0095, -sign * (BW / 4 - 0.0225 - 0.0205));
        const halfMesh = new THREE.Mesh(new THREE.PlaneGeometry(BL - 0.04, 0.041), mSeal);
        halfMesh.rotation.x = -Math.PI / 2;
        halfMesh.position.set(0, 0, -sign * 0.0205);
        halfMesh.raycast = noop;
        half.add(halfMesh);
        flap.add(half);
        return { pivot: pivot, flap: flap, half: half };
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
    rect(BOX_U - 0.4, BOX_U + 0.4, BOX_V - 0.25, BOX_V + 0.25);          // collision réduite : on peut s'approcher et se pencher au-dessus du carton

    // ─── CARTON SCOTCHÉ : on le coupe avec le cutter (animation), puis on ouvre les rabats à la main ──
    const TAPE_Y = BH + 0.017, CUT_DUR = 1.5, CUT_X0 = -BL / 2 + 0.07, CUT_X1 = BL / 2 - 0.07;
    const cutG = new THREE.Group();                          // petit cutter rose qui glisse le long du scotch (origine = pointe de la lame)
    cutG.visible = false;
    cardbox.add(cutG);
    box(0.12, 0.02, 0.034, lam(0xe58fb0), -0.07, 0.003, 0, cutG);
    box(0.05, 0.0025, 0.02, lam(0xdfe3e8), -0.02, -0.003, 0, cutG);
    box(0.03, 0.006, 0.012, lam(0x7a4a5c), -0.08, 0.016, 0, cutG);
    const mSlit = new THREE.MeshBasicMaterial({ color: 0x24180d, transparent: true, opacity: 0.9 });
    const slit = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.006), mSlit);   // la fente qui s'ouvre derrière la lame
    slit.rotation.x = -Math.PI / 2; slit.position.y = TAPE_Y + 0.0005; slit.visible = false; slit.raycast = noop;
    cardbox.add(slit);
    const scrapGeo = new THREE.BoxGeometry(0.007, 0.003, 0.007), mScrap = lam(0xb89a6a), scraps = [];
    let cutT = -1, liftT = 0, scrapClock = 0, toastT = null, actx = null;
    function applyCutVisual() {
        const l = ease(liftT) * 0.1;
        flapA.half.rotation.x = -l; flapB.half.rotation.x = l;          // les deux moitiés du scotch se décollent un peu
        mSlit.opacity = 0.9 * (1 - ease(liftT));
        if (liftT >= 1) slit.visible = false;
    }
    function toast(msg) {
        try { const it = window.Illusion && window.Illusion.items; if (it && it.toast) { it.toast(msg); return; } } catch (e) {}
        let el = document.getElementById('bt-fourooms-toast');
        if (!el) {
            el = document.createElement('div'); el.id = 'bt-fourooms-toast';
            el.style.cssText = 'position:fixed;left:50%;top:18%;transform:translateX(-50%);background:rgba(20,16,12,.88);color:#f3efe4;font:15px/1.3 Georgia,serif;padding:8px 16px;border-radius:8px;z-index:9999;pointer-events:none;transition:opacity .3s;max-width:86%;text-align:center;';
            document.body.appendChild(el);
        }
        el.textContent = msg; el.style.opacity = '1';
        clearTimeout(el._t); el._t = setTimeout(function() { el.style.opacity = '0'; }, 2200);
    }
    function playRip() {                                      // petit bruit de scotch / lame qui coupe
        try {
            const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
            actx = actx || new AC(); if (actx.state === 'suspended') actx.resume();
            const t0 = actx.currentTime, n = Math.floor(actx.sampleRate * CUT_DUR);
            const buf = actx.createBuffer(1, n, actx.sampleRate), d = buf.getChannelData(0);
            for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (0.55 + 0.45 * Math.sin(i / 70));
            const src = actx.createBufferSource(); src.buffer = buf;
            const bp = actx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.8;
            bp.frequency.setValueAtTime(1400, t0); bp.frequency.linearRampToValueAtTime(2800, t0 + CUT_DUR);
            const g = actx.createGain();
            g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(0.12, t0 + 0.1);
            g.gain.setValueAtTime(0.12, t0 + CUT_DUR - 0.2); g.gain.linearRampToValueAtTime(0.0001, t0 + CUT_DUR);
            src.connect(bp); bp.connect(g); g.connect(actx.destination); src.start(t0);
        } catch (e) { /* pas de son */ }
    }
    function spawnScrap(x) {                                  // petits copeaux de scotch / carton
        const m = new THREE.Mesh(scrapGeo, mScrap); m.raycast = noop;
        m.position.set(x, TAPE_Y + 0.005, (Math.random() - 0.5) * 0.03);
        m.userData.v = new THREE.Vector3((Math.random() - 0.2) * 0.12, 0.25 + Math.random() * 0.2, (Math.random() - 0.5) * 0.25);
        m.userData.life = 0.6;
        cardbox.add(m); scraps.push(m);
    }
    function scrapTick(dt) {
        for (let i = scraps.length - 1; i >= 0; i--) {
            const m = scraps[i], u = m.userData;
            u.life -= dt; u.v.y -= 2.5 * dt;
            m.position.addScaledVector(u.v, dt); m.rotation.x += dt * 9; m.rotation.z += dt * 7;
            m.scale.setScalar(Math.max(0.01, u.life / 0.6));
            if (u.life <= 0) { cardbox.remove(m); scraps.splice(i, 1); }
        }
    }
    const _o = new THREE.Vector3(), _p = new THREE.Vector3(), _c = new THREE.Vector3();
    function sealDist(origin) {                               // distance entre le regard et le dessus du carton
        _c.set(0, TAPE_Y, 0); cardbox.localToWorld(_c);
        return _c.distanceTo(origin);
    }
    function aimsAtSeal(origin, dir) {                        // on regarde le dessus du carton (même portée que le clic sur les rabats)
        if (!origin || !dir) return false;
        cardbox.updateWorldMatrix(true, false);
        const dist = sealDist(origin);
        if (dist > 4.2) return false;
        _o.copy(origin); cardbox.worldToLocal(_o);
        _p.copy(origin).add(dir); cardbox.worldToLocal(_p); _p.sub(_o);
        if (Math.abs(_p.y) > 1e-4) {
            const t = (TAPE_Y - _o.y) / _p.y;
            if (t >= 0 && t <= 4.6 && Math.abs(_o.x + _p.x * t) <= BL / 2 + 0.15 && Math.abs(_o.z + _p.z * t) <= BW / 2 + 0.15) return true;   // le regard tombe sur le dessus du carton
        }
        _c.set(0, TAPE_Y, 0); cardbox.localToWorld(_c); _c.sub(origin);
        return dir.angleTo(_c) < 0.7;                         // ou on fait face au carton (environ 40°)
    }
    function startCut() {
        if (cutT >= 0) return;
        clearTimeout(toastT);
        cutT = 0; scrapClock = 0; cutG.visible = true; slit.visible = true; slit.scale.x = 0.001; mSlit.opacity = 0.9;
        playRip();
    }
    function cutTick(dt) {
        if (cutT >= 0) {
            cutT += dt;
            const p = Math.min(1, cutT / CUT_DUR), x = CUT_X0 + (CUT_X1 - CUT_X0) * p;
            const drop = (1 - Math.min(1, cutT / 0.25)) * 0.07;                 // le cutter descend sur le scotch, puis glisse
            cutG.position.set(x, TAPE_Y + 0.003 + drop + 0.0015 * Math.sin(cutT * 45), 0);
            cutG.rotation.set(0, 0, -0.42 + drop * 3);
            if (cutT > 0.2) {
                slit.scale.x = Math.max(0.001, x - CUT_X0); slit.position.set(CUT_X0 + (x - CUT_X0) / 2, TAPE_Y + 0.0005, 0);
                scrapClock -= dt;
                if (scrapClock <= 0 && p < 1) { scrapClock = 0.03; spawnScrap(x); }
            }
            if (p >= 1) { cutT = -1; cutG.visible = false; state.cut = 1; liftT = 0; save(); }
        }
        if (state.cut && liftT < 1) { liftT = Math.min(1, liftT + dt / 0.6); applyCutVisual(); }
        scrapTick(dt);
    }

    // ─── ÉTAT (porte + 2 rabats), mémorisé ───────────────────────
    const SAVE_KEY = 'bt_fourooms_' + seedIdx;
    // La sauvegarde principale (apartment.js : getSaveState / applySaveState) garde déjà l'état du carton. L'ancienne copie dans localStorage survivait à la
    // « remise à zéro » du jeu : le carton restait coupé / ouvert. On ne s'en sert plus (sauf si useLocalStorage: true est demandé) et on supprime l'ancienne.
    const useLS = o.useLocalStorage === true;
    if (!useLS) { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} }
    const state = { door: 0, flapA: 0, flapB: 0, ward: 0, cut: 0, seated: 0, kitchen: 0, fridge: 0, plush: 0 };     // cut : 0 = carton scotché, 1 = scotch coupé
    let doorT = 0, fAT = 0, fBT = 0, wT = 0, kT = 0, frT = 0;
    function save() {
        if (!useLS) return;
        try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) {}
    }
    function applySaveState(s) {
        if (!s) return;
        state.door = s.door ? 1 : 0; state.ward = s.ward ? 1 : 0;
        state.plush = s.plush ? 1 : 0; plushCut.visible = !!state.plush; melody.rotation.z = state.plush ? 0.1 : 0;     // peluche déjà découpée
        state.kitchen = s.kitchen ? 1 : 0; kT = state.kitchen;
        state.fridge = s.fridge ? 1 : 0; frT = state.fridge;     // le frigo reste ouvert / ferme comme on l'a laisse
        if (s.cut === undefined) { state.cut = 0; state.flapA = 0; state.flapB = 0; }   // ancienne sauvegarde : le carton redevient fermé et scotché
        else { state.cut = s.cut ? 1 : 0; state.flapA = state.cut && s.flapA ? 1 : 0; state.flapB = state.cut && s.flapB ? 1 : 0; }
        doorT = state.door; fAT = state.flapA; fBT = state.flapB; wT = state.ward;   // immédiat, sans animation
        cutT = -1; cutG.visible = false; liftT = state.cut ? 1 : 0; slit.visible = false; applyCutVisual();
        state.seated = s.seated ? 1 : 0;
        if (state.seated) { seatMode = 2; chairCollision(false); } else if (seatMode === 2) { seatMode = 0; chairCollision(true); showSeatBtn(false); }
    }
    if (useLS) {
        try { applySaveState(JSON.parse(localStorage.getItem(SAVE_KEY) || 'null')); } catch (e) {}
    }

    // Collisions de la pièce (les passages sont gérés avec la porte)
    rect(FOUR_ROOM_D, FOUR_ROOM_D + 0.6, -FOUR_ROOM_W / 2 - 0.6, FOUR_ROOM_W / 2 + 0.6);
    rect(0, FOUR_ROOM_D + 0.6, FOUR_ROOM_W / 2, FOUR_ROOM_W / 2 + 0.6);
    // mur entre dreamcore et cuisine : ouvert seulement à la porte
    rect(0, K0, -FOUR_ROOM_W / 2 - 0.6, -FOUR_ROOM_W / 2);
    rect(K1, KIT_U, -FOUR_ROOM_W / 2 - 0.6, -FOUR_ROOM_W / 2);
    rect(K0, K1, -FOUR_ROOM_W / 2 - 0.15, -FOUR_ROOM_W / 2, { active: function() { return kT < 0.55; } });
    // dreamcore (rangée 2) : murs ; cuisine (rangée 1) : table et plan de travail
    rect(KIT_U, KIT_U + 0.6, R2V1 - 0.6, -FOUR_ROOM_W / 2);
    rect(kTU - 0.95, kTU + 0.95, kTV - 0.65, kTV + 0.65);
    rect(3.4, 9.4, KFAR - 0.6, KFAR);
    rect(2.1, 3.1, KFAR - 0.8, KFAR);                         // frigo
    rect(0, KIT_U + 0.6, R2V1 - 0.6, R2V1);
    rect(0, 0.6, R2V1, -FOUR_ROOM_W / 2 - 0.6);
    rect(0, 0.6, -FOUR_ROOM_W / 2 - 0.6, -0.70);
    rect(0, 0.6, 0.70, FOUR_ROOM_W / 2 + 0.6);
    rect(-0.15, 0.55, -0.70, 0.70, { active: function() { return doorT < 0.55; } });   // porte fermée = bloque
    rect(0, 1.3, -0.80, -0.52, { active: function() { return doorT >= 0.55; } });      // battant ouvert

    // ─── VISIONNEUSE (petit écran vintage déplaçable, le jeu reste utilisable autour) ───
    const viewer = (function() {
        let root = null, panel = null, frame = null, titleEl = null, shown = false, current = -1, dx = 0, dy = 0, gate = null, gateFit = null, unlocked = {}, cache = {}, busy = false;
        function close() {
            if (!root || !shown) return;
            shown = false;
            root.style.display = 'none';
            if (canvas && canvas.focus) { try { canvas.focus(); } catch (e) {} }
        }
        // Déchiffre un fichier .bin (AES-GCM, clé dérivée du code par PBKDF2) -> texte HTML ; lève une erreur si le code est faux
        async function decryptItem(url, code) {
            if (!window.crypto || !crypto.subtle) throw new Error('nocrypto');
            const r = await fetch(url);
            if (!r.ok) throw new Error('fetch');
            const buf = new Uint8Array(await r.arrayBuffer());
            const salt = buf.slice(0, 16), iv = buf.slice(16, 28), tag = buf.slice(28, 44), data = buf.slice(44);
            const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveKey']);
            const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt, iterations: 200000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
            const ct = new Uint8Array(data.length + tag.length); ct.set(data, 0); ct.set(tag, data.length);
            const clear = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv }, key, ct);
            let html = new TextDecoder().decode(clear);
            if (!/<base\s/i.test(html)) {                   // les liens relatifs du HTML restent calculés depuis realitem/
                const b = '<base href="' + url.replace(/[^\/]*$/, '') + '">';
                html = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, function(m) { return m + b; }) : b + html;
            }
            return html;
        }
        function onKey(e) { if (e.key === 'Escape' && shown) { e.stopPropagation(); close(); } }
        function build() {
            const st = document.createElement('style');
            st.textContent = '@keyframes btOn{0%{opacity:0;transform:scale(.94,.88)}100%{opacity:1;transform:scale(1)}}@keyframes btShake{0%,100%{transform:translateX(0)}20%{transform:translateX(-9px)}40%{transform:translateX(8px)}60%{transform:translateX(-6px)}80%{transform:translateX(4px)}}';
            document.head.appendChild(st);
            root = document.createElement('div');
            root.style.cssText = 'position:fixed;left:0;top:0;right:0;bottom:70px;z-index:10;display:none;' +      // laisse visibles les boutons de world_base.html (haut et bas)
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
            const plen = d.len || sec.len || 8; let hint = d.hint || sec.hint || [];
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
            input.type = 'text'; input.maxLength = 24; input.placeholder = new Array(plen + 1).join('\u2022');   // un point par caractère
            input.enterKeyHint = 'go';
            input.autocomplete = 'off'; input.spellcheck = false;
            input.setAttribute('autocapitalize', 'off'); input.setAttribute('autocorrect', 'off');
            input.style.cssText = 'width:calc(' + plen + ' * (1ch + 2px) + 10px);min-width:80px;max-width:100%;box-sizing:border-box;text-align:center;font:bold ' + (narrow ? 16 : 20) + 'px "Courier New",monospace;letter-spacing:2px;padding:2px 0;border:0;border-bottom:2px solid #1c1814;background:transparent;color:#1c1814;outline:none;';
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
            async function tryOpen() {
                if (busy) return;
                busy = true; msg.textContent = '...';
                let html = null, why = '';
                try { html = await decryptItem(d.url, input.value.trim().toLowerCase()); } catch (e) { why = e && e.message; }
                busy = false;
                if (html !== null) {
                    unlocked[i] = true; cache[i] = html; msg.textContent = '';
                    try { window.dispatchEvent(new CustomEvent('bt-letter-unlocked', { detail: { id: d.id } })); } catch (e) {}   // le chat gardien compte la tache « debloquer une lettre »
                    gate.style.opacity = '0';
                    setTimeout(function() { if (current !== i) { frame.srcdoc = html; current = i; } gate.style.display = 'none'; try { frame.focus(); } catch (e) {} }, 380);
                } else {
                    msg.textContent = why === 'nocrypto' ? 'needs https or localhost' : (why === 'fetch' ? 'file not found' : 'wrong code'); input.value = '';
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
                if (current !== i) { frame.srcdoc = cache[i]; current = i; }
                try { frame.focus(); } catch (e) {}
            } else {
                if (current !== -1) { frame.srcdoc = ''; current = -1; }
                showGate(i);
            }
        }
        return { open: open, close: close, isOpen: function() { return shown; } };
    })();

    // ─── INTERACTIONS (souris et doigt) ──────────────────────────
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const tmpV = new THREE.Vector3();
        let hoverKind = null, setPointer = false;

    function camLocal() {
        camera.getWorldPosition(tmpV);
        const l = toLocal(tmpV.x, tmpV.z);
        l.y = tmpV.y;
        return l;
    }
    function inDream(l) { return l.u > 0.15 && l.u < KIT_U && l.v < R2V0 && l.v > R2V1; }                  // dans le dreamcore (rangée 2)
    function inKit(l) { return l.u > 0.15 && l.u < FOUR_ROOM_D && Math.abs(l.v) < FOUR_ROOM_W / 2; }       // dans la cuisine (rangée 1)
    function allowed(kind, l) {
        if (Math.abs(l.y - 1.7) > 1.3) return false;
        if (kind === 'door') return Math.hypot(l.u, l.v) < 3.2;
        if (kind === 'kdoor') return Math.hypot(l.u - KU, l.v + FOUR_ROOM_W / 2) < 3.2;
        if (kind === 'fridge') return Math.hypot(l.u - FR_U, l.v - FR_FRONT) < 3.4;
        const inside = inDream(l);
        if (kind === 'ward') return inside && Math.hypot(l.u - WARD_U, l.v - WARD_V) < 3.4;
        if (kind === 'plush') return inside && state.ward && Math.hypot(l.u - WARD_U, l.v - WARD_V) < 3.4;
        if (kind === 'chair') return inside && Math.hypot(l.u - CHAIR_U, l.v - CHAIR_V) < 3.4;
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
            if (kind === 'chair') { sitDown(); return; }
            if (kind === 'door') state.door = state.door ? 0 : 1;
            else if (kind === 'flapA' || kind === 'flapB') {
                if (!state.cut) {                                   // scotché : il faut le couper (le coup de cutter arrive juste après le clic)
                    
                    return;
                }
                if (kind === 'flapA') state.flapA = state.flapA ? 0 : 1; else state.flapB = state.flapB ? 0 : 1;
            }
            else if (kind === 'plush') {                         // le coup de cutter (si on le tient) arrive 0,3 s après le clic et annule l'indice
                
                return;
            }
            else if (kind === 'ward') state.ward = state.ward ? 0 : 1;
            else if (kind === 'kdoor') state.kitchen = state.kitchen ? 0 : 1;
            else if (kind === 'fridge') state.fridge = state.fridge ? 0 : 1;
            else if (typeof kind === 'string' && kind.indexOf('msg') === 0) { viewer.open(parseInt(kind.slice(3), 10)); return; }
            else return;
            save();
        });
    }

    const _cw = new THREE.Vector3(), _cd = new THREE.Vector3(), _pw = new THREE.Vector3();
    function aimsAtPlush(origin, dir) {                     // armoire ouverte, peluche pas encore découpée, on la regarde de près
        if (!origin || !dir || state.plush || !state.ward || wT < 0.8) return false;
        melody.updateWorldMatrix(true, false);
        melody.localToWorld(_pw.set(0, 0.2, -0.06)); _pw.sub(origin);
        return _pw.length() < 2.6 && dir.angleTo(_pw) < 0.55;
    }
    function plushSay(text) {                               // la peluche parle : texte à l'écran seulement (plus de voix)
        // plus aucun texte : la peluche ne dit plus rien
    }
    function spawnPuff() {                                  // un petit flocon de bourre qui s'échappe de la fente
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.012 + Math.random() * 0.012, 6, 5), mStuff);
        m.position.set((Math.random() - 0.5) * 0.1, 0.13 + (Math.random() - 0.5) * 0.04, -0.14);
        melody.add(m);
        puffs.push({ m: m, vx: (Math.random() - 0.5) * 0.25, vy: 0.2 + Math.random() * 0.35, vz: -0.15 - Math.random() * 0.3, life: 1.1 + Math.random() * 0.6 });
    }
    function startPlushCut() {
        if (state.plush) return;
        state.plush = 1; save();
        plushCut.visible = true; plushT = 0;
        playRip();
        for (let i = 0; i < 16; i++) spawnPuff();
        const L = ['Oh… you found me.', 'It was hiding in here, just for you.', 'Wind the little dancer. She has waited so long.'];
        L.forEach(function(t, i) { setTimeout(function() { plushSay(t); }, 700 + i * 3000); });
        // la manivelle tombe sur l'étagère, devant la peluche (une seule fois : le jeu retient qu'elle a été posée)
        const sp = toWorld(WARD_U + 0.2, WARD_V + 0.16);
        setTimeout(function() {
            const IL = window.Illusion;
            if (IL && IL.whenItems) IL.whenItems(function(it) { try { it.placeOnce('fourooms-music-crank-v1', 'music_crank', [[sp.x, sp.z]], { floorY: 1.015 }); } catch (e) {} });
        }, 900);
    }
    function plushTick(dt) {
        if (plushT >= 0) {                                  // la peluche tressaille, puis reste un peu penchée
            plushT += dt;
            const k = Math.min(1, plushT / 1.2);
            melody.rotation.z = 0.1 * k + 0.07 * Math.sin(plushT * 20) * (1 - k);
            if (plushT > 1.2) plushT = -1;
        }
        for (let i = puffs.length - 1; i >= 0; i--) {
            const u = puffs[i]; u.life -= dt; u.vy -= 1.6 * dt;
            u.m.position.x += u.vx * dt; u.m.position.y += u.vy * dt; u.m.position.z += u.vz * dt;
            if (u.m.position.y < 0.012) { u.m.position.y = 0.012; u.vy = 0; u.vx *= 0.5; u.vz *= 0.5; u.life = Math.min(u.life, 0.5); }   // il se pose sur l'étagère puis s'efface
            u.m.scale.setScalar(Math.max(0.01, Math.min(1, u.life / 0.4)));
            if (u.life <= 0) { melody.remove(u.m); puffs.splice(i, 1); }
        }
    }
    // Coup de cutter (items.js envoie 'bt-attack' { id, damage, origin, dir }) : lame sortie + regard sur le scotch = on le coupe
    window.addEventListener('bt-attack', function(e) {
        const d = e && e.detail;
        if (!d || d.id !== 'cutter') return;
        let origin = d.origin, dir = d.dir;
        if (camera && camera.getWorldPosition) {            // position / direction MONDE de la caméra (elle peut être dans un parent)
            camera.getWorldPosition(_cw); camera.getWorldDirection(_cd); origin = _cw; dir = _cd;
        }
        if (!origin || !dir) return;
        if (aimsAtPlush(origin, dir)) {                     // la peluche de l'armoire
            clearTimeout(toastT);
            if ((d.damage || 0) < 6) { toast('Pull the blade out first.'); return; }   // lame rentrée = dégâts réduits
            startPlushCut();
            return;
        }
        if (state.cut || cutT >= 0) return;
        if (!aimsAtSeal(origin, dir)) {
            
            return;
        }
        clearTimeout(toastT);
        if ((d.damage || 0) < 6) { toast('Pull the blade out first.'); return; }   // lame rentrée = dégâts réduits
        startCut();
    });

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
        kT = approach(kT, state.kitchen, dt / 0.8);
        frT = approach(frT, state.fridge, dt / 0.7);
        frPivot.rotation.y = ease(frT) * 1.9;            // la porte du frigo s'ouvre vers la piece
        frLight.intensity = 0.9 * ease(frT);
        mFrDoor.emissive.copy(hoverKind === 'fridge' ? HOVER : NONE);
        kPivot.rotation.y = -ease(kT) * 1.7;           // la porte K s'ouvre vers la cuisine
        kLeafMat.emissive.copy(hoverKind === 'kdoor' ? HOVER : NONE);
        let inKitchen = false;
        if (camera) {
            const k = camLocal();
            inKitchen = inKit(k);
        }
        kLight.intensity = 1.0 * Math.max(doorT, inKitchen ? 1 : 0);       // la cuisine s'allume avec la porte du couloir
        cutTick(dt);
        plushTick(dt);
        seatTick(dt);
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

        // La lampe du dreamcore ne s'allume que si la porte K est ouverte ou si on est dedans (pas de lueur à travers le mur)
        let inside = false;
        if (camera) {
            const l = camLocal();
            inside = inDream(l);
        }
        const target = Math.max(kT, inside ? 1 : 0);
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
        isDoorOpen: function() { return !!state.kitchen; },      // porte du dreamcore (= la porte K)
        closeViewer: viewer.close,
        isViewerOpen: viewer.isOpen,
        isInside: function() {
            const l = camLocal();
            return inDream(l);
        },
        getSaveState: function() { return { door: state.door, flapA: state.flapA, flapB: state.flapB, ward: state.ward, cut: state.cut, seated: state.seated, kitchen: state.kitchen, fridge: state.fridge, plush: state.plush }; },
        applySaveState: applySaveState
    };
}



// ##########################################################################
// ENVELOPPE DE L'ÉTAGE 6 : UN SEUL RECTANGLE
// ##########################################################################
// Les pièces ne bougent pas et ne rétrécissent pas. On comble seulement les vides autour
// (volumes fermés, jamais visités) pour que le contour extérieur soit un rectangle plein :
//   x de -FLOOR6_HALF_W à +FLOOR6_HALF_W  (26 m : la salle de bain, la plus large, touche le bord)
//   z de la tour d'escalier (zBack) jusqu'au mur de la fenêtre de la chambre (FLOOR6_Z_FRONT)
// Plus tard : le RDC, l'étage 7, le toit et la façade de la rue devront reprendre ce même rectangle.
// (Rien à voir avec les textes visibles en jeu : ici il n'y a aucun texte à l'écran.)

export const FLOOR6_HALF_W = 13;     // demi-largeur du rectangle
export const FLOOR6_Z_FRONT = 8;     // mur de la fenêtre de la chambre
export const FLOOR6_CORR_LEN = 13;    // longueur du couloir (avant : 26 m) : il va du hall (z = -13) à la chambre (z = 0)
export const FLOOR6_DOOR_Z = -9.75;   // z monde des portes du couloir (salle de bain / dreamcore) : rangée du haut, près du hall
export const FLOOR6_ROW2_END_Z = -0.1;  // la cuisine et la pièce cible vont jusqu'à la chambre

// o = { wallH, floorH, zBack (= lift.bounds.zBack), corridorEndZ (-26), lowZ (z de la façade de l'étage 7, ex. -23),
//       bathSide ('right' | 'left'), doorZ (z monde de la porte salle de bain / dreamcore), color }
export function buildFloor6Shell(scene, o) {
    o = o || {};
    // ILLUSION : l'enveloppe est DÉSACTIVÉE. Elle posait des blocs pleins gris dans les vides et un faux toit
    // au-dessus de l'étage 6 : exactement le remplissage / la cachette qu'on ne veut plus.
    // Pour la réactiver un jour (déconseillé) : passer { enabled: true } dans les options.
    if (o.enabled !== true) {
        const off = new THREE.Group();
        off.name = 'floor6-shell-off';
        scene.add(off);
        return { group: off, halfW: FLOOR6_HALF_W, zFront: FLOOR6_Z_FRONT, zBack: o.zBack };
    }
    const H = o.wallH || WALL_H;
    const FH = o.floorH || 3.15;
    const HW = FLOOR6_HALF_W;
    const zFront = FLOOR6_Z_FRONT;
    const zBack = o.zBack;
    const zCorrEnd = (o.corridorEndZ === undefined) ? -26 : o.corridorEndZ;
    const hallZ0 = (o.hallZ0 === undefined) ? o.zBack : o.hallZ0;   // le hall de l'ascenseur (z hallZ0 .. corridorEndZ) fait toute la largeur : on n'y met PAS de volume plein
    const lowZ = o.lowZ;                      // en dessous (vers -z) l'étage 7 est au-dessus : on baisse les volumes
    const doorZ = (o.doorZ === undefined) ? FLOOR6_DOOR_Z : o.doorZ;
    const bathS = (o.bathSide === 'left') ? -1 : 1;
    const CORR_HALF = 2.5, LIFT_HALF = 3, BED_HALF = ROOM_W / 2, GAP = 0.06;

    const mat = new THREE.MeshLambertMaterial({ color: o.color || 0x4d3a33, emissive: 0x0c0907 });
    const group = new THREE.Group();
    group.name = 'floor6-shell';
    scene.add(group);

    function slab(x0, x1, z0, z1, y0, y1) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
        m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
        m.raycast = function() {};            // jamais cliquable
        group.add(m);
    }
    function fill(xa, xb, za, zb) {
        const x0 = Math.min(xa, xb), x1 = Math.max(xa, xb), z0 = Math.min(za, zb), z1 = Math.max(za, zb);
        if (x1 - x0 < 0.1 || z1 - z0 < 0.1) return;
        if (lowZ !== undefined && z0 < lowZ && z1 > lowZ) { fill(x0, x1, z0, lowZ); fill(x0, x1, lowZ, z1); return; }
        const h = (lowZ !== undefined && z1 <= lowZ) ? FH - 0.15 : H;
        slab(x0, x1, z0, z1, -0.3, h);
    }

    // un côté du couloir : s = +1 droite, -1 gauche ; room = { depth, z0, z1, farZ } (z0 < z1)
    //   rangée du haut (près du hall) : salle de bain / dreamcore ; rangée du bas : cuisine / pièce cible, qui vont jusqu'à la chambre (farZ)
    function side(s, room) {
        function f(a, b, za, zb) { if (s > 0) fill(a, b, za, zb); else fill(-b, -a, za, zb); }
        const xi = CORR_HALF + GAP;
        f(xi, HW, zCorrEnd, room.z0 - GAP);                                    // entre le hall et la pièce du haut
        f(CORR_HALF + room.depth + GAP, HW, room.z0, room.z1);                 // à côté de la pièce du haut (si elle ne va pas jusqu'au bord)
        f(xi, HW, room.farZ + GAP, 0);                                         // entre la cuisine / pièce cible et la chambre (vide si elles vont jusqu'au bout)
        if (o.fillLiftSides !== false) f(LIFT_HALF + GAP, HW, zBack, hallZ0 - GAP);   // flancs de l'escalier seulement (le hall, lui, est vide : c'est une vraie pièce)
        f(BED_HALF + GAP, HW, -0.5, zFront);                                   // flanc de la chambre
    }
    const farZ = (o.rowEndZ === undefined) ? FLOOR6_ROW2_END_Z : o.rowEndZ;
    const bathRoom = { depth: 10.5, z0: doorZ - 3.25, z1: doorZ + 3.25, farZ: farZ };
    const dreamRoom = { depth: FOUR_ROOM_D, z0: doorZ - FOUR_ROOM_W / 2, z1: doorZ + FOUR_ROOM_W / 2, farZ: farZ };
    side(bathS, bathRoom);
    side(-bathS, dreamRoom);

    // toit et plancher d'ensemble (sinon on voit l'intérieur des pièces d'en haut / d'en bas)
    slab(-HW, HW, (lowZ !== undefined ? lowZ : zCorrEnd), zFront, H, H + 0.25);
    slab(-HW, HW, zCorrEnd, zFront, -0.3, -0.03);

    return { group: group, halfW: HW, zFront: zFront, zBack: zBack };
}

// ##########################################################################
// ASSEMBLAGE DE L'ÉTAGE 6
// ##########################################################################
// Ordre : couloir (avec trous aux portes de la salle de bain et de fourooms),
// puis chambre, salle de bain, pièce dreamcore.
// Le couloir est décalé de -13 en z (nearZ 0 - HALL_LEN/2) : la porte de la salle de bain
// (z local -2.5) tombe donc en z monde -15.5, et la pièce dreamcore en z local -7.5.

// Les lumieres des autres pieces (cuisine, dreamcore, salle de bain...) sont de simples PointLight sans ombre : elles traversent les murs et
// eclairaient les arretes / coins de la chambre. Tant que le joueur est DANS la chambre, on les coupe (il ne les voit pas de toute facon : murs et portes fermes).
// Les lumieres du couloir (|x| < 2,6) restent : on les voit quand la porte de la chambre est ouverte.
const _bedGate = { lights: [], saved: new Map(), scanAt: 0 };
const _bedV = new THREE.Vector3();
function bedroomLightGate(scene, camera) {
    if (!camera) return;
    const p = camera.position;
    const inBed = p.x > -ROOM_W / 2 && p.x < ROOM_W / 2 && p.z > 0.15 && p.z < HALF_D && p.y > -1 && p.y < 4.5;
    if (inBed) {
        const now = performance.now();
        if (now - _bedGate.scanAt > 1000) {
            _bedGate.scanAt = now; _bedGate.lights.length = 0;
            scene.traverse(function(o) {
                if (!(o.isPointLight || o.isSpotLight)) return;
                o.getWorldPosition(_bedV);
                if (_bedV.z < -13.1 || _bedV.z > 0.3) return;            // seulement les pieces derriere le mur d'entree de la chambre
                if (Math.abs(_bedV.x) < 2.6) return;                       // pas le couloir
                _bedGate.lights.push(o);
            });
        }
        _bedGate.lights.forEach(function(l) {
            if (l.intensity > 0) { if (!_bedGate.saved.has(l)) _bedGate.saved.set(l, l.intensity); l.intensity = 0; }
        });
    } else if (_bedGate.saved.size) {
        _bedGate.saved.forEach(function(v, l) { if (l.intensity === 0) l.intensity = v; });
        _bedGate.saved.clear();
    }
}

export function buildFloor6(scene, o) {
    o = o || {};
    const level = (o.level === undefined) ? 6 : o.level;
    const physics = o.physics;

    if (physics) addBedroomColliders(physics);

    const corridor = buildCorridor(scene, {
        wallH: WALL_H, nearZ: 0, physics: physics, level: level, length: FLOOR6_CORR_LEN,
        skipDoors: [FLOOR6_DOOR_Z + FLOOR6_CORR_LEN / 2],
        farGap: o.farGap, farWall: o.farWall, blankDoors: o.blankDoors || [-2.5, 2.5, 7.5]
    });

    const bedroom = buildBedroom(scene, {
        camera: o.camera, canvas: o.canvas, physics: physics,
        floorNumber: level,
        corridorWallMaterial: corridor.wallMaterial,
        onSleep: function() {
            var d = window.IllusionDream;
            if (d) { if (d.enter) { d.enter(function() { bedroom.wakeUp(); }); return; } }
            bedroom.wakeUp();
        }
    });

    const bathroom = buildBathroom(scene, {
        camera: o.camera, canvas: o.canvas, physics: physics,
        doorX: 2.5, doorZ: FLOOR6_DOOR_Z, level: level,
        hateDepth: FLOOR6_ROW2_END_Z - (FLOOR6_DOOR_Z + 3.25)
    });

    const fourooms = buildFourooms(scene, {
        camera: o.camera, canvas: o.canvas, physics: physics,
        corridor: corridor, doorIndex: 0, level: level,
        kitchenDepth: FLOOR6_ROW2_END_Z - (FLOOR6_DOOR_Z + FOUR_ROOM_W / 2)
    });

    return {
        corridor: corridor,
        bedroom: bedroom,
        bathroom: bathroom,
        fourooms: fourooms,
        update: function(dt, time) {
            corridor.update(dt, time);
            bedroom.update(dt, time);
            bathroom.update(dt);
            fourooms.update(dt, time);
            bedroomLightGate(scene, o.camera);   // apres toutes les mises a jour des pieces
        },
        // Raccourcis pour la boucle de déplacement du joueur
        isSleeping: function() { return bedroom.isSleeping(); },
        isSitting: function() { return bathroom.isSitting(); },
        holdSeat: function() { bathroom.holdSeat(); },
        isBusy: function() { return bedroom.isBusy(); }
    };
}


// ============================================================================
// LE MONDE (ex maison.js) : world_base appelle buildWorld
// ============================================================================
// places/maison/maison.js : LA MAISON (ex floor6) comme monde indépendant.
// Plus d'ascenseur, d'escalier, de hall, de rue, de toit ni d'immeuble : seulement la chambre, le couloir,
// la salle de bain, la pièce dreamcore et la cuisine. Ciel noir, pas de neige.

// ============================================================================
// DEHORS : l'exterieur de la maison (briques, toit, porte d'entree, nuit). Ancien exterieur.js, fusionne ici : meme fichier que l'interieur, meme liste de fenetres.
// ============================================================================
// ============================================================================
// RULE OF THE PROJECT: EVERY TEXT SHOWN IN THE GAME (buttons, labels, messages)
// MUST BE IN ENGLISH. Never put French text on screen. (Comments in the code may be French.)
// ============================================================================
// >>> CE MONDE (la maison) EST TOUJOURS LA NUIT : le cycle jour/nuit a ete retire. Les regles « JOUR » ci-dessous ne s'appliquent plus ; les autres mondes auront leur propre ciel.
// REGLE DU PROJET — JOUR / NUIT DEHORS (a ne JAMAIS casser, MEME s'il y a un objet ou une lumiere la) :
//   - JOUR : ciel gris brumeux, comme la photo We_Heart_It.jpg (petit parc dans le brouillard).
//   - NUIT : NOIR TOTAL. Pas de lune, pas d'etoiles, aucun repere. On ne voit LITTERALEMENT RIEN dehors,
//     meme s'il y a une lanterne, un lampadaire, un mur, un objet ou n'importe quelle autre lumiere alentour :
//     rien de tout ca n'eclaire le dehors la nuit. SEULES EXCEPTIONS : le LAMPADAIRE (il eclaire autour de lui, pour
//     qu'on apercoive la maison de loin) et la lampe torche (item 'flashlight' de engine/items.js,
//     tenue en main ET allumee) revele ce qu'elle touche.
//   - Le jour et la nuit durent 10 minutes chacun (horloge reelle, voir le bloc « JOUR / NUIT » en bas du fichier).
//   - Tout ce qui est dans `group` (sol, briques, toit, porche...) ignore les lumieres de la scene : il n'utilise
//     que NOTRE lumiere du jour + le faisceau de la torche. Un nouvel objet ajoute a `group` avant le bloc
//     « JOUR / NUIT » est branche automatiquement (materiaux Lambert / Phong).
//   - La lanterne du porche est eteinte en permanence. Le lampadaire s'allume la nuit (lumiere calculee dans le shader,
//     PAS une vraie PointLight : sinon elle eclairerait aussi l'interieur de la maison a travers les murs).
//   - LOGIQUE : la lumiere des pieces FUIT dehors par la porte (si elle est ouverte) et par les fenetres (toujours ouvertes) :
//     si une lampe est allumee dans la piece, le sol et les murs dehors, devant l'ouverture, sont un peu eclaires.
//     On lit les vraies lumieres de la scene (point / spot) pres de chaque ouverture : interrupteur ON = ca fuit, OFF = noir.
//   - La porte d'entree : sa face verte (dehors) est visible DEPUIS LE COULOIR quand la porte est ouverte ; vue de
//     l'interieur elle garde l'eclairage de la maison (jamais noire), vue du dehors elle suit la regle de nuit.
//   - On ne touche pas a home.js : les fenetres sont des trous decoupes dans les murs ci-dessous, et ce qu'on voit
//     a travers (sol, ciel, brume, nuit) est dessine ICI.
// ============================================================================
// DEHORS : maison vintage (briques, toit a deux pans, cheminee, auvent), sol en paves, nuit.
//
// PORTE D'ENTREE (facade, z = -13.08) : vraie porte a panneaux, qu'on ouvre / ferme d'un clic.
//   - fermee au depart ; elle s'ouvre VERS LE COULOIR (charniere a gauche) ;
//   - un judas (loupe de laiton) au milieu de la porte : un clic dessus = on regarde dehors a travers
//     (vue ronde, grand angle). Le bouton « Get away » (en bas, au centre) permet de s'en detacher.
//     Les boutons HTML de deplacement ne sont jamais caches.
//   - opts = { camera, canvas, wallMaterial (= corridor.wallMaterial), setView(yaw, pitch) }
//     Sans camera/canvas : la porte reste ouverte et non interactive (anciens appels buildOutside(scene, physics)).
//   - retourne aussi : isPeeping(), exitPeep(), getDoorOpen(), setDoorOpen(open, instant)
export function buildOutside(scene, physics, opts) {
    opts = opts || {};
    const H = 3.6;
    const group = new THREE.Group();
    group.name = 'dehors';
    scene.add(group);

    let seed = 7;
    const rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

    // ── Textures ──
    function cobbleTex() {
        const c = canvas(512, 512), g = c.getContext('2d');
        g.fillStyle = '#0a0b0e'; g.fillRect(0, 0, 512, 512);
        const N = 8, S = 64;
        for (let r = 0; r < N; r++) {
            const off = (r % 2) ? S / 2 : 0;
            for (let k = 0; k < N; k++) {
                const v = 62 + Math.floor(rnd() * 46);
                g.fillStyle = 'rgb(' + v + ',' + (v + 4) + ',' + (v + 10) + ')';
                g.fillRect(k * S + off + 2, r * S + 2, S - 4, S - 4);
                g.fillRect(k * S + off + 2 - 512, r * S + 2, S - 4, S - 4);
            }
        }
        return new THREE.CanvasTexture(c);
    }
    function brickTex() {
        const c = canvas(256, 256), g = c.getContext('2d');
        g.fillStyle = '#2b2723'; g.fillRect(0, 0, 256, 256);
        for (let r = 0; r < 16; r++) {
            const off = (r % 2) ? 32 : 0;
            for (let k = -1; k < 5; k++) {
                const v = rnd();
                g.fillStyle = 'rgb(' + Math.floor(88 + v * 32) + ',' + Math.floor(46 + v * 18) + ',' + Math.floor(38 + v * 12) + ')';
                g.fillRect(k * 64 + off + 1, r * 16 + 1, 62, 14);
            }
        }
        return new THREE.CanvasTexture(c);
    }
    function tileTex() {
        const c = canvas(256, 256), g = c.getContext('2d');
        g.fillStyle = '#101216'; g.fillRect(0, 0, 256, 256);
        for (let r = 0; r < 8; r++) {
            const off = (r % 2) ? 16 : 0;
            for (let k = -1; k < 8; k++) {
                const v = 38 + Math.floor(rnd() * 22);
                g.fillStyle = 'rgb(' + v + ',' + (v + 3) + ',' + (v + 9) + ')';
                g.fillRect(k * 32 + off + 1, r * 32 + 1, 30, 30);
            }
        }
        return new THREE.CanvasTexture(c);
    }
    function rep(tex, x, y) {
        const t = tex.clone(); t.needsUpdate = true;
        t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(x, y); t.anisotropy = 4;
        return t;
    }
    const bTex = brickTex(), rTex = tileTex();
    function brick(w, h) { return new THREE.MeshLambertMaterial({ map: rep(bTex, Math.max(1, w), Math.max(1, h)) }); }
    function roofMat(w, h) { return new THREE.MeshLambertMaterial({ map: rep(rTex, Math.max(1, w), Math.max(1, h)) }); }
    const wood = new THREE.MeshLambertMaterial({ color: 0x2c1d12 });
    const trim = new THREE.MeshLambertMaterial({ color: 0x8a7f6c });
    const green = new THREE.MeshLambertMaterial({ color: 0x1f3a2e });
    const glass = new THREE.MeshLambertMaterial({ color: 0x0a0d12 });

    function add(mesh, x, y, z) { mesh.position.set(x, y, z); mesh.raycast = function () {}; group.add(mesh); return mesh; }
    function box(w, h, d, mat, x, y, z) { return add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat), x, y, z); }

    // ── Sol en paves ──
    const gt = cobbleTex();
    gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.repeat.set(60, 60); gt.anisotropy = 8;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), new THREE.MeshLambertMaterial({ map: gt }));
    ground.rotation.x = -Math.PI / 2;
    add(ground, 0, -0.04, -20);

    // ── Murs en briques + collisions ──
    function wall(x0, x1, z0, z1, y0, y1, solid) {
        const w = x1 - x0, h = y1 - y0, d = z1 - z0;
        box(w, h, d, brick(Math.max(w, d), h), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
        if (solid && physics) physics.add({ x0: x0, x1: x1, z0: z0, z1: z1 });
    }
    const DW = 0.6;
    wall(-13.17, -DW, -13.14, -13.02, 0, H, true);       // facade, a gauche de la porte
    wall(DW, 13.17, -13.14, -13.02, 0, H, true);         // facade, a droite de la porte
    wall(-DW, DW, -13.14, -13.02, 2.3, H, false);        // linteau de la porte
    // ══ FENETRES : UNE SEULE LISTE (opts.windows, definie dans home.js : HOUSE_WINDOWS). Ajouter une fenetre = ajouter une ligne ; le trou dans le mur,
    //    la pierre autour et la fuite de lumiere se calculent ici tout seuls. side 'left' (x -13) ou 'right' (x +13) ; z = centre ; halfW = demi-largeur ; y0/y1 = bas/haut.
    const WINDOWS = HOUSE_WINDOWS;   // la liste est en haut de ce fichier
    // flanc : murs pleins entre les fenetres, et sous / au-dessus de chaque fenetre
    function sideWall(side, xa, xb, solidAll) {
        const list = WINDOWS.filter(function (w) { return w.side === side; }).sort(function (a, b) { return a.z - b.z; });
        let wz = -13.14;
        list.forEach(function (w) {
            const a = w.z - w.halfW, b = w.z + w.halfW;
            wall(xa, xb, wz, a, 0, H, side === 'left');
            wall(xa, xb, a, b, 0, w.y0, false);
            wall(xa, xb, a, b, w.y1, H, false);
            if (side === 'left' && physics) physics.add({ x0: xa, x1: xb, z0: a, z1: b });
            if (side === 'right') {                                              // appui et linteau en pierre (le flanc gauche a son propre cadre : openWindow)
                box(0.14, 0.07, 2 * w.halfW + 0.2, trim, 13.22, w.y0 - 0.03, w.z);
                box(0.14, 0.07, 2 * w.halfW + 0.2, trim, 13.22, w.y1 + 0.035, w.z);
            }
            wz = b;
        });
        wall(xa, xb, wz, 0.05, 0, H, side === 'left');
        if (side === 'right' && physics) physics.add({ x0: xa, x1: xb, z0: -13.14, z1: 0.05 });
    }
    sideWall('right', 13.05, 13.17);
    sideWall('left', -13.17, -13.05);
    const WINS = WINDOWS.filter(function (w) { return w.side === 'left'; });
    wall(8.55, 13.17, -0.05, 0.07, 0, H, true);
    wall(-13.17, -8.55, -0.05, 0.07, 0, H, true);
    wall(8.55, 8.67, 0, 8.1, 0, H, true);
    wall(-8.67, -8.55, 0, 8.1, 0, H, true);

    // ── Toit a deux pans, cheminee, pignons ──
    const ridgeZ = -6.535, half = 7.005, rise = 2.6;
    const slopeLen = Math.sqrt(half * half + rise * rise), ang = Math.atan(rise / half);
    const rm = roofMat(27, slopeLen);
    const roofA = box(27.2, 0.16, slopeLen, rm, 0, H + rise / 2, ridgeZ - half / 2);
    roofA.rotation.x = -ang;
    // Pan côté chambre : il s'arrête au mur d'entrée de la chambre (z = -0,06). Avant il descendait jusqu'à z = +0,47,
    // donc DANS la chambre, juste sous le plafond : c'était la « barre noire » vue au plafond.
    const halfB = -0.06 - ridgeZ, lenB = slopeLen * halfB / half, dropB = rise * halfB / half;
    const roofB = box(27.2, 0.16, lenB, roofMat(27, lenB), 0, H + rise - dropB / 2, ridgeZ + halfB / 2);
    roofB.rotation.x = ang;
    box(27.3, 0.2, 0.3, wood, 0, H + rise + 0.05, ridgeZ);
    const tri = new THREE.Shape();
    tri.moveTo(-6.9, 0); tri.lineTo(6.9, 0); tri.lineTo(0, rise); tri.lineTo(-6.9, 0);
    const gableMat = new THREE.MeshLambertMaterial({ map: rep(bTex, 1, 1), side: THREE.DoubleSide });
    [-13.1, 13.1].forEach(function (x) {
        const gm = new THREE.Mesh(new THREE.ShapeGeometry(tri), gableMat);
        gm.rotation.y = Math.PI / 2;
        add(gm, x, H, ridgeZ);
    });
    box(0.9, 3.8, 0.9, brick(1, 4), -9, H + 2.2, -9.5);
    box(1.1, 0.15, 1.1, trim, -9, H + 4.15, -9.5);
    box(17.6, 0.1, 8.4, roofMat(17, 8), 0, H + 0.3, 4.05);   // toit plat de la chambre

    // ══════════════════════════════════════════════════════════════════════
    // PORTE D'ENTREE : interieur (cote couloir) + exterieur (porche) + porte interactive + judas
    // ══════════════════════════════════════════════════════════════════════
    const WALL_Z = -13.08;                 // milieu du mur de facade (epaisseur : z -13,14 -> -13,02)
    const DOOR_H = 2.3;                    // hauteur de l'ouverture

    // ── Materiaux de la porte ──
    function grainTex() {
        const c = canvas(128, 256), g = c.getContext('2d');
        g.fillStyle = '#d2d2d2'; g.fillRect(0, 0, 128, 256);
        for (let i = 0; i < 90; i++) {
            g.fillStyle = 'rgba(50,50,50,' + (0.06 + rnd() * 0.2) + ')';
            g.fillRect(rnd() * 128, 0, 1 + rnd() * 2, 256);
        }
        const t = new THREE.CanvasTexture(c);
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        return t;
    }
    const dGrain = grainTex();
    const mDoorIn = new THREE.MeshLambertMaterial({ map: dGrain, color: 0x7a5236 });        // face couloir : acajou
    const mDoorInPanel = new THREE.MeshLambertMaterial({ map: dGrain, color: 0x94683f });
    const mDoorOut = new THREE.MeshLambertMaterial({ map: dGrain, color: 0x2d5a42 });       // face dehors : bois peint en vert
    const mDoorOutPanel = new THREE.MeshLambertMaterial({ map: dGrain, color: 0x3b7556 });
    const mEdge = new THREE.MeshLambertMaterial({ color: 0x2a1a10 });
    const frameIn = new THREE.MeshLambertMaterial({ map: dGrain, color: 0x4a2f1c });        // chambranle cote couloir
    const brass = new THREE.MeshPhongMaterial({ color: 0xc9a24a, specular: 0x886622, shininess: 70 });
    const peepBrass = new THREE.MeshPhongMaterial({ color: 0xd4ad52, specular: 0x998833, shininess: 90 });
    const peepLens = new THREE.MeshPhongMaterial({ color: 0x0e1822, specular: 0xaabbcc, shininess: 140 });
    const brassOut = brass.clone();                      // laiton du DEHORS (sonnette, lanterne) : suit la regle jour / nuit ; `brass` reste pour le cote couloir
    const DEAD_LAMP = 0x2a241c;                          // verre des lampes de dehors : eteintes en permanence (voir la REGLE en haut)
    const stoneMat = new THREE.MeshLambertMaterial({ map: rep(cobbleTex(), 3, 1), color: 0xc4c8ce });
    const matMat = new THREE.MeshLambertMaterial({ color: 0x4a1c18 });
    const plinthMat = new THREE.MeshLambertMaterial({ color: 0x5a1810 });                   // meme plinthe que le couloir

    // ── COTE COULOIR : le mur du fond reprend le papier du couloir (meme matiere, meme echelle) ──
    const inWall = opts.wallMaterial || new THREE.MeshLambertMaterial({ color: 0x9a6858 });
    function innerPanel(x0, x1, y0, y1) {
        const w = x1 - x0, h = y1 - y0;
        const g = new THREE.PlaneGeometry(w, h);
        const p = g.attributes.position, uv = g.attributes.uv;
        for (let i = 0; i < p.count; i++) {           // UV = repere du mur de 5 m x 3,6 m du couloir (pas de raccord visible)
            const X = (x0 + x1) / 2 + p.getX(i), Y = (y0 + y1) / 2 + p.getY(i);
            uv.setXY(i, (X + 2.5) / 5, Y / H);
        }
        uv.needsUpdate = true;
        const m = new THREE.Mesh(g, inWall);
        m.position.set((x0 + x1) / 2, (y0 + y1) / 2, -13.012);
        m.raycast = function () {};
        group.add(m);
    }
    innerPanel(-2.5, -DW, 0, H);                      // a gauche de la porte
    innerPanel(DW, 2.5, 0, H);                        // a droite de la porte
    innerPanel(-DW, DW, DOOR_H, H);                   // au-dessus de la porte
    // plinthes (comme celles du couloir), qui s'arretent de chaque cote de la porte
    box(1.8, 0.35, 0.12, plinthMat, -1.6, 0.17, -12.96);
    box(1.8, 0.35, 0.12, plinthMat, 1.6, 0.17, -12.96);
    // chambranle (cadre en bois) autour de la porte, cote couloir
    box(0.1, 2.4, 0.06, frameIn, -(DW + 0.05), 1.2, -12.99);
    box(0.1, 2.4, 0.06, frameIn, DW + 0.05, 1.2, -12.99);
    box(1.5, 0.12, 0.06, frameIn, 0, DOOR_H + 0.1, -12.99);
    box(1.66, 0.05, 0.09, frameIn, 0, DOOR_H + 0.19, -12.98);                 // petite corniche
    // jeu du mur (dans l'epaisseur) : montants et traverse, + seuil
    box(0.03, DOOR_H, 0.12, frameIn, -(DW - 0.015), DOOR_H / 2, WALL_Z);
    box(0.03, DOOR_H, 0.12, frameIn, DW - 0.015, DOOR_H / 2, WALL_Z);
    box(2 * DW, 0.03, 0.12, frameIn, 0, DOOR_H - 0.015, WALL_Z);
    box(2 * DW, 0.05, 0.22, frameIn, 0, 0.0, WALL_Z);

    // ── COTE DEHORS : cadre vert, corniche, sonnette, paillasson, marches en pierre ──
    box(0.12, 2.4, 0.06, green, -(DW + 0.06), 1.2, -13.17);
    box(0.12, 2.4, 0.06, green, DW + 0.06, 1.2, -13.17);
    box(1.56, 0.12, 0.06, green, 0, DOOR_H + 0.1, -13.17);
    box(1.76, 0.06, 0.12, trim, 0, DOOR_H + 0.2, -13.19);
    // Sonnette ancienne : cadre sombre, plaque de laiton a vis, bouton en ivoire dans une bague de laiton, petite etiquette de nom.
    // (meme position et meme zone de clic qu'avant ; Lambert = suit la regle jour / nuit comme le reste du dehors)
    const BX = DW + 0.32;
    const mBellDark = new THREE.MeshLambertMaterial({ color: 0x2a1e14 });
    const mBellIvory = new THREE.MeshLambertMaterial({ color: 0xe8e0c8 });
    const mBellCard = new THREE.MeshLambertMaterial({ color: 0xcfc6a8 });
    box(0.15, 0.28, 0.014, mBellDark, BX, 1.35, -13.154);                       // cadre sombre
    box(0.125, 0.25, 0.02, brassOut, BX, 1.35, -13.166);                        // plaque de laiton
    const bezel = add(new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.011, 8, 20), brassOut), BX, 1.405, -13.18);   // bague du bouton
    const btn = add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 18), mBellIvory), BX, 1.405, -13.183);   // bouton (ivoire)
    btn.rotation.x = Math.PI / 2;
    const btnCap = add(new THREE.Mesh(new THREE.SphereGeometry(0.03, 14, 8), mBellIvory), BX, 1.405, -13.19);
    btnCap.scale.set(1, 1, 0.35);                                               // bouton legerement bombe
    box(0.09, 0.012, 0.006, mBellDark, BX, 1.33, -13.178);                      // grille / fente (3 traits)
    box(0.09, 0.012, 0.006, mBellDark, BX, 1.305, -13.178);
    box(0.09, 0.012, 0.006, mBellDark, BX, 1.28, -13.178);
    box(0.09, 0.045, 0.006, mBellDark, BX, 1.235, -13.178);                     // cadre de l'etiquette
    box(0.08, 0.035, 0.007, mBellCard, BX, 1.235, -13.180);                     // etiquette de nom
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(function (c) {                 // 4 vis
        add(new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 6), mBellDark), BX + c[0] * 0.05, 1.35 + c[1] * 0.115, -13.178);
    });
    const bellHit = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.5), new THREE.MeshBasicMaterial({ visible: false }));   // zone de clic (invisible) : large et profonde, facile a viser meme de pres ou de biais
    bellHit.position.set(DW + 0.32, 1.33, -13.4);
    group.add(bellHit);

    // SONNERIE : vieux carillon « ding-dong » à deux notes. Même volume partout (dehors, couloir, chambre) :
    // on l'entend dans toute la maison quand quelqu'un sonne.
    let bellCtx = null, bellLast = -9;
    function ringBell() {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        if (!bellCtx) bellCtx = new AC();
        if (bellCtx.state === 'suspended') bellCtx.resume();
        const now = bellCtx.currentTime;
        if (now - bellLast < 1.6) return;              // pas de sonnerie par-dessus la précédente
        bellLast = now;
        const out = bellCtx.createGain();
        out.gain.value = 0.55;
        const lp = bellCtx.createBiquadFilter();       // un peu étouffé : vieux carillon dans un boîtier en bois
        lp.type = 'lowpass'; lp.frequency.value = 3200;
        out.connect(lp); lp.connect(bellCtx.destination);
        const echo = bellCtx.createDelay(); echo.delayTime.value = 0.09;    // petite résonance de la maison
        const fb = bellCtx.createGain(); fb.gain.value = 0.28;
        out.connect(echo); echo.connect(fb); fb.connect(echo); fb.connect(lp);
        function strike(f, t0) {
            [[1, 0.6, 2.2], [2.76, 0.18, 0.9], [5.4, 0.07, 0.4], [0.5, 0.12, 1.6]].forEach(function(h) {   // fondamentale + partiels de cloche
                const o = bellCtx.createOscillator(), g = bellCtx.createGain();
                o.type = 'sine'; o.frequency.value = f * h[0];
                g.gain.setValueAtTime(0.0001, t0);
                g.gain.exponentialRampToValueAtTime(h[1], t0 + 0.008);
                g.gain.exponentialRampToValueAtTime(0.0001, t0 + h[2]);
                o.connect(g); g.connect(out);
                o.start(t0); o.stop(t0 + h[2] + 0.05);
            });
        }
        strike(659.3, now + 0.02);                     // « ding » (mi)
        strike(523.3, now + 0.62);                     // « dong » (do)
    }
    // BOUTON QUI S'ENFONCE : il rentre dans sa bague dès qu'on appuie (avant même d'entendre le son), puis ressort.
    const BTN_Z = btn.position.z, CAP_Z = btnCap.position.z, PRESS = 0.014;
    let bellHeld = false, bellUntil = 0, bellDepth = 0, bellAnim = false, bellPrev = 0;
    function bellStep(now) {
        const dt = Math.min(0.05, Math.max(0, (now - bellPrev) / 1000)); bellPrev = now;
        const down = bellHeld || now < bellUntil;
        bellDepth += ((down ? 1 : 0) - bellDepth) * Math.min(1, dt * (down ? 45 : 16));   // s'enfonce vite, ressort plus doucement
        if (!down && bellDepth < 0.01) bellDepth = 0;
        btn.position.z = BTN_Z + PRESS * bellDepth;          // vers le mur (+z)
        btnCap.position.z = CAP_Z + PRESS * bellDepth;
        if (down || bellDepth > 0) requestAnimationFrame(bellStep); else bellAnim = false;
    }
    function pressBell() {
        bellUntil = performance.now() + 220;                 // même un clic très bref se voit
        if (!bellAnim) { bellAnim = true; bellPrev = performance.now(); requestAnimationFrame(bellStep); }
    }
    // PORTE VERROUILLEE : on pousse dessus = deux bruits sourds de bois + le battant tremble a peine, et rien d'autre.
    let knockLast = -9;
    function knockLocked() {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) {
            if (!bellCtx) bellCtx = new AC();
            if (bellCtx.state === 'suspended') bellCtx.resume();
            const now = bellCtx.currentTime;
            if (now - knockLast < 0.4) return;
            knockLast = now;
            [0, 0.11].forEach(function (dt, k) {
                const t0 = now + dt, o = bellCtx.createOscillator(), g = bellCtx.createGain();
                o.type = 'sine'; o.frequency.setValueAtTime(110 - k * 15, t0); o.frequency.exponentialRampToValueAtTime(50, t0 + 0.16);
                g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.5, t0 + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.2);
                o.connect(g); g.connect(bellCtx.destination); o.start(t0); o.stop(t0 + 0.22);
            });
        }
        let k = 0;
        (function shake() {
            if (doorOpen || doorAnimating) return;
            hinge.rotation.y = k >= 5 ? 0 : (k % 2 ? -1 : 1) * 0.011 * (1 - k / 5);
            if (k++ < 5) setTimeout(shake, 45);
        })();
        if (knockCb) { try { knockCb(); } catch (e) {} }
    }
    box(2.4, 0.09, 1.0, stoneMat, 0, -0.005, -13.64);                         // palier
    box(2.9, 0.05, 0.5, stoneMat, 0, -0.015, -14.39);                         // marche
    box(0.9, 0.015, 0.55, matMat, 0, 0.047, -13.7);                           // paillasson


    // ══════════════════════════════════════════════════════════════════════
    // JARDIN DE ROSES autour de la porte : deux jardinieres de pierre contre la facade, deux massifs au sol, deux pots devant,
    // et un rosier grimpant de chaque cote du cadre. Chaque rose est faite de 7 couches de petales (bouton serre au centre, petales
    // en spirale, bords festonnes qui s'ouvrent vers l'exterieur) + calice vert. Tout est fusionne en quelques maillages (leger).
    // Materiaux Lambert, crees AVANT la boucle de patch plus bas : ils suivent donc la regle de nuit du dehors (visibles au lampadaire / a la torche).
    // ══════════════════════════════════════════════════════════════════════
    (function roseGarden() {
        const gr = (function () { let sd = 90210; return function () { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }; })();
        const Y = new THREE.Vector3(0, 1, 0);
        function newAcc() { return { p: [], n: [], c: [], i: [] }; }
        // ajoute une geometrie (transformee par m) a un accumulateur ; couleur = couleur de sommet de la source (si elle en a) x tint
        function accGeo(acc, g, m, tint) {
            const gg = g.clone(); if (m) gg.applyMatrix4(m);
            const P = gg.attributes.position, N = gg.attributes.normal, C = gg.attributes.color, base = acc.p.length / 3;
            const t = tint || { r: 1, g: 1, b: 1 };
            for (let k = 0; k < P.count; k++) {
                acc.p.push(P.getX(k), P.getY(k), P.getZ(k)); acc.n.push(N.getX(k), N.getY(k), N.getZ(k));
                const s = C ? C.getX(k) : 1; acc.c.push(s * t.r, s * t.g, s * t.b);
            }
            if (gg.index) for (let k = 0; k < gg.index.count; k++) acc.i.push(base + gg.index.getX(k));
            else for (let k = 0; k < P.count; k++) acc.i.push(base + k);
        }
        function accMesh(acc, mat) {
            if (!acc.p.length) return null;
            const g = new THREE.BufferGeometry();
            g.setAttribute('position', new THREE.Float32BufferAttribute(acc.p, 3));
            g.setAttribute('normal', new THREE.Float32BufferAttribute(acc.n, 3));
            g.setAttribute('color', new THREE.Float32BufferAttribute(acc.c, 3));
            g.setIndex(acc.i);
            const m = new THREE.Mesh(g, mat); m.raycast = function () {}; group.add(m); return m;
        }
        const matM = new THREE.Matrix4(), qq = new THREE.Quaternion(), pp = new THREE.Vector3(), ss = new THREE.Vector3(), eu = new THREE.Euler();
        function mat4(x, y, z, q, sx, sy, sz) { return matM.clone().compose(pp.set(x, y, z), q, ss.set(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz)); }

        // ── UNE ROSE (unite : ~0.56 de rayon, axe +y). detail : nombre de segments autour / de rangees par couche ──
        const LAYERS = [   // base / rim : rayons ; bulge : renflement (bouton ferme) ; h : hauteur ; n : nb de petales ; tw : spirale ; curl : bord qui s'enroule ; s0,s1 : ombre (centre sombre -> bord clair)
            { base: 0.035, rim: 0.050, bulge: 0.075, h: 0.30, n: 3, tw: 1.3, ph: 0.0, y0: 0.00, curl: 0.00, s0: 0.50, s1: 0.64 },
            { base: 0.060, rim: 0.085, bulge: 0.120, h: 0.34, n: 4, tw: 1.0, ph: 0.6, y0: -0.02, curl: 0.00, s0: 0.55, s1: 0.70 },
            { base: 0.090, rim: 0.160, bulge: 0.140, h: 0.36, n: 5, tw: 0.7, ph: 1.1, y0: -0.04, curl: 0.02, s0: 0.60, s1: 0.76 },
            { base: 0.120, rim: 0.260, bulge: 0.110, h: 0.34, n: 5, tw: 0.5, ph: 0.2, y0: -0.07, curl: 0.04, s0: 0.66, s1: 0.83 },
            { base: 0.150, rim: 0.360, bulge: 0.070, h: 0.30, n: 6, tw: 0.4, ph: 0.9, y0: -0.10, curl: 0.06, s0: 0.72, s1: 0.90 },
            { base: 0.170, rim: 0.460, bulge: 0.030, h: 0.26, n: 7, tw: 0.3, ph: 0.4, y0: -0.13, curl: 0.09, s0: 0.80, s1: 0.97 },
            { base: 0.190, rim: 0.560, bulge: 0.000, h: 0.20, n: 5, tw: 0.2, ph: 1.4, y0: -0.16, curl: 0.12, s0: 0.86, s1: 1.00 }
        ];
        function roseGeo(SEG, VS, nLayers) {
            const acc = newAcc();
            for (let li = 0; li < nLayers; li++) {
                const Lr = LAYERS[li], pos = [], col = [], idx = [];
                for (let v = 0; v <= VS; v++) {
                    const t = v / VS;
                    for (let u = 0; u < SEG; u++) {
                        const a = (u / SEG) * 6.2832, m = Math.cos(Lr.n * a);       // m : festons du bord (un par petale)
                        const phi = a + Lr.ph + t * Lr.tw;
                        let rr = Lr.base + (Lr.rim - Lr.base) * Math.pow(t, 0.85) + Lr.bulge * Math.sin(Math.PI * t);
                        rr *= 1 + 0.07 * Math.pow(t, 3) * m;
                        const yy = Lr.y0 + Lr.h * t - Lr.curl * Math.pow(t, 4) * (0.7 + 0.3 * m) - 0.04 * Math.pow(t, 4) * (0.5 - 0.5 * m) * (li > 1 ? 1 : 0);
                        pos.push(rr * Math.cos(phi), yy, rr * Math.sin(phi));
                        const sh = (Lr.s0 + (Lr.s1 - Lr.s0) * t) * (1 + 0.09 * m * t);   // petales qui se detachent les uns des autres
                        col.push(sh, sh, sh);
                    }
                }
                for (let v = 0; v < VS; v++) for (let u = 0; u < SEG; u++) {
                    const a = v * SEG + u, b = v * SEG + (u + 1) % SEG, c = (v + 1) * SEG + u, d = (v + 1) * SEG + (u + 1) % SEG;
                    idx.push(a, c, b, b, c, d);
                }
                const g = new THREE.BufferGeometry();
                g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
                g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
                g.setIndex(idx); g.computeVertexNormals();
                accGeo(acc, g, null, null);
            }
            const out = new THREE.BufferGeometry();
            out.setAttribute('position', new THREE.Float32BufferAttribute(acc.p, 3));
            out.setAttribute('normal', new THREE.Float32BufferAttribute(acc.n, 3));
            out.setAttribute('color', new THREE.Float32BufferAttribute(acc.c, 3));
            out.setIndex(acc.i);
            return out;
        }
        const ROSE_HI = roseGeo(30, 7, 7);     // rose tres detaillee (fleurs de premier plan : pots)
        const ROSE_MID = roseGeo(22, 5, 7);    // rose des jardinieres et des rosiers grimpants
        const ROSE_LO = roseGeo(16, 4, 7);     // rose des massifs
        const BUD = roseGeo(12, 4, 2);         // bouton ferme
        // calice : petite coupe verte + 5 sepales fins
        const calyxGeo = (function () {
            const acc = newAcc();
            const cone = new THREE.ConeGeometry(0.17, 0.22, 8); cone.rotateX(Math.PI);
            accGeo(acc, cone, mat4(0, -0.15, 0, new THREE.Quaternion(), 1), { r: 0.16, g: 0.34, b: 0.14 });
            for (let i = 0; i < 5; i++) {
                const a = i / 5 * 6.2832, sp = new THREE.SphereGeometry(1, 6, 4);
                const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5, -a, 0.15));
                accGeo(acc, sp, mat4(Math.cos(a) * 0.2, -0.18, Math.sin(a) * 0.2, q, 0.2, 0.012, 0.045), { r: 0.14, g: 0.32, b: 0.13 });
            }
            const out = new THREE.BufferGeometry();
            out.setAttribute('position', new THREE.Float32BufferAttribute(acc.p, 3));
            out.setAttribute('normal', new THREE.Float32BufferAttribute(acc.n, 3));
            out.setAttribute('color', new THREE.Float32BufferAttribute(acc.c, 3));
            out.setIndex(acc.i); return out;
        })();

        // couleurs de petales (la couleur du materiau x l'ombre de la geometrie)
        const HUES = [0xb3122c, 0xe8648f, 0xf4b6c8, 0xf6efe4, 0xf28f74, 0xd23a62];   // rouge, rose, rose pale, blanc creme, peche, framboise
        const rmat = HUES.map(function (h) { return new THREE.MeshLambertMaterial({ color: h, vertexColors: true, side: THREE.DoubleSide }); });
        const gmat = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, side: THREE.DoubleSide });   // feuillage / tiges
        const leafGeo = new THREE.SphereGeometry(1, 4, 3); leafGeo.translate(1, 0, 0);   // la foliole part de la tige (base a l'origine)

        // ── UN ROSIER : tiges, feuilles composees, roses, boutons. Tout est ajoute dans les accumulateurs (un par couleur + un vert). ──
        function bush(accs, green, cx, cy, cz, o) {
            const nSt = o.stems, H = o.h, Rr = o.w;
            const tips = [];
            for (let i = 0; i < nSt; i++) {
                const a = (i / nSt) * 6.2832 + gr() * 0.6, spread = Rr * (0.35 + 0.65 * gr());
                const top = new THREE.Vector3(cx + Math.cos(a) * spread, cy + H * (0.65 + 0.35 * gr()), cz + Math.sin(a) * spread * (o.flat || 1));
                const bot = new THREE.Vector3(cx + Math.cos(a) * 0.03, cy, cz + Math.sin(a) * 0.03);
                addStem(green, bot, top, 0.011);
                tips.push(top);
                const dir = top.clone().sub(bot), len = dir.length(); dir.normalize();
                for (let k = 1; k <= 5; k++) {   // feuilles composees : 3 folioles
                    const t = 0.2 + k * 0.15 + gr() * 0.04; if (t > 0.98) break;
                    const at = bot.clone().addScaledVector(dir, t * len), yaw = a + (k % 2 ? 1 : -1) * (0.9 + gr() * 0.5);
                    for (let f = -1; f <= 1; f++) {
                        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler((gr() - 0.5) * 0.5, yaw + f * 0.75, 0.25 + gr() * 0.3, 'YXZ'));
                        const shade = 0.75 + gr() * 0.45;
                        accGeo(green, leafGeo, mat4(at.x, at.y, at.z, q, 0.06, 0.007, 0.028), { r: 0.12 * shade, g: 0.34 * shade, b: 0.12 * shade });
                    }
                }
            }
            // roses (au bout des tiges + quelques-unes en surface) et boutons
            const nR = o.roses;
            for (let r = 0; r < nR; r++) {
                const tip = r < tips.length ? tips[r] : tips[Math.floor(gr() * tips.length)].clone().add(new THREE.Vector3((gr() - 0.5) * 0.2, -gr() * 0.18, (gr() - 0.5) * 0.2));
                const outward = tip.clone().sub(new THREE.Vector3(cx, cy + H * 0.35, cz)).normalize().add(new THREE.Vector3(0, 0.9, 0)).normalize();
                qq.setFromUnitVectors(Y, outward);
                const sc = o.rs * (0.8 + gr() * 0.45), ci = o.cols[Math.floor(gr() * o.cols.length)];
                accGeo(accs[ci], o.hi === 2 ? ROSE_HI : (o.hi ? ROSE_MID : ROSE_LO), mat4(tip.x, tip.y, tip.z, qq, sc), null);
                accGeo(green, calyxGeo, mat4(tip.x, tip.y, tip.z, qq, sc), null);
            }
            for (let b = 0; b < o.buds; b++) {   // boutons fermes, sur de petites tiges laterales
                const base = tips[Math.floor(gr() * tips.length)], tip = base.clone().add(new THREE.Vector3((gr() - 0.5) * 0.25, 0.04 + gr() * 0.1, (gr() - 0.5) * 0.25));
                addStem(green, base.clone().add(new THREE.Vector3(0, -0.12, 0)), tip, 0.007);
                const dir = tip.clone().sub(base).normalize().add(new THREE.Vector3(0, 0.6, 0)).normalize();
                qq.setFromUnitVectors(Y, dir);
                const sc = o.rs * 0.5, ci = o.cols[Math.floor(gr() * o.cols.length)];
                accGeo(accs[ci], BUD, mat4(tip.x, tip.y, tip.z, qq, sc), null);
                accGeo(green, calyxGeo, mat4(tip.x, tip.y, tip.z, qq, sc), null);
            }
        }
        function addStem(green, a, b, r) {   // tige = cylindre fin de a vers b
            const d = b.clone().sub(a), len = d.length(); d.normalize();
            const q = new THREE.Quaternion().setFromUnitVectors(Y, d), mid = a.clone().add(b).multiplyScalar(0.5);
            const cg = new THREE.CylinderGeometry(r * 0.8, r, 1, 5);
            accGeo(green, cg, mat4(mid.x, mid.y, mid.z, q, 1, len, 1), { r: 0.17, g: 0.27, b: 0.1 });
        }
        // rosier grimpant : tige qui monte en serpentant le long d'un trace, avec feuilles et roses regulierement espacees
        function climber(accs, green, pts, o) {
            for (let i = 0; i < pts.length - 1; i++) addStem(green, pts[i], pts[i + 1], 0.016);
            for (let i = 0; i < pts.length - 1; i++) {
                const a = pts[i], b = pts[i + 1], n = 4;
                for (let k = 0; k < n; k++) {
                    const at = a.clone().lerp(b, k / n), yaw = gr() * 6.28;
                    for (let f = -1; f <= 1; f++) {
                        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler((gr() - 0.5) * 0.4, yaw + f * 0.8, 0.2 + gr() * 0.3, 'YXZ')), shade = 0.75 + gr() * 0.45;
                        accGeo(green, leafGeo, mat4(at.x, at.y, at.z, q, 0.065, 0.007, 0.03), { r: 0.12 * shade, g: 0.34 * shade, b: 0.12 * shade });
                    }
                }
                if (gr() < o.density) {   // une rose, tournee vers l'exterieur (-z)
                    const at = a.clone().lerp(b, gr()).add(new THREE.Vector3((gr() - 0.5) * 0.08, 0, -0.06 - gr() * 0.04));
                    const dir = new THREE.Vector3((gr() - 0.5) * 0.5, 0.35, -1).normalize();
                    qq.setFromUnitVectors(Y, dir);
                    const sc = o.rs * (0.8 + gr() * 0.4), ci = o.cols[Math.floor(gr() * o.cols.length)];
                    accGeo(accs[ci], o.hi === 2 ? ROSE_HI : (o.hi ? ROSE_MID : ROSE_LO), mat4(at.x, at.y, at.z, qq, sc), null);
                    accGeo(green, calyxGeo, mat4(at.x, at.y, at.z, qq, sc), null);
                }
            }
        }

        // ── jardinieres, massifs, pots ──
        const mStone = stoneMat, mSoil = new THREE.MeshLambertMaterial({ color: 0x2a1b12 });
        const mStoneTop = new THREE.MeshLambertMaterial({ color: 0xa4a7ad });
        const mClay = new THREE.MeshLambertMaterial({ color: 0x9a4a2c });
        const mClayRim = new THREE.MeshLambertMaterial({ color: 0xb05a38 });
        const mPetals = new THREE.MeshLambertMaterial({ color: 0xf0b8c8 });
        function bed(x, y0, zc, w, d, h) {     // massif / jardiniere en pierre avec rebord et terre
            box(w, h, d, mStone, x, y0 + h / 2, zc);
            box(w + 0.06, 0.04, d + 0.06, mStoneTop, x, y0 + h + 0.02, zc);          // rebord
            box(w - 0.08, 0.03, d - 0.08, mSoil, x, y0 + h + 0.045, zc);              // terre
            for (let i = 0; i < 7; i++) {                                              // petales tombes sur la terre / la pierre
                const px = x + (gr() - 0.5) * (w - 0.12), pz = zc + (gr() - 0.5) * (d - 0.12);
                const pm = new THREE.Mesh(new THREE.SphereGeometry(1, 5, 3), rmat[1 + Math.floor(gr() * 3)]);
                pm.scale.set(0.022, 0.004, 0.014); pm.rotation.y = gr() * 6.28; add(pm, px, y0 + h + 0.065, pz);
            }
        }
        function pot(x, z) {
            const m = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.14, 0.36, 16), mClay); add(m, x, 0.04 + 0.18, z);
            const r = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.2, 0.07, 16), mClayRim); add(r, x, 0.04 + 0.36 + 0.02, z);
            const t = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.02, 16), mSoil); add(t, x, 0.04 + 0.4, z);
        }
        const LAND_TOP = 0.04, GRD = -0.04;
        const BZ = -13.38;
        bed(-1.0, LAND_TOP, BZ, 0.36, 0.44, 0.26);       // jardinieres sur le palier, de chaque cote de la porte
        bed(1.0, LAND_TOP, BZ, 0.36, 0.44, 0.26);
        bed(-1.95, GRD, BZ, 1.4, 0.48, 0.30);            // massifs au sol, le long de la facade
        bed(1.95, GRD, BZ, 1.4, 0.48, 0.30);
        pot(-1.02, -13.98); pot(1.02, -13.98);           // deux pots devant, sur le palier

        const accs = rmat.map(function () { return newAcc(); }), green = newAcc();
        const TL = LAND_TOP + 0.30, TG = GRD + 0.34;     // hauteur de la terre : palier / sol
        // jardiniere gauche : roses roses et blanches ; droite : rouges et framboise (basse, la sonnette reste degagee)
        bush(accs, green, -1.0, TL, BZ, { stems: 7, h: 0.78, w: 0.2, roses: 8, buds: 4, rs: 0.105, cols: [1, 2, 3], hi: true });
        bush(accs, green, 1.0, TL, BZ, { stems: 7, h: 0.62, w: 0.2, roses: 7, buds: 3, rs: 0.105, cols: [0, 5, 1], hi: true });
        // massifs : trois rosiers chacun, couleurs variees
        [-1.5, -1.95, -2.4].forEach(function (x, i) { bush(accs, green, x, TG, BZ, { stems: 8, h: 0.75 + i * 0.1, w: 0.24, roses: 7, buds: 3, rs: 0.1, cols: [1, 2, 4, 3], flat: 0.7 }); });
        [1.5, 1.95, 2.4].forEach(function (x, i) { bush(accs, green, x, TG, BZ, { stems: 8, h: 0.95 - i * 0.1, w: 0.24, roses: 7, buds: 3, rs: 0.1, cols: [0, 5, 1, 4], flat: 0.7 }); });
        // pots : petit rosier a grosses fleurs tres detaillees
        bush(accs, green, -1.02, 0.04 + 0.4, -13.98, { stems: 4, h: 0.42, w: 0.1, roses: 4, buds: 2, rs: 0.14, cols: [2, 3], hi: 2 });
        bush(accs, green, 1.02, 0.04 + 0.4, -13.98, { stems: 4, h: 0.42, w: 0.1, roses: 4, buds: 2, rs: 0.14, cols: [0, 1], hi: 2 });
        // rosiers grimpants : gauche (monte le long du cadre et passe au-dessus de la corniche), droite (a droite de la sonnette)
        (function () {
            const topY = DOOR_H + 0.32, pts = [];
            const wob = function (i) { return Math.sin(i * 1.7) * 0.05; };
            for (let i = 0; i <= 11; i++) pts.push(new THREE.Vector3(-0.9 + wob(i), TL + i * ((topY - TL) / 11), -13.2));
            for (let i = 1; i <= 8; i++) pts.push(new THREE.Vector3(-0.9 + i * 0.1, topY + Math.sin(i * 1.3) * 0.04, -13.24));
            climber(accs, green, pts, { density: 0.55, rs: 0.085, cols: [1, 5, 3, 2], hi: true });
            const pr = [];
            for (let i = 0; i <= 9; i++) pr.push(new THREE.Vector3(1.2 + wob(i + 3), TL + i * ((2.2 - TL) / 9), -13.18));
            climber(accs, green, pr, { density: 0.5, rs: 0.085, cols: [0, 4, 1, 5], hi: true });
        })();
        accs.forEach(function (a, i) { accMesh(a, rmat[i]); });
        accMesh(green, gmat);
    })();

    // ── PORCHE : petit toit en pente, colle au mur (il ne depasse plus dans le couloir), poteaux, lanterne ──
    const porch = box(3.8, 0.1, 2.1, roofMat(4, 2), 0, 2.78, -14.19);
    porch.rotation.x = -0.1;
    box(3.84, 0.14, 0.08, wood, 0, 2.66, -15.22);                             // bandeau avant
    box(0.14, 2.6, 0.14, wood, -1.7, 1.3, -15.12);
    box(0.14, 2.6, 0.14, wood, 1.7, 1.3, -15.12);
    box(0.1, 0.1, 1.9, wood, -1.7, 2.55, -14.2);                              // solives laterales
    box(0.1, 0.1, 1.9, wood, 1.7, 2.55, -14.2);
    box(0.02, 0.18, 0.02, trim, 0, 2.55, -14.3);                              // chaine de la lanterne
    box(0.16, 0.24, 0.16, brassOut, 0, 2.33, -14.3);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.17, 0.11), new THREE.MeshBasicMaterial({ color: DEAD_LAMP })), 0, 2.33, -14.3);   // lanterne ETEINTE

    // ── LA PORTE : battant a panneaux (charniere a gauche), s'ouvre VERS LE COULOIR ──
    const LEAF_W = 1.13, LEAF_H = 2.23, LEAF_T = 0.06, LEAF_Y = 0.03;
    const OPEN_ANG = -1.75;                    // rotation y negative = vers +z = vers le couloir
    const hinge = new THREE.Group();
    hinge.position.set(-LEAF_W / 2, LEAF_Y, WALL_Z);
    group.add(hinge);
    const leafRoot = new THREE.Group();
    hinge.add(leafRoot);

    function leafPart(geo, mat, x, y, z) {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(x, y, z);
        leafRoot.add(m);
        return m;
    }
    leafPart(new THREE.BoxGeometry(LEAF_W, LEAF_H, LEAF_T), [mEdge, mEdge, mEdge, mEdge, mDoorIn, mDoorOut], LEAF_W / 2, LEAF_H / 2, 0);
    // six panneaux en relief, des deux cotes (le montant du milieu reste libre pour le judas)
    const PCOLS = [0.28, 0.85], PROWS = [[0.14, 0.80], [0.92, 1.60], [1.72, 2.09]], PW = 0.38;
    PCOLS.forEach(function (cx) {
        PROWS.forEach(function (r) {
            const h = r[1] - r[0];
            leafPart(new THREE.BoxGeometry(PW, h, 0.02), mDoorInPanel, cx, (r[0] + r[1]) / 2, LEAF_T / 2 + 0.005);
            leafPart(new THREE.BoxGeometry(PW, h, 0.02), mDoorOutPanel, cx, (r[0] + r[1]) / 2, -LEAF_T / 2 - 0.005);
        });
    });
    // poignees (rosace + tige + boule de laiton) des deux cotes, et charnieres visibles cote couloir
    [1, -1].forEach(function (s) {
        const rose = leafPart(new THREE.CylinderGeometry(0.035, 0.035, 0.012, 14), brass, 1.085, 1.03, s * (LEAF_T / 2 + 0.006));
        rose.rotation.x = Math.PI / 2;
        const stem = leafPart(new THREE.CylinderGeometry(0.01, 0.01, 0.06, 8), brass, 1.085, 1.03, s * (LEAF_T / 2 + 0.04));
        stem.rotation.x = Math.PI / 2;
        leafPart(new THREE.SphereGeometry(0.04, 12, 10), brass, 1.085, 1.03, s * (LEAF_T / 2 + 0.075));
    });
    [0.25, 1.1, 1.95].forEach(function (y) { leafPart(new THREE.BoxGeometry(0.03, 0.12, 0.012), brass, 0.012, y, LEAF_T / 2 + 0.006); });

    // JUDAS : une loupe de laiton au milieu de la porte (centre du battant)
    const PEEP_X = LEAF_W / 2, PEEP_LY = 1.52;
    [1, -1].forEach(function (s) {
        const body = leafPart(new THREE.CylinderGeometry(0.044, 0.044, 0.03, 18), peepBrass, PEEP_X, PEEP_LY, s * (LEAF_T / 2 + 0.015));
        body.rotation.x = Math.PI / 2;
        leafPart(new THREE.TorusGeometry(0.044, 0.01, 8, 22), peepBrass, PEEP_X, PEEP_LY, s * (LEAF_T / 2 + 0.03));
        const dome = leafPart(new THREE.SphereGeometry(0.034, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), peepLens, PEEP_X, PEEP_LY, s * (LEAF_T / 2 + 0.028));
        dome.rotation.x = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    });
    const peepHit = leafPart(new THREE.CircleGeometry(0.13, 16), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), PEEP_X, PEEP_LY, LEAF_T / 2 + 0.07);
    peepHit.visible = false;                     // invisible, mais le clic le trouve
    // ── PLAQUE « PLEASE RING » : sous la poignee, sur la face DEHORS du battant (elle suit la porte quand elle s'ouvre) ──
    (function () {
        const c = canvas(512, 192), g = c.getContext('2d');
        g.fillStyle = '#1b130c'; g.fillRect(0, 0, 512, 192);
        g.strokeStyle = '#c9a24a'; g.lineWidth = 7; g.strokeRect(10, 10, 492, 172);
        g.lineWidth = 2; g.strokeRect(24, 24, 464, 144);
        g.fillStyle = '#d9b45a'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = '700 76px Georgia, "Times New Roman", serif';
        g.fillText('PLEASE RING', 256, 98);
        const tx = new THREE.CanvasTexture(c); tx.anisotropy = 4;
        const plate = leafPart(new THREE.PlaneGeometry(0.5, 0.1875), new THREE.MeshLambertMaterial({ map: tx }), LEAF_W / 2, 0.52, -LEAF_T / 2 - 0.016);
        plate.rotation.y = Math.PI;                 // le texte se lit de dehors (face vers -z)
    })();
    leafRoot.traverse(function (m) { if (m.isMesh) m.userData.kind = 'door'; });
    peepHit.userData.kind = 'peep';

    // ── ETAT + COLLISIONS de la porte ──
    const cam = opts.camera, cvs = opts.canvas;
    const interactive = !!(cam && cvs);
    let doorOpen = !interactive;                 // sans camera : porte ouverte, comme avant
    let doorAnimating = false;
    let doorLocked = !!opts.locked;              // verrouillee : un clic dessus ne fait rien (juste un bruit sourd) ; le chat la deverrouille (voir engine/guardian-cat.js)
    let bellCb = null, knockCb = null;           // rappels : sonnette pressee / coup sur la porte verrouillee
    hinge.rotation.y = doorOpen ? OPEN_ANG : 0;
    if (physics) {
        physics.add({ x0: -DW, x1: DW, z0: -13.14, z1: -13.02, active: function () { return !(doorOpen && !doorAnimating); } });
        physics.add({ x0: -0.84, x1: -0.55, z0: -13.0, z1: -11.95, active: function () { return doorOpen && !doorAnimating; } });   // le battant ouvert
    }

    function setDoorOpen(open, instant) {
        open = !!open;
        if (doorAnimating) return;
        if (open === doorOpen) return;
        doorOpen = open;
        const target = open ? OPEN_ANG : 0;
        if (instant) { hinge.rotation.y = target; return; }
        doorAnimating = true;
        const a0 = hinge.rotation.y, t0 = performance.now(), dur = 750;
        function step(now) {
            const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
            hinge.rotation.y = a0 + (target - a0) * e;
            if (p < 1) requestAnimationFrame(step);
            else { hinge.rotation.y = target; doorAnimating = false; }
        }
        requestAnimationFrame(step);
    }

    // ── JUDAS : on regarde dehors a travers (vue ronde, grand angle) ──
    const PEEP_Y = LEAF_Y + PEEP_LY, PEEP_Z = -12.72, AWAY_Z = -11.6;
    let peeping = false, saved = null, awayBtn = null;
    function look(yaw, pitch) {
        if (opts.setView) opts.setView(yaw, pitch);
        else if (cam) cam.rotation.set(pitch, yaw, 0);
    }
    function applyLens(on) {
        const v = on ? 'radial-gradient(circle at 50% 50%, #000 0, #000 21vmin, rgba(0,0,0,0.55) 26vmin, rgba(0,0,0,0) 28.5vmin)' : '';
        cvs.style.webkitMaskImage = v;
        cvs.style.maskImage = v;
    }
    function makeAwayButton() {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = 'Get away';
        b.style.cssText = 'position:fixed;left:50%;bottom:calc(24px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);' +
            'z-index:10000;padding:12px 30px;font:600 15px/1 system-ui,sans-serif;letter-spacing:.04em;color:#e8e2d6;' +
            'background:rgba(10,10,12,.78);border:1px solid rgba(232,226,214,.45);border-radius:999px;cursor:pointer;touch-action:manipulation;';
        ['pointerdown', 'mousedown', 'touchstart'].forEach(function (ev) { b.addEventListener(ev, function (e) { e.stopPropagation(); }); });
        b.addEventListener('click', function (e) { e.stopPropagation(); exitPeep(); });
        document.body.appendChild(b);
        return b;
    }
    function enterPeep() {
        if (peeping || doorOpen || doorAnimating || !interactive) return;
        peeping = true;
        saved = { y: cam.position.y, fov: cam.fov, bg: document.body.style.backgroundColor };
        leafRoot.visible = false;                // le judas est un trou : on voit dehors comme si la porte n'etait pas la
        cam.fov = 110; cam.updateProjectionMatrix();
        cam.position.set(0, PEEP_Y, PEEP_Z);
        look(0, 0);
        document.body.style.backgroundColor = '#000';
        applyLens(true);
        if (!awayBtn) awayBtn = makeAwayButton();
        awayBtn.style.display = 'block';
    }
    function exitPeep() {
        if (!peeping) return;
        peeping = false;
        leafRoot.visible = true;
        cam.fov = saved.fov; cam.updateProjectionMatrix();
        cam.position.set(0, saved.y, AWAY_Z);    // un pas en arriere, face a la porte
        look(0, 0);
        document.body.style.backgroundColor = saved.bg || '';
        applyLens(false);
        if (awayBtn) awayBtn.style.display = 'none';
    }

    // ── SOURIS / DOIGT : survol, clic sur la porte, clic sur le judas ──
    if (interactive) {
        const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), CENTER = new THREE.Vector3(0, 1.2, WALL_Z), REACH = 5;
        function pick(ev) {
            if (cam.position.distanceTo(CENTER) > REACH) return null;
            const r = cvs.getBoundingClientRect();
            ndc.x = ((ev.clientX - r.left) / r.width) * 2 - 1;
            ndc.y = -((ev.clientY - r.top) / r.height) * 2 + 1;
            ray.setFromCamera(ndc, cam);
            const hits = ray.intersectObject(leafRoot, true);
            const bh = cam.position.z < -13.15 ? ray.intersectObject(bellHit, false) : [];   // on ne sonne que de DEHORS
            if (bh.length && (!hits.length || bh[0].distance < hits[0].distance)) return 'bell';
            return hits.length ? hits[0].object.userData.kind : null;
        }
        let hover = null;
        function setHover(kind) {
            if (kind === hover) return;
            hover = kind;
            const doorGlow = kind === 'door' ? 0x2a1608 : 0x000000, peepGlow = kind === 'peep' ? 0x6a4a10 : 0x000000;
            [mDoorIn, mDoorInPanel, mDoorOut, mDoorOutPanel].forEach(function (m) { m.emissive.setHex(doorGlow); });
            peepBrass.emissive.setHex(peepGlow);
            mBellIvory.emissive.setHex(kind === 'bell' ? 0x6a5a30 : 0x000000);   // la sonnette s'allume au survol : on voit qu'on la vise
            brassOut.emissive.setHex(kind === 'bell' ? 0x3a2a08 : 0x000000);
            cvs.style.cursor = kind ? 'pointer' : 'default';
        }
        cvs.addEventListener('mousemove', function (ev) { if (peeping) return; let k = pick(ev); if (doorLocked && !doorOpen && (k === 'door' || k === 'peep')) k = null; setHover(k); });
        cvs.addEventListener('pointerdown', function (ev) { if (!peeping && pick(ev) === 'bell') { bellHeld = true; pressBell(); } });   // reste enfoncé tant qu'on appuie
        ['pointerup', 'pointercancel'].forEach(function (n) { window.addEventListener(n, function () { bellHeld = false; }); });
        cvs.addEventListener('click', function (ev) {
            if (peeping) return;
            const kind = pick(ev);
            if (kind === 'bell') { pressBell(); ringBell(); if (bellCb) { try { bellCb(); } catch (e) {} } return; }
            if (doorAnimating) return;
            if (doorLocked && !doorOpen && (kind === 'door' || kind === 'peep')) { knockLocked(); return; }
            if (kind === 'peep' && !doorOpen && cam.position.z > WALL_Z) enterPeep();      // le judas ne marche que de l'interieur
            else if (kind) setDoorOpen(!doorOpen);
        });
        window.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') exitPeep(); });
    }

    // ── Fausses fenetres de facade (volets verts, jardiniere) ──
    function frontWindow(x) {
        const z = -13.17, y = 1.85;
        box(1.3, 1.6, 0.04, glass, x, y, z);
        box(1.5, 0.07, 0.1, trim, x, y + 0.84, z - 0.02);
        box(1.5, 0.07, 0.1, trim, x, y - 0.84, z - 0.02);
        box(0.07, 1.7, 0.1, trim, x - 0.72, y, z - 0.02);
        box(0.07, 1.7, 0.1, trim, x + 0.72, y, z - 0.02);
        box(0.04, 1.6, 0.06, trim, x, y, z - 0.03);
        box(1.3, 0.04, 0.06, trim, x, y, z - 0.03);
        box(0.55, 1.65, 0.05, green, x - 1.05, y, z - 0.03);
        box(0.55, 1.65, 0.05, green, x + 1.05, y, z - 0.03);
        box(1.6, 0.2, 0.3, wood, x, y - 1.0, z - 0.17);
    }
   

    // ── Fenetres ouvertes du flanc gauche (cuisine z = -9,75 et dreamcore z = -3,17) ──
    function openWindow(w) {
        const WZ = w.z, hw = w.halfW, h = w.y1 - w.y0, cy = (w.y0 + w.y1) / 2, fx = -13.2;
        box(0.1, 0.07, 2 * hw + 0.2, trim, fx, w.y1 + 0.03, WZ);
        box(0.1, 0.07, 2 * hw + 0.2, trim, fx, w.y0 - 0.02, WZ);
        box(0.1, h + 0.1, 0.07, trim, fx, cy, WZ - hw - 0.05);
        box(0.1, h + 0.1, 0.07, trim, fx, cy, WZ + hw + 0.05);
        box(0.3, 0.06, 2 * hw + 0.4, trim, fx - 0.1, w.y0 - 0.05, WZ);           // appui de fenetre
        box(0.3, 0.2, 2 * hw + 0.1, wood, fx - 0.28, w.y0 - 0.17, WZ);           // jardiniere
        for (let i = 0; i < 6; i++) box(0.14, 0.18 + rnd() * 0.12, 0.14, green, fx - 0.28, w.y0 + 0.03, WZ - 0.6 * hw / 0.7 + i * 0.24 * hw / 0.7);
        function sash(zH, rot) {
            const g = new THREE.Group();
            g.position.set(fx - 0.02, cy, zH);
            g.rotation.y = rot;
            function part(pw, ph, x, y) {
                const m = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, 0.05), wood);
                m.position.set(x, y, 0); m.raycast = function () {}; g.add(m);
            }
            part(hw, 0.06, hw / 2, h / 2 - 0.03); part(hw, 0.06, hw / 2, -h / 2 + 0.03);
            part(0.06, h, 0.03, 0); part(0.06, h, hw - 0.03, 0);
            part(0.05, h - 0.1, hw / 2, 0); part(hw - 0.04, 0.04, hw / 2, 0);
            const gl = new THREE.Mesh(new THREE.PlaneGeometry(hw - 0.06, h - 0.1), new THREE.MeshLambertMaterial({ color: 0x88aacc, transparent: true, opacity: 0.12, side: THREE.DoubleSide }));
            gl.position.set(hw / 2, 0, 0); gl.raycast = function () {}; g.add(gl);
            group.add(g);
        }
        sash(WZ - hw, -2.6);
        sash(WZ + hw, 2.6);
    }
    WINS.forEach(openWindow);

    // ── Lanterne du porche : eteinte. Le lampadaire eclaire par le shader (bloc JOUR / NUIT), donc ces PointLight restent a 0 (elles passeraient a travers les murs). ──
    const lamp = new THREE.PointLight(0xffa04a, 0, 7, 2);
    lamp.position.set(0, 2.3, -14.3);
    group.add(lamp);
    // Lampadaire de rue ancien : socle evase en etages, fut avec bagues, lanterne a montants + toit en pointe. (Les materiaux Lambert sont
    // patches plus bas par la regle de nuit comme le reste du dehors ; l'ampoule et son halo sont des MeshBasic : ils restent allumes.)
    const LX = 6, LZ = -19;
    const mIron = new THREE.MeshLambertMaterial({ color: 0x15171b });
    const mIronHi = new THREE.MeshLambertMaterial({ color: 0x2a2e35 });
    function lcyl(rt, rb, h, y, mat, seg) { return add(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 14), mat || mIron), LX, y, LZ); }
    function lring(r, t, y, mat) { const m = add(new THREE.Mesh(new THREE.TorusGeometry(r, t, 8, 18), mat || mIronHi), LX, y, LZ); m.rotation.x = Math.PI / 2; return m; }
    lcyl(0.40, 0.44, 0.16, 0.08, mIron, 8);          // socle carre-arrondi (plinthe)
    lcyl(0.30, 0.38, 0.22, 0.27, mIronHi, 12);       // premier etage
    lcyl(0.19, 0.28, 0.40, 0.58, mIron, 12);         // pied evase
    lring(0.19, 0.03, 0.80);                         // bague de base
    lcyl(0.075, 0.12, 0.35, 0.95, mIron, 12);        // naissance du fut
    lcyl(0.06, 0.075, 3.5, 2.85, mIron, 12);         // fut
    lring(0.085, 0.028, 1.45); lring(0.085, 0.028, 2.9);   // bagues decoratives
    lcyl(0.10, 0.07, 0.22, 4.65, mIronHi, 12);       // collier sous la lanterne
    lring(0.12, 0.03, 4.78);
    lcyl(0.30, 0.12, 0.10, 4.86, mIronHi, 14);       // plateau de la lanterne
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffc680 }));   // ampoule du lampadaire : ALLUMEE
    add(bulb, LX, 5.05, LZ);
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffb35c, transparent: true, opacity: 0.16, depthWrite: false }));   // verre depoli : halo chaud
    add(halo, LX, 5.05, LZ);
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (c) {      // 4 montants de la lanterne
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.56, 0.035), mIron);
        add(m, LX + c[0] * 0.25, 5.1, LZ + c[1] * 0.25);
        m.rotation.z = -c[0] * 0.06; m.rotation.x = c[1] * 0.06;    // legerement evases vers le haut
    });
    lcyl(0.36, 0.30, 0.07, 5.41, mIronHi, 4).rotation.y = Math.PI / 4;     // anneau superieur
    lcyl(0.02, 0.34, 0.32, 5.62, mIron, 4).rotation.y = Math.PI / 4;       // toit en pyramide
    add(new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), mIronHi), LX, 5.83, LZ);   // fleuron
    const post = new THREE.PointLight(0xffc680, 0, 14, 2);
    post.position.set(6, 4.9, -19);
    group.add(post);

    // ══════════════════════════════════════════════════════════════════════
    // JOUR / NUIT  (voir la REGLE en haut du fichier). Ce bloc doit rester ICI, en bas, apres que tout a ete ajoute a `group`.
    //   JOUR  = ciel gris brumeux (couleur mesuree sur la photo We_Heart_It.jpg).
    //   NUIT  = noir total. MEME s'il y a un objet ou une lumiere la, on ne voit RIEN, sauf avec la lampe torche allumee.
    // Comment : chaque materiau du dehors ignore les lumieres de la scene (donc aussi la lumiere des pieces de home.js)
    // et calcule lui-meme sa couleur = albedo x lumiere du jour (0 la nuit) + faisceau de la torche, puis brume vers la couleur du ciel.
    // ══════════════════════════════════════════════════════════════════════
    const DAY_NIGHT_MS = 10 * 60 * 1000;        // 10 minutes de jour, puis 10 minutes de nuit, etc. (horloge reelle : meme heure a chaque chargement)
    const FADE_SECONDS = 20;                    // fondu entre jour et nuit (mets 0 pour un changement sec)
    const SKY_DAY_COL = new THREE.Color(0x9b9b9b);    // gris du ciel / de la brume le jour (photo : ~ 155,155,155)
    const DAY_LIGHT = new THREE.Color(0.06, 0.062, 0.06);  // lumiere grise du jour sur le decor : FAIBLE, la photo est sombre (sol ~ 50/255, murs ~ 73/255). Monte-la si c'est trop noir
    const HAZE = 0; /* TEST : brume desactivee (valeur d origine : 1 / 55) */                        // brume : ~ 60 % de ciel a 50 m, tout le ciel au-dela de 100 m

    const SKY = {
        uDay: { value: 1 },                                  // 1 = plein jour ... 0 = nuit noire
        uSkyCol: { value: new THREE.Color(SKY_DAY_COL) },    // couleur de la brume (NOIRE la nuit)
        uDayCol: { value: DAY_LIGHT },
        uHaze: { value: HAZE },
        uFlashOn: { value: 0 },                              // 1 si la torche est tenue ET allumee
        uFlashPos: { value: new THREE.Vector3() },           // origine du faisceau (monde)
        uFlashDir: { value: new THREE.Vector3(0, 0, -1) },   // direction du faisceau (monde)
        uFlashCos: { value: new THREE.Vector2(0.985, 0.853) },   // cos(angle interieur), cos(angle exterieur)
        uFlashRange: { value: 24 },
        uFlashPower: { value: 3.4 },
        uLampPos: { value: new THREE.Vector3(6, 4.9, -19) },     // le lampadaire (meme position que `bulb`)
        uLampCol: { value: new THREE.Color(1.0, 0.78, 0.5) },
        uLampRange: { value: 17 },                               // assez pour atteindre la facade et la porte
        uLampPower: { value: 2.6 },
        uSpillRange: { value: 7 }
    };
    // Fuite de lumiere : 4 ouvertures (porte, 2 fenetres gauche, fenetre droite). Pas de tableaux GLSL (ca ne compile pas) : un uniforme par ouverture.
    const spillPosV = [0, 1, 2, 3, 4].map(function () { return new THREE.Vector3(); });
    const spillDirV = [new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1)];
    const spillColV = [0, 1, 2, 3, 4].map(function () { return new THREE.Vector3(); });
    [0, 1, 2, 3, 4].forEach(function (i) { SKY['uSpillPos' + i] = { value: spillPosV[i] }; SKY['uSpillDir' + i] = { value: spillDirV[i] }; SKY['uSpillCol' + i] = { value: spillColV[i] }; });
    // Injecte le calcul maison dans les materiaux Lambert / Phong (marche pareil dans toutes les versions de three).
    function patchOutdoor(shader, cond) {   // cond : condition GLSL (chaine) pour appliquer la regle (defaut : toujours). ATTENTION : three appelle onBeforeCompile(shader, renderer), donc cond peut etre le renderer : on ne l'accepte que si c'est une chaine.
        Object.keys(SKY).forEach(function (k) { shader.uniforms[k] = SKY[k]; });
        shader.vertexShader = shader.vertexShader
            .replace(/void\s+main\s*\(\s*\)\s*\{/, 'varying vec3 vNWP;\nvarying vec3 vNWN;\nvoid main() {')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\n    vNWP = (modelMatrix * vec4(transformed, 1.0)).xyz;\n    vNWN = normalize(mat3(modelMatrix) * objectNormal);');
        const frag =
            'if (' + (typeof cond === 'string' ? cond : 'true') + ') {\n' +
            '    vec3 nwn = normalize(vNWN);\n' +
            '    vec3 lit = diffuseColor.rgb * uDayCol * uDay * (0.7 + 0.3 * nwn.y);\n' +          // lumiere du jour : 0 la nuit
            '    if (uFlashOn > 0.5) {\n' +                                                         // LAMPE TORCHE : la seule lumiere de la nuit
            '        vec3 toP = vNWP - uFlashPos; float d = length(toP); vec3 Ld = toP / max(d, 0.001);\n' +
            '        float cone = smoothstep(uFlashCos.y, uFlashCos.x, dot(Ld, uFlashDir));\n' +
            '        float fall = clamp(1.0 - d / uFlashRange, 0.0, 1.0);\n' +
            '        float ndl = 0.3 + 0.7 * max(dot(nwn, -Ld), 0.0);\n' +
            '        lit += diffuseColor.rgb * vec3(1.0, 0.93, 0.78) * (uFlashPower * cone * fall * fall * ndl);\n' +
            '    }\n' +
            '    vec3 tl = uLampPos - vNWP; float dl = length(tl);\n' +                           // LAMPADAIRE : allume la nuit seulement
            '    float fl = clamp(1.0 - dl / uLampRange, 0.0, 1.0);\n' +
            '    lit += diffuseColor.rgb * uLampCol * (uLampPower * (1.0 - uDay) * fl * fl * (0.35 + 0.65 * max(dot(nwn, tl / max(dl, 0.001)), 0.0)));\n' +
            '    lit += spillOne(diffuseColor.rgb, nwn, vNWP, uSpillPos0, uSpillDir0, uSpillCol0, uSpillRange);\n' +   // FUITE DE LUMIERE des pieces (porte / fenetres)
            '    lit += spillOne(diffuseColor.rgb, nwn, vNWP, uSpillPos1, uSpillDir1, uSpillCol1, uSpillRange);\n' +
            '    lit += spillOne(diffuseColor.rgb, nwn, vNWP, uSpillPos2, uSpillDir2, uSpillCol2, uSpillRange);\n' +
            '    lit += spillOne(diffuseColor.rgb, nwn, vNWP, uSpillPos3, uSpillDir3, uSpillCol3, uSpillRange);\n' +
            '    lit += spillOne(diffuseColor.rgb, nwn, vNWP, uSpillPos4, uSpillDir4, uSpillCol4, uSpillRange);\n' +
            '    lit += emissive * uDay;\n' +
            '    float dist = length(vNWP - cameraPosition);\n' +
            '    float hz = 1.0 - exp(-uHaze * uHaze * dist * dist);\n' +                          // brume (noire la nuit)
            '    gl_FragColor.rgb = mix(lit, uSkyCol, hz);\n' +
            '}\n';
        if (shader.fragmentShader.indexOf('#include <tonemapping_fragment>') < 0) console.warn('[dehors] shader de nuit non applique : point d\'accroche introuvable (version de three ?)');
        shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', '');   // pas le brouillard NOIR du jeu : notre brume (couleur du ciel) le remplace
        shader.fragmentShader = 'uniform float uDay; uniform vec3 uSkyCol; uniform vec3 uDayCol; uniform float uHaze;\n' +
            'uniform vec3 uSpillPos0, uSpillPos1, uSpillPos2, uSpillPos3, uSpillPos4; uniform vec3 uSpillDir0, uSpillDir1, uSpillDir2, uSpillDir3, uSpillDir4; uniform vec3 uSpillCol0, uSpillCol1, uSpillCol2, uSpillCol3, uSpillCol4; uniform float uSpillRange;\n' +
            'vec3 spillOne(vec3 alb, vec3 nwn, vec3 wp, vec3 pos, vec3 dir, vec3 col, float range) {\n' +
            '    vec3 fo = wp - pos; float d = max(length(fo), 0.001);\n' +                              // du centre de la fenetre vers le point eclaire
            '    float L = dot(fo, dir);\n' +                                                           // distance devant le mur (m) : < 0 = derriere la fenetre
            '    float lo = abs(dot(fo, normalize(cross(vec3(0.0, 1.0, 0.0), dir))));\n' +             // decalage lateral par rapport a la fenetre
            '    float hw = 0.9 + 0.35 * max(L, 0.0);\n' +                                              // le faisceau part de la largeur de la fenetre et s\'elargit doucement
            '    float lat = 1.0 - smoothstep(hw * 0.45, hw, lo);\n' +
            '    float emit = 0.4 + 0.6 * max(L, 0.0) / d;\n' +                                         // plus de lumiere droit devant que de cote
            '    float ndl = max(dot(nwn, -fo / d), 0.0);\n' +                                          // la surface doit regarder la fenetre (sol : oui ; mur de cote : peu)
            '    float fall = (1.0 - smoothstep(range * 0.35, range, d)) / (1.0 + d * d * 0.35);\n' +   // s\'efface vite avec la distance
            '    float beam = lat * emit * emit * ndl * fall * step(0.0, L);\n' +
            '    float halo = exp(-d * d / 0.9) * max(dot(nwn, dir), 0.0) * step(-0.05, L) * 0.5;\n' +   // le mur autour du cadre prend un peu de lumiere (rebond), tres local
            '    float near = exp(-d * d / 1.4) * max(dot(nwn, -fo / d), 0.0) * 0.9 * step(-0.6, L);\n' +   // objets posés AU bord de la fenetre (jardiniere, plantes, appui, volets) : ils regardent la lampe de la piece, donc ils sont eclaires
            '    return alb * col * vec3(1.0, 0.84, 0.58) * (beam + halo + near);\n' +                          // lumiere d\'interieur : jaune chaud
            '}\n' +
            'uniform vec3 uLampPos; uniform vec3 uLampCol; uniform float uLampRange; uniform float uLampPower;\n' +
            'uniform float uFlashOn; uniform vec3 uFlashPos; uniform vec3 uFlashDir; uniform vec2 uFlashCos; uniform float uFlashRange; uniform float uFlashPower;\n' +
            'varying vec3 vNWP;\nvarying vec3 vNWN;\n' +
            shader.fragmentShader.replace('#include <tonemapping_fragment>', frag + '#include <tonemapping_fragment>');
    }
    window.IllusionNightPatch = patchOutdoor;   // utilise par la chambre (mur du fond vu de dehors, mode scare) : meme torche, meme fuite de lumiere
    // Materiaux qui regardent vers le COULOIR : eux restent eclaires par les lumieres de l'interieur.
    const KEEP_LIT = [mDoorIn, mDoorInPanel, mEdge, frameIn, inWall, plinthMat, brass, peepBrass, peepLens];
    // Face verte de la porte : porte ouverte, on la voit depuis le couloir -> eclairage normal de la maison si la camera est dedans
    // (z > -13), regle de nuit si la camera est dehors.
    const DOOR_OUT = [mDoorOut, mDoorOutPanel];
    function patchDoorFace(shader) { patchOutdoor(shader, 'cameraPosition.z < -13.0'); }
    // Cadres, volets, appuis, jardinieres et plantes des fenetres : vus DEPUIS L'INTERIEUR de la maison ils gardent leur couleur normale et l'eclairage normal
    // de la piece (comme la face verte de la porte) ; la regle de nuit (noir + torche + fuite de lumiere) ne s'applique que si la camera est DEHORS.
    const WINDOW_PARTS = [wood, trim, green];
    function patchWindowPart(shader) { patchOutdoor(shader, '(cameraPosition.x < -13.0 || cameraPosition.x > 13.0 || cameraPosition.z < -13.0 || cameraPosition.z > 8.2)'); }
    let patchedCount = 0;
    group.traverse(function (o) {
        if (!o.isMesh) return;
        (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) {
            if (!m || m.userData.skyPatched || KEEP_LIT.indexOf(m) >= 0) return;
            if (!(m.isMeshLambertMaterial || m.isMeshPhongMaterial)) return;
            m.userData.skyPatched = true; patchedCount++;
            const doorFace = DOOR_OUT.indexOf(m) >= 0;
            const winPart = WINDOW_PARTS.indexOf(m) >= 0;
            m.onBeforeCompile = doorFace ? patchDoorFace : (winPart ? patchWindowPart : patchOutdoor);
            m.customProgramCacheKey = function () { return doorFace ? 'dehors-sky-door-v2' : (winPart ? 'dehors-sky-win-v1' : 'dehors-sky-v2'); };
            m.needsUpdate = true;
        });
    });

    // CE MONDE EST TOUJOURS LA NUIT : pas de jour, pas d'horloge. (Les autres mondes auront leur propre ciel.)
    const CLOCK_KEY = 'illusion_dayClock', T0 = Date.now(); let clockBase = 0;
    try { localStorage.removeItem(CLOCK_KEY); } catch (e) {}      // ancienne horloge : plus utilisee
    let timeOverride = null;
    function dayAmount() { return 0; }
    // ── Fuite de lumiere : on regarde les vraies lumieres de la scene (PointLight / SpotLight allumees) pres de chaque ouverture. ──
    const SPILL_POWER = 1.7, SPILL_FIND = 10;                       // force de la fuite ; rayon de recherche des lampes (m) a l'interieur
    const OPENINGS = [{ pos: [0, 1.2, -13.5], dir: [0, 0, -1], door: true }].concat(WINDOWS.slice(0, 3).map(function (w) {   // la porte + les 3 premieres fenetres (4 uniformes de shader)
        const L = w.side === 'left';
        return { pos: [L ? -13.5 : 13.5, (w.y0 + w.y1) / 2, w.z], dir: [L ? -1 : 1, 0, 0] };
    }));
    OPENINGS.push({ pos: [-2.49, 1.75, HALF_D + 0.5], dir: [0, 0, 1] });   // 5e ouverture : la fenetre de la CHAMBRE (mur du fond, x -2.49) ; sa lumiere (windowGlow...) sort sur le sol et le mur dehors
    const spillTarget = [0, 0, 0, 0, 0], spillNow = [0, 0, 0, 0, 0], spillRGB = [[1, 0.85, 0.6], [1, 0.85, 0.6], [1, 0.85, 0.6], [1, 0.85, 0.6], [1, 0.85, 0.6]];
    OPENINGS.forEach(function (o, i) { spillPosV[i].set(o.pos[0], o.pos[1], o.pos[2]); spillDirV[i].set(o.dir[0], o.dir[1], o.dir[2]); });
    let spillScanAt = 0;
    const _wp = new THREE.Vector3(), _inner = new THREE.Vector3();
    function scanSpill() {
        const lights = [];
        scene.traverse(function (o) {
            if (!(o.isPointLight || o.isSpotLight)) return;
            if (!(o.intensity > 0) && !(o.userData && o.userData.spillIntensity > 0)) return;
            for (let p = o; p; p = p.parent) { if (p === group || p.visible === false) return; }    // pas nos lampes de dehors, pas les lumieres cachees
            lights.push(o);
        });
        OPENINGS.forEach(function (op, i) {
            _inner.set(op.pos[0] - op.dir[0] * 0.7, op.pos[1], op.pos[2] - op.dir[2] * 0.7);
            let level = 0, r = 0, g = 0, b = 0;
            lights.forEach(function (l) {
                l.getWorldPosition(_wp);
                if (_wp.x < -13 || _wp.x > 13 || _wp.z < -13.1) return;          // seulement les lampes DANS la maison
                const d = _wp.distanceTo(_inner); if (d > SPILL_FIND) return;
                const I = (l.userData && l.userData.spillIntensity > 0) ? Math.max(l.intensity, l.userData.spillIntensity) : l.intensity;
                const w = I * (1 - d / SPILL_FIND);
                level += w; r += l.color.r * w; g += l.color.g * w; b += l.color.b * w;
            });
            spillTarget[i] = level > 0 ? 1 - Math.exp(-level * 2.2) : 0;
            if (level > 0) spillRGB[i] = [r / level, g / level, b / level];
        });
    }
    function spillTick() {
        const now = performance.now();
        if (now - spillScanAt > 500) { spillScanAt = now; try { scanSpill(); } catch (e) { /* ignore */ } }
        const doorFrac = Math.max(0, Math.min(1, hinge.rotation.y / OPEN_ANG));   // 0 = porte fermee, 1 = grande ouverte
        for (let i = 0; i < OPENINGS.length; i++) {
            const tgt = spillTarget[i] * (OPENINGS[i].door ? doorFrac : 1);
            spillNow[i] += (tgt - spillNow[i]) * 0.15;
            const k = spillNow[i] * SPILL_POWER, c = spillRGB[i];
            spillColV[i].set(c[0] * k, c[1] * k, c[2] * k);
        }
    }
    const skyBg = new THREE.Color(0x000000);
    // CIEL : une grande sphere vue de l'interieur, dessinee en PREMIER (sans test de profondeur) : le decor passe par-dessus.
    // Elle ne depend pas de scene.background (que le jeu remet peut-etre a noir ailleurs). Gris le jour, noir total la nuit.
    // Plus de sphere : un quad PLEIN ECRAN colle au plan lointain de la camera (z = w). Il ne peut donc pas etre coupe par `far`.
    // Couleur envoyee TELLE QUELLE a l'ecran (pas d'encodage sRGB) : gris ~155/255 le jour, noir total la nuit.
    const skyDome = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
        uniforms: { uCol: { value: new THREE.Color(0x000000) }, uInvProj: { value: new THREE.Matrix4() }, uCamW: { value: new THREE.Matrix4() }, uT: { value: 0 } },
        vertexShader: 'varying vec2 vN; void main() { vN = position.xy; gl_Position = vec4(position.xy, 0.9999, 1.0); }',
        fragmentShader: [
            'uniform vec3 uCol; uniform mat4 uInvProj; uniform mat4 uCamW; uniform float uT; varying vec2 vN;',
            'float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
            'float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);',
            '  return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }',
            'void main() {',
            '  vec4 p = uInvProj * vec4(vN, 1.0, 1.0); vec3 vd = normalize(p.xyz / p.w);',
            '  vec3 d = normalize((uCamW * vec4(vd, 0.0)).xyz);',
            '  float up = clamp(d.y, 0.0, 1.0);',
            '  float g = smoothstep(0.0, 0.75, up);',
            '  vec3 c = uCol * mix(1.0, 0.58, g);',                       // horizon = couleur de la brume ; plus haut = plus sombre
            '  vec2 q = d.xz / (d.y + 0.35) * 1.3 + uT;',                 // nuages doux, tres peu contrastes, qui bougent lentement
            '  float n = 0.55 * vn(q) + 0.30 * vn(q * 2.3 + 7.0) + 0.15 * vn(q * 5.1 + 13.0);',
            '  c *= 1.0 + (n - 0.5) * 0.16 * smoothstep(0.02, 0.35, up);',
            '  c += (h(gl_FragCoord.xy) - 0.5) / 255.0 * step(0.001, uCol.r);',   // grain : evite les bandes de couleur
            '  gl_FragColor = vec4(c, 1.0);',
            '}'
        ].join('\n'),
        depthTest: false, depthWrite: false, fog: false
    }));
    skyDome.renderOrder = -1000; skyDome.frustumCulled = false; skyDome.raycast = function () {};
    group.add(skyDome);
    // ── Chasse aux GROS objets du jeu (hors `group`) qui recouvrent le ciel : sphere / boite noire de « vide », etc. ──
    // On les liste dans le cadre de debug. Ceux qui sont NOIRS (ou vus de l'interieur) sont caches : le ciel gris passe alors.
    // Desactiver : IllusionSky.hideBig(false)
    let hideBigOn = true, bigInfo = [], bigScanAt = 0;
    const _bs = new THREE.Sphere();
    function scanBig() {
        const info = [];
        scene.traverse(function (o) {
            if (!o.isMesh || !o.geometry || o === skyDome) return;
            for (let p = o; p; p = p.parent) if (p === group) return;
            if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
            if (!o.geometry.boundingSphere) return;
            const r = o.geometry.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis();
            if (!(r >= 60) && !o.userData.skyHidden) return;
            const m = Array.isArray(o.material) ? o.material[0] : o.material; if (!m) return;
            const lum = m.color ? (m.color.r + m.color.g + m.color.b) / 3 : -1;
            const back = m.side === THREE.BackSide;
            const dark = lum >= 0 && lum < 0.06;
            const tag = (o.name || o.type) + ' r=' + Math.round(r) + ' ' + (m.type || '') + (m.color ? ' #' + m.color.getHexString() : '') + (back ? ' back' : '') + (m.map ? ' map' : '');
            if (hideBigOn && o.visible && (dark || back) && !m.map) { o.userData.skyHidden = true; o.visible = false; console.warn('[dehors] gros objet cache (il recouvrait le ciel) : ' + tag); }
            info.push((o.userData.skyHidden ? 'HIDDEN ' : '') + tag);
        });
        bigInfo = info;
    }
    // ── DEBUG (temporaire) : cadre en haut de l'ecran + ligne console toutes les 2 s. Coupe-le avec IllusionSky.debug(false). ──
    const SKY_VERSION = 'sky-v7-gradient';
    const dbg = { on: false, frames: 0, el: null, last: 0 };
    function dbgLine() {
        const par = []; for (let p = skyDome; p; p = p.parent) par.push(p.visible === false ? 'HIDDEN' : 'ok');
        const bg = scene.background && scene.background.isColor ? '#' + scene.background.getHexString() : String(scene.background);
        const dc = skyDome.material.uniforms.uCol.value;
        return [
            'file: ' + SKY_VERSION,
            'day: ' + dayAmount().toFixed(2) + (timeOverride ? ' (forced ' + timeOverride + ')' : ' (clock)'),
            'sky color: ' + Math.round(dc.r * 255) + ',' + Math.round(dc.g * 255) + ',' + Math.round(dc.b * 255),
            'scene.background: ' + bg + ' | overwritten by game: ' + bgOverwritten + ' times',
            'camera: ' + (cam ? 'far=' + cam.far + ' y=' + cam.position.y.toFixed(2) : 'NONE'),
            'sky quad parents visible: ' + par.join('>'),
            'patched materials: ' + patchedCount + ' | haze: ' + SKY.uHaze.value.toFixed(4),
            'flashlight: ' + (SKY.uFlashOn.value ? 'ON' : 'off'),
            'big objects (r>=60) outside house: ' + (bigInfo.length ? '\n  ' + bigInfo.slice(0, 6).join('\n  ') : 'none')
        ];
    }
    function dbgTick() {
        if (!dbg.on) { if (dbg.el) dbg.el.style.display = 'none'; return; }
        const now = performance.now(); if (now - dbg.last < 500) return; dbg.last = now;
        if (!dbg.el && document.body) {
            dbg.el = document.createElement('div');
            dbg.el.style.cssText = 'position:fixed;top:4px;left:4px;z-index:99999;pointer-events:none;font:11px/1.35 monospace;color:#0f0;background:rgba(0,0,0,.7);padding:4px 6px;white-space:pre;max-width:96vw;';
            document.body.appendChild(dbg.el);
        }
        const L = dbgLine(); if (dbg.el) { dbg.el.style.display = 'block'; dbg.el.textContent = L.join('\n'); }
        if (now - (dbg.logAt || 0) > 2000) { dbg.logAt = now; console.log('[dehors-debug] ' + L.join(' | ')); }
    }
    let bgOverwritten = 0;
    function tick() {
        if (scene.background !== skyBg && dbg.frames > 2) bgOverwritten++;   // le jeu a remis son propre fond entre deux de nos images
        dbg.frames++;
        { const t = performance.now(); if (t - bigScanAt > 1000) { bigScanAt = t; try { scanBig(); } catch (e) { console.warn('[dehors] scanBig', e); } } }
        spillTick();
        const d = dayAmount();
        SKY.uDay.value = d;
        skyBg.copy(SKY_DAY_COL).multiplyScalar(d);                  // couleur AFFICHEE du ciel (espace ecran)
        skyDome.material.uniforms.uCol.value.copy(skyBg);
        if (cam) { cam.updateMatrixWorld(); skyDome.material.uniforms.uInvProj.value.copy(cam.projectionMatrixInverse); skyDome.material.uniforms.uCamW.value.copy(cam.matrixWorld); }
        skyDome.material.uniforms.uT.value = performance.now() / 1000 * 0.004;
        // la brume du decor est calculee en lineaire puis encodee en sRGB par three : on la passe en lineaire pour qu'elle ait EXACTEMENT la couleur du ciel a l'horizon
        SKY.uSkyCol.value.setRGB(Math.pow(skyBg.r, 2.2), Math.pow(skyBg.g, 2.2), Math.pow(skyBg.b, 2.2));
        scene.background = skyBg;                                    // le « ciel » : gris le jour, NOIR total la nuit (rien d'autre : ni lune, ni etoiles)
        const FL = window.IllusionFlashlight;                    // defini par engine/items.js
        if (FL && FL.isOn && FL.isOn()) {
            FL.beam(SKY.uFlashPos.value, SKY.uFlashDir.value);
            SKY.uFlashCos.value.set(FL.cosIn, FL.cosOut);
            SKY.uFlashRange.value = FL.range;
            SKY.uFlashPower.value = FL.power;
            SKY.uFlashOn.value = 1;
        } else SKY.uFlashOn.value = 0;
        dbgTick();
    }
    console.log('[dehors] exterieur (dans home.js) charge : ' + SKY_VERSION);
    tick();
    (function skyLoop() { tick(); requestAnimationFrame(skyLoop); })();
    const skyApi = {
        resetClock: function () {},   // repart de la 1re nuit tout de suite : IllusionSky.resetClock()
        setTime: function () {},       // toujours la nuit
        hideBig: function (on) { hideBigOn = on !== false; },
        setHaze: function (v) { SKY.uHaze.value = v; },   // test en console : IllusionSky.setHaze(0) / setHaze(1/55)
        debug: function (on) { dbg.on = on !== false; dbg.last = 0; },
        isNight: function () { return dayAmount() < 0.5; },
        getDay: dayAmount
    };
    window.IllusionSky = skyApi;

    // ── La lampe torche : posee UNE SEULE FOIS dans le couloir, a cote de la porte d'entree (le jeu retient ensuite ou elle est). ──
    //    Change TORCH_SPOT [x, z] si ca tombe sur un meuble. Le sol du couloir est a y = 0.
    const TORCH_SPOT = [1.7, -12.3];
    if (window.Illusion && window.Illusion.whenItems) {
        window.Illusion.whenItems(function (items) { items.placeOnce('dehors-flashlight', 'flashlight', [TORCH_SPOT], { floorY: 0 }); });
    }

    return {
        group: group,
        update: function () {
            // pendant le judas, la camera reste collee a la porte, face au dehors
            if (peeping) { cam.position.set(0, PEEP_Y, PEEP_Z); look(0, 0); }
        },
        isPeeping: function () { return peeping; },
        exitPeep: exitPeep,
        isNight: skyApi.isNight,
        setTime: skyApi.setTime,
        getDoorOpen: function () { return doorOpen; },
        setDoorOpen: setDoorOpen,
        setLocked: function (v) { doorLocked = !!v; },
        isLocked: function () { return doorLocked; },
        onBell: function (f) { bellCb = f; },
        onKnock: function (f) { knockCb = f; }
    };
}

export function buildWorld(scene, ctx) {
    const camera = ctx.camera;
    const renderer = ctx.renderer;

    // ─── Atmosphère : nuit noire, pas de neige ───
    if (ctx.snow) ctx.snow.setEnabled(false);
    if (scene.userData.sky) scene.userData.sky.uDim.value = 0;        // ciel entièrement noir
    if (scene.fog) { scene.fog.color.setRGB(0, 0, 0); scene.fog.density = 0.02; }
    renderer.setClearColor(0x000000);

    // ─── Collisions : le moteur minimal que floor6.js attend (physics.add({x0,x1,z0,z1,active})) ───
    const boxes = [];
    const physics = { add: function (c) { boxes.push(c); return c; } };
    const R = 0.3;                                                     // rayon du joueur

    // ─── La maison ───
    const floor6 = buildFloor6(scene, { camera: camera, canvas: renderer.domElement, physics: physics, level: 6, farWall: false });
    const outside = buildOutside(scene, physics, {
        camera: camera,
        canvas: renderer.domElement,
        locked: true,                                        // porte verrouillee tant que le chat ne l'a pas ouverte (premiere partie)
        wallMaterial: floor6.corridor.wallMaterial,          // le mur de la porte d'entrée a le même papier que le couloir
        setView: function (yaw, pitch) { if (ctx.setView) ctx.setView(yaw, pitch); }
    });

    // Première partie : l'interrupteur est sur la position NORMALE (murs normaux, pas de scare).
    // S'il y a une sauvegarde, applySaveState remet ensuite la dernière position de l'interrupteur.
    floor6.bedroom.setDark(false);
    // PREMIERE PARTIE : on commence DEVANT la porte d'entree (verrouillee), face a la porte (regard vers +z). Il faut sonner : le chat gardien vient ouvrir.
    // (BEDROOM_SPAWN reste exporte, mais n'est plus le depart ; la sauvegarde ecrase cette position si elle existe.)
    camera.position.set(0, 1.7, -14.9);
    if (ctx.setView) ctx.setView(Math.PI, 0);

    // Le chat gardien (engine/guardian-cat.js) : vit dans la maison, ouvre la porte, guide et suit le joueur
    const cat = createGuardianCat({ scene: scene, camera: camera, renderer: renderer, boxes: boxes, outside: outside, floor6: floor6, setView: ctx.setView });
    outside.setLocked(true);
    outside.onBell(cat.onBell);
    outside.onKnock(cat.onKnock);

    // Le fauteuil de la pièce dreamcore prévient par ces événements : assis = pas de collisions
    let seated = false;
    window.addEventListener('bt-sit', function () { seated = true; });
    window.addEventListener('bt-stand', function () { seated = false; });

    function collide() {
        const p = camera.position;
        for (let it = 0; it < 3; it++) {
            for (let i = 0; i < boxes.length; i++) {
                const b = boxes[i];
                let act = b.active;
                if (typeof act === 'function') act = act();
                if (act === false) continue;
                if (b.x1 <= b.x0 || b.z1 <= b.z0) continue;
                const nx = Math.max(b.x0, Math.min(p.x, b.x1));
                const nz = Math.max(b.z0, Math.min(p.z, b.z1));
                const dx = p.x - nx, dz = p.z - nz, d2 = dx * dx + dz * dz;
                if (d2 >= R * R) continue;
                if (d2 > 1e-8) {
                    const d = Math.sqrt(d2);
                    p.x = nx + dx / d * R;
                    p.z = nz + dz / d * R;
                } else {                                               // le centre est DANS la boîte : on sort par le bord le plus proche
                    const l = p.x - b.x0, r = b.x1 - p.x, t = p.z - b.z0, bo = b.z1 - p.z, m = Math.min(l, r, t, bo);
                    if (m === l) p.x = b.x0 - R; else if (m === r) p.x = b.x1 + R;
                    else if (m === t) p.z = b.z0 - R; else p.z = b.z1 + R;
                }
            }
        }
        // filet de sécurité : jamais hors de la maison
        p.x = Math.max(-60, Math.min(60, p.x));
        p.z = Math.max(-60, Math.min(60, p.z));
    }

    return {
        // world_base.html lit ces propriétés : on verrouille les commandes quand on dort ou qu'on est à l'ordinateur
        get controlsLocked() { return !!(floor6.isSleeping() || floor6.isBusy() || outside.isPeeping()); },
        isSleeping: function () { return floor6.isSleeping(); },

        update: function (dt, time) {
            floor6.update(dt, time);
            outside.update(dt, time);
            cat.update(dt, time);
            if (!floor6.isSleeping() && !floor6.isSitting() && !floor6.isBusy() && !seated && !outside.isPeeping()) collide();
        },

        // Sauvegarde : lumière, salle de bain (porte, porte secrète), pièce dreamcore (porte, carton, armoire, fauteuil)
        getSaveState: function () {
            try {
                const BT = window.Illusion || {};
                return {
                    bath: BT.getState ? BT.getState() : null,
                    four: floor6.fourooms.getSaveState(),
                    dark: floor6.bedroom.isDark(),
                    door: outside.getDoorOpen(),
                    cat: cat.getSaveState()
                };
            } catch (e) { return null; }
        },
        applySaveState: function (extra) {
            if (!extra) return;
            try {
                const BT = window.Illusion || {};
                if (extra.bath && BT.setState) BT.setState(extra.bath);
                if (extra.four) floor6.fourooms.applySaveState(extra.four);
                if (typeof extra.dark === 'boolean') floor6.bedroom.setDark(extra.dark);   // la vraie dernière position (avant : toujours true)
                if (typeof extra.door === 'boolean') outside.setDoorOpen(extra.door, true);
                if (extra.cat) cat.applySaveState(extra.cat); else cat.markLegacy();      // ancienne sauvegarde (sans chat) : le joueur est deja entre, la porte reste deverrouillee
            } catch (e) { console.warn('[maison] état non restauré :', e); }
        },

        // Carte : un simple rectangle (la maison)
        getMapData: function () {
            return {
                bounds: { x0: -13, x1: 13, z0: -13, z1: 8 },
                roads: [], lakes: [], pois: [],
                player: { x: camera.position.x, z: camera.position.z, inside: true }
            };
        }
    };
}
// Son de la tele : appelle _tvAudioUpdate a chaque image (volume et filtre « étouffé » donnés par roomAcoustics : plein son dans la chambre, étouffé dehors)
(function tvSoundLoop() {
    let last = performance.now();
    function tick(now) {
        const dt = Math.min(0.1, (now - last) / 1000);
        last = now;
        if (window._tvAudioUpdate) { const ra = window._roomAcoustics || { gain: 1, cut: 20000 }; window._tvAudioUpdate(dt, (window.IllusionDream ? window.IllusionDream.active : false) ? 0 : ra.gain, ra.cut); }
        requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
})();
