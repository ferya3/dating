import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';
import '../core/api.dart';
import '../core/fa.dart';
import '../core/state.dart';
import '../core/theme.dart';
import '../widgets/ui.dart';
import 'actions.dart';
import 'auth.dart';
import 'profile_form.dart';

class FiltersPage extends ConsumerStatefulWidget {
  const FiltersPage({super.key});
  @override
  ConsumerState<FiltersPage> createState() => _FiltersPageState();
}

class _FiltersPageState extends ConsumerState<FiltersPage> {
  late final Json f = Json.from(ref.read(meProvider).requireValue['preferences'])..remove('seeking');
  late final Map<String, List<String>> hard = {if (f['dealbreakers'] is Map) for (final e in (f['dealbreakers'] as Map).entries) e.key: List<String>.from(e.value)};
  bool busy = false;
  Future<void> save() async {
    setState(() => busy = true);
    try {
      await ref.api.put('/preferences', {...f, 'dealbreakers': hard});
      if (!mounted) return;
      ref..invalidate(meProvider)..invalidate(deckProvider)..invalidate(picksProvider);
      Navigator.pop(context);
    } catch (e) {
      if (mounted) { setState(() => busy = false); await problem(context, e); }
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = ref.catalog, limit = ref.me['subscription']['abilities']['filters'];
    return Sheetless(back: true, title: 'چه کسی را نشانم بده', bottom: Btn('ذخیره‌ی فیلترها', busy: busy, onTap: save), children: [
      const Text('این‌ها قطعی‌اند: کسی که بیرون از آن‌ها باشد، با هر درصدی، نشان داده نمی‌شود.', style: dimText), const SizedBox(height: 18),
      Text('از ${fa(f['age_min'])} تا ${fa(f['age_max'])} سال', style: display(26)),
      RangeSlider(min: 18, max: 99, divisions: 81, activeColor: C.accent, inactiveColor: C.stone, values: RangeValues((f['age_min'] as int).toDouble(), (f['age_max'] as int).toDouble()), semanticFormatterCallback: (v) => '${fa(v.round())} سال', onChanged: (v) => setState(() { f['age_min'] = v.start.round(); f['age_max'] = v.end.round(); })), const SizedBox(height: 14),
      Pick('استان', empty: 'همه‌ی استان‌ها', options: c.list('provinces'), value: f['province'], onChanged: (v) => setState(() => f['province'] = v)), const SizedBox(height: 18),
      Pick('فاصله', empty: 'همه‌جا', options: [for (final km in [50, 200, 500, 2000]) {'id': '$km', 'label': 'تا ${fa(km)} کیلومتر'}], value: const [50, 200, 500, 2000].contains(f['max_distance_km']) ? '${f['max_distance_km']}' : null, onChanged: (v) => setState(() => f['max_distance_km'] = v == null ? null : int.parse(v))), const SizedBox(height: 26),
      Text('فیلترهای پیشرفته', style: display(26)), if (limit != null) Text('در حساب رایگان ${fa(limit)} مورد', style: dimText),
      Toggle('فقط هویت‌های تأییدشده', value: f['only_verified'], onChanged: (v) => setState(() => f['only_verified'] = v)),
      for (final (k, l) in const [('smoking', 'سیگار: قبول دارم'), ('marital', 'وضعیت تأهل: قبول دارم'), ('children', 'فرزند: قبول دارم'), ('education', 'تحصیلات: قبول دارم')]) Padding(padding: const EdgeInsets.only(top: 18), child: Choices(l, max: 9, options: c.list(k), value: hard[k] ?? const [], onChanged: (v) => setState(() => v.isEmpty ? hard.remove(k) : hard[k] = v))),
    ]);
  }
}

class VerifyPage extends ConsumerStatefulWidget {
  const VerifyPage({super.key});
  @override
  ConsumerState<VerifyPage> createState() => _VerifyPageState();
}

class _VerifyPageState extends ConsumerState<VerifyPage> {
  Json? pose;
  bool busy = false;
  Future<void> run(Future<void> Function() f) async {
    setState(() => busy = true);
    try {
      await f();
    } catch (e) {
      pose = null;
      if (mounted) await problem(context, e);
    }
    if (mounted) setState(() => busy = false);
  }

  Future<void> selfie() => run(() async {
        final f = await pickImage('selfie', source: ImageSource.camera);
        if (f == null) return;
        await ref.api.post('/verification/selfie', FormData.fromMap({'selfie': f}));
        pose = null;
        if (mounted) ref.invalidate(meProvider);
      });
  @override
  Widget build(BuildContext context) {
    final status = ref.me['verification'];
    return Sheetless(back: true, title: 'تأیید هویت با سلفی', children: status == 'verified' ? const [Text('هویتت تأیید شده و نشانش کنار نامت است.', style: TextStyle(color: C.accent))] : status == 'pending' ? const [Text('سلفی‌ات در حال بررسی است.')] : pose != null ? [
            Cream(child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, spacing: 14, children: [Text(pose!['text'], style: display(29, color: C.cream)), Text('در همین حالت یک سلفی بگیر. ${fa(pose!['minutes'])} دقیقه وقت داری.', style: const TextStyle(color: C.cream)), Btn('گرفتن سلفی', tone: Tone.accent, busy: busy, onTap: selfie)])),
          ] : [
            const Text('یک حالت تصادفی نشانت می‌دهیم و در همان حالت سلفی می‌گیری. یک انسان آن را با عکس‌های پروفایلت مقایسه می‌کند. سلفی رمزشده می‌ماند، به کسی نشان داده نمی‌شود و بعد از بررسی پاک می‌شود.', style: TextStyle(color: C.dim)), const SizedBox(height: 20),
            Btn('شروع', busy: busy, onTap: () => run(() async => pose = await ref.api.post('/verification/start'))),
          ]);
  }
}

class SettingsPage extends ConsumerStatefulWidget {
  const SettingsPage({super.key});
  @override
  ConsumerState<SettingsPage> createState() => _SettingsPageState();
}

class _SettingsPageState extends ConsumerState<SettingsPage> {
  late final Json privacy = Json.from(ref.read(meProvider).requireValue['profile']);
  final contact = TextEditingController();
  List<Json> hidden = [], blocks = [], devices = [];
  @override
  void initState() {
    super.initState();
    load();
  }

  @override
  void dispose() {
    contact.dispose();
    super.dispose();
  }

  Future<void> load() async {
    try {
      final r = await Future.wait([ref.api.get('/hidden-contacts'), ref.api.get('/blocks'), ref.api.get('/devices')]);
      if (mounted) setState(() { hidden = List<Json>.from(r[0]); blocks = List<Json>.from(r[1]); devices = List<Json>.from(r[2]); });
    } catch (e) {
      if (mounted) await problem(context, e);
    }
  }

  Future<void> act(Future<dynamic> f) async {
    try {
      await f;
      if (mounted) await load();
    } catch (e) {
      if (mounted) await problem(context, e);
    }
  }

  Future<void> put(String k, bool v) async {
    setState(() => privacy[k] = v);
    try {
      await ref.api.put('/privacy', {k: v});
      if (!mounted) return;
      ref.invalidate(meProvider);
      if (k == 'hidden') ref.invalidate(deckProvider);
    } catch (e) {
      if (mounted) { setState(() => privacy[k] = !v); await problem(context, e); }
    }
  }

  Future<void> leave(Future<void> Function() last) async {
    final home = Navigator.of(context);
    try {
      await last();
      home.popUntil((r) => r.isFirst);
      await ref.api.forget();
    } catch (e) {
      if (mounted) await problem(context, e);
    }
  }

  @override
  Widget build(BuildContext context) {
    final me = ref.me;
    Widget title(String t) => Padding(padding: const EdgeInsets.only(top: 28, bottom: 4), child: Text(t, style: display(27)));
    Widget toggle(String k, String t, String n) => Toggle(t, note: n, value: privacy[k], onChanged: (v) => put(k, v));
    return Sheetless(back: true, title: 'تنظیمات', children: [
      toggle('private_photos', 'عکس‌های خصوصی', 'عکس‌هایت تا آشنایی دوطرفه تار می‌مانند. نسخه‌ی اصلی اصلاً برای دیگران فرستاده نمی‌شود.'), toggle('incognito', 'حالت ناشناس', 'فقط کسانی تو را می‌بینند که خودت پسندیده باشی.'), toggle('hidden', 'پنهان کردن پروفایل', 'از پیشنهادها بیرون می‌روی. گفتگوهایت می‌مانند.'),
      toggle('show_active', 'نشان دادن «این روزها فعال»', 'ساعت دقیق آنلاین بودن هیچ‌وقت نشان داده نمی‌شود.'), toggle('read_receipts', '«دیده شد» در گفتگو', 'اگر خاموشش کنی، مال دیگران را هم نمی‌بینی.'),
      title('پنهان ماندن از آشناها'), const Text('شماره یا ایمیل کسی را بنویس تا همدیگر را نبینید. خود شماره را نگه نمی‌داریم و به کسی خبر نمی‌دهیم.', style: dimText), const SizedBox(height: 10),
      Field('شماره یا ایمیل', controller: contact, ltr: true, onChanged: (_) => setState(() {})), const SizedBox(height: 10),
      Btn('پنهان کن', tone: Tone.line, onTap: contact.text.trim().isEmpty ? null : () { final v = contact.text.trim(); contact.clear(); act(ref.api.post('/hidden-contacts', {'identifier': v})); }),
      for (final h in hidden) Row(children: [Expanded(child: Text('\u2066${h['hint']}\u2069')), Btn('برداشتن', wide: false, tone: Tone.plain, onTap: () => act(ref.api.delete('/hidden-contacts/${h['id']}')))]),
      if (blocks.isNotEmpty) title('مسدودشده‌ها'), for (final b in blocks) Row(children: [Expanded(child: Text(b['name'])), Btn('رفع مسدودی', wide: false, tone: Tone.plain, onTap: () => act(ref.api.delete('/blocks/${b['id']}')))]),
      title('دستگاه‌های واردشده'), for (final d in devices) Row(children: [Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(d['device']), Text(d['current'] ? 'همین دستگاه' : 'آخرین استفاده: ${when(d['last_used_at'])}', style: dimText)])), if (!d['current']) Btn('خارج کن', wide: false, tone: Tone.plain, onTap: () => act(ref.api.delete('/devices/${d['id']}')))]),
      title('حساب و داده‌های من'), Text('ورود با \u2066${me['phone'] ?? me['email']}\u2069', style: dimText), const SizedBox(height: 14),
      Column(spacing: 10, children: [
        Btn('قوانین و حریم خصوصی', tone: Tone.line, onTap: openTerms), Btn('دریافت داده‌هایم از سایت', tone: Tone.line, icon: Icons.download_rounded, onTap: () => launchUrl(Uri.parse('$site/settings'), mode: LaunchMode.externalApplication)),
        Btn('خروج', tone: Tone.line, icon: Icons.logout_rounded, onTap: () => leave(() async { try { await ref.api.post('/auth/logout'); } on ApiError {/* offline: leave this phone anyway */} })),
        Btn('حذف حساب', tone: Tone.danger, icon: Icons.delete_outline_rounded, onTap: () async { if (await ask(context, 'حساب برای همیشه حذف شود؟', 'پروفایل، عکس‌ها، پیام‌ها و گفتگوهایت پاک می‌شوند و اشتراکت از بین می‌رود. برگشتی ندارد.', 'حذف همیشگی', danger: true)) await leave(() => ref.api.delete('/me', {'confirm': 'delete'})); }),
      ]),
    ]);
  }
}
