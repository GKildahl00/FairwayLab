# FairwayLab · 0.1

FairwayLab er en dansk, lokal PWA til forsøg med et fysisk golfjern og en virtuel golfbag. Første beslutning er, hvor mange brugbare billeder af tapen din telefon leverer omkring en virtuel bold. Det kan kun en test med din opstilling afgøre.

**Status 15. december 2026** · Camera Lab, kalibrering, kontrolleret demo og manuel driving range er implementeret. Ingen fysisk telefon, referencehastighed eller rigtig launch monitor er valideret. Projektet har ingen tilknyttet GitHub-fjernadresse ved levering.

## Åbn på din telefon via GitHub Pages

Filerne ligger i `C:\code\FairwayLab`. Projektet er sit eget Git-repository med `main` som startgren. Der er intet byggetrin. Vælg én af fremgangsmåderne.

**Med GitHub Desktop**

1. Vælg **File → Add local repository** og mappen ovenfor. Kontrollér filerne og lav første commit på `main`. Medtag `index.html`, `src`, `icons`, `style.css`, `manifest.webmanifest`, `sw.js` og `.nojekyll`. Ingen fotos eller videoer skal med.
2. Vælg **Publish repository** med navnet `FairwayLab`. Vælg kun offentlig synlighed, hvis du ønsker at dele koden. Et privat repository kræver en plan, der understøtter Pages til private repositories. Antag at selve Pages-siden kan læses offentligt.
3. I det nye repository på GitHub vælger du **Settings → Pages → Build and deployment → Deploy from a branch → main → /(root) → Save**. Aktivér **Enforce HTTPS**, når valget findes.
4. Afvent en vellykket Pages-udgivelse. Åbn linket fra **Settings → Pages** på telefonen. Med brugernavnet GKildahl00 og standarddomæne forventes `https://gkildahl00.github.io/FairwayLab/`. Det er en forventet adresse efter udgivelse.
5. Se efter **Offlineklar** i stående visning. På iPhone bruger du Safari → Del → Føj til hjemmeskærm → Åbn som webapp. På Android bruger du Chrome → menu → Installér app eller Føj til startskærm. Start appen online én gang fra ikonet. Test derefter genåbning i flytilstand. Operativsystemet styrer startskærmen og kan rydde en lokal cache.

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

1. **Camera Lab → Prøv demo** kører genererede pixels med en kendt hastighed på ca. 7,2 km/t. Demoens billeder behandles i den rigtige detektor. Demoen kan ikke tilføje et slag til slagbogen.
2. **Indstillinger → Profil** angiver fysisk kølle, hånd, enhed og lyd. Standard er højrehåndet med 4-jern og km/t. **Driving Range** vælger den virtuelle kølle, som også gælder nye slag fra Camera Lab. Standard er 7-jern.
3. Følg [kalibreringen](CALIBRATION.md) før du bruger dit jern. Vælg **Start kamera** og tillad bagkameraet. Brug **Vælg farve** på den frosne tape. Tryk **Kalibrer** og afsæt seks punkter. Gentag efter enhver flytning, ændring af objektiv eller zoom.
4. Lav langsomme passager. Se efter den grønne ramme, sporet og seneste sving. **Replay** skifter mellem sidst fundne passage og seneste buffer. Trin ±1 er analyserede billeder. **PNG** gemmer det viste billede med grafik. **Gem testdata** eksporterer valgte spor, mål, indstillinger og tidsstempler til JSON uden billeder.
5. **Driving Range → Kamera** viser boldflugten for nye godkendte kameraregistreringer. Hold appen i forgrunden. Kameraet fortsætter også på andre faner, indtil du trykker **Stop kamera**. Kameraet frigives, når appen går i baggrunden. Hold skærmen vågen under forsøget.
6. **Driving Range → Simulation** kan bruges uden kamera. Indtast fysisk fart, køllebane og slagflade. Prøv fx 120 km/t, +3° og +1°. Skift virtuel kølle og sammenlign. Bagfra, fra siden og ovenfra bruger samme beregnede bane.
7. **Slagbog** har separate visninger for kamera, importerede videoer og manuelle simulationer. Eksportér alle slag som JSON. Ved import sammenflettes unikke tidspunkter og boldflugten genberegnes med den installerede model.

## Data og opdateringer

- Ingen mikrofontilladelse. Livebilleder og valgte videoer bliver i hukommelsen. Kameraet optager ikke en videofil. PNG-filer kan indeholde private oplysninger fra kamerabilledet.
- Indstillinger, seneste kamerakalibrering og op til 2.000 kompakte slag gemmes lokalt i browserens lager. Det ældste slag udgår, når grænsen nås. Privat browsing, sletning af webstedsdata og skift mellem domæner eller en app og en browser kan betyde separat eller mistet lager. Eksportér før ændringer.
- **Testdata** er til fejlsøgning. **Slagbog → Eksportér** er filen til senere import. Afspilning af det samme slag i en video flere gange kan give flere registreringer.
- Ved udgivelse af ændringer skal versionen i `sw.js` øges. Opdatér også fillisten ved nye moduler. Luk alle gamle vinduer efter første onlineindlæsning og åbn igen. Det nye cachelager aktiveres efter de gamle klienter lukker.
- [Tekniske valg og kilder](ARCHITECTURE.md) · [Test og acceptkriterier](TESTING.md) · [Udviklingsplan](ROADMAP.md) · [Ændringer](CHANGELOG.md)

[GitHub Pages-vejledning](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) · [Apple om hjemmeskærmen](https://support.apple.com/guide/iphone/iphea86e5236/ios)
