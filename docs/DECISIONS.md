# Architektonická rozhodnutí

Každé rozhodnutí má číslo, datum, stav a důvod. Změna rozhodnutí = nový záznam, který starý nahrazuje.

## ADR-001 Firebase Spark jako platforma

2026-12-10 · přijato

Firebase Spark nabízí bez platební karty autentizaci, databázi s vestavěnou offline synchronizací, hosting s HTTPS a Security Rules s lokálním emulátorem. Supabase Free zamítnut: bezplatný projekt se uspí po týdnu nečinnosti (prázdniny) a nemá zálohy. Cloudflare Workers + D1 ponechán jako záložní varianta: autentizaci, synchronizaci a oprávnění by bylo nutné psát vlastním kódem.

Důsledky: nepoužívat Cloud Storage, Cloud Functions ani spravované zálohy (vyžadují Blaze). Závislost na Google omezuje repository vrstva a JSON export.

## ADR-002 React + TypeScript + Vite, nástroje v Node.js

2026-12-10 · přijato

TypeScript umožňuje sdílet schéma a hodnoticí logiku mezi aplikací, admin CLI a MCP serverem. Referenční aplikace ve vanilla JS skončila jedním souborem o 4 750 řádcích. Python by vyžadoval duplicitní validaci.

## ADR-003 Custom claims místo rolí v dokumentech

2026-12-10 · přijato

Role a vazba na rodinu a dítě jsou v tokenu (claims), nastavuje je admin CLI přes Admin SDK. Pravidla nepotřebují další čtení dokumentů (šetří kvótu) ani Cloud Functions.

## ADR-004 Neměnné pokusy s ID z klienta

2026-12-10 · přijato

QuizAttempt se jen vytváří, ID je UUID ze zařízení. Offline odeslání je idempotentní, konflikty mezi zařízeními nevznikají, pokrok je přepočitatelný z pokusů.

## ADR-005 Téma jako jeden dokument, verzování přes snapshot

2026-12-10 · přijato

Téma s výpisky, kartičkami a otázkami je jeden dokument (jedno čtení, atomická změna). Otázka má `id` + `rev`; pokus ukládá snapshot zadání. Historie zůstane správná i po změně nebo smazání otázky.

## ADR-006 Obsah se generuje mimo aplikaci

2026-12-10 · přijato

Aplikace nevolá AI API. Studijní balíčky vznikají v Claude a importují se jako JSON (`rsp.package`), vždy jako koncept ke schválení. Fotografie podkladů se zpracují jen v Claude, aplikace v první verzi neukládá osobní obrázky.

## ADR-007 Edookit jen přes lokální MCP v Claude

2026-12-10 · přijato

Edookit nemá veřejné API pro rodiče. Lokální MCP server čte portál a je dostupný jen v Claude. Aplikace s Edookitem nekomunikuje (varianta C zamítnuta: přihlašovací údaje by musely být v cloudu). Zápisové nástroje MCP serveru vyžadují schválení před každým použitím.

## ADR-008 Přihlášení dětí: profil + PIN

2026-12-10 · přijato, nahrazeno ADR-014

Dítě A má vlastní zařízení s trvalým přihlášením. Na sdíleném tabletu a počítači si dítě vybere profil a zadá 6místný PIN (heslo jeho účtu). Přijaté riziko slabšího hesla zmírňuje omezení pokusů a minimální práva dětského účtu.

## ADR-009 Region eur3, projekt studijni-koutek

2026-12-10 · přijato

Firestore v multiregionu EU (eur3). ID projektu `studijni-koutek` (bez jmen a příjmení, adresa je veřejná).

## ADR-010 Motivace a délka kvízů podle věku

2026-12-10 · přijato

Dítě B: hvězdička za správnou odpověď, žádný výsledek s nulou, bez procent, 5–8 otázek. Dítě A: hvězdičky podle procent (90/75/50 %), 10–15 otázek. Bez srovnání sourozenců a bez měření rychlosti.

## ADR-012 Směrování přes hash, profily zařízení v localStorage

2026-12-11 · přijato

Aplikace používá adresy typu `/#/tema/…` (HashRouter). Funguje offline z precache bez serverových přesměrování. Seznam profilů pro výběr na sdíleném zařízení (ID dítěte, jméno, avatar, ročník) ukládá rodič do localStorage; před přihlášením se tak nic nečte z databáze. Výsledky ani obsah v localStorage nejsou.

## ADR-011 Hlasové předčítání v první verzi

2026-12-10 · přijato

Web Speech API, dostupnost hlasu se zjišťuje za běhu. Bez hlasu zůstává aplikace plně použitelná. Rozsah zúžen v ADR-013.

## ADR-013 Předčítání jen u cizích jazyků

2026-12-11 · přijato, upravuje ADR-011

Hlas čte jen obsah v angličtině (případně v němčině) kvůli poslechu. České učivo, výpisky, otázky ani kartičky se nepředčítají. Hlavní důvod je rozhodnutí rodiče: děti mají číst samy. U témat pro dítě, které ještě neumí číst, se počítá s pomocí rodiče nebo s otázkami postavenými na obrázcích (emoji) a poslechu cizího slova.

## ADR-014 Heslo dítěte z klávesnice, přepínání účtů

2026-12-12 · přijato, nahrazuje PIN z ADR-008

Dítě se přihlašuje heslem z klávesnice: alespoň 6 znaků, aspoň jedno písmeno a jedna číslice, bez mezer. Pravidlo je v `@sk/schema` (`childPasswordProblem`) a kontroluje ho admin CLI (`student:password`, `student:add`). Heslo dítěte mění rodič jen přes admin CLI, protože prohlížeč nemá oprávnění měnit cizí účet a Cloud Functions na tarifu Spark nejsou. Rodič mění své heslo ve studiu (Nastavení → Hesla) po ověření současného hesla, nebo přes admin CLI `parent:password`. Od 2026-12-12 platí stejné pravidlo (min. 6 znaků, písmena i číslice) i pro heslo rodiče.

V hlavičce každého účtu je jméno s tlačítkem Přepnout, Odhlásit se a Do mobilu (instalace aplikace). Přepnout otevře okno s výběrem účtu (děti z tohoto zařízení, Rodič) a polem pro heslo. Vybraný účet se přihlásí přímo; při špatném hesle zůstává přihlášený dosavadní účet. Žádný účet se nepřihlásí bez svého hesla. E-mail rodiče si zařízení zapamatuje při prvním přihlášení rodiče (localStorage `sk.parentEmail`), takže při přepnutí na rodiče se zadává jen heslo.

## ADR-015 Známky z Edookitu (formát rsp.school)

2026-12-12 · přijato

Známky stahuje jen rodič. Aplikace na Edookit nesahá: přístup do Edookitu má jen Edookit MCP server na počítači rodiče. Nástroj `portal_grades_export` načte výpis hodnocení a detaily (váha, přesné datum, vazba na písemku; detaily ukládá do mezipaměti na disku) a zapíše soubor `rsp.school` v1 do složky Stažené. Rodič ho nahraje ve studiu (Známky → Stáhnout známky z Edookitu). Import přidá nové a aktualizuje změněné známky, nic nemaže.

Přezdívky dětí (jak jsou ve studiu) převádí na jména v Edookitu a na složku pro export místní soubor `children.json` Edookit MCP serveru (mimo Git); pokyn ze studia proto nikdy není potřeba upravovat. Dítě se složkou dostane vlastní soubor, ostatní jdou do jednoho souboru ve Stažených.

Dítě je v souboru jen pseudonymem a ročníkem. Pseudonymy přiděluje studio podle abecedního pořadí ID dětí; při importu se kontroluje i ročník a přiřazení jde ručně změnit.

Známky se ukládají do `families/{f}/students/{s}/school/g-{edookitId}` (`kind: "grade"`). Dítě je čte (dlaždice „Známky ze školy“ a stránka Známky), zapisuje jen rodič. Průměr je vážený podle váhy; souhrnná hodnocení (čtvrtletí, pololetí) a nečíselné známky se do průměru nepočítají. Slovní hodnocení se uloží jako text známky a zobrazí se bez průměru.

Známka se propojí s tématem k procvičení: automaticky, když téma míří na stejnou písemku (`examRef.edookitId` = `examEdookitId`), jinak aplikace navrhne téma stejného předmětu s podobnými slovy v názvu a rodič ho potvrdí, případně vybere ručně (`topicId` u známky; import ho nepřepisuje). Dítě vidí tlačítko Procvičit jen u jistých propojení a jen u schválených témat.

## ADR-016 Doporučené procvičování, opakování připravené rodičem, částečné hodnocení

2026-12-12 · přijato

Dítě vidí hned pod pozdravem jedno doporučené téma: opakování připravené rodičem (`students/{s}.focus`, platí 14 dní), jinak nejbližší písemku s chybami, téma s nejvíc chybami, nejbližší písemku, nebo naposledy přidané téma. S chybami nabízí „Zopakovat N otázek“ (existující oprava chyb), bez nich běžné procvičování. Akce rodiče „Připravit krátké opakování“ jen zapíše `focus`, nezakládá pokus ve jménu dítěte.

Úvod dítěte ukazuje ve výchozím stavu všechna schválená témata. Hledání, filtry, řazení a tabulka se zobrazí až u více než šesti témat, schované pod „Hledat a třídit“.

Ruční hodnocení otevřené odpovědi má tři stavy (Uznat, Částečně správně, Neuznat) a nepovinnou zpětnou vazbu, kterou dítě vidí ve Výsledcích. Skóre pokusu se nemění (pokus je neměnný, ADR-004); hodnocení se ukazuje u odpovědi v historii rodiče i dítěte.

## ADR-017: Dnešní výzva, denní hvězda, lesní sbírka, viditelnost známek

**Otevřené odpovědi.** Dítě po odeslání otevřené odpovědi vidí vzorovou odpověď a samo zvolí „Mám to správně“ nebo „Ještě to neumím“. Odpověď se uloží jako `correct`/`incorrect` s `selfGraded: true`, rodiči nepřibude nic ke kontrole. Starší pokusy s výsledkem `review` zůstávají a rodič je může dál hodnotit.

**Známky.** Rodič u každého dítěte zapíná „Zpřístupnit dítěti celý přehled známek“ (`students/{s}.showGrades`, výchozí vypnuto). Pravidla Firestore pustí dítě ke známce jen při zapnutém přepínači, nebo když má známka `recommended: true`. Omezení tedy platí i pro přímý odkaz a přepnutí na sourozence. Dítě vidí známky v jedné neutrální barvě a bez průměrů.

**Doporučení ze známky.** Rodič u známky propojené s tématem zvolí „Doporučit dítěti k procvičení“, vidí náhled karty a potvrdí. Zapíše se `focus` s `gradeId` a známka dostane `recommended: true`. Ze známky se neodvozují konkrétní slabé otázky, výzva vybírá z celého tématu (3 otázky). Náhled u rodiče nic nezapisuje.

**Dnešní výzva a hvězdy.** Karta pod pozdravem: doporučení rodiče, jinak automatické doporučení (písemka a chyby). Běžná výzva má 3 otázky (mladší dítě, doporučení rodiče) nebo 5 otázek, oprava chyb jen skutečný počet chyb (max. 5). Za první dokončenou výzvu dne (i s chybami; přerušená se nepočítá) dítě dostane jednu hvězdu: dokument `students/{s}/daily/{YYYY-MM-DD}`, který pravidla dovolí jen vytvořit. Obnovení stránky, druhé zařízení ani opakované dokončení tak nepřidají další hvězdu. Hvězdy z pokusů před první denní hvězdou se započítají (dosavadní stav), pozdější pokusy hvězdy nepřidávají, aby se nic nepočítalo dvakrát. Za každých 5 hvězd si dítě vybere zvířátko do lesa (`collection/{slot}`, jen vytvořit). Bez série, bez soutěže sourozenců, bez odměn za rychlost, známky nebo „Umím“.

## ADR-018: Vzhled „Kouzelnická akademie“

Rodič v Přehledu nastaví u dítěte vzhled (`students/{s}.theme`: `classic` nebo `magic`). Vzhled platí jen pro stránky dítěte, rodičovská část i sourozenci zůstávají beze změny. Motiv je vlastní, bez jmen, symbolů a citátů z existujících knih a filmů: noční obloha, pergamenové karty, zlaté okraje, písmo Cinzel Decorative (balíček @fontsource, funguje offline). Mění texty úvodu, Dnešní výzvy, sbírky (kouzelní tvorové místo lesních zvířat, stejná data `collection`) a hlášky po odpovědi a po kvízu (náhodně podle výsledku). Ke známkám se hlášky nepřidávají, dítě známky ve výchozím stavu nevidí (ADR-017).

## ADR-019: Dovednosti, nápovědy po krocích a úrovně zvládnutí (Etapa 1 mastery learning)

**Struktura.** Předmět → téma → dovednost → otázky, výpisky, kartičky. Téma má `skills[]` (`id`, `title`, `prerequisites[]`). Id dovednosti je stabilní slug napříč tématy a importy (`mat-nasobeni-s-nulami`); stejné id v jiném tématu = stejná dovednost. Otázka, výpisek a kartička mají volitelné `skillId`. Otázka má navíc `hints[]` (max. 3 kroky), `mistakes[]` (typická chybná odpověď + rada), `variantOf` (podobný příklad) a `diagnostic`. Starý `hint` platí jako první krok. Starší balíčky i témata fungují beze změny.

**Revize.** Doplnění dovednosti, nápověd, chyb, obtížnosti nebo vysvětlení nemění revizi otázky, takže historie odpovědí zůstává. Revizi zvyšuje jen změna zadání, možností nebo odpovědi.

**Nápověda.** Ve výukovém režimu si dítě odkrývá nápovědy po jedné, po každém kroku může odpovědět, poslední krok je celý postup (`explanation`). Ukládá se nejvyšší úroveň `hintLevel` 0–4. V testu nanečisto nápověda není. Kategorie: správně samostatně (0), s malou nápovědou (1), s výraznou pomocí (2–3), po zobrazení postupu (4), zatím nezvládnuto.

**Pokrok.** `students/{s}/skills/{skillId}`: posledních 60 událostí (otázka, den, výsledek, nápověda, obtížnost), souhrny, `level` a `peak`. Zapisuje je dítě jednou po dokončeném kvízu (1 čtení + 1 zápis na dovednost), id pokusu se pamatuje, takže opakované uložení se nezapočítá dvakrát. Pravidla hlídají rozsah úrovní a to, že `peak` neklesá.

**Algoritmus úrovní** (`packages/practice/src/mastery.ts`, parametry v `MASTERY`). Kredit odpovědi: samostatně 1, malá nápověda 0,7, výrazná pomoc 0,5, postup 0,15, chyba 0. Úspěšnost = vážený průměr posledních 8 odpovědí (novější váží víc).
- 0 🌰 Semínko: bez odpovědi.
- 1 🌱 Klíčím: první pokusy; pod 3 odpovědi se ukazuje „Zatím málo údajů“.
- 2 🌿 Rostu: ≥ 3 odpovědi, úspěšnost ≥ 0,45, ≥ 2 různé otázky správně.
- 3 🌳 Umím: úspěšnost ≥ 0,75, ≥ 3 různé otázky samostatně, ve ≥ 2 různých dnech.
- 4 🌸 Mám zvládnuto: úspěšnost ≥ 0,8, ≥ 5 různých otázek samostatně, ve ≥ 3 dnech, samostatný úspěch aspoň 5 dní po prvním (opakování s odstupem), bez opakované stejné chyby, a otázka obtížnosti ≥ 2, je-li obtížnost známá.
Opakování jedné otázky nestačí na úroveň 3 ani 4 (počítají se různé otázky a dny). Dosaženou úroveň udrží nižší úspěšnost (2: 0,4; 3: 0,6; 4: 0,7), takže jedna chyba nic nesrazí, a úroveň klesá nejvýš o jeden stupeň najednou. `peak` (rostlinka) nikdy neklesá. Když dítě s `peak` ≥ 3 udělá 2 chyby z posledních 3 odpovědí, stav je „potřebuje osvěžit“.

## ADR-020: Chytré opakování a adaptivní procvičování (Etapa 2)

Logika je v `packages/practice/src/adapt.ts`, parametry v `SPACING` a `ADAPT`.

**Opakování podle dovednosti** (`skillDue`): chyba → ještě dnes (v procvičování se otázka vrátí po 3 dalších), správně s výraznou pomocí → zítra, samostatně → za 3 dny, úspěch ve 2 dnech po sobě → 7, ve 3 → 14, „Mám zvládnuto“ → 30 dní. Po pauze delší než 4 dny se nic nehromadí: výzva má nejvýš 3 otázky („Vítej zpátky! Dáme si něco krátkého.“).

**Adaptivní Dnešní výzva** (`composeChallenge`): téma vybere dosavadní doporučení (rodič → písemka → chyby). Uvnitř tématu: 1 snazší otázka na rozjezd, 2 z aktuálního učiva (nové / rozpracované dovednosti), 2 z problémových dovedností, 1 ze zvládnuté dovednosti, která je na řadě k opakování; doplní se zbytkem, při nedostatku otázek je výzva kratší. Otázky z posledního procvičování mají nižší přednost. Plán je pro daný den stabilní (seed z tématu a data) a předává se do kvízu jako seznam otázek. Dítě vidí důvod výběru („Za 3 dny tě čeká písemka. Zopakujeme si: …“, „Minule nám nešlo: …“, „Dnes si připomeneme něco, co už umíš: …“). Oprava 1–2 konkrétních chyb zůstává jako samostatná varianta výzvy.

**Během procvičování** (jen výukový režim a oprava chyb, ne test nanečisto), nejvýš 3 vložené otázky:
- po chybě nebo výrazné pomoci následuje podobný příklad téže dovednosti („Teď to zkus na podobném příkladu.“), přednostně `variantOf` a podobná obtížnost;
- po 2 chybách v dovednosti, nebo když chybná odpověď odpovídá typické chybě s `skillId` základní dovednosti, se vloží 1–2 otázky z návazné základní dovednosti (diagnostické první) a potom znovu původní otázka („Zkusíme si nejdřív dva jednodušší příklady. Potom se sem vrátíme.“); nikdy se nic neblokuje;
- chyba bez podobné otázky → stejná otázka znovu po 3 dalších;
- obtížnost: 2 samostatné úspěchy po sobě → zbývající otázky dovednosti od nejtěžší, chyba → od nejsnazší.
Na konci se ukáže „Napodruhé správně: N ✓“ a které dovednosti povyrostly.

## ADR-021: Zahrada znalostí a zvířecí průvodce (Etapa 3)

**Dva propojené systémy pokroku.** Hvězdy za snahu zůstávají beze změny (denní hvězda za dokončenou výzvu, i s nápovědou nebo s chybami, zvířátka za každých 5 hvězd, ochrana proti duplicitě). Nově přibyly rostliny za zvládnutí: každá dovednost je jedna rostlinka na stránce `/zahrada`.

**Vzhled rostliny** podle nejvyšší dosažené úrovně (`peak`), takže nikdy nezmenší, neuschne ani nezmizí: 🌰 semínko, 🌱 klíček, 🌿 rostlinka, strom podle předmětu (matematika dub 🌳, angličtina slunečnice 🌻, přírodověda a prvouka smrk 🌲, čeština třešeň 🌸, vlastivěda jabloň 🍎), u úrovně 4 navíc ✨. Aktuální potřebu ukazuje zvlášť konvička 💧: dovednost je na řadě k opakování nebo se v ní teď objevují chyby. Rostliny jsou seskupené podle předmětů a při více tématech v předmětu podle témat.

**Detail rostliny:** název, úroveň (případně „zatím málo údajů“), co už dítě zvládlo (počet otázek samostatně, počet dní), co může procvičit a tlačítko na 2 příklady této dovednosti („💧 Zalít – 2 příklady“). Úvod dítěte má odkaz se souhrnem zahrady.

**Průvodce.** Dítě si v zahradě vybere průvodce (liška, sova, ježek, veverka nebo zvířátko ze svého lesa) nebo „Bez průvodce“; ukládá se `students/{s}.guide`, pravidla to dítěti dovolují stejně jako avatar a vzhled. Průvodce se objeví jen po výběru a reaguje na skutečné události: pozdrav s dnešní výzvou, návrat po pauze delší než 4 dny, chyba, oprava napodruhé, zlepšení dovednosti (po kvízu, kde dovednost povyrostla z úrovně ≥ 1) a závěr. Šablony mají více variant, jsou rodově neutrální a bez online AI.

## ADR-022: Mapa znalostí pro rodiče (Etapa 4)

Stránka Studia `/mapa` („🗺️ Mapa znalostí“), po dětech (záložky), předmětech a tématech. U každé dovednosti: úroveň a rostlinka, vývoj za 4 týdny (sloupce = vážená úspěšnost v každém týdnu, v popisku počet odpovědí), počet samostatně správných odpovědí, podíl odpovědí s nápovědou, počet opakovaně chybných otázek, poslední procvičení a další opakování. Řádek potřebující procvičení má barevný proužek.

**Detail dovednosti:** úroveň (i nejvyšší dosažená), souhrnná čísla, návazné dovednosti, opakovaně chybné otázky, posledních 8 chybných odpovědí s tím, co dítě skutečně napsalo (z pokusů), seznam otázek dovednosti a tlačítko „Připravit krátkou výzvu na tuto dovednost“. To uloží `focus` s `skillId`; Dnešní výzva dítěte pak vezme 3 otázky jen z této dovednosti a napíše „Rodič ti připravil krátký trénink: …“.

**Shrnutí** (`packages/practice/src/insights.ts`, vše z napočítaných dat):
- *Co se tento týden podařilo:* počet odpovědí a samostatných úspěchů za 7 dní, dovednosti, jejichž úroveň (aspoň Rostu) je vyšší než úroveň spočtená z dat starších týdne.
- *Co potřebuje procvičit:* dovednosti ve stavu „problém“ nebo „na řadě k opakování“ s důvodem (kolik z posledních odpovědí bylo správně, kdy naposledy).
- *S čím může rodič pomoci:* u problémové dovednosti v tomto pořadí: slabá návazná dovednost (s úspěšností a nejčastěji chybnou otázkou), opakovaně chybné stejné otázky, převaha odpovědí s nápovědou, jinak obecné doporučení s čísly.

Propojení se známkami zůstává beze změny (doporučení z písemky ve Známkách). Známka mění jen prioritu výzvy, úroveň dovedností se počítá výhradně z odpovědí.

## ADR-023: Matematická rozcvička

Samostatný modul nezávislý na importech, písemkách a AI. Dítě: karta na úvodu a záložka `/rozcvicka` (nastavení, mapa násobilky, stromy násobilek, odznaky), trénink `/rozcvicka/trenink`. Rodič: Studio → Matematika.

**Generátory** (`packages/practice/src/math/generate.ts`): každá kategorie je modul v `CATEGORIES` se stejným rozhraním (`make(settings, rng, format, table)`), nové kategorie se jen přidají. Kategorie: malá a velká násobilka (druhý činitel 1–10 nebo 1–20), dělení v rozsahu malé a velké násobilky, násobení a dělení s nulami, násobení a dělení víceciferných čísel, dělení se zbytkem, mix. Tvary zadání: `7 × 8 = ?`, `7 × ? = 56`, `? × 8 = 56`, `56 : 7 = ?`, `56 : ? = 8`, `? : 8 = 7`, porovnání, pravda/lež, výběr z možností. Zaručeno: správnost (ověřeno na 2 000 úlohách), rozsah, rovnoměrné zastoupení násobilek (fronta násobilek), žádné bezprostřední opakování, dělení beze zbytku a nikdy nulou, jednoznačné doplňovačky (činitele 1–20), zbytek 1 až dělitel − 1, malé množství příkladů, náhodné pořadí. Nápovědy se počítají z příkladu (7 × 8: 7 × 7 = 49, + 7), dělení přes násobení, víceciferné rozkladem, k násobilce tečky (řady × sloupce).

**Režimy:** Učím se (nápovědy, tečky, jedna oprava odpovědi, po nápovědě podobný příklad), Procvičuji (hned vyhodnocení, chybný příklad se vrátí po 3 dalších), Test nanečisto (bez nápovědy, přehled na konci), Na čas (30/60/120/180 s, jen osobní rekord pro danou kombinaci kategorií), Opravuji chyby (dříve chybné spoje), Chytrý trénink (40 % problémové, 30 % k upevnění, 20 % zvládnuté k opakování, 10 % nové; podíly se přelévají podle dostupnosti). Při druhé chybě u stejného spoje přijde jednodušší související příklad (7 × 5, u dělení příslušné násobení) a pak znovu původní.

**Evidence** (`facts.ts`): `students/{s}/math/state`, jeden dokument. Spoje násobilky a dělení po jednotlivých spojích (`m7x8`, `d56:7`; mapa spojuje 7 × 8 a 8 × 7, uložená zůstává skutečná varianta), ostatní kategorie po typu a obtížnosti (`nasobeni-nuly@2`). U spoje: pokusy, správně, chybně, s nápovědou, posledních 8 výsledků, dny samostatného úspěchu, poslední 3 chybné odpovědi, průměrný čas (jen doplňkově), datum, úroveň a nejvyšší úroveň. Úrovně: 0 šedá nevyzkoušeno, 1 oranžová trénuji, 2 žlutá upevnit (≥ 2 správně, poslední správně), 3 zelená samostatně (poslední 3 správně, ≥ 3 samostatné úspěchy ve ≥ 2 dnech), 4 tmavě zelená dlouhodobě (samostatné úspěchy ve ≥ 3 dnech v rozpětí ≥ 7 dní, poslední 4 správně). Chyba sníží úroveň nejvýš o 1. Opakování: chyba ihned, nápověda +1 den, pak 1/3/7/30 dní podle úrovně. Posledních 40 tréninků, rekordy, odznaky a nastavení jsou ve stejném dokumentu. Jedno čtení při otevření, jeden zápis po tréninku. Pravidla: zapisuje jen dítě samo, čte rodič.

**Gamifikace:** strom za každou násobilku 1–10 (podle počtu zvládnutých spojů) v rozcvičce i v Zahradě. Odznaky: První počtář (1. trénink), Opravář chyb (10 opravených spojů), Moudrá sova (trénink v 5 různých dnech), Mistr malé násobilky, Mistr dělení, Paměť jako slon (20 spojů dlouhodobě), Král velké násobilky (11–20 × 1–10). Denní hvězda podle stávajících pravidel jen za dokončenou výzvu od rodiče (`claimDaily`, jednou denně). Vlastní nastavení se pamatuje pro každé dítě (zařízení i dokument), výchozí podle ročníku (1.–2. třída: násobilky 2, 5, 10, výběr z možností, 5 příkladů).

**Rodič:** mapa násobení/dělení, zvládnutí násobilek, nejobtížnější příklady s chybnými odpověďmi, úspěšnost po týdnech, četnost, podíl nápovědy, doporučení (násobilky s nejvíc nejistými spoji) a zadání výzvy (`students/{s}.mathChallenge`, platí 14 dní a skončí po splnění).

## ADR-024: Moje návyky (pravidelné mimoškolní aktivity)

Univerzální modul pro klavír, čtení, sport, jazyky atd. Logika `packages/practice/src/habits.ts`, data `apps/web/src/data/habits.ts`.

**Data.** `families/{f}/habits/{id}`: aktivita jednoho dítěte (`studentId`), mění ji jen rodič. Obsahuje název, ikonu, doporučenou délku, rozvrh po dnech (domácí trénink / kroužek / volno) jako historii `schedules[{from, days}]` (změna platí od dneška, minulost se nepřepisuje), datum zahájení, stav (aktivní / pozastaveno / archiv), přepínač gamifikace, výjimky po dnech (dovolená, nemoc, omluveno, volný den, kroužek není, trénink navíc) a oslovení dítěte. `students/{s}/habitLogs/{habitId}_{YYYY-MM-DD}`: jediný záznam dne (pravidla kontrolují, že id odpovídá aktivitě a datu). Domácí trénink (`home: done | not`) a kroužek (`club: attended | cancelled`) jsou oddělené; bez záznamu = žádný stav, ne „nesplněno“. Délka buď přesně v minutách (vlastní čas, časovač), nebo jako kategorie. Sebehodnocení a poznámka (max. 200 znaků) jsou nepovinné. Záznam může vytvořit a opravit dítě i rodič. `students/{s}/habitProgress/{habitId}`: odemčené milníky; pravidla dovolí jen přidávat.

**Den a týden.** Datum v Europe/Prague, týden od pondělí. Před datem zahájení nic není. Kroužek se nikdy nepočítá jako absolvovaný sám od sebe. Týdenní pokrok = splněné domácí tréninky ÷ plánované domácí dny celého týdne (bez kroužku, volna, omluvených dnů a dnů před zahájením); trénink navíc v jiný den se započítá. Pochvaly: polovina „Pěkně rozehraný týden“, o jeden méně než plán (při plánu ≥ 5) „Skvělá pravidelnost“, vše „Hudební týden na jedničku“. Žádné série ani tresty.

**Notičky.** Jedna za každý den se zaznamenaným domácím tréninkem (počítá se ze záznamů, takže opakované kliknutí ani druhé zařízení nepřidá další). Milníky 1/5/10/20/30/50/100 (`MUSIC_MILESTONES`, lze rozšířit); po odemčení se uloží a oprava záznamu je neodebere. Notičky jsou oddělené od studijních hvězd. Hudební strom je na stránce aktivity a v Zahradě.

**Časovač.** 5/10/15 min nebo vlastní délka; ukládá čas spuštění a nasčítaný čas do zařízení, takže běží správně na pozadí i po obnovení stránky. Pozastavit, pokračovat, ukončit (uloží skutečné minuty), po doběhnutí jemné zazvonění (Web Audio, lze vypnout).

**Rodič.** Studio → Návyky: aktivity dítěte, přidání (i připravený klavír), úprava rozvrhu, výjimek, stavu a gamifikace. Přehled: plánované proběhlé domácí tréninky, potvrzené, navíc, kroužky, pravidelnost, zadané minuty odděleně od orientačních kategorií, průměrná délka, týdenní vývoj, sebehodnocení a poznámky, měsíční kalendář s opravou záznamu a výjimkami po dnech. Budoucí dny, omluvené dny a kroužky se mezi zmeškané domácí tréninky nepočítají.

## ADR-025: Přepnutí rodiče na dítě bez hesla

Každé dítě má na zařízení vlastní, oddělenou instanci Firebase Auth (`keeperAuth`, pojmenovaná aplikace `keep-<studentId>`, jen přihlášení, žádná data). Při přihlášení dítěte heslem se dítě přihlásí i do ní. Když je přihlášený rodič a vybere dítě, které je na zařízení takto zapamatované, aplikace ověří platnost přihlášení (`getIdToken(true)`) a přepne hlavní Auth na uživatele dítěte (`updateCurrentUser`). Heslo není potřeba. Pokud přihlášení vypršelo (např. po změně hesla), aplikace zapomene zapamatování a jednou heslo vyžádá. Zpět do rodičovského účtu se vždy chce heslo rodiče, z dětského účtu na sourozence heslo sourozence. Odhlášení se smazáním dat zapomene i zapamatované děti. Pravidla Firestore se nemění: dítě po přepnutí pracuje se svým vlastním tokenem.

**Doplněno: přepínání na kterémkoli zařízení a přihlášení rodiče jen heslem.** Rodič může v Nastavení (sekce „Přepínání na dítě bez hesla“) jednou zadat heslo každého dítěte. Aplikace ho ověří a uloží do `families/{f}/secrets/childKeys`, který čte a zapisuje jen rodič. Přepnutí z rodiče na dítě pak na novém zařízení přihlásí dítě touto cestou bez hesla. `admin student:password` při změně hesla uloží nové heslo i sem. Kompromis: hesla dětí jsou v databázi čitelná pro rodičovský účet. Dětský účet vidí jen vlastní data, takže riziko je malé. Přihlášení rodiče: známý e-mail (zapamatovaný v zařízení, nebo `VITE_PARENT_EMAIL` v `.env.local`) se nevyplňuje, zadává se jen heslo; odkaz „Jiný e-mail“ pole vrátí.

## ADR-026: Automatické plnění Mapy znalostí

**Matematická rozcvička v mapě** (`packages/practice/src/math/skills.ts`): z evidence spojů se odvodí dovednosti Násobilka 1–10, Násobilka 11–20 (jen vyzkoušené), Dělení 1–10 a 11–20, Dělení se zbytkem, Násobení a dělení s nulami, Písemné násobení a dělení víceciferných čísel. Úroveň = průměr úrovní spojů (nevyzkoušené spoje se počítají jako 0), samostatná úspěšnost z posledních výsledků spojů, nejčastější chyby s odpověďmi dítěte, opakování podle nejbližšího spoje. Nic se nezapisuje navíc: mapa čte stávající dokument rozcvičky.

**Doplnění dovedností ke staršímu učivu** (Studio → Mapa / „Doplnit dovednosti“, `/dovednosti`):
- Automatický návrh, jen kde jsou pravidla spolehlivá: matematika podle tvaru příkladu (×, :, závorky, písemné operace, zkouška; návrh jen když pravidla pokryjí ≥ 60 % otázek), angličtina podle typu otázky (poslech → význam, výběr → překlad, psaní → psaní). Jinak export.
- Export tématu pro Clauda (balíček s id otázek) a prompt; nahrání doplněného souboru projde validací a kontrolou, že id i zadání otázek zůstaly stejné.
- Náhled dovedností a přiřazených otázek před uložením. Uložení mění jen učební metadata (revize otázek, schválení, děti a termín písemky zůstávají).
- Zpětný výpočet: pro každé dítě tématu a každou dovednost bez vlastního záznamu se historie složí z pokusů, které obsahují jednotlivé odpovědi. Pokus bez odpovědí po otázkách nic nepřidá. Dovednosti s existujícím záznamem se nemění, takže opakované spuštění nic nezdvojí. Pravidla nově dovolí zapisovat dovednosti i rodiči.

**Bez duplicit:** při importu se nová dovednost se stejným názvem a předmětem jako existující přemapuje na existující id (i v otázkách, výpiscích, kartičkách a návaznostech) a náhled to ukáže. Prompt pro Clauda dostane seznam existujících dovedností a skills, skillId a difficulty jsou v něm povinné. Opakovaný import tématu zachová termín písemky, pokud ho balíček nemá.

**Mapa:** skupiny podle předmětů a témat, u dovednosti úroveň, počet odpovědí, samostatná úspěšnost, vývoj, poslední procvičení, termín opakování, nejčastější chyba, tlačítka „Procvičit“ (přepne na dítě bez hesla a otevře trénink té dovednosti) a „Zadat dítěti“ (Dnešní výzva). Filtry: všechny, potřebuje procvičit, čeká na zopakování, zvládnuto, zatím neověřeno (nevyzkoušené matematické dovednosti jen tady). „Trénink ze slabších dovedností“ zadá výzvu z nejslabší dovednosti. Prázdná mapa nabízí doplnění dovedností, rozcvičku a import.

## ADR-027: Výběr profilu „Strom znalostí“

**Kontext:** Výběr profilu byl obecná mřížka s emoji. Rodina dodala ilustraci stromu, logo a tři postavičky (liška, zajíček, sova) jako vizuální předlohu.

**Rozhodnutí:** Výběr profilu je scéna s ilustrací v poměru 1,6 (`features/auth/assets/strom.webp`, převod dodaného PNG z 2,2 MB na 81 kB, precache v PWA). Postavičky jsou vektorové s oddělenými pohyblivými částmi; každá postavička s popiskem je jedno nativní tlačítko. Animace (ocas, uši, mrknutí, náklon hlavy, poskok) běží jednou při najetí, fokusu klávesnicí a dotyku, popisek zůstává na místě. Při omezení pohybu se vypínají animace i přechody. Na širokém monitoru doplní okraje barvy krajů ilustrace a scéna drží poměr, takže sova zůstává na větvi.

Svislé řádky (postavička + jméno) se použijí na výšku, v nízkém okně (telefon na šířku, velké zvětšení) a při více než dvou dětech. Jména mají minimální velikost v rem, takže rostou se zvětšením prohlížeče.

**Přiřazení postaviček** (`characters.ts`): avatar 🦊 → liška, 🐰/🐇 → zajíček; dítě bez takového avataru dostane volnou postavičku podle ročníku (starší dřív), pak podle id. Sova je vždy rodič. Další děti mají svůj emoji avatar v kroužku. Jména dětí nejsou v kódu. Výchozí avatary v nastavení zařízení jsou nově 🦊, 🐰, 🦉…

**Přihlášení:** heslo dítěte, přihlášení rodiče i první spuštění zařízení používají stejný styl (strom, logo, karta s postavičkou), ale stávající ověření, oprávnění a směrování. Návrat z přihlášení vrátí fokus na tlačítko vybraného profilu.

**Tmavý režim zařízení:** výběr profilu i přihlášení použijí stejnou scénu ztmavenou do barev tmavého režimu aplikace (překryv #0b1220, karty a popisky v barvě povrchu #131c2e), aby přihlášení nebylo světlým zábleskem mezi tmavými obrazovkami. Postavičky zůstávají barevné, jen mírně ztlumené.

## ADR-028: Učení hrou

**Kontext:** Ze stejného učiva mají vznikat různé hry, přizpůsobené věku a schopnostem dítěte. Rodič připraví učivo jednou, hry se skládají samy a bez placeného AI API.

**Architektura** (`packages/practice/src/games`, čisté funkce s testy):
- `profile.ts` – vzdělávací profily Objevitel (1.–2. třída), Badatel (3.–5.), Student (6.–9., zatím jen v datech). Profil se odvozuje z ročníku, rodič ho může přepsat. Úroveň (začátečník, podle ročníku, pokročilý) se nastavuje zvlášť pro každý předmět. Logika nepoužívá jména dětí.
- `material.ts` – herní podklady z tématu: dvojice (learningItems s překladem, kartičky), tvrzení (statements, otázky pravda/nepravda), kategorie, pořadí. Nejednoznačné položky vypadnou (stejná strana dvojice, položka ve dvou kategoriích, nepravdivé tvrzení bez opravy). Položky mimo ročník (minGrade, maxGrade) se nepoužijí.
- `registry.ts` – centrální registr her s metadaty (ročníky, předměty, čtení, potřebná data, minimum podkladů, délka, zvuk, obrázky, vyhodnocení, vypovídací hodnota). Výchozí matice ano / ne / volitelně je v `defaults`. `availability()` prochází kroky: přístup k tématu, nastavení rodiče, profil, úroveň předmětu, ročník, data, zařízení. Stejnou kontrolu používá nabídka, přímý odkaz, výzva i náhled rodiče. Nedostupné hry se dítěti nezobrazují ani jako zašedlé.
- `build.ts` – sestavení kol hry ze semínka (obnovená stránka sestaví stejnou hru) a `skillAnswers()`, které určuje, co z hry jde do Mapy znalostí.

**Volitelná hra** se otevře rodičem („Vždy povolit“) nebo úrovní předmětu: hra pro mladší pro začátečníka, náročnější hra pro pokročilého.

**Výsledky:** hra se ukládá jako pokus s `mode: "game"` a polem `game` (id, profil, úroveň, vypovídací hodnota, tahy navíc). Žádná nová kolekce ani nová herní měna. Do dovedností jde odpověď podle vypovídací hodnoty: pexeso nic (hledání karet je paměť na polohu), výběr ze dvou možností se počítá jako s lehkou nápovědou, přiřazování a samostatné vybavení normálně.

**Rodič:** Studio → Hry: ročník, profil, délka her, počet úloh, předčítání, zvuky, časové výzvy, úroveň předmětů a u každé hry tři stavy (automaticky, vždy povolit při vhodném obsahu, vždy skrýt). „Obnovit doporučené nastavení“ vrátí výchozí hodnoty ročníku a ponechá výjimky her. Náhled nabídky a hraní v náhledu nic nezapisují.

**Data:** balíček má nová volitelná pole `learningItems`, `categories`, `sequences`, `statements`, `riddles`, `fillInTheBlank`, `sentenceBuilding`, `errorDetection`, `imageActivities` (verze schématu zůstává 1, starší balíčky platí beze změny). Pravidla Firestore nově přijímají pokus `mode: "game"`.

**Etapa 3 – jazykové a logické hry:** Písmenka (první písmeno slova, velké a malé písmeno; „Ch“ je jedno písmeno), Doplň písmenko (chybí jen písmeno, které ve slově není dvakrát, bez i/y a diakritiky; nabízená písmena ve slově nejsou), Slabiky (jen z ověřených `syllables`), Poslech a výběr (bez hlasu v zařízení se hra nenabídne a rodič vidí proč), Anglická slovíčka (mladší vybírá, starší píše), Poznej podle obrázku, Doplňování znalostí (starší píše, mladší vybírá), Český pravopis (doplňování s možnostmi, např. i/y), Skládání anglických vět, Hledej chybu (ťuknout na chybu a napsat opravu), Detektivní úlohy (další indicie na vyžádání), Vysvětli vlastními slovy. Psaní hodnotí `@sk/grading` (chybějící háček je upozornění, ne chyba hned). Při chybě se postupně ukazují nápovědy (první písmeno, počet písmen, odpověď); úloha s chybou přijde na konci ještě jednou, ale počítá se jen poprvé. Volná odpověď se nikdy automaticky nehodnotí jako chybná: dítě ji porovná se vzorem a odhadne se, rodič ji vidí ve Výsledcích „Ke kontrole“ i se sebehodnocením dítěte.

**Předčítání:** ve hrách se čte i česky (instrukce a slova pro začínající čtenáře, pokud je předčítání zapnuté), u slov a vět v jejich jazyce. Tlačítka Přehrát znovu, Přehrát pomaleji, vypnutí zvuku, volba anglického hlasu. Pravidlo ADR-013 pro kvízy se nemění.

**Etapa 4 – vizuální aktivity:** obrázky ukládá rodič do `families/{f}/images/{id}` jako zmenšený a zkomprimovaný data URL (WebP, nejvýš ~850 kB, delší strana 1 400 px). Tarif Spark nemá Cloud Storage, proto dokument ve Firestore; pravidla povolí zápis jen rodiči a jen `data:image/…`. Editor v detailu tématu: nahrání, označení místa dvěma ťuknutími (roh a protější roh) nebo čísly v procentech, názvy a další přijaté odpovědi; kontrola, že místa mají názvy a nejsou dvě stejná. Souřadnice jsou poměrné (0–1). Hra Obrázkové testy u témat s obrázkem hledá místo podle názvu (místa jsou tlačítka, funguje i klávesnice), Slepé mapy a popisky nechá starší dítě místo pojmenovat (mladší ho hledá). Matematické hry s obrázky pro mladší se generují samy v matematickém tématu: Počítej (počítání, porovnávání, chybějící číslo, číselná osa), Počítání do 20 (sčítání, odčítání, rozklad; do 20 jen při pokročilé úrovni předmětu, jinak do 10). Násobilka a dělení otevře chytrý trénink Matematické rozcvičky (žádný druhý systém).

**Etapa 5 – personalizace:** `adaptive.ts` skládá úlohy hry podle historie dítěte: doporučený mix 40 % problémové, 30 % k upevnění, 20 % zvládnuté, 10 % nové; chybějící podíl se doplní z ostatních skupin. Stav položky se bere z jejích vlastních odpovědí ve hrách (událost dovednosti končí `:<klíč položky>`), jinak z dovednosti. Režimy Doporučeno pro mě, Všechno učivo, Jen to, co mi nejde, Zopakovat starší učivo (starší dítě si vybírá na kartě Hry). Dnešní výzva: hru zadá rodič (Studio → Hry → diagnostika, `focus.gameId`), začínající čtenář ji dostane i automaticky (střídá se podle dne). Text výzvy podle profilu („Pomůžeš zajíčkovi?“, u staršího dítěte s termínem písemky). Hra z výzvy dá dnešní hvězdu stejně jako kvíz (`daily/{datum}` jen jednou). Statistiky a odznaky: `students/{s}/games/stats` (jeden dokument, jedno čtení a jeden zápis po hře, odznaky pravidla jen přidávají). Odznaky mají přesné podmínky podle profilu; Mistryně násobilky se přebírá z odznaku Matematické rozcvičky. Osobní rekord (podíl napoprvé, aspoň 5 úloh) jen u staršího dítěte. Žádné žebříčky mezi sourozenci. Diagnostika rodiče: dostupné hry, odehrané hry, oblíbené, procvičované dovednosti, úspěšnost a nápovědy po hrách, opakované chyby, vývoj po týdnech, návrh hry pro nejslabší dovednost a ruční zadání hry jako výzvy.

**Etapa 6 – import a testy:** prompt `prompts/topic-v2.md` (import ve studiu ho používá místo v1) dostane profil dítěte (podle ročníku, přepsaný profil a úrovně předmětů) a pravidla pro herní podklady podle profilu; podklady nejsou povinné. Starší témata: v detailu tématu „Hry z tohoto tématu“ ukazuje dostupné hry každého přiřazeného dítěte a co doplnit; tlačítko zkopíruje prompt s celým tématem pro Clauda a výsledek (i celý blok ```json s balíčkem) se vloží přes „Upravit obsah (JSON)“, které zachová id, revize otázek, historii, termín písemky, schválení a přiřazení dětem. Vzorové balíčky v `fixtures/hry/` (Farm animals, School things, Numbers 1–12, Čtení – zvířátka, Jednoduché počítání, Les). Přehled her a podmínek: `docs/GAMES.md`.

**Omezení:** Převody jednotek a Pokročilé slovní úlohy jsou v registru, ale zatím se nenabízejí (Matematická rozcvička je nemá). Poslechová hra potřebuje hlas zařízení; bez něj se nenabídne. Hra rozehraná a přerušená se neukládá (obnovená stránka ji sestaví znovu stejně, od začátku). Odznaky Badatele mají ženské názvy podle zadání rodiny.

## ADR-029: Výběr profilů bez nastavení zařízení

**Kontext:** Na novém zařízení se místo stromu s dětmi ukazovalo přihlášení rodiče a rodič musel vybrat děti (ADR-008). Rodině nevadí, že jména dětí uvidí každý, kdo otevře adresu aplikace.

**Rozhodnutí:** Rodič při otevření studia zveřejní seznam profilů do `families/{f}/public/profiles` (jen `studentId`, jméno, ročník, avatar; zápis jen když se změnil). Dokument může číst kdokoli bez přihlášení, nic jiného veřejné není. Aplikace zná rodinu z `VITE_FAMILY_ID` v `.env.local`. Nenastavené zařízení si seznam načte, uloží ho jako automatické (`auto: true`) a hned ukáže strom. Automatická zařízení seznam při každém otevření obnoví (nové dítě se objeví samo). Zařízení, kde rodič vybral děti v Nastavení, si svůj výběr ponechá. Bez internetu nebo bez zveřejněného seznamu zůstává přihlášení rodiče.

**Důsledky:** Jména, ročníky a avatary dětí jsou veřejné. Výsledky, učivo a vše ostatní dál chrání pravidla a přihlášení. Kdo zná adresu, vidí, které profily existují, a může zkoušet heslo dítěte, proto mají mít děti hesla, která se nedají snadno uhodnout (Firebase Authentication opakované pokusy brzdí).

## ADR-030: Počítání pro prvňáka a cesta domů

**Kontext:** Dítě v profilu Objevitel (1. třída, ještě nečte) dostávalo na domovské stránce Matematickou rozcvičku s násobilkou. V mobilní aplikaci (bez tlačítka zpět prohlížeče) se z cvičení špatně dostávalo pryč: ✕ bylo nenápadné a vedlo jen na téma.

**Rozhodnutí:** Pro profil Objevitel nahrazuje rozcvičku „Počítání“ (domovská karta i `/rozcvicka`): Počítej obrázky (kolik jich je, kde je dané číslo, kde je víc, které číslo je další), Přidej a uber (sčítání a odčítání s obrázky, přeškrtnuté odebrané předměty, rozklad) a mix. Předměty jsou v řadách po pěti, každé zadání se předčítá, čísla do 10 (do 20 jen při pokročilé úrovni matematiky). Výsledky jdou do dovedností a statistik her (odznak První počtář), násobilka se nenabízí. Kvíz, hry, rozcvička i počítání mají viditelné tlačítko ✕ a 🏠 Domů; rozehraný kvíz se před odchodem zeptá a nabídne „Domů“, výsledky mají „Domů“.

## ADR-031: Ukulele jako druhý hudební návyk

**Kontext:** Kromě klavíru má dítě trénovat ukulele, doma v pondělí a v pátek, bez kroužku, se stejnou gamifikací jako klavír.

**Rozhodnutí:** `ukulelePreset` (Studio → Návyky → „🎸 Přidat ukulele“): domácí trénink po a pá, ostatní dny volno, 10–15 minut (rodič může změnit v úpravě aktivity), ženské tvary textů jako u klavíru. Notičky se počítají za každý den s domácím tréninkem; trénink navíc ve volný den se počítá také. Návyk má `instrument: "ukulele"` a vlastní řadu odměn se stejnými počty jako klavír (1, 5, 10, 20, 30, 50, 100): První akord, Hudební semínko, Struny ve větru, Moje první písnička, Hudební strom, Ukulele u táboráku, Malá ukulelistka. Odemčené odměny jsou uložené zvlášť pro každý návyk, takže se s klavírem nemíchají.
