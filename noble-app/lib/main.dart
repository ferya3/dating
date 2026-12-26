import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'core/api.dart';
import 'core/state.dart';
import 'core/theme.dart';
import 'features/auth.dart';
import 'features/setup.dart';
import 'features/tabs.dart';
import 'widgets/ui.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setSystemUIOverlayStyle(SystemUiOverlayStyle.light.copyWith(systemNavigationBarColor: C.black));
  final api = Api();
  await api.restore();
  runApp(ProviderScope(retry: (_, _) => null, overrides: [apiProvider.overrideWithValue(api)], child: const NobleApp()));
}

class NobleApp extends StatelessWidget {
  const NobleApp({super.key});
  @override
  Widget build(BuildContext context) => MaterialApp(
        title: 'NOBLE', debugShowCheckedModeBanner: false, theme: nobleTheme(), locale: const Locale('fa'), supportedLocales: const [Locale('fa')],
        localizationsDelegates: GlobalMaterialLocalizations.delegates, home: const Gate(),
        // One backdrop under every page; the pages themselves are transparent.
        builder: (_, child) => DecoratedBox(decoration: const BoxDecoration(gradient: C.backdrop), child: child),
      );
}

/// Decides between welcome, sign-up and the app itself. Everything after it can rely on "me" and the catalogue.
class Gate extends ConsumerStatefulWidget {
  const Gate({super.key});
  @override
  ConsumerState<Gate> createState() => _GateState();
}

class _GateState extends ConsumerState<Gate> {
  bool settingUp = false;
  @override
  Widget build(BuildContext context) {
    ref.listen(sessionProvider, (_, on) { if (!on) { settingUp = false; Navigator.of(context).popUntil((r) => r.isFirst); } });
    if (!ref.watch(sessionProvider)) return const Welcome();
    final me = ref.watch(meProvider), catalog = ref.watch(catalogProvider);
    if (me.hasValue && catalog.hasValue) {
      if (me.requireValue['profile'] == null) settingUp = true;
      return settingUp ? Setup(onDone: () => setState(() => settingUp = false)) : const Home();
    }
    final error = me.error ?? catalog.error;
    return Scaffold(body: error == null ? const Center(child: Mark(size: 84)) : Blank('وصل نشد', note: errorText(error), action: 'تلاش دوباره', onAction: () { ref.invalidate(meProvider); ref.invalidate(catalogProvider); }));
  }
}
