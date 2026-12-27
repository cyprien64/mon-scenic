// Graphiques SVG : barres (empilées ou non) et courbes, avec lecture au doigt, à la souris et au clavier, et tableau des valeurs.
const NS = 'http://www.w3.org/2000/svg';
const h = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fr = (x, d = 0) => Number(x).toLocaleString('fr-FR', { maximumFractionDigits: d });
function pasRond(max, n = 4) { const b = max / n, p = 10 ** Math.floor(Math.log10(b)), k = [1, 2, 2.5, 5, 10].find(k => k * p >= b - 1e-9); return k * p; }
const vues = new Set();
const obs = new ResizeObserver(l => { for (const e of l) if (e.target._l !== e.target.clientWidth) dessine(e.target); });

// o : { type: 'barres', cats, series: [{ nom, c, v }] } ou { type: 'courbe', series: [{ nom, c, pts, aire }], xf } ; u, f (format), titre, haut, max, min, reperes: [{ y, nom }]
export function tracer(el, o) {
  if (!el) return;
  for (const v of vues) if (!v.isConnected) { obs.unobserve(v); vues.delete(v); }
  el._o = o; el.classList.add('graphique');
  const t = tableau(o), leg = o.series.length > 1 ? `<div class="legende">${o.series.map(s => `<span><i style="background:${s.c}"></i>${h(s.nom)}</span>`).join('')}</div>` : '';
  el.innerHTML = `${leg}<div class="toile" tabindex="0" role="img" aria-label="${h(o.titre)}"></div><div class="bulle" hidden></div><details class="donnees"><summary>Voir les chiffres</summary><div class="defile"><table>${t}</table></div></details>`;
  const z = el.querySelector('.toile'); z._o = o; z._l = 0; dessine(z); obs.observe(z); vues.add(z);
}
function tableau(o) {
  const f = o.f || (x => fr(x, 1)), v = x => x == null ? '–' : h(f(x) + (o.u || ''));
  const t = `<tr><th></th>${o.series.map(s => `<th>${h(s.nom)}</th>`).join('')}</tr>`;
  if (o.type === 'barres') return t + o.cats.map((c, i) => `<tr><th>${h(c)}</th>${o.series.map(s => `<td>${v(s.v[i])}</td>`).join('')}</tr>`).join('');
  const p = o.series[0].pts, pas = Math.max(1, Math.ceil(p.length / 24));
  return t + p.filter((_, i) => i % pas === 0 || i === p.length - 1).map(([x, y]) => `<tr><th>${h(o.xf(x))}</th><td>${v(y)}</td></tr>`).join('');
}
function dessine(z) {
  const o = z._o, L = z.clientWidth, H = o.haut || 200; if (!L) return; z._l = L;
  const g = 40, d = 10, b = 24, hh = 14, f = o.f || (x => fr(x, 1)), rep = o.reperes || [];
  const tot = o.type === 'barres' ? o.cats.map((_, i) => o.series.reduce((s, x) => s + (x.v[i] || 0), 0)) : o.series.flatMap(s => s.pts.map(p => p[1]));
  const bas = o.min ?? 0, pas = pasRond(Math.max(1e-6, (o.max ?? Math.max(...tot, ...rep.map(r => r.y), 0) * 1.04) - bas) || 1), max = o.max ?? bas + Math.max(1, Math.ceil((Math.max(...tot, ...rep.map(r => r.y)) - bas) / pas - 1e-9)) * pas;
  const Y = v => H - b - (v - bas) / (max - bas) * (H - b - hh); let s = '';
  for (let v = bas; v <= max + 1e-6; v += pas) s += `<line class="axe" x1="${g}" x2="${L - d}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${g - 8}" y="${Y(v) + 4}" text-anchor="end">${h(o.fy ? o.fy(v) : fr(v, pas < 1 ? 1 : 0))}</text>`;
  if (o.type === 'barres') {
    const n = o.cats.length, w = (L - g - d) / n, e = Math.min(24, w * .62), saut = Math.ceil(n * 38 / (L - g - d));
    z._x = o.cats.map((_, i) => g + w * (i + .5));
    s += rep.map(r => `<line class="repere" x1="${g}" x2="${L - d}" y1="${Y(r.y)}" y2="${Y(r.y)}"/>`).join('');
    o.cats.forEach((c, i) => {
      let y = Y(bas); const vs = o.series.filter(x => x.v[i] > 0);
      vs.forEach((x, k) => { const y2 = y - (Y(bas) - Y(bas + x.v[i])), a = z._x[i] - e / 2, der = k === vs.length - 1, y1 = k ? y - 2 : y, r = der ? Math.min(4, Math.max(0, y1 - y2)) : 0; if (y1 > y2) s += `<path class="barre-g" data-i="${i}" fill="${x.c}" d="M${a} ${y1}V${y2 + r}q0-${r} ${r}-${r}h${e - 2 * r}q${r} 0 ${r} ${r}V${y1}z"/>`; y = y2; });
      if (i % saut === 0) s += `<text x="${z._x[i]}" y="${H - 6}" text-anchor="middle">${h(c)}</text>`;
    });
  } else {
    const xs = o.series.flatMap(x => x.pts.map(p => p[0])), x0 = Math.min(...xs), x1 = Math.max(...xs), X = v => g + (v - x0) / (x1 - x0 || 1) * (L - g - d);
    z._x = o.series[0].pts.map(p => X(p[0]));
    const nt = Math.max(2, Math.min(5, Math.floor((L - g) / 80))), pasX = o.pasX || pasRond(x1 - x0, nt);
    for (let v = o.pasX ? x0 : Math.ceil(x0 / pasX) * pasX; v <= x1 + 1e-6; v += pasX) s += `<text x="${X(v)}" y="${H - 6}" text-anchor="${X(v) > L - 40 ? 'end' : X(v) < g + 10 ? 'start' : 'middle'}">${h(o.xf(v))}</text>`;
    for (const x of o.series) { const p = x.pts.map(([a, v]) => `${X(a).toFixed(1)} ${Y(v).toFixed(1)}`).join('L'); if (x.aire) s += `<path d="M${p}L${X(x.pts.at(-1)[0])} ${Y(bas)}L${X(x.pts[0][0])} ${Y(bas)}z" fill="${x.c}" opacity=".12"/>`; s += `<path d="M${p}" fill="none" stroke="${x.c}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`; if (x.points) s += x.pts.map(([a, v]) => `<circle class="rond" cx="${X(a)}" cy="${Y(v)}" r="4" fill="${x.c}"/>`).join(''); }
    s += rep.map(r => `<line class="repere" x1="${g}" x2="${L - d}" y1="${Y(r.y)}" y2="${Y(r.y)}"/><text x="${L - d}" y="${Y(r.y) - 5}" text-anchor="end">${h(r.nom)}</text>`).join('');
    s += `<line class="viseur" y1="${hh}" y2="${H - b}" x1="-9" x2="-9"/>`;
  }
  z.innerHTML = `<svg xmlns="${NS}" width="${L}" height="${H}" viewBox="0 0 ${L} ${H}" aria-hidden="true">${s}</svg>`;
}
function montrer(z, i) {
  const o = z._o, b = z.parentNode.querySelector('.bulle'), f = o.f || (x => fr(x, 1)); if (!z._x || i < 0 || i >= z._x.length) return; z._i = i;
  const t = document.createElement('small'); t.textContent = o.type === 'barres' ? o.cats[i] : o.xf(o.series[0].pts[i][0]); b.replaceChildren(t);
  for (const s of o.series) { const v = o.type === 'barres' ? s.v[i] : s.pts[i]?.[1]; const r = document.createElement('div'), k = document.createElement('i'), g = document.createElement('b'), l = document.createElement('span'); k.style.background = s.c; g.textContent = v == null ? '–' : f(v) + (o.u || ''); l.textContent = o.series.length > 1 ? s.nom : ''; r.append(k, g, l); b.append(r); }
  b.hidden = false; const L = z.clientWidth, w = b.offsetWidth; b.style.left = `${Math.max(0, Math.min(L - w, z._x[i] - w / 2))}px`; b.style.top = `${z.offsetTop - 8}px`;
  const v = z.querySelector('.viseur'); if (v) { v.setAttribute('x1', z._x[i]); v.setAttribute('x2', z._x[i]); }
  z.querySelectorAll('.barre-g').forEach(p => p.classList.toggle('terne', +p.dataset.i !== i));
}
function cacher(z) { z.parentNode.querySelector('.bulle').hidden = true; const v = z.querySelector('.viseur'); if (v) { v.setAttribute('x1', -9); v.setAttribute('x2', -9); } z.querySelectorAll('.terne').forEach(p => p.classList.remove('terne')); }
const proche = (z, e) => { const x = e.clientX - z.getBoundingClientRect().left; let m = 0; z._x?.forEach((v, i) => { if (Math.abs(v - x) < Math.abs(z._x[m] - x)) m = i; }); return m; };
let ici = null;
const suivre = e => { const z = e.target.closest?.('.toile'); if (ici && ici !== z && ici.isConnected) cacher(ici); ici = z; if (z) montrer(z, proche(z, e)); };
document.addEventListener('pointermove', suivre, { passive: true }); document.addEventListener('pointerdown', suivre, { passive: true });
document.addEventListener('focusin', e => { if (e.target.matches?.('.toile') && e.target.matches(':focus-visible')) montrer(e.target, 0); });
document.addEventListener('focusout', e => { if (e.target.matches?.('.toile')) cacher(e.target); });
document.addEventListener('keydown', e => { const z = e.target; if (!z.matches?.('.toile')) return; const p = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (p) { e.preventDefault(); montrer(z, Math.max(0, Math.min(z._x.length - 1, (z._i ?? -1) + p))); } });
