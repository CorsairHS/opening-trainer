// Catalogue of openings the player can add to their repertoire. An opening is only a named
// starting line: everything after it is learned from the explorer database and the engine.
import { START_FEN, playSan, type Color, type Ply } from './chess';

export interface OpeningGroup {
  id: string;
  color: Color;
  title: string;
  hint: string;
}

export interface Opening {
  id: string;
  color: Color;
  group: string;
  name: string;
  eco: string;
  /** Space-separated SAN moves from the initial position. */
  moves: string;
  blurb: string;
  /** Sharp, gambit-style opening. */
  gambit?: boolean;
}

export const GROUPS: OpeningGroup[] = [
  { id: 'w-e4', color: 'white', title: 'Otwarcia po 1.e4', hint: 'Gdy czarne odpowiadają 1...e5' },
  { id: 'w-d4', color: 'white', title: 'Otwarcia po 1.d4', hint: 'Gra pozycyjna i systemy' },
  { id: 'w-flank', color: 'white', title: 'Otwarcia skrzydłowe', hint: 'Elastyczne ustawienia bez wczesnego e4 i d4' },
  { id: 'w-anti', color: 'white', title: 'Przeciw obronom czarnych', hint: 'Co grasz, gdy przeciwnik wybierze swoją obronę' },
  { id: 'b-e4', color: 'black', title: 'Obrony na 1.e4', hint: 'Najczęstszy pierwszy ruch białych' },
  { id: 'b-d4', color: 'black', title: 'Obrony na 1.d4', hint: 'Gambit hetmański, systemy i obrony indyjskie' },
  { id: 'b-flank', color: 'black', title: 'Na pozostałe ruchy', hint: '1.c4, 1.Nf3 i inne' },
];

type Row = [group: string, id: string, name: string, eco: string, moves: string, blurb: string, gambit?: boolean];

const make = (color: Color, rows: Row[]): Opening[] =>
  rows.map(([group, id, name, eco, moves, blurb, gambit]) => ({
    id,
    color,
    group: `${color[0]}-${group}`,
    name,
    eco,
    moves,
    blurb,
    gambit,
  }));

export const OPENINGS: Opening[] = [
  ...make('white', [
    // 1.e4 e5
    ['e4', 'italian', 'Partia włoska', 'C50', 'e4 e5 Nf3 Nc6 Bc4', 'Szybki rozwój i nacisk na pole f7. Świetna na początek.'],
    ['e4', 'ruy-lopez', 'Partia hiszpańska', 'C60', 'e4 e5 Nf3 Nc6 Bb5', 'Klasyka: długotrwały nacisk na centrum czarnych.'],
    ['e4', 'scotch', 'Partia szkocka', 'C44', 'e4 e5 Nf3 Nc6 d4', 'Natychmiastowe otwarcie centrum i swobodna gra figur.'],
    ['e4', 'vienna', 'Partia wiedeńska', 'C25', 'e4 e5 Nc3', 'Spokojny start z jadowitym planem f2-f4.'],
    ['e4', 'vienna-gambit', 'Gambit wiedeński', 'C29', 'e4 e5 Nc3 Nf6 f4', 'Partia wiedeńska z natychmiastowym f4: atak na centrum i linię f, pełno pułapek.', true],
    ['e4', 'kings-gambit', 'Gambit królewski', 'C30', 'e4 e5 f4', 'Pion za inicjatywę i otwartą linię f. Romantyczne szachy.', true],
    ['e4', 'danish-gambit', 'Gambit duński', 'C21', 'e4 e5 d4 exd4 c3', 'Dwa piony za gońce wycelowane w króla.', true],
    // 1.d4
    ['d4', 'queens-gambit', 'Gambit hetmański', 'D06', 'd4 d5 c4', 'Walka o centrum od drugiego ruchu. Fundament gry 1.d4.'],
    ['d4', 'london', 'System londyński', 'D00', 'd4 d5 Bf4', 'Jedno solidne ustawienie niemal na wszystko.'],
    ['d4', 'jobava-london', 'Jobava London', 'D00', 'd4 Nf6 Nc3 d5 Bf4', 'Agresywna odmiana londyńskiego ze skoczkiem na c3.'],
    ['d4', 'catalan', 'Otwarcie katalońskie', 'E00', 'd4 Nf6 c4 e6 g3', 'Goniec na g2 naciska na skrzydło hetmańskie.'],
    ['d4', 'trompowsky', 'Atak Trompowskiego', 'A45', 'd4 Nf6 Bg5', 'Wytrąca przeciwnika z teorii już w drugim ruchu.'],
    ['d4', 'colle', 'System Colle’a', 'D04', 'd4 d5 Nf3 Nf6 e3', 'Prosty plan: Bd3, roszada i przełom e3-e4.'],
    // Flank
    ['flank', 'english', 'Partia angielska', 'A10', 'c4', 'Kontrola pola d5 ze skrzydła i mnóstwo transpozycji.'],
    ['flank', 'reti', 'Otwarcie Rétiego', 'A09', 'Nf3 d5 c4', 'Hipermodernistyczny atak na centrum z dystansu.'],
    ['flank', 'kia', 'Atak królewsko-indyjski', 'A07', 'Nf3 d5 g3', 'Uniwersalne ustawienie z fianchetto i planem e2-e4.'],
    ['flank', 'bird', 'Otwarcie Birda', 'A02', 'f4', 'Kontrola pola e5 i gra na skrzydle królewskim.'],
    ['flank', 'nimzo-larsen', 'Otwarcie Nimzowitscha-Larsena', 'A01', 'b3', 'Goniec na b2 i gra poza głównymi szlakami.'],
    // Against Black's defences
    ['anti', 'open-sicilian', 'Sycylijska otwarta', 'B27', 'e4 c5 Nf3', 'Główna droga przeciw sycylijskiej: Nf3 i d2-d4.'],
    ['anti', 'alapin', 'Sycylijska: wariant Ałapina', 'B22', 'e4 c5 c3', 'Budujesz centrum d4 i omijasz morze teorii.'],
    ['anti', 'smith-morra', 'Gambit Smitha-Morry', 'B21', 'e4 c5 d4 cxd4 c3', 'Pion za rozwój i otwarte linie przeciw sycylijskiej.', true],
    ['anti', 'closed-sicilian', 'Sycylijska zamknięta i Grand Prix', 'B23', 'e4 c5 Nc3', 'Bez d2-d4: atak na skrzydle królewskim.'],
    ['anti', 'french-advance', 'Francuska: wariant przestrzenny', 'C02', 'e4 e6 d4 d5 e5', 'Przestrzeń w centrum i gra na skrzydle królewskim.'],
    ['anti', 'french-tarrasch', 'Francuska: wariant Tarrascha', 'C03', 'e4 e6 d4 d5 Nd2', 'Solidnie, bez związania po ...Bb4.'],
    ['anti', 'caro-advance', 'Caro-Kann: wariant przestrzenny', 'B12', 'e4 c6 d4 d5 e5', 'Zabierasz przestrzeń i ograniczasz figury czarnych.'],
    ['anti', 'caro-exchange', 'Caro-Kann: wariant wymienny', 'B13', 'e4 c6 d4 d5 exd5 cxd5', 'Prosta struktura: spokojne Bd3 albo atak Panowa.'],
    ['anti', 'vs-scandinavian', 'Przeciw skandynawskiej', 'B01', 'e4 d5 exd5', 'Zyskujesz tempa, goniąc hetmana czarnych.'],
    ['anti', 'vs-pirc', 'Przeciw obronie Pirca', 'B07', 'e4 d6 d4 Nf6 Nc3', 'Pełne centrum i wybór między atakiem a spokojnym rozwojem.'],
    ['anti', 'vs-alekhine', 'Przeciw obronie Alechina', 'B02', 'e4 Nf6 e5', 'Przeganiasz skoczka i budujesz szerokie centrum.'],
    ['anti', 'vs-kid', 'Przeciw królewsko-indyjskiej', 'E61', 'd4 Nf6 c4 g6 Nc3', 'Zajmujesz centrum, zanim czarne zaczną kontrgrę.'],
    ['anti', 'vs-dutch', 'Przeciw obronie holenderskiej', 'A80', 'd4 f5', 'Wykorzystujesz osłabienie króla po ...f5.'],
  ]),
  ...make('black', [
    // Against 1.e4
    ['e4', 'open-games', 'Gry otwarte (1...e5)', 'C20', 'e4 e5', 'Klasyczna odpowiedź: symetria i szybki rozwój.'],
    ['e4', 'petrov', 'Obrona rosyjska', 'C42', 'e4 e5 Nf3 Nf6', 'Kontratak na e4. Bardzo solidna, lubiana przez arcymistrzów.'],
    ['e4', 'sicilian', 'Obrona sycylijska', 'B20', 'e4 c5', 'Najostrzejsza odpowiedź na 1.e4. Walka o pełną pulę.'],
    ['e4', 'najdorf', 'Sycylijska: wariant Najdorfa', 'B90', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6', 'Ulubiona broń Fischera i Kasparowa.'],
    ['e4', 'dragon', 'Sycylijska: wariant smoczy', 'B70', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6', 'Goniec na g7 zieje ogniem po długiej przekątnej.'],
    ['e4', 'french', 'Obrona francuska', 'C00', 'e4 e6', 'Solidny łańcuch pionów i kontratak na centrum białych.'],
    ['e4', 'caro-kann', 'Obrona Caro-Kann', 'B10', 'e4 c6', 'Pewna struktura bez zamykania białopolowego gońca.'],
    ['e4', 'scandinavian', 'Obrona skandynawska', 'B01', 'e4 d5', 'Natychmiastowe starcie w centrum i mało teorii.'],
    ['e4', 'pirc', 'Obrona Pirca', 'B07', 'e4 d6 d4 Nf6', 'Oddajesz centrum, by zaatakować je później.'],
    ['e4', 'modern', 'Obrona nowoczesna', 'B06', 'e4 g6', 'Fianchetto i elastyczna kontrgra na centrum.'],
    ['e4', 'alekhine', 'Obrona Alechina', 'B02', 'e4 Nf6', 'Prowokujesz piony białych do marszu, by potem je podważyć.'],
    // Against 1.d4
    ['d4', 'qgd', 'Odrzucony gambit hetmański', 'D30', 'd4 d5 c4 e6', 'Najsolidniejsza odpowiedź na gambit hetmański.'],
    ['d4', 'slav', 'Obrona słowiańska', 'D10', 'd4 d5 c4 c6', 'Wspiera d5 i zostawia gońcowi c8 wolną drogę.'],
    ['d4', 'qga', 'Przyjęty gambit hetmański', 'D20', 'd4 d5 c4 dxc4', 'Bierzesz piona i szybko uderzasz w centrum.'],
    ['d4', 'kid', 'Obrona królewsko-indyjska', 'E60', 'd4 Nf6 c4 g6', 'Dynamiczna kontrgra i atak na skrzydle królewskim.'],
    ['d4', 'nimzo', 'Obrona Nimzowitscha', 'E20', 'd4 Nf6 c4 e6 Nc3 Bb4', 'Związanie skoczka i walka o pole e4.'],
    ['d4', 'grunfeld', 'Obrona Grünfelda', 'D80', 'd4 Nf6 c4 g6 Nc3 d5', 'Pozwalasz zbudować centrum, a potem je rozbijasz.'],
    ['d4', 'dutch', 'Obrona holenderska', 'A80', 'd4 f5', 'Niesymetryczna walka o pole e4 od pierwszego ruchu.'],
    ['d4', 'benoni', 'Nowoczesna Benoni', 'A60', 'd4 Nf6 c4 c5 d5 e6', 'Nierównowaga i aktywna gra figur za przestrzeń.'],
    ['d4', 'benko', 'Gambit wołżański', 'A57', 'd4 Nf6 c4 c5 d5 b5', 'Pion za trwały nacisk na skrzydle hetmańskim.', true],
    ['d4', 'englund', 'Gambit Englunda', 'A40', 'd4 e5', 'Ryzykowny, ale pełen pułapek na nieprzygotowanych.', true],
    ['d4', 'vs-london', 'Przeciw systemowi londyńskiemu', 'D00', 'd4 d5 Bf4', 'Gotowy plan na najpopularniejszy system amatorów.'],
    // Against flank openings
    ['flank', 'vs-english-e5', 'Angielska: odwrócona sycylijska', 'A20', 'c4 e5', 'Grasz sycylijską z odwróconymi kolorami.'],
    ['flank', 'vs-english-c5', 'Angielska: wariant symetryczny', 'A30', 'c4 c5', 'Lustrzane ustawienie i spokojna walka o pole d5.'],
    ['flank', 'vs-reti', 'Przeciw 1.Nf3', 'A06', 'Nf3 d5', 'Zajmujesz centrum i czekasz na plan białych.'],
  ]),
];

const byId = new Map(OPENINGS.map((o) => [o.id, o]));
export const openingById = (id: string | null | undefined): Opening | undefined => (id ? byId.get(id) : undefined);

const lines = new Map<string, Ply[]>();

/** The opening's start line as plies. Throws if the catalogue contains an illegal move. */
export function openingLine(o: Opening): Ply[] {
  let line = lines.get(o.id);
  if (!line) {
    line = [];
    let fen = START_FEN;
    for (const san of o.moves.split(' ')) {
      const ply = playSan(fen, san);
      if (!ply) throw new Error(`Opening ${o.id}: illegal move ${san}`);
      line.push(ply);
      fen = ply.fen;
    }
    lines.set(o.id, line);
  }
  return line;
}

/** "e4 e5 Nf3" -> "1.e4 e5 2.Nf3". */
export function formatMoves(moves: string): string {
  return moves
    .split(' ')
    .map((san, i) => (i % 2 === 0 ? `${i / 2 + 1}.` : '') + san)
    .join(' ');
}

const fold = (s: string) =>
  s
    .toLowerCase()
    .replace(/ł/g, 'l')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

export function searchOpenings(color: Color, query: string): Opening[] {
  const all = OPENINGS.filter((o) => o.color === color);
  const q = fold(query.trim());
  if (!q) return all;
  return all.filter((o) => fold(`${o.name} ${o.eco} ${o.moves} ${formatMoves(o.moves)}`).includes(q));
}

/** Picks an item with probability proportional to its weight; `r` is a random number in [0, 1). */
export function pickWeighted<T>(items: T[], weights: number[], r: number): T | undefined {
  const total = weights.reduce((a, x) => a + x, 0);
  if (total <= 0) return items[0];
  let left = r * total;
  for (let i = 0; i < items.length; i++) {
    left -= weights[i];
    if (left < 0) return items[i];
  }
  return items[items.length - 1];
}
