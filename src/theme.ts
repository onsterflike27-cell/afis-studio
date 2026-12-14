/** Uygulama teması — koyu, yaratıcı araç estetiği */

export const colors = {
  bg: '#12101E',
  bgElevated: '#1C1930',
  bgPanel: '#221E3A',
  border: '#322C52',
  text: '#F4F2FF',
  textDim: '#A79FD1',
  accent: '#FF4D8D',
  accentAlt: '#7C5CFF',
  success: '#3DDC97',
  warning: '#FFB454',
  danger: '#FF5C5C',
  canvas: '#0B0A14',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

export const radii = {
  sm: 8,
  md: 12,
  lg: 20,
  pill: 999,
};

export const fontSizes = {
  xs: 11,
  sm: 13,
  md: 15,
  lg: 18,
  xl: 22,
};

/** Hızlı renk paleti (fırça/panel seçimleri) */
export const swatches = [
  '#FFFFFF', '#0B0A14', '#FF4D8D', '#FF7A45', '#FFD166',
  '#3DDC97', '#4CC9F0', '#7C5CFF', '#B388FF', '#F72585',
  '#8E44AD', '#16A085', '#E74C3C', '#2980B9', '#F39C12',
];

export const gradientPresets: { name: string; colors: string[] }[] = [
  { name: 'Gün Batımı', colors: ['#FF7A45', '#FF4D8D'] },
  { name: 'Mor Sis', colors: ['#7C5CFF', '#4CC9F0'] },
  { name: 'Orman', colors: ['#11998E', '#3DDC97'] },
  { name: 'Gece', colors: ['#0F2027', '#2C5364'] },
  { name: 'Altın', colors: ['#F7971E', '#FFD200'] },
];
