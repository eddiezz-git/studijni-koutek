# Changelog

Formát podle [Keep a Changelog](https://keepachangelog.com/cs/1.1.0/).


## 2026-12-17 – Ukulele (ADR-031)
- Nový návyk Ukulele: trénink v pondělí a v pátek, notičky a vlastní hudební odměny jako u klavíru.

## 2026-12-17 – Počítání pro prvňáka a tlačítko Domů (ADR-030)
- Objevitel má místo Matematické rozcvičky s násobilkou Počítání: obrázky předmětů s číslicemi, sčítání a odčítání do 10, vše předčítané.
- Kvíz, hry a cvičení mají viditelné ✕ a 🏠 Domů (mobilní aplikace nemá tlačítko zpět).

## 2026-12-14 – Výběr profilů na každém zařízení (ADR-029)
- Nové zařízení ukáže strom s dětmi hned, bez přihlášení rodiče a výběru dětí. Seznam profilů zveřejňuje rodičovské studio.
- Nové zařízení a okno pro hosta začínají v tmavém režimu; jednou zvolený režim zůstává.

## 2026-12-13 – Učení hrou (ADR-028)
- Etapa 1: vzdělávací profily, centrální registr her, kontrola dostupnosti, Studio → Hry s náhledem nabídky.
- Etapa 6: prompt topic-v2 podle profilu dítěte, doplnění herních podkladů ke staršímu tématu přes Clauda, vzorové balíčky, dokumentace her.
- Etapa 5: adaptivní výběr úloh 40/30/20/10 a režimy, hra jako Dnešní výzva (s hvězdou), odznaky z her a osobní rekordy, rodičovská diagnostika a zadání hry.
- Etapa 4: interaktivní obrázky (editor míst, hledání místa, slepá mapa), Počítej a Počítání do 20 s obrázky, Násobilka a dělení přes Matematickou rozcvičku.
- Etapa 3: Písmenka, Doplň písmenko, Slabiky, Poslech, Anglická slovíčka, Poznej podle obrázku, Doplňování znalostí, Český pravopis, Anglické věty, Hledej chybu, Detektivní úlohy, Vysvětli vlastními slovy; postupné nápovědy a opakování chyb; předčítání ve hrách.
- Etapa 2: hry Obrázkové a Vědomostní pexeso, Spojování dvojic a souvislostí, Jednoduché třídění a Třídění do kategorií, Pravda nebo lež, Seřaď správně; výsledky jako pokus „hra“ a v Mapě znalostí.

## 2026-12-13 – Výběr profilu „Strom znalostí“ (ADR-027)
- Výběr profilu jako ilustrovaná scéna: liška a zajíček pod stromem, rodičovská sova na větvi, animace při najetí a fokusu.
- Telefon, tablet na výšku, nízká okna a víc než dvě děti: svislé řádky s postavičkou a jménem.
- Přihlášení dítěte, rodiče i první spuštění ve stejném stylu; návrat vrací fokus na vybraný profil.
- V tmavém režimu zařízení je scéna i přihlášení tmavé; oslovení dítěte v 5. pádě (Ahoj, Maruško!).

## 2026-12-13 – Automatické plnění Mapy znalostí (ADR-026)
- Matematická rozcvička se promítá do mapy po násobilkách, dělení a dalších kategoriích.
- Doplnění dovedností ke staršímu učivu: automatický návrh, export pro Clauda, náhled, zpětný výpočet z historie.
- Import sjednocuje duplicitní dovednosti, prompt zná existující dovednosti.
- Mapa: filtry, samostatná úspěšnost, nejčastější chyby, Procvičit / Zadat dítěti, trénink ze slabších dovedností, akce u prázdné mapy.

## 2026-12-12 – Přepnutí na dítě bez hesla (ADR-025)
- Přihlášený rodič přepne na dítě, které už se na zařízení jednou přihlásilo, bez jeho hesla.
- Po uložení hesel dětí v Nastavení přepíná rodič bez hesla na každém zařízení; přihlášení rodiče jen heslem.

## 2026-12-12 – Moje návyky (ADR-024)
- Nová funkce pro pravidelné aktivity (první: klavír s kroužkem ve středu): karta na úvodu s týdnem, rychlý záznam, oprava, časovač.
- Notičky a hudební strom s milníky, oddělené od studijních hvězd.
- Studio → Návyky: rozvrh, výjimky, kalendář, statistiky a oprava záznamů.

## 2026-12-12 – Matematická rozcvička (ADR-023)
- Nová sekce s generovanými příklady: násobilka, dělení, nuly, víceciferná čísla, zbytek, mix; 6 režimů včetně chytrého tréninku a tréninku na čas.
- Mapa násobilky, stromy násobilek, odznaky, evidence spojů a opakování.
- Rodičovská sekce Matematika s doporučením a zadáním výzvy.

## 2026-12-12 – Mapa znalostí (ADR-022, Etapa 4)
- Rodičovská Mapa znalostí: dovednosti po předmětech a tématech, vývoj za 4 týdny, samostatnost, nápověda, opakované chyby, opakování.
- Týdenní shrnutí s doporučeními podloženými daty.
- Detail dovednosti s chybnými odpověďmi dítěte a přípravou cílené výzvy jedním klikem.

## 2026-12-12 – Zahrada znalostí a průvodce (ADR-021, Etapa 3)
- Nová stránka Zahrada: rostlinka za každou dovednost, druh podle předmětu, roste s úrovní a nikdy neuschne.
- Konvička 💧 u dovedností k opakování, detail s krátkým procvičením 2 příkladů.
- Zvířecí průvodce (volitelný) s pozdravem, povzbuzením po chybě, pochvalou za opravu a za zlepšení.

## 2026-12-12 – Chytré opakování a adaptivní procvičování (ADR-020, Etapa 2)
- Dnešní výzva skládá otázky podle dovedností (rozjezd, aktuální učivo, problémy, opakování) a vysvětluje důvod.
- Po chybě nebo výrazné nápovědě podobný příklad; při opakovaných chybách krátké ověření základů a návrat k původní otázce.
- Opakování dovedností v intervalech 1/3/7/14/30 dní, po pauze krátká výzva.
- Obtížnost zbývajících otázek se přizpůsobuje výsledkům.

## 2026-12-12 – Dovednosti a nápovědy po krocích (ADR-019, Etapa 1)
- Témata mají dovednosti se stabilním id; otázky, výpisky a kartičky se k nim přiřazují. Starší témata lze doplnit ve Studiu bez ztráty historie.
- Nápověda po krocích (až 3 kroky + celý postup), ukládá se nejvyšší použitá úroveň.
- Typické chyby s cílenou radou.
- Úroveň zvládnutí každé dovednosti pro každé dítě (🌰 🌱 🌿 🌳 🌸), na konci kvízu „Tvoje dovednosti“.
- Rozšířený import, prompt pro Clauda a vzorový balíček.

## 2026-12-12 – Vzhled Kouzelnická akademie (ADR-018)
- Rodič může dítěti v Přehledu zapnout vzhled „Kouzelnická akademie“ (noční obloha, pergamen, vlastní kouzelnické hlášky po odpovědi a po kvízu, sbírka kouzelných tvorů).

## 2026-12-12 – Dnešní výzva a hvězdy (ADR-017)
- Otevřené odpovědi si dítě zkontroluje se vzorem a ohodnotí samo; rodiči nepřibývají ke kontrole.
- Úvod dítěte: karta „Dnešní výzva“ (3–5 otázek nebo skutečný počet chyb), po dokončení „Hotovo pro dnešek ✓“ a „Chci ještě procvičovat“.
- Jedna hvězda denně za dokončenou výzvu, lesní sbírka zvířátek za každých 5 hvězd; dosavadní hvězdy zůstávají.
- Známky: z úvodu dítěte zmizel průměr; přepínač „Zpřístupnit dítěti celý přehled známek“ u každého dítěte, neutrální zobrazení pro dítě.
- Rodič doporučí procvičení ze známky s náhledem karty dítěte; lze změnit a zrušit.
- Pravidla Firestore: viditelnost známek, `daily` a `collection` jen pro vytvoření.
## [Nevydáno]

### Přidáno

- 2026-12-12: Úpravy podle průchodu aplikací: doporučené téma pod pozdravem dítěte („Zopakovat N otázek“), na přehledu rodiče „téma · písemka za N dní · N otázek k zopakování“ a akce Připravit krátké opakování (ADR-016); „Moje témata“ se všemi tématy, hledání a filtry až u větší knihovny; počty otázek na tlačítkách procvičování; vyznačení zvolené a správné odpovědi s vysvětlením; přerušení kvízu s potvrzením a návratem na Procvičování; import se „Schválit a zpřístupnit dítěti“ a termínem písemky; úprava jedné otázky bez JSON; hodnocení Částečně správně se zpětnou vazbou pro dítě; stejné záložky dětí ve Výsledcích a Známkách; nové texty přihlášení, Zapomenuté heslo, menu ⋯ (Do mobilu, Odhlásit se), „Přepnout profil“, navigace na jednom řádku kolem 774 px; skloňování počtů.
- 2026-12-12: Známka → téma k procvičení: automaticky při stejné písemce v Edookitu (`examEdookitId` = `examRef.edookitId`), jinak návrh podle předmětu a slov v názvu (`suggestTopicForGrade`), který rodič potvrdí nebo vybere téma ručně (`topicId` u známky, opakovaný import ho zachová). Dítě má u propojené známky tlačítko Procvičit.
- 2026-12-12: Import učiva: návod „Jak vytvořit kvíz z fotky učebnice nebo sešitu“, prompt pro jiný chat ve sbaleném bloku.
- 2026-12-12: Pokyn pro stažení známek používá přezdívky dětí; jména v Edookitu a složky pro soubory řeší `children.json` Edookit MCP serveru. Ve studiu zmizela pole „jméno v Edookitu“.
- 2026-12-12: Heslo rodiče podle stejného pravidla jako u dětí (min. 6 znaků, písmena i číslice); admin CLI `parent:password`. Zařízení si e-mail rodiče zapamatuje při prvním přihlášení, přepnutí na rodiče chce jen heslo.
- 2026-12-12: Známky z Edookitu: formát `rsp.school` v1 (`@sk/schema`, vážený průměr, hodnota známky), studio Známky s tlačítkem Stáhnout známky z Edookitu (pokyn pro Clauda s nástrojem `portal_grades_export`, nahrání souboru, kontrola nové/změněné/beze změny, přiřazení dítěte), dítě: dlaždice „Známky ze školy Ø (n×)“ a stránka Známky po předmětech s detaily. Testy pravidel pro známky.
- 2026-12-12: Hlavička účtu: jméno s tlačítkem Přepnout (okno s výběrem účtu a heslem), Odhlásit se a Do mobilu (rychlá instalace, kde ji prohlížeč nabízí, jinak návod pro Android, iPhone/iPad a počítač). Přihlášení rodiče s ikonou a předvyplněným e-mailem.
- 2026-12-12: Přihlášení dětí heslem z klávesnice místo PINu (min. 6 znaků, písmena i číslice; ADR-014). Admin CLI `student:password` (`student:pin` zůstává jako alias). Menu Přepnout na v hlavičce dítěte i studia (jiné dítě, rodič, odhlášení). Rodič si mění heslo ve studiu. Výběr profilu obsahuje kartu Rodič.
- 2026-12-12: Nový vzhled podle vzoru: modré barvy, hlavička s navigací, úvodní stránka staršího dítěte (statistiky, záložky Nadcházející/Proběhlé/Všechny, předměty, hledání, řazení, karty nebo tabulka, tlačítka Výpisky a Kvíz, rekord), stránka Moje výsledky, velké obrázkové karty pro mladší dítě, hlavička studia. Neznámé adresy vedou na úvod.
- 2026-12-11: Kvíz: obrázkové možnosti (emoji) velké a bez předčítání. Předčítání jen u cizích jazyků (ADR-013). Oprava: tlačítka „Umím / Ještě neumím“ u kartiček byla mimo obrazovku kvůli kolizi tříd `row center` a `center`.
- 2026-12-11: Krok 1d – rodičovské studio: přehled dětí (písemky, aktivita, čekající kontroly), učivo v tabulce s filtry, detail tématu (náhled, přiřazení dětem, termín, schválení, skrytí, archiv, smazání), úprava obsahu jako JSON s automatickou revizí změněných otázek, import balíčku (vložení celé odpovědi z Claude nebo souboru, validace, náhled, přiřazení podle ročníku, detekce duplicit a nová verze), generátor promptu `prompts/topic-v1.md`, výsledky s historií, opakovaně chybnými otázkami a hodnocením otevřených odpovědí, export učiva jako `rsp.package` a záloha rodiny `rsp.backup` z prohlížeče. Ověřeno průchodem v prohlížeči proti emulátoru.
- 2026-12-11: Krok 1c – PWA `@sk/web` (React, Vite, vite-plugin-pwa): nastavení zařízení rodičem, výběr profilu a PIN, knihovna, výpisky, kartičky (Leitner), kvíz ve výukovém, testovacím a opravném režimu, výsledky s hvězdičkami podle věku, hlasové předčítání (Web Speech API, jen pokud je k dispozici hlas), offline režim (Firestore cache, rozpracovaný kvíz v IndexedDB), světlý a tmavý režim, výzva k aktualizaci mimo kvíz. `seed:dev` s demo daty pro emulátor. Konfigurace Firebase Hosting. Ověřeno průchodem v prohlížeči proti emulátoru včetně offline odeslání.
- 2026-12-10: Testy pravidel ověřeny v emulátoru (24/24, mutační kontrola zachytí povolení úprav pokusů i čtení sourozence). Admin CLI otestováno proti emulátoru Auth a Firestore včetně přihlášení dítěte PINem.
- 2026-12-10: Krok 1b – Firestore Security Rules (role z custom claims, neměnné pokusy, viditelnost témat), 24 testů pravidel pro emulátor, admin CLI `@sk/admin` (rodina, rodič, dítě s PINem, záloha a obnova `rsp.backup`, přehled využití), návod `docs/SETUP.md`.
- 2026-12-10: Krok 1a – monorepo (npm workspaces, TypeScript, Vitest) a balíčky `@sk/schema` (studijní balíček `rsp.package` v1, validace, migrace), `@sk/grading` (čísla, zlomky, jednotky, text, volby) a `@sk/practice` (výběr otázek, míchání odpovědí, hvězdičky, Leitner); 89 testů.
- 2026-12-10: Založení repozitáře, dokumentace z fáze 0 (požadavky, architektura, datový model, Edookit, bezpečnost, plán, rozhodnutí).

### Opraveno

- 2026-12-10: Admin CLI ztrácelo vstup při druhém dotazu na heslo/PIN a končilo tiše; nyní jeden sdílený čtecí kanál a chyba při předčasném konci vstupu.
