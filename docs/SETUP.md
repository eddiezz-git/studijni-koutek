# Založení a správa projektu

Postup pro rodiče na Windows. Kroky 2–4 se dělají jednou.

## 1. Lokální vývoj a testy

Předpoklady: Node.js 22 a novější, Java 21 (pro emulátor Firestore, např. Eclipse Temurin).

```bash
npm install
npm run check        # typecheck + jednotkové testy
npm run test:rules   # testy Security Rules v emulátoru (stáhne emulátor, potřebuje Javu)
```

`test:rules` používá projekt `demo-studijni-koutek`, který nikdy nekomunikuje se skutečným Firebase.

## 2. Založení Firebase projektu (ručně v konzoli)

1. Otevři [console.firebase.google.com](https://console.firebase.google.com) a přidej projekt `studijni-koutek`. Pokud je ID obsazené, Firebase nabídne variantu s příponou. Skutečné ID pak zapiš do `.firebaserc`.
2. Google Analytics **nezapínej**.
3. Tarif nech **Spark**. Nikde nezadávej platební kartu, neupgraduj na Blaze.
4. **Firestore Database → Create database:** edice Standard, umístění **eur3 (Europe)**, režim produkční (production mode). Umístění nelze později změnit.
5. **Authentication → Get started → Sign-in method:** zapni jen **Email/Password** (bez „Email link“).
6. **Authentication → Settings:** zkontroluj, zda jde vypnout vytváření účtů z klienta (User actions → Enable create). Pokud ano, vypni. Pokud to vyžaduje upgrade na Identity Platform, **neupgraduj** – pravidla účtům bez claims stejně nic nedovolí.
7. Neaktivuj Storage, Functions ani jiné služby.

## 3. Servisní klíč pro admin nástroj

1. **Project settings → Service accounts → Generate new private key.**
2. Ulož soubor **mimo repozitář**, např. `C:\Users\eda\.secrets\studijni-koutek-admin.json`.
3. Klíč nikdy neposílej do chatu, e-mailu ani do Claude. Při podezření na únik ho v konzoli smaž a vytvoř nový.

V PowerShellu před prací s admin nástrojem:

```powershell
$env:GOOGLE_APPLICATION_CREDENTIALS = "C:\Users\eda\.secrets\studijni-koutek-admin.json"
```

## 4. Nasazení pravidel a založení rodiny

```bash
npx firebase login
npx firebase deploy --only firestore     # pravidla + indexy

npm run admin -- family:init  --family <rodina> --name "<název rodiny>"
npm run admin -- parent:add   --family <rodina> --email <tvůj e-mail>
npm run admin -- student:add  --family <rodina> --student <id-dítěte> --name "<jméno>" --grade 4 --mode percent
npm run admin -- student:add  --family <rodina> --student <id-dítěte> --name "<jméno>" --grade 1 --mode per-correct
npm run admin -- members      --family <rodina>
```

- ID rodiny a dětí: malá písmena bez diakritiky, číslice, pomlčka (např. `rodina`, `dite-a`). Ukládají se jen ve Firebase, ne v repozitáři.
- Heslo rodiče i dítěte (min. 6 znaků, písmena i číslice) se zadává skrytě.
- `--mode percent` = hvězdičky podle procent (starší dítě), `per-correct` = hvězdička za každou správnou odpověď (mladší dítě).

## 5. Webová aplikace a hosting

1. **Project settings → Your apps → Add app → Web** (bez Firebase Hosting setupu v průvodci). Hodnoty `apiKey`, `authDomain`, `projectId`, `appId` zapiš do `apps/web/.env.local` podle `.env.example` a nastav `VITE_USE_EMULATORS=false`.
2. V Google Cloud konzoli (APIs & Services → Credentials) omez API klíč na HTTP referrery `https://studijni-koutek.web.app/*` a `https://studijni-koutek.firebaseapp.com/*`.
3. Sestavení a nasazení:

```bash
npm run build
npx firebase deploy --only hosting
```

4. Aplikace poběží na `https://studijni-koutek.web.app`. Na iPadu/iPhonu ji otevři v Safari → Sdílet → Přidat na plochu, a teprve potom se přihlas (oddělené úložiště, viz ARCHITECTURE.md).
5. První spuštění na zařízení: přihlásí se rodič, vybere děti pro toto zařízení, uloží a odhlásí se. Pak se zobrazí výběr profilu.

## 6. Pravidelná správa

```bash
npm run admin -- backup  --family <rodina> --out ../zalohy/studijni-koutek-2026-12-10.json
npm run admin -- usage   --family <rodina>
npm run admin -- student:password --family <rodina> --student <id-dítěte>
npm run admin -- parent:password --email <tvůj e-mail>
npm run admin -- restore --file ../zalohy/<soubor>.json
```

- Zálohy obsahují údaje dětí: ukládej je mimo repozitář (`backups/` a `exports/` jsou v `.gitignore` jen jako pojistka).
- Formát zálohy `rsp.backup` v1: `{ schema, schemaVersion, exportedAt, familyId, documents: [{ path, data }] }`, časové údaje jako `{ "__ts": "<ISO>" }`.
- Obnova nepřepíše existující rodinu bez `--overwrite` a účty v Authentication neobnovuje.
- `usage` čte všechny dokumenty rodiny; spouštěj ho občas, ne denně.
