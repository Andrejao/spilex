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

Tal står øverst i `js/constants.js`:

- Felternes point og pladser: `S.CROWN_PTS`, `S.CITADEL_POINTS`, `S.BORDER_POINTS`, `S.HOME_PTS` og `...CAP`
- Kort pr. fraktion: `S.DECK_MIX = { ATK: 2, FORT: 3, MAN: 2, ALLY: 1 }` (summen skal være 8)
- `S.PIECES = 8`, `S.MARKERS = 20`, `S.ROUNDS = 4`
- `S.CROWN_BONUS = 0`: ekstra point til Kronens indehaver ved rundeslut
- `S.LAST_ROUND_MULT = 2`: pointgange i sidste runde

Brættets felter, placering og stier står i `S.FIELDS` og `S.EDGES`. Selve handlingerne (angreb, befæst, manøvre, alliance, rundeslut, tiebreak) står i `js/engine.js`. Hvis du ændrer reglerne der, skal `regler.html` rettes tilsvarende.

## Regelsidens illustrationer

`regler.html` tegner sine illustrationer med spillets egen tegnekode (`js/view.js`) og regner eksemplerne ud med spillets egen regelmotor (`js/engine.js`). Figurerne er defineret i `js/regler-figs.js` og sættes ind med `<div data-fig="navn"></div>`. Ændrer du en regel eller et tal, ændrer figurerne sig med. Et eksempel, der ikke længere er lovligt, bliver ikke vist, og fejlen står i browserens konsol.

## Test uden browser

Motoren kan køre uden skærm. Se `S.Game` i `js/engine.js`: opret et spil med `AIController` på alle pladser og kald `play()`.

## Computerspillerne

Computeren regner hvert lovligt træk igennem på en kopi af spillet og vælger det, der giver den bedste forventede slutstilling.

- **Let:** vælger tilfældigt i 75 % af beslutningerne.
- **Normal:** vælger tilfældigt i 30 % af beslutningerne.
- **Svær:** vælger altid det træk, den vurderer som bedst.

Computeren planlægger ikke flere træk frem og bluffer ikke.

## Data

Spillet gemmer kun dine indstillinger (fraktion, sværhedsgrad, tempo) i browserens lokale lager. Der er ingen cookies, ingen sporing og ingen eksterne skrifttyper eller scripts.
