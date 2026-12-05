// Validated categorical palette (light mode). Slots are assigned in fixed order and follow the
// category, never its rank, so "Equity" keeps the same color everywhere.
export const SERIES = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];

export const STATUS = {
  good: '#0aac23',
  warning: '#fbb315',
  critical: '#dc3c3d',
} as const;

export const INK = {
  primary: '#191919',
  secondary: '#666666',
  grid: '#ececec',
  surface: '#ffffff',
};
