# Opening Trainer

Darmowa aplikacja PWA do nauki otwarć szachowych białymi i czarnymi.

- **Otwarcia**: wybierasz z katalogu (ponad 50 pozycji, osobno dla białych i czarnych) otwarcia, które chcesz grać. Każde ma kartę z postępem, a trening losuje linie spośród wybranych.
- **Repertuar**: budujesz własne linie. Przy każdym ruchu widzisz najpopularniejsze ruchy z bazy Lichess (gracze w wybranym przedziale rankingu albo mistrzowie), wyniki białe/remis/czarne i ocenę Stockfisha.
- **Trening**: przeciwnik odpowiada ruchami losowanymi proporcjonalnie do ich popularności. Musisz zagrać ruch ze swojego repertuaru. Gdy przeciwnik wejdzie w popularny błąd (pułapkę, źle zagrany gambit), aplikacja ostrzega ⚠️ i oczekuje, że go ukarzesz.
- **Powtórki**: pozycje, w których się mylisz, wracają częściej (system Leitnera).
- Stockfish 19 (WASM, wersja lite, jednowątkowa) działa w przeglądarce, bez serwera.

## Uruchomienie lokalne

```bash
npm install      # postinstall kopiuje Stockfisha do public/engine
npm run dev      # http://localhost:5173
npm run build    # produkcyjny build w dist/
npm test         # testy logiki (Vitest)
```

## Wdrożenie na Vercel

1. Wrzuć repo na GitHuba i zaimportuj je w Vercel. Framework „Vite” wykryje się sam (build `npm run build`, katalog `dist`).
2. Albo bez GitHuba: `npx vercel` w katalogu projektu.

Nic nie trzeba konfigurować: logowanie Lichess (OAuth PKCE) nie wymaga rejestrowania aplikacji, a adres przekierowania to po prostu adres Twojej strony.

## Dane

- Baza ruchów: [Lichess Opening Explorer](https://lichess.org/api#tag/Opening-Explorer). Baza graczy Lichess wymaga zalogowania przez Lichess, baza mistrzów działa bez logowania. Odpowiedzi są cache'owane w IndexedDB.
- Katalog otwarć to plik `src/lib/openings.ts`: jedna linijka na otwarcie (nazwa, ECO, ruchy startowe, opis). Testy sprawdzają legalność każdej linii.
- Repertuar jest zapisany w `localStorage` przeglądarki. W Ustawieniach można go wyeksportować i zaimportować (JSON).

## Licencja

Stockfish jest na licencji GPL-3.0. Jeśli udostępniasz aplikację publicznie, udostępnij też jej kod źródłowy.
