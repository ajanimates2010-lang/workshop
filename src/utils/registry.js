// Single source of truth for what exists. `available: false` items are shown
// honestly as "Coming soon" and are never rendered as working links.
export const ZONES = [
  {
    id: 'productive',
    name: 'Productive Zone',
    path: '/productive',
    icon: 'GraduationCap',
    tagline: 'Learn, practise, and teach.',
    blurb: 'Quizzes in Physics, Chemistry, Mathematics and Biology, plus printable worksheets for teachers.',
    milestone: 3,
    planned: [
      'Verified local question bank (4 subjects)',
      'Quiz builder with topic, difficulty and format filters',
      'Practice mode with explanations and mistake review',
      'Timed challenge mode',
      'Teacher worksheets and answer keys (print / PDF)',
      'Local progress and weak-topic tracking',
    ],
  },
  {
    id: 'bored',
    name: 'Bored Zone',
    path: '/bored',
    icon: 'Gamepad2',
    tagline: 'Play quick browser games.',
    blurb: 'A small offline arcade: no installs, no ads, no accounts.',
    milestone: 2,
    planned: [],
  },
  {
    id: 'developers',
    name: 'Developers Zone',
    path: '/developers',
    icon: 'Hammer',
    tagline: 'Create, customize, and remix games.',
    blurb: 'Start from a template, tweak it, save projects in your browser and export a ZIP that runs offline.',
    milestone: 4,
    planned: [
      'Five playable templates: Platformer, Endless Runner, Top-Down Adventure, Space Shooter, Puzzle',
      'Customization, live preview, undo / redo, autosave',
      'Project dashboard, ZIP export and licence choices',
      'Component library and remixing (milestone 6)',
    ],
  },
];

export const NAV = [
  { label: 'Learn', path: '/learn', icon: 'BookOpen', zone: 'learn' },
  { label: 'Arcade', path: '/arcade', icon: 'Gamepad2', zone: 'arcade' },
  { label: 'Studio', path: '/studio', icon: 'Hammer', zone: 'studio' },
  { label: 'Workspace', path: '/workspace', icon: 'FolderKanban', zone: 'workspace' },
  { label: 'Settings', path: '/settings', icon: 'Settings2', zone: 'settings' },
];

export const DESTINATIONS = [
  { id: 'learn', name: 'Learn', path: '/learn', icon: 'BookOpen', tagline: 'Build knowledge, one topic at a time.', blurb: 'Practise with quizzes, review your progress, and explore the learning tools available today.' },
  { id: 'arcade', name: 'Arcade', path: '/arcade', icon: 'Gamepad2', tagline: 'Take a focused game break.', blurb: 'Play eight working browser games, track local records, and explore remixable examples.' },
  { id: 'studio', name: 'Studio', path: '/studio', icon: 'Hammer', tagline: 'Make and test your own games.', blurb: 'Start with a playable template, customize it, save your project, and export an offline game.' },
  { id: 'workspace', name: 'Workspace', path: '/workspace', icon: 'FolderKanban', tagline: 'Keep your work close at hand.', blurb: 'Open projects, return to recent activity, and review your local learning and game progress.' },
  { id: 'settings', name: 'Settings', path: '/settings', icon: 'Settings2', tagline: 'Shape your workshop.', blurb: 'Set the theme, accent, background, type style, and interface density for this browser.' },
];

// Planned content shown on the homepage. Nothing here is clickable until built.
export const SUBJECTS = [
  { id: 'physics', title: 'Physics', available: false },
  { id: 'chemistry', title: 'Chemistry', available: false },
  { id: 'maths', title: 'Mathematics', available: false },
  { id: 'biology', title: 'Biology', available: false },
];

export const TEMPLATES = [
  { id: 'platformer', title: 'Platformer', available: true },
  { id: 'runner', title: 'Endless Runner', available: true },
  { id: 'topdown', title: 'Top-Down Adventure', available: true },
  { id: 'shooter', title: 'Space Shooter', available: true },
  { id: 'puzzle', title: 'Puzzle Game', available: true },
];
