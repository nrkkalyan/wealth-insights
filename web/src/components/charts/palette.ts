// Categorical palette in the brand's blue-led style, validated with the dataviz palette checker (light mode,
// white surface): lightness band, chroma, colour-blind (worst adjacent ΔE 9.0) and normal-vision separation pass.
// Slots 2, 4 and 8 are under 3:1 contrast on white, so charts keep their legend values and the records table.
// Slots are assigned in fixed order and follow the category, never its rank, so "Equity" keeps its color everywhere.
export const SERIES = ['#2f3fd8', '#f07a3c', '#16a085', '#e0a800', '#dd5e94', '#14873a', '#7e4fd6', '#3d9ceb'];

export const STATUS = {
  good: '#0aac23',
  warning: '#fbb315',
  critical: '#dc3c3d',
} as const;

export const INK = {
  primary: '#00005e',
  secondary: '#5c5c78',
  grid: '#e8e6f0',
  surface: '#ffffff',
};
