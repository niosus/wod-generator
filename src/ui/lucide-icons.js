import {
  ArrowDown,
  ArrowLeft,
  ArrowLeftRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronsUpDown,
  Copy,
  GitMerge,
  Heart,
  Link,
  Maximize2,
  Minimize2,
  Minus,
  Moon,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Repeat,
  RotateCcw,
  Share2,
  SlidersHorizontal,
  Sun,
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
  ChevronUp,
  ChevronsUpDown,
  Copy,
  GitMerge,
  Heart,
  Link,
  Maximize2,
  Minimize2,
  Minus,
  Moon,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Repeat,
  RotateCcw,
  Share2,
  SlidersHorizontal,
  Sun,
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
