// objects/phone.js : téléphone factice (provisoire). Même signature que l'ancien : buildPhone(scene, { camera, canvas, anchor }).
import * as THREE from 'three';

export function buildPhone(scene, o) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.012, 0.145), new THREE.MeshLambertMaterial({ color: 0x15151a }));
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.128), new THREE.MeshBasicMaterial({ color: 0x0b0d12 }));
    screen.rotation.x = -Math.PI / 2;
    screen.position.y = 0.0065;
    g.add(body); g.add(screen);
    g.position.set(0.1, 0.607, 0);          // sur le plateau de la table de chevet (repère local du meuble)
    g.rotation.y = 0.3;
    (o && o.anchor ? o.anchor : scene).add(g);
    return { group: g, update: function () { } };
}