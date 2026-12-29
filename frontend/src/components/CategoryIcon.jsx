import {
  Briefcase,
  Building2,
  Car,
  Coffee,
  CreditCard,
  Film,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  Laptop,
  MoreHorizontal,
  Music,
  Plane,
  PlusCircle,
  Receipt,
  Repeat,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Tag,
  TrendingUp,
  Utensils,
  Wallet,
  Zap,
} from "lucide-react";

const ICON_MAP = {
  utensils: Utensils,
  car: Car,
  "shopping-bag": ShoppingBag,
  film: Film,
  "heart-pulse": HeartPulse,
  "graduation-cap": GraduationCap,
  receipt: Receipt,
  home: Home,
  plane: Plane,
  "more-horizontal": MoreHorizontal,
  briefcase: Briefcase,
  laptop: Laptop,
  "building-2": Building2,
  "trending-up": TrendingUp,
  gift: Gift,
  "plus-circle": PlusCircle,
  coffee: Coffee,
  "credit-card": CreditCard,
  music: Music,
  repeat: Repeat,
  "shield-check": ShieldCheck,
  smartphone: Smartphone,
  sparkles: Sparkles,
  wallet: Wallet,
  zap: Zap,
  tag: Tag,
};

export const AVAILABLE_ICONS = [
  "tag",
  "utensils",
  "coffee",
  "car",
  "shopping-bag",
  "film",
  "music",
  "heart-pulse",
  "graduation-cap",
  "receipt",
  "home",
  "plane",
  "zap",
  "smartphone",
  "repeat",
  "credit-card",
  "briefcase",
  "laptop",
  "building-2",
  "trending-up",
  "gift",
  "wallet",
  "shield-check",
  "sparkles",
];

export const AVAILABLE_COLORS = [
  "#6366F1",
  "#2563EB",
  "#8B5CF6",
  "#EC4899",
  "#EF4444",
  "#F97316",
  "#F59E0B",
  "#10B981",
  "#14B8A6",
  "#06B6D4",
  "#64748B",
];

export function CategoryIcon({ name, className = "h-4 w-4", color }) {
  const IconComponent = ICON_MAP[name] || Tag;
  return <IconComponent className={className} style={color ? { color } : undefined} />;
}

export function CategoryBadge({ category, size = "md" }) {
  const bgColor = category?.color || "#6366F1";
  const boxClass = size === "sm" ? "h-8 w-8 rounded-lg" : "h-10 w-10 rounded-xl";
  const iconClass = size === "sm" ? "h-4 w-4" : "h-5 w-5";

  return (
    <div
      className={`${boxClass} flex items-center justify-center shrink-0`}
      style={{ backgroundColor: `${bgColor}1A` }}
    >
      <CategoryIcon name={category?.icon} className={iconClass} color={bgColor} />
    </div>
  );
}
