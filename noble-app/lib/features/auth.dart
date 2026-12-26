import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';
import '../core/api.dart';
import '../core/fa.dart';
import '../core/state.dart';
import '../core/theme.dart';
import '../widgets/ui.dart';
import 'actions.dart';

class Welcome extends StatelessWidget {
  const Welcome({super.key});
  @override
  Widget build(BuildContext context) => Scaffold(
        body: Stack(fit: StackFit.expand, children: [
          const CustomPaint(painter: _Lines()),
          const DecoratedBox(decoration: BoxDecoration(gradient: LinearGradient(begin: Alignment.bottomCenter, end: Alignment.topCenter, colors: [C.black, Color(0xE6070707), Color(0x00070707)], stops: [0, .42, .8]))),
          SafeArea(child: Center(child: ConstrainedBox(constraints: const BoxConstraints(maxWidth: 520), child: LayoutBuilder(builder: (context, box) => SingleChildScrollView(padding: const EdgeInsets.all(26), child: ConstrainedBox(constraints: BoxConstraints(minHeight: box.maxHeight - 52), child: Column(mainAxisAlignment: MainAxisAlignment.spaceBetween, crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Row(children: [Mark(size: 38), SizedBox(width: 14), Wordmark()]),
            const SizedBox(height: 60),
            Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              Text('آشنایی با کسی که به تو می‌آید.', style: display(54).copyWith(height: 1.15)), const SizedBox(height: 16),
              const Text('هدفت را بگو، چند پرسش را جواب بده و ببین با چه کسانی واقعاً هم‌مسیری. برای آشنایی یا برای ازدواج.', style: TextStyle(fontSize: 16.5, height: 1.9)), const SizedBox(height: 24),
              Btn('ورود یا ثبت‌نام', onTap: () => go(context, const Login())), const SizedBox(height: 14),
              const Text('فقط برای ۱۸ سال به بالا. موقعیت مکانی‌ات را نمی‌گیریم؛ فقط شهرت را می‌پرسیم.', style: dimText),
              Align(alignment: AlignmentDirectional.centerStart, child: TextButton(style: TextButton.styleFrom(padding: EdgeInsets.zero), onPressed: openTerms, child: const Text('قوانین و حریم خصوصی', style: TextStyle(color: C.accent, fontFamily: 'Vazirmatn')))),
            ]),
          ]))))))),
        ]),
      );
}

void openTerms() => launchUrl(Uri.parse('$site/terms'), mode: LaunchMode.externalApplication);

class _Lines extends CustomPainter {
  const _Lines();
  @override
  void paint(Canvas canvas, Size s) {
    final at = s.height * .3;
    for (var i = 0; i < 11; i++) {
      final k = 60.0 + i * 38;
      final pen = Paint()..style = PaintingStyle.stroke..strokeWidth = i == 3 ? 1.6 : .7..shader = const LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [Color(0xA0C4281F), Color(0x104A0C09)]).createShader(Offset.zero & s);
      for (final x in [s.width * .36, s.width * .64]) {
        canvas.drawPath(Path()..addPolygon([Offset(x, at - k), Offset(x + k * .66, at), Offset(x, at + k), Offset(x - k * .66, at)], true), pen);
      }
    }
  }
  @override
  bool shouldRepaint(_) => false;
}

class Login extends ConsumerStatefulWidget {
  const Login({super.key});
  @override
  ConsumerState<Login> createState() => _LoginState();
}

class _LoginState extends ConsumerState<Login> {
  final identifier = TextEditingController(), code = TextEditingController();
  bool sent = false, busy = false;
  String? error;
  int wait = 0;
  Timer? timer;
  @override
  void dispose() {
    timer?.cancel();
    identifier.dispose();
    code.dispose();
    super.dispose();
  }

  Future<void> run(Future<void> Function() f) async {
    if (busy) return;
    setState(() { busy = true; error = null; });
    try {
      await f();
    } catch (e) {
      error = errorText(e);
      code.clear();
    }
    if (mounted) setState(() => busy = false);
  }

  Future<void> send() => run(() async {
        final r = await ref.api.post('/auth/code', {'identifier': identifier.text.trim()});
        sent = true;
        wait = r['retry_after'];
        timer?.cancel();
        timer = Timer.periodic(const Duration(seconds: 1), (t) { if (--wait <= 0) t.cancel(); if (mounted) setState(() {}); });
      });
  Future<void> verify() => run(() async {
        final r = await ref.api.post('/auth/verify', {'identifier': identifier.text.trim(), 'code': digits(code.text), 'device': kIsWeb ? 'اپ (وب)' : defaultTargetPlatform == TargetPlatform.iOS ? 'آیفون' : 'اندروید'});
        await ref.api.keep(r['token']);
        if (!mounted) return;
        Navigator.of(context).popUntil((r) => r.isFirst);
        ref.read(sessionProvider.notifier).signedIn();
      });

  @override
  Widget build(BuildContext context) => Sheetless(back: true, title: sent ? 'کد را وارد کن' : 'شماره یا ایمیلت را بنویس', children: sent ? [
        Text.rich(TextSpan(children: [const TextSpan(text: 'کد را به '), TextSpan(text: '\u2066${identifier.text.trim()}\u2069', style: const TextStyle(color: C.cream)), const TextSpan(text: ' فرستادیم. آن را به هیچ‌کس نده؛ ما هم هیچ‌وقت آن را نمی‌پرسیم.')]), style: const TextStyle(color: C.dim)),
        const SizedBox(height: 20),
        Field('کد شش‌رقمی', key: const ValueKey('code'), controller: code, ltr: true, number: true, center: true, max: 6, autofocus: true, autofill: const [AutofillHints.oneTimeCode], error: error, onChanged: (v) { setState(() {}); if (digits(v).length == 6) verify(); }),
        const SizedBox(height: 18), Btn('ورود', busy: busy, onTap: digits(code.text).length < 6 ? null : verify),
        Btn(wait > 0 ? 'فرستادن دوباره تا ${fa(wait)} ثانیه' : 'فرستادن دوباره', tone: Tone.plain, onTap: wait > 0 ? null : send),
        Btn('عوض کردن شماره یا ایمیل', tone: Tone.plain, onTap: () => setState(() { sent = false; error = null; code.clear(); })),
      ] : [
        Field('شماره‌ی موبایل یا ایمیل', key: const ValueKey('identifier'), controller: identifier, ltr: true, autofocus: true, error: error, autofill: const [AutofillHints.telephoneNumber, AutofillHints.email], onChanged: (_) => setState(() {}), hint: 'یک کد شش‌رقمی می‌فرستیم. رمز عبور لازم نیست. برای شماره‌ی خارج از ایران، کد کشور را با + بنویس.'),
        const SizedBox(height: 20), Btn('فرستادن کد', busy: busy, onTap: identifier.text.trim().isEmpty ? null : send),
      ]);
}
