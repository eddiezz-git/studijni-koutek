# Bezpečnost a ochrana údajů

Aplikace pracuje s údaji nezletilých dětí. Oprávnění vynucují Firestore Security Rules na základě custom claims v přihlašovacím tokenu. Veřejná adresa aplikace zpřístupňuje jen její kód, ne data.

## Účty a role

| Účet | Přihlášení | Claims |
| --- | --- | --- |
| Rodič | Skutečný e-mail, silné heslo | `role: "parent"`, `familyId` |
| Dítě | Technický e-mail (nikam se neposílá) a heslo z klávesnice (min. 6 znaků, písmena i číslice) | `role: "student"`, `familyId`, `studentId` |

- Účty dětí, claims a změnu hesla dítěte spravuje admin CLI (Admin SDK) na počítači rodiče.
- Osobní zařízení dítěte: trvalé přihlášení.
- Sdílený tablet a počítač: výběr profilu a heslo. Přepnutí na jiný účet (jiné dítě, rodič) v hlavičce vyžaduje heslo vybraného účtu. Zařízení si pamatuje e-mail rodiče (ne heslo). Seznam profilů pro výběr uloží rodič do zařízení při registraci; před přihlášením se z databáze nic nečte.
- Účet bez claims (např. založený cizí osobou přes veřejnou konfiguraci) nesmí mít žádný přístup. Vypnutí registrace v nastavení Auth ověřit.
- Riziko hesla dítěte: 6 znaků je slabé heslo. Zmírnění: omezení pokusů ve Firebase Auth, dětský účet nemá právo měnit obsah, známky ani cizí data.

## Pravidla (zásady)

- Vše mimo `families/{familyId}` zakázáno. Přístup jen s `request.auth.token.familyId == familyId`.
- Rodič: čtení a zápis v rodině; `members` jen čtení; pokusy nelze upravit ani smazat.
- Dítě: čte svůj profil, schválená témata se svým ID, své pokusy, pokrok a školní položky. Vytváří jen pokusy pod svým `studentId` s validací polí. Zapisuje jen svůj pokrok a povolená pole profilu (avatar, motiv).
- Pokusy jsou neměnné i pro rodiče. Oprava hodnocení otevřené odpovědi = samostatný záznam.
- Každé pravidlo má test v emulátoru, včetně pokusu dítěte číst data sourozence a anonymního přístupu.

## Tajemství

- Konfigurace Firebase web aplikace není tajemství (API klíč identifikuje projekt). Omezit klíč v Google Cloud konzoli na doménu aplikace.
- Servisní klíč Admin SDK obchází všechna pravidla: jen na počítači rodiče, mimo repozitář, nikdy do Claude ani do chatu. Při podezření na únik zneplatnit.
- Aplikace nevolá AI API, nepotřebuje žádné AI klíče.
- Přihlašovací údaje do Edookitu jen v lokální konfiguraci MCP serveru.
- Kontrola tajemství před commitem (např. gitleaks).

## Lokální data

- Service Worker precachuje jen soubory aplikace; odpovědi Firestore a Auth necachuje.
- LocalStorage jen pro motiv a poslední profil.
- Odhlášení na sdíleném zařízení maže cache Firestore a vlastní IndexedDB (po kontrole neodeslaných pokusů).

## Minimalizace údajů

- Do Claude posílat pseudonym a ročník, ne jméno dítěte. Na fotkách sešitů zakrýt jméno a školu.
- Jména učitelů z Edookitu do aplikace neukládat.
- V repozitáři jen syntetická data.

## Data a uložení

- Firestore region eur3 (EU).
- Kompletní export JSON z rodičovského studia a z admin CLI; obnova ze zálohy.
- Skript pro smazání dat dítěte nebo celé rodiny.
- Zálohy ukládat mimo repozitář (`backups/` je v `.gitignore`).

## Edookit

Jen čtení. Zápisové nástroje MCP serveru vyžadují schválení před každým použitím a v postupu aplikace se nepoužívají.
