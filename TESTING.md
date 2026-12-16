# Testprotokol · 0.1.2

## To lokale iPhone-optagelser med gul tape

Der er ét sving pr. fil. Den korte del af måtten måler 30 × 15 cm inklusive den sorte stribe. Hjørnerne er valgt visuelt. Tee-hullet er virtuel bold, og mållinjen peger mod højre langs måttens kant. Begge originale MOV-filer er 1280 × 720 med ca. 240 billeder/s omkring passagen. Tidsstemplerne i disse afsnit følger realtid. Vælg **Real Time**, selv når browseren afspiller langsomt.

En separat gennemgang med Chrome VideoDecoder brugte filernes tidsstempler og FairwayLabs Lab.process ved 480 × 270. Den gennemgik 1.031 og 761 billeder med starttid i de viste tidsintervaller. Med farveprøve fra stillestående tape fandt den oprindelige metode ingen gyldige sving. Med **Yellow Tape on Turf** gav hver fil ét registreret sving uden ekstra passager.

| Optagelse | Ca. tidspunkt | Punkter i beregning | Fart i måttens plan | Bane relativt til mållinjen |
| --- | ---: | ---: | ---: | ---: |
| Første | 2,36 s | 6 | 32 km/h | ca. −4° |
| Anden | 1,71 s | 4 | 59 km/h | ca. 0° |

Den almindelige videoimport i Chrome gav ved 1/16× henholdsvis 32,5 og 60,0 km/h med −3,3° og −0,3°. Den kørsel viste ingen oversprungne eller tabte billeder i de to testvinduer. Det andet sving har kun fire punkter, heraf ét tæt på kanten. Appen viste **Limited tracking data**. Ved ⅛× var der tidligere billedtab og afvisninger. Små ændringer af hjørner og boldplacering kan ændre det målte resultat eller få det afvist. Markørens højde og fysiske hastighed er ukendte. Tracking Confidence er en intern vurdering af sporet. Der er ingen ekstern reference for farten eller vinklen, og én markør giver ingen Face Angle. Optagelsernes billedfrekvens siger intet om browserens livekamera.

Kør `node tests/recordings.cjs` fra projektmappen med de to originalfiler i `videos`, Chrome og Playwright. Testen bruger brugerfladens normale import, kalibrering og tidslinje omkring hvert sving ved 1/16×. Den kontrollerer et enkelt gemt videoslag og ukendt Face Angle. Denne test afhænger af browserens leverede billeder. Hvis et kritisk billede mangler, skal målingen afvises. De lokale MOV-filer ignoreres af Git.

## Udført i udviklingsmiljøet

Den særskilte test `node tests/live-preview.cjs` bruger Chrome og Playwright. Den ændrer farve på et syntetisk kamera og aflæser pixels i det synlige billede. Den simulerer gentagne tidsstempler, manglende billedkald, pause og en blokeret videotid. Den kontrollerer også tapevalg, kalibrering, replay, genstart med 30 FPS og oprydning. Det efterligner fejltilstandene i browseren. Testen kræver stadig opfølgning på en rigtig iPhone både fra hjemmeskærmen og i Safari.

15. december 2026 på Windows med Node 24 og Chrome i automatiseret tilstand.

- `node --test tests/*.test.js` kører 19 test med Node uden ekstra pakker. Perspektiv, omvendt retning, ugyldige punkter, farve, bevægelse, markørpar, afgrænsning til måtten, kantfejl, lineære passager, timing, afvisning, fysik, typer, data og offlinecachens filliste er dækket.
- `node tests/browser.cjs` kræver Playwright til Node og Chrome. Det er en valgfri udviklingsafhængighed. Uden `FAIRWAYLAB_URL` håndterer Playwright anmodninger mod et lokalt, fiktivt HTTPS-domæne i hukommelsen og blokerer service workers. Der er ingen ekstern upload.
- Chrome med virtuel videokilde leverede i en stikprøve omkring 20 FPS ved 1280 × 720, selv ved et ønske om 240. Det er en softwarekilde. Tallet beskriver ingen smartphone.
- En genereret markør bevægede sig i demoen fremad med 2 m/s, og brugerfladen viste 7.2 km/h. Ideelle punkter ved 35 m/s blev afvist ved 60 FPS og godkendt ved 240 FPS. Det tester kode og grænser under kontrollerede forhold.
- Browserforløbet øver demo, frame-trin, PNG, virtuelt kamera, seks tryk, kontrolafstand, tidligere kalibrering, stop, simulation, perspektivskift, skift af enhed, separate kilder, genindlæsning og mobilbredder. En kort lokalt genereret WebM passerer videoimport, farveprøve og kalibrering frem til slagbogen. Videoklippet har sandfarvet tape. Et syntetisk kamerafeed med sort tape og to passager registreres automatisk med Driving Range i forgrunden. Farvetestene dækker også gult, mørkt græs, træfarvede felter og bevægelsesfilteret.
- Windows-sandkassen afviste loopback-forbindelsen. Offline-testen bruger derfor en isoleret simulering af workerens installation, aktivering, cache og anmodninger under en undermappe. Den beviser ikke, at et fysisk apparat har installeret appen.

## Hvad billedintervallet alene betyder

Kør `node tools/sampling.js`. Programmet flytter tidspunktet for impact gennem 100 placeringer i ét billedinterval for hver frekvens og fart. Tabellen viser antal accepterede af 100 ideelle passager over 1,6 m. Markøren følger en ret linje med kendte punkter. Ingen pixels, støj, slør, højdefejl eller tabte billeder indgår. Dette er en grænsetest af detektorens nuværende regler, ikke forventet succesrate på en telefon.

| Fart | 30 FPS | 60 FPS | 120 FPS | 240 FPS |
| --- | ---: | ---: | ---: | ---: |
| 2 m/s | 100 | 100 | 100 | 100 |
| 10 m/s | 100 | 100 | 100 | 100 |
| 20 m/s | 0 | 100 | 100 | 100 |
| 25 m/s | 0 | 70 | 100 | 100 |
| 35 m/s | 0 | 0 | 100 | 100 |
| 45 m/s | 0 | 0 | 97 | 100 |

## Valgfri rigtig browser- og offlinetest

Start `node tools/server.js` i en terminal. Åbn en anden terminal i projektmappen. Hvis Playwright ikke er tilgængelig i Node, kan den installeres lokalt som testværktøj med `npm install --no-save --package-lock=false playwright`.

```powershell
$env:FAIRWAYLAB_URL = 'http://127.0.0.1:4173/FairwayLab/'
node tests/browser.cjs
Remove-Item Env:FAIRWAYLAB_URL
```

Denne variant venter på den rigtige service worker, afbryder browserens netværk og prøver en ny indlæsning med demoen. Brug en separat browserprofil til test, da appen gemmer prøveinput lokalt.

## Første fysiske test · 15–25 minutter

Stop, hvis der ikke er sikker frigang. Brug kun langsomme passager og ingen bold til at begynde med. Fulde sving kræver sikker plads og en opsætning, der allerede er vurderet egnet. [Guide til måtten](CALIBRATION.md).

1. Notér telefonmodel, OS, browser eller hjemmeskærm, kamerahøjde, vinkel fra lodret, synlig bredde, linse, lys og tapens mål. Notér om kort græs, tee-hul og hele jernets synlige spor er fri af skjul.
2. Start ved 1280 og analysebredde 480. Kør hver indstilling 30, 60, 120 og 240 FPS i 10 s efter stabilisering. Notér ønsket, indstillet og modtaget FPS, p95 i cm, behandlingstid samt oversprunget/tabt. Gentag bedste to ved 640. Stabil høj frekvens er vigtigere end et stort tal i kapabiliteterne. Kalibrer efter sidste formatvalg.
3. Mål et kontrolstykke på 30–50 cm uafhængigt af de fire kalibreringshjørner. Gentag i midten, til begge sider og i en anden retning. Beregn 100 × |måling − reference| / reference. Test også en fast markør i hovedets typiske højde. Kontrollér vinkel ved at føre markøren langs en lineal med kendt retning.
4. Udfør ti forsøg, hvor markøren står stille eller bevæges ved siden af zonen. Udfør så ti langsomme fremadrettede passager uden at flytte telefonen. Hold mindst to sekunders pause. Markér for hvert forsøg, om der kom ét, ingen eller flere slag. Notér fart, vinkel, kvalitet og antal punkter. Gem test-JSON og eventuelt et beskåret, privatlivssikkert billede fra et godt og et dårligt forsøg.
5. Gentag med en ændring ad gangen. Prøv andet lys, større eller mindre tape, anden højde og ca. 15° skråstilling. Start altid med ny kalibrering. Sammenlign ét mærke med to. Hvis to mærker fejler, slå parfunktionen fra og fjern det ekstra mærke.
6. Først når langsomme passager er stabile kan halve, og i egnede omgivelser fulde, sving testes. Opdel resultaterne pr. interval. Prøv samme opstilling med telefonens slowmotion og en kendt tidsbase. Kontrollér, hvor mange unikke skarpe frames der findes før og efter bolden.
7. Test ti gentagelser i Driving Range med og uden grafik i forgrunden. Kontrollér opvarmning efter fem minutter, lydsignaler, automatisk genaktivering og at kameraet stopper ved baggrundsskift. Test tilladelse afvist, skærmrotation, lås, offlineopstart og genåbning fra hjemmeskærm. Sammenlign Safari/Chrome med installeret app på den konkrete enhed.

### Logark til kopiering

| Opsætning | Ønsket / indstillet / modtaget FPS | p95 cm | Analyse ms | Fejl på afstand | Fundet / forsøg | Falske | Noter |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Telefon, 1280, langsom | | | | | /10 | /10 | |
| Telefon, 640, langsom | | | | | /10 | /10 | |
| Video, tidsbase kendt | | | | | /10 | /10 | |

## Foreslåede beslutningsgrænser

De følgende mål er forslag til næste udviklingsrunde, ikke opnået præcision. Ti forsøg er en første screening. Udvid til mindst 30 for hver hastighed og opstilling før endelige konklusioner.

| Kontrol | Foreløbigt mål | Ved fejl |
| --- | --- | --- |
| Kontrolafstand i planet | Højst 5 % ved alle kontrolsteder | Større rektangel, ny vinkel, tjek højdefejl |
| Langsom passage | Mindst 9 af 10, ingen dobbeltslag | Se replay og mærkets udstrækning |
| Negativ kontrol | 0 registreringer i 10 forsøg uden passage | Fjern farvekonflikter, mindre zone |
| Fast retning | Median absolut vinkelfejl højst 3° | Længere målreference, højere opløsning |
| To mærker | Median absolut fejl højst 3° ved kendte 0°, ±5° og ±10° | Brug ét mærke og ukendt flade |
| Fart ved uafhængig reference | Median absolut relativ fejl højst 10 %, rapportér også 95-percentilen | Undlad at bruge fart ved dette tempo |
| Drift | Ingen nedbrud i 5 min, p95 og tab stabile i aktiv Range | Sænk analyseopløsning, mål Worker-behov |

En kendt afstand alene validerer ikke hastighed. Brug en uafhængig tidsreference, fx en anden optagelse af bevægelse mellem to kendte punkter med verificeret tidsbase. Sammenlign m/s på samme strækning. Gentagne håndsving kan afvige fysisk. Standardafvigelsen viser samlet spredning, ikke isoleret sensorstøj. En launch monitor, som kræver en rigtig bold, skal sammenlignes i et dertil egnet miljø. Brug sammenlignelige referencepunkter på hovedet og skeln mellem hastighed i planet og 3D-hastighed. Rapportér systematisk bias, absolut fejl, andel af afviste og fejl på godkendte slag hver for sig.

