# Technická architektura

Statická PWA na Firebase Hosting, klient přistupuje přímo do Cloud Firestore, oprávnění vynucují Security Rules. Žádný vlastní server v cloudu. Lokální nástroje rodiče běží jen na jeho počítači.

## Části systému

| Část | Kde běží | Účel |
| --- | --- | --- |
| PWA (`apps/web`) | Prohlížeč, instalovaná na plochu | Dětské rozhraní a rodičovské studio |
| Cloud Firestore | Firebase, region eur3 | Data rodiny, offline cache v zařízení |
| Firebase Authentication | Firebase | Účty rodiče a dětí, custom claims |
| Firebase Hosting | Firebase | Statické soubory aplikace, HTTPS |
| Admin CLI (`tools/admin`) | Počítač rodiče | Účty, claims, záloha, obnova, hromadný import |
| MCP server (`tools/mcp-server`) | Počítač rodiče, fáze 4 | Claude zapisuje koncepty témat, čte výsledky |
| Claude + Edookit MCP | Claude, počítač rodiče | Školní data, tvorba studijních balíčků |

Děti potřebují jen PWA a Firebase. Počítač rodiče nemusí běžet.

## Technologie

| Vrstva | Volba |
| --- | --- |
| Frontend | React + TypeScript, Vite |
| PWA | vite-plugin-pwa (Workbox), precache jen aplikační kostry |
| Databáze | Cloud Firestore, edice Standard |
| Offline | Firestore `persistentLocalCache` (IndexedDB); rozpracovaný kvíz ve vlastním IndexedDB |
| Autentizace | Firebase Auth, e-mail a heslo; bez upgradu na Identity Platform |
| Role | Custom claims `role`, `familyId`, `studentId` |
| Validace | Zod (`packages/schema`) |
| Hlas | Web Speech API `speechSynthesis` |
| PDF | Tiskový CSS a tisk prohlížeče |
| Testy | Vitest, Firebase Emulator Suite, `@firebase/rules-unit-testing`, Playwright |

## Moduly aplikace

`apps/web/src/features/`: `auth`, `profiles`, `library`, `flashcards`, `quiz`, `results`, `studio`, `school`, `print`, `speech`.

Pravidla závislostí:

- `features/*` přistupují k datům jen přes `src/data` (repository vrstva).
- `src/data` je jediné místo, které importuje Firebase SDK. Výměna backendu = přepsání této vrstvy.
- `packages/*` nesmí záviset na Firebase ani na DOM.

## Bezplatné limity (Spark, ověřeno 2026-12-10)

| Služba | Limit |
| --- | --- |
| Firestore čtení / zápisy / mazání | 50 000 / 20 000 / 20 000 dokumentů denně |
| Firestore data / přenos | 1 GiB / 10 GiB měsíčně |
| Hosting přenos | 360 MB denně |
| Auth e-mail a heslo | bez limitu účtů; reset hesla 150 e-mailů denně |
| Cloud Storage, Cloud Functions, spravované zálohy | nedostupné bez Blaze |

Při vyčerpání kvóty na Spark operace selhávají do resetu (asi 9:00 SEČ), poplatek nevzniká. Odhad zátěže rodiny: pod 2 % limitů.

Sledování: přehled Usage v konzoli Firebase a měsíční report z admin CLI (počet dokumentů, odhad velikosti).

## PWA a platformy

- Cílové platformy: iPad/iPhone (Safari), Android (Chrome), Windows (Chrome/Edge).
- iOS: instalace na plochu je podmínkou spolehlivého offline režimu (výjimka ze 7denního mazání úložiště Safari). Přihlásit se až v nainstalované aplikaci (oddělené úložiště).
- Android: požádat o trvalé úložiště `navigator.storage.persist()`.
- Aktualizace Service Workeru se nenasazuje uprostřed testu; aplikace nabídne obnovení na domovské obrazovce.
- Hlas: dostupnost českého hlasu zjistit za běhu, bez hlasu funkci skrýt.

## Offline a synchronizace

| Data | Strategie |
| --- | --- |
| Témata (zapisuje rodič) | Poslední zápis vyhrává, kontrola `contentVersion` v editoru, úpravy jen online |
| Pokusy (zapisuje dítě) | Jen vytvoření, ID z UUID v zařízení, idempotentní |
| Rozpracovaný kvíz | Lokálně v IndexedDB, do databáze až po dokončení |
| Pokrok | Odvozený z pokusů, přepočitatelný |
| Školní položky | Deterministické ID, aktualizace sloučením polí |

Odhlášení: kontrola neodeslaných pokusů, `terminate()` a `clearIndexedDbPersistence()`, smazání vlastního IndexedDB.

## Lokální nástroje rodiče

Admin CLI a MCP server používají Firebase Admin SDK se servisním klíčem uloženým mimo repozitář. Admin SDK obchází Security Rules, proto nástroje nenabízejí mazání pokusů ani změnu známek bez potvrzení a MCP server zapisuje témata jen jako koncept.
