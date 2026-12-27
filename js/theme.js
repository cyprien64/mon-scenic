// Chargé avant l'affichage pour éviter un éclair de la mauvaise couleur.
(() => {
  const nuit = matchMedia('(prefers-color-scheme:dark)');
  const poser = () => {
    let t = 'auto'; try { t = JSON.parse(localStorage.getItem('mon-scenic') || '{}').theme || t; } catch { /* mémoire bloquée : on suit l'appareil */ }
    const s = t === 'sombre' || (t !== 'clair' && nuit.matches);
    document.documentElement.dataset.theme = s ? 'sombre' : 'clair';
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', s ? '#0B0F14' : '#F3F6F8');
  };
  poser(); nuit.addEventListener('change', poser); addEventListener('theme', poser);
})();
