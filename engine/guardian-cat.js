// ==========================================================================
// engine/guardian-cat.js : LE CHAT GARDIEN DE LA MAISON
// ==========================================================================
// Un chat (modele 3D fait en code) qui vit dans la maison :
//   - premiere partie : le joueur arrive devant la porte VERROUILLEE ; quand il sonne, le chat vient, ouvre la porte, se presente
//     et demande s'il veut entrer (oui / non) ; si oui il le guide et explique les 5 taches ;
//   - ensuite il SUIT le joueur partout (chemin calcule dans les couloirs avec les memes collisions que le joueur) ;
//   - bulle de dialogue au-dessus de sa tete, avec une petite voix « bip » de jeu video ; le joueur ne repond que par des choix ;
//   - il commente les objets quand on s'approche ou qu'on les touche (plusieurs phrases par cas), propose des indices,
//     et un clic sur le chat ouvre le menu d'indices.
// TOUS LES TEXTES AFFICHES SONT EN ANGLAIS (regle du projet). Pour changer une phrase : cherche dans TOPICS / SCRIPT plus bas.
//
// Utilisation (home.js, buildWorld) :
//   const cat = createGuardianCat({ scene, camera, renderer, boxes, outside, floor6, setView });
//   cat.update(dt, time)  dans la boucle ;  cat.getSaveState() / cat.applySaveState(st)  avec la sauvegarde.
// ==========================================================================
import * as THREE from 'three';
import { createCatMind } from './cat-mind.js';

// ─── REGLAGES ────────────────────────────────────────────────────────────
const CAT_SCALE = 1.25;                    // taille du chat (1 = chat normal)
const NAME = 'Guardian';                   // nom affiche dans la bulle
const GOLD = '#cfa95a';
const CELL = 0.2, R_CAT = 0.2;             // grille de chemins
const GX0 = -13.6, GX1 = 13.6, GZ0 = -12.9, GZ1 = 8.4;   // l'interieur de la maison (le chat ne sort jamais)
const NX = Math.ceil((GX1 - GX0) / CELL), NZ = Math.ceil((GZ1 - GZ0) / CELL);
const FOLLOW_DIST = 1.7;                   // distance a laquelle il s'arrete du joueur
const DOOR_SPOT = { x: 0.95, z: -11.45 };  // ou il se met pour ouvrir la porte (hors du balayage du battant)
const REST_SPOT = { x: 1.45, z: -10.9 };   // ou il dort avant la premiere sonnerie
const LOAF_Y = 0.125;                      // de combien le corps descend quand il se couche en boule
const TASKS = [
  'Turn on the switch in the bedroom',
  'Have a dream',
  'Make the dancer work',
  'Unlock at least one letter in the cardboard box',
  'Open the secret room'
];

// ─── OUTILS ──────────────────────────────────────────────────────────────
const rnd = function (a, b) { return a + Math.random() * (b - a); };
const pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
const clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
function angDiff(a, b) { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }
function setSRGB(t) {
  if (THREE.SRGBColorSpace !== undefined && 'colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace;
  else if (THREE.sRGBEncoding !== undefined) t.encoding = THREE.sRGBEncoding;
}
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function IL() { return window.Illusion || {}; }
function hasItem(id) { try { const it = IL().items; return !!(it && it.has && it.has(id)); } catch (e) { return false; } }
function storeGet(k) { try { return !!(IL().store && IL().store.get(k, false)); } catch (e) { return false; } }

// ─── DIALOGUE : TOUT LE TEXTE ────────────────────────────────────────────
// Introduction (premiere sonnerie). Chaque tableau = des bulles qui se suivent toutes seules.
const SCRIPT = {
  wake: ['Mrrp...? Is someone at the door?', 'Someone is ringing...', 'Hold on, I am coming.'],
  hello: ['Chippy.', 'You came back.', 'You condemned this place. You should not be here.'],
  question: 'Do you still want to come in?',
  again: ['Back again?', 'Oh. You again.', 'Changed your mind?'],
  againQuestion: 'So... do you want to come in?',
  yes: 'Yes, let me in', no: "No, I'll leave",
  noReply: ['I see.', 'Maybe that is wise.', 'Ring again if you change your mind.'],
  yesReply: ['...Very well.', 'Stay close and follow me.'],
  explain: [
    'There are a few things to discover in this house.',
    'Nothing too hard. Just find objects and use them.',
    'That is what your inventory is for. It is empty for now.',
    'Here is what you can do:'
  ],
  warning: [
    'But a warning, before you go.',
    'What you find here might be horrible.',
    'Sometimes it is better to stay in the dark.',
    'If you get stuck, I can give you hints. Just ask me.',
    'I will stay close. I will say something if there is something worth saying.'
  ],
  pushes: ['Knocking will not help. The sign says ring.', 'Psst... the bell. Ring the bell.', 'Pushing will not open it. Please ring.', 'The door is locked. Use the bell, stranger.'],
  rebell: ['Oh, it is you.', 'Back so soon?', 'You rang?'],
  allDone: ['That is all five.', 'Now you know what this house was willing to show you.', 'Thank you for keeping me company.']
};
const MOTIVATE = ['You can do this.', 'Take your time. Nothing here is going anywhere.', 'Look closer. Everything here is simple, really.', 'Do not give up. You are closer than you think.', 'Trust your eyes.', 'Every puzzle here is small. Think small.'];
const OFFER = ['You keep coming back here. Want a hint?', 'Stuck? I can tell you what to do.', 'Shall I give you a hint about this?', 'That is the third time... Want a little help?'];
const OFFER_YES = 'Yes, please', OFFER_NO = "No, I'll figure it out";
const DECLINED = ['Good. I believe in you.', 'Fair enough. You will get it.', 'As you wish. I will be quiet.'];
const DONE_LINES = ['Task done! One step closer.', 'Well done. I knew you could.', 'Nicely done.', 'That is another one. Keep going.'];

// ─── LES OBJETS DE LA MAISON ─────────────────────────────────────────────
// Chaque sujet : near = quand on s'approche (explain = 1re fois, ensuite near), touch = quand on le touche (1re fois, 2e fois),
// motivate = a partir du 3e contact ; hint(s) = indice selon l'etat du jeu (fonction qui renvoie une phrase) ; task = numero de tache.
// kind = nom 'userData.kind' des objets de home.js (clic) ; at = position fixe [x, z] (approche) ; hit = point de clic [x, y, z, rayon].
const TOPICS = {
  switch: {
    task: 1, at: [1.05, 0.9], near: 1.7, hit: [1.05, 1.25, 0.03, 0.5],
    explain: ['That old switch by the door...', 'Switches make you wonder what they change.'],
    nearLines: ['That switch is looking at you.', 'Go on. It is only a switch.', 'Old bakelite. Chippy never liked it.'],
    touch: function (s) { return s.dark ? ['...The room did not like that.', 'Every wall has something to say now.'] : ['Back to normal. Or is it?', 'The room is calm again. For now.']; },
    touch2: ['You like flipping it, do you?', 'Again? Careful what you wake up.'],
    hint: function () { return 'The old brown switch on the wall next to the bedroom door. Just flip it.'; }
  },
  bed: {
    task: 2, at: [-6.2, 2.6], near: 2.4,
    explain: ['A bed. Beds are for sleeping.', 'And sometimes for dreaming.'],
    nearLines: ['The bed is waiting for you.', 'Such a soft bed. It makes me sleepy.', 'Dreams live there.'],
    touch: ['Lie down. Close your eyes.', 'It is just a bed. Probably.'],
    touch2: ['Hmm. You are not tired?', 'Go on, lie down.'],
    hint: function () { return 'Click the bed to lie down. Close your eyes and let it take you.'; }
  },
  phone: {
    at: [-7.1, 2.0], near: 1.6, hit: [-7.72, 0.8, 1.75, 0.45],
    explain: ['That phone holds a playlist.', "Songs sorted by Chippy's feelings, one category for each mood.", "Some of them are Zephyr's too."],
    nearLines: ['A playlist for every mood. Chippy was thorough.', 'Music is how she kept her feelings in order.'],
    touch: ['Songs for every kind of day.', 'Listen closely. Songs say what words cannot.'],
    touch2: ['You are curious about her music, hm?']
  },
  journal: {
    kind: ['drawer', 'book'], near: 1.7, at: [-7.3, 1.9],
    explain: ["The little book in the drawer is Chippy's private journal.", 'Her own pages live in her Google account.', 'But you can use it too: write in it, then save the game, and your pages stay with you.'],
    nearLines: ['That journal knows everything.', 'Be gentle with it. It is private.'],
    touch: ['Her intimate journal. Handle it with care.', 'Write something. The save keeps your pages.'],
    touch2: ['Do not forget to save after you write.', 'Words stay if you save them.']
  },
  computer: {
    at: [7.0, 6.2], near: 2.1, hit: [7.7, 1.0, 6.4, 0.9],
    explain: ["That computer shows Zephyr's two YouTube channels, in real time.", 'And you get a notification when something new appears.'],
    nearLines: ['The computer hums softly.', "Zephyr's channels are on that screen, live.", 'Something new might have been posted.'],
    touch: ["Check Zephyr's channels. They update in real time.", 'Keep an eye out for the notification.'],
    touch2: ['That machine never sleeps.']
  },
  musicbox: {
    task: 3, at: [6.9, 1.2], near: 1.8, hit: [6.59, 0.95, 0.29, 0.5],
    explain: function () { return storeGet('musicbox-crank-v1') ? ['The little dancer is ready to dance.'] : ['A music box with a tiny dancer.', 'Pretty, but silent. Something is missing.']; },
    nearLines: function () { return storeGet('musicbox-crank-v1') ? ['Wind it up. She loves to dance.', 'Listen to her music.'] : ['She cannot dance without her winding key.', 'The music box misses something.']; },
    touch: function () { return storeGet('musicbox-crank-v1') ? ['There she goes. Round and round.', 'A lovely tune.'] : ['Nothing happens. The key is missing.', 'It opens, but it will not play.']; },
    touch2: ['Do not give up on her.', 'She will dance. You just need the right piece.'],
    hint: function () { return dancerHint(); }
  },
  theatre: {
    at: [7.6, 1.2], near: 1.6, hit: [7.54, 0.95, 0.29, 0.5],
    explain: ['The little theatre of memories.', "Its curtain opens only after the music box has played. The book on its cushion gathers some of Chippy's memories."],
    nearLines: function () { return storeGet('memory-curtain-v1') ? ['The curtain is open. Take your time with the memories.', 'These are her memories. Be kind to them.'] : ['The curtain is closed. It waits for the music.', 'Something is hiding behind that curtain.']; },
    touch: function () { return storeGet('memory-curtain-v1') ? ['Her memories, kept in a book.', 'Be kind to them.'] : ['The curtain will not open for you yet.', 'Music first. Then the curtain.']; },
    touch2: ['Patience. The music will open it.']
  },
  ward: {
    kind: ['ward', 'plush'], near: 1.9,
    explain: ['A wardrobe. Something soft sleeps inside.'],
    nearLines: ['I do not like that wardrobe much.', 'Open it. I dare you.', 'Something soft is hiding in there.'],
    touch: ['The wardrobe opens and closes. Look inside.', 'Something is sitting in there.'],
    touch2: ['Look closer at what is inside.']
  },
  plush: {
    kind: ['plush'],
    touch: function (s) { return s.plushCut ? ['Poor thing. It was hiding a secret.', 'It does not mind. I think.'] : ['It looks at you.', 'That bunny is hiding something. It feels... lumpy.']; },
    touch2: ['A blade would tell you what is inside.', 'There is something inside it. Something hard.']
  },
  carton: {
    task: 4, kind: ['flapA', 'flapB'], at: null, near: 2.4,
    explain: ['A cardboard box, taped shut.', 'Listen, you might never learn what is inside those envelopes.', 'Chippy locked them with a complicated code. Even if you can read code yourself, you will not find the content there: it is locked in the code too.'],
    nearLines: ['The box is taped shut. Something sharp would help.', 'Chippy sealed it well.', 'What is she keeping in there?'],
    touch: function (s) { return s.cut ? ['The flaps open. Have a look inside.', 'Those envelopes are locked with codes.'] : ['Taped shut. You need something sharp.', 'It will not open with bare hands.']; },
    touch2: ['A cutter would solve this.', 'The tape is the problem. Not the box.'],
    hint: function () { return letterHint(); }
  },
  letters: {
    task: 4, kindPrefix: 'msg',
    touch: ['Each envelope wants a secret code.', 'Do not be discouraged if you cannot open them. You may never know what is inside.'],
    touch2: ['The notes around the envelopes are clues.', 'Think about what the sender wrote.'],
    hint: function () { return letterHint(); }
  },
  fridge: {
    kind: ['fridge', 'kdoor'], near: 2.2,
    explain: ["The fridge door holds pictures by Nikolaj de Mellos Art.", "He is Zephyr's favorite artist."],
    nearLines: ['Nikolaj de Mellos Art. Zephyr adores him.', 'The fridge door is a small gallery.', 'Chippy put those pictures up with magnets.'],
    touch: ["Look at the pictures. Zephyr's favorite artist.", 'Nikolaj de Mellos Art. A fine eye.'],
    touch2: ['Still staring at the fridge? It is a nice gallery.']
  },
  mirror: {
    task: 5, kind: ['mirror', 'gear', 'tubin', 'tubwall', 'plug', 'tap', 'sinktap'], near: 2.0, at: null,
    explain: ['The bathroom. I never liked it in here.', 'That mirror looks stubborn.'],
    nearLines: ['The mirror looks at you. Look back.', 'Something about that mirror bothers me.', 'Do not stare too long.'],
    touch: function (s) { return s.mirrorStage >= 3 ? ['There is something behind the glass. A mechanism.', 'Turn the gear.'] : ['The mirror does not break by itself.', 'It is stronger than it looks.']; },
    touch2: ['A hard hit would crack it.', 'Maybe the kitchen has something heavy.'],
    hint: function () { return secretHint(); }
  },
  hate: {
    kind: ['doll', 'pistol'], near: 2.0,
    explain: ['I do not like this room.', 'Let us not stay long.'],
    nearLines: ['Something in this room hates.', 'Quick. Let us leave.'],
    touch: ['Do not touch that.', 'This room is angry.'],
    touch2: ['Please. Leave it.']
  }
};

// Indices (selon ce que le joueur a deja fait)
function fourState(ctx) { try { return ctx.floor6.fourooms.getSaveState() || {}; } catch (e) { return {}; } }
let _ctx = null;
function dancerHint() {
  const f = fourState(_ctx);
  if (storeGet('musicbox-crank-v1')) return 'The winding key is on the axis. Click the music box to wind it and watch her dance.';
  if (hasItem('music_crank')) return 'You have the winding key! Click the music box to fit it, then wind it up.';
  if (f.plush) return 'The key fell out of the bunny. Look around the wardrobe in the dreamcore room.';
  if (f.ward) return hasItem('cutter') ? 'Hold the cutter with the blade out and strike the bunny inside the wardrobe.' : 'The bunny hides the winding key. You need a blade first. The cutter is somewhere in the bathroom.';
  return 'The winding key is hidden inside the bunny plush in the wardrobe of the dreamcore room. You will need a cutter.';
}
function letterHint() {
  const f = fourState(_ctx);
  if (!f.cut) return hasItem('cutter') ? 'Cut the tape on the cardboard box in the dreamcore room with your cutter.' : 'The box is taped. The cutter is somewhere in the bathroom.';
  if (!f.flapA && !f.flapB) return 'Open the flaps of the cardboard box, then click an envelope.';
  return 'Each envelope asks for a code. The first has 4 characters, the second 15. The notes on the papers are clues.';
}
function secretHint() {
  const BT = IL();
  if (BT.hateDoorOpen) return 'The secret room is already open. Go and see.';
  if ((BT.mirrorStage || 0) >= 3) return 'Turn the gear hidden behind the broken mirror. A tile will slide away.';
  return hasItem('hammer') ? 'Strike the bathroom mirror with the hammer. Several times. Then turn the gear.' : 'Find the hammer on the kitchen counter. Then break the bathroom mirror and turn the gear behind it.';
}
const TASK_HINT = [
  function () { return TOPICS.switch.hint(); },
  function () { return TOPICS.bed.hint(); },
  dancerHint, letterHint, secretHint
];

// ==========================================================================
// MODELE 3D : un chat tigre gris a chaussettes blanches, fait en code
// ==========================================================================
function buildCatModel() {
  const root = new THREE.Group();
  const body = new THREE.Group();           // tout le corps (descend quand il se couche)
  root.add(body);

  function canvasTex(w, h, fn) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    fn(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); setSRGB(t);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    return t;
  }
  const furTex = canvasTex(256, 256, function (g, w, h) {
    g.fillStyle = '#4b443d'; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 9; k++) {                                   // rayures de tigre (bandes qui font le tour du corps / de la queue)
      const y = k * (h / 9) + rnd(-5, 5), th = rnd(9, 16);
      const gr = g.createLinearGradient(0, y - th, 0, y + th);
      gr.addColorStop(0, 'rgba(22,18,16,0)'); gr.addColorStop(0.5, 'rgba(22,18,16,0.7)'); gr.addColorStop(1, 'rgba(22,18,16,0)');
      g.fillStyle = gr; g.fillRect(0, y - th, w, th * 2);
    }
    for (let i = 0; i < 3800; i++) {                                 // poils : petits traits clairs et sombres
      const x = rnd(0, w), y = rnd(0, h), l = rnd(3, 9), light = Math.random() < 0.5;
      g.strokeStyle = light ? 'rgba(150,138,122,' + rnd(0.05, 0.2) + ')' : 'rgba(12,10,9,' + rnd(0.08, 0.25) + ')';
      g.lineWidth = rnd(0.5, 1.2); g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd(-1.5, 1.5), y + l); g.stroke();
    }
  });
  const whiteTex = canvasTex(128, 128, function (g, w, h) {
    g.fillStyle = '#e9e3d6'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) {
      const x = rnd(0, w), y = rnd(0, h);
      g.strokeStyle = 'rgba(' + (Math.random() < 0.5 ? '255,255,250' : '170,160,145') + ',' + rnd(0.08, 0.22) + ')'; g.lineWidth = rnd(0.5, 1);
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd(-1, 1), y + rnd(2, 6)); g.stroke();
    }
  });
  // Une petite lueur propre a chaque materiau : le chat se voit meme dans le noir de la maison (comme le reste des objets), sans ajouter de lumiere
  function mat(map, color, glow, shin) {
    const m = new THREE.MeshPhongMaterial({ map: map || null, color: color, shininess: shin || 6, specular: 0x1a1a1a });
    m.emissive.set(color).multiplyScalar(glow === undefined ? 0.3 : glow);
    if (map) m.emissiveMap = map;
    return m;
  }
  const mFur = mat(furTex, 0xffffff, 0.34);
  const mWhite = mat(whiteTex, 0xffffff, 0.36);
  const mPink = mat(null, 0xc98b8b, 0.4);
  const mNose = mat(null, 0xb87474, 0.4);
  const mDark = mat(null, 0x1a1512, 0.3);
  const mEye = new THREE.MeshPhongMaterial({ color: 0xd9a21b, emissive: 0xb8860b, emissiveIntensity: 0.95, shininess: 90, specular: 0xffffff });
  const mPupil = new THREE.MeshBasicMaterial({ color: 0x050505 });
  const mWhisk = new THREE.MeshBasicMaterial({ color: 0xcfc9bd });

  function ell(m, rx, ry, rz, x, y, z, parent) {
    const me = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 14), m);
    me.scale.set(rx, ry, rz); me.position.set(x, y, z); (parent || body).add(me); return me;
  }
  function cyl(m, r0, r1, h, x, y, z, parent) {
    const me = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 10), m);
    me.position.set(x, y, z); parent.add(me); return me;
  }

  // ── Torse : trois ellipsoides l'un dans l'autre, axe dans le sens de la marche (rayures = anneaux) ──
  const torso = new THREE.Group(); body.add(torso);
  [[0.092, 0.1, 0.13, 0, 0.235, 0.115], [0.088, 0.095, 0.17, 0, 0.232, 0], [0.098, 0.105, 0.14, 0, 0.225, -0.115]].forEach(function (p) {
    const e = ell(mFur, p[0], p[1], p[2], p[3], p[4], p[5], torso); e.rotation.y = Math.PI / 2; e.rotation.z = Math.PI / 2;   // poles sur l'axe z : anneaux de rayures en travers du dos
  });
  ell(mWhite, 0.06, 0.068, 0.06, 0, 0.205, 0.195, torso);          // plastron blanc
  ell(mWhite, 0.07, 0.045, 0.16, 0, 0.14, 0.02, torso);            // ventre clair
  ell(mFur, 0.06, 0.07, 0.07, 0, 0.30, 0.2, torso);                 // cou

  // ── Tete ──
  const neck = new THREE.Group(); neck.position.set(0, 0.325, 0.215); body.add(neck);
  const head = new THREE.Group(); head.position.set(0, 0.01, 0.055); neck.add(head);
  ell(mFur, 0.078, 0.068, 0.072, 0, 0, 0, head);                         // crane
  ell(mFur, 0.058, 0.042, 0.05, 0.046, -0.022, 0.018, head);             // joues
  ell(mFur, 0.058, 0.042, 0.05, -0.046, -0.022, 0.018, head);
  ell(mWhite, 0.04, 0.032, 0.04, 0, -0.026, 0.066, head);                // museau
  ell(mWhite, 0.022, 0.018, 0.03, 0, -0.05, 0.056, head);                // menton
  ell(mNose, 0.011, 0.008, 0.007, 0, -0.012, 0.103, head);               // nez
  const eyes = [];
  [-1, 1].forEach(function (s) {
    const eg = new THREE.Group(); eg.position.set(s * 0.036, 0.012, 0.06); head.add(eg);
    const ball = ell(mEye, 0.0175, 0.0165, 0.012, 0, 0, 0, eg); ball.rotation.y = s * 0.35;
    const pup = ell(mPupil, 0.0042, 0.0135, 0.004, 0, 0, 0.0095, eg);         // pupille en fente
    eg.rotation.y = s * 0.35; eg.userData.pup = pup;
    eyes.push(eg);
    const brow = ell(mFur, 0.02, 0.006, 0.012, s * 0.036, 0.034, 0.066, head); brow.rotation.z = -s * 0.25;
    // oreille : pyramide a 4 faces + interieur rose
    const ear = new THREE.Group(); ear.position.set(s * 0.05, 0.05, -0.004); ear.rotation.set(-0.18, 0, -s * 0.32); head.add(ear);
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.075, 4), mFur); outer.position.y = 0.032; outer.rotation.y = Math.PI / 4; outer.scale.z = 0.55; ear.add(outer);
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.056, 4), mPink); inner.position.set(0, 0.027, 0.01); inner.rotation.y = Math.PI / 4; inner.scale.z = 0.4; ear.add(inner);
    eg.userData.ear = ear;
    // moustaches : trois fils de chaque cote
    for (let k = 0; k < 3; k++) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.0006, 0.0004, 0.1, 4), mWhisk);
      w.rotation.z = Math.PI / 2 + s * (k - 1) * 0.16; w.rotation.y = s * 0.3;
      w.position.set(s * 0.065, -0.02 + (k - 1) * 0.008, 0.085); head.add(w);
    }
  });

  // ── Queue : 8 segments articules (balancement), anneaux de tigre grace a la texture ──
  const tailRoot = new THREE.Group(); tailRoot.position.set(0, 0.25, -0.235); body.add(tailRoot);
  const tailSegs = []; let tp = tailRoot;
  for (let i = 0; i < 8; i++) {
    const r0 = 0.024 - i * 0.0016, r1 = 0.024 - (i + 1) * 0.0016, len = 0.066;
    const seg = new THREE.Group(); tp.add(seg);
    const c = cyl(i === 7 ? mDark : mFur, r1, r0, len, 0, -len / 2, 0, seg); c.rotation.x = 0;
    ell(i === 7 ? mDark : mFur, r1, r1, r1, 0, -len, 0, seg);
    const nx = new THREE.Group(); nx.position.set(0, -len, 0); seg.add(nx);
    tailSegs.push(seg); tp = nx;
  }
  tailRoot.rotation.x = -2.2;                                      // la queue part vers l'arriere et un peu vers le haut (rotation sur x : -y vers -z)

  // ── Pattes : hanche -> cuisse -> genou -> jambe -> patte blanche ──
  const legs = [];
  function makeLeg(x, y, z, front) {
    const hip = new THREE.Group(); hip.position.set(x, y, z); body.add(hip);
    const L1 = front ? 0.1 : 0.11, L2 = front ? 0.105 : 0.1;
    const up = cyl(mFur, front ? 0.026 : 0.034, 0.02, L1, 0, -L1 / 2, 0, hip);
    ell(mFur, front ? 0.03 : 0.04, front ? 0.03 : 0.045, front ? 0.04 : 0.055, 0, -0.012, 0, hip);   // epaule / cuisse bombee
    const knee = new THREE.Group(); knee.position.set(0, -L1, 0); hip.add(knee);
    const low = cyl(mWhite, 0.017, 0.018, L2, 0, -L2 / 2, 0, knee);
    const paw = ell(mWhite, 0.023, 0.016, 0.034, 0, -L2 - 0.004, 0.012, knee);
    legs.push({ hip: hip, knee: knee, front: front, side: Math.sign(x), parts: [up, low] });
  }
  makeLeg(0.058, 0.215, 0.125, true); makeLeg(-0.058, 0.215, 0.125, true);
  makeLeg(0.066, 0.22, -0.135, false); makeLeg(-0.066, 0.22, -0.135, false);
  // pattes avant visibles quand il est couche en boule
  const loafPaws = new THREE.Group(); body.add(loafPaws);
  [-1, 1].forEach(function (s) { ell(mWhite, 0.026, 0.02, 0.05, s * 0.055, 0.02, 0.26, loafPaws); });
  loafPaws.visible = false;

  return { root: root, body: body, torso: torso, neck: neck, head: head, eyes: eyes, tailRoot: tailRoot, tailSegs: tailSegs, legs: legs, loafPaws: loafPaws, matEye: mEye };
}

// ==========================================================================
// CHEMINS : grille + A* a partir des collisions du joueur
// ==========================================================================
function makeNav(boxes) {
  let staticBlocked = null, builtCount = -1, dyn = [];
  const idx = function (ix, iz) { return iz * NX + ix; };
  const cx = function (ix) { return GX0 + (ix + 0.5) * CELL; };
  const cz = function (iz) { return GZ0 + (iz + 0.5) * CELL; };
  const ix_ = function (x) { return Math.floor((x - GX0) / CELL); };
  const iz_ = function (z) { return Math.floor((z - GZ0) / CELL); };
  function hit(x, z, r, b) {
    const nx = Math.max(b.x0, Math.min(x, b.x1)), nz = Math.max(b.z0, Math.min(z, b.z1));
    const dx = x - nx, dz = z - nz; return dx * dx + dz * dz < r * r;
  }
  function boxOn(b) { let a = b.active; if (typeof a === 'function') { try { a = a(); } catch (e) { a = true; } } return a !== false; }
  function build() {
    builtCount = boxes.length; dyn = [];
    const st = [];
    boxes.forEach(function (b) {
      if (!(b.x1 > b.x0 && b.z1 > b.z0)) return;
      if (Object.prototype.hasOwnProperty.call(b, 'active')) dyn.push(b); else st.push(b);
    });
    staticBlocked = new Uint8Array(NX * NZ);
    for (let iz = 0; iz < NZ; iz++) for (let ix = 0; ix < NX; ix++) {
      const x = cx(ix), z = cz(iz);
      for (let k = 0; k < st.length; k++) { if (hit(x, z, R_CAT, st[k])) { staticBlocked[idx(ix, iz)] = 1; break; } }
    }
  }
  function ensure() { if (!staticBlocked || builtCount !== boxes.length) build(); }
  function freeCell(ix, iz) {
    ensure();
    if (ix < 0 || iz < 0 || ix >= NX || iz >= NZ) return false;
    if (staticBlocked[idx(ix, iz)]) return false;
    const x = cx(ix), z = cz(iz);
    for (let k = 0; k < dyn.length; k++) { if (boxOn(dyn[k]) && hit(x, z, R_CAT, dyn[k])) return false; }
    return true;
  }
  function freeAt(x, z) { return freeCell(ix_(x), iz_(z)); }
  function nearestFree(ix, iz) {
    if (freeCell(ix, iz)) return [ix, iz];
    for (let r = 1; r <= 12; r++) {
      let best = null, bd = 1e9;
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        if (!freeCell(ix + dx, iz + dz)) continue;
        const d = dx * dx + dz * dz; if (d < bd) { bd = d; best = [ix + dx, iz + dz]; }
      }
      if (best) return best;
    }
    return null;
  }
  function lineFree(a, b) {
    const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(L / 0.1));
    for (let i = 0; i <= n; i++) { if (!freeAt(a.x + dx * i / n, a.z + dz * i / n)) return false; }
    return true;
  }
  // tas binaire minimal
  function Heap() { this.a = []; }
  Heap.prototype.push = function (it) { const a = this.a; a.push(it); let i = a.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; const t = a[p]; a[p] = a[i]; a[i] = t; i = p; } };
  Heap.prototype.pop = function () { const a = this.a, top = a[0], last = a.pop(); if (a.length) { a[0] = last; let i = 0; for (;;) { let l = 2 * i + 1, r = l + 1, m = i; if (l < a.length && a[l][0] < a[m][0]) m = l; if (r < a.length && a[r][0] < a[m][0]) m = r; if (m === i) break; const t = a[m]; a[m] = a[i]; a[i] = t; i = m; } } return top; };
  Heap.prototype.size = function () { return this.a.length; };

  // Chemin de (sx,sz) vers (gx,gz) ; si le but est inaccessible (porte fermee...), va au point le plus proche. Renvoie [{x,z}...] ou null.
  function path(sx, sz, gx, gz) {
    ensure();
    const s = nearestFree(ix_(sx), iz_(sz)), g = nearestFree(ix_(gx), iz_(gz));
    if (!s || !g) return null;
    const N = NX * NZ, gS = new Float32Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
    const h = function (ix, iz) { const dx = Math.abs(ix - g[0]), dz = Math.abs(iz - g[1]); return (dx + dz) + (1.4142 - 2) * Math.min(dx, dz); };
    const heap = new Heap(), s0 = idx(s[0], s[1]);
    gS[s0] = 0; heap.push([h(s[0], s[1]), s0]);
    let best = s0, bestH = h(s[0], s[1]), n = 0;
    while (heap.size() && n++ < 25000) {
      const cur = heap.pop(), ci = cur[1]; if (closed[ci]) continue; closed[ci] = 1;
      const cxi = ci % NX, czi = (ci / NX) | 0, hh = h(cxi, czi);
      if (hh < bestH) { bestH = hh; best = ci; }
      if (cxi === g[0] && czi === g[1]) { best = ci; break; }
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const nx = cxi + dx, nz = czi + dz;
        if (!freeCell(nx, nz)) continue;
        if (dx && dz && (!freeCell(cxi + dx, czi) || !freeCell(cxi, czi + dz))) continue;     // pas de coupe dans les coins
        const ni = idx(nx, nz); if (closed[ni]) continue;
        const ng = gS[ci] + (dx && dz ? 1.4142 : 1);
        if (ng < gS[ni]) { gS[ni] = ng; from[ni] = ci; heap.push([ng + h(nx, nz), ni]); }
      }
    }
    const pts = []; let c = best;
    while (c !== -1) { pts.push({ x: cx(c % NX), z: cz((c / NX) | 0) }); c = from[c]; }
    pts.reverse();
    if (pts.length) pts[0] = { x: sx, z: sz };
    // lissage : on saute les points intermediaires tant que la ligne droite est libre
    const out = [pts[0]]; let i = 0;
    while (i < pts.length - 1) {
      let j = pts.length - 1;
      while (j > i + 1 && !lineFree(pts[i], pts[j])) j--;
      out.push(pts[j]); i = j;
    }
    return out;
  }
  return { path: path, freeAt: freeAt, lineFree: lineFree, ensure: ensure, nearestFree: function (x, z) { ensure(); const r = nearestFree(ix_(x), iz_(z)); return r ? { x: cx(r[0]), z: cz(r[1]) } : null; } };
}

// ==========================================================================
// LE CHAT
// ==========================================================================
export function createGuardianCat(ctx) {
  _ctx = ctx;
  const scene = ctx.scene, camera = ctx.camera, renderer = ctx.renderer, outside = ctx.outside, floor6 = ctx.floor6;
  const canvasEl = renderer && renderer.domElement;
  const nav = makeNav(ctx.boxes || []);

  // ─── etat sauvegarde ───
  const S = { met: false, shown: false, tasks: [0, 0, 0, 0, 0], zephyr: 0, seen: {} };
  const model = buildCatModel();
  const cat = model.root;
  cat.scale.setScalar(CAT_SCALE);
  cat.position.set(REST_SPOT.x, 0, REST_SPOT.z);
  cat.rotation.y = Math.PI;                         // regarde vers la porte (-z)
  scene.add(cat);
  cat.traverse(function (m) { if (m.isMesh) m.userData.catPart = true; });

  // ─── mouvement ───
  const A = { x: REST_SPOT.x, z: REST_SPOT.z, yaw: Math.PI, path: null, pi: 0, speed: 0, gait: 0, loaf: 1, want: 'loaf', arrive: null, followT: 0, tailT: 0, blinkT: rnd(2, 5), blink: 0, headYaw: 0, headPitch: 0, talk: 0, earT: 0 };
  let mode = 'rest';              // rest | script | follow
  let busy = false;               // une scene (dialogue) est en cours
  let lastBubbleAt = -99, lastNearAt = {}, tNow = 0;
  const counts = {};              // par sujet : near, touch, lastTouch, declined, hints

  // marche vers un point ; promesse resolue a l'arrivee (ou apres 25 s)
  function walkTo(x, z, run) {
    return new Promise(function (resolve) {
      const p = nav.path(A.x, A.z, x, z);
      A.path = p && p.length > 1 ? p : null; A.pi = 1; A.run = !!run; A.arrive = resolve; A.want = 'walk';
      A.timeout = tNow + 25;
      if (!A.path) { A.arrive = null; resolve(); }
    });
  }
  function stopWalk() { A.path = null; if (A.arrive) { const r = A.arrive; A.arrive = null; r(); } A.want = 'stand'; }
  function faceTo(x, z) { A.faceTarget = Math.atan2(x - A.x, z - A.z); }

  // ─── son : petite voix « bip » + miaou ───
  let ac = null;
  function audio() {
    if (!ac) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; try { ac = new AC(); } catch (e) { return null; } }
    if (ac.state === 'suspended') { try { ac.resume(); } catch (e) {} }
    return ac;
  }
  function blip(ch) {
    const a = audio(); if (!a) return;
    const code = ch.toLowerCase().charCodeAt(0), vowel = 'aeiouy'.indexOf(ch.toLowerCase()) >= 0;
    const f = 380 + (code % 11) * 34 + (vowel ? 90 : 0), t0 = a.currentTime;
    const o = a.createOscillator(), o2 = a.createOscillator(), g = a.createGain();
    o.type = 'triangle'; o2.type = 'square';
    o.frequency.setValueAtTime(f, t0); o.frequency.exponentialRampToValueAtTime(f * 1.12, t0 + 0.05);
    o2.frequency.setValueAtTime(f * 2, t0);
    const g2 = a.createGain(); g2.gain.value = 0.18;
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.05, t0 + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.07);
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(a.destination);
    o.start(t0); o2.start(t0); o.stop(t0 + 0.09); o2.stop(t0 + 0.09);
  }
  function meow(len) {
    const a = audio(); if (!a) return;
    len = len || 0.55; const t0 = a.currentTime;
    const o = a.createOscillator(), bp = a.createBiquadFilter(), g = a.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(520, t0); o.frequency.linearRampToValueAtTime(860, t0 + len * 0.35); o.frequency.linearRampToValueAtTime(480, t0 + len);
    bp.type = 'bandpass'; bp.Q.value = 3.5;
    bp.frequency.setValueAtTime(900, t0); bp.frequency.linearRampToValueAtTime(1700, t0 + len * 0.4); bp.frequency.linearRampToValueAtTime(800, t0 + len);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.14, t0 + 0.07); g.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
    o.connect(bp); bp.connect(g); g.connect(a.destination); o.start(t0); o.stop(t0 + len + 0.05);
  }
  function chime() {
    const a = audio(); if (!a) return;
    [0, 4, 7, 12].forEach(function (n, k) {
      const t0 = a.currentTime + k * 0.09, o = a.createOscillator(), g = a.createGain();
      o.type = 'sine'; o.frequency.value = 660 * Math.pow(2, n / 12);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.06, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.5);
      o.connect(g); g.connect(a.destination); o.start(t0); o.stop(t0 + 0.55);
    });
  }

  // ─── interface : bulle, choix, taches ───
  const css = document.createElement('style');
  css.textContent =
    '.gcat-bubble{position:fixed;z-index:9500;left:0;top:0;max-width:min(300px,78vw);padding:10px 14px 11px;border-radius:14px;pointer-events:none;' +
    'background:rgba(16,13,18,.9);border:1px solid rgba(207,169,90,.65);box-shadow:0 6px 24px rgba(0,0,0,.55);color:#f2e7cf;' +
    'font:16px/1.4 Georgia,"Times New Roman",serif;letter-spacing:.01em;opacity:0;transition:opacity .18s;display:none}' +
    '.gcat-bubble.on{opacity:1}.gcat-bubble b{display:block;font:600 10px/1 system-ui,sans-serif;letter-spacing:.22em;text-transform:uppercase;color:' + GOLD + ';margin-bottom:6px}' +
    '.gcat-bubble:after{content:"";position:absolute;left:50%;bottom:-7px;width:12px;height:12px;margin-left:-6px;transform:rotate(45deg);' +
    'background:rgba(16,13,18,.9);border-right:1px solid rgba(207,169,90,.65);border-bottom:1px solid rgba(207,169,90,.65)}' +
    '.gcat-bubble.dock:after{display:none}' +
    '.gcat-choices{position:fixed;z-index:9600;left:50%;bottom:calc(120px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);display:none;flex-direction:column;gap:8px;align-items:stretch;min-width:220px;max-width:86vw}' +
    '.gcat-choices button{padding:11px 18px;border-radius:999px;cursor:pointer;touch-action:manipulation;text-align:center;color:#f2e7cf;background:rgba(16,13,18,.92);' +
    'border:1px solid rgba(207,169,90,.7);font:15px/1.2 Georgia,serif;transition:background .15s,transform .1s}' +
    '.gcat-choices button:hover{background:rgba(60,46,22,.95)}.gcat-choices button:active{transform:scale(.97)}.gcat-choices em{opacity:.55;font-style:normal;margin-right:8px;font-size:12px}' +
    '.gcat-tasks{position:fixed;z-index:9000;left:12px;top:calc(12px + env(safe-area-inset-top,0px));font:13px/1.3 system-ui,sans-serif;color:#f2e7cf;display:none;user-select:none}' +
    '.gcat-tasks .pill{display:inline-block;padding:7px 13px;border-radius:999px;cursor:pointer;background:rgba(16,13,18,.78);border:1px solid rgba(207,169,90,.5);letter-spacing:.06em}' +
    '.gcat-tasks .list{display:none;margin-top:8px;padding:10px 14px;border-radius:12px;background:rgba(16,13,18,.88);border:1px solid rgba(207,169,90,.5);max-width:270px}' +
    '.gcat-tasks.open .list{display:block}.gcat-tasks .list div{padding:3px 0}.gcat-tasks .list .ok{opacity:.5;text-decoration:line-through}' +
    '.gcat-tasks .list span{display:inline-block;width:18px;color:' + GOLD + '}';
  document.head.appendChild(css);

  const bubble = document.createElement('div'); bubble.className = 'gcat-bubble';
  const bubName = document.createElement('b'); bubName.textContent = NAME;
  const bubText = document.createElement('div');
  bubble.appendChild(bubName); bubble.appendChild(bubText); document.body.appendChild(bubble);
  const choicesEl = document.createElement('div'); choicesEl.className = 'gcat-choices'; document.body.appendChild(choicesEl);
  ['pointerdown', 'mousedown', 'touchstart', 'click'].forEach(function (ev) { choicesEl.addEventListener(ev, function (e) { e.stopPropagation(); }); });
  const tasksEl = document.createElement('div'); tasksEl.className = 'gcat-tasks';
  const pill = document.createElement('div'); pill.className = 'pill';
  const list = document.createElement('div'); list.className = 'list';
  tasksEl.appendChild(pill); tasksEl.appendChild(list); document.body.appendChild(tasksEl);
  ['pointerdown', 'mousedown', 'touchstart'].forEach(function (ev) { tasksEl.addEventListener(ev, function (e) { e.stopPropagation(); }); });
  pill.addEventListener('click', function (e) { e.stopPropagation(); tasksEl.classList.toggle('open'); });
  function refreshTasks() {
    const n = S.tasks.reduce(function (a, b) { return a + (b ? 1 : 0); }, 0);
    pill.textContent = 'Tasks ' + n + ' / 5';
    list.innerHTML = '';
    TASKS.forEach(function (t, i) {
      const d = document.createElement('div'); if (S.tasks[i]) d.className = 'ok';
      const s = document.createElement('span'); s.textContent = S.tasks[i] ? '\u2713' : (i + 1) + '.'; d.appendChild(s); d.appendChild(document.createTextNode(t)); list.appendChild(d);
    });
    tasksEl.style.display = 'none';
  }
  refreshTasks();

  // texte qui s'ecrit lettre par lettre avec la voix ; promesse resolue quand la phrase a ete lue
  let bubbleVisible = false, typing = false, curText = '';
  function say(text, opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      curText = text; bubText.textContent = ''; bubbleVisible = true; typing = true; lastBubbleAt = tNow;
      bubble.style.display = 'block'; requestAnimationFrame(function () { bubble.classList.add('on'); });
      A.talk = 1;
      let i = 0;
      (function step() {
        if (curText !== text) { resolve(); return; }
        if (i < text.length) {
          const ch = text[i++]; bubText.textContent = text.slice(0, i);
          if (/[a-z0-9]/i.test(ch) && i % 2 === 0) blip(ch);
          setTimeout(step, ch === '.' || ch === '?' || ch === '!' ? 230 : (ch === ',' ? 120 : 34));
        } else {
          typing = false; A.talk = 0;
          setTimeout(function () { if (curText === text && !opts.keep) hideBubble(); resolve(); }, opts.hold || (1200 + text.length * 38));
        }
      })();
    });
  }
  function hideBubble() { bubble.classList.remove('on'); bubbleVisible = false; setTimeout(function () { if (!bubbleVisible) bubble.style.display = 'none'; }, 200); }
  async function sayAll(lines) { for (let i = 0; i < lines.length; i++) { await say(lines[i], { keep: i < lines.length - 1, hold: i < lines.length - 1 ? 900 + lines[i].length * 30 : undefined }); } }

  // choix : renvoie l'index choisi (le joueur ne peut repondre que comme ca)
  function ask(question, options) {
    return new Promise(function (resolve) {
      try { if (document.exitPointerLock) document.exitPointerLock(); } catch (e) {}
      say(question, { keep: true, hold: 200 }).then(function () {
        choicesEl.innerHTML = '';
        options.forEach(function (label, i) {
          const b = document.createElement('button'); b.type = 'button';
          const em = document.createElement('em'); em.textContent = (i + 1); b.appendChild(em); b.appendChild(document.createTextNode(label));
          b.addEventListener('click', function (e) { e.stopPropagation(); done(i); });
          choicesEl.appendChild(b);
        });
        choicesEl.style.display = 'flex';
        function key(e) { const n = parseInt(e.key, 10); if (n >= 1 && n <= options.length) { e.preventDefault(); e.stopImmediatePropagation(); done(n - 1); } }
        window.addEventListener('keydown', key, true);
        function done(i) {
          window.removeEventListener('keydown', key, true);
          choicesEl.style.display = 'none'; choicesEl.innerHTML = ''; hideBubble(); resolve(i);
        }
      });
    });
  }

  // ─── taches ───
  function markTask(i) {
    if (S.tasks[i]) return;
    S.tasks[i] = 1; refreshTasks(); chime();
    enqueue(function () { return say(pick(DONE_LINES)); });
  }
  function pollTasks() {
    try { if (!S.tasks[0] && floor6.bedroom.isDark()) markTask(0); } catch (e) {}
    try { if (!S.tasks[1] && window.IllusionDream && window.IllusionDream.active) markTask(1); } catch (e) {}
    if (!S.tasks[4] && IL().hateDoorOpen) markTask(4);
  }
  window.addEventListener('illusion-musicbox-play', function () { if (S.met) markTask(2); });
  window.addEventListener('bt-letter-unlocked', function () { if (S.met) markTask(3); });

  // file d'attente : une seule scene a la fois (les commentaires attendent leur tour, au plus 2 en attente)
  const queue = []; let running = false, solo = false;
  function enqueue(fn, low) {
    if (solo) return;
    if (low && (busy || running || queue.length)) return;
    if (queue.length > 2) return;
    queue.push(fn); pump();
  }
  async function pump() {
    if (running) return; running = true;
    while (queue.length) { const fn = queue.shift(); busy = true; try { await fn(); } catch (e) { console.warn('[chat]', e); } busy = false; lastBubbleAt = tNow; }
    running = false;
  }

  // ─── scenes ───
  let introRunning = false, pushes = 0, lastPush = -99;
  async function introScene(first) {
    introRunning = true; solo = true; busy = true; mode = 'script';
    A.want = 'stand'; meow();
    await sayAll(first ? SCRIPT.wake : [pick(SCRIPT.again)]);
    await walkTo(DOOR_SPOT.x, DOOR_SPOT.z); faceTo(0, -14);
    await sleep(400); outside.setLocked(false); outside.setDoorOpen(true); await sleep(1100);
    A.faceTarget = Math.atan2(-0.3 - A.x, -14.9 - A.z);
    if (first) await sayAll(SCRIPT.hello);
    const r = await ask(first ? SCRIPT.question : SCRIPT.againQuestion, [SCRIPT.yes, SCRIPT.no]);
    if (r === 1) {
      await sayAll(SCRIPT.noReply);
      outside.setDoorOpen(false); await sleep(1100); outside.setLocked(true);
      await walkTo(REST_SPOT.x, REST_SPOT.z); A.want = 'loaf'; mode = 'rest';
      introRunning = false; solo = false; busy = false; return;
    }
    S.met = true;
    await sayAll(SCRIPT.yesReply);
    await walkTo(0, -9.6); faceTo(camera.position.x, camera.position.z);
    await say(mind.greet());
    mode = 'follow'; introRunning = false; solo = false; busy = false;
  }
  async function rebellScene() {
    solo = true; busy = true; meow(0.4); await say(pick(SCRIPT.rebell));
    if (!outside.getDoorOpen()) { await walkTo(DOOR_SPOT.x, DOOR_SPOT.z); outside.setDoorOpen(true); await sleep(1000); }
    solo = false; busy = false;
  }
  // appels de home.js
  function onBell() {
    if (introRunning || busy) return;
    if (!S.met) { introScene(!S.rung); S.rung = true; return; }
    if (camera.position.z < -13.1) rebellScene();
  }
  function onKnock() {
    if (S.met || introRunning || busy) return;
    pushes++;
    if (pushes >= 2 && tNow - lastPush > 7) { lastPush = tNow; enqueue(function () { meow(0.3); return say(SCRIPT.pushes[(pushes - 2) % SCRIPT.pushes.length]); }); }
  }

  // ─── commentaires sur les objets ───
  function count(id) { return counts[id] || (counts[id] = { near: 0, touch: 0, lastTouch: -99, declined: 0, hints: 0 }); }
  function worldState() {
    const f = fourState(ctx); let dark = false; try { dark = floor6.bedroom.isDark(); } catch (e) {}
    return { dark: dark, cut: f.cut, plushCut: f.plush, ward: f.ward, mirrorStage: IL().mirrorStage || 0 };
  }
  function lines(v) { return typeof v === 'function' ? v(worldState()) : v; }
  async function offerHint(id) {
    const T = TOPICS[id], c = count(id);
    const r = await ask(pick(OFFER), [OFFER_YES, OFFER_NO]);
    if (r === 0) { c.hints++; await say(T.hint ? T.hint() : pick(MOTIVATE)); await say(pick(MOTIVATE)); c.declined = 0; }
    else { c.declined++; await say(pick(DECLINED)); }
  }
  function onNear(id) {
    if (mind.react(id)) return;
    const T = TOPICS[id], c = count(id); c.near++;
    const taskOpen = T.task && !S.tasks[T.task - 1];
    enqueue(async function () {
      if (c.near === 1 && T.explain) { await sayAll(lines(T.explain)); }
      else if (taskOpen && T.hint && c.near % 3 === 0 && c.declined < 2) { await offerHint(id); }
      else if (T.nearLines) { await say(pick(lines(T.nearLines))); }
      if (id === 'plush') await zephyrQuestion();
    }, true);
  }
  function onTouch(id) {
    const T = TOPICS[id]; if (!T || mind.react(id)) return;
    const c = count(id);
    if (tNow - c.lastTouch > 25) c.touch = 0;                  // on repart de zero si on a laisse l'objet un moment
    c.touch++; c.lastTouch = tNow;
    const taskOpen = T.task && !S.tasks[T.task - 1];
    enqueue(async function () {
      if (false) {
        await sayAll(["That plush...", "It looks like it came out of Zephyr's unsettling little world."]);
        await zephyrQuestion(); return;
      }
      if (c.touch >= 4 && taskOpen && T.hint && c.declined < 2 && c.touch % 2 === 0) { await offerHint(id); return; }
      if (c.touch === 3 || (c.touch > 4 && c.touch % 3 === 0)) { await say(pick(MOTIVATE)); return; }
      if (c.touch === 1 && T.touch) { await say(pick(lines(T.touch))); return; }
      if (T.touch2) { await say(pick(lines(T.touch2))); return; }
      if (T.touch) await say(pick(lines(T.touch)));
    }, true);
  }
  async function zephyrQuestion() {
    return;   // pour le chat, tout le monde est Chippy
    await sleep(500); await say('...');
    const r = await ask('Be honest with me. Are you Zephyr?', ['Yes', 'No']);
    S.zephyr = r === 0 ? 1 : 2;
    if (r === 0) await sayAll(['...I see.', 'Then I am glad you are here.', 'Chippy kept everything for you.']);
    else await sayAll(['Good. Then handle her things gently.', 'Some of them are very fragile.']);
  }
  // clic sur le chat : menu d'indices
  async function catMenu() {
    meow(0.35);
    const open = [], labels = [];
    for (let i = 0; i < 4; i++) if (!S.tasks[i]) { open.push(i); labels.push('Hint: task ' + (i + 1)); }
    if (!S.met) { await say(pick(['Mrrp?', 'Purr...'])); return; }
    if (!open.length) { await say(pick(['You have done everything. I am proud of you.', 'Nothing left to hint. Just enjoy the house.'])); return; }
    labels.push('Never mind');
    const r = await ask('Need a hint?', labels);
    if (r >= open.length) { await say(pick(DECLINED)); return; }
    const t = open[r]; await say(TASK_HINT[t]()); await say(pick(MOTIVATE));
  }

  // ─── detection : clic (toucher) et approche ───
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), tmpV = new THREE.Vector3();
  let downX = 0, downY = 0;
  function visibleChain(o) { for (let p = o; p; p = p.parent) { if (p.visible === false) return false; } return true; }
  function kindOf(obj) { for (let p = obj; p; p = p.parent) { if (p.userData && p.userData.kind) return String(p.userData.kind); if (p.userData && p.userData.catPart) return 'cat'; } return null; }
  function topicForKind(k) {
    for (const id in TOPICS) {
      const T = TOPICS[id];
      if (T.kind && T.kind.indexOf(k) >= 0 && id !== 'ward') return id;
    }
    if (TOPICS.ward.kind.indexOf(k) >= 0) return 'ward';
    if (k.indexOf('msg') === 0) return 'letters';
    return null;
  }
  function onClick(ev) {
    if (!S.met && !introRunning) { /* avant l'entree : seule la porte compte, geree par home.js */ }
    if (Math.hypot(ev.clientX - downX, ev.clientY - downY) > 8) return;
    const r = canvasEl.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera); ray.far = 4.5;
    const hits = ray.intersectObjects(scene.children, true);
    let found = null;
    for (let i = 0; i < hits.length; i++) {
      const h = hits[i]; if (!h.object.isMesh || !visibleChain(h.object)) continue;
      const k = kindOf(h.object);
      if (k === 'cat') { found = { cat: true }; }
      else if (k) { const id = topicForKind(k); if (id) found = { id: id, k: k }; else if (k === 'door' && h.point.z < -12.5 && Math.abs(h.point.x) < 1) found = null; }
      if (!found) {
        for (const id in TOPICS) {
          const hp = TOPICS[id].hit; if (!hp) continue;
          if (h.point.distanceTo(tmpV.set(hp[0], hp[1], hp[2])) < hp[3]) { found = { id: id }; break; }
        }
      }
      break;                                                    // le premier objet touche gagne (le mobilier cache bien)
    }
    if (!found || !S.met) return;
    if (found.cat) { if (!busy && !running) enqueue(catMenu); return; }
    setTimeout(function () { onTouch(found.id); }, 160);        // on laisse l'objet reagir d'abord : on lit l'etat apres le clic
  }
  if (canvasEl) {
    canvasEl.addEventListener('pointerdown', function (e) { downX = e.clientX; downY = e.clientY; }, true);
    canvasEl.addEventListener('click', onClick, true);
  }

  // positions des sujets trouves par leur 'kind' dans la scene (une seule fois, apres la construction)
  const spots = [];
  let scanned = 0, scanAt = 0;
  function scanSpots() {
    scanned++;
    const byKind = {};
    scene.traverse(function (o) {
      const k = o.userData && o.userData.kind; if (!k || typeof k !== 'string' || byKind[k]) return;
      if (!(o.isMesh || o.isGroup)) return;
      const b = new THREE.Box3().setFromObject(o); if (b.isEmpty()) return;
      b.getCenter(tmpV); byKind[k] = { x: tmpV.x, z: tmpV.z };
    });
    spots.length = 0;
    for (const id in TOPICS) {
      const T = TOPICS[id]; if (!T.near && !T.nearLines && !T.explain) continue;
      let p = T.at ? { x: T.at[0], z: T.at[1] } : null;
      if (!p && T.kind) { for (let i = 0; i < T.kind.length && !p; i++) p = byKind[T.kind[i]] || null; }
      if (!p) continue;
      const s = nav.nearestFree(p.x, p.z);
      spots.push({ id: id, x: p.x, z: p.z, sx: s ? s.x : p.x, sz: s ? s.z : p.z, r: T.near || 1.8, inside: false });
    }
  }
  function checkNear() {
    const px = camera.position.x, pz = camera.position.z;
    if (Math.abs(camera.position.y - 1.7) > 1.4) return;
    for (let i = 0; i < spots.length; i++) {
      const sp = spots[i], d = Math.hypot(px - sp.x, pz - sp.z);
      if (d < sp.r && nav.lineFree({ x: px, z: pz }, { x: sp.sx, z: sp.sz })) {
        if (!sp.inside) {
          sp.inside = true;
          if (tNow - (lastNearAt[sp.id] || -999) > 30 && tNow - lastBubbleAt > 6) { lastNearAt[sp.id] = tNow; onNear(sp.id); }
        }
      } else if (d > sp.r + 0.6) sp.inside = false;
    }
  }

  // ─── mise a jour : mouvement, animation, bulle ───
  const headW = new THREE.Vector3();
  function placeBubble() {
    if (!bubbleVisible) return;
    model.head.getWorldPosition(headW); headW.y += 0.2 * CAT_SCALE + 0.12;
    const behindWall = camera.position.z < -13.2 && A.z > -12.95 && !outside.getDoorOpen();          // il parle a travers la porte fermee
    const v = headW.clone().project(camera);
    const w = window.innerWidth, h = window.innerHeight, far = camera.position.distanceTo(headW) > 14;
    if (v.z > 1 || far || behindWall || Math.abs(v.x) > 1.05 || v.y < -1 || v.y > 1.05) {
      bubble.classList.add('dock'); bubble.style.left = (w / 2 - bubble.offsetWidth / 2) + 'px'; bubble.style.top = (h - bubble.offsetHeight - 190) + 'px';
    } else {
      bubble.classList.remove('dock');
      const bw = bubble.offsetWidth, bh = bubble.offsetHeight;
      bubble.style.left = clamp((v.x * 0.5 + 0.5) * w - bw / 2, 8, w - bw - 8) + 'px';
      bubble.style.top = clamp((-v.y * 0.5 + 0.5) * h - bh - 12, 8, h - bh - 8) + 'px';
    }
  }
  function animate(dt) {
    const m = model;
    A.tailT += dt;
    // marche le long du chemin
    let moving = false;
    if (A.path && A.pi < A.path.length) {
      const wp = A.path[A.pi], dx = wp.x - A.x, dz = wp.z - A.z, d = Math.hypot(dx, dz);
      const far = Math.hypot(camera.position.x - A.x, camera.position.z - A.z);
      const spd = A.run || far > 7 ? 3.6 : (far > 3.5 ? 2.2 : 1.25);
      if (d < 0.12) { A.pi++; if (A.pi >= A.path.length) { A.path = null; if (A.arrive) { const r = A.arrive; A.arrive = null; r(); } } }
      else {
        const target = Math.atan2(dx, dz); A.yaw += clamp(angDiff(target, A.yaw), -dt * 7, dt * 7) * 1;
        const turnPenalty = Math.abs(angDiff(target, A.yaw)) > 1.0 ? 0.25 : 1;
        const st = Math.min(d, spd * dt * turnPenalty);
        A.x += Math.sin(A.yaw) * st; A.z += Math.cos(A.yaw) * st;
        A.speed += (spd * turnPenalty - A.speed) * Math.min(1, dt * 8); moving = true;
      }
      if (A.arrive && tNow > A.timeout) { A.path = null; const r = A.arrive; A.arrive = null; r(); }
    }
    if (!moving) A.speed += (0 - A.speed) * Math.min(1, dt * 8);
    // orientation a l'arret
    if (!moving && A.faceTarget !== undefined) A.yaw += clamp(angDiff(A.faceTarget, A.yaw), -dt * 4, dt * 4);
    // se couche en boule quand il attend sans rien faire
    const wantLoaf = !moving && (A.want === 'loaf' || (mode === 'follow' && !busy && A.idleT > 14));
    A.loaf += ((wantLoaf ? 1 : 0) - A.loaf) * Math.min(1, dt * 2.2);
    if (moving) A.idleT = 0; else A.idleT = (A.idleT || 0) + dt;
    cat.position.set(A.x, 0, A.z); cat.rotation.y = A.yaw;
    // corps
    const loaf = A.loaf, stand = 1 - loaf;
    A.gait += dt * (4 + A.speed * 4.6);
    const th = A.gait, amp = clamp(A.speed / 1.4, 0, 1.4);
    m.body.position.y = -LOAF_Y * loaf + (moving ? Math.abs(Math.sin(th * 2)) * 0.007 * amp : Math.sin(tNow * 1.6) * 0.0012);
    m.torso.scale.y = 1 + Math.sin(tNow * 1.9) * 0.012 * stand;
    m.body.rotation.z = moving ? Math.sin(th) * 0.03 * amp : 0;
    m.legs.forEach(function (L, i) {
      const phase = (i === 0 || i === 3) ? 0 : Math.PI, ang = th + phase, sw = Math.sin(ang), lift = Math.max(0, -Math.cos(ang));
      const k = amp * (moving ? 1 : 0);
      if (L.front) { L.hip.rotation.x = sw * 0.62 * k; L.knee.rotation.x = lift * 0.95 * k; }
      else { L.hip.rotation.x = -0.5 + sw * 0.55 * k; L.knee.rotation.x = 1.0 + lift * 0.75 * k; }
      L.hip.scale.y = Math.max(0.02, stand); L.hip.visible = stand > 0.05;
    });
    m.loafPaws.visible = loaf > 0.5;
    // tete : regarde le joueur
    const toP = Math.atan2(camera.position.x - A.x, camera.position.z - A.z), dist = Math.hypot(camera.position.x - A.x, camera.position.z - A.z);
    let hy = clamp(angDiff(toP, A.yaw), -1.1, 1.1); if (dist > 9) hy = 0;
    const hp = clamp(-Math.atan2(camera.position.y - (0.4 - LOAF_Y * loaf), dist) * 0.7, -0.5, 0.35);
    A.headYaw += (hy - A.headYaw) * Math.min(1, dt * 4); A.headPitch += (hp - A.headPitch) * Math.min(1, dt * 4);
    m.neck.rotation.y = A.headYaw * 0.6; m.head.rotation.y = A.headYaw * 0.4;
    m.neck.rotation.x = A.headPitch + (A.talk ? Math.sin(tNow * 14) * 0.03 : 0) + loaf * 0.1;
    m.neck.position.y = 0.325 - loaf * 0.035;
    // oreilles et clignement
    A.blinkT -= dt; if (A.blinkT <= 0) { A.blink = 0.14; A.blinkT = rnd(2.5, 6); }
    A.blink = Math.max(0, A.blink - dt);
    const eyeScale = A.blink > 0 ? 0.08 : (loaf > 0.8 ? 0.45 : 1);
    A.earT -= dt; if (A.earT <= 0) { A.earTw = 0.3; A.earT = rnd(3, 9); } A.earTw = Math.max(0, (A.earTw || 0) - dt);
    m.eyes.forEach(function (eg, i) { eg.scale.y += (eyeScale - eg.scale.y) * Math.min(1, dt * 30); eg.userData.ear.rotation.z = -(i === 0 ? -1 : 1) * 0.32 + (i === 1 ? Math.sin(A.earTw * 30) * 0.18 * Math.min(1, A.earTw * 6) : 0); });
    // queue : balancement doux, plus vif en marche ; enroulee quand il est couche
    const curl = loaf;
    m.tailRoot.rotation.x = -2.2 + loaf * 0.9 + (moving ? -0.3 : 0);
    m.tailRoot.rotation.z = Math.sin(A.tailT * (moving ? 3 : 1.3)) * (moving ? 0.25 : 0.18) + loaf * 0.6;
    m.tailSegs.forEach(function (s, i) { s.rotation.z = Math.sin(A.tailT * (moving ? 3.2 : 1.4) - i * 0.55) * (moving ? 0.13 : 0.1) + curl * 0.22; s.rotation.x = 0.07 + curl * 0.1; });
    // dans la chambre « maudite » (noir complet) : seuls les yeux restent visibles
    let dark = false; try { dark = floor6.bedroom.isDark() && A.z > 0; } catch (e) {}
    m.body.children.forEach(function (c) { if (c !== m.neck) c.visible = !dark && (c !== m.loafPaws || m.loafPaws.visible); });
    m.neck.children.forEach(function (c) { c.visible = true; });
    m.head.children.forEach(function (c) { const isEye = m.eyes.indexOf(c) >= 0; c.visible = !dark || isEye; });
    m.legs.forEach(function (L) { if (dark) L.hip.visible = false; });
  }

  // suit le joueur : chemin jusqu'a lui, on s'arrete a FOLLOW_DIST
  function followStep(dt) {
    A.followT -= dt; if (A.followT > 0 || busy) return; A.followT = 0.55;
    const px = camera.position.x, pz = camera.position.z;
    if (pz < -13.0 || Math.abs(px) > 13.5 || pz > GZ1) { if (!A.path) A.want = 'stand'; return; }   // le joueur est dehors : il attend
    const d = Math.hypot(px - A.x, pz - A.z);
    if (d < FOLLOW_DIST + 0.35 && !A.path) { A.want = A.idleT > 14 ? 'loaf' : 'stand'; faceTo(px, pz); return; }
    if (d < FOLLOW_DIST && A.path) { stopWalk(); return; }
    const p = nav.path(A.x, A.z, px, pz); if (!p || p.length < 2) return;
    // on coupe la fin : il s'arrete a FOLLOW_DIST du joueur
    let L = 0; for (let i = p.length - 1; i > 0; i--) { L += Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z); if (L >= FOLLOW_DIST) { const t = (L - FOLLOW_DIST) / Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z); p[i] = { x: p[i].x + (p[i - 1].x - p[i].x) * t, z: p[i].z + (p[i - 1].z - p[i].z) * t }; p.length = i + 1; break; } }
    if (p.length < 2) return;
    A.path = p; A.pi = 1; A.run = false; A.want = 'walk'; A.arrive = null; A.timeout = 1e9;
  }

  // ─── compatibilite sauvegarde ───
  function legacyEnter() {          // sauvegarde ancienne : le joueur est deja dans la maison
    S.met = true; S.shown = true; mode = 'follow'; outside.setLocked(false);
    const inside = camera.position.z > -12.5;
    const sp = nav.nearestFree(inside ? camera.position.x : 0.9, inside ? Math.max(-12, camera.position.z - 1.5) : -11);
    if (sp) { A.x = sp.x; A.z = sp.z; }
    A.loaf = 0; A.want = 'stand'; refreshTasks();
  }

  const mind = createCatMind({
    scene: scene, camera: camera, floor6: floor6, setView: ctx.setView,
    say: function (t) { enqueue(function () { return say(t); }); },
    isMet: function () { return S.met && !introRunning; },
    choosing: function () { return choicesEl.style.display === 'flex'; },
    moveCat: function (x, z) { stopWalk(); A.x = x; A.z = z; }
  });

  let initDone = false, pollT = 0, nearT = 0;
  return {
    mesh: cat,
    onBell: onBell, onKnock: onKnock,
    isMet: function () { return S.met; },
    update: function (dt, time) {
      dt = Math.min(dt || 0.016, 0.1); tNow += dt;
      if (!initDone) { initDone = true; outside.setLocked(!S.met); if (S.met && mode === 'rest') mode = 'follow'; }
      if (!S.met && !introRunning && camera.position.z > -12.4) legacyEnter();     // arrive dans la maison sans sonner : ancienne sauvegarde
      scanAt -= dt; if ((scanned === 0 && tNow > 1.5) || (scanned > 0 && scanned < 4 && scanAt <= 0 && spots.length < 6)) { scanAt = 4; try { scanSpots(); } catch (e) { console.warn('[chat] scan', e); } }
      pollT -= dt; if (pollT <= 0) { pollT = 0.5; if (S.met) pollTasks(); }
      nearT -= dt; if (nearT <= 0) { nearT = 0.4; if (S.met && !busy && mode === 'follow') checkNear(); }
      if (mode === 'follow') followStep(dt);
      mind.update(dt);
      animate(dt);
      placeBubble();
    },
    getSaveState: function () { return { met: S.met, rung: !!S.rung, shown: S.shown, tasks: S.tasks.slice(), zephyr: S.zephyr, x: A.x, z: A.z }; },
    applySaveState: function (st) {
      if (!st) return;
      S.met = !!st.met; S.rung = !!st.rung; S.shown = !!st.shown; S.zephyr = st.zephyr || 0;
      if (Array.isArray(st.tasks)) S.tasks = st.tasks.slice(0, 5).map(function (v) { return v ? 1 : 0; });
      refreshTasks();
      if (S.met) {
        mode = 'follow'; outside.setLocked(false);
        if (typeof st.x === 'number' && nav.freeAt(st.x, st.z)) { A.x = st.x; A.z = st.z; A.want = 'stand'; A.loaf = 0; }
        else { A.x = camera.position.x; A.z = Math.max(-12, camera.position.z - 1.5); A.loaf = 0; }
      }
    },
    markLegacy: legacyEnter
  };
}
