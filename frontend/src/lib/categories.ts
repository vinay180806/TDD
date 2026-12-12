import type { Category } from '../api/types';

/** Visual identity per category: badge colours, a card gradient and an emoji glyph. */
export const CATEGORY_STYLES: Record<Category, { badge: string; gradient: string; icon: string }> = {
  concert: { badge: 'bg-fuchsia-100 text-fuchsia-700', gradient: 'from-fuchsia-500 to-purple-600', icon: '🎵' },
  conference: { badge: 'bg-sky-100 text-sky-700', gradient: 'from-sky-500 to-indigo-600', icon: '🎤' },
  sports: { badge: 'bg-emerald-100 text-emerald-700', gradient: 'from-emerald-500 to-teal-600', icon: '🏟️' },
  theatre: { badge: 'bg-amber-100 text-amber-800', gradient: 'from-amber-500 to-rose-600', icon: '🎭' },
  comedy: { badge: 'bg-yellow-100 text-yellow-800', gradient: 'from-yellow-400 to-orange-500', icon: '😂' },
  festival: { badge: 'bg-rose-100 text-rose-700', gradient: 'from-rose-500 to-pink-600', icon: '🎉' },
  other: { badge: 'bg-slate-100 text-slate-700', gradient: 'from-slate-500 to-slate-700', icon: '✨' },
};

export const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
