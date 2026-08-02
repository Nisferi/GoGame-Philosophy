"use client";

import { useEffect, useMemo, useState } from "react";

type Stone = 0 | 1 | 2;
type Coord = [number, number];
type Pressure = "calm" | "tense" | "critical";

const SIZE = 9;
const EMPTY_BOARD: Stone[][] = Array.from({ length: SIZE }, () =>
  Array<Stone>(SIZE).fill(0),
);

const quotes = {
  opening: {
    text: "Великое начинается с малого.",
    author: "Лао-цзы · Дао дэ цзин, 64",
    culture: "Древний Китай",
  },
  capture: {
    text: "Лучшая победа — покорить противника без сражения.",
    author: "Сунь-цзы · Искусство войны, III",
    culture: "Древний Китай",
  },
  sacrifice: {
    text: "Тебе принадлежит действие, но не его плоды.",
    author: "Бхагавад-гита, 2:47",
    culture: "Древняя Индия",
  },
  danger: {
    text: "Мы чаще страдаем в воображении, чем в действительности.",
    author: "Сенека · Нравственные письма, 13",
    culture: "Древний Рим",
  },
  comeback: {
    text: "То, что преграждает путь, само становится путём.",
    author: "Марк Аврелий · Размышления, V.20",
    culture: "Древний Рим",
  },
  end: {
    text: "Характер человека — его судьба.",
    author: "Гераклит · фрагмент B119",
    culture: "Древняя Греция",
  },
};

const skins = [
  {
    id: "jade",
    name: "Нефритовый мудрец",
    subtitle: "Туман, нефрит и тихая вода",
    color: "#74bfa5",
  },
  {
    id: "bronze",
    name: "Бронзовый стратег",
    subtitle: "Патина, золото и жар похода",
    color: "#d19a57",
  },
  {
    id: "crimson",
    name: "Алый легион",
    subtitle: "Киноварь, сталь и знамёна",
    color: "#d85d55",
  },
];

function neighbors(row: number, col: number): Coord[] {
  return [
    [row - 1, col],
    [row + 1, col],
    [row, col - 1],
    [row, col + 1],
  ].filter(([r, c]) => r >= 0 && r < SIZE && c >= 0 && c < SIZE) as Coord[];
}

function groupAt(board: Stone[][], row: number, col: number) {
  const color = board[row][col];
  const group: Coord[] = [];
  const liberties = new Set<string>();
  const seen = new Set<string>();
  const stack: Coord[] = [[row, col]];

  while (stack.length) {
    const [r, c] = stack.pop()!;
    const key = `${r}:${c}`;
    if (seen.has(key)) continue;
    seen.add(key);
    group.push([r, c]);

    for (const [nr, nc] of neighbors(r, c)) {
      if (board[nr][nc] === 0) liberties.add(`${nr}:${nc}`);
      if (board[nr][nc] === color && !seen.has(`${nr}:${nc}`)) {
        stack.push([nr, nc]);
      }
    }
  }
  return { group, liberties };
}

function serialize(board: Stone[][]) {
  return board.flat().join("");
}

function attemptMove(
  source: Stone[][],
  row: number,
  col: number,
  color: Stone,
  history: string[],
) {
  if (source[row][col] !== 0 || color === 0) return null;
  const board = source.map((line) => [...line]);
  board[row][col] = color;
  const opponent: Stone = color === 1 ? 2 : 1;
  let captured = 0;

  for (const [nr, nc] of neighbors(row, col)) {
    if (board[nr][nc] !== opponent) continue;
    const enemy = groupAt(board, nr, nc);
    if (enemy.liberties.size === 0) {
      captured += enemy.group.length;
      enemy.group.forEach(([r, c]) => (board[r][c] = 0));
    }
  }

  if (groupAt(board, row, col).liberties.size === 0) return null;
  const nextKey = serialize(board);
  if (history.length > 1 && history[history.length - 2] === nextKey) return null;
  return { board, captured, key: nextKey };
}

function chooseAiMove(board: Stone[][], history: string[]) {
  const candidates: Array<{ row: number; col: number; score: number }> = [];
  for (let row = 0; row < SIZE; row++) {
    for (let col = 0; col < SIZE; col++) {
      const result = attemptMove(board, row, col, 2, history);
      if (!result) continue;
      const center = 8 - (Math.abs(row - 4) + Math.abs(col - 4));
      const contact = neighbors(row, col).filter(
        ([r, c]) => board[r][c] !== 0,
      ).length;
      candidates.push({
        row,
        col,
        score: result.captured * 30 + center + contact * 2 + Math.random() * 5,
      });
    }
  }
  return candidates.sort((a, b) => b.score - a.score)[0] ?? null;
}

function stoneCounts(board: Stone[][]) {
  return board.flat().reduce(
    (score, stone) => {
      if (stone === 1) score.black++;
      if (stone === 2) score.white++;
      return score;
    },
    { black: 0, white: 0 },
  );
}

export default function Home() {
  const [board, setBoard] = useState<Stone[][]>(EMPTY_BOARD);
  const [history, setHistory] = useState<string[]>([serialize(EMPTY_BOARD)]);
  const [turn, setTurn] = useState<Stone>(1);
  const [captures, setCaptures] = useState({ black: 0, white: 0 });
  const [passes, setPasses] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [lastMove, setLastMove] = useState<Coord | null>(null);
  const [message, setMessage] = useState("Ваш ход. Чёрные начинают.");
  const [quote, setQuote] = useState(quotes.opening);
  const [skin, setSkin] = useState("bronze");
  const [demoPressure, setDemoPressure] = useState<Pressure | null>(null);

  const counts = useMemo(() => stoneCounts(board), [board]);
  const blackScore = counts.black + captures.black * 2;
  const whiteScore = counts.white + captures.white * 2 + 3.5;
  const deficit = whiteScore - blackScore;
  const organicPressure: Pressure =
    deficit > 8 ? "critical" : deficit > 3 ? "tense" : "calm";
  const pressure = demoPressure ?? organicPressure;

  useEffect(() => {
    if (turn !== 2 || gameOver) return;
    const timer = window.setTimeout(() => {
      const move = chooseAiMove(board, history);
      if (!move) {
        setTurn(1);
        setPasses((value) => value + 1);
        setMessage("Соперник пасует. Ваш ход.");
        return;
      }
      const result = attemptMove(board, move.row, move.col, 2, history)!;
      setBoard(result.board);
      setHistory((items) => [...items, result.key]);
      setLastMove([move.row, move.col]);
      setCaptures((score) => ({
        ...score,
        white: score.white + result.captured,
      }));
      setPasses(0);
      setTurn(1);
      if (result.captured > 0) {
        setQuote(quotes.danger);
        setMessage(`Соперник захватил камней: ${result.captured}. Ответьте точно.`);
      } else {
        setMessage("Ваш ход. Ищите слабость в форме соперника.");
      }
    }, 620);
    return () => window.clearTimeout(timer);
  }, [board, gameOver, history, turn]);

  useEffect(() => {
    if (pressure === "critical" && !gameOver) setQuote(quotes.comeback);
  }, [pressure, gameOver]);

  function play(row: number, col: number) {
    if (turn !== 1 || gameOver) return;
    const result = attemptMove(board, row, col, 1, history);
    if (!result) {
      setMessage("Этот ход запрещён: занято, самоубийство или повтор ко.");
      return;
    }
    setBoard(result.board);
    setHistory((items) => [...items, result.key]);
    setLastMove([row, col]);
    setCaptures((score) => ({
      ...score,
      black: score.black + result.captured,
    }));
    setPasses(0);
    setTurn(2);
    if (result.captured > 0) {
      setQuote(quotes.capture);
      setMessage(`Вы захватили камней: ${result.captured}. Соперник размышляет…`);
    } else {
      setMessage("Соперник размышляет…");
    }
  }

  function pass() {
    if (turn !== 1 || gameOver) return;
    if (passes >= 1) {
      setGameOver(true);
      setQuote(quotes.end);
      setMessage(
        blackScore > whiteScore
          ? "Партия окончена. Победа чёрных."
          : "Партия окончена. Победа белых.",
      );
      return;
    }
    setPasses(1);
    setTurn(2);
    setQuote(quotes.sacrifice);
    setMessage("Вы пасовали. Соперник размышляет…");
  }

  function restart() {
    setBoard(EMPTY_BOARD.map((line) => [...line]));
    setHistory([serialize(EMPTY_BOARD)]);
    setTurn(1);
    setCaptures({ black: 0, white: 0 });
    setPasses(0);
    setGameOver(false);
    setLastMove(null);
    setMessage("Ваш ход. Чёрные начинают.");
    setQuote(quotes.opening);
    setDemoPressure(null);
  }

  return (
    <main className="game" data-skin={skin} data-pressure={pressure}>
      <div className="ambient" aria-hidden="true" />
      <header className="topbar">
        <a className="brand" href="#top" aria-label="GoGame Philosophy — главная">
          <span className="brand-mark">吾</span>
          <span><b>GoGame</b><small>PHILOSOPHY</small></span>
        </a>
        <div className="mode-pill"><span /> Живая партия · 9×9</div>
        <button className="quiet-button" type="button" onClick={restart}>Новая партия</button>
      </header>

      <section className="hero" id="top">
        <div className="eyebrow">Игра как зеркало выбора</div>
        <h1>Каждый камень<br /><em>оставляет след.</em></h1>
        <p>Сыграйте короткую партию Go против Хранителя. Доска запоминает давление, а философия отвечает на переломные ходы.</p>
      </section>

      <section className="arena" aria-label="Игровая арена">
        <aside className="player-card player-you">
          <div className="player-heading">
            <div className="avatar">黒</div>
            <div><span>Вы играете</span><strong>Чёрные</strong></div>
          </div>
          <div className="score"><b>{blackScore}</b><span>влияние</span></div>
          <div className="capture-row"><span>Пленные</span><b>{captures.black}</b></div>
          <div className="condition">
            <span className={`condition-dot ${pressure}`} />
            {pressure === "calm" && "Равновесие"}
            {pressure === "tense" && "Под давлением"}
            {pressure === "critical" && "На грани"}
          </div>
        </aside>

        <div className="board-column">
          <div className="board-stage">
            <div className="cracks" aria-hidden="true">
              <i className="crack c1" /><i className="crack c2" /><i className="crack c3" />
            </div>
            <div className="blood" aria-hidden="true">
              <i className="drop d1" /><i className="drop d2" /><i className="drop d3" /><i className="drop d4" />
            </div>
            <div className="board" role="grid" aria-label="Доска Go 9 на 9">
              {board.map((line, row) =>
                line.map((stone, col) => {
                  const isStar = [2, 4, 6].includes(row) && [2, 4, 6].includes(col);
                  const isLast = lastMove?.[0] === row && lastMove?.[1] === col;
                  return (
                    <button
                      className="point"
                      type="button"
                      role="gridcell"
                      key={`${row}-${col}`}
                      onClick={() => play(row, col)}
                      disabled={turn !== 1 || gameOver || stone !== 0}
                      aria-label={`${String.fromCharCode(65 + col)}${SIZE - row}${stone === 1 ? ", чёрный камень" : stone === 2 ? ", белый камень" : ", свободно"}`}
                    >
                      {isStar && stone === 0 && <span className="star" />}
                      {stone !== 0 && <span className={`stone ${stone === 1 ? "black" : "white"}`}>{isLast && <i />}</span>}
                    </button>
                  );
                }),
              )}
            </div>
          </div>
          <div className="board-actions">
            <div className="turn-status"><span className={turn === 1 ? "black-turn" : "white-turn"} />{message}</div>
            <button type="button" onClick={pass} disabled={turn !== 1 || gameOver}>Пасовать</button>
          </div>
        </div>

        <aside className="player-card player-rival">
          <div className="player-heading">
            <div className="avatar rival">白</div>
            <div><span>Хранитель эпох</span><strong>Белые · ИИ</strong></div>
          </div>
          <div className="score"><b>{whiteScore}</b><span>влияние</span></div>
          <div className="capture-row"><span>Пленные</span><b>{captures.white}</b></div>
          <div className="condition"><span className="condition-dot calm" />Спокоен</div>
        </aside>
      </section>

      <section className="quote-card" aria-live="polite">
        <span className="quote-mark">“</span>
        <blockquote>{quote.text}</blockquote>
        <div><b>{quote.author}</b><span>{quote.culture}</span></div>
      </section>

      <section className="customizer">
        <div className="section-copy">
          <span className="eyebrow">Облик игрока</span>
          <h2>Выберите свою эпоху</h2>
          <p>Скин меняет материал доски, свет, следы камней и характер поражения. Это косметика: правила остаются честными.</p>
        </div>
        <div className="skin-grid">
          {skins.map((item) => (
            <button
              type="button"
              className={`skin-card ${skin === item.id ? "active" : ""}`}
              onClick={() => setSkin(item.id)}
              key={item.id}
              style={{ "--swatch": item.color } as React.CSSProperties}
            >
              <span className="skin-swatch"><i /></span>
              <b>{item.name}</b>
              <small>{item.subtitle}</small>
            </button>
          ))}
        </div>
      </section>

      <section className="director">
        <div>
          <span className="eyebrow">Режиссёр динамики</span>
          <h2>Посмотрите, как доска переживает партию</h2>
        </div>
        <div className="pressure-switch" role="group" aria-label="Предпросмотр состояния доски">
          {(["calm", "tense", "critical"] as Pressure[]).map((level) => (
            <button
              type="button"
              key={level}
              className={pressure === level ? "active" : ""}
              onClick={() => setDemoPressure(level)}
            >
              {level === "calm" ? "Равновесие" : level === "tense" ? "Давление" : "На грани"}
            </button>
          ))}
        </div>
        <p className="director-note">При отставании появляются трещины и пепел. В критической позиции — киноварные капли и пульсирующий свет. Эффекты стилизованы, не закрывают сетку и отключаются в настройках доступности.</p>
      </section>

      <footer>
        <span>GO GAME PHILOSOPHY · ПРОТОТИП I</span>
        <span>Go 9×9 · Шахр-и Сохта — следующий режим</span>
      </footer>
    </main>
  );
}
