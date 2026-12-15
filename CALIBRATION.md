# Måtten, markørerne og den første måling

## Det vedhæftede foto

Jernets forkant ses næsten på højkant i billedet. Skaftet kommer ind fra toppen. De vandrette brædder viser en naturlig retning for telefonens lange billedside. Tee-hullet ligger i den lave del af kunstgræsset ved siden af hovedet. Brug gerne hullet som virtuel bold, hvis tapens centrum kan passere hen over det. Vælg selv slagretningen i billedet. Appen udleder hverken hånd, kameraets højde eller fysiske mål af fotoet.

Højt græs i forgrunden kan skjule mærket. Sølvfarvet metal, skygger og samlingerne i træet gør lysstyrke alene tvetydig. Den korte del af måtten er et bedre referenceplan end en blanding af gulv, kort græs og toppen af roughen.

## Første opstilling

1. Brug **ingen rigtig bold**. Kontrollér med et langsomt gennemløb, at mennesker, dyr, loft, lamper, møbler, telefon og hele holderen er uden for både tilbage- og gennemsving. Fastgør telefonen forsvarligt. Ved tvivl om pladsen skal testen begrænses til forsigtig, kort bevægelse. En kameraguide kan ikke verificere sikkerheden.
2. Prøv et fast bagkamera med 1× linse i liggende format og optisk akse tæt på vinkelret på måtten. Begynd med højst ca. 10–15° afvigelse fra lodret, hvis placeringen er sikker. Flyt holderen væk fra svinget, selv hvis du dermed må filme mere skråt. Sammenlign resultatet med en ny kalibrering. Undgå digital zoom, ultravidvinkel og automatisk linseskift.
3. Gå efter **1,5–2,0 m synlig bredde i slagretningen** med bolden nær centrum. Markér fx ±75 cm langs linjen, så begge ender kan ses. Start med at flytte kameraet efter det målte udsnit. Der er ingen universel monteringshøjde. For en vinkelret linse med vandret synsvinkel α er bredden cirka 2 H tan(α/2). En større bredde giver flere billeder per passage, men færre pixels i tapen.
4. Brug kraftigt, jævnt lys uden synlig flimren. Undgå genskin og modlys. Ved 35 m/s giver 1/1000 s eksponering 35 mm bevægelsesslør. Ved 1/4000 s er det stadig 8,75 mm. Kort billedinterval garanterer ikke kort eksponering. Kontrollér skarpheden i replay.
5. Sæt ét stykke gul eller sandfarvet tape på den synlige overside af hovedet nær midten. Prøv 15–20 mm langs hovedet og så bredt som det synlige flade område tillader. Det må ikke sidde løst eller rage ud. Hold det væk fra kontaktfladen. Hold farven fri af reflekser. Vælg helst gult, hvis træet ligner den sandfarvede tape. Fjern mærket før brug med rigtig bold. Ved en 1,6 m bred scene og 480 analysepixels svarer 10 mm til blot 3 pixels.
6. Vælg **Start Camera → Sample Tape**. Tryk i midten af mærket. Grøn ramme viser det valgte farveområde. Gul ramme er en kandidat. Der er ingen genkendelse af det nøgne hoved. Hvis alt græsset vælges, så gentag farveprøven. Ved små markører kan du prøve 640 analysepixels. Sammenlign behandlingstid og tab. Når markøren kan ses i ro, kan du slå **Settings → Tracking → Require motion** til, hvis trægulvet også bliver markeret. Ved aktiveret bevægelseskrav skal tapen bevæge sig, før rammen vises.

### Hvis du bruger sort tape

Prøv sort tape mod et lyst stykke metal på jernets overside. Tryk midt på tapen med **Sample Tape**. Kontrollér, at der står **Black** under **Tracking**. Du kan også vælge **Settings → Tracking → Tape Type → Black Tape**. Sænk **Max. Brightness** ved falske markeringer i skygger. Hæv værdien lidt, hvis tapen er synlig, men mangler sin ramme. Hvis det mørke skaft, skyggen eller hullet på måtten bliver ved med at forstyrre, så prøv gul tape i stedet.

## Kalibrer seks punkter

Brug fire tydelige hjørner af et kendt rektangel, fx fire små flade tapeprikker i en anden farve end køllens markør. Mål center til center. Et så stort rektangel som praktisk muligt på samme plane underlag mindsker følsomhed for tastefejl. Et punkt langt uden for rektanglet er en ekstrapolation med større usikkerhed.

- Indtast bredden fra øverste venstre til øverste højre punkt og dybden fra øverste til nederste højre punkt i **cm**. Brug reelle mål langs underlaget.
- På det frosne billede trykker du øverst venstre, øverst højre, nederst højre, nederst venstre. Femte tryk er det sted, hvor **markørens centrum** skal passere ved virtuelt impact. Det kan være tee-hullet eller en flad prik ved siden af det.
- Sjette tryk er et punkt mod målet langs den ønskede retning, gerne 30–60 cm fra punkt 5. Pilen skal pege mod målet. Fortryd forkert placerede punkter før du gemmer.
- Under **Tracking → Check Distance** vælger du to nye punkter med f.eks. 30 cm kendt afstand. Se værdien og gem den i testdata. Gentag nær kanten. Hvis fejlen overstiger 5 %, kalibrer igen og kontrollér kameravinkel og plan. Denne kontrol måler geometrien, ikke tidsfejl.
- Appen kræver bekræftelse ved genbrug af gemte punkter. Ens opløsning er ikke garanti for ens udsnit. Genbrug kun punkterne, hvis holder, linse, perspektiv og mål er helt uændrede.

## To markører og usikker højde

Ved forsøg med slagfladen placeres to ensfarvede, lige store mærker nær hæl og tå med størst mulig synlig afstand, fx 50–70 mm. Centrene skal ligge på en linje parallelt med slagfladens forkant og helst i samme højde. Indtast den målte afstand i millimeter. Kontrollér med en lineal vinkelret på mållinjen. En retstillet slagflade bør give nær 0°. Markørerne skal begge kunne skelnes omkring passagen. Rotationshastighed, skaftets hældning, perspektiv og rolling shutter kan gøre vinklen misvisende. Ved to punkter med 18 pixels indbyrdes afstand svarer blot én pixels tværfejl til ca. 3,2°.

For et lodret ideelt kamera i højden H og et punkt i konstant højde h over referenceplanet bliver den beregnede vandrette afstand ganget med H/(H−h). Ved H = 1,50 m og h = 5 cm er det ca. 3,45 % for stort. Skiftende højde eller vinklet kamera giver også retningsfejl. Homografien korrigerer ikke radial linseforvrængning. Sammenlign samme kendte afstand ved underlaget og på en lav, stabil forhøjning uden at svinge.

## Hvis telefonen kun leverer 30 eller 60 FPS

Start med at føre jernet langsomt forbi punktet. Brug naturlig slowmotion i kameraappen som separat test, hvis tapen forsvinder mellem billederne. Importér et kort klip og vælg lav afspilningshastighed. Filens tidsbase følger forholdet mellem filens tidslinje og den reelle bevægelse.

- En video med 240 originale billeder i ét sekund og en varighed på ét sekund bruger **Real Time**. Afspil ved ⅛× for at give browseren tid til analyse.
- Hvis samme sekund varer otte sekunder i den eksporterede fil, bruges **8× Slower**. Filer med skiftende slowmotion skal først afgrænses til et afsnit med ensartet tidsbase.
- Ved tvivl vælges **Unknown**. Indstillingerne udleder ikke den virkelige tid fra filnavn eller reklameret FPS. Manglende billeder kan ikke genskabes ved langsom afspilning.

[The R&A om sikre prøvesving](https://www.randa.org/en/rules/spirit-of-the-game)
