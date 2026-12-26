import 'package:material_ui/material_ui.dart';

/// Black, gold and cream. Gold marks what matters or can be done; cream carries people's own words.
abstract final class C {
  static const black = Color(0xFF0B0A08), coal = Color(0xFF14120E), stone = Color(0xFF1F1B15), line = Color(0xFF322C22);
  static const gold = Color(0xFFD0A968), goldDeep = Color(0xFFA57F43), cream = Color(0xFFF4ECDD), ink = Color(0xFF1C1811);
  static const dim = Color(0xFFA89D8A), inkDim = Color(0xFF6B5836), alert = Color(0xFFE58A72);
  static const gild = LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [Color(0xFFECD3A0), gold, goldDeep], stops: [0, .45, 1]);
}

TextStyle display(double size, {Color color = C.cream, FontWeight weight = FontWeight.w700}) =>
    TextStyle(fontFamily: 'Markazi', fontSize: size, height: 1.3, color: color, fontWeight: weight, fontFamilyFallback: const ['Vazirmatn']);
const dimText = TextStyle(color: C.dim, fontSize: 13);

ThemeData nobleTheme() {
  OutlineInputBorder edge(Color c, [double w = 1]) => OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide(color: c, width: w));
  return ThemeData(
    brightness: Brightness.dark,
    fontFamily: 'Vazirmatn',
    scaffoldBackgroundColor: C.black,
    canvasColor: C.stone,
    colorScheme: const ColorScheme.dark(primary: C.gold, onPrimary: C.ink, secondary: C.gold, surface: C.coal, onSurface: C.cream, error: C.alert, outline: C.line),
    textTheme: const TextTheme(bodyMedium: TextStyle(fontSize: 15, height: 1.75, color: C.cream), bodyLarge: TextStyle(fontSize: 16, height: 1.6, color: C.cream)),
    dividerTheme: const DividerThemeData(color: C.line, space: 1, thickness: 1),
    inputDecorationTheme: InputDecorationTheme(
      filled: true, fillColor: C.coal, hintStyle: const TextStyle(color: C.dim), contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
      border: edge(C.line), enabledBorder: edge(C.line), focusedBorder: edge(C.gold, 1.5), errorBorder: edge(C.alert), focusedErrorBorder: edge(C.alert, 1.5), errorMaxLines: 4, helperMaxLines: 4, helperStyle: dimText,
    ),
    switchTheme: SwitchThemeData(
      thumbColor: WidgetStateProperty.resolveWith((s) => s.contains(WidgetState.selected) ? C.ink : C.dim),
      trackColor: WidgetStateProperty.resolveWith((s) => s.contains(WidgetState.selected) ? C.gold : C.stone),
      trackOutlineColor: const WidgetStatePropertyAll(C.line),
    ),
    bottomSheetTheme: const BottomSheetThemeData(backgroundColor: C.coal, shape: RoundedRectangleBorder(side: BorderSide(color: C.line), borderRadius: BorderRadius.vertical(top: Radius.circular(28)))),
  );
}
