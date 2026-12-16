# FairwayLab · udviklingsplan

## 1. Kamera på rigtig telefon — aktiv

Test først **Test 240 FPS** på iPhone i Safari og fra hjemmeskærmen. Brug **Tape Measure** med 80 cm og kontrollér måttens 30 cm med **Check Distance**. Første praktiske leverance er en lille log med telefon, OS, browser, lys, billedmål, ønsket og modtaget FPS, p95, kontrolmål og antal accepterede passager ud af ti. Gem test-JSON fra ét godt og ét dårligt forsøg. Se [TESTING.md](TESTING.md).

**Beslutning** · Under fire brugbare punkter i hovedparten af passagerne betyder, at den pågældende kombination af hastighed, opløsning og billede ikke bør bruges til fart. Afprøv først belysning, større markør, synsfelt, 640 kontra 1280 og slowmotion. Flere udglattede eller interpolerede punkter er ikke uafhængige observationer.

## 2. Spor og analyse — delvis implementeret

Næste iteration skal måle fejl og tidsforbrug på de gemte forløb. Undersøg fast område omkring mållinjen, dynamisk farvetolerance, forudsigelse ved flere kandidater og Worker, hvis måledata viser behov. Mål markørens forskydning i forhold til hovedets centrum. Validér sekvenser med manglende tilbagesving i udsnittet. Undlad at påstå tempo eller sikker kontakt. Giv kun to mærker større vægt efter en separat statisk og dynamisk vinkelsammenligning.

## 3. Fysik og personlig bag — første model

Alle 15 profiler kan testes manuelt. Prioritér referencepar af målt fysisk hastighed og kendt carry. Tilføj brugerprofiler pr. kølle, separat validering for delslag, blød eller fast jord og sidevind. Gem modelversion sammen med råinput, før parametrene ændres væsentligt.

## 4. Driving Range — første model

De tre Canvas-visninger, slaghistorik og statistik kan bruges. Næste forsøg er ti slag i træk uden at berøre telefonen. Mål forskellen i billedtab mellem lab og aktiv animation. Overvej 3D-visning og grafik på en anden skærm efter validering.

## 5. PWA og udgivelse — afventer ekstern installation

Projektet ligger på GitHub. Bekræft installeret ikon, opstart, kameratilladelse, baggrund, offlinegenstart og opdatering med bevaret historik på iOS og Android. Tilføj CI til Node-test ved gentagne udgivelser. Ingen hemmeligheder eller videoer i repository.

## 6. Spil og næste platform

Opret separate tilstande for Closest to the Pin, wedge-mål, gapping og senere Play Golf med hulpositioner og terræn. De kan bruge den samme slagfunktion. Hvis telefonens kameraapp giver gode high-speed-klip og webkameraet konsekvent mangler billeder, undersøg native optagelse via AVFoundation eller Camera2 og brug samme analyse- og simulationskontrakter.
