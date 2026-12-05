import * as THREE from 'three';

// ==========================================
// BAD THERAPIST — REZ-DE-CHAUSSÉE (rdc.js)
// ==========================================
// Hall d'entrée provisoire : on y arrive en prenant l'ascenseur vers le bas.
// Il est situé sous le couloir (même plan x/z, 18.9 m plus bas) : l'ascenseur
// est donc une vraie cabine qui descend dans une vraie gaine.
//
// Utilisation (voir bedroom.js) :
//   const rdc = buildGroundFloor(scene, { x: 5.5, y: -18.9, z: -19.5, physics, level: 0, sideDoor: { z: -18.75, w: 1.2, h: 2.3 },
//                                         scene, renderer, camera, canvas, streetOffsetX: 400 });
//
// CORRECTIF PORTE : à travers la porte, on voit maintenant la rue en temps réel.
//  - l'entrée de l'immeuble (cadre, vitre orange, poignée) et le corps du bâtiment sont masqués
//    pendant ce rendu (la caméra est "dans" l'immeuble : ils bouchaient la vue) -> opts.portalHide
//  - la neige est dessinée autour de la caméra de la rue -> opts.snow / opts.snowBaseY
// La porte d'entrée est vitrée et s'ouvre au clic. Derrière la vitre, on voit en temps réel
// la rue (la copie de immeuble.js placée en x + streetOffsetX), et en franchissant la porte
// bedroom.js téléporte le joueur devant l'entrée de l'immeuble.

export function buildGroundFloor(parent, opts) {

  const Y = opts.y;
  const X0 = opts.x || 0;            // axe du hall (x monde)
  const Z0 = opts.z;                 // mur de l'ascenseur
  const LEVEL = opts.level === undefined ? 0 : opts.level;
  const physics = opts.physics;
  const STREET_DX = opts.streetOffsetX || 400;   // décalage x : porte du hall -> entrée de la rue
  const STREET_DZ = opts.streetOffsetZ || 0;     // décalage z : idem (0 si le hall et la rue sont alignés en z)
  const SIDE = opts.sideDoor || null;            // { z, w, h } : passage dans le mur droit (escalier)
  const W = 6;
  const LEN = 11;
  const H = opts.wallH || 3.2;
  const Z1 = Z0 + LEN;               // mur de l'entrée

  const root = new THREE.Group();
  root.position.set(X0, Y, 0);
  parent.add(root);

  // ==========================================
  // TEXTURES / MATÉRIAUX
  // ==========================================

  function canvasTex(w, h, fn, rx, ry) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    fn(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (rx) t.repeat.set(rx, ry);
    return t;
  }

  // Carrelage damier gris
  const floorTex = canvasTex(128, 128, function(g, w, h) {
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 2; c++) {
        g.fillStyle = (r + c) % 2 === 0 ? '#8d8b86' : '#5f5d59';
        g.fillRect(c * 64, r * 64, 64, 64);
      }
    }
    for (let i = 0; i < 400; i++) {
      g.fillStyle = 'rgba(255,255,255,' + (Math.random() * 0.05) + ')';
      g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
    g.strokeStyle = 'rgba(0,0,0,0.35)';
    g.lineWidth = 2;
    g.strokeRect(0, 0, w, h);
  }, W / 1.2, LEN / 1.2);

  const wallTex = canvasTex(128, 128, function(g, w, h) {
    g.fillStyle = '#8a857c';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) {
      const v = 110 + Math.random() * 40;
      g.fillStyle = 'rgba(' + v + ',' + (v - 4) + ',' + (v - 12) + ',0.25)';
      g.fillRect(Math.random() * w, Math.random() * h, 3, 3);
    }
  }, 4, 1);

  const mWall = new THREE.MeshLambertMaterial({ map: wallTex, color: 0xc2bdb2 });
  const mFloor = new THREE.MeshLambertMaterial({ map: floorTex, color: 0xd0d0d0 });
  const mCeil = new THREE.MeshLambertMaterial({ color: 0x77736c });
  const mMetal = new THREE.MeshLambertMaterial({ color: 0x7d8288 });
  const mMetalDark = new THREE.MeshLambertMaterial({ color: 0x3e4247 });
  const mTrim = new THREE.MeshLambertMaterial({ color: 0x3a3631 });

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

  const zMid = (Z0 + Z1) / 2;
  plane(W, LEN, mFloor, 0, -0.01, zMid, -Math.PI / 2);
  plane(W, LEN, mCeil, 0, H, zMid, Math.PI / 2);

  plane(LEN, H, mWall, -W / 2, H / 2, zMid, 0, Math.PI / 2);
  if (!SIDE) {
    plane(LEN, H, mWall, W / 2, H / 2, zMid, 0, -Math.PI / 2);
  } else {
    // Mur droit percé d'un passage vers l'escalier
    const a = SIDE.z - SIDE.w / 2, b = SIDE.z + SIDE.w / 2;
    plane(a - Z0, H, mWall, W / 2, H / 2, (Z0 + a) / 2, 0, -Math.PI / 2);
    plane(Z1 - b, H, mWall, W / 2, H / 2, (b + Z1) / 2, 0, -Math.PI / 2);
    plane(SIDE.w, H - SIDE.h, mWall, W / 2, SIDE.h + (H - SIDE.h) / 2, SIDE.z, 0, -Math.PI / 2);
    box(0.12, SIDE.h, 0.08, mMetalDark, W / 2 - 0.04, SIDE.h / 2, a - 0.04);
    box(0.12, SIDE.h, 0.08, mMetalDark, W / 2 - 0.04, SIDE.h / 2, b + 0.04);
    box(0.12, 0.08, SIDE.w + 0.16, mMetalDark, W / 2 - 0.04, SIDE.h + 0.04, SIDE.z);
    // Panneau « STAIRS » au-dessus du passage
    const stc = canvasTex(128, 48, function(g, w, h) {
      g.fillStyle = '#1c5a34'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#f2f2f2'; g.font = 'bold 28px monospace';
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('STAIRS', w / 2, h / 2 + 1);
    });
    const stSign = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.22), new THREE.MeshBasicMaterial({ map: stc }));
    stSign.rotation.y = -Math.PI / 2;
    stSign.position.set(W / 2 - 0.02, SIDE.h + 0.3, SIDE.z);
    root.add(stSign);
  }

  // Plinthes
  box(0.05, 0.12, LEN, mTrim, -W / 2 + 0.025, 0.06, zMid);
  if (!SIDE) {
    box(0.05, 0.12, LEN, mTrim, W / 2 - 0.025, 0.06, zMid);
  } else {
    const pa = SIDE.z - SIDE.w / 2, pb = SIDE.z + SIDE.w / 2;
    box(0.05, 0.12, pa - Z0, mTrim, W / 2 - 0.025, 0.06, (Z0 + pa) / 2);
    box(0.05, 0.12, Z1 - pb, mTrim, W / 2 - 0.025, 0.06, (pb + Z1) / 2);
  }

  // ==========================================
  // PORTE D'ENTRÉE : double porte vitrée coulissante + vue sur la rue
  // ==========================================

  const doorW = 2.0, doorH = 2.4;
  const sideW = W / 2 - doorW / 2;
  plane(sideW, H, mWall, -(doorW / 2 + sideW / 2), H / 2, Z1, 0, Math.PI);
  plane(sideW, H, mWall, (doorW / 2 + sideW / 2), H / 2, Z1, 0, Math.PI);
  plane(doorW, H - doorH, mWall, 0, doorH + (H - doorH) / 2, Z1, 0, Math.PI);

  // Cadre
  box(0.1, doorH, 0.12, mMetalDark, -doorW / 2 - 0.05, doorH / 2, Z1 - 0.04);
  box(0.1, doorH, 0.12, mMetalDark, doorW / 2 + 0.05, doorH / 2, Z1 - 0.04);
  box(doorW + 0.2, 0.1, 0.12, mMetalDark, 0, doorH + 0.05, Z1 - 0.04);
  box(doorW, 0.03, 0.12, mMetalDark, 0, 0.015, Z1 - 0.04);

  // Deux vantaux vitrés
  const leafW = doorW / 2;
  const mGlassLeaf = new THREE.MeshBasicMaterial({
    color: 0xa8bcc8, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide
  });

  function makeLeaf(x, handleSide) {
    const g = new THREE.Group();
    g.position.set(x, doorH / 2, Z1 - 0.06);
    function lb(w, h, d, mat, px, py, pz) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(px, py, pz);
      g.add(m);
    }
    lb(leafW, 0.07, 0.05, mMetalDark, 0, doorH / 2 - 0.035, 0);
    lb(leafW, 0.12, 0.05, mMetalDark, 0, -doorH / 2 + 0.06, 0);
    lb(0.05, doorH, 0.05, mMetalDark, -leafW / 2 + 0.025, 0, 0);
    lb(0.05, doorH, 0.05, mMetalDark, leafW / 2 - 0.025, 0, 0);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(leafW - 0.1, doorH - 0.2), mGlassLeaf);
    g.add(glass);
    lb(0.03, 0.6, 0.03, mMetal, handleSide * (leafW / 2 - 0.12), 0, -0.05);
    root.add(g);
    return g;
  }
  const leafL = makeLeaf(-leafW / 2, 1);
  const leafR = makeLeaf(leafW / 2, -1);

  // Porte : état et animation (0 = fermée, 1 = ouverte)
  let doorState = 0;
  let doorTarget = 0;
  const DOOR_SLIDE = leafW - 0.05;

  // ------------------------------------------
  // Vue en temps réel sur la rue (portail)
  // ------------------------------------------
  const doorPane = new THREE.Mesh(
    new THREE.PlaneGeometry(doorW, doorH),
    new THREE.MeshBasicMaterial({ color: 0x9aa8b0 })
  );
  doorPane.rotation.y = Math.PI;
  doorPane.position.set(0, doorH / 2, Z1 + 0.02);
  root.add(doorPane);

  let portal = null;
  if (opts.renderer && opts.camera) {

    const renderer = opts.renderer;
    const camera = opts.camera;
    const mainScene = opts.scene || parent;

    const size = new THREE.Vector2();
    renderer.getDrawingBufferSize(size);
    const rtOpts = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      generateMipmaps: false
    };
    let rt;
    try {
      rt = THREE.WebGLMultisampleRenderTarget
        ? new THREE.WebGLMultisampleRenderTarget(size.x, size.y, rtOpts)
        : new THREE.WebGLRenderTarget(size.x, size.y, rtOpts);
    } catch (e) {
      rt = new THREE.WebGLRenderTarget(size.x, size.y, rtOpts);
    }
    rt.texture.encoding = THREE.sRGBEncoding;

    const uniforms = {
      tMap: { value: rt.texture },
      uRes: { value: new THREE.Vector2(size.x, size.y) }
    };
    doorPane.material = new THREE.ShaderMaterial({
      uniforms: uniforms,
      side: THREE.FrontSide,
      vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform sampler2D tMap; uniform vec2 uRes; void main(){ gl_FragColor = vec4(texture2D(tMap, gl_FragCoord.xy / uRes).rgb, 1.0); }'
    });

    const outCam = new THREE.PerspectiveCamera(camera.fov, camera.aspect, camera.near, camera.far);
    const frustum = new THREE.Frustum();
    const projMat = new THREE.Matrix4();
    const sphere = new THREE.Sphere();
    const wp = new THREE.Vector3();

    portal = {
      render: function() {
        camera.updateMatrixWorld();
        doorPane.updateWorldMatrix(true, false);
        doorPane.getWorldPosition(wp);
        sphere.set(wp, 2.2);
        projMat.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
        frustum.setFromProjectionMatrix(projMat);
        if (!frustum.intersectsSphere(sphere)) return;

        renderer.getDrawingBufferSize(size);
        if (size.x !== uniforms.uRes.value.x || size.y !== uniforms.uRes.value.y) {
          rt.setSize(size.x, size.y);
          uniforms.uRes.value.copy(size);
        }

        // Même caméra que le joueur, décalée vers la copie de la rue
        outCam.fov = camera.fov;
        outCam.aspect = camera.aspect;
        outCam.near = camera.near;
        outCam.far = camera.far;
        outCam.updateProjectionMatrix();
        outCam.position.copy(camera.position);
        outCam.position.x += STREET_DX;
        outCam.position.z += STREET_DZ;
        outCam.quaternion.copy(camera.quaternion);
        outCam.updateMatrixWorld(true);

        const prevRT = renderer.getRenderTarget();
        const hide = (typeof opts.portalHide === 'function' ? opts.portalHide() : opts.portalHide) || [];
        const hidden = [];
        hide.forEach(function(o) {
          if (o && o.visible) { o.visible = false; hidden.push(o); }
        });

        doorPane.visible = false;
        renderer.setRenderTarget(rt);

        const draw = function() { renderer.render(mainScene, outCam); };
        if (opts.snow && opts.snow.withView) {
          opts.snow.withView(null, outCam.position, opts.snowBaseY || 0, draw);
        } else {
          draw();
        }

        renderer.setRenderTarget(prevRT);
        doorPane.visible = true;
        hidden.forEach(function(o) { o.visible = true; });
      }
    };
  }

  // ------------------------------------------
  // Clic sur la porte : ouvrir / fermer
  // ------------------------------------------
  // La porte est automatique (voir update) : elle s'ouvre quand quelqu'un s'approche,
  // du hall comme de la rue, et se referme quand il n'y a plus personne.

  // ==========================================
  // BOÎTES AUX LETTRES (mur droit)
  // ==========================================

  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 6; c++) {
      const b = box(0.08, 0.24, 0.32, mMetal, W / 2 - 0.05, 1.0 + r * 0.28, Z0 + 3.0 + c * 0.36);
      b.rotation.y = 0;
      box(0.02, 0.05, 0.12, mMetalDark, W / 2 - 0.1, 1.04 + r * 0.28, Z0 + 3.0 + c * 0.36);
    }
  }

  // Plaque "RDC" près de l'ascenseur
  const rdcTex = canvasTex(128, 64, function(g, w, h) {
    g.fillStyle = '#2a2d31';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#e8e8e8';
    g.font = 'bold 40px monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('G', w / 2, h / 2);
  });
  const rdcSign = new THREE.Mesh(
    new THREE.PlaneGeometry(0.5, 0.25),
    new THREE.MeshBasicMaterial({ map: rdcTex })
  );
  rdcSign.rotation.y = Math.PI / 2;
  rdcSign.position.set(-W / 2 + 0.01, 1.9, Z0 + 1.4);
  root.add(rdcSign);

  // ==========================================
  // LUMIÈRES
  // ==========================================

  [Z0 + 3.5, Z0 + 8].forEach(function(z) {
    const panel = new THREE.Mesh(
      new THREE.PlaneGeometry(0.9, 0.35),
      new THREE.MeshBasicMaterial({ color: 0xfff0d8 })
    );
    panel.rotation.x = Math.PI / 2;
    panel.position.set(0, H - 0.01, z);
    root.add(panel);

    const pl = new THREE.PointLight(0xffe8c8, 0.5, 9);
    pl.position.set(0, H - 0.4, z);
    root.add(pl);
  });

  // ==========================================
  // COLLISIONS (niveau 0)
  // ==========================================

  if (physics) {
    physics.add({ x0: X0 - W / 2 - 0.6, x1: X0 - W / 2, z0: Z0 - 0.6, z1: Z1 + 0.6, level: LEVEL });
    if (!SIDE) {
      physics.add({ x0: X0 + W / 2, x1: X0 + W / 2 + 0.6, z0: Z0 - 0.6, z1: Z1 + 0.6, level: LEVEL });
    } else {
      // Mur mince : de l'autre côté il y a l'escalier (praticable), pas du vide
      physics.add({ x0: X0 + W / 2 - 0.05, x1: X0 + W / 2 + 0.05, z0: Z0 - 0.6, z1: SIDE.z - SIDE.w / 2, level: LEVEL });
      physics.add({ x0: X0 + W / 2 - 0.05, x1: X0 + W / 2 + 0.05, z0: SIDE.z + SIDE.w / 2, z1: Z1 + 0.6, level: LEVEL });
    }
    physics.add({ x0: X0 - W / 2 - 0.6, x1: X0 - doorW / 2, z0: Z1 - 0.1, z1: Z1 + 0.6, level: LEVEL });
    physics.add({ x0: X0 + doorW / 2, x1: X0 + W / 2 + 0.6, z0: Z1 - 0.1, z1: Z1 + 0.6, level: LEVEL });
    physics.add({
      x0: X0 - doorW / 2, x1: X0 + doorW / 2, z0: Z1 - 0.15, z1: Z1 + 0.15, level: LEVEL,
      active: function() { return !(doorState > 0.85); }
    });
  }

  return {
    x: X0,
    width: W,
    wallH: H,
    wallMaterial: mWall,
    doorZ: Z1,
    door: {
      isOpen: function() { return doorState > 0.85; },
      amount: function() { return doorState; },
      setOpen: function(v) { doorTarget = v ? 1 : 0; doorState = v ? 1 : doorState; }
    },
    // active = le joueur est dans le hall (sert à économiser le rendu de la rue)
    update: function(dt, time, active) {
      // Capteur : quelqu'un près de la porte (côté hall ou côté rue) -> ouverte, sinon fermée
      if (typeof opts.isNear === 'function') doorTarget = opts.isNear() ? 1 : 0;
      if (doorState < doorTarget) doorState = Math.min(doorTarget, doorState + dt / 0.7);
      else if (doorState > doorTarget) doorState = Math.max(doorTarget, doorState - dt / 0.9);
      const e = doorState * doorState * (3 - 2 * doorState);
      leafL.position.x = -leafW / 2 - DOOR_SLIDE * e;
      leafR.position.x = leafW / 2 + DOOR_SLIDE * e;
      if (portal && active) portal.render();
    }
  };
}

// ==========================================
// ENVELOPPE DU REZ-DE-CHAUSSÉE : LE MÊME RECTANGLE QUE L'ÉTAGE 6
// ==========================================
// Le hall (6 x 11) et la cage d'escalier ne bougent pas. On comble les vides autour avec des volumes
// fermés (jamais visités) pour que le rez-de-chaussée ait la même emprise que l'étage 6 :
//   x de -halfW à +halfW, z de la cage d'escalier (zBack) jusqu'à la façade (zFront).
// o = { y, wallH, halfW, zBack, zFront, hallFrontZ (= rdc.doorZ), coreHalf, color }
export function buildGroundShell(parent, o) {
  const Y = o.y;
  const H = o.wallH || 3.2;
  const HW = o.halfW;
  const zB = o.zBack, zF = o.zFront;
  const CORE = o.coreHalf || 3.26;        // hall (±3) + cage d'escalier (±3.2) + marge
  const zHall = o.hallFrontZ;             // mur de l'entrée du hall
  const mat = new THREE.MeshLambertMaterial({ color: o.color || 0x5a544d, emissive: 0x0b0a09 });
  const g = new THREE.Group();
  g.name = 'ground-shell';
  parent.add(g);

  function slab(x0, x1, z0, z1, y0, y1) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
    m.position.set((x0 + x1) / 2, Y + (y0 + y1) / 2, (z0 + z1) / 2);
    m.raycast = function() {};            // jamais cliquable
    g.add(m);
  }

  slab(CORE, HW, zB, zF, -0.3, H);                    // flanc droit : toute la profondeur
  slab(-HW, -CORE, zB, zF, -0.3, H);                  // flanc gauche
  slab(-CORE, CORE, zHall + 0.06, zF, -0.3, H);       // devant le hall, jusqu'à la façade
  slab(-HW, HW, zHall, zF, H, H + 0.25);              // toit de la partie avant (la cage monte librement au-dessus du hall)
  slab(-HW, HW, zB, zF, -0.3, -0.03);                 // plancher d'ensemble

  return { group: g };
}
