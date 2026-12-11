import {
  Armchair,
  CircleHelp,
  Construction,
  Droplets,
  Lamp,
  Recycle,
  Trash2,
  TreeDeciduous,
  type LucideIcon,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  "trash-2": Trash2,
  "tree-deciduous": TreeDeciduous,
  droplets: Droplets,
  lamp: Lamp,
  recycle: Recycle,
  armchair: Armchair,
  construction: Construction,
  "circle-help": CircleHelp,
};

export function CategoryIcon({ name, size = 22, className }: { name?: string; size?: number; className?: string }) {
  const I = (name && ICONS[name]) || CircleHelp;
  return <I size={size} strokeWidth={2} className={className} aria-hidden />;
}
