import { $, C, E, S, T, actions, avis, champ, choix, coche, curseur, dateFr, esc, garder, ico, ilYA, lien, lieu, liste, n, nav, prov, remplacer, retour, telecharger, titre, A, ouvrir } from '../noyau.js';
import { SOURCES } from '../sources.js';
import { formVoiture } from './vehicule.js';
import { cleVoiture } from './connexion.js';

export const formTarif = () => `${liste('tarif.contrat', 'Mon contrat', { base: 'Prix unique', hphc: 'Heures pleines et creuses', tempo: 'EDF Tempo' })}<div id="tarif"></div>`;
export function champsTarif() {
  if (!$('#tarif')) return;
  const c = S.tarif.contrat;
  $('#tarif').innerHTML = c === 'base' ? champ('tarif.base', 'Prix du kWh (€)') : c === 'hphc' ? `<div class="deux">${champ('tarif.hp', 'Heures pleines (€)')}${champ('tarif.hc', 'Heures creuses (€)')}</div>${S.tarif.plages.map((_, i) => `<div class="deux">${champ(`tarif.plages.${i}.0`, 'Creuses de', 'time')}${champ(`tarif.plages.${i}.1`, 'à', 'time')}</div>`).join('')}<div class="boutons"><button type="button" data-a="plage">Ajouter une plage</button>${S.tarif.plages.length > 1 ? '<button type="button" data-a="plage-moins">Retirer la dernière</button>' : ''}</div>` : ['Bleu', 'Blanc', 'Rouge'].map((t, i) => `<div class="deux">${champ(`tarif.tempo.${i}.0`, t + ', nuit (€)')}${champ(`tarif.tempo.${i}.1`, t + ', jour (€)')}</div>`).join('');
}
E.parametres = {
  html: () => `${titre('Paramètres', 'Pour que les calculs collent à ta vie.')}<div class="grille">
<div class="bloc"><h2>Voiture</h2>${formVoiture()}<div class="boutons"><a class="bouton" href="#/vehicule">Fiche complète</a></div></div>
<div class="bloc"><h2>Apparence et unités</h2>${choix('theme', 'Thème', { auto: 'Comme l’appareil', sombre: 'Sombre', clair: 'Clair' })}${choix('uconso', 'Unité de consommation', { kwh100: 'kWh/100 km', kmkwh: 'km/kWh' })}</div>
<div class="bloc"><h2>Électricité</h2>${lieu('ville', 'Ma ville')}${formTarif()}<p class="petit">Prix du tarif réglementé d’août 2026 : corrige-les avec ta facture.</p>${champ('prixRoute', 'Prix moyen du kWh dehors (€)')}</div>
<div class="bloc"><h2>Travail</h2>${coche('travail.actif', 'Je peux brancher au travail')}<div class="deux">${liste('travail.prise', 'Prise', Object.fromEntries(Object.entries(C.PRISES).map(([k, p]) => [k, p.nom])))}${champ('travail.prix', 'Prix du kWh (€)')}</div></div>
<div class="bloc"><h2>Trajets</h2>${curseur('trajet.vitesse', 'Vitesse sur autoroute', 90, 130, 5, ' km/h')}${curseur('trajet.minArret', 'Batterie mini à chaque borne', 5, 30, 1, ' %')}${curseur('trajet.minFin', 'Batterie mini à l’arrivée', 5, 60, 1, ' %')}${curseur('trajet.max', 'Charge maxi aux bornes', 60, 100, 5, ' %')}</div>
<div class="bloc"><h2>Comparaison essence</h2><div class="deux">${champ('essenceL', 'Essence (L/100 km)')}${champ('essencePrix', 'Prix du litre (€)')}</div><button data-a="essence">Prendre le prix moyen du jour</button></div>
<div class="bloc"><h2>Tes données</h2><p>Elles restent dans ce navigateur. Rien n’est envoyé.</p><div class="boutons"><button data-a="exporter">${ico('download')}Sauvegarder</button><button data-a="importer">${ico('upload')}Ouvrir une copie</button></div><p class="petit">${S.sauve ? `Dernière sauvegarde : ${new Date(S.sauve).toLocaleDateString('fr-FR')}.` : 'Aucune sauvegarde pour l’instant.'}</p>
<h3>De l’iPhone au Mac</h3><p>Touche Sauvegarder, choisis « Enregistrer dans Fichiers » puis iCloud Drive. Sur l’autre appareil, touche Ouvrir une copie, puis Réunir : rien n’est perdu ni compté deux fois.</p>
<h3>Tableur</h3><div class="boutons"><button data-a="csv" data-q="charges">Recharges</button><button data-a="csv" data-q="trajets">Trajets</button><button data-a="csv" data-q="entretien">Entretien</button></div>
<h3>Copies automatiques</h3><div id="copies"></div><div class="boutons"><button class="danger" data-a="tout-effacer">${ico('trash-2')}Tout effacer</button></div></div>
<div class="bloc"><h2>Synchronisation</h2>${SOURCES.map(s => `<div class="ligne">${ico(s.icone)}<div><b>${s.nom}</b><span class="petit">${s.d}</span></div><span class="petit">${s.id === 'voiture' && cleVoiture() ? 'Reliée' : s.etat}</span></div>`).join('')}<div class="boutons"><a class="bouton" href="#/connexion">Connecter ma voiture</a></div>
<h3>Raccourci iPhone</h3><p>Dans l’appli Raccourcis : « Demander une entrée » (un nombre), puis « Ouvrir les URL » avec cette adresse suivie du nombre.</p><div class="boutons"><button data-a="copier" data-t="${esc(location.origin + location.pathname)}?soc=">Copier l’adresse</button></div><p class="petit">Pour le kilométrage aussi, ajoute &km= et un second nombre.</p>
<h3>Sur l’écran d’accueil</h3><p>Sur iPhone : bouton Partager, puis « Sur l’écran d’accueil ». Le site s’ouvre comme une appli et garde mieux tes données.</p></div></div>`,
  maj() { if (!$('#tarif')?.children.length) champsTarif(); dispatchEvent(new Event('theme')); },
  async apres() {
    const l = await T.listeCopies().catch(() => null), z = $('#copies'); if (!z) return;
    z.innerHTML = l?.length ? `<label>Revenir à l’état du matin<select id="copie">${l.map(k => `<option value="${esc(k)}">${esc(dateFr(k.slice(0, 10)))}${k.length > 10 ? ', avant import' : ''}</option>`).join('')}</select></label><div class="boutons"><button data-a="restaurer">Revenir à cette copie</button></div>` : `<p class="petit">${l ? 'La première sera faite demain à l’ouverture.' : 'Indisponibles dans ce navigateur.'}</p>`;
  },
};
const compte = x => T.LISTES_DATEES.reduce((s, q) => s + (Array.isArray(x[q]) ? x[q].length : 0), 0);
const avant = () => T.copier(S, `${C.jourLocal(new Date())} avant`, true).catch(() => {});
let lu = null;
Object.assign(actions, {
  async exporter() {
    S.sauve = new Date().toISOString(); garder();
    const t = JSON.stringify(S, null, 1), nom = `mon-scenic-${C.jourLocal(new Date())}.json`, f = new File([t], nom, { type: 'application/json' });
    if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    telecharger(nom, t, 'application/json');
  },
  importer() {
    const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
    i.onchange = async () => {
      try { lu = JSON.parse(await i.files[0].text()); if (!T.estCopie(lu)) throw 0; } catch { lu = null; return avis('Ce fichier n’est pas une copie de Mon Scenic.'); }
      const x = T.charger(lu);
      ouvrir('Ouvrir une copie', `<p>Cette copie contient ${n(compte(x))} ligne${compte(x) > 1 ? 's' : ''}${x.maj ? `, modifiée ${ilYA(x.maj)}` : ''}. Tu en as ${n(compte(S))} ici.</p><button class="plein" data-a="reunir">Réunir les deux</button><p class="petit">Garde tout, sans doublon. Les réglages les plus récents l’emportent.</p><div class="boutons"><button data-a="remplacer-tout">Remplacer mes données</button></div>`);
    };
    i.click();
  },
  async reunir() { if (!lu) return; await avant(); remplacer(T.fusionner(S, lu)); lu = null; $('#feuille').close(); nav.afficher(); avis('Les deux copies sont réunies.'); },
  async 'remplacer-tout'() { if (!lu || !confirm('Remplacer toutes tes données par cette copie ?')) return; await avant(); remplacer(lu); lu = null; $('#feuille').close(); nav.afficher(); avis('Copie restaurée.'); },
  async restaurer() { const k = $('#copie').value, t = await T.lireCopie(k).catch(() => null); if (!t || !confirm('Revenir à cette copie ? L’état actuel est gardé à part.')) return; await avant(); remplacer(JSON.parse(t)); nav.afficher(); avis('Copie restaurée.'); },
  csv(b) {
    const cols = { charges: { date: 'Date', ou: 'Où', lieu: 'Lieu', de: 'Début %', a: 'Fin %', kwh: 'kWh', euros: 'Euros', minutes: 'Minutes', odo: 'Kilométrage' }, trajets: { date: 'Date', de: 'Départ', a: 'Arrivée', km: 'Km', conso: 'kWh/100 km', minutes: 'Minutes', temp: '°C', allure: 'Route' }, entretien: { date: 'Date', type: 'Opération', km: 'Kilométrage', euros: 'Euros', note: 'Détail' } }[b.dataset.q];
    const q = v => v == null ? '' : typeof v === 'number' ? String(v).replace('.', ',') : '"' + (/^[=+\-@\t\r]/.test(v) ? "'" : '') + String(v).replace(/"/g, '""') + '"';
    telecharger(`${b.dataset.q}.csv`, '\ufeff' + [Object.values(cols).map(q).join(';'), ...S[b.dataset.q].map(x => Object.keys(cols).map(k => q(x[k])).join(';'))].join('\r\n'), 'text/csv');
  },
  async 'tout-effacer'() { if (!confirm('Effacer toutes tes données et leurs copies automatiques de ce navigateur ? C’est définitif.')) return; await T.effacerCopies().catch(() => {}); try { localStorage.removeItem(T.CLE + '-avant-v3'); } catch { /* rien à retirer */ } remplacer({}); history.replaceState(null, '', '#/dashboard'); nav.afficher(); nav.bienvenue(); },
  plage: () => { S.tarif.plages.push(['13:00', '16:00']); garder(); champsTarif(); nav.majEcran(); },
  'plage-moins': () => { S.tarif.plages.pop(); garder(); champsTarif(); nav.majEcran(); },
  async essence() { try { const e = await A.essence(); S.essencePrix = +e.e10.toFixed(3); garder(); nav.afficher(); avis('Prix moyen du SP95-E10 en France.'); } catch { avis('Prix des carburants indisponible.'); } },
  async copier(b) { try { await navigator.clipboard.writeText(b.dataset.t); avis('Copié.'); } catch { avis('Copie impossible.'); } },
});
