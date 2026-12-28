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
  SlidersHorizontal,
  Sun,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
  X,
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
  SlidersHorizontal,
  Sun,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
  X
};

export function renderLucideIcons() {
  createIcons({ icons: WODROLL_ICONS });
}

export const lucide = {
  createIcons: renderLucideIcons
};
