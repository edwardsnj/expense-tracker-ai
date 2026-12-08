import type { Category } from "./types";

interface CategoryStyle {
  /** Validated categorical palette, assigned in fixed slot order. */
  color: string;
  icon: string;
}

export const CATEGORY_STYLES: Record<Category, CategoryStyle> = {
  Food: { color: "#257de0", icon: "🍽️" },
  Transportation: { color: "#f47230", icon: "🚗" },
  Entertainment: { color: "#00b894", icon: "🎬" },
  Shopping: { color: "#f2a600", icon: "🛍️" },
  Bills: { color: "#ee7fac", icon: "🧾" },
  Other: { color: "#008a17", icon: "📦" },
};
