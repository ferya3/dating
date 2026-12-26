import { useColorScheme } from 'react-native';

/** Pomegranate: rind red to act, turquoise for trust and safety, tinted neutrals for everything else. */
const light = {
  bg: '#F8F4F6', card: '#FFFFFF', sunk: '#F0E8EC', ink: '#25121C', dim: '#73606A', line: '#E5DAE0',
  red: '#A3123F', onRed: '#FFFFFF', redSoft: '#FBE3EA', teal: '#0B6E72', tealSoft: '#DBF0EF', warn: '#8A4B00', warnSoft: '#FCEBD3',
};
const dark: typeof light = {
  bg: '#170D12', card: '#24161D', sunk: '#31202A', ink: '#F7EDF2', dim: '#BCA4AF', line: '#402C36',
  red: '#F07A9B', onRed: '#2B0713', redSoft: '#48192A', teal: '#62CBC9', tealSoft: '#143B3C', warn: '#F2B566', warnSoft: '#452F14',
};
export type Colors = typeof light;
export const useColors = (): Colors => (useColorScheme() === 'dark' ? dark : light);

export const font = {
  regular: 'Vazirmatn_400Regular', medium: 'Vazirmatn_500Medium', bold: 'Vazirmatn_700Bold', black: 'Vazirmatn_900Black',
};
