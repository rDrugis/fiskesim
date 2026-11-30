# Fiskesim

Fiskekart for norskekysten: dybden mellom dybdekurvene, sjømerker, fiskeplasser fra Fiskeguide-algoritmen, GPS og bølgene i 3D der du er.

**Kart:** https://rdrugis.github.io/fiskesim/ · Informasjon om artene og reglene finnes i [Fiskeguide](https://rdrugis.github.io/Fiskeguide/).

## Hva den gjør

**Kart**
- **Fiskekart:** dybden mellom Kartverkets dybdekurver, fargelagt fra grunt (varmt) til dypt (kaldt), med kurver, kurvetall og loddskudd. Der sjøkartet bare har et grovt intervall (f.eks. 0,5–100 m) er dybden anslått og skravert. Bruer, også flytebruer, regnes som sjø.
- **Dybdekart, Sjøkart og Bunntype:** Kartverkets egne kart og bunntype fra NGU.
- **Sjømerker** fra Kystverket (lys med karakter, staker, varder, bøyer) og **skjær og grunner** fra Kartverket. Trykk på et merke for detaljer.
- **Tidevann:** vannstand og neste flo/fjære fra Kartverket.
- **3D:** bølgene der du trykket, rett fra varslene: høyde fra MET (nærmeste modellpunkt), periode, retning og fordeling vindsjø/dønning fra Open-Meteo, vind fra MET. Bølgelengden regnes ut fra perioden og dybden. Tidslinje 48 timer fram.
- **GPS:** posisjon, følg-modus, fart og kurs.

**Fiskeplasser (Kartlag → Fiskeplasser)**
- **Algoritmen:** dybde, bunnform, bunntype, måned, fredning, oppdrett, smale sund og kjente fiskeplasser, regnet på et 10 m-rutenett og kontrollert mot Kartverkets dybde. Velg arter og måned. Trykk på et forslag for forklaring.
- **Fargekart:** hele sjøen i utsnittet farget etter hvor godt den passer for valgt art og måned, fra blått (svakest her) til rødt (beste ca. 5 % i utsnittet). Samme poeng som forslagene, i blokker på ca. 175 m.
- **Mine plasser:** «Behold i kartet» på et forslag. Plassene ligger lagret i nettleseren på enheten.
- Trykk «Fikk fisk her» / «Ingen fisk her» på et forslag for å logge resultatet.

**Verktøy (verktøymenyen)**
- **Dybdeprofil:** trykk A og B i kartet. Viser anslått dybde langs streken, avstand og retning.
- **Drift:** hvor båten driver med vind og strøm.
- **Drivstoff:** forbruk for en tur, med valgfri automatisk rute som går utenom land og skjær (bare for å finne avstanden, ikke til navigasjon).
- **Mine fiskedata:** statistikk over egne fangster – arter, tidevann, temperatur, vind, lufttrykk, måne, tid på døgnet, dybde, redskap og måned.

**Fangstlogg (krever konto)**
- Logg fangst eller tur uten fangst: art, antall, total vekt, redskap, notat og posisjon (GPS eller trykk i kartet). Dybden hentes fra kartet, og vær, tidevann og måne for fangsttidspunktet hentes automatisk.
- **Andres fisk:** teller ikke for deg. Skriver du inn brukernavnet til den som fikk fisken, logges den også på kontoen deres.
- **Toppliste** blant brukerne (måned/år, antall eller vekt).
- **Fangstnåler i kartet** (Kartlag → Mine fangster), med artsnavn og samling av nære fangster til du zoomer inn. Admin kan se alle brukeres fangster.
- **Mine punkter:** grønne nåler med notat, lagret på kontoen.
- Konto med brukernavn og passord. Fangstene og punktene lagres på kontoen (Supabase) og på enheten, og følger deg mellom enheter. **Fangstene brukes til å forbedre algoritmen.**

Direkte til en plass: `?sted=60.52,5.27&z=13` (valgfritt `&vis=3d`).

## Data og usikkerhet

| Kilde | Brukes til | Lisens |
| --- | --- | --- |
| Kartverket | Dybdedata, sjøkart, terrengmodell, stedsnavn | CC BY 4.0 |
| Kystverket | Navigasjonsinstallasjoner (lys, merker) | NLOD |
| Fiskeridirektoratet | Fiskeplasser, akvakultur | NLOD |
| Kartverket (API for vannstand) | Tidevann | CC BY 4.0 |
| NGU | Bunnsedimenter | Åpne data |
| MET Norway | Vind og bølger | CC BY 4.0 |
| Open-Meteo (varsel og arkiv) | Vær ved fangsttidspunktet | CC BY 4.0 (ikke-kommersiell bruk) |
| Open-Meteo | Vindsjø, dønning og perioder | CC BY 4.0 (ikke-kommersiell bruk) |
| OpenStreetMap via OpenFreeMap | Bakgrunnskart, bygninger, stedsnavn | ODbL |
| Mapzen/Tilezen | Høydefliser i 3D | CC BY 4.0 m.fl. |

Kart- og værdata hentes direkte i nettleseren. Konto, fangstlogg, toppliste og punkter ligger i Supabase (database med innlogging). Tabellene og reglene for hvem som kan lese hva står i `supabase/schema.sql`: hver bruker ser og endrer bare sine egne data.

Det som er anslag:

- **Dybden mellom dybdekurvene**, og særlig der sjøkartet bare har grove intervaller. Grunner som ikke står i sjøkartet finnes ikke.
- **Fiskeplassene og fargekartet** er forslag ut fra bunnforhold og kjente vaner for artene, ikke observasjoner av fisk.
- **Bølgene i 3D** er varsler for nærmeste modellpunkt, ikke målinger. Inne i fjorder kan modellpunktet ligge et stykke unna.

Ikke for navigasjon. Algoritmen holder fredede arter og områder utenfor forslagene, men reglene er forenklet – sjekk alltid Fiskeridirektoratet.

## Utvikling

```sh
npm install
npm run build      # bygger assets/
python3 -m http.server 8000
```

Algoritmedataene ligger i `src/algo/fgdata.js` (opprinnelig fra Fiskeguide, som ikke har algoritmen lenger) og Fiskesims tillegg i `src/algo/extra.js`.

Tester:
- `npm test` kjører enhetstestene i `tests/unit/`.
- Live-testen (`.github/workflows/livetest.yml`) kjører siden i en ekte nettleser i GitHub Actions med ekte data, og tar skjermbilder på PC og mobil. Den har egne moduser per funksjon (f.eks. `only=fangst,heat`). Resultatene havner i grenen `livetest-results`.
- `.github/workflows/hold-vaaken.yml` gjør et lite databasekall hvert tredje døgn så gratisprosjektet i Supabase ikke settes på pause.

## Lisens

Koden er under [PolyForm Noncommercial 1.0.0](LICENSE) fra og med 21.11.2026: fri til ikke-kommersiell bruk (privat bruk, hobby, forskning, skoler, frivillige og offentlige organisasjoner), men ikke til kommersiell bruk uten egen avtale. Den som deler koden videre, må ta med lisensen og linjen «Required Notice» øverst i LICENSE. Versjoner publisert før denne datoen var under MIT-lisens.

Tredjepartskode har egne lisenser (se `LICENSES/`): MapLibre GL JS (BSD-3-Clause) og three.js (MIT). Dataene har sine egne lisenser (se over).
