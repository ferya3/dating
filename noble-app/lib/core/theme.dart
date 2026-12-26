import 'package:material_ui/material_ui.dart';

/// Black, grey and one red. Red fills what is chosen or can be done; amber only marks what is new or verified.
abstract final class C {
  static const black = Color(0xFF070707), page = Color(0xFF111112), coal = Color(0xFF1E1E1F), stone = Color(0xFF363637), line = Color(0xFF2E2E30);
  static const accent = Color(0xFFF0584D), red = Color(0xFFA11C16), amber = Color(0xFFE8B93C), cream = Color(0xFFF7F5F4);
  static const onFill = Color(0xFFFFFFFF), onFillDim = Color(0xFFF0C9C6), dim = Color(0xFFA6A4A4), alert = Color(0xFFFF9A8F);
  static const fill = LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [Color(0xFFB3231B), Color(0xFF8E1712)]);
  static const backdrop = LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [Color(0xFF0B0B0B), black]);
}

/// Titles. Sizes are given for the old, smaller-looking display face, hence the factor.
TextStyle display(double size, {Color color = C.cream, FontWeight weight = FontWeight.w700}) =>
    TextStyle(fontFamily: 'Vazirmatn', fontSize: size * .74, height: 1.6, color: color, fontWeight: weight);
const dimText = TextStyle(color: C.dim, fontSize: 13);

ThemeData nobleTheme() {
  OutlineInputBorder edge(Color c, [double w = 1]) => OutlineInputBorder(borderRadius: BorderRadius.circular(16), borderSide: BorderSide(color: c, width: w));
  return ThemeData(
    brightness: Brightness.dark,
    fontFamily: 'Vazirmatn',
    scaffoldBackgroundColor: Colors.transparent,
    canvasColor: C.stone,
    colorScheme: const ColorScheme.dark(primary: C.accent, onPrimary: C.onFill, secondary: C.accent, surface: C.page, onSurface: C.cream, error: C.alert, outline: C.line),
    textTheme: const TextTheme(bodyMedium: TextStyle(fontSize: 15, height: 1.75, color: C.cream), bodyLarge: TextStyle(fontSize: 16, height: 1.6, color: C.cream)),
    dividerTheme: const DividerThemeData(color: C.line, space: 1, thickness: 1),
    inputDecorationTheme: InputDecorationTheme(
      filled: true, fillColor: C.coal, hintStyle: const TextStyle(color: C.dim), contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
      border: edge(C.line), enabledBorder: edge(C.line), focusedBorder: edge(C.accent, 1.5), errorBorder: edge(C.alert), focusedErrorBorder: edge(C.alert, 1.5), errorMaxLines: 4, helperMaxLines: 4, helperStyle: dimText,
    ),
    switchTheme: SwitchThemeData(
      thumbColor: WidgetStateProperty.resolveWith((s) => s.contains(WidgetState.selected) ? C.onFill : C.dim),
      trackColor: WidgetStateProperty.resolveWith((s) => s.contains(WidgetState.selected) ? C.accent : C.stone),
      trackOutlineColor: const WidgetStatePropertyAll(C.line),
    ),
    bottomSheetTheme: const BottomSheetThemeData(backgroundColor: C.page, shape: RoundedRectangleBorder(side: BorderSide(color: C.line), borderRadius: BorderRadius.vertical(top: Radius.circular(28)))),
  );
}
