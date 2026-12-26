import 'package:material_ui/material_ui.dart';

/// Charcoal and gold. Gold is for what matters or can be done, and for people's own words it draws the frame.
abstract final class C {
  static const black = Color(0xFF16181A), page = Color(0xFF1D2023), coal = Color(0xFF2A2E31), stone = Color(0xFF34393D), line = Color(0xFF3D4246);
  static const gold = Color(0xFFDDB765), goldDeep = Color(0xFFB88A3B), cream = Color(0xFFF2EFE9), ink = Color(0xFF1B1710);
  static const dim = Color(0xFFA3A5A6), inkDim = Color(0xFF5B4418), alert = Color(0xFFF08A78);
  static const gild = LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [Color(0xFFC99B45), Color(0xFFF3D88F), Color(0xFFCB9E48)], stops: [0, .5, 1]);
  static const backdrop = LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [Color(0xFF25292C), page, black], stops: [0, .45, 1]);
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
    colorScheme: const ColorScheme.dark(primary: C.gold, onPrimary: C.ink, secondary: C.gold, surface: C.page, onSurface: C.cream, error: C.alert, outline: C.line),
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
    bottomSheetTheme: const BottomSheetThemeData(backgroundColor: C.page, shape: RoundedRectangleBorder(side: BorderSide(color: C.line), borderRadius: BorderRadius.vertical(top: Radius.circular(28)))),
  );
}
