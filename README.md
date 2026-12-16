# FairwayLab · 0.1.5

FairwayLab er en lokal PWA med engelsk brugerflade og metriske standardenheder til forsøg med et fysisk golfjern og en virtuel golfbag. Første beslutning er, hvor mange brugbare billeder af tapen din telefon leverer omkring en virtuel bold. Det kan kun en test med din opstilling afgøre.

**Status 16. december 2026** · Den seneste skærmoptagelse viser fungerende captureTime ved ca. 30 FPS og en grøn ramme på trægulvet. Den nye sporing er testet på et udsnit af optagelsen. En ny afprøvning på telefonen og en uafhængig fartreference mangler. Nye lokale ændringer skal pushes til GitHub, før de kan vises på Pages.

## Hvor ser jeg farten?

**Club Speed** står lige under billedet i **Camera Lab** og følger med i fuld skærm. Tallet er den estimerede fart for markøren på det fysiske jern i måttens plan. Et godkendt resultat viser kilde og antal punkter og kan stadig læses efter **Stop Camera**. En ny kilde nulstiller feltet. **Try Demo** viser en simuleret fart.

En streg betyder, at der mangler en brugbar måling. Læs beskeden ved siden af. Der kræves tidsstempler og mindst to sporingspunkter på hver side af bolden. **Live frame check** viser billedfrekvens. Rådet om en langsom passage under **Live analysis** er vejledende og bygger på billedintervaller og sporingsfeltets længde.

## Kan webappen analysere 240 billeder i sekundet?

1. Åbn **Camera Lab** med kameraet slukket. Tryk på **Test 240 FPS** under billedet. Testen beder om bagkameraet med mindst 235 FPS og 240 som ønsket frekvens. Den ændrer ingen gemte indstillinger. Et sving er unødvendigt.
2. Ved **240 FPS request declined** kunne browseren ikke åbne denne kombination. Prøv **Start Camera** for at se en tilgængelig hastighed eller **Open Video** med en original højhastighedsfil. En afvisning siger intet sikkert om alle telefonens kameramoduler.
3. Hvis kameraet starter, skal du vente på en hel måling på tre sekunder. **Below 240 FPS target** betyder, at den analyserede strøm ikke nåede målet. **Timing unavailable** betyder, at en måling mangler. **Live analysis near 240 FPS** kræver mindst 235 billeder/s både efter billedtid og efter forløbet tid samt højst 5 ms ved 95-percentilen af intervallerne. Forskellige tidsstempler beviser hverken unik eksponering eller et skarpt billede.
4. Lad kameraet køre. Aktivér sporing, kalibrer, og vent på en ny måling med **Measured with tracking**. Sammenlign gerne Safari og hjemmeskærmen. **Export Test Data** gemmer det seneste komplette målevindue sammen med sporene uden billeder.

Ved 35 m/s flytter jernet sig ca. 14,6 cm pr. billede ved 240 FPS. Den flade del på 30 cm giver for få billeder til fire målepunkter ved denne fart. Se [testen med flere sporingslængder](TESTING.md).

## Brug et målebånd

1. Fastgør telefonen med kameraet vinkelret på underlaget. Læg et målebånd ved siden af måtten, helst i samme højde som det korte græs. Vis fx 10 og 90 cm. Hold jernet ude af billedet.
2. Tryk **Calibrate → Tape Measure**. Angiv forskellen mellem mærkerne, her **80 cm**. Vælg **Mark 4 Points**. Markér de to mærker, den virtuelle bold og et punkt frem mod målet. Hold og træk for 4× forstørrelse.
3. Kontrollér pilen fra 3 til 4. Det stiplede felt er centreret på bolden og kan række ud over måtten. Efter **Save** fjerner du målebåndet og jernet uden at flytte kameraet. Tryk **Set Background** under værktøjerne, når lysstyrken er stabil.
4. Brug **Check Distance** på de kendte 30 cm kort græs inklusive den sorte stribe. Afvigelser over ca. 1,5 cm bør føre til ny kalibrering. Tag en farveprøve med **Sample Tape** på midten af den gule tape over græsset. Kontrollér, at den grønne ramme følger tapen på begge sider af måtten ved langsom bevægelse.

Metoden bruger én målestok i hele billedet. Ved skrå optagelse er **Mat Corners** med fire kendte hjørner bedre egnet. Se [kalibreringsguiden](CALIBRATION.md).

## Gul tape på en grøn måtte

Brug **Settings → Tracking → Yellow Tape on Turf → Save Settings**. Vælg **Calibrate**, og angiv bredden og dybden på den flade del. Presettet bruger kun området inden for de fire hjørner. Spring **Sample Tape** over med dette preset, da en prøve på et stillestående jern overskriver farveintervallet til bevægelsesslør.

To lokale iPhone-videoer er testet med 30 × 15 cm inklusive den sorte stribe. Brug **Open Video**, **Video Timing → Real Time** og **Playback Speed → 1/16×** for disse originaler. Se [måleresultater og usikkerheder](TESTING.md). Den fysiske livevisning fra iPhones hjemmeskærm kræver stadig kontrol.

## Åbn på din telefon via GitHub Pages

Filerne ligger i `C:\code\FairwayLab`. Projektet er sit eget Git-repository med `main` som startgren. Der er intet byggetrin. Hvis du allerede har oprettet repositoryet, skal du blot committe ændringerne og vælge **Push origin** i GitHub Desktop. Ved første udgivelse vælger du én af fremgangsmåderne herunder.

**Med GitHub Desktop**

1. Vælg **File → Add local repository** og mappen ovenfor. Kontrollér filerne og lav første commit på `main`. Medtag `index.html`, `src`, `icons`, `style.css`, `manifest.webmanifest`, `sw.js` og `.nojekyll`. Ingen fotos eller videoer skal med.
2. Vælg **Publish repository** med navnet `FairwayLab`. Vælg kun offentlig synlighed, hvis du ønsker at dele koden. Et privat repository kræver en plan, der understøtter Pages til private repositories. Antag at selve Pages-siden kan læses offentligt.
3. I det nye repository på GitHub vælger du **Settings → Pages → Build and deployment → Deploy from a branch → main → /(root) → Save**. Aktivér **Enforce HTTPS**, når valget findes.
4. Afvent en vellykket Pages-udgivelse. Åbn linket fra **Settings → Pages** på telefonen. Med brugernavnet GKildahl00 og standarddomæne forventes `https://gkildahl00.github.io/FairwayLab/`. Det er en forventet adresse efter udgivelse.
5. Se efter **Offline Ready** i stående visning. På iPhone bruger du Safari → Del → Føj til hjemmeskærm → Åbn som webapp. På Android bruger du Chrome → menu → Installér app eller Føj til startskærm. Start appen online én gang fra ikonet. Test derefter genåbning i flytilstand. Operativsystemet styrer startskærmen og kan rydde en lokal cache.

**Med PowerShell**

Opret først et tomt repository med navnet `FairwayLab` på GitHub uden README eller anden startfil. Brug dit eget kontonavn i adressen, hvis det er anderledes. Spring kommandoerne over, hvis du benyttede GitHub Desktop.

```powershell
Set-Location -LiteralPath 'C:\code\FairwayLab'
git status --short
git add .gitignore .nojekyll icons src tests tools index.html manifest.webmanifest package.json style.css sw.js README.md ARCHITECTURE.md CALIBRATION.md CHANGELOG.md ROADMAP.md TESTING.md
git commit -m "FairwayLab 0.1 - Camera Lab og driving range"
git remote add origin https://github.com/GKildahl00/FairwayLab.git
git push -u origin main
```

Fortsæt med trin 3-5. Intet i appen kræver en nøgle, et abonnement eller et kald til en ekstern analysetjeneste.

## Lokalt på computeren

Åbn en terminal i projektmappen. Med Node 22+ bruger du `node tools/server.js` og åbner [den lokale startside](http://127.0.0.1:4173/FairwayLab/). Den lille server efterligner Pages-undermappen. Alternativt kan Python serve projektet fra dets rod med `python -m http.server 4173 --bind 127.0.0.1`. Åbn i det tilfælde `http://127.0.0.1:4173/`. Stop med Ctrl+C. Brug kun én server ad gangen.

En dobbeltklikket HTML-fil er uegnet til ES-moduler og service workers. Telefonens localhost henviser til telefonen. En usikret HTTP-adresse på hjemmenetværket er heller ikke en pålidelig måde at få kameraadgang på. Brug HTTPS på telefonen.

## Første afprøvning

1. **Camera Lab → Try Demo** kører genererede pixels med en kendt hastighed på ca. 7.2 km/h. Demoens billeder behandles i den rigtige detektor. Demoen kan ikke tilføje et slag til slagbogen.
2. **Settings → Profile** angiver fysisk kølle, hånd, enhed og lyd. Standard er højrehåndet med 4-jern og km/h. **Driving Range** vælger den virtuelle kølle, som også gælder nye slag fra Camera Lab. Standard er 7-jern.
3. Følg [kalibreringen](CALIBRATION.md) før du bruger dit jern. Vælg **Start Camera** og tillad bagkameraet. Start med gul eller sandfarvet tape, vælg **Sample Tape** og tryk midt på tapen i det frosne billede. Sort tape kan også vælges. Tryk **Calibrate** og afsæt seks punkter. Gentag efter enhver flytning, ændring af objektiv eller zoom.
4. Lav langsomme passager. Se efter den grønne ramme, sporet og seneste sving. **Replay** skifter mellem sidst fundne passage og seneste buffer. Trin ±1 er analyserede billeder. **PNG** gemmer det viste billede med grafik. **Export Test Data** eksporterer valgte spor, mål, indstillinger og tidsstempler til JSON uden billeder.
5. **Driving Range → Camera** viser boldflugten for nye godkendte kameraregistreringer. Hold appen i forgrunden. Kameraet fortsætter også på andre faner, indtil du trykker **Stop Camera**. Kameraet frigives, når appen går i baggrunden. Hold skærmen vågen under forsøget.
6. **Driving Range → Simulation** kan bruges uden kamera. Indtast fysisk fart, køllebane og slagflade. Prøv fx 120 km/t, +3° og +1°. Skift virtuel kølle og sammenlign. Bagfra, fra siden og ovenfra bruger samme beregnede bane.
7. **Shot History** har separate visninger for kamera, importerede videoer og manuelle simulationer. Eksportér alle slag som JSON. Ved import sammenflettes unikke tidspunkter og boldflugten genberegnes med den installerede model.

## Livekamera på iPhone

Vælg **Start Camera** og bevæg en hånd foran kameraet. Du skal se bevægelsen før kalibrering. **Sample Tape**, **Calibrate**, **Check Distance** og **Replay** fastholder med vilje et billede. Afslut med **Save**, **Cancel** eller **Close**, afhængigt af værktøjet.

**Pass Detection Only** efter kalibrering betyder, at brugbare tidsstempler mangler. **Pass Detected** betyder, at markøren passerede zonen mod målet. Du kan se passagen i **Replay**. Fart, boldflugt og slagbog kræver en godkendt tidsmåling. Hvis afspilningen går helt i stå, prøver **Start Camera** én gang at genstarte med lavere opløsning og et ønske om 30 FPS. Kontrollér kalibreringen efter en genstart. **Test 240 FPS** stopper i stedet med en besked.

Hvis kameraet stadig fryser fra hjemmeskærmen, så luk appen helt og afprøv samme URL direkte i Safari. Kontrollér versionsnummeret nederst på siden. Hvis du ser en ældre version efter udgivelse, så åbn appen med internetforbindelse, luk alle åbne FairwayLab-vinduer og start igen. Den nye version viser 0.1.5.

## Sådan læses slagdata

- **Club Speed** er farten på det fysiske jern i måttens plan eller din manuelle indtastning. **Virtual Club Speed** er den omregnede fart med den valgte kølle. Modellen bruger den virtuelle kølles fart sammen med **Smash Factor** til at beregne **Ball Speed**.
- **Club Path** og **Face Angle** måles i grader i forhold til mållinjen. Positive vinkler peger til højre. **Face to Path** er forskellen mellem de to, beregnet som slagflade minus bane. Med ét mærke står de to slagfladefelter tomme. Modellen antager da, at slagfladen er vinkelret på køllebanen.
- **Carry** er afstanden til første landing. **Side** viser, hvor langt til venstre (L) eller højre (R) for mållinjen bolden lander. **Total** er afstanden til boldens slutposition. **Marker Offset** i Camera Lab beskriver tapens afstand fra den virtuelle bold ved passagen.
- [TrackMans oversigt over golfparametre](https://www.trackman.com/blog/40-trackman-parameters) danner grundlag for betegnelserne. FairwayLab estimerer fysisk bevægelse i 2D og simulerer hele boldflugten.

## Data og opdateringer

- Ingen mikrofontilladelse. Livebilleder og valgte videoer bliver i hukommelsen. Kameraet optager ikke en videofil. PNG-filer kan indeholde private oplysninger fra kamerabilledet.
- Indstillinger, seneste kamerakalibrering og op til 2.000 kompakte slag gemmes lokalt i browserens lager. Det ældste slag udgår, når grænsen nås. Privat browsing, sletning af webstedsdata og skift mellem domæner eller en app og en browser kan betyde separat eller mistet lager. Eksportér før ændringer.
- **Export Test Data** er til fejlsøgning. **Shot History → Export** er filen til senere import. Afspilning af det samme slag i en video flere gange kan give flere registreringer.
- Ved udgivelse af ændringer skal versionen i `sw.js` øges. Opdatér også fillisten ved nye moduler. Luk alle gamle vinduer efter første onlineindlæsning og åbn igen. Det nye cachelager aktiveres efter de gamle klienter lukker.
- [Tekniske valg og kilder](ARCHITECTURE.md) · [Test og acceptkriterier](TESTING.md) · [Udviklingsplan](ROADMAP.md) · [Ændringer](CHANGELOG.md)

[GitHub Pages-vejledning](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) · [Apple om hjemmeskærmen](https://support.apple.com/guide/iphone/iphea86e5236/ios)
