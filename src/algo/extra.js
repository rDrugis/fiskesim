// Fiskesims tillegg til Fiskeguide-algoritmen. Alt annet er likt Fiskeguide (se core.js og fgdata.js).
// Tilleggene: blåkjeft (ny art), hylle for kveite (gir bare høyere poeng der det finnes en hylle), lysing på slak bakke 40–150 m
// og gjennomgangen av ventelisten 26.11.2026 (sund for sei og lyr, bunntype for brosme, hyse og uer, kveite dypere om høsten).

export function applyExtra(D) {
  const SRC = D.src;
  /* ---- Blåkjeft (ny art i Fiskesim) ----
     Kilder: SNL (alminnelig på 200–800 m fra Vest-Afrika til Nord-Norge), Atlanterhavsparken (blandet bunn fra 100 til
     1000 m), Blueye Robotics (filmet på ca. 120 m i Trondheimsfjorden) og Fiskeskolen S5E15 «Blåkjeftfiske», der kartet
     over typiske blåkjeftplasser peker mot bratte skråninger og kanter fra ca. 100 m ned mot 400–500 m, og mot nebb der
     kurvene buler ut. Fiskeskolens kart er brukt som ekstra referanse, ikke fasit: kjernedypet bygger på SNL og
     Atlanterhavsparken, og er strukket opp til 120 m fordi både Blueye og Fiskeskolen viser fisk der. */
  SRC.snl_blakjeft = SRC.snl_blakjeft || ['Store norske leksikon: blåkjeft', 'https://snl.no/bl%C3%A5kjeft'];
  SRC.ahp_blakjeft = ['Atlanterhavsparken: blåkjeft (blandet bunn fra 100 til 1000 m)', 'https://en.atlanterhavsparken.no/arter/blakjeft'];
  SRC.blueye_blakjeft = SRC.blueye_blakjeft || ['Blueye Robotics: blåkjeft filmet på ca. 120 m (Trondheimsfjorden)', 'https://www.blueyerobotics.com/'];
  SRC.seeberg_s5e15 = ['Seeberg Fiskeskolen S5E15: Blåkjeftfiske (typiske blåkjeftplasser)', 'https://www.youtube.com/results?search_query=Fiskeskolen+sesong+5+episode+15+bl%C3%A5kjeftfiske'];
  D.algo.blakjeft = {
    core: [120, 600], range: [80, 1000],
    w: { edge: 1, nose: 0.6, foot: 0.4 }, b: { knoll: 0.15 },
    bunn: { pref: [3, 4, 5], t: 'blandet bunn', s: ['ahp_blakjeft'] },
    kilde: ['snl_blakjeft', 'ahp_blakjeft', 'blueye_blakjeft', 'seeberg_s5e15'], fs: true, fsim: true,
    hvorfor: 'bratte skråninger og kanter i dype fjorder, ca. 120–600 m (SNL: vanlig på 200–800 m; filmet ned til ca. 120 m); Fiskeskolen viser typiske plasser langs skråningene fra ca. 100 m og nedover og på nebb der kurvene buler ut',
  };
  /* ---- Kveite: hylle ved kant mot dypere vann (Fiskesim) ----
     Tips fra kveitefisker Henrik Sten Gran (TikTok «Kveite guide»): «Kveitene står ofte på hyller i kanter nært dypere
     vann». Støttes av Alt om Fiske (flate kanter og hyller ved struktur, sandsletter nær struktur samler byttefisk) og av
     råd for stillehavskveite (kanten av undervannsplatåer der bunnen faller brått). Algoritmen hadde allerede kant, topp,
     liten topp og flat bunn for kveite; hyllen kommer som et tillegg (inntil +40 %) som bare slår inn der det er nesten
     flatt like rundt og en kant ned mot mye dypere vann innen ca. 250 m. Den endrer ikke dybdekravet (10–70 m) eller
     bunntypen (sand og grus). Merk: HIs merkeforsøk viser at kveita i Vestlandsfjordene står dypt store deler av året
     og grunt om sommeren – det er ikke lagt inn her. */
  SRC.gran_kveite = ['Henrik Sten Gran, TikTok «Kveite guide»: kveita står ofte på hyller i kanter nær dypere vann', 'https://www.tiktok.com/search?q=Henrik%20sten%20gran%20kveite%20guide'];
  SRC.aof_hylle = ['Alt om Fiske (klikk.no): Slik lykkes du med jakten på kveita – flate kanter og hyller ved struktur', 'https://www.klikk.no/friluftsliv/fiske/slik-fisker-du-kveite-7331575'];
  SRC.fbc_halibut = ['FishnBC: stillehavskveite på kanten av undervannsplatåer (beslektet art)', 'https://fishnbc.com/species/pacific_halibut.html'];
  if (D.algo.kveite) {
    D.algo.kveite.b = Object.assign({}, D.algo.kveite.b || {}, { shelf: 0.4 });
    D.algo.kveite.kilde = (D.algo.kveite.kilde || []).concat(['gran_kveite', 'aof_hylle', 'fbc_halibut']);
    D.algo.kveite.hvorfor = (D.algo.kveite.hvorfor || '') + '; hyller – nesten flatt parti helt inntil en kant ned mot dypere vann';
  }
  /* ---- Lysing: slak bakke med fin bunn, helst 70–100 m (Fiskesim) ----
     Fiskeskolen (muntlig, nov. 2026): lysinga liker fine sedimenter i slak bakke, gjerne 40–100 m. Havforskningsinstituttet
     (via blogg-research 25.11.2026): flatere mudderbunn 70–150 m nær dypere vann, små hauger og litt strøm hjelper.
     Brukerens egne fangster 21. og 22.11.2026 ble tatt i bakker på ca. 70–80 m; algoritmens nr. 1 den 22.11 var en flate på 161 m.
     2.12.2026: før fikk nesten alle slake fjordsider 96–99 poeng og var umulige å skille. Nå er kjernedypet 70–100 m
     (avtar mot 35 og 170 m), slak bakke veier like mye som «nær dypere vann», og små topper og smale sund gir litt ekstra.
     Testet på blokker á ca. 175 m i et område i indre Hordaland i november: brukerens tre fangster fra 21.11 havnet på
     plass 3, 8 og 5 i området rundt (før: 3, 7 og 16), og 44 blokker mot før 162 fikk 90 poeng eller mer. Usikkert: én dag, ett område. */
  SRC.fiskeskolen_lysing = ['Seeberg Fiskeskolen (muntlig, nov. 2026): lysing liker fine sedimenter i slak bakke, gjerne 40–100 m', 'https://www.youtube.com/results?search_query=Fiskeskolen+lysing'];
  if (D.algo.lysing) {
    D.algo.lysing.core = [70, 100]; D.algo.lysing.range = [35, 170];
    D.algo.lysing.w = { neardeep: 1, slake: 1, flat: 0.3 };
    D.algo.lysing.b = { knoll: 0.15, sund: 0.1 };
    D.algo.lysing.kilde = (D.algo.lysing.kilde || []).concat(['fiskeskolen_lysing']);
    D.algo.lysing.hvorfor = 'slakke bakker med myk bunn, helst 70–100 m, nær dypere vann; litt ekstra for små topper og smale sund (Fiskeskolen: fine sedimenter i slak bakke, gjerne 40–100 m)';
  }
  /* ---- Gjennomgang av ventelisten (26.11.2026) ----
     Bare endringer med støtte i mer enn én kilde, eller som retter en for streng regel, er tatt med. Fangstloggen er tynn
     (få fisk), så den brukes som pekepinn, ikke fasit. Ikke tatt med: uer-fredning (ikke bekreftet hos Fiskeridirektoratet),
     dybde etter årstid for torsk og lange (allerede dekket av dagens måneder og ramme), lysing (allerede justert 22.11),
     dyprenner inn fra havet (trenger et nytt terrengtrekk som ikke finnes i modellen). */
  SRC.alvestad_sei = ['Asgeir Alvestad: tips og triks hvis du vil fiske sei (strøm, sund, topper av grunner, storsei nær bunnen også i dyprenner)', 'https://www.asgeiralvestad.no/tips-og-triks-hvis-du-vil-fiske-sei/'];
  SRC.alvestad_blogg = ['Asgeir Alvestad (blogg): artsartikler om lyr, brosme, uer, hyse og lange', 'https://www.asgeiralvestad.no/'];
  SRC.dintur_kveite = ['Dintur/Klikk: kveita trekker dypere fra slutten av oktober, mot gyteplasser på ca. 150–350 m i desember', 'https://www.klikk.no/friluftsliv/fiske/slik-fisker-du-kveite-7331575'];
  const A = D.algo, add = (sp, k) => { if (A[sp]) A[sp].kilde = (A[sp].kilde || []).concat(k); };
  // Sei: strøm og smale sund (Alvestad; vanlig erfaring), og storsei nær bunnen dypere om høsten (Alvestad; to av tre egne
  // høstfangster på 112–143 m). Kjernedypet høst/vinter står (5–70 m), bare den ytre rammen strekkes til 220 m, så dype
  // kanter og topper kan komme med uten å trumfe de grunne.
  if (A.sei) { A.sei.range = [0, 220]; A.sei.w = Object.assign({}, A.sei.w, { sund: 0.4 });
    if (A.sei.mnd && A.sei.mnd['4-8']) A.sei.mnd['4-8'].w = Object.assign({}, A.sei.mnd['4-8'].w, { sund: 0.4 });
    add('sei', ['alvestad_sei']); }
  // Lyr: odder og sund mot åpent vann der strømmen går (Alvestad; én egen fangst i smalt sund). Liten vekt.
  if (A.lyr) { A.lyr.w = Object.assign({}, A.lyr.w, { sund: 0.3 }); add('lyr', ['alvestad_blogg']); }
  // Brosme: står også på slake skråninger med bløt bunn (Alvestad), så slam skal ikke trekke ned (var −40 %).
  if (A.brosme && A.brosme.bunn) { A.brosme.bunn = Object.assign({}, A.brosme.bunn, { pref: [5, 4], avoid: undefined, t: 'helst hardbunn, men også bløt bunn i skråninger' }); add('brosme', ['alvestad_blogg']); }
  // Hyse: sand og mudder (Alvestad; HI omtaler hysa som bløtbunnsfisk). Sand gir nå også pluss.
  if (A.hyse && A.hyse.bunn) { A.hyse.bunn = Object.assign({}, A.hyse.bunn, { pref: [1, 2], t: 'sand og mudder' }); add('hyse', ['alvestad_blogg']); }
  // Uer: bratte bergvegger, topper og rygger (Alvestad) – hard bunn gir pluss der NGU har kartlagt. Ingen bunn trekker ned.
  if (A.uer && !A.uer.bunn) { A.uer.bunn = { pref: [5, 4], t: 'hardbunn ved bratte vegger og rygger', s: ['alvestad_blogg'] }; add('uer', ['alvestad_blogg']); }
  // Kveite: dypere fra november mot gytingen (Dintur/Klikk; HIs merkeforsøk viser at kveita står dypt store deler av året
  // i Vestlandsfjordene). Fisket er stengt 20.12–20.4, så det gjelder i praksis november og starten av desember.
  if (A.kveite) { A.kveite.mnd = Object.assign({}, A.kveite.mnd || {}, { '11-12': { core: [30, 150], range: [10, 300], w: A.kveite.w, hvorfor: 'om høsten trekker kveita dypere mot gyteplassene (ca. 150–350 m i desember), så kanter og topper ned mot 150 m kommer med' } });
    add('kveite', ['dintur_kveite']); }
  D.art.blakjeft = { no: 'Blåkjeft', lat: 'Helicolenus dactylopterus', col: '#4f6fd8', kort: 'Dype fjorder, ca. 200–800 m', omr: null };
  D.algoUt = String(D.algoUt || '').replace('Flyndrer, blåkjeft og skjellbrosme er ikke med ennå', 'Flyndrer og skjellbrosme er ikke med ennå (blåkjeft er lagt til i Fiskesim)');
  /* Dyprenner for lange og brosme (8.12.2026, test). Bonus 0,3 der bunnen stiger på begge sider på tvers (se broadGrid i core.js).
     Test mot brukerens fangster ved Salhus og sør for Bergen: brosme fra plass 371 til 125 av ca. 1350 blokker, lange fra 6 til 4,
     ingen fangst dårligere. Svakt grunnlag (ca. 6 steder). Kan slås av i Kartlag; fjern disse to linjene for å ta det helt bort. */
  if (A.lange) A.lange.bR = { renne: 0.3 };
  if (A.brosme) A.brosme.bR = { renne: 0.3 };
  return D;
}
