// ==========================================================================================
// engine/items.js — MOTEUR COMMUN DE TOUS LES OBJETS (inventaire, objets au sol, main droite, ramassage, coups)
// ==========================================================================================
// Un seul moteur pour tout le jeu : appartement, chambres, salle de bain, maison d'Evelyn, extérieur...
// Chargé par world_base.html (qui garde la grille d'inventaire, l'argent et la vie).
// ALL TEXT SHOWN IN THE GAME MUST BE IN ENGLISH.
//
// AJOUTER UN OBJET (une seule définition, il marche partout pareil) :
//   Illusion.items.define('mon_objet', {
//     name, desc, icon: '<svg…>',          // icône de l'inventaire (doit ressembler au vrai modèle 3D)
//     model: () => THREE.Object3D,         // modèle 3D posé par terre
//     ground: true, rest: 0.02,            // posé par terre (ne flotte pas, retombe quand on le jette) ; sinon il flotte et brille
//     click: true,                         // on le prend en CLIQUANT dessus (sinon : ramassage en s'approchant) ; s'il a « hold », il apparaît TOUT DE SUITE dans la main droite (et remplace l'objet tenu)
//     glow: 0xff9fc0 | false,              // couleur du halo ; false = aucun halo
//     stack: 8,                            // max par case
//     damage: 12,                          // dégâts d'un coup (événement window 'bt-attack')
//     magazine: { ammo: 'id_des_balles', size: 6 },   // arme à chargeur : on glisse les balles sur l'arme dans l'inventaire
//     hold: { model, pos, rot, scale, reticle (rond de visée au centre), click (remplace le coup), silent, onUnequip, update(model, dt, t), swing: [{t, p:[x,y,z], r:[x,y,z]}…], swingTime, hitAt },
//                                          // tenable dans la main droite (bouton Hold) ; swing = mouvement du coup (offsets en clés)
//     use: () => true|false                // bouton d'action de l'inventaire (useLabel = son texte)
//   })
// POSER DES OBJETS DANS UN LIEU (une seule fois, le jeu retient ensuite où ils sont : ramassés, jetés, déplacés) :
//   Illusion.whenItems(function (items) {
//     items.placeOnce('bathroom-cutters', 'cutter', [[x, z], [x, z]], { floorY: 0 });
//   });
// API : items.add / remove / count / has / list / drop / spawnAt(id, n, x, z, floorY) / placeOnce / clearDrops(id) / hold(id) / use(id)
// Sauvegarde : bt_player_state.misc (Illusion.store), donc dans ton export / import JSON.
// ==========================================================================================
import * as THREE from 'three';

export const setupItems = (function () {
const CAN_LITERS = (window.IllusionVehicles && window.IllusionVehicles.canLiters) || 20;   // contenu d'un bidon (défini dans objects/vehicle.js)
const SLOTS = 12;                      // cases de l'inventaire (même nombre que dans world_base.html)
const POUR_MIN_FREE = 6;               // le bidon ne se vide que s'il reste au moins 6 L de place dans le réservoir
const PICKUP_R = 1.35, PICKUP_DELAY = 1.1, HOVER = 0.38, DROP_FWD = 1.5, GROUND_PICKUP_R = 0.95;

const VEHICLE_NAMES = { truck: 'truck', taxi: 'taxi', bus: 'bus', police: 'police car' };

// ----- icônes (SVG) -----
function svgCan(full) {
    const body = full ? '#c0281c' : '#5c6168', edge = full ? '#6e130d' : '#2b2e33', cap = full ? '#f0c43a' : '#9aa1a8';
    const fuel = full ? '<rect x="17" y="30" width="22" height="3" rx="1.5" fill="#ffb35a" opacity=".85"/>' : '<path d="M20 32 L36 44 M36 32 L20 44" stroke="#9aa1a8" stroke-width="2.4" stroke-linecap="round" opacity=".7"/>';
    return '<svg viewBox="0 0 56 56"><path d="M12 18 h24 l6 6 v26 a3 3 0 0 1 -3 3 h-27 a3 3 0 0 1 -3 -3 z" fill="' + body + '" stroke="' + edge + '" stroke-width="2.2" stroke-linejoin="round"/>' +
        '<path d="M16 18 v-5 a3 3 0 0 1 3 -3 h10 a3 3 0 0 1 3 3 v5" fill="none" stroke="' + edge + '" stroke-width="2.6" stroke-linecap="round"/>' +
        '<rect x="35" y="9" width="7" height="9" rx="1.5" fill="' + cap + '" stroke="' + edge + '" stroke-width="1.6"/>' + fuel +
        '<path d="M16 26 v20" stroke="#fff" stroke-opacity=".18" stroke-width="3" stroke-linecap="round"/></svg>';
}
const SVG_UNKNOWN = '<svg viewBox="0 0 56 56"><rect x="12" y="12" width="32" height="32" rx="5" fill="#3a3338" stroke="#625047" stroke-width="2"/><text x="28" y="35" text-anchor="middle" font-family="monospace" font-size="20" fill="#d9c5b5">?</text></svg>';

function svgCutter() {                              // vue de dessus du vrai modèle 3D (mêmes proportions que cutterModel)
    const st = 'stroke-linejoin="round" stroke-linecap="round"';
    return '<svg viewBox="0 0 56 56"><g transform="translate(28 28) rotate(-36) scale(168) translate(-0.06 0)">' +
        // lame (grand trapèze à pointe) + crans de découpe
        '<path d="M0.065 -0.014 L0.185 -0.014 L0.23 0.014 L0.065 0.014 z" fill="#eef2f5" stroke="#6b7480" stroke-width="0.0085" ' + st + '/>' +
        '<path d="M0.113 -0.012 L0.103 0.012 M0.153 -0.012 L0.143 0.012 M0.193 -0.012 L0.183 0.012" stroke="#6b7480" stroke-width="0.004" fill="none"/>' +
        // corps rose à nez effilé
        '<path d="M-0.09 -0.03 L0.06 -0.03 L0.11 -0.019 L0.11 0.019 L0.06 0.03 L-0.09 0.03 Q-0.11 0.03 -0.11 0.01 L-0.11 -0.01 Q-0.11 -0.03 -0.09 -0.03 z" fill="#f7a8c4" stroke="#a8566f" stroke-width="0.0085" ' + st + '/>' +
        '<rect x="0.098" y="-0.017" width="0.014" height="0.034" fill="#3a2a30"/>' +
        // rainure + glissière
        '<rect x="-0.015" y="-0.006" width="0.1" height="0.012" rx="0.006" fill="#4a2a35"/>' +
        '<rect x="0.057" y="-0.01" width="0.026" height="0.02" rx="0.005" fill="#eef2f5" stroke="#6b7480" stroke-width="0.004"/>' +
        // visage
        '<circle cx="-0.073" cy="-0.003" r="0.0042" fill="#4a2a35"/><circle cx="-0.043" cy="-0.003" r="0.0042" fill="#4a2a35"/>' +
        '<ellipse cx="-0.085" cy="0.007" rx="0.0055" ry="0.003" fill="#ff7fa6" opacity=".85"/><ellipse cx="-0.031" cy="0.007" rx="0.0055" ry="0.003" fill="#ff7fa6" opacity=".85"/>' +
        '<path d="M-0.065 0.006 Q-0.058 0.013 -0.051 0.006" fill="none" stroke="#4a2a35" stroke-width="0.0033" ' + st + '/>' +
        '</g></svg>';
}

// ----- modèles 3D -----
function hammerCore() {                           // vrai marteau de menuisier, à la verticale : manche vers le haut (y), tête perpendiculaire (axe z), panne fendue d'un côté
    const g = new THREE.Group();
    const wood = new THREE.MeshLambertMaterial({ color: 0x8a5a30, emissive: 0x1a0e05 });
    const grip = new THREE.MeshLambertMaterial({ color: 0x2a1c18, emissive: 0x0b0706 });
    const steel = new THREE.MeshStandardMaterial({ color: 0x848b94, metalness: 0.65, roughness: 0.35, emissive: 0x14171b });
    const face = new THREE.MeshStandardMaterial({ color: 0xb4bbc3, metalness: 0.7, roughness: 0.25, emissive: 0x1a1d21 });
    const dark = new THREE.MeshLambertMaterial({ color: 0x15171a });
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.017, 0.3, 10), wood); handle.position.y = 0.1; g.add(handle);
    const gp = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.12, 10), grip); gp.position.y = -0.03; g.add(gp);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), grip); cap.position.y = -0.09; g.add(cap);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.056, 0.06), steel); neck.position.set(0, 0.275, 0); g.add(neck);   // oeil (là où le manche entre)
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.046, 14), steel); ring.rotation.x = Math.PI / 2; ring.position.set(0, 0.275, 0.065); g.add(ring);   // corps de la tête
    const strike = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.028, 0.022, 14), face); strike.rotation.x = Math.PI / 2; strike.position.set(0, 0.275, 0.1); g.add(strike);  // face de frappe (évasée)
    for (let k = 0; k < 3; k++) {                                              // la panne : crochet courbe qui descend, de l'autre côté
        const s = new THREE.Mesh(new THREE.BoxGeometry(0.036 - k * 0.006, 0.034 - k * 0.006, 0.05), steel);
        s.position.set(0, 0.275 - k * k * 0.011 - k * 0.004, -0.06 - k * 0.042);
        s.rotation.x = -k * 0.3;
        g.add(s);
    }
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.04, 0.085), dark); slot.position.set(0, 0.262, -0.115); slot.rotation.x = -0.45; g.add(slot);   // fente de la panne
    return g;
}
function hammerModel() {                          // posé au sol : couché (manche le long de x)
    const g = new THREE.Group();
    const core = hammerCore(); core.rotation.z = -Math.PI / 2; core.position.x = -0.1;
    g.add(core);
    return g;
}
function hammerHeld() { return hammerCore(); }    // tenu en main : debout
const SVG_HAMMER = '<svg viewBox="0 0 56 56"><g transform="rotate(38 28 28)"><rect x="25" y="14" width="6" height="36" rx="2.5" fill="#8a5a30" stroke="#3a2412" stroke-width="1.5"/><rect x="25" y="43" width="6" height="8" rx="3" fill="#2a1c18"/><rect x="14" y="7" width="27" height="11" rx="2" fill="#8a9099" stroke="#4a5058" stroke-width="1.5"/><path d="M14 9 Q5 11 4 21 Q9 15 15 16Z" fill="#8a9099" stroke="#4a5058" stroke-width="1.5"/></g></svg>';

// ---------- revolver + balles + boîte de balles ----------
const AMMO_MAX = 150;                              // balles max dans l'inventaire (une seule case)
const BOX_BULLETS = 50;                            // UNE BOÎTE DE BALLES = 50 BALLES
const SVG_PISTOL = '<svg viewBox="0 0 56 56"><g stroke="#15171a" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"><rect x="26" y="14" width="26" height="6" rx="1.5" fill="#7b828b"/><rect x="26" y="20" width="22" height="3" rx="1" fill="#4a4f57"/><rect x="48.5" y="10.5" width="2.6" height="4" fill="#ff6a3c"/><rect x="11" y="11" width="16" height="4" rx="1" fill="#59606a"/><rect x="11" y="7.5" width="2.5" height="4" fill="#15171a"/><path d="M8 22 L15 22 L15 30 L8 30Z" fill="#4a4f57"/><rect x="15" y="13" width="3" height="19" rx="1" fill="#59606a"/><rect x="26" y="13" width="3" height="19" rx="1" fill="#59606a"/><rect x="18" y="15" width="8" height="4" fill="#c9962f"/><rect x="18" y="20.5" width="8" height="4" fill="#c9962f"/><rect x="18" y="26" width="8" height="4" fill="#c9962f"/><path d="M8 29 L17 29 L12 50 Q11 52 8 51 L3 49 Q3 47 4 45Z" fill="#6b4426"/><path d="M17 34 Q23 42 29 34" fill="none"/></g></svg>';
const SVG_AMMO = '<svg viewBox="0 0 56 56"><g stroke="#4a3412" stroke-width="1.3"><rect x="12" y="24" width="10" height="24" rx="2" fill="#c9962f"/><path d="M12 24 Q17 10 22 24Z" fill="#b8bcc2" stroke="#4a4f57"/><rect x="24" y="24" width="10" height="24" rx="2" fill="#c9962f"/><path d="M24 24 Q29 10 34 24Z" fill="#b8bcc2" stroke="#4a4f57"/><rect x="36" y="24" width="10" height="24" rx="2" fill="#c9962f"/><path d="M36 24 Q41 10 46 24Z" fill="#b8bcc2" stroke="#4a4f57"/></g></svg>';
const SVG_AMMO_BOX = '<svg viewBox="0 0 56 56"><g stroke="#2a1410" stroke-width="1.4" stroke-linejoin="round"><path d="M8 20 L28 12 L48 20 L28 28Z" fill="#b04a34"/><path d="M8 20 L28 28 L28 48 L8 40Z" fill="#7a2c22"/><path d="M28 28 L48 20 L48 40 L28 48Z" fill="#62241b"/><path d="M32 33 L44 28.5 L44 36 L32 40.5Z" fill="#e8d9b0" stroke="none"/><circle cx="22" cy="20" r="2" fill="#c9962f" stroke="none"/><circle cx="28" cy="18" r="2" fill="#c9962f" stroke="none"/><circle cx="34" cy="20" r="2" fill="#c9962f" stroke="none"/></g></svg>';
function revolverCore() {                          // canon vers +x, crosse vers le bas (-y) ; origine = centre du barillet
    const g = new THREE.Group();
    const steel = new THREE.MeshStandardMaterial({ color: 0x5b616a, roughness: 0.45, metalness: 0.35, emissive: 0x101214, emissiveIntensity: 0.9 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x25282c, roughness: 0.6, metalness: 0.3, emissive: 0x08090a });
    const black = new THREE.MeshStandardMaterial({ color: 0x0a0a0b, roughness: 0.9 });
    const wood = new THREE.MeshStandardMaterial({ color: 0x6b4426, roughness: 0.8, emissive: 0x160d06 });
    const brass = new THREE.MeshStandardMaterial({ color: 0xc9962f, roughness: 0.35, metalness: 0.6, emissive: 0x2a1c05, emissiveIntensity: 0.9 });
    const lead = new THREE.MeshStandardMaterial({ color: 0xb8bcc2, roughness: 0.4, metalness: 0.5, emissive: 0x101112 });
    const sightDot = new THREE.MeshBasicMaterial({ color: 0xff6a3c });
    function box(w, h, d, mat, x, y, z, parent) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); (parent || g).add(m); return m; }
    function cyl(r, len, mat, x, y, z, parent) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 12), mat); m.rotation.z = Math.PI / 2; m.position.set(x, y, z); (parent || g).add(m); return m; }

    // barillet « squelette » : deux plaques + 6 chambres avec leurs balles bien visibles ; il tourne à chaque tir
    const cylG = new THREE.Group(); cylG.position.set(0, 0.009, 0); g.add(cylG);
    cyl(0.013, 0.05, dark, 0, 0, 0, cylG);
    cyl(0.034, 0.006, steel, 0.022, 0, 0, cylG);
    cyl(0.034, 0.006, steel, -0.022, 0, 0, cylG);
    const bullets = [];
    for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3, y = 0.021 * Math.cos(a), z = 0.021 * Math.sin(a);
        cyl(0.0098, 0.0004, black, -0.0252, y, z, cylG);                 // trou de la chambre (vide = noir)
        const b = new THREE.Group(); b.position.set(0, y, z); cylG.add(b);
        cyl(0.0085, 0.048, brass, -0.0025, 0, 0, b);                     // douille en laiton
        cyl(0.0032, 0.0006, dark, -0.0268, 0, 0, b);                     // amorce
        cyl(0.0072, 0.007, lead, 0.025, 0, 0, b);                        // pointe en plomb
        bullets.push(b);
    }
    // canon, rail, tige d'éjection
    cyl(0.011, 0.17, steel, 0.11, 0.03, 0);
    box(0.15, 0.006, 0.01, steel, 0.115, 0.0435, 0);
    cyl(0.006, 0.1, dark, 0.075, 0.009, 0);
    // carcasse : pont du dessus + deux joues, le milieu reste ouvert pour voir l'arrière du barillet
    box(0.1, 0.008, 0.026, steel, -0.005, 0.0485, 0);
    box(0.05, 0.038, 0.026, steel, -0.052, -0.012, 0);
    box(0.05, 0.05, 0.004, steel, -0.052, 0.022, 0.013);
    box(0.05, 0.05, 0.004, steel, -0.052, 0.022, -0.013);
    // VISEUR : guidon orange devant, hausse en U derrière
    box(0.006, 0.012, 0.004, dark, 0.178, 0.0525, 0);
    box(0.0065, 0.0035, 0.0045, sightDot, 0.178, 0.0585, 0);
    box(0.008, 0.008, 0.006, dark, -0.05, 0.0562, 0.0075);
    box(0.008, 0.008, 0.006, dark, -0.05, 0.0562, -0.0075);
    // chien (armé au repos, il tombe au tir)
    const hammer = new THREE.Group(); hammer.position.set(-0.062, 0.04, 0); g.add(hammer);
    box(0.008, 0.02, 0.008, dark, -0.002, 0.008, 0, hammer);
    box(0.014, 0.005, 0.008, dark, -0.007, 0.018, 0, hammer);
    hammer.rotation.z = 0.55;
    // pontet, détente, crosse en bois
    const guard = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0035, 6, 14, Math.PI), dark); guard.position.set(-0.035, -0.03, 0); guard.rotation.z = Math.PI; g.add(guard);
    box(0.005, 0.015, 0.006, dark, -0.04, -0.032, 0);
    box(0.045, 0.12, 0.032, wood, -0.085, -0.058, 0).rotation.z = -0.3;
    box(0.05, 0.01, 0.034, dark, -0.1027, -0.1155, 0).rotation.z = -0.3;
    // flamme de bouche (visible une fraction de seconde au tir)
    const flash = new THREE.Group(); flash.position.set(0.2, 0.03, 0); flash.visible = false; g.add(flash);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.09, 10), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    cone.rotation.z = -Math.PI / 2; cone.position.x = 0.045; flash.add(cone);
    flash.add(new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff4d0, depthWrite: false, fog: false })));

    g.userData = { cyl: cylG, bullets: bullets, hammer: hammer, flash: flash, idx: 0, cur: 0, fireT: 9,
        dry: false,
        onFire: function () { this.idx++; this.fireT = 0; this.dry = false; },
        onDry: function () { this.idx++; this.fireT = 0; this.dry = true; } };
    return g;
}
function revolverModel() {                         // posé au sol : couché sur le côté
    const g = new THREE.Group();
    const core = revolverCore(); core.rotation.x = Math.PI / 2; core.position.x = -0.03;
    g.add(core);
    return g;
}
function ammoModel() {                            // 3 douilles couchées
    const g = new THREE.Group();
    const brass = new THREE.MeshStandardMaterial({ color: 0xc9962f, roughness: 0.35, metalness: 0.7, emissive: 0x2a1c05, emissiveIntensity: 0.9 });
    const lead = new THREE.MeshStandardMaterial({ color: 0xb8bcc2, roughness: 0.4, metalness: 0.6, emissive: 0x101112 });
    [-0.026, 0, 0.026].forEach(function (z, i) {
        const c = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.034, 10), brass); c.rotation.z = Math.PI / 2; c.position.set(0, 0.009, z); g.add(c);
        const t = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.009, 0.014, 10), lead); t.rotation.z = -Math.PI / 2; t.position.set(0.024, 0.009, z); g.add(t);
    });
    return g;
}
function ammoBoxModel() {                         // boîte en carton rouge (mate, pas brillante) avec une étiquette
    const g = new THREE.Group();
    const card = new THREE.MeshStandardMaterial({ color: 0x7a2c22, roughness: 0.9, emissive: 0x1a0a07 });
    const lid = new THREE.MeshStandardMaterial({ color: 0x9a3b2c, roughness: 0.9, emissive: 0x1a0a07 });
    const label = new THREE.MeshStandardMaterial({ color: 0xe8d9b0, roughness: 0.95, emissive: 0x2a2418 });
    const brass = new THREE.MeshStandardMaterial({ color: 0xc9962f, roughness: 0.5, metalness: 0.4, emissive: 0x2a1c05 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.045, 0.07), card); g.add(body);
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.114, 0.012, 0.074), lid); top.position.y = 0.0245; g.add(top);
    const lab = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.0015, 0.03), label); lab.position.set(-0.012, 0.0307, 0); g.add(lab);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.0125, 0.0745), brass); band.position.set(0.038, 0.0245, 0); g.add(band);
    return g;
}

const SVG_FLASHLIGHT = '<svg viewBox="0 0 56 56"><g transform="rotate(-35 28 28)" stroke="#15171a" stroke-width="1.3" stroke-linejoin="round"><rect x="8" y="22" width="26" height="12" rx="3" fill="#3a4047"/><rect x="5" y="23.5" width="5" height="9" rx="2" fill="#6a7079"/><path d="M34 20 L46 17 L46 39 L34 36Z" fill="#8a9099"/><rect x="45" y="17" width="3" height="22" rx="1.5" fill="#fff1c0"/><rect x="16" y="19" width="8" height="3.5" rx="1" fill="#e08a2a"/></g></svg>';
function flashlightCore() {                       // axe vers +x, lentille vers +x ; origine = milieu du corps
    const g = new THREE.Group();
    const body = new THREE.MeshStandardMaterial({ color: 0x2f343a, roughness: 0.7, metalness: 0.2, emissive: 0x0a0b0d });
    const metal = new THREE.MeshStandardMaterial({ color: 0x8c939c, roughness: 0.45, metalness: 0.4, emissive: 0x16181a });
    const rubber = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.9, emissive: 0x050506 });
    const orange = new THREE.MeshStandardMaterial({ color: 0xe08a2a, roughness: 0.6, emissive: 0x2a1604 });
    const lensMat = new THREE.MeshStandardMaterial({ color: 0xcfe6ee, roughness: 0.15, metalness: 0.1, emissive: 0x0a1418, emissiveIntensity: 1 });
    function cyl(rFront, rBack, len, mat, x) { const m = new THREE.Mesh(new THREE.CylinderGeometry(rFront, rBack, len, 16), mat); m.rotation.z = -Math.PI / 2; m.position.x = x; g.add(m); return m; }
    cyl(0.018, 0.018, 0.12, body, -0.03);                      // corps
    [-0.07, -0.055, -0.04].forEach(function (x) { cyl(0.0195, 0.0195, 0.006, rubber, x); });   // anneaux antidérapants
    cyl(0.031, 0.021, 0.05, metal, 0.055);                     // tête évasée
    cyl(0.0325, 0.0325, 0.006, metal, 0.083);                  // rebord
    cyl(0.019, 0.017, 0.012, metal, -0.096);                   // bouchon arrière
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.027, 20), lensMat); lens.rotation.y = Math.PI / 2; lens.position.x = 0.0865; g.add(lens);
    const sw = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.008, 0.014), orange); sw.position.set(-0.035, 0.0205, 0); g.add(sw);
    g.userData = { lensMat: lensMat };
    return g;
}
function flashlightModel() { return flashlightCore(); }   // posée au sol : elle est déjà couchée (axe horizontal)

function canModel(full) {
    const g = new THREE.Group();
    const body = new THREE.MeshStandardMaterial({ color: full ? 0xc0281c : 0x5c6168, roughness: 0.55, metalness: 0.25, emissive: full ? 0x3a0805 : 0x0e1012, emissiveIntensity: 0.9 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x23262a, roughness: 0.7 });
    const cap = new THREE.MeshStandardMaterial({ color: full ? 0xf0c43a : 0x9aa1a8, roughness: 0.4, metalness: 0.5, emissive: full ? 0x3a2c05 : 0x000000 });
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.38, 0.14), body); g.add(b);
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.05), dark); h.position.set(-0.03, 0.22, 0); g.add(h);
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.08, 8), cap); sp.position.set(0.09, 0.22, 0); g.add(sp);
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.03, 0.15), dark); rib.position.y = 0.04; g.add(rib);
    return g;
}
let _faceTex = null;
function cutterFaceTexture() {                      // petit visage kawaii sur le dessus du cutter
    if (_faceTex) return _faceTex;
    const c = document.createElement('canvas'); c.width = 128; c.height = 64;
    const k = c.getContext('2d');
    k.fillStyle = '#4a2a35';
    k.beginPath(); k.arc(36, 28, 5, 0, 6.283); k.arc(92, 28, 5, 0, 6.283); k.fill();
    k.fillStyle = 'rgba(255,255,255,.9)';
    k.beginPath(); k.arc(38, 26, 1.8, 0, 6.283); k.arc(94, 26, 1.8, 0, 6.283); k.fill();
    k.fillStyle = 'rgba(255,110,150,.8)';
    k.beginPath(); k.ellipse(20, 42, 10, 5, 0, 0, 6.283); k.ellipse(108, 42, 10, 5, 0, 0, 6.283); k.fill();
    k.strokeStyle = '#4a2a35'; k.lineWidth = 4; k.lineCap = 'round';
    k.beginPath(); k.moveTo(54, 40); k.quadraticCurveTo(64, 52, 74, 40); k.stroke();
    _faceTex = new THREE.CanvasTexture(c);
    return _faceTex;
}
// Cutter mignon (vrai cutter de papeterie) : corps rose avec un visage, GRANDE lame argentée bien visible qui sort du nez.
// Axe x = longueur (la lame sort vers +x), y = haut. Taille ~ 22 cm + lame. userData.open 0..1 = lame rentrée / sortie.
function cutterModel(openInit) {
    const g = new THREE.Group();
    const T = 0.032;
    const sh = new THREE.Shape();
    sh.moveTo(-0.09, -0.03); sh.lineTo(0.06, -0.03); sh.lineTo(0.11, -0.019); sh.lineTo(0.11, 0.019); sh.lineTo(0.06, 0.03);
    sh.lineTo(-0.09, 0.03); sh.quadraticCurveTo(-0.11, 0.03, -0.11, 0.01); sh.lineTo(-0.11, -0.01); sh.quadraticCurveTo(-0.11, -0.03, -0.09, -0.03);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: T - 0.008, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: 8 });
    geo.rotateX(-Math.PI / 2); geo.translate(0, -(T - 0.008) / 2, 0);
    g.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: 0xf7a8c4, emissive: 0x4a2030 })));
    // nez foncé (la fente d'où sort la lame)
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.012, 0.034), new THREE.MeshLambertMaterial({ color: 0x3a2a30 }));
    nose.position.set(0.105, 0, 0); g.add(nose);
    const steel = new THREE.MeshStandardMaterial({ color: 0xeef2f5, roughness: 0.2, metalness: 0.7, emissive: 0x3a3e44 });
    // lame : grand trapèze à pointe, avec ses crans de découpe
    const blade = new THREE.Group();
    const bs = new THREE.Shape();
    bs.moveTo(0, -0.014); bs.lineTo(0.12, -0.014); bs.lineTo(0.165, 0.014); bs.lineTo(0, 0.014); bs.lineTo(0, -0.014);
    const bgeo = new THREE.ExtrudeGeometry(bs, { depth: 0.003, bevelEnabled: false });
    bgeo.rotateX(-Math.PI / 2); bgeo.translate(0, -0.0015, 0);
    blade.add(new THREE.Mesh(bgeo, steel));
    const notchMat = new THREE.MeshBasicMaterial({ color: 0x6b7480 });
    [0.045, 0.085, 0.125].forEach(function (nx) {
        const n = new THREE.Mesh(new THREE.BoxGeometry(0.0025, 0.0012, 0.028), notchMat);
        n.position.set(nx, 0.002, 0); n.rotation.y = 0.55; blade.add(n);
    });
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.0014, 0.003), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    edge.position.set(0.075, 0.002, -0.0125); blade.add(edge);
    g.add(blade);
    // rainure + glissière sur le dessus
    const groove = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.002, 0.012), new THREE.MeshBasicMaterial({ color: 0x4a2a35 }));
    groove.position.set(0.035, T / 2 + 0.0015, 0); g.add(groove);
    const slider = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.008, 0.02), steel);
    slider.position.set(0.0, T / 2 + 0.004, 0); g.add(slider);
    // visage kawaii
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.036), new THREE.MeshBasicMaterial({ map: cutterFaceTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    face.rotation.x = -Math.PI / 2; face.position.set(-0.058, T / 2 + 0.0045, 0); g.add(face);
    const o = openInit === undefined ? 1 : openInit;
    g.userData = { blade: blade, slider: slider, open: o, openTarget: o, bladeClosedX: -0.05, bladeOpenX: 0.065, sliderClosedX: 0.0, sliderOpenX: 0.07 };
    blade.position.x = -0.05 + o * 0.115; slider.position.x = o * 0.07;
    return g;
}

function boxModel(color) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.26), new THREE.MeshStandardMaterial({ color: color || 0x8a6a3a, roughness: 0.8, emissive: 0x201408 })));
    return g;
}
let _haloTex = null;
function haloTexture() {
    if (_haloTex) return _haloTex;
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const k = c.getContext('2d'), gr = k.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    k.fillStyle = gr; k.fillRect(0, 0, 64, 64);
    _haloTex = new THREE.CanvasTexture(c);
    return _haloTex;
}

const ITEMS_CSS = '.inventory-slot{position:relative;cursor:pointer;overflow:hidden;-webkit-tap-highlight-color:transparent;touch-action:none;user-select:none;-webkit-user-select:none}' +
    '.inventory-slot.bt-drop{border-color:#7ee08a;background:rgba(126,224,138,0.14)}' +
    '.bt-ghost{position:fixed;z-index:70;width:52px;height:52px;margin:-26px 0 0 -26px;pointer-events:none;opacity:.92;filter:drop-shadow(0 3px 6px #000)}.bt-ghost svg{width:100%;height:100%;display:block}' +
    '.inventory-slot.sel{border-color:#e8c97a;background:rgba(232,201,122,0.08)}' +
    '.inventory-slot .bt-ic{display:block;width:100%;height:100%}.inventory-slot .bt-ic svg{width:100%;height:100%;display:block;padding:12%;box-sizing:border-box}' +
    '.inventory-slot .bt-n{position:absolute;right:4px;bottom:1px;font:bold 11px monospace;color:#f2c75c;text-shadow:0 1px 2px #000}' +
    '#itemInfo{margin-top:12px;min-height:20px;font:12px/1.5 monospace;color:#ddd0c3}' +
    '#itemInfo .ii-n{color:#f2c75c;font-weight:bold}#itemInfo .ii-d{opacity:.8;margin:2px 0 8px}' +
    '#itemInfo button{padding:7px 12px;margin:0 6px 0 0;background:#302733;color:#fff;border:1px solid #625047;border-radius:5px;cursor:pointer;font:11px monospace}#itemInfo button:active{background:#4a3d4d}' +
    '#itemInfo .ii-e{opacity:.5}' +
    '#btToast{position:fixed;left:50%;bottom:24vh;transform:translateX(-50%);z-index:60;max-width:min(86vw,420px);padding:8px 14px;background:rgba(23,23,32,0.92);border:1px solid #625047;border-radius:10px;color:#f1e6d8;font:600 13px system-ui,sans-serif;text-align:center;pointer-events:none;opacity:0;transition:opacity .25s}' +
    '#btToast.show{opacity:1}';

function setupItems(env) {
    const scene = env.scene, camera = env.camera, store = env.store, worldFile = env.worldFile || '';
    const defs = {};
    let counts = {}, order = [], selected = null, saveT = 0, saveDirty = false;
    const drops = [];                              // { id, n, g, halo, born, phase, anim, warn }
    let clock = 0, AC = null, info = null, slotEls = [];
    let mags = {}, drag = null, suppressClick = false;      // mags : balles chargées dans chaque arme ; drag : glisser-déposer de l'inventaire
    const DEFAULT_SWING = [{ t: 0, p: [0, 0, 0], r: [0, 0, 0] }, { t: 0.3, p: [0, 0.05, 0], r: [0.7, 0, 0] }, { t: 0.6, p: [0, 0, -0.14], r: [-1, 0.2, 0] }, { t: 1, p: [0, 0, 0], r: [0, 0, 0] }];
    let held = null, handRoot = null, handModel = null, handShow = 0, swingT = -1, hitSent = false;

    // ---------- définitions ----------
    function define(id, def) { defs[id] = Object.assign({ name: id, desc: '', stack: 99 }, defs[id] || {}, def || {}); render(); return defs[id]; }
    define('jerrycan', { name: 'Jerrycan', desc: CAN_LITERS + ' L of fuel. Use it next to a vehicle.', icon: svgCan(true), model: function () { return canModel(true); }, glow: 0xffb35a, stack: 6, use: useCan });
    function defOf(id) { return defs[id] || { name: id.replace(/_/g, ' '), desc: '', icon: SVG_UNKNOWN, stack: 99, unknown: true }; }

    // ---------- inventaire ----------
    function count(id) { return counts[id] || 0; }
    function has(id) { return count(id) > 0; }
    function canAdd(id, n) {
        n = n || 1;
        const st = defOf(id).stack || 99, have = count(id);
        if (have === 0 && order.length >= SLOTS) return false;
        return have + n <= st;
    }
    function add(id, n) {
        n = Math.max(1, Math.floor(n || 1));
        const st = defOf(id).stack || 99, have = count(id);
        if (have === 0 && order.length >= SLOTS) return 0;
        const ok = Math.min(n, st - have);
        if (ok <= 0) return 0;
        if (have === 0) order.push(id);
        counts[id] = have + ok;
        changed(id, ok);
        return ok;
    }
    function remove(id, n) {
        n = Math.max(1, Math.floor(n || 1));
        if (count(id) < n) return false;
        counts[id] -= n;
        if (counts[id] <= 0) { delete counts[id]; order = order.filter(function (k) { return k !== id; }); if (selected === id) selected = null; }
        changed(id, -n);
        return true;
    }
    function list() { return order.map(function (id) { return { id: id, count: counts[id], name: defOf(id).name }; }); }
    function changed(id, delta) {
        saveDirty = true; saveT = 0.4;
        if (held === id && !has(id)) unequip(true);   // on a tout jeté : la main se vide
        render();
        try { window.dispatchEvent(new CustomEvent('bt-items', { detail: { id: id, delta: delta, total: count(id) } })); } catch (e) { /* ignore */ }
    }

    // ---------- sauvegarde ----------
    function load() {
        const s = store ? store.get('inventory', null) : null;
        counts = {}; order = [];
        mags = Object.assign({}, store ? (store.get('mags', {}) || {}) : {});
        if (s && Array.isArray(s.order)) s.order.filter(function (id) { return id !== 'jerrycan_empty' && id !== 'toilet_paper'; }).forEach(function (id) { const c = Math.floor(s.counts && s.counts[id]); if (c > 0 && order.length < SLOTS) { order.push(id); counts[id] = c; } });
    }
    function persist() {
        if (!store) return;
        store.set('inventory', { order: order.slice(), counts: Object.assign({}, counts) });
        store.set('drops', savedDrops());
        store.set('mags', Object.assign({}, mags));
        saveDirty = false;
    }
    function savedDrops() {                         // les objets au sol des AUTRES lieux restent tels quels
        const keep = (store.get('drops', []) || []).filter(function (d) { return d.w !== worldFile; });
        drops.forEach(function (d) { keep.push({ id: d.id, n: d.n, x: +d.g.position.x.toFixed(2), y: +d.base.toFixed(2), z: +d.g.position.z.toFixed(2), w: worldFile }); });
        return keep;
    }

    // ---------- message ----------
    let toastEl = null, toastTimer = 0;
    function toast(text, ms) {
        if (!toastEl) { toastEl = document.createElement('div'); toastEl.id = 'btToast'; document.body.appendChild(toastEl); }
        toastEl.textContent = text; toastEl.classList.add('show');
        clearTimeout(toastTimer); toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, ms || 2200);
    }

    // ---------- sons ----------
    function audio() { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); return AC; } catch (e) { return null; } }
    function glug() {                                // verser : petites bulles graves
        const A = audio(); if (!A) return;
        for (let i = 0; i < 7; i++) {
            const t0 = A.currentTime + i * 0.17 + Math.random() * 0.05, o = A.createOscillator(), g = A.createGain();
            o.type = 'sine'; o.frequency.setValueAtTime(150 + Math.random() * 60, t0); o.frequency.exponentialRampToValueAtTime(320 + Math.random() * 120, t0 + 0.12);
            g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.07, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.14);
            o.connect(g); g.connect(A.destination); o.start(t0); o.stop(t0 + 0.16);
        }
    }
    function pop(up) {
        const A = audio(); if (!A) return;
        const t0 = A.currentTime, o = A.createOscillator(), g = A.createGain();
        o.type = 'triangle'; o.frequency.setValueAtTime(up ? 520 : 300, t0); o.frequency.exponentialRampToValueAtTime(up ? 880 : 180, t0 + 0.09);
        g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.08, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.12);
        o.connect(g); g.connect(A.destination); o.start(t0); o.stop(t0 + 0.14);
    }

    // ---------- utiliser ----------
    function busy() { try { return env.isBusy ? env.isBusy() : false; } catch (e) { return false; } }
    function use(id) {
        const d = defOf(id);
        if (!has(id)) return false;
        if (!d.use) { toast('Nothing to do with that.'); return false; }
        let ok = false;
        try { ok = d.use(api) !== false; } catch (e) { console.warn('[items] use', e); }
        return ok;
    }
    function useCan() {                               // verse un bidon plein dans le véhicule le plus proche
        const V = window.IllusionVehicles;
        const v = V && V.nearest ? V.nearest(camera.position, 5.5, function (x) { return x.tank; }) : null;
        if (!v) { toast('No vehicle close enough.'); return false; }
        const t = v.tank, free = t.cap - t.level, name = VEHICLE_NAMES[v.id] || 'vehicle';
        if (free < POUR_MIN_FREE) { toast('The ' + name + '’s tank is almost full.'); return false; }
        const liters = Math.min(CAN_LITERS, free);
        remove('jerrycan', 1);                       // le bidon est vidé : il disparaît
        if (v.refuel) v.refuel(liters); else t.level = Math.min(t.cap, t.level + liters);
        glug(); toast('Poured ' + Math.round(liters) + ' L into the ' + name + ' — ' + Math.round(t.level) + ' / ' + Math.round(t.cap) + ' L.', 3000);
        try { window.dispatchEvent(new CustomEvent('bt-refuel', { detail: { vehicle: v.id, liters: liters, by: 'jerrycan' } })); } catch (e) { /* ignore */ }
        return true;
    }

    // ---------- objets au sol ----------
    function makeDrop(id, n, x, y, z) {
        const d = defOf(id);
        const g = new THREE.Group();
        let model = null;
        try { model = d.model ? d.model() : boxModel(); } catch (e) { model = boxModel(); }
        g.add(model);
        const ground = !!d.ground;                   // posé par terre : ne flotte pas, ne tourne pas, halo discret
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color: d.glow || 0xffd98a, transparent: true, opacity: ground ? (d.click ? 0.4 : 0.28) : 0.55, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
        if (d.glow === false) halo.visible = false;
        halo.scale.set(ground ? (d.haloScale || 0.5) : 0.95, ground ? (d.haloScale || 0.5) : 0.95, 1); halo.position.y = ground ? 0 : 0.02; g.add(halo);
        if (ground) model.rotation.y = Math.random() * 6.28;   // chacun regarde ailleurs
        let pick = null;
        if (d.click) {                                // zone de clic invisible, généreuse : on le prend en cliquant dessus
            pick = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
            pick.position.y = 0.04; g.add(pick);
        }
        g.position.set(x, y, z);
        scene.add(g);
        return { id: id, n: n, pick: pick, click: !!d.click, g: g, model: model, halo: halo, base: y, born: clock, phase: Math.random() * 6.28, anim: null, warn: 0, ground: ground, rest: d.rest || 0.05, pickR: ground ? GROUND_PICKUP_R : PICKUP_R };
    }
    // pose un objet « au sol » à (x, z) (sol à la hauteur floorY) : utilisé par les lieux (ex. rouleaux de la salle de bain)
    function spawnAt(id, n, x, z, floorY) {
        const d = defOf(id);
        const y = (floorY || 0) + (d.ground ? (d.rest || 0.05) : HOVER);
        const dr = makeDrop(id, n || 1, x, y, z);
        dr.born = -99;
        drops.push(dr);
        saveDirty = true; saveT = 0.4;
        return dr;
    }
    function spawnDrop(id, n, atFeet) {
        const dir = new THREE.Vector3(); camera.getWorldDirection(dir); dir.y = 0;
        if (dir.lengthSq() < 1e-4) dir.set(0, 0, -1); dir.normalize();
        const dd = defOf(id), ground = !!dd.ground;
        const feet = camera.position.y - 1.7 + (ground ? (dd.rest || 0.05) : HOVER);     // ground : il retombe par terre
        const from = new THREE.Vector3(camera.position.x + dir.x * 0.4, camera.position.y - 0.45, camera.position.z + dir.z * 0.4);
        const to = new THREE.Vector3(camera.position.x + dir.x * (atFeet ? 0.5 : DROP_FWD), feet, camera.position.z + dir.z * (atFeet ? 0.5 : DROP_FWD));
        const dr = makeDrop(id, n, from.x, from.y, from.z);
        dr.anim = { t: 0, T: ground ? 0.55 : 0.45, from: from, to: to };
        dr.base = to.y;
        drops.push(dr);
        saveDirty = true; saveT = 0.4;
        return dr;
    }
    function drop(id, n) {
        n = Math.max(1, Math.floor(n || 1));
        if (!has(id)) return false;
        if (busy()) { toast('Not now.'); return false; }
        n = Math.min(n, count(id));
        remove(id, n);
        spawnDrop(id, n, false);
        pop(false);
        return true;
    }
    function dropTick(dt) {
        for (let i = drops.length - 1; i >= 0; i--) {
            const d = drops[i];
            if (d.anim) {
                d.anim.t += dt;
                const k = Math.min(1, d.anim.t / d.anim.T);
                if (d.ground) {                      // lancer : un petit arc, puis il TOMBE par terre (et rebondit un peu)
                    d.g.position.x = d.anim.from.x + (d.anim.to.x - d.anim.from.x) * Math.min(1, k * 1.6);
                    d.g.position.z = d.anim.from.z + (d.anim.to.z - d.anim.from.z) * Math.min(1, k * 1.6);
                    d.g.position.y = d.anim.from.y + (d.anim.to.y - d.anim.from.y) * (k * k) + Math.sin(Math.PI * Math.min(1, k * 1.4)) * 0.12 * (1 - k);
                    d.model.rotation.y += dt * 6 * (1 - k);
                } else {
                    const e = 1 - (1 - k) * (1 - k);
                    d.g.position.lerpVectors(d.anim.from, d.anim.to, e);
                    d.g.position.y += Math.sin(Math.PI * k) * 0.35;
                }
                if (k >= 1) { d.anim = null; d.g.position.y = d.base; }
            } else if (d.ground) {
                d.g.position.y = d.base;             // posé par terre : immobile
            } else {
                d.g.position.y = d.base + Math.sin(clock * 2.1 + d.phase) * 0.07;     // il flotte
            }
            if (!d.ground) d.model.rotation.y += dt * 1.3;
            d.halo.material.opacity = d.ground ? ((d.click ? 0.34 : 0.22) + Math.sin(clock * 2.4 + d.phase) * 0.08) : (0.42 + Math.sin(clock * 3.2 + d.phase) * 0.14);
            if (d.click || d.anim || clock - d.born < PICKUP_DELAY || busy()) continue;
            const dx = camera.position.x - d.g.position.x, dz = camera.position.z - d.g.position.z;
            const pr = d.pickR || PICKUP_R;
            if (dx * dx + dz * dz > pr * pr || Math.abs(camera.position.y - 1.7 - d.base) > 2.4) continue;
            const got = add(d.id, d.n);
            if (got > 0) {
                pop(true);
                if (got >= d.n) { scene.remove(d.g); drops.splice(i, 1); saveDirty = true; saveT = 0.4; }
                else d.n -= got;
            } else if (clock - d.warn > 3) { d.warn = clock; toast('Inventory full.'); }
        }
    }
    function restoreDrops() {
        const saved = store ? store.get('drops', []) : [];
        (saved || []).forEach(function (s) {
            if (s.id === 'jerrycan_empty' || s.id === 'toilet_paper' || s.w !== worldFile || !Number.isFinite(s.x) || !Number.isFinite(s.z) || !(s.n > 0)) return;
            const dr = makeDrop(s.id, s.n, s.x, s.y, s.z); dr.born = -99; drops.push(dr);
        });
    }

    // ---------- interface ----------
    const grid = document.getElementById('inventoryGrid');
    const panel = document.getElementById('itemPanel');
    (function buildUI() {
        const st = document.createElement('style'); st.textContent = ITEMS_CSS; document.head.appendChild(st);
        if (!grid) return;
        slotEls = Array.prototype.slice.call(grid.querySelectorAll('.inventory-slot'));
        while (slotEls.length < SLOTS) { const s = document.createElement('div'); s.className = 'inventory-slot'; grid.appendChild(s); slotEls.push(s); }
        slotEls.forEach(function (el, i) {
            el.addEventListener('click', function () { if (suppressClick) { suppressClick = false; return; } const id = order[i]; selected = id && selected !== id ? id : null; render(); });
            el.addEventListener('pointerdown', function (e) { const id = order[i]; if (!id || (e.pointerType === 'mouse' && e.button !== 0)) return; drag = { id: id, x: e.clientX, y: e.clientY, ghost: null }; });
        });
        document.addEventListener('pointermove', dragMove);
        document.addEventListener('pointerup', function (e) { dragEnd(e, false); });
        document.addEventListener('pointercancel', function (e) { dragEnd(e, true); });
        info = document.createElement('div'); info.id = 'itemInfo';
        grid.parentNode.insertBefore(info, grid.nextSibling);
        info.addEventListener('click', function (e) {
            const b = e.target && e.target.closest ? e.target.closest('button') : null; if (!b || !selected) return;
            const a = b.getAttribute('data-a'), id = selected;
            if (a === 'use') { use(id); }
            else if (a === 'hold') { toggleHold(id); }
            else if (a === 'drop') { drop(id, 1); }
            else if (a === 'dropall') { drop(id, count(id)); }
            render();
        });
    })();
    function render() {
        if (!slotEls.length) return;
        slotEls.forEach(function (el, i) {
            const id = order[i];
            if (!id) { el.innerHTML = ''; el.classList.remove('sel'); el.title = ''; return; }
            const d = defOf(id), n = counts[id];
            el.innerHTML = '<span class="bt-ic">' + (d.icon || SVG_UNKNOWN) + '</span>' + (n > 1 ? '<span class="bt-n">' + n + '</span>' : '');
            el.title = ''; el.classList.toggle('sel', selected === id);
        });
        if (!info) return;
        if (!selected || !has(selected)) { selected = null; info.innerHTML = ''; return; }
        const d = defOf(selected), n = counts[selected];
        info.innerHTML = '<div class="ii-n">' + d.name + (n > 1 ? ' × ' + n : '') + '</div>' + (d.magazine ? '<div class="ii-d">Loaded: ' + magCount(selected) + ' / ' + d.magazine.size + '</div>' : '') +
            (d.hold ? '<button data-a="hold">' + (held === selected ? 'Put away' : 'Hold') + '</button>' : '') + (d.use ? '<button data-a="use">' + (d.useLabel || 'Use') + '</button>' : '') + '<button data-a="drop">Drop</button>' + (n > 1 ? '<button data-a="dropall">Drop all</button>' : '');
    }

    // ---------- main droite ----------
    // Un objet qui a « hold » dans sa définition peut être tenu dans la main droite (bouton Hold de l'inventaire).
    //   hold: { model: () => Object3D (taille réelle !), pos: [x,y,z], rot: [x,y,z], update: (model, dt, t) => {} }
    // Toucher / cliquer la vue = coup (animation) + événement window 'bt-attack' { id, damage, origin, dir } pour les dégâts (damage vient de define(), réduit si la lame est rentrée).
    function buildHand() {
        if (handRoot) return;
        if (!camera.parent) scene.add(camera);        // la caméra doit être dans la scène pour que ses enfants (la main) soient dessinés
        handRoot = new THREE.Group();
        handRoot.visible = false;
        camera.add(handRoot);
    }
    function equip(id) {
        const d = defOf(id);
        if (!d.hold || !has(id)) return false;
        unequip(true);
        buildHand();
        let m = null;
        try { m = d.hold.model(); } catch (e) { console.warn('[items] hold', e); }
        if (!m) return false;
        const p = d.hold.pos || [0, 0.01, 0], r = d.hold.rot || [0, 0, 0];
        m.position.set(p[0], p[1], p[2]); m.rotation.set(r[0], r[1], r[2]); m.scale.setScalar(d.hold.scale || 1);
        handRoot.add(m); handModel = m; held = id; handShow = 0; swingT = -1;
        handRoot.visible = true;
        return true;
    }
    function unequip(silent) {
        const hdU = held ? defOf(held).hold : null;
        if (hdU && hdU.onUnequip) { try { hdU.onUnequip(); } catch (e) { /* ignore */ } }
        if (handModel && handRoot) handRoot.remove(handModel);
        handModel = null; held = null; swingT = -1;
        if (handRoot) handRoot.visible = false;
        if (!silent) render();
    }
    function toggleHold(id) {
        if (held === id) { unequip(); }
        else if (equip(id)) { pop(true); }
    }
    function swing() {
        if (!held || swingT >= 0 || busy() || handShow < 0.8) return;
        const hd0s = defOf(held).hold || {};
        if (hd0s.click) { try { hd0s.click(); } catch (e) { /* ignore */ } return; }     // objet sans coup (lampe torche) : le clic l'utilise
        swingT = 0; hitSent = false;
        if (hd0s.silent) return;                      // arme à feu : pas de « fwip »
        const A = audio(); if (!A) return;            // petit « fwip »
        const t0 = A.currentTime, o = A.createOscillator(), g = A.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(420, t0); o.frequency.exponentialRampToValueAtTime(140, t0 + 0.16);
        g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.05, t0 + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.2);
        o.connect(g); g.connect(A.destination); o.start(t0); o.stop(t0 + 0.22);
    }
    // petit rond au centre de l'écran quand l'arme tenue a « reticle: true » : le tir part exactement là
    let reticleEl = null;
    function setReticle(on) {
        if (!on) { if (reticleEl) reticleEl.style.display = 'none'; return; }
        if (!reticleEl) {
            reticleEl = document.createElement('div');
            reticleEl.style.cssText = 'position:fixed;width:18px;height:18px;margin:-9px 0 0 -9px;border:2px solid rgba(255,255,255,.85);border-radius:50%;box-shadow:0 0 0 1px rgba(0,0,0,.55),inset 0 0 0 1px rgba(0,0,0,.55);pointer-events:none;z-index:30;display:none';
            const dot = document.createElement('div');
            dot.style.cssText = 'position:absolute;left:50%;top:50%;width:3px;height:3px;margin:-1.5px 0 0 -1.5px;background:#ff5a3c;border-radius:50%';
            reticleEl.appendChild(dot); document.body.appendChild(reticleEl);
        }
        const cv = document.getElementById('gc');
        if (cv) { const r = cv.getBoundingClientRect(); reticleEl.style.left = (r.left + r.width / 2) + 'px'; reticleEl.style.top = (r.top + r.height / 2) + 'px'; }
        reticleEl.style.display = 'block';
    }
    function handTick(dt) {
        if (!handRoot) return;
        const hdr = held ? defOf(held).hold : null;
        setReticle(!!(hdr && hdr.reticle) && handShow > 0.5);
        const show = !!held && !busy();
        handShow += ((show ? 1 : 0) - handShow) * Math.min(1, dt * 9);
        handRoot.visible = !!held && handShow > 0.03;
        if (!held || !handRoot.visible) return;
        let px = 0.27, py = -0.2 - (1 - handShow) * 0.3, pz = -0.5, rx = 0.18, ry = 0, rz = 0;
        py += Math.sin(clock * 1.7) * 0.004; px += Math.sin(clock * 0.9) * 0.003;
        if (swingT >= 0) {
            const hd0 = defOf(held).hold || {};
            const keys = hd0.swing || DEFAULT_SWING, T = hd0.swingTime || 0.45;
            swingT += dt;
            const k = Math.min(1, swingT / T);
            let i = 0; while (i < keys.length - 2 && k > keys[i + 1].t) i++;
            const ka = keys[i], kb = keys[i + 1];
            const u = Math.max(0, Math.min(1, (k - ka.t) / (kb.t - ka.t))), e = u * u * (3 - 2 * u);
            px += ka.p[0] + (kb.p[0] - ka.p[0]) * e; py += ka.p[1] + (kb.p[1] - ka.p[1]) * e; pz += ka.p[2] + (kb.p[2] - ka.p[2]) * e;
            rx += ka.r[0] + (kb.r[0] - ka.r[0]) * e; ry += ka.r[1] + (kb.r[1] - ka.r[1]) * e; rz += ka.r[2] + (kb.r[2] - ka.r[2]) * e;
            if (!hitSent && k >= (hd0.hitAt || 0.5)) {
                hitSent = true;
                const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
                const dm = defOf(held).damage || 0, ud = handModel && handModel.userData;
                const dmg = ud && ud.openTarget !== undefined && !(ud.openTarget > 0.5) ? Math.round(dm * 0.2) : dm;   // lame rentrée = presque rien
                let canFire = true; const df = defOf(held), mg = df.magazine, ammoId = df.ammo;
                if (mg) {                                                                   // chargeur de l'arme : on tire ce qu'il y a dedans
                    if (magCount(held) > 0) { mags[held] = magCount(held) - 1; saveDirty = true; saveT = 0.4; }
                    else { canFire = false; sfxClick(); if (handModel && handModel.userData && handModel.userData.onDry) handModel.userData.onDry(); }   // clic à vide, sans texte
                } else if (ammoId) { if (count(ammoId) > 0) remove(ammoId, 1); else { canFire = false; toast('Click... no bullets.'); } }
                if (canFire) try { window.dispatchEvent(new CustomEvent('bt-attack', { detail: { id: held, damage: dmg, origin: camera.position.clone(), dir: dir } })); } catch (e2) { /* ignore */ }
            }
            if (k >= 1) swingT = -1;
        }
        handRoot.position.set(px, py, pz); handRoot.rotation.set(rx, ry, rz);
        const hd = defOf(held).hold;
        if (hd && hd.update && handModel) { try { hd.update(handModel, dt, clock); } catch (e) { /* ignore */ } }
    }
    // clic / tap sur la vue (pas après un glissé de souris pour tourner la tête) : prend l'objet visé, sinon frappe
    const pickRay = new THREE.Raycaster(); pickRay.far = 4.2;
    const pickNdc = new THREE.Vector2();
    function clickPickup(e) {
        const cv = document.getElementById('gc'); if (!cv || busy()) return false;
        const list = []; drops.forEach(function (d) { if (d.click && d.pick && !d.anim) list.push(d.pick); });
        if (!list.length) return false;
        const rc = cv.getBoundingClientRect();
        pickNdc.set(((e.clientX - rc.left) / rc.width) * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1);
        pickRay.setFromCamera(pickNdc, camera);
        const hit = pickRay.intersectObjects(list, false)[0]; if (!hit) return false;
        for (let i = 0; i < drops.length; i++) {
            const d = drops[i]; if (d.pick !== hit.object) continue;
            if (add(d.id, d.n) > 0) {
                scene.remove(d.g); drops.splice(i, 1); saveDirty = true; saveT = 0.4; pop(true);
                if (defOf(d.id).hold && equip(d.id)) render();     // l'objet apparaît DIRECT dans la main droite, même si on en tenait déjà un (il est remplacé)
            }
            else toast('Inventory full.');
            return true;
        }
        return false;
    }
    (function () {
        const cv = document.getElementById('gc'); if (!cv) return;
        let sx = 0, sy = 0;
        cv.addEventListener('pointerdown', function (e) { sx = e.clientX; sy = e.clientY; });
        cv.addEventListener('click', function (e) {
            const mx = e.clientX - sx, my = e.clientY - sy;
            if (mx * mx + my * my > 49) return;
            if (clickPickup(e)) return;
            if (held) swing();
        });
    })();
    // pose des objets dans un lieu UNE SEULE FOIS (clé unique), puis le jeu retient où ils sont
    //   spots : [[x, z], ...]   opts : { floorY: 0, clean: true (efface d'abord les anciens objets de ce type, au sol ET dans l'inventaire) }
    function placeOnce(key, id, spots, opts) {
        opts = opts || {};
        if (!store || store.get('placed:' + key, false)) return false;
        if (opts.clean) { clearDrops(id); if (count(id) > 0) remove(id, count(id)); }
        (spots || []).forEach(function (p) { spawnAt(id, 1, p[0], p[1], opts.floorY || 0); });
        store.set('placed:' + key, true);
        return true;
    }
    function clearDrops(id) {                         // enlève tous les objets au sol de ce type (dans ce lieu)
        for (let i = drops.length - 1; i >= 0; i--) if (drops[i].id === id) { scene.remove(drops[i].g); drops.splice(i, 1); }
        saveDirty = true; saveT = 0.4;
    }

    // ---------- cutter mignon ----------
    define('cutter', {
        name: 'Cutter', desc: 'A cute pink cutter. Hold it in your right hand and tap to slash.',
        icon: svgCutter(), model: function () { return cutterModel(1); }, glow: false,
        ground: true, click: true, rest: 0.022, stack: 8, damage: 12,
        useLabel: 'Blade',
        hold: {
            model: function () { return cutterModel(1); }, pos: [0, 0, 0], rot: [0.0, Math.PI / 2 + 0.45, 0.0], scale: 1,
            swingTime: 0.6, hitAt: 0.5,
            swing: [                                  // GRAND coup d'épée : on lève haut à droite, on tranche en travers vers la gauche, puis on revient
                { t: 0.00, p: [0, 0, 0],             r: [0, 0, 0] },
                { t: 0.28, p: [0.10, 0.32, 0.12],    r: [0.9, -0.5, -0.7] },
                { t: 0.55, p: [-0.30, 0.02, -0.22],  r: [-0.35, 0.9, 1.0] },
                { t: 0.72, p: [-0.46, -0.24, -0.12], r: [-0.9, 1.25, 1.35] },
                { t: 1.00, p: [0, 0, 0],             r: [0, 0, 0] }
            ],
            update: function (m, dt) {                // la lame coulisse doucement
                const ud = m.userData;
                ud.open += (ud.openTarget - ud.open) * Math.min(1, dt * 12);
                ud.blade.position.x = ud.bladeClosedX + ud.open * (ud.bladeOpenX - ud.bladeClosedX);
                ud.slider.position.x = ud.sliderClosedX + ud.open * (ud.sliderOpenX - ud.sliderClosedX);
            }
        },
        use: function () {                            // sortir / rentrer la lame, sans consommer le cutter
            if (held !== 'cutter' || !handModel) { toast('Hold it first.'); return false; }
            const ud = handModel.userData;
            ud.openTarget = ud.openTarget > 0.5 ? 0 : 1;
            return false;
        }
    });

    // ---------- marteau (vient de la cuisine ; sert a casser le miroir de la salle de bain) ----------
    define('hammer', {
        name: 'Hammer', desc: 'A heavy old hammer. Hold it and swing it at something fragile.',
        icon: SVG_HAMMER, model: hammerModel, glow: false,
        ground: true, click: true, rest: 0.035, stack: 1, damage: 8,
        hold: {
            model: hammerHeld, pos: [0, -0.02, 0], rot: [0, Math.PI / 2 - 0.25, 0], scale: 1.3,
            swingTime: 0.55, hitAt: 0.5,
            swing: [
                { t: 0.00, p: [0, 0, 0],             r: [0, 0, 0] },
                { t: 0.30, p: [0.05, 0.30, 0.10],    r: [0.9, -0.2, -0.5] },
                { t: 0.55, p: [-0.10, -0.08, -0.20], r: [-0.6, 0.4, 0.7] },
                { t: 1.00, p: [0, 0, 0],             r: [0, 0, 0] }
            ]
        }
    });

    // ---------- manivelle de la boîte à musique ----------
    // Cachée dans la peluche My Melody de l'armoire du dreamcore (home.js) : il faut la découper avec le cutter.
    // Une fois dans l'inventaire, un clic sur la boîte à musique ouverte la pose sur son axe.
    function crankCore(S) {                       // vue « debout » (comme sur la vraie boîte) : axe le long de x, bras vers le haut (y)
        const g = new THREE.Group();
        const steel = new THREE.MeshStandardMaterial({ color: 0xaeb4bc, metalness: 0.7, roughness: 0.3, emissive: 0x15181c });
        const brass = new THREE.MeshStandardMaterial({ color: 0xc9a24e, metalness: 0.7, roughness: 0.3, emissive: 0x2a1c05 });
        const ivory = new THREE.MeshStandardMaterial({ color: 0xf2e8cf, roughness: 0.5, emissive: 0x2a2418 });
        function cyl(r, len, mat, x, y) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r * S, r * S, len * S, 12), mat); m.rotation.z = Math.PI / 2; m.position.set(x * S, y * S, 0); g.add(m); return m; }
        cyl(0.0055, 0.03, steel, 0.014, 0);
        cyl(0.011, 0.004, brass, 0.0, 0);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.006 * S, 0.05 * S, 0.01 * S), steel); arm.position.set(0.03 * S, 0.022 * S, 0); g.add(arm);
        cyl(0.003, 0.02, steel, 0.042, 0.044);
        cyl(0.008, 0.026, ivory, 0.057, 0.044);
        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.008 * S, 10, 8), ivory); knob.position.set(0.07 * S, 0.044 * S, 0); g.add(knob);
        const w = new THREE.Group(); g.position.set(-0.035 * S, -0.022 * S, 0); w.add(g);     // centrée sur elle-même
        return w;
    }
    function crankModel() {                       // posée à plat par terre / sur une étagère
        const w = new THREE.Group(), c = crankCore(2.2);
        c.rotation.x = Math.PI / 2; w.add(c);
        return w;
    }
    function crankHeld() { return crankCore(1.8); }
    const SVG_CRANK = '<svg viewBox="0 0 56 56"><g stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="M9 41 L27 41 L27 22 L40 22" stroke="#4a4f57" stroke-width="7"/><path d="M9 41 L27 41 L27 22 L40 22" stroke="#aeb4bc" stroke-width="4.6"/><circle cx="8" cy="41" r="5.2" fill="#c9a24e" stroke="#5a4318" stroke-width="1.4"/><circle cx="45" cy="22" r="6.2" fill="#f2e8cf" stroke="#8a7a52" stroke-width="1.6"/></g></svg>';
    define('music_crank', {
        name: 'Winding key', desc: '',
        icon: SVG_CRANK, model: crankModel, glow: false,
        ground: true, click: true, rest: 0.03, stack: 1,
        hold: { model: crankHeld, pos: [0, 0, 0], rot: [0.3, 0.9, 0.2], scale: 1 }
    });

    // ---------- chargeur : les balles de l'inventaire se mettent DANS l'arme (on glisse les balles sur l'arme) ----------
    function magCount(id) { const m = defOf(id).magazine; if (!m) return 0; return mags[id] === undefined ? m.size : mags[id]; }   // une arme neuve est pleine
    function loadMag(id) {
        const m = defOf(id).magazine; if (!m || !has(id)) return 0;
        const n = Math.min(m.size - magCount(id), count(m.ammo));
        if (n <= 0) { sfxClick(); return 0; }
        const now = magCount(id);
        remove(m.ammo, n); mags[id] = now + n; saveDirty = true; saveT = 0.4;
        sfxLoad(n);
        if (held === id && handModel && handModel.userData && handModel.userData.cur !== undefined) handModel.userData.cur += Math.PI * 2;   // le barillet fait un tour
        render();
        return n;
    }
    function canDropOn(a, b) {
        const ma = defOf(a).magazine, mb = defOf(b).magazine;
        return !!((mb && mb.ammo === a) || (ma && ma.ammo === b) || (a === 'ammo_box' && mb && mb.ammo === 'pistol_ammo'));
    }
    function dropOn(a, b) {                           // un objet lâché sur un autre, dans l'inventaire
        if (!canDropOn(a, b)) return;
        const ma = defOf(a).magazine, mb = defOf(b).magazine;
        if (a === 'ammo_box') { if (use('ammo_box')) loadMag(b); return; }   // boîte sur le revolver : on l'ouvre et on charge
        if (mb && mb.ammo === a) loadMag(b); else if (ma && ma.ammo === b) loadMag(a);
    }
    function dropOutside(id) {                        // balles lâchées sur l'écran pendant qu'on tient l'arme : on la recharge
        const m = held ? defOf(held).magazine : null;
        if (m && m.ammo === id) loadMag(held);
    }
    function dragMove(e) {
        if (!drag) return;
        if (!drag.ghost) {
            const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
            if (dx * dx + dy * dy < 100) return;
            const gh = document.createElement('div'); gh.className = 'bt-ghost'; gh.innerHTML = defOf(drag.id).icon || SVG_UNKNOWN;
            document.body.appendChild(gh); drag.ghost = gh;
        }
        drag.ghost.style.left = e.clientX + 'px'; drag.ghost.style.top = e.clientY + 'px';
        const t = document.elementFromPoint(e.clientX, e.clientY), sl = t && t.closest ? t.closest('.inventory-slot') : null, j = sl ? slotEls.indexOf(sl) : -1;
        slotEls.forEach(function (el, k) { el.classList.toggle('bt-drop', k === j && !!order[k] && order[k] !== drag.id && canDropOn(drag.id, order[k])); });
        if (e.cancelable) e.preventDefault();
    }
    function dragEnd(e, cancel) {
        if (!drag) return;
        const d = drag; drag = null;
        if (!d.ghost) return;                         // simple clic : rien à faire
        d.ghost.remove();
        slotEls.forEach(function (el) { el.classList.remove('bt-drop'); });
        suppressClick = true; setTimeout(function () { suppressClick = false; }, 80);   // le clic qui suit un glissé ne sélectionne rien
        if (cancel) return;
        const t = document.elementFromPoint(e.clientX, e.clientY);
        const sl = t && t.closest ? t.closest('.inventory-slot') : null;
        if (sl) { const j = slotEls.indexOf(sl), other = j >= 0 ? order[j] : null; if (other && other !== d.id) dropOn(d.id, other); }
        else if (!(t && t.closest && t.closest('#itemInfo'))) dropOutside(d.id);
        render();
    }

    // ---------- sons (synthétisés) ----------
    function sfxClick() {
        const A = audio(); if (!A) return;
        const t0 = A.currentTime, o = A.createOscillator(), g = A.createGain();
        o.type = 'square'; o.frequency.setValueAtTime(1800, t0); o.frequency.exponentialRampToValueAtTime(900, t0 + 0.04);
        g.gain.setValueAtTime(0.05, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.06);
        o.connect(g); g.connect(A.destination); o.start(t0); o.stop(t0 + 0.07);
    }
    function sfxLoad(n) {                             // un petit « clic » par balle glissée dans le barillet
        const A = audio(); if (!A) return;
        for (let i = 0; i < n; i++) {
            const t0 = A.currentTime + i * 0.13, o = A.createOscillator(), g = A.createGain();
            o.type = 'triangle'; o.frequency.setValueAtTime(900 + Math.random() * 200, t0); o.frequency.exponentialRampToValueAtTime(380, t0 + 0.05);
            g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.08, t0 + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.07);
            o.connect(g); g.connect(A.destination); o.start(t0); o.stop(t0 + 0.08);
        }
    }
    function sfxShot() {                              // détonation : souffle filtré + coup grave
        const A = audio(); if (!A) return;
        const t0 = A.currentTime, len = Math.floor(A.sampleRate * 0.35), buf = A.createBuffer(1, len, A.sampleRate), ch = buf.getChannelData(0);
        for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
        const src = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain();
        src.buffer = buf; f.type = 'lowpass'; f.frequency.setValueAtTime(5000, t0); f.frequency.exponentialRampToValueAtTime(400, t0 + 0.3);
        g.gain.setValueAtTime(0.5, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.35);
        src.connect(f); f.connect(g); g.connect(A.destination); src.start(t0);
        const o = A.createOscillator(), og = A.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(160, t0); o.frequency.exponentialRampToValueAtTime(40, t0 + 0.18);
        og.gain.setValueAtTime(0.5, t0); og.gain.exponentialRampToValueAtTime(0.001, t0 + 0.2);
        o.connect(og); og.connect(A.destination); o.start(t0); o.stop(t0 + 0.22);
    }

    // ---------- lampe torche (home.js lit window.IllusionFlashlight pour éclairer dehors la nuit) ----------
    const FL = {
        on: false, cosIn: 0.985, cosOut: 0.853, range: 24, power: 3.4,      // cône du faisceau (cosinus des angles), portée, puissance
        isOn: function () { return !!(FL.on && held === 'flashlight'); },    // allumée ET tenue en main
        beam: function (pos, dir) { camera.getWorldPosition(pos); camera.getWorldDirection(dir); }   // origine + direction du faisceau (monde)
    };
    window.IllusionFlashlight = FL;
    let flashSpot = null;
    function toggleFlashlight() {
        if (held !== 'flashlight') { toast('Hold it first.'); return false; }
        FL.on = !FL.on; sfxClick();
        return false;
    }
    FL.toggle = toggleFlashlight;
    function flashTick(dt) {                          // vraie lumière dans la pièce (dehors, c'est le shader de home.js qui fait le faisceau)
        const want = FL.isOn();
        if (!flashSpot) {
            if (!want) return;
            buildHand();                              // met la caméra dans la scène
            flashSpot = new THREE.SpotLight(0xfff1d6, 0, FL.range, Math.acos(FL.cosOut), 0.45, 2);
            flashSpot.position.set(0.12, -0.1, -0.2); flashSpot.target.position.set(0, 0, -6);
            camera.add(flashSpot); camera.add(flashSpot.target);
        }
        flashSpot.intensity += ((want ? 14 : 0) - flashSpot.intensity) * Math.min(1, dt * 25);
        if (!want && flashSpot.intensity < 0.02) flashSpot.intensity = 0;
    }
    define('flashlight', {
        name: 'Flashlight', desc: 'A sturdy flashlight. Hold it in your right hand, then tap the screen (or press the button) to switch it on or off.',
        icon: SVG_FLASHLIGHT, model: flashlightModel, glow: false,
        ground: true, click: true, rest: 0.032, stack: 1,
        useLabel: 'Switch on / off', use: toggleFlashlight,
        hold: {
            model: flashlightCore, pos: [0, 0, 0], rot: [0, Math.PI / 2 + 0.08, 0], scale: 1.4,
            click: toggleFlashlight,                  // toucher l'écran allume / éteint (pas de coup)
            onUnequip: function () { FL.on = false; },
            update: function (m) {                    // la lentille s'illumine quand elle est allumée
                const lm = m.userData && m.userData.lensMat; if (!lm) return;
                lm.emissive.setHex(FL.on ? 0xfff2c0 : 0x0a1418); lm.emissiveIntensity = FL.on ? 1.8 : 1;
            }
        }
    });

    // ---------- revolver (id 'pistol' gardé pour ne rien casser ; consomme 1 balle par tir ; sans balle : clic dans le vide) ----------
    define('pistol', {
        name: 'Revolver', desc: 'A six-shooter. Hold it in your right hand and tap to shoot: the cylinder turns with every shot. Each shot uses one loaded bullet. To reload, drag bullets onto the revolver in your inventory. Shots go where the little circle in the middle of the screen points.',
        icon: SVG_PISTOL, model: revolverModel, glow: false,
        ground: true, click: true, rest: 0.034, stack: 1, damage: 30, magazine: { ammo: 'pistol_ammo', size: 6 },
        use: function () { loadMag('pistol'); return false; }, useLabel: 'Load',
        hold: {
            model: revolverCore, pos: [0, 0, 0], rot: [0, Math.PI / 2 + 0.12, 0], scale: 1.3, reticle: true, silent: true,
            swingTime: 0.35, hitAt: 0.1,
            swing: [                                  // recul : la main monte et revient
                { t: 0.00, p: [0, 0, 0],          r: [0, 0, 0] },
                { t: 0.14, p: [0, 0.015, 0.07],   r: [0.38, 0, 0] },
                { t: 0.40, p: [0, 0.005, 0.02],   r: [0.1, 0, 0] },
                { t: 1.00, p: [0, 0, 0],          r: [0, 0, 0] }
            ],
            update: function (m, dt) {                // balles visibles dans le barillet (selon le stock), barillet qui tourne, chien, flamme
                const ud = m.userData; if (!ud || !ud.cyl) return;
                const loaded = Math.min(6, magCount('pistol'));
                for (let i = 0; i < 6; i++) ud.bullets[i].visible = ((i - ud.idx) % 6 + 6) % 6 < loaded;
                ud.cur += (-ud.idx * Math.PI / 3 - ud.cur) * Math.min(1, dt * 14);
                ud.cyl.rotation.x = ud.cur;
                ud.fireT += dt;
                ud.hammer.rotation.z = ud.fireT < 0.06 ? 0 : Math.min(1, (ud.fireT - 0.06) / 0.25) * 0.55;
                ud.flash.visible = ud.fireT < 0.07 && !ud.dry;
            }
        }
    });
    window.addEventListener('bt-attack', function (e) {   // un tir part : le barillet avance d'une chambre
        const d = e && e.detail;
        if (!d || d.id !== 'pistol') return;
        sfxShot();
        if (handModel && handModel.userData && handModel.userData.onFire) handModel.userData.onFire();
    });

    // ---------- balles (une par une dans l'inventaire ; le revolver en consomme une par tir) ----------
    define('pistol_ammo', {
        name: 'Revolver Bullets', desc: 'Bullets for the revolver (up to ' + AMMO_MAX + '). Drag them onto the revolver to load it, or drag them onto the screen while you hold it.',
        icon: SVG_AMMO, model: ammoModel, glow: false,
        ground: true, click: true, rest: 0.012, stack: AMMO_MAX,
        useLabel: 'Load revolver', use: function () { loadMag('pistol'); return false; }
    });

    // ---------- boîte de balles : 1 boîte = 50 balles (bouton « Open box ») ----------
    define('ammo_box', {
        name: 'Box of Bullets', desc: 'A box of ' + BOX_BULLETS + ' revolver bullets. Open it to put the bullets in your inventory.',
        icon: SVG_AMMO_BOX, model: ammoBoxModel, glow: false,
        ground: true, click: true, rest: 0.0225, stack: 5,
        useLabel: 'Open box',
        use: function () {
            if (AMMO_MAX - count('pistol_ammo') < BOX_BULLETS) { toast('Not enough room for ' + BOX_BULLETS + ' more bullets (max ' + AMMO_MAX + ').'); return false; }
            remove('ammo_box', 1);
            if (add('pistol_ammo', BOX_BULLETS) < BOX_BULLETS) { add('ammo_box', 1); toast('Inventory full.'); return false; }
            toast('+' + BOX_BULLETS + ' bullets.');
            return true;
        }
    });

    // ---------- boucle ----------
    function update(dt) {
        clock += dt;
        dropTick(dt);
        handTick(dt);
        flashTick(dt);
        if (saveDirty) { saveT -= dt; if (saveT <= 0) persist(); }
    }

    window.addEventListener('pagehide', function () { if (saveDirty) persist(); });
    window.addEventListener('bt-state-loaded', function () { load(); render(); });   // après un import JSON

    load();
    restoreDrops();
    render();

    const api = { placeOnce: placeOnce, spawnAt: spawnAt, clearDrops: clearDrops, hold: toggleHold, define: define, add: add, canAdd: canAdd, remove: remove, count: count, has: has, list: list, use: use, drop: drop, update: update, toast: toast, defs: defs, CAN_LITERS: CAN_LITERS };
    return api;
}

return setupItems;
})();

