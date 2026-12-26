import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';
import '../core/api.dart';
import '../core/fa.dart';
import '../core/state.dart';
import '../core/theme.dart';
import '../widgets/ui.dart';
import 'actions.dart';

const tierNames = {'free': 'Free', 'premium': 'Premium', 'elite': 'Elite'};
final plansProvider = FutureProvider<Json>((ref) async => await ref.watch(apiProvider).get('/plans'));
final _rows = <(String, Object Function(Json))>[
  ('دیدن پروفایل‌ها', (_) => true), ('پسند در روز', (t) => t['likes_per_day'] == null ? 'نامحدود' : fa(t['likes_per_day'])), ('دیدن علاقه‌مندان', (t) => t['see_likers'] ? 'همه' : 'روزی یک نفر'), ('فیلتر پیشرفته', (t) => t['filters'] == null ? 'همه' : fa(t['filters'])),
  ('جزئیات سازگاری', (t) => t['breakdown']), ('پیشنهاد سازگاری', (t) => '${fa(t['picks'])} نفر'), ('بازگشت به نفر قبلی', (t) => t['rewind']), ('نمایش اولویت‌دار', (t) => t['priority'] > 1 ? 'بیشترین' : t['priority'] > 0),
];

class PremiumPage extends ConsumerStatefulWidget {
  const PremiumPage({super.key});
  @override
  ConsumerState<PremiumPage> createState() => _PremiumPageState();
}

class _PremiumPageState extends ConsumerState<PremiumPage> with WidgetsBindingObserver {
  String tier = 'premium', busy = '';
  String? payment;
  bool paid = false;
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) check();
  }

  /// The payment is believed only when our server says the bank confirmed it.
  Future<void> check() async {
    if (payment == null || paid) return;
    try {
      final r = await ref.api.get('/payments/$payment');
      if (r['status'] != 'paid' || !mounted) return;
      ref..invalidate(meProvider)..invalidate(deckProvider)..invalidate(picksProvider)..invalidate(likesProvider);
      setState(() => paid = true);
    } catch (_) {/* the button is still there */}
  }

  Future<void> buy(String plan) async {
    setState(() => busy = plan);
    try {
      final r = await ref.api.post('/checkout', {'plan': plan});
      payment = r['payment_id'];
      await launchUrl(Uri.parse(r['url']), mode: LaunchMode.externalApplication);
    } catch (e) {
      if (mounted) await problem(context, e);
    }
    if (mounted) setState(() => busy = '');
  }

  @override
  Widget build(BuildContext context) {
    final sub = ref.me['subscription'];
    Widget cell(Object v) => v == true ? const Icon(Icons.check_rounded, color: C.accent, size: 21, semanticLabel: 'دارد') : v == false ? const Icon(Icons.remove_rounded, color: C.dim, size: 21, semanticLabel: 'ندارد') : Text('$v', textAlign: TextAlign.center, style: const TextStyle(fontSize: 13));
    return Sheetless(back: true, title: 'اشتراک ویژه', children: [
      if (sub['until'] != null) Text('اشتراک ${tierNames[sub['tier']]} تو تا ${fullDate(sub['until'])} فعال است.', style: const TextStyle(color: C.accent)),
      if (payment != null) Container(margin: const EdgeInsets.symmetric(vertical: 12), padding: const EdgeInsets.all(15), decoration: BoxDecoration(borderRadius: BorderRadius.circular(12), border: Border.all(color: C.accent.withValues(alpha: .5))), child: paid ? const Text('پرداخت انجام شد و اشتراکت باز شد. ممنون.') : Column(children: [const Text('منتظر تأیید بانک هستیم.'), Btn('پرداخت کردم، بررسی کن', tone: Tone.plain, onTap: check)])),
      Loaded(ref.watch(plansProvider), retry: () => ref.invalidate(plansProvider), builder: (d) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, spacing: 16, children: [
            Table(columnWidths: const {0: FlexColumnWidth(1.7)}, defaultVerticalAlignment: TableCellVerticalAlignment.middle, border: const TableBorder(horizontalInside: BorderSide(color: C.line)), children: [
              TableRow(children: [const SizedBox(), for (final t in tierNames.entries) Padding(padding: const EdgeInsets.symmetric(vertical: 8), child: Text(t.value, textAlign: TextAlign.center, maxLines: 1, softWrap: false, style: TextStyle(fontFamily: 'Marcellus', fontSize: 16, color: t.key == 'free' ? C.cream : C.accent)))]),
              for (final (label, get) in _rows) TableRow(children: [Padding(padding: const EdgeInsets.symmetric(vertical: 11), child: Text(label, style: const TextStyle(fontSize: 14))), for (final t in tierNames.keys) Center(child: cell(get(d['tiers'][t])))]),
            ]),
            Row(spacing: 10, children: [for (final t in ['premium', 'elite']) Expanded(child: Btn(tierNames[t]!, tone: tier == t ? Tone.accent : Tone.line, onTap: () => setState(() => tier = t)))]),
            for (final p in List<Json>.from(d['plans']).where((p) => p['tier'] == tier)) Cream(child: Row(children: [Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text('${fa(p['months'])} ماه', style: const TextStyle(color: C.cream)), Text(money(p['amount'], d['currency']), style: display(32, color: C.cream))])), Btn('خرید', wide: false, tone: Tone.accent, busy: busy == p['id'], onTap: busy.isEmpty ? () => buy(p['id']) : null)])),
            const Text('خودکار تمدید نمی‌شود؛ بعد از پایان مدت، حساب به حالت رایگان برمی‌گردد. اشتراک، درصد سازگاری را عوض نمی‌کند.', style: dimText),
          ])),
    ]);
  }
}
