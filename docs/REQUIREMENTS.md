# Funkční požadavky

Shrnutí zadání projektu (verze 2026-12-10). Děti jsou v dokumentaci uváděny pseudonymem. Skutečná jména a údaje se v repozitáři neuchovávají.

## 1. Cíl

Vlastní vzdělávací aplikace pro domácí přípravu dětí na výuku, písemky, domácí úkoly a pravidelné procvičování. Propojuje školní systém Edookit (přes Claude MCP), tvorbu materiálů v Claude, interaktivní procvičování a sledování dlouhodobého vývoje znalostí.

Uživatelé v první verzi:

| Profil | Popis |
| --- | --- |
| Rodič | Administrátor, správa obsahu a výsledků. Později oba rodiče. |
| Dítě A | Žák/žákyně 4. třídy ZŠ |
| Dítě B | Žák/žákyně 1. třídy ZŠ, začínající čtenář |

Datový model musí umožnit přidat další děti a měnit ročníky bez zásadní změny aplikace.

## 2. Závazné požadavky

- Provoz za 0 Kč měsíčně, žádné placené cloudové služby, žádná platební karta.
- Instalace na telefon a tablet jako PWA, použitelnost na počítači.
- Samostatné profily dětí, rodičovská administrace.
- Synchronizace mezi zařízeními, studium bez internetu.
- Integrace s Edookitem přes Claude MCP, generování materiálů v Claude.
- Vlastní zdrojový kód a infrastruktura, ochrana osobních údajů dětí.
- Žádné obcházení omezení služeb ani neautorizované přístupy.

## 3. Profily a rozhraní

### Rodič

Správa dětí, předmětů a ročníků; tvorba a úprava materiálů; import z Claude; schvalování obsahu; výsledky; školní povinnosti a známky; nastavení obtížnosti a motivace; zálohování.

### Dítě A (4. třída)

Nadcházející písemky, domácí úkoly, předměty, výpisky, kartičky, kvízy, doporučené procvičování, vlastní pokrok.

### Dítě B (1. třída)

Velké ovládací prvky, krátká zadání, obrázkové úlohy, poslech u cizího jazyka, jednoduché počítání, písmena a slabiky, čtení krátkých slov a vět, minimum textu, vizuální hodnocení.

### Domovská stránka dítěte

Písemky, úkoly, doporučené procvičování, aktuální a naposledy procvičovaná témata, hvězdičky, pokrok, počet testů. Rodič má souhrnný přehled všech dětí.

## 4. Studijní obsah

- **Knihovna:** organizace podle dítěte, školního roku, ročníku, předmětu, celku, tématu a termínu. Vyhledávání, filtrování, řazení, karty i tabulka. Stavy: nadcházející, aktuální, proběhlé, archivované.
- **Téma:** název, předmět, popis, jazyk, ročník, obtížnost, termín, výpisky, kartičky, řešené příklady, banka otázek, vazba na úkoly a známky, odkazy. Téma se dlouhodobě doplňuje a používá opakovaně.
- **Kartičky:** otázka/odpověď, text a obrázek, slovíčka, poslech u cizího jazyka, evidence zvládnutí, opakování nezvládnutých. Později spaced repetition.

## 5. Kvízy

### Typy otázek

Základní: výběr jedné odpovědi, pravda/nepravda, textová odpověď, číselná odpověď. Rozšiřující (později): více správných, doplňování, dvojice, řazení, obrázkové, diktát, slovní úlohy, převody jednotek, geometrie, mapa, čtení. Datový model musí rozšíření umožnit.

### Režimy

- Výukový: okamžitá zpětná vazba, vysvětlení, nápověda.
- Testovací: vyhodnocení po dokončení, přehled odpovědí, skóre, opakování chyb.
- Procvičování nezvládnutých otázek.

### Výběr otázek

Výchozí pravidla (z referenční aplikace): pod 8 otázek všechny; 8–15 otázek asi 70 % (min. 6); 16 a více asi 60 % (min. 10, max. 15); alespoň 40 % otázek nepoužitých v minulém kvízu; přednost dříve chybným; náhodné pořadí otázek i odpovědí; omezit opakování pozice správné odpovědi.

Navíc: dlouhodobá úspěšnost a četnost chyb otázky, doba od posledního procvičení, obtížnost, doporučení k opakování, test jen z chyb, procvičování napříč tématy, délka podle věku. Stabilní ID otázek, historie podle dítěte.

### Hodnocení odpovědí

Deterministicky, bez AI. Samostatné mechanismy:

- Znalostní odpovědi: volitelně bez velikosti písmen a diakritiky, alternativní odpovědi.
- Pravopis: přesné hodnocení včetně diakritiky a interpunkce podle zadání.
- Matematika: desetinná čárka i tečka, záporná čísla, zlomky, výrazy, tolerance, formát; ekvivalence 0,5 = 1/2, pokud zadání nevyžaduje formát.
- Fyzikální úlohy: hodnota a jednotka, převody.
- Otevřené odpovědi: ruční hodnocení rodičem.

Známé chyby, kterým zabránit: 1,5 ≠ 15; −3 ≠ 3; 1/2 ≠ 12. Nejednoznačná odpověď nesmí být automaticky špatně.

## 6. Historie a statistiky

U pokusu: dítě, téma, předmět, čas, délka, počet otázek a správných, procento, jednotlivé odpovědi, nápovědy, verze zadání. Zobrazit poslední a nejlepší výsledek, vývoj v čase, úspěšnost podle témat a předmětů, opakovaně chybné otázky, čas studia. Opakované zvládnutí stejného testu není samo o sobě důkaz zvládnutí učiva.

## 7. Motivace

- Dítě A: hvězdičky podle úspěšnosti (≥ 90 % 3, 75–89 % 2, 50–74 % 1, jinak 0), osobní rekordy.
- Dítě B: hvězdička za každou správnou odpověď a za dokončení, žádný výsledek s nulou, bez procent.
- Bez soutěžení sourozenců, bez tlaku na rychlost, týdenní cíle místo denních sérií.

## 8. Rodičovské studio

Ruční tvorba a úprava témat, otázek, výpisků a kartiček; import a export JSON s náhledem a kontrolou duplicit; přiřazení dítěti; termíny a obtížnost; schvalování AI obsahu; výsledky; školní známky; tisk pracovních listů. Fotografie učebnic se v první verzi zpracují jen v Claude.

## 9. Claude a AI

Žádné placené AI API. Obsah vzniká v Claude (případně ChatGPT, Gemini) a importuje se. Postup: Edookit MCP → písemky a úkoly → rodič přidá podklady → Claude vytvoří balíček → kontrola rodičem → import → procvičování → později analýza výsledků v Claude. Počet a obtížnost materiálů podle věku a typu učiva. Informace mimo podklady musí být označené. Evidovat původ materiálu a rodičovskou kontrolu.

## 10. Edookit

Viz [EDOOKIT.md](EDOOKIT.md). Jen čtení; zápisové akce jen s výslovným souhlasem. Rozlišovat děti, stabilní ID, žádné duplicity, datum synchronizace, změny termínů, oddělit školní data od AI obsahu, ruční oprava, funkčnost bez Edookitu.

## 11. Školní známky

Známka s předmětem, tématem, váhou, datem, kategorií, komentářem, ID a vazbou na písemku. Porovnání domácí přípravy s výsledkem písemky. Korelace není příčinná souvislost. Ruční zadání, pokud MCP známky neposkytne.

## 12. Pracovní listy

A4: příklady, pravopis, doplňovačky, testy, přehledy, kartičky k vystřižení, řešení pro rodiče. Pro mladší dítě větší písmo a prostor. Generování v prohlížeči.

## 13. Mobil, offline, rozhraní, hlas

- PWA: ikona, název, manifest, Service Worker, standalone, responzivita, obě orientace, dotyk, fotoaparát podle zařízení, offline, synchronizace, bezpečné aktualizace. Žádné nativní aplikace ani obchody.
- Offline: výpisky, kartičky, kvízy, rozpracované testy, ukládání výsledků. Bezpečná synchronizace, řešení konfliktů, žádné duplicity, bezpečné odhlášení na sdíleném zařízení.
- Rozhraní: světlý a tmavý režim, české rozhraní, anglické a dvojjazyčné materiály, kontrast, vlastní motiv a avatar dětí, ergonomie tabletu.
- Hlas: předčítání jen u cizích jazyků (poslech slovíček a vět) přes Web Speech API; české učivo se nepředčítá (ADR-013). Aplikace funguje i bez hlasu.

## 14. Bezpečnost, správa, testy, zálohy

Viz [SECURITY.md](SECURITY.md). Modulární architektura, dokumentace v `docs/`, syntetická data. Automatické testy hodnocení, výběru otázek, importu, oprávnění, synchronizace, duplicit, migrací. Kompletní export a obnova z JSON, bez nevratné závislosti na poskytovateli.

## 15. Priority technických rozhodnutí

1. Bezpečnost a ochrana údajů. 2. Bezplatný provoz bez rizika poplatků. 3. Spolehlivost na mobilu a tabletu. 4. Jednoduchost používání. 5. Samostatné profily. 6. Integrace s Claude a Edookit MCP. 7. Offline. 8. Udržitelnost. 9. Rozšiřitelnost.
