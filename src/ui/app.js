// Fiskesim: rent sjøkart for fiske – fiskekart med dybde mellom kurvene, sjømerker, fiskeplasser fra
// Fiskeguide-algoritmen, GPS og 3D-bølger der du er.
import { createMap, MAP_STYLES } from '../map/mapview.js';
import { SeaMarks } from '../map/seamarks.js';
import { Soundings } from '../map/soundings.js';
import { AlgoLayer, SPECIES } from '../map/algolayer.js';
import { Profile, ICON_PROF } from '../map/profile.js';
import { Drift, ICON_DRIFT } from '../map/drift.js';
import { Fuel, ICON_FUEL } from '../map/fuel.js';
import { TidePanel } from '../map/tidepanel.js';
import { FangstPanel, ICON_FANGST } from '../fangst/panel.js';
import { Punkter, punktNote } from '../fangst/punkter.js';
const ICON_TOOLS = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3.5 17.5a1.4 1.4 0 0 0 2 2l5.8-5.8a4 4 0 0 0 5.4-5.4l-2.5 2.5-2-.5-.5-2z"/></svg>';
import * as ALGO from '../algo/index.js';
import { PAL, rgb } from '../map/palette.js';
import { SRC, ATTRIB } from '../data/sources.js';
import { wmsImage } from '../data/kartverket.js';
import { NGU_CLS } from '../data/terrainbuild.js';
import { UTM33, fmtLat, fmtLon } from '../geo/proj.js';

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n1 = (v) => (Math.round(v * 10) / 10).toString().replace('.', ',');
const MONTHS = ['januar', 'februar', 'mars', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'desember'];
const ICON = {
  layers: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 3 2 8l10 5 10-5-10-5Zm-10 9 10 5 10-5M2 16l10 5 10-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
  search: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="m15.5 15.5 5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  info: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 11v6M12 7.5v.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
};

export class App {
  constructor(root) {
    this.root = root;
    this.mobile = matchMedia('(max-width: 760px)').matches;
    // et kart som er tatt bort (f.eks. strømkartet) faller tilbake til fiskekartet
    let style = localStorage.getItem('fiskesim.kart') || 'fiskekart';
    if (!MAP_STYLES.some((m) => m.id === style)) { style = 'fiskekart'; try { localStorage.setItem('fiskesim.kart', style); } catch (e) { /* privat */ } }
    root.innerHTML = `
      <div id="map" aria-label="Kart"></div>
      <header class="top">
        <div class="brand"><svg width="24" height="24" viewBox="0 0 32 32" aria-hidden="true"><path d="M3 17c5-7 14-9 20-3l6-4-2 6 2 6-6-4c-6 6-15 4-20-1z" fill="#ff6a13"/><circle cx="9" cy="15" r="1.4" fill="#0b1820"/></svg><h1>Fiskesim</h1></div>
        <nav class="seg" role="group" aria-label="Karttype">${MAP_STYLES.map((s) => `<button data-style="${s.id}" aria-pressed="${s.id === style}" aria-label="${s.label}"><span class="l">${s.label}</span><span class="s">${s.short}</span></button>`).join('')}<button data-a="3d" class="s3d" title="Bølgene i 3D der du er (live-data)">3D</button><button data-a="tide" class="stide" aria-expanded="false" title="Tidevann for kartmidten"><span class="l">Tidevann</span><span class="s">Tide</span></button></nav>
        <div class="search"><button class="iconbtn sbtn" data-a="search" aria-label="Søk etter sted">${ICON.search}</button><input type="search" placeholder="Søk etter sted" aria-label="Søk etter sted" autocomplete="off"><ul class="hidden" role="listbox"></ul></div>
      </header>
      <div class="rail">
        <button class="iconbtn" data-a="layers" aria-label="Kartlag" aria-expanded="false">${ICON.layers}</button>
        <div class="tools">
          <button class="iconbtn" data-a="tools" aria-label="Verktøy" aria-expanded="false" title="Verktøy">${ICON_TOOLS}</button>
          <div class="toolmenu hidden" role="menu">
            <button class="titem" role="menuitem" data-a="prof" aria-pressed="false">${ICON_PROF}<span>Dybdeprofil<em>trykk to punkter i kartet</em></span></button>
            <button class="titem" role="menuitem" data-a="drift" aria-pressed="false">${ICON_DRIFT}<span>Drift<em>med strøm og vind</em></span></button>
            <button class="titem" role="menuitem" data-a="fuel" aria-pressed="false">${ICON_FUEL}<span>Drivstoff<em>distanse, tid og forbruk</em></span></button>
            <button class="titem" role="menuitem" data-a="mydata">${ICON_FANGST}<span>Mine fiskedata<em>fisk, arter og forholdene</em></span></button>
          </div>
        </div>
        <button class="iconbtn fa-btn" data-a="fangst" aria-label="Fangstlogg" aria-pressed="false" title="Fangstlogg">${ICON_FANGST}</button>
      </div>
      <div class="status hidden" aria-live="polite"></div>
      <div class="gpsinfo hidden num" aria-live="polite"></div>
      <section class="sheet-p layers hidden" aria-label="Kartlag"></section>
      <section class="sheet-p info hidden" aria-live="polite"></section>
      <section class="sheet-p prof hidden" aria-label="Dybdeprofil"></section>
      <section class="sheet-p drift hidden" aria-label="Drift"></section>
      <section class="sheet-p fuel hidden" aria-label="Drivstoff"></section>
      <section class="sheet-p fangst hidden" aria-label="Fangstlogg"></section>
      <section class="sheet-p tidep hidden" aria-label="Tidevann"></section>
      <div class="xhair hidden" aria-hidden="true"></div>
      <div class="legend${style === 'fiskekart' ? '' : ' hidden'}" aria-hidden="true"><div class="bar"></div><div class="ticks num"><span>0</span><span>20</span><span>50</span><span>100</span><span>250</span><span>1000 m</span></div></div>`;
    const bar = root.querySelector('.legend .bar');
    const stops = [0, 10, 20, 35, 50, 75, 100, 175, 250, 450, 700, 1000];
    const pos = (d) => [0, 20, 50, 100, 250, 1000].reduce((acc, v, i, a) => (d >= v ? i + (i < a.length - 1 ? Math.min(1, (d - v) / (a[i + 1] - v)) : 0) : acc), 0) / 5;
    bar.style.background = `linear-gradient(90deg, ${stops.map((d) => { const c = rgb(d, PAL.dag); return `rgb(${c.map(Math.round).join(',')}) ${(pos(d) * 100).toFixed(1)}%`; }).join(',')})`;
    this.status = root.querySelector('.status');
    this.init();
  }

  // fra et algoritmeforslag: åpne fangstloggen med plassen og arten fylt inn
  reportAlgo(info, caught) {
    if (!this.fangst) return;
    this.profile.clear(); this.drift.clear(); if (this.fuel.active) this.fuel.clear(); this.closeInfo(); this.root.querySelector('.layers').classList.add('hidden');
    this.fangst.fromAlgo(info, caught);
  }

  async init() {
    let saved = null; try { saved = JSON.parse(localStorage.getItem('fiskesim.map') || 'null'); } catch (e) { /* tom */ }
    const p = new URLSearchParams(location.search), at = p.get('sted');
    let center = saved?.c || [5.27, 60.52], zoom = saved?.z || 11.5;
    if (at) { const [la, lo] = at.split(',').map(Number); if (la === la && lo === lo) { center = [lo, la]; zoom = +(p.get('z') || 13); } }
    this.api = await createMap(this.root.querySelector('#map'), { center, zoom, mobile: this.mobile });
    const api = this.api, map = api.map;
    map.on('moveend', () => { const c = map.getCenter(); try { localStorage.setItem('fiskesim.map', JSON.stringify({ c: [c.lng, c.lat], z: map.getZoom() })); } catch (e) { /* privat */ } });
    this.marks = new SeaMarks(api);
    this.soundings = new Soundings(api);
    this.algo = new AlgoLayer(api, { onNote: (t, busy) => this.note(t, busy), onSaved: () => this.renderLayers && this.renderLayers(), onReport: (info, caught) => this.reportAlgo(info, caught) });
    // dybdeprofil: knappen i høyre kant, panelet nederst
    const pbtn = this.root.querySelector('[data-a="prof"]'), ppanel = this.root.querySelector('.prof');
    this.profile = new Profile(api, ppanel, { getPos: () => (this.lastPos && Date.now() - this.lastPos[3] < 30 * 60e3 ? this.lastPos : null), onMode: (on) => { pbtn.setAttribute('aria-pressed', String(on)); this.root.querySelector('.xhair').classList.toggle('hidden', !on); } });
    pbtn.addEventListener('click', () => {
      if (this.profile.active) { this.profile.clear(); return; }
      this.drift.clear(); this.closeInfo(); this.root.querySelector('.layers').classList.add('hidden'); this.profile.start();
    });
    // drift: trykk der du vil fiske, panelet viser hvor du stopper motoren
    const dbtn = this.root.querySelector('[data-a="drift"]'), dpanel = this.root.querySelector('.drift');
    // dybdeprofil langs driften: driftpanelet skjules mens profilen vises, «Tilbake til driften» henter det fram igjen
    this.drift = new Drift(api, dpanel, { onMode: (on) => { this.root.querySelector('.xhair').classList.toggle('hidden', !on); },
      onProfile: (path) => { dpanel.classList.add('hidden'); this.profile.fromPath(path, () => { if (this.drift.res) dpanel.classList.remove('hidden'); }); } });
    dbtn.addEventListener('click', () => {
      if (this.drift.shown) { this.drift.clear(); if (this.profile.path) this.profile.clear(); return; }
      this.profile.clear(); this.closeInfo(); this.root.querySelector('.layers').classList.add('hidden'); this.drift.start();
    });
    const drObs = () => { const on = !dpanel.classList.contains('hidden'), h = on ? dpanel.offsetHeight : 0; dbtn.setAttribute('aria-pressed', String(on)); this.root.style.setProperty('--drh', h + 'px'); this.root.classList.toggle('hasdrift', h > 0); };
    new ResizeObserver(drObs).observe(dpanel); new MutationObserver(drObs).observe(dpanel, { attributes: true, attributeFilter: ['class'] });
    // hold plass til profilpanelet: punktinfo legger seg over det, og fargeskalaen skjules
    new ResizeObserver(() => { const h = ppanel.classList.contains('hidden') ? 0 : ppanel.offsetHeight; this.root.style.setProperty('--profh', h + 'px'); this.root.classList.toggle('hasprof', h > 0); }).observe(ppanel);
    new MutationObserver(() => { const h = ppanel.classList.contains('hidden') ? 0 : ppanel.offsetHeight; this.root.style.setProperty('--profh', h + 'px'); this.root.classList.toggle('hasprof', h > 0); }).observe(ppanel, { attributes: true, attributeFilter: ['class'] });
    // drivstoffkalkulator: trykk punkter i kartet for ruten
    const fbtn = this.root.querySelector('[data-a="fuel"]'), fpanel = this.root.querySelector('.fuel');
    this.fuel = new Fuel(api, fpanel, { onMode: (on) => fbtn.setAttribute('aria-pressed', String(on)) });
    fbtn.addEventListener('click', () => {
      if (this.fuel.active) { this.fuel.clear(); return; }
      this.profile.clear(); this.drift.clear(); this.closeInfo(); this.root.querySelector('.layers').classList.add('hidden'); this.fuel.start();
    });
    // fangstlogg: logg fangst / tur uten fangst, loggbok og konto
    const gbtn = this.root.querySelector('[data-a="fangst"]');
    this.fangst = new FangstPanel(api, this.root.querySelector('.fangst'), { onMode: (on) => gbtn.setAttribute('aria-pressed', String(on)) });
    this.fangst.onAdmin = () => this.renderLayers && this.renderLayers();
    this.punkter = new Punkter(api, this.fangst.cloud);
    { let was = this.punkter.on; this.fangst.cloud.on(() => { if (this.punkter.on !== was) { was = this.punkter.on; this.renderLayers && this.renderLayers(); } }); }
    this.root.querySelector('[data-a="mydata"]').addEventListener('click', () => { this.profile.clear(); this.drift.clear(); if (this.fuel.active) this.fuel.clear(); this.closeInfo(); this.fangst.openStats(); });
    gbtn.addEventListener('click', () => {
      if (this.fangst.active) { this.fangst.clear(); return; }
      this.profile.clear(); this.drift.clear(); if (this.fuel.active) this.fuel.clear(); this.closeInfo(); this.root.querySelector('.layers').classList.add('hidden'); this.fangst.open();
    });
    fbtn.addEventListener('click', () => this.fangst.active && this.fangst.clear());
    pbtn.addEventListener('click', () => this.fangst.active && this.fangst.clear());
    dbtn.addEventListener('click', () => this.fangst.active && this.fangst.clear());
    pbtn.addEventListener('click', () => this.fuel.active && this.fuel.clear());
    dbtn.addEventListener('click', () => this.fuel.active && this.fuel.clear());
    this.initGPS();
    this.initStyles();
    this.initSearch();
    this.initLayers();
    if (!this.mobile) this.initCursorDepth(map);
    api.onClick((ll, e) => { if (this.fangst.click(ll.lng, ll.lat)) return; if (this.fuel.click(ll.lng, ll.lat)) return; if (this.profile.click(ll.lng, ll.lat)) return; if (this.drift.click(ll.lng, ll.lat)) return; { const pid = this.punkter.hitId(e); if (pid) return this.showPoint(pid); } if (this.fangst.hit(e)) return; if (e && this.marks.click(e)) return; this.pick(ll.lng, ll.lat); });
    // verktøymenyen: dybdeprofil, drift og drivstoff i én knapp; knappen lyser mens et av dem er i bruk
    const tbtn = this.root.querySelector('[data-a="tools"]'), tmenu = this.root.querySelector('.toolmenu');
    const tmOpen = (v) => { tmenu.classList.toggle('hidden', !v); tbtn.setAttribute('aria-expanded', String(v)); };
    tbtn.addEventListener('click', (e) => { e.stopPropagation(); tmOpen(tmenu.classList.contains('hidden')); });
    tmenu.addEventListener('click', () => tmOpen(false));
    document.addEventListener('click', (e) => { if (!e.target.closest('.tools')) tmOpen(false); });
    const tsync = () => tbtn.classList.toggle('on', [...tmenu.querySelectorAll('[aria-pressed="true"]')].length > 0);
    new MutationObserver(tsync).observe(tmenu, { attributes: true, subtree: true, attributeFilter: ['aria-pressed'] });
    window.fiskesim = { app: this, api, algo: this.algo, ALGO }; // for feilsøking og tester
    if (p.get('vis') === '3d') this.open3D(center[0], center[1]);
  }

  note(t, busy) {
    const s = this.status;
    if (!t) { s.classList.add('hidden'); return; }
    s.textContent = t; s.classList.toggle('busy', !!busy); s.classList.remove('hidden');
    clearTimeout(this.noteT); if (!busy) this.noteT = setTimeout(() => s.classList.add('hidden'), 6000);
  }

  initStyles() {
    const segBtns = this.root.querySelectorAll('[data-style]');
    segBtns.forEach((b) => b.addEventListener('click', () => {
      segBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      this.api.setStyle(b.dataset.style);
      this.root.querySelector('.legend').classList.toggle('hidden', b.dataset.style !== 'fiskekart');
    }));
    this.tide = new TidePanel(this.api, this.root.querySelector('[data-a="tide"]'), this.root.querySelector('.tidep'));
    this.root.querySelector('[data-a="3d"]').addEventListener('click', () => {
      const c = this.picked || [this.api.map.getCenter().lng, this.api.map.getCenter().lat];
      this.open3D(c[0], c[1]);
    });
  }

  async open3D(lon, lat) {
    const { SeaView } = await import('../three/seaview.js');
    this.root.classList.add('in3d');
    this.view3d = new SeaView({ lon, lat, onClose: () => { this.root.classList.remove('in3d'); this.view3d = null; } });
  }

  // GPS: posisjon, nøyaktighet, kurs og følg-modus (MapLibre), med fart og kurs i knop
  initGPS() {
    const ml = this.api.maplibregl;
    this.geo = new ml.GeolocateControl({ positionOptions: { enableHighAccuracy: true }, trackUserLocation: true, showUserHeading: true, showAccuracyCircle: true, fitBoundsOptions: { maxZoom: 14.5 } });
    this.api.map.addControl(this.geo, 'bottom-right');
    const info = this.root.querySelector('.gpsinfo');
    let last = null;
    this.geo.on('geolocate', (pos) => {
      const c = pos.coords; let kn = c.speed != null && c.speed >= 0 ? c.speed * 1.943844 : null, crs = c.heading;
      if (kn == null && last) { const dt = (pos.timestamp - last.t) / 1000; if (dt > 0.5) { const d = this.api.maplibregl.LngLat.convert([c.longitude, c.latitude]).distanceTo(this.api.maplibregl.LngLat.convert(last.ll)); kn = d / dt * 1.943844; } }
      last = { t: pos.timestamp, ll: [c.longitude, c.latitude] };
      this.lastPos = [c.longitude, c.latitude, c.accuracy, Date.now()];
      if (this.profile.data && Date.now() - (this.profPaintT || 0) > 4000) { this.profPaintT = Date.now(); this.profile.paint(); }
      info.innerHTML = `${kn != null ? `<b>${n1(kn)}</b> kn` : '–'}${crs != null && !isNaN(crs) && kn > 0.5 ? ` · <b>${Math.round(crs)}°</b>` : ''} <span>± ${Math.round(c.accuracy)} m</span>`;
      info.classList.remove('hidden');
    });
    this.geo.on('trackuserlocationend', () => {}); this.geo.on('error', () => { info.textContent = 'Fikk ikke posisjonen'; info.classList.remove('hidden'); setTimeout(() => info.classList.add('hidden'), 4000); });
    this.geo.on('outofmaxbounds', () => { info.textContent = 'Du er utenfor kartet'; info.classList.remove('hidden'); });
  }

  initLayers() {
    const btn = this.root.querySelector('[data-a="layers"]'), panel = this.root.querySelector('.layers');
    const sp = SPECIES();
    const render = () => {
      const a = this.algo, mon = a.mon;
      panel.innerHTML = `
        <header><h2>Kartlag</h2><button class="iconbtn sm" data-a="lclose" aria-label="Lukk">✕</button></header>
        <label class="tog"><input type="checkbox" data-k="marks" ${this.marks.on ? 'checked' : ''}><span>Sjømerker, skjær og grunner</span></label>
        <label class="tog"><input type="checkbox" data-k="lodd" ${this.soundings.on ? 'checked' : ''}><span>Loddskudd (dybdetall)</span></label>
        ${this.api.style === 'bunn' ? `<div class="bleg">${NGU_CLS.map((c) => `<span><i style="background:rgb(${c.c.join(',')})"></i>${c.n[0].toUpperCase() + c.n.slice(1)}</span>`).join('')}<small>Bare der NGU har kartlagt bunnen. Kilde: NGU.</small></div>` : ''}
        ${this.punkter?.on ? `<label class="tog"><input type="checkbox" data-k="punkter" ${this.punkter.show ? 'checked' : ''}><span>Mine punkter</span></label>` : ''}
        <label class="tog"><input type="checkbox" data-k="fangst" ${this.fangst?.showMap ? 'checked' : ''}><span>Mine fangster</span></label>
        ${this.fangst?.admin ? `<label class="tog"><input type="checkbox" data-k="fangstalle" ${this.fangst.showAll ? 'checked' : ''}><span>Alle brukeres fangster <em class="pmut">(admin)</em></span></label>` : ''}
        <label class="tog"><input type="checkbox" data-k="algo" ${a.on ? 'checked' : ''}><span>Fiskeplasser (algoritme)</span></label>
        <div class="algo-opts${a.on ? '' : ' hidden'}">
          <div class="chips" role="group" aria-label="Arter">${sp.map((s) => `<button class="chip${a.sel.includes(s.k) ? ' on' : ''}" data-sp="${s.k}" style="--c:${s.col}" aria-pressed="${a.sel.includes(s.k)}"><i></i>${esc(s.no)}</button>`).join('')}</div>
          <label class="sel"><span>Måned</span><select data-k="mon"><option value="now" ${mon === 'now' ? 'selected' : ''}>Nå (${MONTHS[new Date().getMonth()]})</option>${MONTHS.map((m, i) => `<option value="${i}" ${String(mon) === String(i) ? 'selected' : ''}>${m[0].toUpperCase() + m.slice(1)}</option>`).join('')}</select></label>
          <label class="tog"><input type="checkbox" data-k="heat" ${a.heat ? 'checked' : ''}><span>Fargekart <em class="pmut">(blått → rødt = passer best)</em></span></label>
          <p class="hint">Ingen art valgt = de to beste for hver art. Med art valgt: inntil seks, nummerert fra best.</p>
          ${a.res && a.res.length ? '<button class="btn sm" data-a="keepall">★ Behold alle forslagene i utsnittet</button>' : ''}
        </div>
        <div class="mine">
          <h3>Mine plasser <span class="pmut">(${a.saved.length})</span></h3>
          ${a.saved.length ? `<ul>${a.saved.slice().sort((x, y) => y.t - x.t).map((p) => `<li><button class="go" data-go="${p.id}"><span class="dot" style="background:${p.sp.map((k) => SPECIES().find((x) => x.k === k)?.col || '#9fb3c2')[0]}"></span>${esc(p.sp.map((k) => SPECIES().find((x) => x.k === k)?.no || k).join(', '))}<small>${new Date(p.t).toLocaleDateString('nb-NO')}</small></button><button class="iconbtn sm" data-del="${p.id}" aria-label="Fjern plassen">✕</button></li>`).join('')}</ul>
            <button class="btn sm" data-a="delall">${this.delAll ? 'Sikker? Fjern alle' : 'Fjern alle'}</button>`
          : '<p class="hint">Trykk på et forslag og «Behold i kartet». Plassene blir liggende i kartet også når forslagene er slått av, til du fjerner dem.</p>'}
        </div>
        <button class="linkbtn" data-a="about">Om kartet og kilder</button>`;
    };
    this.renderLayers = () => { if (!panel.classList.contains('hidden')) render(); };
    render();
    const open = (v) => { panel.classList.toggle('hidden', !v); btn.setAttribute('aria-expanded', String(v)); if (v) this.closeInfo(); };
    btn.addEventListener('click', () => { if (panel.classList.contains('hidden')) render(); open(panel.classList.contains('hidden')); });
    panel.addEventListener('click', (e) => {
      if (e.target.closest('[data-a="lclose"]')) { open(false); return; }
      if (e.target.closest('[data-a="about"]')) { open(false); this.about(); return; }
      if (e.target.closest('[data-a="keepall"]')) { const n = this.algo.keepAll(); this.note(n ? `${n} plasser beholdt i kartet` : 'Alle forslagene er allerede beholdt'); render(); return; }
      const go = e.target.closest('[data-go]'); if (go) { this.algo.flyTo(go.dataset.go); if (this.mobile) open(false); return; }
      const del = e.target.closest('[data-del]'); if (del) { this.algo.remove(del.dataset.del); render(); return; }
      if (e.target.closest('[data-a="delall"]')) { if (this.delAll) { this.delAll = false; this.algo.remove('*'); } else { this.delAll = true; setTimeout(() => { this.delAll = false; render(); }, 4000); } render(); return; }
      const chip = e.target.closest('[data-sp]'); if (!chip) return;
      const k = chip.dataset.sp, sel = this.algo.sel.includes(k) ? this.algo.sel.filter((x) => x !== k) : this.algo.sel.concat(k);
      this.algo.setSel(sel); render();
    });
    panel.addEventListener('change', (e) => {
      const k = e.target.dataset.k;
      if (k === 'marks') this.marks.setOn(e.target.checked);
      if (k === 'lodd') this.soundings.setOn(e.target.checked);
      if (k === 'fangst') this.fangst.setMap(e.target.checked);
      if (k === 'punkter') this.punkter.setShow(e.target.checked);
      if (k === 'fangstalle') { this.fangst.setAll(e.target.checked); if (e.target.checked && !this.fangst.showMap) { this.fangst.setMap(true); render(); } }
      if (k === 'algo') { this.algo.setOn(e.target.checked); render(); }
      else if (k === 'mon') this.algo.setMonth(e.target.value);
      else if (k === 'heat') this.algo.setHeat(e.target.checked);
    });
  }

  initSearch() {
    const wrap = this.root.querySelector('.search'), input = wrap.querySelector('input'), list = wrap.querySelector('ul');
    wrap.querySelector('[data-a="search"]').addEventListener('click', () => { wrap.classList.toggle('open'); if (wrap.classList.contains('open')) input.focus(); });
    let timer = 0, items = [], sel = -1;
    const show = () => {
      list.innerHTML = items.map((it, i) => `<li role="option" aria-selected="${i === sel}" data-i="${i}">${esc(it.navn)}<small>${esc(it.type)}${it.kommune ? ', ' + esc(it.kommune) : ''}</small></li>`).join('');
      list.classList.toggle('hidden', !items.length);
    };
    const go = (it) => { if (!it) return; list.classList.add('hidden'); input.value = it.navn; wrap.classList.remove('open'); input.blur(); this.api.map.flyTo({ center: [it.lon, it.lat], zoom: /fjord|øy|kommune|by|tettsted/i.test(it.type) ? 12 : 14 }); };
    input.addEventListener('input', () => {
      clearTimeout(timer);
      const q = input.value.trim(); if (q.length < 2) { items = []; show(); return; }
      timer = setTimeout(async () => {
        try {
          const r = await fetch(`${SRC.stedsnavn}/sted?sok=${encodeURIComponent(q)}&fuzzy=true&utkoordsys=4258&treffPerSide=8&side=1`);
          const j = await r.json();
          items = (j.navn || []).filter((n) => n.representasjonspunkt).map((n) => ({ navn: n.stedsnavn?.[0]?.['skrivemåte'] || q, type: n.navneobjekttype || '', kommune: n.kommuner?.[0]?.kommunenavn || '', lon: n.representasjonspunkt['øst'], lat: n.representasjonspunkt.nord }));
          sel = -1; show();
        } catch (e) { items = []; show(); }
      }, 250);
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { sel = Math.min(items.length - 1, sel + 1); show(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { sel = Math.max(0, sel - 1); show(); e.preventDefault(); }
      else if (e.key === 'Enter') go(items[Math.max(0, sel)]);
      else if (e.key === 'Escape') { list.classList.add('hidden'); wrap.classList.remove('open'); }
    });
    list.addEventListener('click', (e) => { const li = e.target.closest('li'); if (li) go(items[+li.dataset.i]); });
  }

  // Dybden under musepekeren (fiskekartets modell)
  initCursorDepth(map) {
    const tip = document.createElement('div'); tip.className = 'cursordepth num hidden'; tip.setAttribute('aria-hidden', 'true');
    this.root.appendChild(tip);
    let timer = 0, seq = 0, last = null;
    const hide = () => { clearTimeout(timer); seq++; tip.classList.add('hidden'); };
    map.on('mousemove', (e) => {
      last = e;
      tip.style.left = (e.point.x + 16) + 'px'; tip.style.top = (e.point.y + 12) + 'px';
      clearTimeout(timer);
      if (map.getZoom() < 10.5) { tip.classList.add('hidden'); return; }
      timer = setTimeout(async () => {
        const my = ++seq, ll = last.lngLat;
        try {
          const r = await this.api.depthAt(ll.lng, ll.lat);
          if (my !== seq) return;
          if (r.land) { tip.classList.add('hidden'); return; }
          tip.textContent = depthText(r.depth) + (r.est ? ' (anslag)' : '');
          tip.classList.remove('hidden');
        } catch (err) { tip.classList.add('hidden'); }
      }, 70);
    });
    map.on('mouseout', hide); map.on('dragstart', hide); map.on('zoomstart', hide);
  }

  closeInfo() { this.root.querySelector('.info').classList.add('hidden'); this.api.setMarks(null); this.picked = null; }

  async pick(lon, lat) {
    const id = (this.pickId = (this.pickId || 0) + 1), card = this.root.querySelector('.info');
    this.root.querySelector('.layers').classList.add('hidden');
    this.picked = [lon, lat];
    this.api.setMarks({ type: 'FeatureCollection', features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: [lon, lat] }, properties: {} }] });
    const head = `<header><span class="num">${fmtLat(lat)} ${fmtLon(lon)}</span><button class="iconbtn sm" data-a="iclose" aria-label="Lukk">✕</button></header>`;
    card.innerHTML = head + '<div class="depthbig num">…</div>';
    card.classList.remove('hidden');
    card.querySelector('[data-a="iclose"]').addEventListener('click', () => this.closeInfo());
    const [d, sed] = await Promise.all([this.api.depthAt(lon, lat).catch(() => null), sediment(lon, lat).catch(() => null)]);
    if (id !== this.pickId) return;
    let big, sub = '';
    if (!d) big = 'Ukjent dybde';
    else if (d.land) big = 'Land';
    else if (d.depth < 0) big = 'Tørrfall';
    else {
      big = (d.est ? 'ca. ' : '') + depthText(d.depth);
      sub = '<div class="wx"><span class="pmut">Henter vind og bølger …</span></div>';
    }
    card.innerHTML = head + `<div class="depthbig num">${big}</div>${sub}${sed ? `<p class="sub">Bunn: ${esc(sed)} <span class="tag">NGU</span></p>` : ''}
      <div class="row"><button class="btn primary" data-a="i3d">Bølger i 3D her</button>${this.punkter.on ? '<button class="btn" data-a="ipt">Lagre punkt</button>' : ''}</div>`;
    card.querySelector('[data-a="iclose"]').addEventListener('click', () => this.closeInfo());
    card.querySelector('[data-a="i3d"]').addEventListener('click', () => this.open3D(lon, lat));
    card.querySelector('[data-a="ipt"]')?.addEventListener('click', () => this.pointForm(lon, lat, d && !d.land && d.depth != null ? Math.round(d.depth) : null));
    if (sub) this.fillWx(card, id, lon, lat, d.depth);
  }

  // Vind og bølger akkurat nå i punktet (MET; Open-Meteo der MET ikke har bølger) – kort og enkelt
  async fillWx(card, id, lon, lat, depth) {
    const box = card.querySelector('.wx'); if (!box) return;
    let st = null;
    try { const S = await import('../three/seastate.js'); const sea = await S.fetchSea(lat, lon); st = S.stateAt(sea, Date.now(), depth || 50); if (!sea.ok.wind && !sea.ok.ocean && !sea.ok.part) st = null; } catch (e) { st = null; }
    if (id !== this.pickId || !box.isConnected) return;
    if (!st) { box.innerHTML = '<span class="pmut">Fikk ikke hentet vind og bølger nå</span>'; return; }
    const DIRS = ['N', 'NØ', 'Ø', 'SØ', 'S', 'SV', 'V', 'NV'], dn = (g) => DIRS[Math.round(((g % 360) + 360) % 360 / 45) % 8];
    const arr = (g) => `<i class="wxa" style="transform:rotate(${Math.round(g)}deg)" aria-hidden="true">↓</i>`;
    const wind = st.noWind ? '<span class="pmut">ingen varsel</span>'
      : `<b class="num">${Math.round(st.ws)}</b> m/s${st.gust != null && st.gust >= st.ws + 2 ? ` <span class="pmut">(kast ${Math.round(st.gust)})</span>` : ''} ${arr(st.wd)} fra ${dn(st.wd)}`;
    const main = st.sys.slice().sort((a, b) => b.h - a.h)[0], wdir = st.metDir ?? main?.dir;
    const wave = st.from == null ? '<span class="pmut">ingen varsel her</span>'
      : `<b class="num">${n1(st.hs)}</b> m${wdir != null ? ` ${arr(wdir)} fra ${dn(wdir)}` : ''}${main && main.tp > 0 && !main.tpEst ? ` <span class="pmut">· ${Math.round(main.tp)} s</span>` : ''}${st.from === 'Open-Meteo' ? ' <span class="pmut">(grovt)</span>' : ''}`;
    box.innerHTML = `<div><span class="wxl">Vind</span>${wind}</div><div><span class="wxl">Bølger</span>${wave}</div><div class="pmut wxs">Nå · MET${st.from === 'Open-Meteo' ? ', Open-Meteo' : ''}</div>`;
  }

  // ---------- Mine punkter (røde nåler med notat) ----------
  pointForm(lon, lat, depth, id = null) {
    const card = this.root.querySelector('.info'), p = id && this.punkter.get(id);
    this.pickId = (this.pickId || 0) + 1;
    card.innerHTML = `<header><span class="num">${fmtLat(lat)} ${fmtLon(lon)}</span><button class="iconbtn sm" data-a="iclose" aria-label="Lukk">✕</button></header>
      <label class="fuin">Notat<textarea class="pt-note" rows="3" maxlength="500" placeholder="F.eks. «god lange-plass, 90 m»">${esc(p ? p.note : '')}</textarea></label>
      <div class="row"><button class="btn primary" data-a="psave">${p ? 'Lagre notat' : 'Lagre punkt'}</button><button class="btn" data-a="pcancel">Avbryt</button></div>`;
    card.classList.remove('hidden');
    const ta = card.querySelector('.pt-note'); setTimeout(() => ta.focus(), 50);
    card.querySelector('[data-a="iclose"]').addEventListener('click', () => this.closeInfo());
    card.querySelector('[data-a="pcancel"]').addEventListener('click', () => (p ? this.showPoint(id) : this.pick(lon, lat)));
    card.querySelector('[data-a="psave"]').addEventListener('click', () => {
      const note = ta.value.trim();
      if (p) { this.punkter.edit(id, note); this.showPoint(id); } else { const n = this.punkter.add(lon, lat, depth, note); this.showPoint(n.client_id); }
    });
  }
  showPoint(id) {
    const p = this.punkter.get(id); if (!p) return;
    const card = this.root.querySelector('.info'); this.pickId = (this.pickId || 0) + 1; this.picked = [p.lon, p.lat]; this.api.setMarks(null);
    this.root.querySelector('.layers').classList.add('hidden');
    let ask = false;
    const draw = () => {
      card.innerHTML = `<header><span class="num">${fmtLat(p.lat)} ${fmtLon(p.lon)}</span><button class="iconbtn sm" data-a="iclose" aria-label="Lukk">✕</button></header>
        <div class="pt-head"><span class="pt-dot"></span><b>Mitt punkt</b>${p.depth_m != null ? `<span class="pmut num">ca. ${p.depth_m} m</span>` : ''}</div>
        ${p.note ? `<p class="pt-txt">${punktNote(p)}</p>` : '<p class="pmut">Ingen notat</p>'}
        ${this.punkter.err ? `<p class="pmut">Ikke lagret på kontoen: ${esc(this.punkter.err)}</p>` : ''}
        <div class="row"><button class="btn" data-a="pedit">Endre notat</button><button class="btn" data-a="pdel">${ask ? 'Sikker? Slett' : 'Slett'}</button><button class="btn" data-a="p3d">Bølger i 3D</button></div>`;
      card.querySelector('[data-a="iclose"]').addEventListener('click', () => this.closeInfo());
      card.querySelector('[data-a="pedit"]').addEventListener('click', () => this.pointForm(p.lon, p.lat, p.depth_m, id));
      card.querySelector('[data-a="p3d"]').addEventListener('click', () => this.open3D(p.lon, p.lat));
      card.querySelector('[data-a="pdel"]').addEventListener('click', () => { if (!ask) { ask = true; draw(); return; } this.punkter.remove(id); this.closeInfo(); });
    };
    draw(); card.classList.remove('hidden');
  }

  about() {
    const sh = document.createElement('div'); sh.className = 'modal';
    sh.innerHTML = `<div class="panel" role="dialog" aria-label="Om kartet"><header><h2>Om kartet</h2><button class="iconbtn sm" data-a="close" aria-label="Lukk">✕</button></header>
      <ul class="about">
        <li><b>Fiskekart:</b> dybden mellom Kartverkets dybdekurver er anslått ut fra avstanden til nærmeste grunnere og dypere kurve. Skravert = sjøkartet har bare et grovt intervall (f.eks. 0,5–100 m), og dybden er gjettet.</li>
        <li><b>Fiskeplasser:</b> samme algoritme som Fiskeguide (dybdekrav, bunnformer, bunntype, måned, fredning, oppdrett), pluss blåkjeft. Kildene står ved hvert forslag.</li>
        <li><b>3D:</b> bølger fra MET og Open-Meteo, justert for strøklengde og skjerming. Modell, ikke målt.</li>
        <li>Ikke for navigasjon.</li>
      </ul>
      <h3>Kilder</h3><ul class="sources">${ATTRIB.map(([n, u, l]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a> <span class="tag">${esc(l)}</span></li>`).join('')}
      <li><a href="https://maps.kystverket.cloudgis.no/" target="_blank" rel="noopener">Kystverket: navigasjonsinstallasjoner</a> <span class="tag">NLOD</span></li>
      <li><a href="https://rdrugis.github.io/Fiskeguide/" target="_blank" rel="noopener">Fiskeguide (algoritmen og artsinformasjon)</a></li></ul></div>`;
    const close = () => sh.remove();
    sh.addEventListener('click', (e) => { if (e.target === sh || e.target.closest('[data-a="close"]')) close(); });
    document.body.appendChild(sh);
  }
}

const depthText = (d) => d < 10 ? `${n1(d)} m` : `${Math.round(d)} m`;

// Bunntype fra NGU i et punkt
async function sediment(lon, lat) {
  const [E, N] = UTM33.forward(lon, lat);
  const px = await wmsImage(SRC.ngu, 'NiN_DK_Det', [E - 25, N - 25, E + 25, N + 25], 3, 3);
  const q = 4 * 4; if (!px || px[q + 3] < 200) return null;
  let best = null, bd = 2500;
  for (const c of NGU_CLS) { const d = (px[q] - c.c[0]) ** 2 + (px[q + 1] - c.c[1]) ** 2 + (px[q + 2] - c.c[2]) ** 2; if (d < bd) { bd = d; best = c; } }
  return best ? best.n[0].toUpperCase() + best.n.slice(1) : null;
}
