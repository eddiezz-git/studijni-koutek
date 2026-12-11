# Integrace s Edookitem

Edookit nemá veřejné API pro rodiče. Data se čtou přes lokální MCP server, který ovládá rodičovský webový portál (Playwright + cheerio). Server běží na počítači rodiče a je dostupný jen v Claude. Aplikace s Edookitem přímo nekomunikuje.

Zdrojový kód MCP serveru je mimo tento repozitář (lokální složka `edookit-legacy-mcp`, fork projektu thewulf7/edookit-legacy-mcp). Adresa portálu a přihlašovací údaje jsou jen v lokální konfiguraci Claude Desktop.

## Ověřené nástroje (2026-12-10)

| Údaj | Nástroj | Poznámka |
| --- | --- | --- |
| Děti na účtu | `portal_students` | ID a jméno; přepínání parametrem `student` u všech nástrojů |
| Písemky | `portal_exams` | upcoming / archive |
| Domácí úkoly | `portal_assignments` | upcoming / archive / all |
| Známky | `portal_evaluations` | by-subject / by-date / trends; váhy a komentáře neověřeny |
| Rozvrh, školní roky | `portal_timetable`, `portal_terms` | |
| Probírané učivo | `portal_lesson_plans` | týden ISO |
| Materiály, předměty | `portal_materials`, `portal_courses` | |
| Zprávy, události | `portal_inbox`, `portal_messages`, `portal_get_message`, `portal_dashboard` | |
| Záložní čtení | `portal_page_text`, `portal_search` | |

**Zápisové nástroje** (`portal_send_message`, `portal_excuse_absence`, `portal_report_absence`) se v postupu studijní aplikace nepoužívají. V Claude mají nastavené schválení před každým použitím.

## Struktura dat písemek a úkolů

| Pole | Formát | Zpracování při importu |
| --- | --- | --- |
| `url` | `/exams/detail?assignment=12345` | ID = číslo za `assignment=`; písemky a úkoly sdílejí číselnou řadu |
| `date` / `due` | „15. 12., od 10:00 do 10:45“, „do 11. 12., 8:55“ | Bez roku; rok z `created` a školního roku, ošetřit přelom roku |
| `created` | „Út 8. 12. 2026, 13:40“ nebo „Včera, 13:39“ | Parser musí umět relativní tvary |
| `subject` | Celý název předmětu | Mapování na předmět v aplikaci |
| `group` | Obsahuje třídu, např. „Přv - 4.X“ | Kontrola správného dítěte |
| `kind` / `type` | „Malá písemka – Písemná práce“, „Domácí úkol“ | Typ položky |
| `description` | Téma písemky / zadání úkolu | Základ názvu tématu; může být zkrácený (`truncated`) |
| `section` | today / upcoming / recent | `view: upcoming` vrací i recent, filtrovat |
| `teacher` | Jméno učitele | Do aplikace neukládat |

Zjištění:

- Vazba úkolu na písemku není v datech; odvodit ze stejného předmětu a termínu.
- Text a termín se mohou rozcházet („na pondělí“ u páteční lhůty) → import musí umožnit ruční opravu.

## Přepínání dětí (oprava 2026-12-10)

- Přepínač v hlavičce portálu není na hlavním panelu, jen na ostatních stránkách.
- ID všech dětí jsou na hlavním panelu v odkazech `studentToShow=<id>`.
- Přepnutí funguje parametrem `?studentToShow=<id>`; signál `header-changeCurrentViewer` přes GET nepřepíná.
- Server ověřuje přepnutí; při neúspěchu vrací chybu místo dat jiného dítěte.

## Pracovní postup (varianta A, fáze 2)

1. Claude načte písemky a úkoly všech dětí přes MCP.
2. Vytvoří JSON se školními položkami (formát `rsp.school` v `packages/schema/src/school.ts`; verze 1 obsahuje známky, nástroj `portal_grades_export`, ADR-015).
3. Rodič ho importuje v rodičovském studiu; deduplikace podle ID Edookitu.
4. Pro vybranou písemku rodič přidá podklady a Claude vytvoří studijní balíček (`rsp.package`) s `examRef.edookitId`.

Varianta B (fáze 4): Claude zapisuje přes lokální MCP server aplikace přímo, vždy jako koncept. Varianta C (aplikace sama synchronizuje) se nerealizuje: vyžadovala by přihlašovací údaje do Edookitu v cloudu.

## Otevřené body

- Podmínky používání Edookitu pro automatizované čtení vlastního účtu: neověřeno.
- Struktura `portal_evaluations` (váhy, komentáře, ID známek): neověřeno.
- Křehkost: změna HTML portálu může server rozbít.
