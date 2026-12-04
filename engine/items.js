// ==========================================================================================
// engine/items.js — MOTEUR COMMUN DE TOUS LES OBJETS (inventaire, objets au sol, main droite, ramassage, coups)
// ==========================================================================================
// Un seul moteur pour tout le jeu : appartement, chambres, salle de bain, maison d'Evelyn, extérieur...
// Chargé par world_base.html (qui garde la grille d'inventaire, l'argent et la vie).
// ALL TEXT SHOWN IN THE GAME MUST BE IN ENGLISH.
//
// AJOUTER UN OBJET (une seule définition, il marche partout pareil) :
//   BadTherapist.items.define('mon_objet', {
//     name, desc, icon: '<svg…>',          // icône de l'inventaire (doit ressembler au vrai modèle 3D)
//     model: () => THREE.Object3D,         // modèle 3D posé par terre
//     ground: true, rest: 0.02,            // posé par terre (ne flotte pas, retombe quand on le jette) ; sinon il flotte et brille
//     click: true,                         // on le prend en CLIQUANT dessus (sinon : ramassage en s'approchant)
//     glow: 0xff9fc0 | false,              // couleur du halo ; false = aucun halo
//     stack: 8,                            // max par case
//     damage: 12,                          // dégâts d'un coup (événement window 'bt-attack')
//     hold: { model, pos, rot, scale, update(model, dt, t), swing: [{t, p:[x,y,z], r:[x,y,z]}…], swingTime, hitAt },
//                                          // tenable dans la main droite (bouton Hold) ; swing = mouvement du coup (offsets en clés)
//     use: () => true|false                // bouton d'action de l'inventaire (useLabel = son texte)
//   })
// POSER DES OBJETS DANS UN LIEU (une seule fois, le jeu retient ensuite où ils sont : ramassés, jetés, déplacés) :
//   BadTherapist.whenItems(function (items) {
//     items.placeOnce('bathroom-cutters', 'cutter', [[x, z], [x, z]], { floorY: 0 });
//   });
// API : items.add / remove / count / has / list / drop / spawnAt(id, n, x, z, floorY) / placeOnce / clearDrops(id) / hold(id) / use(id)
// Sauvegarde : bt_player_state.misc (BadTherapist.store), donc dans ton export / import JSON.
// ==========================================================================================
import * as THREE from 'three';

export const setupItems = (function () {
const CAN_LITERS = (window.BadTherapistVehicles && window.BadTherapistVehicles.canLiters) || 20;   // contenu d'un bidon (défini dans objects/vehicle.js)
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

const ITEMS_CSS = '.inventory-slot{position:relative;cursor:pointer;overflow:hidden;-webkit-tap-highlight-color:transparent}' +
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
        if (s && Array.isArray(s.order)) s.order.filter(function (id) { return id !== 'jerrycan_empty' && id !== 'toilet_paper'; }).forEach(function (id) { const c = Math.floor(s.counts && s.counts[id]); if (c > 0 && order.length < SLOTS) { order.push(id); counts[id] = c; } });
    }
    function persist() {
        if (!store) return;
        store.set('inventory', { order: order.slice(), counts: Object.assign({}, counts) });
        store.set('drops', savedDrops());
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
        const V = window.BadTherapistVehicles;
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
                toast('+ ' + (got > 1 ? got + ' × ' : '') + defOf(d.id).name, 1500); pop(true);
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
        slotEls.forEach(function (el, i) { el.addEventListener('click', function () { const id = order[i]; selected = id && selected !== id ? id : null; render(); }); });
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
            el.title = d.name; el.classList.toggle('sel', selected === id);
        });
        if (!info) return;
        if (!selected || !has(selected)) { selected = null; info.innerHTML = order.length ? '<span class="ii-e">Tap an item.</span>' : '<span class="ii-e">Nothing here yet.</span>'; return; }
        const d = defOf(selected), n = counts[selected];
        info.innerHTML = '<div class="ii-n">' + d.name + (n > 1 ? ' × ' + n : '') + '</div><div class="ii-d">' + (d.desc || '') + '</div>' +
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
        swingT = 0; hitSent = false;
        const A = audio(); if (!A) return;            // petit « fwip »
        const t0 = A.currentTime, o = A.createOscillator(), g = A.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(420, t0); o.frequency.exponentialRampToValueAtTime(140, t0 + 0.16);
        g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.05, t0 + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.2);
        o.connect(g); g.connect(A.destination); o.start(t0); o.stop(t0 + 0.22);
    }
    function handTick(dt) {
        if (!handRoot) return;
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
                try { window.dispatchEvent(new CustomEvent('bt-attack', { detail: { id: held, damage: dmg, origin: camera.position.clone(), dir: dir } })); } catch (e2) { /* ignore */ }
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
            if (add(d.id, d.n) > 0) { scene.remove(d.g); drops.splice(i, 1); saveDirty = true; saveT = 0.4; pop(true); }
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

    // ---------- boucle ----------
    function update(dt) {
        clock += dt;
        dropTick(dt);
        handTick(dt);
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

