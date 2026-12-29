import {
  ArrowDown,
  ArrowLeft,
  ArrowLeftRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  Copy,
  GitMerge,
  Heart,
  Link,
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  Play,
  RefreshCw,
  Repeat,
  RotateCcw,
  Share2,
  Sun,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
  createIcons
} from 'lucide';

const WODROLL_ICONS = {
  ArrowDown,
  ArrowLeft,
  ArrowLeftRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  Copy,
  GitMerge,
  Heart,
  Link,
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  Play,
  RefreshCw,
  Repeat,
  RotateCcw,
  Share2,
  Sun,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap
};

export function renderLucideIcons() {
  createIcons({ icons: WODROLL_ICONS });
}

export const lucide = {
  createIcons: renderLucideIcons
};
