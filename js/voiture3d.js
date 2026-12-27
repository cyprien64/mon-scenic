// Maquette 3D de la voiture. Chargée seulement quand on ouvre l'écran « Ma voiture ».
import * as T from '../lib/three/three.min.js';

// Points à toucher, en mètres : x vers l'avant, y vers la gauche, z vers le haut (repère de 3d/voiture.py)
const P = (x, y, z) => new T.Vector3(x, z, -y);
export const POINTS = {
  trappe: { p: P(1.08, -.92, .85), vue: P(4.2, -3.6, 1.5) },
  avant: { p: P(2.24, 0, .60), vue: P(5.6, -1.4, 1.2) },
  retros: { p: P(.80, -1.06, 1.08), vue: P(3.2, -4.2, 1.7) },
  arriere: { p: P(-2.12, 0, .84), vue: P(-5.6, 1.6, 1.5) },
  feux: { p: P(2.02, -.66, .83), vue: P(5, -3, 1.1) },
  coffre: { p: P(-1.92, 0, 1.22), vue: P(-5.2, -2.6, 2) },
  roues: { p: P(-1.39, -.90, .36), vue: P(-3, -4.8, 1) },
  pneus: { p: P(1.39, .90, .36), vue: P(3, 4.8, 1) },
};
// Studio photo : pièce sombre et grands panneaux lumineux, pour dessiner les lignes d'une carrosserie noire
function studio() {
  const sc = new T.Scene(), g = new T.PlaneGeometry(1, 1); sc.background = new T.Color(0x6f7a86);
  const panneau = (c, force, x, y, z, l, h) => { const o = new T.Mesh(g, new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(force), side: 2 })); o.position.set(x, y, z); o.scale.set(l, h, 1); o.lookAt(0, .8, 0); sc.add(o); };
  panneau(0xffffff, 6, .01, 8, 0, 9, 1.6); panneau(0xeaf3ff, 3, 0, 6, 6.5, 11, 1.1); panneau(0xeaf3ff, 3, 0, 6, -6.5, 11, 1.1);
  panneau(0xffffff, 5, 0, 3.4, 10, 14, 1.7); panneau(0xffffff, 5, 0, 3.4, -10, 14, 1.7);
  panneau(0xf2f7ff, 5, 10, 3, 2, 7, 1.8); panneau(0xf2f7ff, 4.5, -10, 3, -2, 7, 1.8); panneau(0x59626c, .5, 0, -3, .01, 24, 24);
  return sc;
}
export async function monter(z, { choisi, calme }) {
  const rendu = new T.WebGLRenderer({ antialias: true, alpha: true }); // lève une erreur si la 3D n'est pas disponible
  rendu.setPixelRatio(Math.min(2, devicePixelRatio)); rendu.toneMapping = T.ACESFilmicToneMapping; rendu.toneMappingExposure = 1.15;
  const sc = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, .1, 60), pm = new T.PMREMGenerator(rendu);
  sc.environment = pm.fromScene(studio(), .012).texture; sc.environmentIntensity = 1.1;
  const sol = new T.DirectionalLight(0xffffff, 1.2); sol.position.set(3, 7, 4); sc.add(sol);
  // Ombre peinte sous la voiture : même rendu sur tous les téléphones
  const toile = document.createElement('canvas'); toile.width = 256; toile.height = 128; const x = toile.getContext('2d'); x.scale(2, 1);
  const d = x.createRadialGradient(64, 64, 8, 64, 64, 64); d.addColorStop(0, '#000c'); d.addColorStop(.62, '#0008'); d.addColorStop(1, '#0000'); x.fillStyle = d; x.fillRect(0, 0, 128, 128);
  const tex = new T.CanvasTexture(toile), ombre = new T.Mesh(new T.PlaneGeometry(5.9, 2.9), new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })); ombre.rotation.x = -Math.PI / 2; sc.add(ombre);
  let auto;
  const fini = () => { arret(); vus.disconnect(); taille.disconnect(); ctl.dispose(); sc.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); tex.dispose(); sc.environment.dispose(); pm.dispose(); rendu.dispose(); rendu.forceContextLoss(); z.replaceChildren(); };
  const ctl = new T.OrbitControls(cam, rendu.domElement);
  Object.assign(ctl, { enableDamping: true, enablePan: false, minDistance: 4.5, maxDistance: 12, maxPolarAngle: 1.53, autoRotate: !calme, autoRotateSpeed: .7 }); ctl.target.set(0, .7, 0);
  rendu.domElement.style.touchAction = 'pan-y'; // le doigt vertical continue de faire défiler la page
  ctl.addEventListener('start', () => { ctl.autoRotate = false; but = null; });
  cam.position.copy(P(5, -4.3, 1.7)); rendu.domElement.setAttribute('aria-hidden', 'true');
  const feux = [], points = Object.entries(POINTS).map(([id, q], i) => {
    const b = document.createElement('button'); b.className = 'point'; b.textContent = i + 1; b.dataset.point = id; b.addEventListener('click', () => choisi(id)); return { b, q };
  });
  let but = null, trappe, actif = false, demande = 0, dernier = 0;
  const v = new T.Vector3(), w = new T.Vector3();
  function image(t) {
    demande = actif ? requestAnimationFrame(image) : 0;
    const dt = Math.min(.1, (t - dernier) / 1000); dernier = t;
    if (but) { cam.position.lerp(but, calme ? 1 : 1 - Math.exp(-4 * dt)); if (cam.position.distanceTo(but) < .03) but = null; }
    ctl.update(dt);
    if (trappe?.allume) trappe.material.emissiveIntensity = calme ? .9 : .6 + .5 * Math.sin(t / 250);
    rendu.render(sc, cam);
    const L = z.clientWidth, H = z.clientHeight;
    for (const { b, q } of points) { // un point caché derrière la voiture s'efface
      v.copy(q.p).project(cam); w.copy(q.p).setY(0).normalize();
      const face = w.dot(cam.position.clone().setY(0).normalize()) > -.12 || cam.position.y > 6;
      b.style.transform = `translate(${(v.x + 1) / 2 * L - 22}px,${(1 - v.y) / 2 * H - 22}px)`; b.style.opacity = face ? 1 : 0; b.style.visibility = face ? 'visible' : 'hidden';
    }
  }
  const arret = () => { actif = false; cancelAnimationFrame(demande); demande = 0; };
  const marche = () => { if (!actif) { actif = true; dernier = performance.now(); demande = requestAnimationFrame(image); } };
  const taille = new ResizeObserver(() => { const L = z.clientWidth, H = z.clientHeight; if (!L || !H) return; cam.aspect = L / H; cam.fov = Math.min(46, Math.max(26, 2 * Math.atan(.46 / cam.aspect) * 180 / Math.PI)); /* toute la longueur tient en largeur */ cam.updateProjectionMatrix(); rendu.setSize(L, H); });
  const vus = new IntersectionObserver(e => e[0].isIntersecting ? marche() : arret()); // aucune image calculée hors de l'écran
  try { auto = (await new T.GLTFLoader().loadAsync('3d/voiture.glb')).scene; } catch (e) { fini(); throw e; }
  auto.traverse(o => {
    if (!o.isMesh) return;
    const m = o.material.name;
    if (o.material.transparent) { o.material.depthWrite = false; o.renderOrder = m === 'Vitre' ? 2 : 3; } // on voit l'habitacle à travers
    if (/^Feu/.test(m)) { feux.push(o.material); o.material.jour = o.material.emissiveIntensity; }
    if (m === 'Trappe') { trappe = o; o.material.emissive = new T.Color(0x2f8bff); o.material.emissiveIntensity = 0; }
  });
  sc.add(auto); z.replaceChildren(rendu.domElement, ...points.map(x => x.b)); taille.observe(z); vus.observe(z);
  return {
    fini,
    vers(id) { ctl.autoRotate = false; but = (id === 'dessus' ? P(-.02, 0, 8.6) : id ? POINTS[id].vue : P(5, -4.3, 1.7)).clone(); if (trappe) { trappe.allume = id === 'trappe'; if (!trappe.allume) trappe.material.emissiveIntensity = 0; } points.forEach(x => x.b.setAttribute('aria-pressed', x.b.dataset.point === id)); },
    nuit(n) { sc.environmentIntensity = n ? .45 : 1.1; sol.intensity = n ? .3 : 1.2; for (const m of feux) m.emissiveIntensity = m.jour * (n ? 3.5 : 1); },
  };
}
