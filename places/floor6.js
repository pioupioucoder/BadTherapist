import { createJournal } from '../objects/journal.js';
import * as THREE from 'three';
import { buildPhone } from '../objects/phone.js';
import { buildTV } from '../objects/tv.js';
import { buildComputer } from '../objects/computer.js';

// ==========================================================================
// BAD THERAPIST — ÉTAGE 6 (places/floor6.js)
// ==========================================================================
// Fusion de : bedroom.js + corridor.js + bathroom.js + fourooms.js
//
// Utilisation (apartment.js) :
//   import { buildFloor6 } from './floor6.js';
//   const floor6 = buildFloor6(scene, { camera, canvas, physics, windowView, level: 6 });
//   ... dans la boucle : floor6.update(dt, time);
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
// BAD THERAPIST — LA CHAMBRE (places/bedroom.js)
// ==========================================
// Uniquement la chambre : murs, lit, télévision, porte, table de chevet, téléphone.
// Ce qui relie la chambre au reste de l'immeuble (couloir, ascenseur, hall, rue, collisions du joueur,
// sauvegarde) est dans apartment.js. La vue par la fenêtre est dans windowview.js.

export const WALL_H = 3.6;
export const ROOM_W = 16;
export const ROOM_D = 16;
export const HALF_D = ROOM_D / 2;

// Départ du joueur : dans la chambre
export const BEDROOM_SPAWN = { x: 0, y: 1.7, z: 6 };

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
    const windowView = o.windowView;
    const FLOOR_NUMBER = o.floorNumber;

    // ─── LUMIÈRES (ambiance morne, sans lampe) ───────────────────────
    const ambient = new THREE.AmbientLight(0x6f747a, 0.10);
    scene.add(ambient);

    // Faible lueur froide qui vient de la fenêtre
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
    floorTex.repeat.set(8, 8);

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
    const mCeil = new THREE.MeshLambertMaterial({ color: 0x8f8b86 });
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
        new THREE.PlaneGeometry(ROOM_W, HALF_D),
        mFloor
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, -0.01, HALF_D / 2);
    floor.receiveShadow = true;
    scene.add(floor);

    // ─── MUR DU FOND : FENÊTRE SUR L'IMMEUBLE ─────────────────────
    (function() {
        const fw = 2.8, fh = 2.0;
        const fz = HALF_D + 0.01;
        const yc = WALL_H / 2;
        const yTop = yc + fh / 2, yBot = yc - fh / 2;

        box(ROOM_W / 2 - fw / 2, WALL_H, 0.05, mWall, -(ROOM_W / 2 + fw / 2) / 2, WALL_H / 2, fz);
        box(ROOM_W / 2 - fw / 2, WALL_H, 0.05, mWall, (ROOM_W / 2 + fw / 2) / 2, WALL_H / 2, fz);
        box(fw, WALL_H - yTop, 0.05, mWall, 0, (yTop + WALL_H) / 2, fz);
        box(fw, yBot, 0.05, mWall, 0, yBot / 2, fz);

        const mGlass2 = new THREE.MeshLambertMaterial({ color: 0x88bbdd, transparent: true, opacity: 0.12, side: THREE.DoubleSide });
        windowView.makePane(fw + 0.02, fh + 0.02, 0, yc, fz + 0.002);
        plane(fw, fh, mGlass2, 0, yc, fz + 0.01);
        const frameMat = new THREE.MeshLambertMaterial({ color: 0x4a3828 });
        [
            [fw + 0.2, 0.06, 0, fh / 2],
            [fw + 0.2, 0.06, 0, -fh / 2],
            [0.06, fh + 0.2, -fw / 2, 0],
            [0.06, fh + 0.2, fw / 2, 0]
        ].forEach(function(opt) {
            box(opt[0], opt[1], 0.05, frameMat, opt[2], yc + opt[3], fz + 0.02);
        });
        box(fw, 0.04, 0.05, frameMat, 0, yc, fz + 0.02);
        box(0.04, fh, 0.05, frameMat, 0, yc, fz + 0.02);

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
        wallPiece(sideW, WALL_H, -(ROOM_W / 2 + doorW / 2) / 2, WALL_H / 2);
        wallPiece(sideW, WALL_H, (ROOM_W / 2 + doorW / 2) / 2, WALL_H / 2);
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

    // Murs latéraux
    plane(HALF_D, WALL_H, mWall, -ROOM_W / 2, WALL_H / 2, HALF_D / 2, 0, Math.PI / 2);
    plane(HALF_D, WALL_H, mWall, ROOM_W / 2, WALL_H / 2, HALF_D / 2, 0, -Math.PI / 2);

    // ─── PLAFOND ─────────────────────────────────────────────────
    plane(ROOM_W, HALF_D, mCeil, 0, WALL_H, HALF_D / 2, Math.PI / 2);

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
            const W = ROOM_W, H = WALL_H;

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
                holes: [[W / 2 - 1.55, 0.7, W / 2 + 1.55, 2.9]],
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
        }

        function applyLook() {
            ambient.intensity = baseAmbient * (1 - 0.85 * eCur);
            windowGlow.intensity = baseGlow * (1 - 0.9 * eCur);
            redGlow.intensity = 0.9 * eCur;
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
            applyLook();
        }

        function update(dt) {
            const target = dark ? 1 : 0;
            if (k !== target) {
                k += Math.sign(target - k) * Math.min(Math.abs(target - k), dt / 0.8);
                eCur = k * k * (3 - 2 * k);
                applyLook();
            }
            if (dark) darkClock += dt;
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

        return { update: update, toggle: toggle, isDark: isDark, setDark: setDark };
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
        wallX: ROOM_W / 2,
        // URL de ton Cloudflare Worker (worker.js), qui garde la clé YouTube secrète. Exemple : 'https://bt-youtube.xxx.workers.dev'
        youtubeProxy: 'https://bt-youtube.kristenanjavidy.workers.dev',
        // Permet à l'ordinateur de noter quand tu dors / éteins la lumière (affiché dans « Recent activity »)
        isSleeping: function() { return bed.isSleeping(); },
        isDark: function() { return scare.isDark(); },
        canUse: function() { return !bed.isSleeping(); }
    });

    return {
        update(dt, time) {
            bed.update(dt, time);
            scare.update(dt);
            nightstand.update(dt, time);
            phone.update(dt, time);
            computer.update(dt, time);
        },
        // Pour apartment.js : bloquer la marche pendant qu'on dort, réveil au retour du rêve
        isSleeping: function() { return bed.isSleeping(); },
        // Vrai quand le joueur est assis a l ordinateur (objects/computer.js)
        isBusy: function() { return computer.isUsing(); },
        wakeUp: function() { bed.wakeUp(); },
        resumeSleep: function() { bed.resumeSleep(); },
        // Interrupteur : état sauvegardé par apartment.js (getSaveState / applySaveState)
        isDark: function() { return scare.isDark(); },
        setDark: function(v) { scare.setDark(v); }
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

    window.BadTherapist = window.BadTherapist || {};
    window.BadTherapist.getJournal = function() { return journal.exportData(); };
    window.BadTherapist.setJournal = function(d) { journal.importData(d); };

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
// BAD THERAPIST — COULOIR (corridor.js)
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
  const HALL_LEN = 26;
  const Z_FAR = -HALL_LEN / 2;
  const Z_NEAR = HALL_LEN / 2;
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
  floorTex.repeat.set(3, 14);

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
  const doorZsAll = { left: [-7.5, 2.5], right: [-2.5, 2.5, 7.5] };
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
    { z: -7.5, facingRight: false, color: 0x8a4a2a },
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
  const framePositions = [
    { z: -7.5 + 5 / 3,  facingRight: false, idx: 1 },
    { z: -7.5 + 10 / 3, facingRight: true,  idx: 2 },
    { z: -2.5 + 5 / 3,  facingRight: false, idx: 3 },
    { z: -2.5 + 10 / 3, facingRight: true,  idx: 4 },
    { z: 2.5 + 5 / 3,   facingRight: false, idx: 5 },
    { z: 2.5 + 10 / 3,  facingRight: true,  idx: 6 }
  ];
  framePositions.forEach(function(f) {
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

  for (let z = -9; z <= 9; z += 9) {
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


// ######################################################################
// PIÈCE DREAMCORE (ex fourooms.js)
// ######################################################################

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
export const FOUR_ROOM_D = 7;   // profondeur de la pièce (u : on s'éloigne de la porte)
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
    const rnd = makeRng(4242 + idx * 77);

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
    floorTex.repeat.set(FOUR_ROOM_D / 2.5, FOUR_ROOM_W / 2.5);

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
    plane(FOUR_ROOM_D, FOUR_ROOM_W, mFloor, FOUR_ROOM_D / 2, -0.01, 0, -Math.PI / 2);
    plane(FOUR_ROOM_D, FOUR_ROOM_W, mCeil, FOUR_ROOM_D / 2, H, 0, Math.PI / 2);
    plane(FOUR_ROOM_W, H, wallMat(FOUR_ROOM_W), FOUR_ROOM_D, H / 2, 0, 0, -Math.PI / 2);                 // fond
    plane(FOUR_ROOM_D, H, wallMat(FOUR_ROOM_D), FOUR_ROOM_D / 2, H / 2, FOUR_ROOM_W / 2, 0, Math.PI);          // côté +v
    plane(FOUR_ROOM_D, H, wallMat(FOUR_ROOM_D), FOUR_ROOM_D / 2, H / 2, -FOUR_ROOM_W / 2, 0, 0);               // côté -v
    // Mur de la porte (vu de l'intérieur) : deux pans + linteau
    const sideLen = FOUR_ROOM_W / 2 - 0.70;
    plane(sideLen, H, wallMat(sideLen), 0.01, H / 2, -(0.70 + sideLen / 2), 0, Math.PI / 2);
    plane(sideLen, H, wallMat(sideLen), 0.01, H / 2, (0.70 + sideLen / 2), 0, Math.PI / 2);
    plane(1.4, H - OPEN_H, wallMat(1.4), 0.01, OPEN_H + (H - OPEN_H) / 2, 0, 0, Math.PI / 2);

    box(0.05, 0.18, FOUR_ROOM_W, mBase, FOUR_ROOM_D - 0.025, 0.09, 0);
    box(FOUR_ROOM_D, 0.18, 0.05, mBase, FOUR_ROOM_D / 2, 0.09, FOUR_ROOM_W / 2 - 0.025);
    box(FOUR_ROOM_D, 0.18, 0.05, mBase, FOUR_ROOM_D / 2, 0.09, -FOUR_ROOM_W / 2 + 0.025);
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
    peel(1.5, H - 0.1, FOUR_ROOM_W / 2 - 0.02, Math.PI, 0.4, 1.2, 0.28);
    peel(5.8, H - 0.1, FOUR_ROOM_W / 2 - 0.02, Math.PI, 0.35, 0.9, 0.22);
    peel(2.6, H - 0.1, -FOUR_ROOM_W / 2 + 0.02, 0, 0.45, 1.4, 0.3);
    peel(0.03, H - 0.1, -2.2, Math.PI / 2, 0.4, 1.0, 0.25);
    peel(0.03, H - 0.1, 2.0, Math.PI / 2, 0.3, 1.3, 0.3);
    peel(FOUR_ROOM_D - 0.03, H - 0.1, 2.7, -Math.PI / 2, 0.4, 0.8, 0.2);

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
    board.position.set(FOUR_ROOM_D - 0.06, 1.85, 0);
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
    const chairRect = rect(1.5, 2.5, 1.7, 2.7);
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
    rect(4.95, 5.45, 0.25, 1.05);          // collision réduite : on peut s'approcher et se pencher au-dessus du carton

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
        try { const it = window.BadTherapist && window.BadTherapist.items; if (it && it.toast) { it.toast(msg); return; } } catch (e) {}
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
            if (p >= 1) { cutT = -1; cutG.visible = false; state.cut = 1; liftT = 0; save(); toast('The tape is cut.'); }
        }
        if (state.cut && liftT < 1) { liftT = Math.min(1, liftT + dt / 0.6); applyCutVisual(); }
        scrapTick(dt);
    }

    // ─── ÉTAT (porte + 2 rabats), mémorisé ───────────────────────
    const SAVE_KEY = 'bt_fourooms_' + idx;
    const useLS = o.useLocalStorage !== false;
    const state = { door: 0, flapA: 0, flapB: 0, ward: 0, cut: 0, seated: 0 };     // cut : 0 = carton scotché, 1 = scotch coupé
    let doorT = 0, fAT = 0, fBT = 0, wT = 0;
    function save() {
        if (!useLS) return;
        try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) {}
    }
    function applySaveState(s) {
        if (!s) return;
        state.door = s.door ? 1 : 0; state.ward = s.ward ? 1 : 0;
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
    rect(0, FOUR_ROOM_D + 0.6, -FOUR_ROOM_W / 2 - 0.6, -FOUR_ROOM_W / 2);
    rect(0, 0.6, -FOUR_ROOM_W / 2 - 0.6, -0.70);
    rect(0, 0.6, 0.70, FOUR_ROOM_W / 2 + 0.6);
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
        const inside = l.u > 0.2 && l.u < FOUR_ROOM_D && Math.abs(l.v) < FOUR_ROOM_W / 2;
        if (kind === 'ward') return inside && Math.hypot(l.u - 5.4, l.v - 2.7) < 3.4;
        if (kind === 'chair') return inside && Math.hypot(l.u - 2.0, l.v - 2.2) < 3.4;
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
                    if (cutT < 0) { clearTimeout(toastT); toastT = setTimeout(function() { toast("It's sealed with tape. I need something sharp."); }, 500); }
                    return;
                }
                if (kind === 'flapA') state.flapA = state.flapA ? 0 : 1; else state.flapB = state.flapB ? 0 : 1;
            }
            else if (kind === 'ward') state.ward = state.ward ? 0 : 1;
            else if (typeof kind === 'string' && kind.indexOf('msg') === 0) { viewer.open(parseInt(kind.slice(3), 10)); return; }
            else return;
            save();
        });
    }

    const _cw = new THREE.Vector3(), _cd = new THREE.Vector3();
    // Coup de cutter (items.js envoie 'bt-attack' { id, damage, origin, dir }) : lame sortie + regard sur le scotch = on le coupe
    window.addEventListener('bt-attack', function(e) {
        const d = e && e.detail;
        if (!d || d.id !== 'cutter' || state.cut || cutT >= 0) return;
        let origin = d.origin, dir = d.dir;
        if (camera && camera.getWorldPosition) {            // position / direction MONDE de la caméra (elle peut être dans un parent)
            camera.getWorldPosition(_cw); camera.getWorldDirection(_cd); origin = _cw; dir = _cd;
        }
        if (!origin || !dir) return;
        if (!aimsAtSeal(origin, dir)) {
            if (sealDist(origin) < 5.5) { clearTimeout(toastT); toast('Get closer and aim at the tape on top of the box.'); }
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
        cutTick(dt);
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

        // La lampe ne s'allume que si la porte est ouverte ou si on est dedans (pas de lueur à travers le mur)
        let inside = false;
        if (camera) {
            const l = camLocal();
            inside = l.u > 0.15 && l.u < FOUR_ROOM_D && Math.abs(l.v) < FOUR_ROOM_W / 2;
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
            return l.u > 0.15 && l.u < FOUR_ROOM_D && Math.abs(l.v) < FOUR_ROOM_W / 2;
        },
        getSaveState: function() { return { door: state.door, flapA: state.flapA, flapB: state.flapB, ward: state.ward, cut: state.cut, seated: state.seated }; },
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

// o = { wallH, floorH, zBack (= lift.bounds.zBack), corridorEndZ (-26), lowZ (z de la façade de l'étage 7, ex. -23),
//       bathSide ('right' | 'left'), doorZ (z monde de la porte salle de bain / dreamcore), color }
export function buildFloor6Shell(scene, o) {
    o = o || {};
    const H = o.wallH || WALL_H;
    const FH = o.floorH || 3.15;
    const HW = FLOOR6_HALF_W;
    const zFront = FLOOR6_Z_FRONT;
    const zBack = o.zBack;
    const zCorrEnd = (o.corridorEndZ === undefined) ? -26 : o.corridorEndZ;
    const lowZ = o.lowZ;                      // en dessous (vers -z) l'étage 7 est au-dessus : on baisse les volumes
    const doorZ = (o.doorZ === undefined) ? -10.5 : o.doorZ;
    const bathS = (o.bathSide === 'left') ? -1 : 1;
    const CORR_HALF = 2.5, LIFT_HALF = 3, BED_HALF = 8, GAP = 0.06;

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

    // un côté du couloir : s = +1 droite, -1 gauche ; room = { depth, z0, z1 } (z0 < z1)
    function side(s, room) {
        function f(a, b, za, zb) { if (s > 0) fill(a, b, za, zb); else fill(-b, -a, za, zb); }
        const xi = CORR_HALF + GAP;
        f(xi, HW, room.z1 + GAP, 0);                                          // entre la chambre et la pièce
        f(CORR_HALF + room.depth + GAP, HW, room.z0 - 0.1, room.z1 + 0.1);    // à côté de la pièce (plus courte que le rectangle)
        f(xi, HW, zCorrEnd, room.z0 - GAP);                                   // entre la pièce et la salle ascenseur
        if (o.fillLiftSides !== false) f(LIFT_HALF + GAP, HW, zBack, zCorrEnd); // flancs de la salle ascenseur + escalier
        f(BED_HALF + GAP, HW, -0.5, zFront);                                  // flanc de la chambre
    }
    const bathRoom = { depth: 10.5, z0: doorZ - 3.25, z1: doorZ + 3.25 };
    const dreamRoom = { depth: FOUR_ROOM_D, z0: doorZ - FOUR_ROOM_W / 2, z1: doorZ + FOUR_ROOM_W / 2 };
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

export function buildFloor6(scene, o) {
    o = o || {};
    const level = (o.level === undefined) ? 6 : o.level;
    const physics = o.physics;

    if (physics) addBedroomColliders(physics);

    const corridor = buildCorridor(scene, {
        wallH: WALL_H, nearZ: 0, physics: physics, level: level,
        skipDoors: [-2.5, -7.5],
        farGap: o.farGap, farWall: o.farWall, blankDoors: o.blankDoors
    });

    const bedroom = buildBedroom(scene, {
        camera: o.camera, canvas: o.canvas, physics: physics,
        windowView: o.windowView, floorNumber: level,
        corridorWallMaterial: corridor.wallMaterial
    });

    const bathroom = buildBathroom(scene, {
        camera: o.camera, canvas: o.canvas, physics: physics,
        doorX: 2.5, doorZ: -15.5, level: level
    });

    const fourooms = buildFourooms(scene, {
        camera: o.camera, canvas: o.canvas, physics: physics,
        corridor: corridor, doorIndex: 0, level: level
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
        },
        // Raccourcis pour la boucle de déplacement du joueur
        isSleeping: function() { return bedroom.isSleeping(); },
        isSitting: function() { return bathroom.isSitting(); },
        holdSeat: function() { bathroom.holdSeat(); },
        isBusy: function() { return bedroom.isBusy(); }
    };
}
