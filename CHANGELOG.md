# Ændringer

## 0.1.2 · Video og tracking på måtten

- Tidslinjen bevarer det valgte tidspunkt. Videoimport kan afspilles ved 1/16× på understøttede enheder, og analysen læser direkte fra videoen.
- Lidt større margen ved måttens kanter. Delvist synlige markører kan ikke længere alene udløse impact og blokere næste sving.
- Tilføjet lokale test af to videooptagelser og advarsler ved sparsom sporing. 19 automatiske test af funktioner og offlinecache.

## 0.1.1 · Livekamera

- Kameraet vises direkte i videoelementet. Markører og sporing tegnes ovenpå. Frysning, billeder og replay har fortsat deres egne lærreder.
- Ved manglende eller gentagne billedtider kan markøren stadig spores. Slagregistrering afventer gyldige tidsstempler.
- Ved stop i kameraets afspilning prøver appen at genoptage afspilningen. Hvis kameraet fortsat står stille, prøves en enkelt ny forbindelse med 640 pixels og 30 FPS som ønsker.
- Opdateret offlinecache og browsertest af det synlige kamerabillede. Installation på fysisk iPhone er endnu ikke verificeret.
- **Yellow Tape on Turf** afgrænser søgningen til den kalibrerede måtte med et bredere farveinterval. Sparsomme eller beskårne målinger får en advarsel i Camera Lab og i historikken.

## Seneste ændringer · 15. december 2026

- Engelsk app, menuer, kameraguide, målefelter, fejlbeskeder og PWA. Meter og km/h er standard. Tidligere valg af mph bevares.
- Simulatorbegreber og særskilt fysisk og virtuel køllehastighed. Side angives i meter med L eller R ved første landing.
- Gul tape i demoen, automatisk farveprøve for sandfarvet tape og særskilt lysstyrkegrænse til sort tape. Ny offlinecache.

## 0.1 · 15. december 2026

- Nyt, selvstændigt Git-projekt med danske skærme, relative moduler, manifest, appikoner, offlinecache og lokal testserver.
- Camera Lab med bagkameraønske, video, syntetisk testscene, FPS og tidsdiagnostik, justerbar farvesporing, bevægelseskrav, markørpar, projektion, afstandskontrol og replay med PNG og JSON.
- Automatisk passage med afvisningsgrunde, valgfri lyd, lokal slagbog og særskilt manuel simulation.
- Fysisk og virtuel bag med 15 profiler, deterministisk boldflugt, tre Canvas-visninger, spredning, statistik og JSON-udveksling.
- Test af moduler, simuleret offlinecache, desktop- og mobilbredder i Chrome, kunstigt kamera og genereret videoklip.

### Kendte begrænsninger

- Ingen validering med fysisk telefon. Ingen GitHub Pages-udgivelse. Offlineopstart i installeret app er uafprøvet.
- Kræver tydelig farvemarkør. Sporingen følger tapen, ikke hele hovedets kontur. Ingen rekonstruktion af vertikal hastighed eller pålidelig dynamisk slagflade.
- Sensor, display, lys og browser kan alle begrænse målingen. En helt overset passage kan mangle en afvisningsmeddelelse. Replay rummer kun behandlede billeder.
- Ydelsen ved varme, hurtig bevægelse eller skjult videofelt er ukendt på mobil. Analysen bruger hovedtråden. Import kræver browserunderstøttet codec og ensartet kendt tidsbase for fart.
- Loft, træfkvalitet, spin og boldflugt er modeller. Ingen individuelle profiler i brugerfladen endnu. Slagbogens seneste 2.000 poster gemmes lokalt.
