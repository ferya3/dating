/** Black and red, one theme. Surfaces are translucent white over black, so depth comes from light rather than from more colours. */
const colors = {
  bg: '#070405', solid: '#150D10',
  glass: 'rgba(255,255,255,0.07)', glassStrong: 'rgba(255,255,255,0.13)', line: 'rgba(255,255,255,0.14)', hair: 'rgba(255,255,255,0.08)',
  ink: '#FFF7F8', dim: '#B9A9AE',
  /** red is for text and icons on black; fill is for surfaces that carry white text. */
  red: '#FF5265', fill: '#DB1530', onRed: '#FFFFFF', redSoft: 'rgba(255,40,68,0.16)', redLine: 'rgba(255,82,101,0.45)',
};
export type Colors = typeof colors;
export const useColors = (): Colors => colors;
export const redGradient = ['#FF3A50', '#C40D28'] as const;

export const font = {
  regular: 'Vazirmatn_400Regular', medium: 'Vazirmatn_500Medium', bold: 'Vazirmatn_700Bold', black: 'Vazirmatn_900Black',
};
