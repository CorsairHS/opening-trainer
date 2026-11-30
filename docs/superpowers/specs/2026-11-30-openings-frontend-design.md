# Katalog otwarć i nowy front — specyfikacja i plan

Data: 2026-11-30. Status: zaakceptowane przez użytkownika.

## Cel

1. Użytkownik wybiera z listy otwarcia, które chce grać białymi i czarnymi.
2. Aplikacja dostaje dopracowany wygląd (inspiracja: serwisy kursowe typu Chessly, ale własna paleta i układ).

## Decyzje

- **Otwarcie = punkt startowy.** Katalog zawiera nazwę, ECO, ruchy startowe i krótki opis.
  Dalsza nauka działa jak dotąd: baza Lichess + Stockfish. Nie ma wbudowanych drzew wariantów.
- **Trening losuje spośród aktywnych otwarć** danego koloru (pozycje z zaległymi powtórkami ważą więcej).
  Można przypiąć trening do jednego otwarcia.
- **Repertuar pozostaje jedną mapą pozycji na kolor.** Wpis dostaje opcjonalne pole `op`
  (id otwarcia, w którym powstał). Stare wpisy bez `op` zostają i liczą się jako „bez otwarcia”.
  Transpozycje dalej współdzielą wpisy.
- **Aktywacja otwarcia** dopisuje ruchy własnego koloru z linii startowej do repertuaru.
  Dezaktywacja niczego nie kasuje.
- **Motyw jasny i ciemny**, domyślnie wg systemu, przełącznik w nagłówku.

## Moduły

| Plik | Rola |
| --- | --- |
| `src/lib/openings.ts` | katalog (dane), grupy, `openingLine`, `searchOpenings`, `pickWeighted` |
| `src/lib/myOpenings.ts` | lista aktywnych otwarć (localStorage `ot-openings-v1`), aktywacja z zasianiem repertuaru |
| `src/lib/repertoire.ts` | pole `op`, `openingStats`, `seedLine` |
| `src/lib/theme.ts` | motyw (localStorage `ot-theme`), atrybut `data-theme` |
| `src/components/MiniBoard.tsx` | statyczna miniatura pozycji |
| `src/components/OpeningCard.tsx` | karta otwarcia (moje / katalog) |
| `src/components/OpeningSelect.tsx` | wybór otwarcia w treningu i kreatorze |
| `src/views/OpeningsView.tsx` | strona startowa: podsumowanie, moje otwarcia, katalog z wyszukiwarką |
| `src/App.tsx`, `src/styles.css` | nowa powłoka, nawigacja (góra na desktopie, dolny pasek na telefonie), tokeny kolorów |
| `src/views/TrainView.tsx`, `RepertoireView.tsx` | start od linii otwarcia, etykietowanie nowych ruchów |

## Plan

1. Vitest + testy logiki (legalność linii katalogu, unikalność id, losowanie ważone, etykiety i statystyki).
2. Implementacja modułów `lib` do zielonych testów.
3. Komponenty i widok otwarć.
4. Przebudowa powłoki, treningu i kreatora.
5. Nowy arkusz stylów z motywami.
6. Weryfikacja: `npm test`, `npm run build`, przeklikanie w przeglądarce w obu motywach i na wąskim ekranie.

## Poza zakresem

Wbudowane drzewa wariantów, własne otwarcia użytkownika, synchronizacja między urządzeniami.
