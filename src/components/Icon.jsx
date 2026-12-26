import { Printer, Worm, Grid2x2, Hash, Bomb, Brain, Blocks, Heart, Shuffle, Maximize, Minimize, Pause, Play, RotateCcw, Volume2, VolumeX, Trophy, Clock, Flag, Info, ArrowLeft, ArrowUp, ArrowDown, GraduationCap, Gamepad2, Hammer, House, Compass, CircleHelp, Sun, Moon, ArrowRight, Wrench, Puzzle, Rocket, Sparkles, X, Zap, Download, Upload, Undo2, Redo2, Lock, Trash2, Copy, FolderOpen, FilePlus2, FileDown, Search, User, Star, Check, BookOpen, FolderKanban, Settings2, Palette, Bookmark, NotebookPen } from 'lucide-react';

const MAP = { Printer, Worm, Grid2x2, Hash, Bomb, Brain, Blocks, Heart, Shuffle, Maximize, Minimize, Pause, Play, RotateCcw, Volume2, VolumeX, Trophy, Clock, Flag, Info, ArrowLeft, ArrowUp, ArrowDown, GraduationCap, Gamepad2, Hammer, House, Compass, CircleHelp, Sun, Moon, ArrowRight, Wrench, Puzzle, Rocket, Sparkles, X, Zap, Download, Upload, Undo2, Redo2, Lock, Trash2, Copy, FolderOpen, FilePlus2, FileDown, Search, User, Star, Check, BookOpen, FolderKanban, Settings2, Palette, Bookmark, NotebookPen };

export default function Icon({ name, size = 20, ...rest }) {
  const C = MAP[name] || Sparkles;
  return <C size={size} aria-hidden="true" focusable="false" {...rest} />;
}
