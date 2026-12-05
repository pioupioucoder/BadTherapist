import * as THREE from 'three';
import { buildWorld as buildOutside } from './dehors.js';
import { buildCorridor, buildBedroom, buildBathroom, buildFourooms, buildFloor6Shell, FLOOR6_HALF_W, FLOOR6_Z_FRONT, addBedroomColliders, WALL_H, HALF_D, BEDROOM_SPAWN } from './floor6.js?v=2';   // étage 6 : couloir + chambre + salle de bain + fourooms fusionnés
import { buildElevator } from './elevator.js';
import { buildGroundFloor, buildGroundShell } from './rdc.js?v=2';
import { registerBuilding } from './building-feature.js';
import { createWindowView } from './portail.js';
import { buildLiftRoom } from './liftroom.js?v=9';       // ?v=9 : liftroom.js tout en dur, 9 sas (étages 1 à 5 = sas fantômes colorés)
import { buildFloor7, buildFloor7Shell } from './floor7.js?v=2';
import { buildRooftop } from './rooftop.js';
import { createLiveWindows } from './livewindow.js?v=3';
import './dreambedroom.js';   // le rêve (window.BadTherapistDream), appelé quand le joueur s'endort

// ==========================================
// BAD THERAPIST — L'IMMEUBLE HABITÉ (places/apartment.js)
// ==========================================
// C'est le monde par défaut (world_base.html charge ce fichier quand on ne précise pas ?world=).
// Il assemble les lieux et gère ce qui les relie :
//   chambre (bedroom.js) -> couloir (corridor.js) -> salle ascenseur + escalier (liftroom.js, elevator.js) -> hall (rdc.js) -> rue (outside.js)
// + les collisions du joueur, les étages, le son de la télé selon l'endroit, la sauvegarde, la carte.
// La vue par la fenêtre de la chambre est dans windowview.js.

export function buildWorld(scene, opts) {
    const camera = opts.camera;
    const renderer = opts.renderer;
    const canvas = renderer.domElement;
    const snow = opts.snow;

    // La neige tombe dehors (rue, fenêtre, porte vitrée) mais jamais dans les pièces
    // (zones d'exclusion déclarées plus bas). Elle était simplement jamais activée ici.
    if (snow) snow.setEnabled(true);

    // Départ du joueur : dans la chambre
    camera.position.set(BEDROOM_SPAWN.x, BEDROOM_SPAWN.y, BEDROOM_SPAWN.z);

    // ─── FENÊTRE : VUE TEMPS RÉEL SUR L'EXTÉRIEUR (windowview.js) ──
    const windowView = createWindowView({ scene: scene, renderer: renderer, camera: camera, snow: snow });

    // ─── PHYSIQUE : collisions simples (rectangles x/z, par étage) ──
    // level 6 = étage de la chambre / du couloir, level 0 = rez-de-chaussée,
    // sans level = valable partout (cabine d'ascenseur)
    const FLOOR_H = 3.15;
    const FLOOR_NUMBER = 6;                       // numéro de l'étage de la chambre
    const ROOF_FLOOR = 8;                        // dernier étage = le toit avec grillage (rooftop.js)
    const DREAM_FLOOR = 7;                       // étage des trois chambres rêve (floor7.js)
    // Hauteur de chaque étage (0 à 8). Les étages 1 à 5 n'existent pas encore : seuls leur sas (liftroom.js) et l'ascenseur y sont.
    const LEVEL_Y = { 0: -FLOOR_NUMBER * FLOOR_H, 1: -5 * FLOOR_H, 2: -4 * FLOOR_H, 3: -3 * FLOOR_H, 4: -2 * FLOOR_H, 5: -1 * FLOOR_H,
        6: 0, 7: (DREAM_FLOOR - FLOOR_NUMBER) * FLOOR_H, 8: (ROOF_FLOOR - FLOOR_NUMBER) * FLOOR_H };
    const physics = {
        colliders: [],
        level: FLOOR_NUMBER,
        add: function(c) { this.colliders.push(c); return c; }
    };

    // Collisions de la chambre (bedroom.js)
    addBedroomColliders(physics);

    // ─── COULOIR + ASCENSEUR + REZ-DE-CHAUSSÉE ──────────────────────
    // Couloir : seulement 2 portes sur les côtés, face à face (z local 2.5, près de la chambre), + la porte du fond :
    //   gauche = chambre dreamcore (fourooms) | droite = salle de bain | bout du couloir = salle ascenseur + escalier
    const corridor = buildCorridor(scene, { wallH: WALL_H, nearZ: 0, physics: physics, level: 6,
        skipDoors: [2.5], blankDoors: [-7.5, -2.5, 7.5], farGap: true });

    // Salle ascenseur : derrière la porte du bout du couloir, là où était l'ascenseur (x = 0, mur du fond z = -26).
    // La pièce est derrière ce mur ; le hall du RDC est exactement en dessous, l'escalier à côté (à droite).
    const HALL_X = 0;                  // axe de l'ascenseur et du hall
    const CORR_END_Z = -26;            // mur du fond du couloir = mur sud de la salle ascenseur
    const ELEV_Z = CORR_END_Z - 8;     // mur de l'ascenseur (fond de la salle ascenseur, z = -34)
    const STREET_DX = 400;             // la rue est une copie placée à l'écart en x
    const STREET_Z = 8.8;
    const STREET_DOOR_Z = -26 + 11;    // z monde de la porte de l'immeuble côté rue (inchangé)

    const elevator = buildElevator(scene, {
        x: HALL_X,
        z: ELEV_Z,
        camera: camera,
        canvas: canvas,
        physics: physics,
        floorH: FLOOR_H,
        baseFloor: FLOOR_NUMBER,
        levels: { 0: { y: LEVEL_Y[0] }, 1: { y: LEVEL_Y[1] }, 2: { y: LEVEL_Y[2] }, 3: { y: LEVEL_Y[3] }, 4: { y: LEVEL_Y[4] },
                  5: { y: LEVEL_Y[5] }, 6: { y: LEVEL_Y[6] }, 7: { y: LEVEL_Y[7] }, 8: { y: LEVEL_Y[8] } },
        startLevel: 6,
        enabledFloors: [0, 1, 2, 3, 4, 5, 6, 7, 8]    // l'ascenseur s'arrête à tous les étages (1 à 5 : sas fantômes, la sortie reste fermée)
    });
    // L'étage 7 garde ses chambres de 9 m de profondeur ; il commence maintenant à la porte du sas (z = -26), comme le hall de l'étage 6.
    const FLOOR7_DEPTH = 9;
    const lift = buildLiftRoom(scene, {
        camera: camera, canvas: canvas, physics: physics, level: 6,
        wallH: WALL_H, wallMaterial: corridor.wallMaterial,
        x0: HALL_X - 3, x1: HALL_X + 3, z0: ELEV_Z, z1: CORR_END_Z,
        doorX: HALL_X,
        floorH: FLOOR_H, baseFloor: FLOOR_NUMBER, bottomFloor: 0, topFloor: 8,
        roofExit: true,             // l'étage 8 donne sur le toit (rooftop.js)
        openFloors: [DREAM_FLOOR]   // l'étage 7 : vraie porte dans le sas + ascenseur réel (floor7.js)
    });
    // Mur de l'ascenseur : seulement devant la gaine, les côtés mènent aux escaliers
    elevator.addLanding({ level: 6, width: lift.landingWidth, wallH: lift.wallH, wallMaterial: lift.wallMaterial });
    elevator.addLanding({ level: 7, width: lift.landingWidth, wallH: lift.wallH, wallMaterial: lift.wallMaterial });
    elevator.addLanding({ level: 8, width: lift.landingWidth, wallH: lift.wallH, wallMaterial: lift.wallMaterial });
    // Étages 1 à 5 (sas fantômes) : mur de l'ascenseur de la couleur de l'étage
    elevator.addLanding({ level: 1, width: lift.landingWidth, wallH: lift.wallH, wallMaterial: lift.floorWall(1) });
    elevator.addLanding({ level: 2, width: lift.landingWidth, wallH: lift.wallH, wallMaterial: lift.floorWall(2) });
    elevator.addLanding({ level: 3, width: lift.landingWidth, wallH: lift.wallH, wallMaterial: lift.floorWall(3) });
    elevator.addLanding({ level: 4, width: lift.landingWidth, wallH: lift.wallH, wallMaterial: lift.floorWall(4) });
    elevator.addLanding({ level: 5, width: lift.landingWidth, wallH: lift.wallH, wallMaterial: lift.floorWall(5) });

    // Le toit (étage 8) : muret + grillage, casquette d'escalier, porte coupe-feu. Pour changer sa taille : x0 / x1 / zBack / zFront.
    // Le toit couvre maintenant tout le rectangle (26 m de large, de la porte de la casquette jusqu'à z = 8). Le toit vu de la rue (immeuble.js) fait encore 23 m x 9 m : à refaire avec l'extérieur.
    const roof = buildRooftop(scene, {
        camera: camera, canvas: canvas, physics: physics, level: ROOF_FLOOR, y: LEVEL_Y[8],
        x0: HALL_X - FLOOR6_HALF_W, x1: HALL_X + FLOOR6_HALF_W,      // même rectangle que les étages 6, 7 et le RDC (26 m de large)
        zBack: lift.bounds.landingZ,             // le toit commence à la face avant de la casquette (porte) : 9 m de profondeur jusqu'à zFront, comme immeuble.js
        zFront: FLOOR6_Z_FRONT,                  // bord du rectangle (z = 8), comme l'étage 6 : le toit couvre tout le rectangle
        house: { x0: lift.bounds.x0, x1: lift.bounds.x1, zBack: lift.bounds.zBack, zFront: lift.bounds.landingZ, top: lift.bounds.yTop }
    });

    // L'étage 7 : hall + trois chambres « rêve » (rose, bleue, danseuse avec sa boîte à musique), sous le toit : mêmes 23 m x 9 m.
    // La porte du sas est dans liftroom.js (lift.entry) ; les fenêtres sont données à livewindow.js plus bas.
    const floor7 = buildFloor7(scene, {
        camera: camera, canvas: canvas, physics: physics, level: DREAM_FLOOR, y: LEVEL_Y[7],
        cx: HALL_X, halfWidth: 11.5, hallHalf: 3,
        zBack: lift.bounds.landingZ, zFront: lift.bounds.landingZ + FLOOR7_DEPTH, wallH: lift.wallH,
        entry: lift.entry
    });

    // Enveloppe de l'étage 7 : même rectangle que l'étage 6 et le RDC (26 m x 47 m). Les chambres ne changent pas.
    buildFloor7Shell(scene, { y: LEVEL_Y[7], wallH: lift.wallH, cx: HALL_X, halfW: FLOOR6_HALF_W,
        zBack: lift.bounds.zBack, zFront: FLOOR6_Z_FRONT, bounds: floor7.bounds });

    // POUR ÉCHANGER les deux portes : change seulement ce mot ('left' ou 'right', dos à la chambre).
    // La chambre dreamcore prend automatiquement l'autre côté.
    const BATH_SIDE = 'right';
    // Salle de bain
    const bath = buildBathroom(scene, { camera: camera, canvas: canvas, physics: physics, doorX: 2.5, doorZ: -13 + 2.5, level: 6, side: BATH_SIDE });

    // Chambre dreamcore (fourooms.js) : en face de la salle de bain (z local 2.5).
    // legacyIndex 0 : garde la sauvegarde de l'ancienne porte.
    const fourooms = buildFourooms(scene, { camera: camera, canvas: canvas, physics: physics, corridor: corridor, doorIndex: 2, legacyIndex: 0, level: 6, side: BATH_SIDE === 'left' ? 'right' : 'left' });

    // Enveloppe de l'étage 6 : comble les vides autour des pièces pour que l'étage soit UN SEUL rectangle (26 m de large).
    buildFloor6Shell(scene, { wallH: WALL_H, floorH: FLOOR_H, zBack: lift.bounds.zBack, corridorEndZ: CORR_END_Z,
        lowZ: lift.bounds.landingZ + FLOOR7_DEPTH, bathSide: BATH_SIDE, doorZ: -13 + 2.5 });

    // ─── LA RUE (copie réelle de immeuble.js, placée à l'écart) ──────
    // L'entrée de l'immeuble est alignée sur la porte du hall : même z, décalage en x seulement.
    const streetRoot = new THREE.Group();
    streetRoot.position.set(STREET_DX, LEVEL_Y[0], STREET_Z);
    scene.add(streetRoot);
    const street = buildOutside(streetRoot, {
        nightBoost: 1,
        renderer: renderer,          // AJOUT : le lycée (highschool.js) en a besoin
        // Camion : caméra de conduite, commandes, bouton ENTER/EXIT, neige
        driveCamera: camera,
        input: opts.input,
        view: opts.view,
        action: opts.action,
        snow: snow,
        onTeleport: function() { lastX = null; lastZ = null; snapY = true; },
        // La forêt n'est dessinée qu'autour du joueur
        getFocus: function() {
            if (camera.position.x > 100) return { x: camera.position.x - STREET_DX, z: camera.position.z - STREET_Z };
            return { x: 0, z: -24 };
        }
    });
    const streetLights = [];
    streetRoot.traverse(function(o) { if (o.isPointLight && !o.userData.keep) streetLights.push(o); });
    streetLights.forEach(function(l) { l.parent.remove(l); });   // on économise les lumières (sauf celle de la maison de travail)
    // On ne traverse pas la façade (sauf par l'entrée)
    physics.add({ x0: STREET_DX - 12, x1: STREET_DX - 1.4, z0: -24.8, z1: -15.7, level: 0 });
    physics.add({ x0: STREET_DX + 1.4, x1: STREET_DX + 12, z0: -24.8, z1: -15.7, level: 0 });
    // La maison de travail (work.js), sa voiture et sa pile de bois sont solides
    // Les rectangles sont lus EN DIRECT (getters) et non copiés : les portes des bâtiments (places/outils.js) déplacent
    // leur rectangle quand elles s'ouvrent. Avec une copie figée, elles restaient solides même ouvertes.
    street.colliders.forEach(function(c) {
        physics.add({
            get x0() { return STREET_DX + c.x0; }, get x1() { return STREET_DX + c.x1; },
            get z0() { return STREET_Z + c.z0; }, get z1() { return STREET_Z + c.z1; },
            level: 0
        });
    });

    // Capteur de la porte d'entrée : quelqu'un dans le hall OU devant l'immeuble, près de la porte
    let interior = null;     // rempli par registerBuilding (corps des PNJ dans l'immeuble)
    function nearEntrance() {
        if (interior && interior.npcNearDoor()) return true;    // un PNJ s'approche de la porte (hall ou rue)
        if (playerLevel !== 0) return false;
        const px = camera.position.x, pz = camera.position.z;
        if (px > 100) return Math.abs(px - STREET_DX) < 3.2 && Math.abs(pz - STREET_DOOR_Z) < 4.5;
        return Math.abs(px - HALL_X) < 3.2 && Math.abs(pz - rdc.doorZ) < 4.5;
    }

    const rdc = buildGroundFloor(scene, {
        isNear: nearEntrance,
        x: HALL_X, y: LEVEL_Y[0], z: ELEV_Z, physics: physics, level: 0,
        scene: scene, renderer: renderer, camera: camera, canvas: canvas,
        streetOffsetX: STREET_DX - HALL_X,                  // hall -> rue : décalage x
        streetOffsetZ: STREET_DOOR_Z - (ELEV_Z + 11),       // hall -> rue : décalage z
        // Vue à travers la porte vitrée : on masque l'entrée / le corps de l'immeuble
        // (la caméra est "dans" l'immeuble, ils bouchaient la porte) et on dessine la neige
        portalHide: [street.main],
        snow: snow, snowBaseY: LEVEL_Y[0]
    });
    elevator.addLanding({ level: 0, width: lift.landingWidth, wallH: rdc.wallH, wallMaterial: rdc.wallMaterial });
    // Enveloppe du RDC : même rectangle que l'étage 6 (26 m x 47 m). Le hall et la porte ne changent pas.
    buildGroundShell(scene, { y: LEVEL_Y[0], wallH: rdc.wallH, halfW: FLOOR6_HALF_W, zBack: lift.bounds.zBack,
        zFront: FLOOR6_Z_FRONT, hallFrontZ: rdc.doorZ });

    // Lieux, objets et points de passage de l'immeuble pour les PNJ (porte, ascenseur) : tout se déclare dans building-feature.js
    interior = registerBuilding({ rdc: rdc, elevator: elevator, ELEV_Z: ELEV_Z, LEVEL_Y: { 6: LEVEL_Y[6], 0: LEVEL_Y[0], 8: LEVEL_Y[8] }, scene: scene, STREET_DX: STREET_DX, STREET_Z: STREET_Z,
        ELEV_X: HALL_X, HALL_TO_STREET_DX: STREET_DX - HALL_X, HALL_TO_STREET_DZ: STREET_DOOR_Z - (ELEV_Z + 11) });
    elevator.setHold(function(level) { return interior.npcInDoorway(level); });
    // Côté rue : la porte de l'immeuble est fermée tant que la porte automatique n'est pas ouverte
    physics.add({ x0: STREET_DX - 1.4, x1: STREET_DX + 1.4, z0: STREET_DOOR_Z - 1.4, z1: STREET_DOOR_Z - 0.5, level: 0,
        active: function() { return !rdc.door.isOpen(); } });

    // (la neige ne tombe pas dans l'étage 7 non plus : voir plus bas)
    // Zones sans neige : la chambre, le couloir, la gaine d'ascenseur et le hall
    if (snow) {
        snow.excludeBox(-8.6, -0.6, -0.4, 8.6, WALL_H + 0.3, HALF_D + 0.04);                 // chambre
        snow.excludeBox(-2.8, -0.6, CORR_END_Z - 0.1, 2.8, WALL_H + 0.3, 0.4);                // couloir
        snow.excludeBox(HALL_X - 3.1, -0.6, ELEV_Z - 0.1, HALL_X + 3.1, WALL_H + 0.3, CORR_END_Z + 0.1);   // salle ascenseur
        snow.excludeBox(HALL_X - 3.2, LEVEL_Y[0] - 0.3, lift.bounds.zBack - 0.2, HALL_X + 3.2, lift.bounds.yTop + 0.3, lift.bounds.landingZ + 0.1);   // cage d'escalier
        snow.excludeBox(HALL_X - 11.7, LEVEL_Y[7] - 0.3, lift.bounds.landingZ - 0.1, HALL_X + 11.7, LEVEL_Y[7] + lift.wallH + 0.1, lift.bounds.landingZ + FLOOR7_DEPTH + 0.2);   // étage 7
        snow.excludeBox(HALL_X - 1.7, LEVEL_Y[0] - 0.3, ELEV_Z - 3.2, HALL_X + 1.7, 4.4, ELEV_Z + 0.2);   // gaine + cabine
        snow.excludeBox(HALL_X - 3.2, LEVEL_Y[0] - 0.3, ELEV_Z - 0.2, HALL_X + 3.2, LEVEL_Y[0] + 3.6, rdc.doorZ - 0.05);   // hall
    }

    // Fenêtres du hall d'ascenseur et de l'escalier : le vrai dehors (rue), vu depuis l'immeuble
    const liveWindows = createLiveWindows({
        scene: scene, renderer: renderer, camera: camera, windows: lift.windows, centerX: HALL_X,
        halfWidth: 3, facadeHalf: 11.6,       // vitres à 3 m du centre, façades de l'immeuble à 11,5 m (immeuble.js)
        snow: snow, snowBaseY: LEVEL_Y[0],
        offset: { x: STREET_DX - HALL_X, y: 0, z: STREET_DOOR_Z - (ELEV_Z + 11) },
        hide: [street.main]          // on est "dans" l'immeuble : sa carcasse boucherait la vue
    });

    // Fenêtres de l'étage 7 : sur les façades (11,5 m du centre) et sur la rue. Même vue que ci-dessus, avec l'œil placé juste derrière la façade.
    const liveWindows7 = createLiveWindows({
        scene: scene, renderer: renderer, camera: camera, windows: floor7.windows, centerX: HALL_X,
        halfWidth: 11.5, facadeHalf: 11.6,
        snow: snow, snowBaseY: LEVEL_Y[0],
        offset: { x: STREET_DX - HALL_X, y: 0, z: STREET_DOOR_Z - (lift.bounds.landingZ + FLOOR7_DEPTH) },   // façade de l'étage 7 (z = -17) <-> façade de l'immeuble dans la rue
        hide: [street.main]
    });

    let playerLevel = FLOOR_NUMBER;

    // Son de la télé selon l'endroit : plein volume dans la chambre, étouffé et plus faible
    // dans le couloir, très léger dans l'ascenseur (s'il est à l'étage de la chambre), rien ailleurs.
    function tvAudioTarget() {
        if (bedroom.isSleeping()) return { gain: 0, cut: 600 };     // on dort : la télé se tait
        const px = camera.position.x, pz = camera.position.z;
        if (px < 100) {
            if (elevator.isInsideCab(px, pz)) {
                const atBedroomFloor = Math.abs(elevator.getCabY() - LEVEL_Y[FLOOR_NUMBER]) < 1.5;
                return { gain: atBedroomFloor ? 0.12 : 0, cut: 700 };
            }
            if (playerLevel === FLOOR_NUMBER) {
                if (pz >= 0) {                                   // chambre
                    const tv = window._tvPosition || { x: -7, z: 7.2 };
                    const d = Math.hypot(px - tv.x, pz - tv.z);
                    return { gain: 1 - 0.3 * Math.min(1, d / 14), cut: 20000 };
                }
                if (px > HALL_X - 3.2 && px < HALL_X + 3.2 && pz < CORR_END_Z && pz > lift.bounds.zBack) {   // salle ascenseur / escalier (étouffé)
                    return { gain: 0.15, cut: 900 };
                }
                if (pz > CORR_END_Z && Math.abs(px) < 3.2) {     // couloir
                    const t = Math.min(1, -pz / 26);
                    return { gain: 0.5 - 0.25 * t, cut: 1800 - 700 * t };
                }
            }
        }
        return { gain: 0, cut: 600 };
    }
    let wasDriving = false;
    let lastX = null, lastZ = null;
    let smoothY = null;      // hauteur lissée du joueur (collines, escalier)
    let curBaseY = LEVEL_Y[FLOOR_NUMBER];   // hauteur des pieds au sol (sert à trouver la bonne marche)
    let snapY = true;
    const PLAYER_R = 0.3;

    function pushOut(px, pz) {
        for (let it = 0; it < 3; it++) {
            for (let i = 0; i < physics.colliders.length; i++) {
                const c = physics.colliders[i];
                if (c.level !== undefined && c.level !== physics.level) continue;
                // active peut être une fonction (porte dynamique) ou un booléen : on accepte les deux
                const act = c.active;
                if (typeof act === 'function' ? !act() : act === false) continue;
                const cx = Math.max(c.x0, Math.min(c.x1, px));
                const cz = Math.max(c.z0, Math.min(c.z1, pz));
                const dx = px - cx, dz = pz - cz;
                const d2 = dx * dx + dz * dz;
                if (d2 >= PLAYER_R * PLAYER_R) continue;
                if (d2 > 1e-8) {
                    const d = Math.sqrt(d2);
                    const push = PLAYER_R - d;
                    px += dx / d * push;
                    pz += dz / d * push;
                } else {
                    // centre à l'intérieur du rectangle : on sort par le côté le plus proche
                    const l = px - c.x0, r = c.x1 - px, t = pz - c.z0, b = c.z1 - pz;
                    const m = Math.min(l, r, t, b);
                    if (m === l) px = c.x0 - PLAYER_R;
                    else if (m === r) px = c.x1 + PLAYER_R;
                    else if (m === t) pz = c.z0 - PLAYER_R;
                    else pz = c.z1 + PLAYER_R;
                }
            }
        }
        return [px, pz];
    }

    // Collisions + hauteur du joueur (appelé à chaque frame)
    function updatePlayerPhysics(dt) {
        // Assis dans la baignoire : la salle de bain tient la caméra, pas de collisions ni de hauteur d'étage
        if (bath.isSitting()) {
            bath.holdSeat();
            lastX = camera.position.x; lastZ = camera.position.z;
            smoothY = camera.position.y; snapY = false;
            return;
        }
        const x1 = camera.position.x, z1 = camera.position.z;
        if (lastX === null) { lastX = x1; lastZ = z1; }

        const inside = elevator.isInsideCab(x1, z1);
        const moving = elevator.state.moving;
        if (inside && !moving) playerLevel = elevator.state.level;
        physics.level = (inside && moving) ? null : playerLevel;

        // Déplacement en petits pas pour ne jamais traverser un mur
        const dx = x1 - lastX, dz = z1 - lastZ;
        const dist = Math.sqrt(dx * dx + dz * dz);
        const steps = dist > 3 ? 1 : Math.max(1, Math.ceil(dist / 0.1));
        let px = lastX, pz = lastZ;
        for (let i = 0; i < steps; i++) {
            px += dx / steps;
            pz += dz / steps;
            const r = pushOut(px, pz);
            px = r[0]; pz = r[1];
        }
        // Dans la rue : on contourne les troncs et les rochers
        if (playerLevel === 0 && px > 100) {
            const tc = street.collideTrees(px - STREET_DX, pz - STREET_Z, PLAYER_R);
            px = tc[0] + STREET_DX;
            pz = tc[1] + STREET_Z;
        }
        // Porte du hall <-> rue (téléportation à travers la porte)
        if (playerLevel === 0) {
            if (px < 100 && Math.abs(px - HALL_X) < 1.0 && pz > rdc.doorZ + 0.1 && rdc.door.isOpen()) {
                px += STREET_DX - HALL_X;                          // on sort devant l'immeuble
                pz += STREET_DOOR_Z - rdc.doorZ;
                snapY = true;
            } else if (px > 100 && Math.abs(px - STREET_DX) < 1.3 && pz < STREET_DOOR_Z - 0.15 && rdc.door.isOpen()) {
                px -= STREET_DX - HALL_X;                          // on rentre dans le hall
                pz += rdc.doorZ - STREET_DOOR_Z;
                rdc.door.setOpen(true);
                snapY = true;
            }
        }

        camera.position.x = px;
        camera.position.z = pz;
        lastX = px; lastZ = pz;

        // Dans le lycée (escaliers, ascenseur, étages) c'est highschool.js qui fixe la hauteur du joueur : on ne la remet pas au niveau du sol,
        // sinon on retombe en bas à chaque image et on ne peut jamais monter.
        if (playerLevel === 0 && px > 100 && street.schoolControlsHeight && street.schoolControlsHeight()) {
            smoothY = camera.position.y; snapY = true;
            if (snow) snow.setBaseY(camera.position.y - 1.7);
            return;
        }

        // Hauteur : dans la cabine on suit la cabine, sinon on suit l'étage
        const insideNow = elevator.isInsideCab(px, pz);
        const inStreet = playerLevel === 0 && px > 100;
        let baseY;
        let onStairs = false;
        if (insideNow) {
            baseY = elevator.getCabY();
            snapY = true;
        } else if (inStreet) {
            // Dans la rue : on suit le relief (route, collines) avec un lissage
            baseY = LEVEL_Y[0] + street.walkHeight(px - STREET_DX, pz - STREET_Z);
        } else {
            baseY = LEVEL_Y[playerLevel];
            // Cage d'escalier (du RDC à l'étage 8) : la hauteur suit les marches
            let sy = (px < 100) ? lift.stairSurface(px, pz, curBaseY) : null;
            // Dans la cage d'escalier, si aucune marche n'est trouvée on garde la hauteur précédente (jamais de saut vers un autre étage)
            if (sy === null && px < 100 && px > lift.bounds.x0 - 0.05 && px < lift.bounds.x1 + 0.05 && pz > lift.bounds.zBack && pz < lift.bounds.z0 && !(Math.abs(px - HALL_X) < 1.7 && pz > ELEV_Z - 3.25)) sy = curBaseY;
            if (sy !== null) {
                baseY = sy;
                onStairs = true;
                // le niveau de collision bascule en bas / en haut de l'escalier
                // (étage 8 = toit, 7 = chambres rêve, 6 = chambre, 1 à 5 = sas fantômes, 0 = rez-de-chaussée)
                if (sy > LEVEL_Y[8] - 0.2) playerLevel = 8;
                else if (sy > LEVEL_Y[7] - 0.2) playerLevel = 7;
                else if (sy > LEVEL_Y[6] - 0.2) playerLevel = 6;
                else if (sy > LEVEL_Y[5] - 0.2) playerLevel = 5;
                else if (sy > LEVEL_Y[4] - 0.2) playerLevel = 4;
                else if (sy > LEVEL_Y[3] - 0.2) playerLevel = 3;
                else if (sy > LEVEL_Y[2] - 0.2) playerLevel = 2;
                else if (sy > LEVEL_Y[1] - 0.2) playerLevel = 1;
                else playerLevel = 0;
            }
        }
        curBaseY = baseY;
        const targetY = baseY + 1.7;
        if (smoothY === null || snapY || !(inStreet || onStairs)) {
            smoothY = targetY;
            snapY = false;
        } else {
            smoothY += (targetY - smoothY) * Math.min(1, dt * 10);
        }
        camera.position.y = smoothY;

        // La neige tombe depuis le sol sous le joueur
        if (snow) snow.setBaseY((inStreet || onStairs) ? smoothY - 1.7 : LEVEL_Y[playerLevel]);
    }

    // ─── LA CHAMBRE (bedroom.js) ─────────────────────────────────────
    const bedroom = buildBedroom(scene, {
        camera: camera,
        canvas: canvas,
        physics: physics,
        windowView: windowView,
        floorNumber: FLOOR_NUMBER,
        corridorWallMaterial: corridor.wallMaterial,
        // Quand les yeux sont fermés : on entre dans le rêve (places/dreambedroom.js) ; au réveil on revient ici
        onSleep: function() {
            if (window.BadTherapistDream && window.BadTherapistDream.enter) {
                window.BadTherapistDream.enter(function() { bedroom.wakeUp(); });
            } else {
                bedroom.wakeUp();
            }
        }
    });

    // ─── RETOUR ──────────────────────────────────────────────────
    return {
        // On gère nous-mêmes la hauteur (étages, ascenseur, collines de la rue)
        controlsHeight: true,

        // Pendant qu'on s'allonge / dort / se réveille, world_base ne doit plus piloter la caméra
        get controlsLocked() { return bedroom.isSleeping(); },

        // En conduisant, world_base ne déplace plus le joueur à pied
        isDriving() {
            return street.isDriving ? !!street.isDriving() : !!(street.truck && street.truck.isDriving());
        },

        // TÉLÉPORTATION depuis la carte : (x, z) = coordonnées de la CARTE (repère de la rue). Marche pour n'importe quel endroit de la carte,
        // y compris les futurs lieux : rien à ajouter. Renvoie true si le joueur a été déplacé, sinon une phrase qui dit pourquoi pas.
        teleportTo(x, z) {
            if (!isFinite(x) || !isFinite(z)) return 'Invalid place.';
            if (bedroom.isSleeping()) return 'You cannot do that while sleeping.';
            if (street.isDriving && street.isDriving()) return 'You cannot do that while driving.';
            if (street.canTeleport && !street.canTeleport()) return 'You cannot do that inside a vehicle.';
            if (street.work && street.work.interior && street.work.interior.isInside()) return 'You cannot do that inside the house.';
            if (elevator.isInsideCab(camera.position.x, camera.position.z)) return 'You cannot do that inside the elevator.';
            const h = street.walkHeight(x, z);
            if (!(h > -3)) return 'You cannot go there (water or outside the map).';
            playerLevel = 0;                                           // on est dans la rue, au rez-de-chaussée
            camera.position.set(x + STREET_DX, LEVEL_Y[0] + h + 1.7, z + STREET_Z);
            lastX = null; lastZ = null; smoothY = null; snapY = true;
            curBaseY = LEVEL_Y[0] + h;
            return true;
        },

        // Données de la carte (routes, lac, lieux, camion, position du joueur)
        getMapData() {
            const d = street.getMapData();
            const px = camera.position.x, pz = camera.position.z;
            d.player = (px > 100)
                ? { x: px - STREET_DX, z: pz - STREET_Z }
                : { x: 0, z: -24, inside: true };
            return d;
        },

        // Sauvegarde de position : étage + "dans la rue ou non".
        // false = ne pas sauvegarder maintenant (dans la cabine d'ascenseur)
        getSaveState() {
            if (bedroom.isSleeping()) {
                // Pendant le rêve on sauvegarde où on est dans le rêve ; pendant le coucher / le réveil, rien
                const d = window.BadTherapistDream && window.BadTherapistDream.getState();
                return d ? { level: playerLevel, street: false, dream: d, lights: bedroom.isDark() } : false;
            }
            if (elevator.isInsideCab(camera.position.x, camera.position.z)) return false;
            if (street.isDriving ? street.isDriving() : (street.truck && street.truck.isDriving())) return false;
            if (street.work && street.work.interior && street.work.interior.isInside()) return false;
            return { level: playerLevel, street: camera.position.x > 100, lights: bedroom.isDark() };
        },

        applySaveState(extra, pose) {
            const x = camera.position.x;
            if (extra && extra.level !== undefined && extra.level !== null) {
                playerLevel = extra.level;
            } else if (pose && x > 100) {
                playerLevel = 0;                    // ancienne sauvegarde faite dans la rue
            } else {
                playerLevel = FLOOR_NUMBER;
            }
            if (x > 100) playerLevel = 0;
            physics.level = playerLevel;
            lastX = null; lastZ = null;
            snapY = true;
            curBaseY = LEVEL_Y[playerLevel];
            if (playerLevel === 0 && x < 100) rdc.door.setOpen(false);
            // Interrupteur de la chambre : lumière éteinte + inscriptions, comme on l'avait laissé
            if (extra && extra.lights !== undefined) bedroom.setDark(!!extra.lights);
            // Sauvegardé pendant un rêve : on se rendort dans la chambre et on reprend le rêve où on l'avait laissé
            if (extra && extra.dream && window.BadTherapistDream && !bedroom.isSleeping()) {
                bedroom.resumeSleep();
                window.BadTherapistDream.enter(function() { bedroom.wakeUp(); }, extra.dream);
            }
        },

        update(dt, time) {
            bedroom.update(dt, time);
            elevator.update(dt);
            lift.update(dt);
            // Le toit n'est affiché (et animé) que quand on est à l'étage 8
            roof.setActive(playerLevel === ROOF_FLOOR && camera.position.x < 100);
            if (playerLevel === ROOF_FLOOR) roof.update(dt, time);
            // L'étage 7 est affiché quand on y est, ou quand on est dans l'escalier / l'ascenseur (porte ouverte). La musique de la danseuse se règle toute seule.
            {
                const fx = camera.position.x, fz = camera.position.z;
                const nearLift = Math.abs(fx - HALL_X) < 3.4 && fz < CORR_END_Z && fz > lift.bounds.zBack - 0.5;
                floor7.update(dt, time, { active: fx < 100 && (playerLevel === DREAM_FLOOR || nearLift), onFloor: fx < 100 && playerLevel === DREAM_FLOOR });
            }
            if (window._tvAudioUpdate) {
                const ta = tvAudioTarget();
                window._tvAudioUpdate(dt, ta.gain, ta.cut);
            }
            const truck = street.truck;
            const inVehicle = street.isDriving ? street.isDriving() : !!(truck && truck.isDriving());
            if (inVehicle) {
                // Au volant (camion) ou en passager (taxi) : le véhicule déplace la caméra, pas de marche à pied
                if (truck && truck.isDriving()) truck.update(dt, true);
                wasDriving = true;
            } else {
                if (wasDriving) {                       // on vient de descendre du camion
                    wasDriving = false;
                    lastX = null; lastZ = null;
                    snapY = true;
                }
                if (bedroom.isSleeping()) { lastX = null; lastZ = null; snapY = true; }
                else updatePlayerPhysics(dt);
                if (truck) truck.update(dt, playerLevel === 0 && camera.position.x > 100);
            }
            if (window.BadTherapistSociety) BadTherapistSociety.reportPlayer({ level: playerLevel, inCab: elevator.isInsideCab(camera.position.x, camera.position.z), roomZ: camera.position.z, street: camera.position.x > 100 ? { x: camera.position.x - STREET_DX, z: camera.position.z - STREET_Z } : null });
            street.update(dt, time);
            street.setEntrance(rdc.door.amount());
            corridor.update(dt, time);
            bath.update(dt);
            fourooms.update(dt, time);
            rdc.update(dt, time, playerLevel === 0 && camera.position.x < 100);
            // La vue de la fenêtre n'est utile qu'à l'étage de la chambre
            const px = camera.position.x, pz = camera.position.z;
            const inLift = px < 100 && pz < CORR_END_Z;     // la fenêtre de la chambre n'est pas visible d'ici
            if (playerLevel === FLOOR_NUMBER && !inLift && !(elevator.isInsideCab(camera.position.x, camera.position.z) && elevator.state.moving)) {
                windowView.update(dt, time);
            }
            const inFloor7 = playerLevel === DREAM_FLOOR && px < 100 && pz > lift.bounds.landingZ + 0.3;    // dans les chambres : pas besoin des vitres du sas
            if (px < 100 && Math.abs(px - HALL_X) < 3.3 && pz < CORR_END_Z + (lift.door.isAjar() ? 12 : 0) && !inFloor7) {
                liveWindows.update(dt);
            }
            if (inFloor7) liveWindows7.update(dt);
        }
    };
}
