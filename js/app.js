// Navigation, événements communs et démarrage.
import { compter } from './ecrans/apprend.js';
import { $, A, C, D, E, S, T, actions, avis, chargerDirect, ecran, ecrire, esc, feuille, garder, ico, lieu, lire, n, nav, ouvrir, perdu, premiere, recharger, remplacer } from './noyau.js';
import { synchroniser } from './sources.js';
import './ecrans/accueil.js';
import './ecrans/recharge.js';
import './ecrans/trajet.js';
import './ecrans/statistiques.js';
import './ecrans/divers.js';
import { autourDe } from './ecrans/bornes.js';
import { formVoiture } from './ecrans/vehicule.js';
import { champsTarif, formTarif } from './ecrans/parametres.js';

nav.bienvenue = () => {
  ouvrir('Bienvenue', `<p>Deux réponses et tout est réglé. Tu pourras changer plus tard.</p>${formVoiture()}<p class="petit">Le premier chiffre est la batterie, le second la recharge lente. La 87 kWh est passée de 7 à 11 kW en avril 2025, la 89 kWh se commande depuis septembre 2026. En cas de doute, demande au vendeur.</p>${lieu('ville', 'Ma ville, pour la météo')}${formTarif()}<button class="plein" data-a="pret">Commencer</button>`);
  champsTarif();
};
function position(precis = false) {
  return new Promise((ok, non) => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => ok({ nom: 'Ma position', lat: p.coords.latitude, lon: p.coords.longitude, prec: p.coords.accuracy }), e => non(new Error(e.code === 1 ? 'Position refusée : autorise-la dans les réglages du navigateur.' : 'Position introuvable.')), { timeout: 12000, maximumAge: precis ? 0 : 60000, enableHighAccuracy: precis }) : non(new Error('Position non disponible.')));
}
function poserLieu(k, l) {
  if (k === 'borne') return autourDe(l);
  ecrire(k, l); garder();
  if (k === 'ville') { D.meteo = null; D.meteoErreur = false; chargerDirect().then(majEcran); }
}
Object.assign(actions, {
  fermer: () => { feuille.close(); if (!S.pret) { S.pret = true; garder(); } },
  ville: () => ouvrir('Ma ville', `${lieu('ville', 'Pour la météo et l’autonomie')}<button class="plein" data-a="fini-ville">Valider</button>`),
  'fini-ville': () => { feuille.close(); afficher(); },
  pret: () => { S.pret = true; garder(); feuille.close(); afficher(); },
  async ici(b) { try { const p = await position(); poserLieu(b.dataset.v, p); if (b.dataset.v !== 'borne') afficher(); else if ($('#l-b')) $('#l-b').value = p.nom; } catch (e) { avis(e.message); } },
  async 'reprendre-copie'() { const l = await T.listeCopies(); remplacer(JSON.parse(await T.lireCopie(l[0]))); feuille.close(); afficher(); avis('Tes données sont de retour.'); },
});
document.addEventListener('click', e => {
  const l = e.target.closest('[data-lieu-i]');
  if (l) { const z = l.closest('.lieu-champ'), i = $('input', z), p = z.lieux[+l.dataset.lieuI]; i.value = p.nom; $('.liste', z)?.remove(); poserLieu(i.dataset.lieu, p); return; }
  if (!e.target.closest('.lieu-champ')) document.querySelectorAll('.liste').forEach(x => x.remove());
  const c = e.target.closest('[data-choix]');
  if (c) {
    const v = c.dataset.v, k = c.dataset.choix; ecrire(k, typeof lire(k) === 'number' ? +v : typeof lire(k) === 'boolean' ? v === 'true' : v); garder();
    if (k === 'sim.dc') return actions.preset({ dataset: { v: S.sim.dc ? 'rapide' : 'maison' } });
    c.parentNode.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === c)); majEcran(); return;
  }
  const a = e.target.closest('[data-a]');
  if (a) actions[a.dataset.a](a);
});

let tLieu;
document.addEventListener('input', e => {
  const i = e.target;
  if (i.id === 'cherche') return majEcran();
  if (i.dataset.lieu) {
    const z = i.closest('.lieu-champ'), q = i.value.trim();
    clearTimeout(tLieu); $('.liste', z)?.remove();
    if (q.length < 3) return;
    tLieu = setTimeout(async () => {
      let h;
      try { const l = await A.lieux(q, S.ville); if (i.value.trim() !== q) return; z.lieux = l; h = l.map((p, j) => `<button type="button" data-lieu-i="${j}">${esc(p.nom)}</button>`).join('') || '<p class="petit" style="padding:8px 14px">Aucun lieu trouvé.</p>'; }
      catch { if (i.value.trim() !== q) return; h = '<p class="petit" style="padding:8px 14px">Recherche indisponible.</p>'; }
      $('.liste', z)?.remove(); z.insertAdjacentHTML('beforeend', `<div class="liste">${h}</div>`);
    }, 350);
    return;
  }
  if (i.dataset.coche) { S.coches[i.dataset.coche] = i.checked; return garder(); }
  if (i.dataset.res) { const [j, k] = i.dataset.res.split('.'); S.reseaux[j][k] = i.value === '' && k !== 'prix' ? null : Math.max(0, +i.value || 0); garder(); return majEcran(); }
  const k = i.dataset.k; if (!k) return;
  if (i.type === 'time' && !i.value) return; // champ en cours de saisie
  const av = lire(k);
  ecrire(k, i.type === 'checkbox' ? i.checked : typeof av === 'number' ? C.borne(+i.value || 0, i.min ? +i.min : -Infinity, i.max ? +i.max : Infinity) : i.value);
  if (/^sim\.(kw|prix)$/.test(k)) { S.sim.lieu = 'libre'; document.querySelectorAll('[data-a=preset]').forEach(b => b.setAttribute('aria-pressed', false)); }
  document.querySelectorAll(`[data-o="${k}"]`).forEach(o => o.textContent = n(lire(k)) + o.dataset.u);
  garder();
  if (k === 'tarif.contrat') champsTarif();
  majEcran();
});
feuille.addEventListener('cancel', () => { if (!S.pret) { S.pret = true; garder(); } });
feuille.addEventListener('click', e => { if (e.target === feuille && S.pret) feuille.close(); }); // toucher le fond ferme

// ---------- Navigation ----------
const MENU = [['dashboard', 'Vue d’ensemble', 'layout-dashboard', 'Accueil'], ['trajet', 'Trajets', 'route'], ['recharge', 'Recharge', 'battery-charging'], ['statistiques', 'Statistiques', 'chart-column'], ['bornes', 'Bornes', 'map-pin'], ['vehicule', 'Mon véhicule', 'car'], ['parametres', 'Paramètres', 'settings']];
const AUTRES = [['guide', 'Guide', 'book-open'], ['livraison', 'Livraison', 'list-checks'], ['couts', 'Budget', 'piggy-bank'], ['abos', 'Abonnements', 'credit-card'], ['v2l', 'Brancher un appareil', 'plug']];
const BAS = ['dashboard', 'trajet', 'recharge', 'bornes'];
const ANCIENS = { '': 'dashboard', accueil: 'dashboard', charge: 'recharge/maison', carnet: 'recharge/historique', reglages: 'parametres' }; // anciennes adresses
function menus(nom) {
  const parent = nom === 'voiture' ? 'vehicule' : nom, a = ([k, t, i], c = '') => `<a href="#/${k}" class="${c}" ${k === parent ? 'aria-current="page"' : ''}>${ico(i)}<span>${t}</span></a>`;
  $('#cote').innerHTML = `<a class="marque" href="#/dashboard">${ico('zap')}<span>Mon Scenic</span></a><a href="#/chercher" ${nom === 'chercher' ? 'aria-current="page"' : ''}>${ico('search')}<span>Rechercher</span></a><div>${MENU.map(x => a(x)).join('')}</div><div class="autres">${AUTRES.map(x => a(x)).join('')}</div>`;
  $('#onglets').innerHTML = MENU.filter(x => BAS.includes(x[0])).map(([k, t, i, c]) => a([k, c || t, i])).join('') + `<a href="#/plus" ${BAS.includes(parent) ? '' : 'aria-current="page"'}>${ico('menu')}<span>Plus</span></a>`;
}
function majEcran() { E[nav.nom].maj?.(); }
function afficher() {
  let [nom, arg] = location.hash.replace(/^#\/?/, '').split('/');
  if (nom === 'ouvrir') { // trajet envoyé depuis un autre appareil
    const t = T.lireLien(location.hash.split('/').slice(2).join('/')); if (t) { Object.assign(S.trajet, t); garder(); }
    history.replaceState(null, '', '#/trajet/prevoir'); [nom, arg] = ['trajet', 'prevoir']; setTimeout(() => avis(t ? 'Trajet reçu : touche « Calculer mon trajet ».' : 'Ce lien de trajet est abîmé.'), 300);
  }
  if (Object.hasOwn(ANCIENS, nom)) { history.replaceState(null, '', '#/' + ANCIENS[nom]); [nom, arg] = ANCIENS[nom].split('/'); }
  if (!Object.hasOwn(E, nom)) nom = 'dashboard';
  nav.nom = nom; nav.arg = arg;
  nav.carte?.remove(); nav.carte = null; nav.v3d?.fini(); nav.v3d = null;
  ecran.innerHTML = E[nom].html(arg); ecran.dataset.e = nom;
  menus(nom); compter();
  document.title = `${$('h1')?.textContent || 'Accueil'} – Mon Scenic`;
  majEcran();
  const ong = $('nav.choix [aria-current]'); if (ong) ong.parentNode.scrollLeft = ong.offsetLeft - ong.parentNode.offsetLeft - 40;
  E[nom].apres?.();
  ecran.dataset.pret = location.hash; // écran affiché (repère pour les tests)
}
Object.assign(nav, { afficher, majEcran, position });
let avant = '';
addEventListener('hashchange', () => { if (feuille.open) feuille.close(); afficher(); if (nav.nom !== avant) { scrollTo(0, 0); ecran.focus({ preventScroll: true }); } avant = nav.nom; });
// Le retour sur l'appli met à jour l'heure et la météo
document.addEventListener('visibilitychange', () => { if (!document.hidden) chargerDirect().then(majEcran); });
addEventListener('storage', e => { if (e.key === T.CLE && e.newValue && !feuille.open) { recharger(e.newValue); afficher(); } });

// Sources automatiques : le raccourci iPhone ouvre le site avec ?soc=63&km=12000
const recherche = location.search;
if (recherche) history.replaceState(null, '', location.pathname + location.hash);
const { releves, nb } = await synchroniser(S.releves, { recherche });
if (nb) { S.releves = releves; if (releves.soc) { S.soc = releves.soc.v; if (!S.trajet.programme) S.trajet.soc = C.borne(S.soc, 10, 100); } garder(); }

afficher(); avant = nav.nom;
const copies = await T.listeCopies().catch(() => []);
if (!premiere && !perdu) T.copier(S, C.jourLocal(new Date())).catch(() => {}); // état d'avant les changements du jour
if ((premiere || perdu) && copies.length) ouvrir('Retrouver tes données', `<p>Ce navigateur a perdu tes données, mais une copie automatique du ${new Date(copies[0].slice(0, 10) + 'T12:00').toLocaleDateString('fr-FR')} est encore là.</p><button class="plein" data-a="reprendre-copie">La reprendre</button><div class="boutons"><button data-a="fermer">Repartir de zéro</button></div>`);
else if (!S.pret) nav.bienvenue();
['mon-scenic-cle', 'mon-scenic-voiture'].forEach(k => localStorage.removeItem(k)); // restes de la liaison Smartcar, retirée
navigator.storage?.persist?.().catch(() => {}); // demande au navigateur de ne pas effacer les données
chargerDirect().then(() => { majEcran(); if (nav.nom === 'dashboard') E.dashboard.apres(); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
