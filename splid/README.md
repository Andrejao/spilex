# SPLID – webversion

Spil SPLID mod 2 eller 3 computerspillere i browseren. Ren HTML, CSS og JavaScript: ingen server, ingen database, intet build-trin.

## Læg det på hjemmesiden

1. Upload hele mappen `splid/` til dit webhotel, fx med FTP eller filhåndteringen i kontrolpanelet.
2. Spillet ligger nu på `https://ditdomæne.dk/splid/`.
3. Vil du have det på forsiden, så upload indholdet af mappen direkte i roden i stedet.

Mappestrukturen skal bevares, fordi `index.html` henter filerne i `css/` og `js/`.

## Prøv det lokalt

Dobbeltklik på `index.html`. Spillet virker direkte fra computeren uden internet.

## Filer

| Fil | Indhold |
|---|---|
| `index.html` | Spillets side: opsætning, bræt, hånd, log |
| `regler.html` | Reglerne som webside |
| `css/style.css` | Al styling |
| `js/constants.js` | Bræt, fraktioner, kort, pointværdier, ikoner |
| `js/engine.js` | Alle regler og spillets gang |
| `js/ai.js` | Computerspillerne (Let, Normal, Svær) |
| `js/human.js` | Bindeled mellem dine klik og reglerne |
| `js/ui.js` | Tegner bræt, pointtavle, kort, dialoger og log |
| `js/main.js` | Opsætning og start af nyt spil |

## Ændr regler

Pointværdier og antal står øverst i `js/constants.js`:

- `S.CITADEL_POINTS = 3`: point for et citadel
- `S.LAST_ROUND_MULT = 2`: pointgange i sidste runde (sæt til 1 for at slå dobbelt point fra)
- `S.ROUNDS = 4`, `S.PIECES = 6`, `S.MARKERS = 20`

Selve handlingerne (angreb, befæst, manøvre, alliance, reaktioner, rundeslut) står i `js/engine.js`. Hvis du ændrer reglerne der, skal teksten i `regler.html` rettes tilsvarende.

## Computerspillerne

Computeren regner hvert lovligt træk igennem på en kopi af spillet og vælger det, der giver den bedste forventede slutstilling.

- **Let:** vælger tilfældigt i 40 % af beslutningerne og annullerer kun halvdelen af angrebene mod sig selv.
- **Normal:** vælger tilfældigt i 8 % af beslutningerne.
- **Svær:** vælger altid det træk, den vurderer som bedst.

Computeren planlægger ikke flere træk frem og bluffer ikke.

## Data

Spillet gemmer kun dine indstillinger (fraktion, sværhedsgrad, tempo) i browserens lokale lager. Der er ingen cookies, ingen sporing og ingen eksterne skrifttyper eller scripts.
