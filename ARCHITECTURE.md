# Arkitektur og teknisk vurdering

## Valg af platform

Browserens ES-moduler, Canvas 2D og almindelig JavaScript gør hele appen statisk. Projektet har relative stier og egen service worker. Det følger den enkle Pages-arbejdsgang fra Slagspor, uden delt kode eller afhængigheder til naboprojekter. Der er intet bundlerkrav og ingen CDN-filer. Node bruges til lokale test og en valgfri udviklingsserver.

Én kendt farve på et lille objekt gør segmentering og sammenhængende områder til en enkel start. En optisk flowberegning kan miste en markør, som har flyttet sig en halv meter mellem billeder. Reflekser, træårer og skygger gør ren baggrundssubtraktion skrøbelig. Bevægelseskravet undersøger derfor ændring i de fundne farveområder. Et mønster som ArUco kræver flere skarpe pixels end en lille farveplet. Kalman-filter, OpenCV.js, WASM og ML er ikke nødvendige for forsøget. Et filter kan senere forudsige en søgeregion, men må aldrig forvandle en forudsigelse til en målt frame.

## Ansvar og grænser

| Modul under src | Ansvar og enheder |
| --- | --- |
| camera.js, frame-worker.js | Kameraønsker, diagnostik, videokald og tidsstemplede billeder |
| picker.js | Berøringer, træk, forstørrelse og koordinater i det frosne billede |
| vision.js | RGBA til farvekomponenter, valgfri bevægelse, kandidater og rektangler |
| tracker.js | Ét mærke eller valideret par, normaliseret position og valgfri retning |
| calibration.js | Homografi fra fire hjørner eller målestok fra et kendt linjestykke. Omsætning mellem billede og meter i måttens plan |
| swing.js | Klar, ved bolden, tilbagesving, nedsving, passage, gennemsving og ventetid |
| analysis.js | Regression i meter og sekunder, grader, fejlmål og afvisning |
| lab.js | Billedbehandling, kort buffer og sidste forsøg |
| camera-ui.js, overlay.js | Kilder, frys, kalibrering, replay, tegning og eksport |
| demo.js | Deterministisk optisk testscene med egen kalibrering |
| clubs.js | Fysisk profil, normaliseret indsats, virtuel profil og antaget boldstart |
| physics.js | Acceleration, numerisk integration, landing, hop og rul |
| classify.js | Slagtype ud fra start og spinakse |
| game.js | Ren funktion fra svinginput til slag og trajektorie |
| render.js | Tre projektioner af samme koordinater, tracer og spredning |
| stats.js, storage.js | Statistik, lokal lagring og valideret JSON-import |
| app.js, ui.js, icons.js | Navigation, input, tilstand, lyd og præsentation |

Kameraet behøver ingen fysik for at producere et godkendt spor. En anden detektor skal kunne levere tidsstemplede punkter med positionskvalitet. Et spil kan kalde `shot({physical, virtual, ms, path, face, hand})` uden kamera eller DOM. En ukendt slagfladevinkel er `null`. Tidspunkt, kilde og kvalitet lægges til ved lagring. Kilderne `camera`, `file` og `manual` gemmes separat i historikvisningen. Demoer springer lagring over.

## Kameratid og kapacitet

Vi anmoder om et bagkamera med 240 FPS som et ønske. Der kan også vælges 120, 60 og 30. Browseren kan forhandle en anden frekvens. Hvis det ønskede niveau ikke nås, afprøves en høj minimumsfrekvens inden for det rapporterede maksimum og en lavere ønsket opløsning. Opløsning og FPS er en kombination, og et kapabilitetsmaksimum er ingen garanti. Automatisk søgning efter den mest stabile kombination over længere tid er fremtidigt arbejde.

- **Set** kommer fra `getSettings()`. **Received** er 1000 divideret med gennemsnittet af forskelle mellem billedtider i ms. Vinduet er højst 60 analyserede billeder. **Processed** tæller behandlinger pr. sekund på enhedens ur. Der kan være gentagne billeder. **p95** er det 95. percentil efter mindst 15 intervaller. Ved afgrænset sporing beregnes en vejledende øvre fart fra den korteste vej langs mållinjen til områdets indre kant divideret med to p95-intervaller. Modellen forudsætter en punktmarkør i måttens plan og et lige spor. Slør, tab og afskårne markører kan sænke grænsen.
- **Test 240 FPS** er en særskilt forespørgsel på bagkameraet med mindst 235 FPS og et ønske om 240. De tre sekunders kontrol kræver mindst 235 FPS på både billeduret og det lokale ur samt p95 på højst 5 ms. Grænserne er valgt til diagnostik og validerer hverken sensoreksponering eller svingmåling. En afvisning eller et stop i denne test giver ingen automatisk genstart ved 30 FPS.
- `requestVideoFrameCallback` følger kompositionen. Et display på 60 Hz kan begrænse callbacks, selv hvis sensoren kan mere. Videoens `presentedFrames` afslører spring mellem callbacks. Afspillerens `droppedVideoFrames` er et andet tal. Begge kan overse sensortab og må ikke lægges sammen. `captureTime` bruges kun, når browseren oplyser den. Analysetiden omfatter kopiering og detektion frem til og med svinganalysen. Overlay og efterfølgende UI er udeladt.
- Livebilledet er et synligt videoelement med inlineafspilning i samme billedramme som grafikken. Analysen skalerer direkte fra videoen. Et stillbillede kopieres kun ved frysning eller eksport.
- Ved manglende eller gentaget `mediaTime` forsøger livekameraet stigende `captureTime`. Efter ca. et halvt sekund uden brugbare tidsstempler prøves en kopi af kamerasporet med `MediaStreamTrackProcessor` direkte eller i en worker. Ved indstillet frekvens over 60 FPS eller i 240 FPS-testen prioriteres denne mulighed fra start. Pixeldata og tid i mikrosekunder kommer fra samme VideoFrame. Analysevinduet nulstilles ved skift af tidskilde.
- Uden tidsdata følger skærmopdateringer markøren. PreviewPass kræver mindst tre forskellige positioner, mindst 3,5 cm på hver side og en observation i zonen. Appens ur bruges her kun til at begrænse gamle observationer og gentagelser. En sådan passage kan ses i Replay og giver ingen fart, boldflugt eller historik. Ukendt videotid giver heller ingen slag.
- En separat kontrol ser efter fremdrift i afspilningsuret, videobilleder eller tidsstempler. Efter ca. 2,2 sekunders stilstand eller 5 sekunders ventetid på afspilning efter kameraadgang prøves én ny forbindelse. Der bruges ingen sammenligning af motivet, så en stillestående måtte ikke i sig selv udløser en genstart.
- Livebilledet er højst 1280 pixels på den lange side. Analysen er som udgangspunkt 480. I de seneste billeder gemmes højst 96 billeder og omtrent 20 MiB rå pixels per buffer, med mindst otte billeder. Et genkendt forsøg fastholdes særskilt med fire efterfølgende billeder. Ved store kvadratiske analysebilleder kan minimumstallet og efterløbet overskride grænsen. Indhold går tabt ved stop, genindlæsning eller nulstilling af analysen.
- Billedbehandling og rendering deler hovedtråden. Livegrafik tegnes højst hver 15 ms, mens analysen kan tage imod flere billeder. Hvis kameraet er for langsomt, mål først forskellen ved 320, 480 og 640. Ved brug af workeren sender den kun ét aktivt billede ad gangen og springer resten over, så der ikke opbygges en kø.

### Hvor meget flytter en markør sig?

Forudsat konstant 35 m/s og jævne tidsintervaller. Punkter er det forventede antal tidsprøver under hele passagen over 1,6 m, afhængigt af fasen mellem kamera og passage.

| FPS | Interval | Afstand | Punkter |
| ---: | ---: | ---: | ---: |
| 30 | 33,33 ms | 116,7 cm | 1,37 |
| 60 | 16,67 ms | 58,3 cm | 2,74 |
| 120 | 8,33 ms | 29,2 cm | 5,49 |
| 240 | 4,17 ms | 14,6 cm | 10,97 |

30–60 er forsigtige forsøgsmål for browseren. 120 og 240 skal demonstreres for den konkrete telefon. Højere billedfrekvens hjælper kun, når markøren også er tydelig. iOS' AVFoundation og Androids Camera2 har særlige native formater for høj billedfrekvens. De giver ingen tilsvarende garanti til Safari, Chrome eller en installeret PWA. Filimport med langsom afspilning kan bringe flere kodede billeder gennem skærmens callbacks. Det er ikke en garanteret dekodning af hvert eneste billede.

## Fra farve til sving

Med målebånd og gul markør kan skygger på træ ligne tapen. Ud over baggrundstesten kræves, at rød eller grøn kanal bliver lysere, eller at den gule komponent stiger i forhold til blå. Filteret gælder kun i målebåndstilstand for de relevante gule nuancer. Bevægelig baggrund og automatisk eksponering er stadig mulige fejlkilder.

Ved **Tape Measure** sættes meter pr. pixel fra afstanden 1–2 i kildebilledet. Punkt 3 er nulpunkt, og vektoren fra 3 til 4 definerer slagretningen. Det giver én ensartet skala under antagelse om lodret kamera og samme plan. Sporingsstriben er centreret på bolden og har en bredde på to gange impact-radius plus eventuel markørafstand ved to markører. Ved farvet tape og en farvetolerance på højst 20° tilføjes 3 cm på hver side for at undgå afskårne markører. Bredere filtre tager for meget gulv med ved den udvidelse. Længden følger referencen med afkortning ved billedkant. Før farvesegmentering udelades pixels med en samlet absolut RGB-ændring under 55 fra det frosne billede. Referencebilledet er lokalt i hukommelsen. Ved genbrug af kalibrering tages et nyt referencebillede.

**Set Background** tager en ny reference fra videokilden uden grafik. Detektoren og billedbufferen nulstilles uden at ændre målestokken. Ved gul tape over varme træfarver kræves en stigning i (2G − R − B) / max(R,G,B) på mere end 0,08. Det dæmper ændringer fra lysstyrke alene. I **Tape Measure** frasorteres også flader over 144 cm² ved den kalibrerede skala og striber med sideforhold over 10. Disse grænser er heuristiske. Kraftigt bevægelsesslør kan også fjerne en ægte markør.

**Sample Tape** bruger et felt på 5 × 5 pixels. For farvet tape bestemmes farvetone samt grænser for lys og mætning. Sort tape genkendes på lav lysstyrke og små forskelle mellem RGB-kanalerne. Bevægelsesfilteret er mere følsomt i sort tilstand. Store områder og meget tynde komponenter fravælges. Fire sammenhængende naboer danner et område. Vi bruger tyngdepunkt, udfyldningsgrad og pixelantal. En konkurrerende stor markør kan udløse afvisning. Rammen følger **tapens synlige område**, ikke hovedets fulde kontur. Et par kræver præcis to kandidater og afstand inden for ±25 %. Den synlige linjes normal vælges nærmest målretningen. Det skøn kan være forkert ved højde, hældning, overlap eller rotation.

Fire ikke-kollineære hjørner i korrekt rækkefølge bestemmer en projektiv afbildning med otte frihedsgrader. Boldpositionen er nul og målretningen positiv x. Positiv y er mod højre set fra bolden mod målet. Ingen automatisk spejling for venstrehåndede. Deres slagtypenavne spejles. Detektionszonen er en cirkel med radius 7,5 cm som udgangspunkt. Passage kræver positiv fremdrift gennem x = 0 inden for radius. Passagetid og offset interpoleres mellem nabopunkter.

De op til otte nærmeste punkter inden for ±100 ms og ±85 cm bruges til lineær regression af x(t) og y(t). Hvis de spænder over mindre end 8 cm i slagretningen, medtages flere af de nærmeste punkter i samme vindue. Hastigheden er længden af regressionsvektoren, og retningen er atan2(vy,vx). Det er en gennemsnitlig **plan markørhastighed nær impact**. Kravene omfatter mindst fire punkter, to på hver side i tid, højst 52 cm mellem punkterne hen over bolden, mindst ét inden for 18 cm langs x, maksimalt 55 ms mellem nabopunkter og begrænset afvigelse fra en ret linje. En passage ved 35 m/s og 60 FPS falder derfor normalt uden for kravene. Afvisning i stedet for ekstrapolation er tilsigtet.

Kvalitetstallet kombinerer markørens størrelse og udfyldning (45 %), punktantal (25 %) og regressionsfejl (30 %). Minimum er 65 af 100. Tallet er en heuristik. Det er hverken sandsynligheden for et korrekt slag eller en garanti mod systematiske fejl. Efter et godkendt slag er der 1,05 s pause i kildens tid. Ved afvisning venter detektoren 120 ms, så en fejlregistrering på gulvet ikke spærrer et helt sekund. Et tilbagesving kan være helt uden for billedet og kræves derfor ikke. En tilstrækkelig hurtig, målrettet bevægelse af en tilsvarende farve gennem zonen kan give falsk registrering.

## Hvad ved vi om slaget?

| Klasse | Eksempler |
| --- | --- |
| Observeret | Farvepixels, tyngdepunkt i billedet, tidsstempel og leverede kameraindstillinger |
| Beregnet | Position i måttens koordinatsystem, regressionsfejl, interpoleret passage, billedrytme |
| Estimeret | Hastighed og køllebane i 2D. Med to mærker også projiceret slagflade og forskel til banen |
| Ukendt | Lodret bevægelse, faktisk angrebsvinkel, dynamisk loft, fysisk træfpunkt, svingplan og fuldt tempo |
| Antaget | Centralt træf, profilens angrebsvinkel og smash, spinmodel, fast underlag, ingen vind. Ved ét mærke antages fladen at følge banen |
| Simuleret | Virtuel køllehastighed, boldfart, start, spin, kurve, apex, flyvetid, carry, landing, hop og rul |

## Fysikmodel

Indsatsen er fysisk fart divideret med profilens referencefart. Virtuel fart er indsats gange den virtuelle profils referencefart. Med 19 m/s i et 4-jern svarer det til 50 % og 16 m/s med pitching wedge. Hastighedsprofilerne opsummerer forskelle i typisk køllelængde og vægt. Længde korrigeres ikke en ekstra gang. `profile` kan overskrive referencefarter i koden. Et halvt sving antages ikke automatisk at have halv carry.

Boldens startfart er virtuel fart gange smash. Den vandrette start er vægtet mod slagfladen. Åbningsforskellen og antaget spin loft bestemmer fortegnet og størrelsen på spinaksen. Uden fladevinkel antages nul forskel. Det betyder, at en enkelt markør ikke kan dokumentere draw eller fade. Spin skaleres med indsats. Basisværdierne er redigerbare modelvalg, ikke en tabel over dine egne slag.

Integrationen bruger 8 ms trin. Modstand virker mod hastigheden, løft vinkelret på den med tilt efter spinaksen. Lufttæthed, masse, radius, tyngdeacceleration, spinhenfald og simple dimensionsløse koefficienter står i `physics.js`. Koefficienterne er tilnærmelser inspireret af aerodynamik, ikke en direkte implementering af en bestemt forsøgsserie. Første jordkontakt interpoleres, efterfulgt af ét dæmpet hop og konstant rulledeceleration. Slagtypen er en klassifikation ud fra retning og spinakse. Grafikken er tre Canvas-projektioner af samme rumlige kurve.

## Tekniske kilder

- [MDN om getUserMedia og sikker kontekst](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia) · [frameRate](https://developer.mozilla.org/en-US/docs/Web/API/MediaTrackConstraints/frameRate) · [kapabiliteter](https://developer.mozilla.org/en-US/docs/Web/API/MediaStreamTrack/getCapabilities)
- [Videocallback og tidsstempler](https://developer.mozilla.org/en-US/docs/Web/API/HTMLVideoElement/requestVideoFrameCallback) · [MediaStreamTrackProcessor](https://developer.mozilla.org/en-US/docs/Web/API/MediaStreamTrackProcessor)
- [Apple om high frame rate](https://developer.apple.com/documentation/avfoundation/avcapturesession/preset/inputpriority) · [Android Camera2 high-speed session](https://developer.android.com/reference/android/hardware/camera2/CameraConstrainedHighSpeedCaptureSession)
- [OpenCV om perspektivafbildning](https://docs.opencv.org/4.4.0/dd/d52/tutorial_js_geometric_transformations.html)
- [TrackMan om face-to-path](https://www.trackman.com/blog/face-to-path) · [definitioner af kølledata](https://www.trackman.com/blog/club-data-definitions)
- [A. R. Penner, The physics of golf](https://www.raypenner.com/golf-physics.pdf) · [modeller for flugt og rul](https://www.raypenner.com/golf-convex.pdf)


