// Metadata only (cheap to import). Game components load lazily via `load`.
// scoreType: 'high' = higher is better, 'low' = lower is better, 'record' = win/loss/draw tally.
export const DIFFS = {
  speed: [{ id: 'easy', label: 'Easy' }, { id: 'medium', label: 'Medium' }, { id: 'hard', label: 'Hard' }],
};

export const CATEGORIES = ['Action', 'Memory', 'Number and Logic', 'Strategy'];

export const GAMES = [
  {
    id: 'snake', title: 'Snake', category: 'Action', icon: 'Worm', color: 'var(--productive)', featured: true,
    blurb: 'Eat, grow, and do not hit the walls or yourself.',
    difficulties: DIFFS.speed, defaultDifficulty: 'medium', scoreType: 'high', scoreLabel: 'Score', pause: true,
    controls: [['Arrow keys / WASD', 'Steer'], ['Swipe or on-screen pad', 'Steer on touch'], ['Space / P', 'Pause or resume']],
    howTo: 'Eat food to grow and score 10 points each. The game ends if you hit a wall or your own body. Difficulty sets the speed.',
    load: () => import('./ui/SnakeGame.jsx'),
  },
  {
    id: '2048', title: '2048', category: 'Number and Logic', icon: 'Grid2x2', color: 'var(--brand)', featured: true,
    blurb: 'Slide and merge tiles to reach 2048.',
    difficulties: [{ id: 'classic', label: 'Classic 4×4' }], defaultDifficulty: 'classic', scoreType: 'high', scoreLabel: 'Score', pause: false,
    controls: [['Arrow keys / WASD', 'Slide tiles'], ['Swipe on the board', 'Slide on touch']],
    howTo: 'Slide all tiles. Two equal tiles that collide merge into one with double the value. Reach 2048 to win, then keep going for a higher score. The game ends when no move is possible.',
    load: () => import('./ui/Game2048.jsx'),
  },
  {
    id: 'tictactoe', title: 'Tic-Tac-Toe', category: 'Strategy', icon: 'Hash', color: 'var(--developers)', featured: false,
    blurb: 'Three in a row against the computer, or a friend.',
    difficulties: [{ id: 'easy', label: 'Easy' }, { id: 'medium', label: 'Medium' }, { id: 'hard', label: 'Hard (unbeatable)' }, { id: 'two', label: 'Two players' }],
    defaultDifficulty: 'medium', scoreType: 'record', scoreLabel: 'Record', pause: false,
    controls: [['Click / tap a square', 'Place your mark'], ['Keys 1–9', 'Place in that square (top-left = 1)'], ['Tab + Enter', 'Keyboard selection']],
    howTo: 'Get three of your marks in a row. You are X and move first. Hard never loses, so a draw is a good result. Two players mode alternates X and O on this device.',
    load: () => import('./ui/TicTacToe.jsx'),
  },
  {
    id: 'minesweeper', title: 'Minesweeper', category: 'Number and Logic', icon: 'Bomb', color: 'var(--bored)', featured: true,
    blurb: 'Clear the field without touching a mine.',
    difficulties: DIFFS.speed, defaultDifficulty: 'easy', scoreType: 'low', scoreLabel: 'Best time', pause: false,
    controls: [['Click / tap', 'Reveal a square'], ['Right-click / long-press / Flag mode', 'Place or remove a flag'], ['Arrow keys + Space/Enter', 'Move cursor and reveal'], ['F', 'Flag at cursor'], ['Click a satisfied number', 'Reveal its neighbours']],
    howTo: 'Numbers show how many mines touch a square. Reveal every safe square to win. Your first click is always safe. Easy 8×8 (10 mines), Medium 12×12 (24), Hard 16×16 (40).',
    load: () => import('./ui/Minesweeper.jsx'),
  },
  {
    id: 'memory', title: 'Memory Match', category: 'Memory', icon: 'Brain', color: 'var(--productive)', featured: false,
    blurb: 'Flip cards and find every matching pair.',
    difficulties: [{ id: 'easy', label: 'Easy (6 pairs)' }, { id: 'medium', label: 'Medium (8 pairs)' }, { id: 'hard', label: 'Hard (12 pairs)' }],
    defaultDifficulty: 'easy', scoreType: 'low', scoreLabel: 'Fewest moves', pause: false,
    controls: [['Click / tap a card', 'Flip it'], ['Tab + Enter/Space', 'Keyboard flip']],
    howTo: 'Flip two cards per move. Matching pairs stay face-up. Match all pairs in as few moves as you can.',
    load: () => import('./ui/MemoryMatch.jsx'),
  },
  {
    id: 'breakout', title: 'Breakout', category: 'Action', icon: 'Blocks', color: 'var(--bored)', featured: true,
    blurb: 'Bounce the ball and smash every brick.',
    difficulties: DIFFS.speed, defaultDifficulty: 'medium', scoreType: 'high', scoreLabel: 'Score', pause: true,
    controls: [['← → / A D', 'Move paddle'], ['Mouse / drag', 'Move paddle'], ['Space / tap', 'Launch ball'], ['P', 'Pause or resume']],
    howTo: 'Launch the ball and keep it in play with the paddle. Where the ball hits the paddle changes its angle. Clear all bricks to win; you have 3 lives. Difficulty sets ball speed and brick rows.',
    load: () => import('./ui/Breakout.jsx'),
  },
  {
    id: 'connect-four', title: 'Connect Four', category: 'Strategy', icon: 'Grid2x2', color: 'var(--studio)', featured: true,
    blurb: 'Line up four discs before your opponent does.',
    difficulties: [{ id: 'easy', label: 'Easy' }, { id: 'medium', label: 'Medium' }, { id: 'hard', label: 'Hard' }, { id: 'two', label: 'Two players' }],
    defaultDifficulty: 'medium', scoreType: 'record', scoreLabel: 'Record', pause: false,
    controls: [['Choose a column', 'Drop a disc'], ['Keys 1–7', 'Drop a disc in that column'], ['Tab + Enter', 'Use a column button'] ],
    howTo: 'Take turns dropping discs into the seven columns. Discs fall to the lowest open space. Connect four of your colour horizontally, vertically, or diagonally before the computer or second local player does.',
    load: () => import('./ui/ConnectFour.jsx'),
  },
  {
    id: 'sudoku', title: 'Sudoku', category: 'Number and Logic', icon: 'Grid2x2', color: 'var(--learn)', featured: true,
    blurb: 'Fill the grid so every row, column, and box has 1–9.',
    difficulties: [{ id: 'easy', label: 'Easy' }, { id: 'medium', label: 'Medium' }, { id: 'hard', label: 'Hard' }],
    defaultDifficulty: 'easy', scoreType: 'low', scoreLabel: 'Best time', pause: false,
    controls: [['Select a cell, then choose 1–9', 'Enter a digit'], ['Arrow keys', 'Move between cells'], ['Backspace / Delete', 'Clear the selected cell'], ['Tab + Enter', 'Select a cell or digit button']],
    howTo: 'Fill every row, column, and 3×3 box with the digits 1–9. Each puzzle has one solution. Incorrect entries turn red immediately. The timer stops when the solution is complete.',
    load: () => import('./ui/Sudoku.jsx'),
  },
];

export const getGame = (id) => GAMES.find((g) => g.id === id);

export function formatBest(game, value) {
  if (value == null) return '—';
  if (game.id === 'minesweeper') return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, '0')}`;
  if (game.id === 'sudoku') return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, '0')}`;
  if (game.id === 'memory') return `${value} moves`;
  return String(value);
}
