"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type Stone = 0 | 1 | 2;
type Coord = [number, number];
type Pressure = "calm" | "tense" | "critical";
type BoardSize = 9 | 13 | 19;
type Format = "ai" | "local";
type ThemeId = "china" | "egypt" | "assyria" | "greece" | "persia";

const themes: Array<{ id: ThemeId; name: string; subtitle: string; symbol: string; position: string }> = [
  { id: "china", name: "Китай", subtitle: "Туман, тушь и киноварь", symbol: "山", position: "0%" },
  { id: "egypt", name: "Египет", subtitle: "Песок, лазурь и солнечное золото", symbol: "𓂀", position: "25%" },
  { id: "assyria", name: "Ассирия", subtitle: "Базальт, клинопись и царская бронза", symbol: "𒀭", position: "50%" },
  { id: "greece", name: "Греция", subtitle: "Мрамор, олива и лунный свет", symbol: "Ω", position: "75%" },
  { id: "persia", name: "Персия", subtitle: "Лазурные своды и огонь дворца", symbol: "𐎧", position: "100%" },
];

const themeScales: Record<ThemeId, number[]> = {
  china: [220, 247, 294, 330, 392],
  egypt: [196, 233, 262, 311, 349],
  assyria: [174, 207, 233, 277, 311],
  greece: [220, 247, 277, 330, 370],
  persia: [196, 233, 262, 294, 349],
};

const boardVariants = [
  { size: 9 as BoardSize, name: "Сад камней", tempo: "5–10 минут", description: "Быстрая схватка и ясные формы" },
  { size: 13 as BoardSize, name: "Путь стратега", tempo: "15–30 минут", description: "Баланс тактики и территории" },
  { size: 19 as BoardSize, name: "Небо и земля", tempo: "45–90 минут", description: "Классическая глубина Go" },
];

const quotes = {
  opening: { text: "Великое начинается с малого.", author: "Лао-цзы · Дао дэ цзин, 64", culture: "Древний Китай" },
  capture: { text: "Лучшая победа — покорить противника без сражения.", author: "Сунь-цзы · Искусство войны, III", culture: "Древний Китай" },
  sacrifice: { text: "Тебе принадлежит действие, но не его плоды.", author: "Бхагавад-гита, 2:47", culture: "Древняя Индия" },
  danger: { text: "Мы чаще страдаем в воображении, чем в действительности.", author: "Сенека · Нравственные письма, 13", culture: "Древний Рим" },
  comeback: { text: "То, что преграждает путь, само становится путём.", author: "Марк Аврелий · Размышления, V.20", culture: "Древний Рим" },
  end: { text: "Характер человека — его судьба.", author: "Гераклит · фрагмент B119", culture: "Древняя Греция" },
};

const skins = [
  { id: "jade", name: "Нефритовый мудрец", subtitle: "Туман, нефрит и тихая вода", color: "#74bfa5" },
  { id: "bronze", name: "Бронзовый стратег", subtitle: "Патина, золото и жар похода", color: "#d19a57" },
  { id: "crimson", name: "Алый легион", subtitle: "Киноварь, сталь и знамёна", color: "#d85d55" },
];

function createBoard(size: number): Stone[][] { return Array.from({ length: size }, () => Array<Stone>(size).fill(0)); }
function serialize(board: Stone[][]) { return board.flat().join(""); }
function opponent(color: Stone): Stone { return color === 1 ? 2 : 1; }
function neighbors(board: Stone[][], row: number, col: number): Coord[] {
  const size = board.length;
  return [[row - 1, col], [row + 1, col], [row, col - 1], [row, col + 1]].filter(([r, c]) => r >= 0 && r < size && c >= 0 && c < size) as Coord[];
}
function groupAt(board: Stone[][], row: number, col: number) {
  const color = board[row][col];
  const group: Coord[] = [], liberties = new Set<string>(), seen = new Set<string>(), stack: Coord[] = [[row, col]];
  while (stack.length) {
    const [r, c] = stack.pop()!;
    const key = `${r}:${c}`;
    if (seen.has(key)) continue;
    seen.add(key); group.push([r, c]);
    for (const [nr, nc] of neighbors(board, r, c)) {
      if (board[nr][nc] === 0) liberties.add(`${nr}:${nc}`);
      if (board[nr][nc] === color && !seen.has(`${nr}:${nc}`)) stack.push([nr, nc]);
    }
  }
  return { group, liberties };
}
function attemptMove(source: Stone[][], row: number, col: number, color: Stone, history: string[]) {
  if (color === 0 || source[row][col] !== 0) return null;
  const board = source.map((line) => [...line]);
  board[row][col] = color;
  let captured = 0;
  for (const [nr, nc] of neighbors(board, row, col)) {
    if (board[nr][nc] !== opponent(color)) continue;
    const enemy = groupAt(board, nr, nc);
    if (enemy.liberties.size === 0) {
      captured += enemy.group.length;
      enemy.group.forEach(([r, c]) => (board[r][c] = 0));
    }
  }
  if (groupAt(board, row, col).liberties.size === 0) return null;
  const key = serialize(board);
  if (history.length > 1 && history[history.length - 2] === key) return null;
  return { board, captured, key };
}
function stoneCounts(board: Stone[][]) {
  return board.flat().reduce((score, stone) => ({ black: score.black + Number(stone === 1), white: score.white + Number(stone === 2) }), { black: 0, white: 0 });
}
function areaScore(board: Stone[][]) {
  const score = stoneCounts(board), seen = new Set<string>();
  for (let row = 0; row < board.length; row++) for (let col = 0; col < board.length; col++) {
    const first = `${row}:${col}`;
    if (board[row][col] !== 0 || seen.has(first)) continue;
    const region: Coord[] = [], borders = new Set<Stone>(), stack: Coord[] = [[row, col]];
    while (stack.length) {
      const [r, c] = stack.pop()!, key = `${r}:${c}`;
      if (seen.has(key)) continue;
      seen.add(key); region.push([r, c]);
      for (const [nr, nc] of neighbors(board, r, c)) {
        if (board[nr][nc] === 0 && !seen.has(`${nr}:${nc}`)) stack.push([nr, nc]);
        if (board[nr][nc] !== 0) borders.add(board[nr][nc]);
      }
    }
    if (borders.size === 1) borders.has(1) ? (score.black += region.length) : (score.white += region.length);
  }
  return { black: score.black, white: score.white + 6.5 };
}
function chooseAiMove(board: Stone[][], history: string[]) {
  const size = board.length, candidates: Array<{ row: number; col: number; score: number }> = [];
  for (let row = 0; row < size; row++) for (let col = 0; col < size; col++) {
    const result = attemptMove(board, row, col, 2, history);
    if (!result) continue;
    const middle = (size - 1) / 2;
    candidates.push({ row, col, score: result.captured * 30 + size - Math.abs(row - middle) - Math.abs(col - middle) + neighbors(board, row, col).filter(([r, c]) => board[r][c] !== 0).length * 2 + Math.random() * 5 });
  }
  return candidates.sort((a, b) => b.score - a.score)[0] ?? null;
}

export default function Home() {
  const [size, setSize] = useState<BoardSize>(9), [format, setFormat] = useState<Format>("ai"), [menuOpen, setMenuOpen] = useState(true);
  const [board, setBoard] = useState<Stone[][]>(() => createBoard(9)), [history, setHistory] = useState<string[]>(() => [serialize(createBoard(9))]);
  const [turn, setTurn] = useState<Stone>(1), [captures, setCaptures] = useState({ black: 0, white: 0 }), [passes, setPasses] = useState(0), [gameOver, setGameOver] = useState(false), [lastMove, setLastMove] = useState<Coord | null>(null);
  const [message, setMessage] = useState("Ваш ход. Чёрные начинают."), [quote, setQuote] = useState(quotes.opening), [skin, setSkin] = useState("bronze"), [demoPressure, setDemoPressure] = useState<Pressure | null>(null);
  const [theme, setTheme] = useState<ThemeId>("china"), [musicOn, setMusicOn] = useState(false);
  const audioRef = useRef<{ context: AudioContext; timer: number } | null>(null);
  const themeRef = useRef<ThemeId>(theme);
  themeRef.current = theme;
  const counts = useMemo(() => stoneCounts(board), [board]);
  const currentBlack = counts.black + captures.black * 2, currentWhite = counts.white + captures.white * 2 + 3.5;
  const deficit = currentWhite - currentBlack, pressure: Pressure = demoPressure ?? (deficit > 8 ? "critical" : deficit > 3 ? "tense" : "calm");
  const playerName = format === "ai" ? "Хранитель эпох" : "Игрок 2";

  function finishGame() {
    const final = areaScore(board), blackWins = final.black > final.white;
    setGameOver(true); setQuote(quotes.end);
    setMessage(`Партия окончена. ${blackWins ? "Победа чёрных" : "Победа белых"}: ${final.black} : ${final.white}.`);
  }
  function restart(nextSize: BoardSize = size, nextFormat: Format = format) {
    const empty = createBoard(nextSize);
    setSize(nextSize); setFormat(nextFormat); setBoard(empty); setHistory([serialize(empty)]); setTurn(1); setCaptures({ black: 0, white: 0 }); setPasses(0); setGameOver(false); setLastMove(null); setMessage("Ваш ход. Чёрные начинают."); setQuote(quotes.opening); setDemoPressure(null);
  }
  useEffect(() => {
    if (format !== "ai" || turn !== 2 || gameOver) return;
    const timer = window.setTimeout(() => {
      if (passes === 1) { finishGame(); return; }
      const move = chooseAiMove(board, history);
      if (!move) { setPasses((value) => value + 1); setTurn(1); setMessage("Соперник пасует. Ваш ход."); return; }
      const result = attemptMove(board, move.row, move.col, 2, history)!;
      setBoard(result.board); setHistory((items) => [...items, result.key]); setLastMove([move.row, move.col]); setCaptures((score) => ({ ...score, white: score.white + result.captured })); setPasses(0); setTurn(1);
      if (result.captured) { setQuote(quotes.danger); setMessage(`Соперник захватил камней: ${result.captured}. Ответьте точно.`); } else setMessage("Ваш ход. Ищите слабость в форме соперника.");
    }, 620);
    return () => window.clearTimeout(timer);
  }, [board, format, gameOver, history, passes, turn]);
  useEffect(() => { if (pressure === "critical" && !gameOver) setQuote(quotes.comeback); }, [pressure, gameOver]);
  useEffect(() => () => {
    if (audioRef.current) {
      window.clearInterval(audioRef.current.timer);
      void audioRef.current.context.close();
    }
  }, []);

  function playAmbientNote(context: AudioContext, destination: AudioNode) {
    const scale = themeScales[themeRef.current];
    const frequency = scale[Math.floor(Math.random() * scale.length)] / (Math.random() > .76 ? 2 : 1);
    const now = context.currentTime;
    const gain = context.createGain();
    const filter = context.createBiquadFilter();
    const oscillator = context.createOscillator();
    oscillator.type = themeRef.current === "china" ? "triangle" : themeRef.current === "egypt" ? "sine" : "sawtooth";
    oscillator.frequency.setValueAtTime(frequency, now);
    oscillator.detune.setValueAtTime((Math.random() - .5) * 8, now);
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(themeRef.current === "assyria" ? 520 : 780, now);
    gain.gain.setValueAtTime(.0001, now);
    gain.gain.exponentialRampToValueAtTime(.035, now + .18);
    gain.gain.exponentialRampToValueAtTime(.0001, now + 3.8);
    oscillator.connect(filter).connect(gain).connect(destination);
    oscillator.start(now);
    oscillator.stop(now + 4);
  }

  function toggleMusic() {
    if (audioRef.current) {
      window.clearInterval(audioRef.current.timer);
      void audioRef.current.context.close();
      audioRef.current = null;
      setMusicOn(false);
      return;
    }
    const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const context = new AudioContextClass();
    const master = context.createGain();
    master.gain.value = .42;
    master.connect(context.destination);
    playAmbientNote(context, master);
    const timer = window.setInterval(() => playAmbientNote(context, master), 2100);
    audioRef.current = { context, timer };
    setMusicOn(true);
  }

  function play(row: number, col: number) {
    if (gameOver || (format === "ai" && turn === 2)) return;
    const result = attemptMove(board, row, col, turn, history);
    if (!result) { setMessage("Этот ход запрещён: занято, самоубийство или повтор позиции ко."); return; }
    setBoard(result.board); setHistory((items) => [...items, result.key]); setLastMove([row, col]); setCaptures((score) => turn === 1 ? { ...score, black: score.black + result.captured } : { ...score, white: score.white + result.captured }); setPasses(0); setTurn(opponent(turn));
    if (result.captured) { setQuote(quotes.capture); setMessage(`${turn === 1 ? "Чёрные" : "Белые"} захватывают камней: ${result.captured}.`); }
    else setMessage(format === "ai" ? "Соперник размышляет…" : `Ход ${turn === 1 ? "белых" : "чёрных"}.`);
  }
  function pass() {
    if (gameOver || (format === "ai" && turn === 2)) return;
    if (passes === 1) { finishGame(); return; }
    setPasses(1); setTurn(opponent(turn)); setQuote(quotes.sacrifice); setMessage(format === "ai" ? "Вы пасуете. Хранитель размышляет…" : `${turn === 1 ? "Чёрные" : "Белые"} пасуют. Второй пас завершит партию.`);
  }
  const stars = size === 9 ? [2, 4, 6] : size === 13 ? [3, 6, 9] : [3, 9, 15];

  const activeTheme = themes.find((item) => item.id === theme)!;

  return <main className="game" data-skin={skin} data-theme={theme} data-pressure={pressure} data-size={size}>
    <div className="theme-backdrop" style={{ backgroundImage: 'url("civilizations-atlas.png")', backgroundPosition: `${activeTheme.position} center` }} aria-hidden="true" />
    <div className="ambient" aria-hidden="true" />
    <header className="topbar"><a className="brand" href="#top" aria-label="GoGame Philosophy — главная"><span className="brand-mark">碁</span><span><b>GoGame</b><small>PHILOSOPHY</small></span></a><div className="mode-pill"><span /> {format === "ai" ? "Против Хранителя" : "Локальная партия"} · {size}×{size}</div><div className="topbar-actions"><button className={`music-button ${musicOn ? "active" : ""}`} type="button" onClick={toggleMusic} aria-pressed={musicOn} aria-label={musicOn ? "Выключить музыку" : "Включить музыку"}><i aria-hidden="true">{musicOn ? "♫" : "♪"}</i><span>{musicOn ? "Музыка звучит" : "Музыка"}</span></button><button className="quiet-button" type="button" onClick={() => setMenuOpen(true)}>Меню</button></div></header>
    <section className="quote-top" aria-live="polite"><span>Слово эпохи</span><blockquote>«{quote.text}»</blockquote><small>{quote.author} · {quote.culture}</small></section>
    <section className="hero" id="top"><div className="eyebrow">Игра как зеркало выбора</div><h1>Каждый камень<br /><em>оставляет след.</em></h1><p>Выберите формат партии, размер доски и вступите в тихую стратегическую дуэль.</p></section>
    <section className="field-selector" aria-label="Выбор размера доски">{boardVariants.map((variant) => <button type="button" key={variant.size} className={size === variant.size ? "active" : ""} onClick={() => restart(variant.size)}><span className="field-size">{variant.size}×{variant.size}</span><span><b>{variant.name}</b><small>{variant.description}</small></span><em>{variant.tempo}</em></button>)}</section>
    <section className="arena" aria-label="Игровая арена">
      <aside className="player-card player-you"><div className="player-heading"><div className="avatar">黒</div><div><span>{format === "ai" ? "Вы играете" : "Игрок 1"}</span><strong>Чёрные</strong></div></div><div className="score"><b>{currentBlack}</b><span>влияние</span></div><div className="capture-row"><span>Пленные</span><b>{captures.black}</b></div><div className="condition"><span className={`condition-dot ${pressure}`} />{pressure === "calm" ? "Равновесие" : pressure === "tense" ? "Под давлением" : "На грани"}</div></aside>
      <div className="board-column"><div className="board-stage"><div className="cracks" aria-hidden="true"><i className="crack c1" /><i className="crack c2" /><i className="crack c3" /></div><div className="blood" aria-hidden="true"><i className="drop d1" /><i className="drop d2" /><i className="drop d3" /><i className="drop d4" /></div><div className="board" role="grid" aria-label={`Доска Go ${size} на ${size}`} style={{ "--board-size": size } as React.CSSProperties}>{board.map((line, row) => line.map((stone, col) => { const isLast = lastMove?.[0] === row && lastMove?.[1] === col; return <button className="point" type="button" role="gridcell" key={`${row}-${col}`} onClick={() => play(row, col)} disabled={gameOver || (format === "ai" && turn === 2) || stone !== 0} aria-label={`${String.fromCharCode(65 + col)}${size - row}${stone === 1 ? ", чёрный камень" : stone === 2 ? ", белый камень" : ", свободно"}`}>{stars.includes(row) && stars.includes(col) && stone === 0 && <span className="star" />}{stone !== 0 && <span className={`stone ${stone === 1 ? "black" : "white"}`}>{isLast && <i />}</span>}</button>; }))}</div></div><div className="board-actions"><div className="turn-status"><span className={turn === 1 ? "black-turn" : "white-turn"} />{message}</div><button type="button" onClick={pass} disabled={gameOver || (format === "ai" && turn === 2)}>Пасовать</button></div></div>
      <aside className="player-card player-rival"><div className="player-heading"><div className="avatar rival">白</div><div><span>{format === "ai" ? "Хранитель эпох" : "Игрок 2"}</span><strong>Белые {format === "ai" && "· ИИ"}</strong></div></div><div className="score"><b>{currentWhite}</b><span>влияние</span></div><div className="capture-row"><span>Пленные</span><b>{captures.white}</b></div><div className="condition"><span className="condition-dot calm" />{playerName}</div></aside>
    </section>
    <section className="rules-note"><b>Правила прототипа</b><span>Захват, самоубийство и правило ко проверяются на каждом ходу. Партия заканчивается после двух пасов подряд; итог считается по площади с коми 6,5. Удаление «мёртвых» групп пока не добавлено.</span></section>
    <section className="theme-picker"><div className="section-copy"><span className="eyebrow">Мир вокруг доски</span><h2>Выберите цивилизацию</h2><p>Фон, свет, орнамент и музыкальный лад меняются вместе. Правила Go остаются одинаковыми.</p></div><div className="theme-grid">{themes.map((item) => <button type="button" className={`theme-card ${theme === item.id ? "active" : ""}`} onClick={() => setTheme(item.id)} key={item.id}><span className="theme-symbol">{item.symbol}</span><span><b>{item.name}</b><small>{item.subtitle}</small></span></button>)}</div></section>
    <section className="customizer"><div className="section-copy"><span className="eyebrow">Материал доски</span><h2>Выберите свой артефакт</h2><p>Скин меняет материал доски, свет и характер драматических эффектов, не затрагивая правила.</p></div><div className="skin-grid">{skins.map((item) => <button type="button" className={`skin-card ${skin === item.id ? "active" : ""}`} onClick={() => setSkin(item.id)} key={item.id} style={{ "--swatch": item.color } as React.CSSProperties}><span className="skin-swatch"><i /></span><b>{item.name}</b><small>{item.subtitle}</small></button>)}</div></section>
    <section className="director"><div><span className="eyebrow">Режиссёр динамики</span><h2>Доска переживает партию</h2></div><div className="pressure-switch" role="group" aria-label="Предпросмотр состояния доски">{(["calm", "tense", "critical"] as Pressure[]).map((level) => <button type="button" key={level} className={pressure === level ? "active" : ""} onClick={() => setDemoPressure(level)}>{level === "calm" ? "Равновесие" : level === "tense" ? "Давление" : "На грани"}</button>)}</div><p className="director-note">При отставании проявляются трещины. В критической позиции — стилизованные киноварные капли и пульсирующий свет; они не закрывают доску и отключаются системным режимом снижения движения.</p></section>
    <footer><span>GO GAME PHILOSOPHY · ПРОТОТИП I</span><span>Go 9×9 · 13×13 · 19×19 · Шахр-и Сохта — следующий режим</span></footer>
    {menuOpen && <div className="menu-backdrop" role="dialog" aria-modal="true" aria-label="Главное меню"><section className="game-menu"><button className="menu-close" type="button" onClick={() => setMenuOpen(false)} aria-label="Закрыть меню">×</button><span className="eyebrow">Главное меню</span><h2>Выберите путь</h2><div className="menu-group"><span>Игра</span><div className="menu-options"><button type="button" className="selected"><b>Go</b><small>Стратегия камней и территории</small></button><button type="button" disabled><b>Шахр-и Сохта</b><small>Скоро: археологическая стратегия</small></button></div></div><div className="menu-group"><span>Формат</span><div className="menu-options"><button type="button" className={format === "ai" ? "selected" : ""} onClick={() => setFormat("ai")}><b>Против Хранителя</b><small>Быстрая партия против ИИ</small></button><button type="button" className={format === "local" ? "selected" : ""} onClick={() => setFormat("local")}><b>Локальная партия</b><small>Два игрока за одним экраном</small></button><button type="button" disabled><b>Онлайн-мультиплеер</b><small>Скоро в Telegram-боте</small></button></div></div><div className="menu-group"><span>Доска</span><div className="size-options">{boardVariants.map((item) => <button key={item.size} type="button" className={size === item.size ? "selected" : ""} onClick={() => setSize(item.size)}>{item.size}×{item.size}<small>{item.tempo}</small></button>)}</div></div><div className="menu-group"><span>Фон цивилизации</span><div className="theme-menu">{themes.map((item) => <button type="button" key={item.id} className={theme === item.id ? "selected" : ""} onClick={() => setTheme(item.id)}><i>{item.symbol}</i>{item.name}</button>)}</div></div><button className="start-game" type="button" onClick={() => { restart(size, format); setMenuOpen(false); }}>Начать партию</button></section></div>}
  </main>;
}
