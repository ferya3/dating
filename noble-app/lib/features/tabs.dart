import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import '../core/api.dart';
import '../core/fa.dart';
import '../core/realtime.dart';
import '../core/state.dart';
import '../core/theme.dart';
import '../widgets/person.dart';
import '../widgets/ui.dart';
import 'actions.dart';
import 'chat.dart';
import 'discover.dart';
import 'premium.dart';
import 'profile_form.dart';
import 'settings.dart';

class Home extends ConsumerStatefulWidget {
  const Home({super.key});
  @override
  ConsumerState<Home> createState() => _HomeState();
}

class _HomeState extends ConsumerState<Home> with WidgetsBindingObserver {
  int tab = 0;
  final seen = {0};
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

  // Coming back from the bank's page, or simply after a while: what we show may be old.
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) ref..invalidate(meProvider)..invalidate(conversationsProvider)..invalidate(likesProvider)..invalidate(newsProvider);
  }

  void show(int i) => setState(() { tab = i; seen.add(i); });
  @override
  Widget build(BuildContext context) {
    ref.watch(realtimeProvider);
    final unread = (ref.watch(conversationsProvider).value ?? const []).fold<int>(0, (n, c) => n + (c['unread'] as int));
    final likes = ref.watch(likesProvider).value?['total'] as int? ?? 0;
    final items = [(Icons.explore_outlined, 'کشف', 0), (Icons.favorite_outline_rounded, 'علاقه‌ها', likes), (Icons.chat_bubble_outline_rounded, 'پیام', unread), (Icons.auto_awesome_outlined, 'سازگاری', 0), (Icons.person_outline_rounded, 'پروفایل', 0)];
    final pages = [DiscoverTab(onMessages: () => show(2)), LikesTab(onEdit: () => go(context, const EditPage())), MessagesTab(onDiscover: () => show(0)), const CompatibilityTab(), const ProfileTab()];
    return PopScope(
      canPop: tab == 0, onPopInvokedWithResult: (did, _) { if (!did) show(0); },
      child: Scaffold(
        body: IndexedStack(index: tab, children: [for (final (i, p) in pages.indexed) seen.contains(i) ? TickerMode(enabled: i == tab, child: p) : const SizedBox()]),
        bottomNavigationBar: Container(
          decoration: const BoxDecoration(color: Color(0xF5181A1C), border: Border(top: BorderSide(color: C.line))), padding: EdgeInsets.only(bottom: MediaQuery.paddingOf(context).bottom),
          child: Center(heightFactor: 1, child: ConstrainedBox(constraints: const BoxConstraints(maxWidth: 560), child: Row(children: [
            for (final (i, (icon, label, n)) in items.indexed) Expanded(child: _Tab(icon: icon, label: label, count: n, on: i == tab, onTap: () => show(i))),
          ]))),
        ),
      ),
    );
  }
}

class _Tab extends StatelessWidget {
  const _Tab({required this.icon, required this.label, required this.count, required this.on, required this.onTap});
  final IconData icon;
  final String label;
  final int count;
  final bool on;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) => Semantics(
        button: true, selected: on, label: count > 0 ? '$label، ${fa(count)} تازه' : label, excludeSemantics: true, onTap: onTap,
        child: InkResponse(
          onTap: onTap, radius: 44,
          child: Stack(alignment: Alignment.topCenter, children: [
            // The light above the open tab.
            Positioned(top: 0, left: 0, right: 0, height: 60, child: AnimatedOpacity(opacity: on ? 1 : 0, duration: const Duration(milliseconds: 260), child: const DecoratedBox(decoration: BoxDecoration(gradient: RadialGradient(center: Alignment.topCenter, radius: .6, colors: [Color(0x55E9C678), Color(0x00E9C678)]))))),
            Positioned(top: 0, left: 0, right: 0, height: 2, child: AnimatedOpacity(opacity: on ? 1 : 0, duration: const Duration(milliseconds: 260), child: const DecoratedBox(decoration: BoxDecoration(gradient: LinearGradient(colors: [Color(0x00F3D88F), Color(0xFFF3D88F), Color(0x00F3D88F)]))))),
            Padding(padding: const EdgeInsets.only(top: 10, bottom: 8), child: Column(mainAxisSize: MainAxisSize.min, children: [
              SizedBox(height: 32, child: Center(child: Badge(
                isLabelVisible: count > 0, backgroundColor: on ? C.cream : const Color(0xFFEBCB80), textColor: C.ink, label: Text(fa(count), style: const TextStyle(fontFamily: 'Vazirmatn', fontWeight: FontWeight.w700)),
                child: on ? Container(width: 32, height: 32, decoration: const BoxDecoration(shape: BoxShape.circle, gradient: C.gild, boxShadow: [BoxShadow(color: Color(0x88E9C678), blurRadius: 16)]), child: Icon(icon, size: 19, color: C.ink)) : Icon(icon, size: 25, color: C.dim),
              ))),
              const SizedBox(height: 3), Text(label, style: TextStyle(fontSize: 11.5, color: on ? C.gold : C.dim)),
            ])),
          ]),
        ),
      );
}

class LikesTab extends ConsumerWidget {
  const LikesTab({super.key, required this.onEdit});
  final VoidCallback onEdit;
  @override
  Widget build(BuildContext context, WidgetRef ref) => Loaded(ref.watch(likesProvider), retry: () => ref.invalidate(likesProvider), builder: (d) {
        final list = people(d['people']), locked = (d['total'] as int) - list.length;
        return Sheetless(title: 'علاقه‌ها', onRefresh: () => ref.refresh(likesProvider.future), children: d['total'] == 0
            ? [const SizedBox(height: 60), Blank('هنوز پسندی نرسیده', note: 'جواب دادن به یکی دو پرسش در پروفایلت، شروع گفتگو را برای دیگران آسان‌تر می‌کند.', action: 'کامل کردن پروفایل', onAction: onEdit)]
            : [
                PeopleGrid(list, onOpen: (p) => openPerson(context, ref, p, () => ref.invalidate(likesProvider))),
                if (locked > 0) Container(margin: const EdgeInsets.only(top: 18), padding: const EdgeInsets.all(20), decoration: BoxDecoration(borderRadius: BorderRadius.circular(18), border: Border.all(color: C.gold.withValues(alpha: .4))), child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, spacing: 10, children: [Text('${fa(locked)} نفر دیگر تو را پسندیده‌اند', style: display(26)), const Text('هر روز یکی را رایگان نشانت می‌دهیم. با اشتراک ویژه همه را یکجا می‌بینی.', style: TextStyle(color: C.dim)), Btn('دیدن همه', onTap: () => upgrade(context))])),
              ]);
      });
}

class MessagesTab extends ConsumerWidget {
  const MessagesTab({super.key, required this.onDiscover});
  final VoidCallback onDiscover;
  @override
  Widget build(BuildContext context, WidgetRef ref) => Loaded(ref.watch(conversationsProvider), retry: () => ref.invalidate(conversationsProvider), builder: (all) {
        void open(Json c) => go(context, ChatPage(id: c['id'], person: Person(c['person'])));
        final fresh = all.where((c) => c['last'] == null), talks = all.where((c) => c['last'] != null);
        return Sheetless(title: 'پیام', onRefresh: () => ref.refresh(conversationsProvider.future), children: [
          if (all.isEmpty) ...[const SizedBox(height: 60), Blank('هنوز گفتگویی نداری', note: 'وقتی دو نفر هم را بپسندند، گفتگو این‌جا باز می‌شود.', action: 'دیدن آدم‌ها', onAction: onDiscover)],
          if (fresh.isNotEmpty) ...[
            Text('تازه آشنا شدید', style: display(24)), const SizedBox(height: 10),
            SizedBox(height: 116, child: ListView(scrollDirection: Axis.horizontal, children: [for (final c in fresh) Padding(padding: const EdgeInsetsDirectional.only(end: 16), child: InkWell(onTap: () => open(c), child: Column(children: [Avatar(Person(c['person']).photos.firstOrNull, size: 78), Text(c['person']['name'], style: const TextStyle(fontSize: 13))])))])), const SizedBox(height: 14),
          ],
          for (final c in talks) ...[
            InkWell(onTap: () => open(c), child: Padding(padding: const EdgeInsets.symmetric(vertical: 12), child: Row(spacing: 14, children: [
              Avatar(Person(c['person']).photos.firstOrNull, size: 60),
              Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Row(children: [Expanded(child: NameLine(Person(c['person']))), Text(when(c['last']['at']), style: const TextStyle(color: C.dim, fontSize: 12))]),
                Row(children: [Expanded(child: Text('${c['last']['mine'] ? 'تو: ' : ''}${c['last']['body']}', maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 14, color: c['unread'] > 0 ? C.cream : C.dim, fontWeight: c['unread'] > 0 ? FontWeight.w700 : null))), if (c['unread'] > 0) Badge(backgroundColor: C.gold, textColor: C.ink, label: Text(fa(c['unread']), semanticsLabel: '${fa(c['unread'])} پیام نخوانده', style: const TextStyle(fontFamily: 'Vazirmatn', fontWeight: FontWeight.w700)))]),
              ])),
            ]))), const Divider(),
          ],
        ]);
      });
}

class CompatibilityTab extends ConsumerWidget {
  const CompatibilityTab({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) => Loaded(ref.watch(picksProvider), retry: () => ref.invalidate(picksProvider), builder: (d) {
        final list = people(d['people']), best = list.firstOrNull, left = d['answered'] < d['questions'];
        void open(Person p) => openPerson(context, ref, p, () { ref.invalidate(picksProvider); ref.read(deckProvider.notifier).drop(p.id); });
        void quiz() => openSheet(context, title: 'ارزش‌ها و شخصیت', tall: true, builder: (s) => Quiz(onSaved: () => Navigator.pop(s)));
        return Sheetless(title: 'سازگاری', onRefresh: () => ref.refresh(picksProvider.future), children: [
          const Text('کسانی که بر اساس حرف‌های خودتان بیشترین همخوانی را با تو دارند. اشتراک کسی در این ترتیب اثر ندارد.', style: TextStyle(color: C.dim)), const SizedBox(height: 18),
          if (left) Padding(padding: const EdgeInsets.only(bottom: 18), child: Cream(child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, spacing: 10, children: [Text('ارزش‌هایت را بگو', style: display(29, color: C.cream)), Text('با ${fa(d['questions'])} پرسش کوتاه، درصدها از حدس به واقعیت نزدیک‌تر می‌شوند.', style: const TextStyle(color: C.cream)), Btn(d['answered'] > 0 ? 'ادامه‌ی پرسش‌ها' : 'شروع پرسش‌ها', tone: Tone.gold, onTap: quiz)]))),
          if (best == null) const Blank('هنوز کسی نیست', note: 'وقتی آدم‌های هم‌هدف در محدوده‌ی تو باشند، این‌جا می‌بینی‌شان.') else ...[
            Container(padding: const EdgeInsets.all(20), decoration: BoxDecoration(borderRadius: BorderRadius.circular(24), border: Border.all(color: C.gold.withValues(alpha: .4))), child: Column(children: [
              GestureDetector(onTap: () => open(best), child: Column(children: [Stack(clipBehavior: Clip.none, children: [Avatar(best.photos.firstOrNull, size: 160), PositionedDirectional(bottom: -14, end: -4, child: Score(best.score!, size: 74))]), const SizedBox(height: 20), NameLine(best, size: 30), Text(whereOf(ref.catalog, best), style: dimText)])),
              const SizedBox(height: 18), Breakdown(best.compatibility!, onUpgrade: () => upgrade(context)),
            ])), const SizedBox(height: 10),
            for (final p in list.skip(1)) ...[InkWell(onTap: () => open(p), child: Padding(padding: const EdgeInsets.symmetric(vertical: 12), child: Row(spacing: 14, children: [Avatar(p.photos.firstOrNull, size: 60), Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [NameLine(p), Text(whereOf(ref.catalog, p), maxLines: 1, overflow: TextOverflow.ellipsis, style: dimText)])), Score(p.score!, size: 52)]))), const Divider()],
          ],
          if (!left) Btn('بازنگری جواب‌هایم', tone: Tone.plain, onTap: quiz),
        ]);
      });
}

class ProfileTab extends ConsumerWidget {
  const ProfileTab({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final me = ref.me, p = me['profile'], sub = me['subscription'], paid = sub['tier'] != 'free', c = ref.catalog, warnings = me['warnings'] as int;
    Widget row(IconData icon, String title, String note, Widget page) => Column(children: [InkWell(onTap: () => go(context, page), child: Padding(padding: const EdgeInsets.symmetric(vertical: 13), child: Row(spacing: 15, children: [Icon(icon, color: C.gold), Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(title), Text(note, style: dimText)])), const Icon(Icons.chevron_right_rounded, color: C.dim)]))), const Divider()]);
    final ink = paid ? C.cream : C.ink;
    return Sheetless(title: 'پروفایل', onRefresh: () => ref.refresh(meProvider.future), children: [
      Center(child: Avatar((me['photos'] as List).firstOrNull?['url'], size: 144)), const SizedBox(height: 10),
      Text('${p['name']}، ${fa(me['age'])}', textAlign: TextAlign.center, style: display(34)), Text('${c.label('cities', p['city_id'])} · ${c.label('intents', p['intent'])}', textAlign: TextAlign.center, style: dimText), const SizedBox(height: 20),
      if (warnings > 0) Container(margin: const EdgeInsets.only(bottom: 16), padding: const EdgeInsets.all(14), decoration: BoxDecoration(borderRadius: BorderRadius.circular(12), border: Border.all(color: C.alert.withValues(alpha: .5))), child: Text('تا حالا ${fa(warnings)} تذکر گرفته‌ای. تکرار تخلف به بسته شدن حساب می‌رسد.', style: const TextStyle(fontSize: 14))),
      Semantics(button: true, child: GestureDetector(onTap: () => go(context, const PremiumPage()), child: Container(padding: const EdgeInsets.all(18), decoration: BoxDecoration(borderRadius: BorderRadius.circular(18), gradient: paid ? null : C.gild, border: paid ? Border.all(color: C.gold.withValues(alpha: .5)) : null), child: Row(spacing: 14, children: [Icon(Icons.workspace_premium_outlined, size: 34, color: ink), Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(paid ? 'اشتراک ${tierNames[sub['tier']]}' : 'NOBLE Premium', style: display(24, color: ink)), Text(paid ? 'تا ${fullDate(sub['until'])}' : 'پسند نامحدود، دیدن همه‌ی علاقه‌مندان و جزئیات سازگاری', style: TextStyle(fontSize: 13, color: ink))]))])))), const SizedBox(height: 12),
      row(Icons.edit_outlined, 'ویرایش پروفایل', 'عکس‌ها، معرفی، پرسش‌ها', const EditPage()),
      row(Icons.verified_outlined, 'تأیید هویت با سلفی', const {'verified': 'تأیید شده', 'pending': 'در حال بررسی', 'none': 'نشان اعتماد کنار نامت'}[me['verification']]!, const VerifyPage()),
      row(Icons.tune_rounded, 'چه کسی را نشانم بده', 'سن، فاصله و فیلترها', const FiltersPage()), row(Icons.settings_outlined, 'تنظیمات و حریم خصوصی', 'دستگاه‌ها، داده‌ها، حذف حساب', const SettingsPage()),
    ]);
  }
}

class EditPage extends ConsumerStatefulWidget {
  const EditPage({super.key});
  @override
  ConsumerState<EditPage> createState() => _EditPageState();
}

class _EditPageState extends ConsumerState<EditPage> {
  late final d = Draft(ref.read(meProvider).requireValue);
  bool busy = false;
  void changed() => setState(() {});
  @override
  void dispose() {
    d.dispose();
    super.dispose();
  }

  Future<void> save() async {
    setState(() => busy = true);
    try {
      await ref.api.put('/profile', d.toJson());
      if (!mounted) return;
      ref..invalidate(meProvider)..invalidate(deckProvider)..invalidate(picksProvider);
      Navigator.pop(context);
    } catch (e) {
      if (mounted) { setState(() => busy = false); await problem(context, e); }
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = ref.catalog;
    return Sheetless(back: true, title: 'ویرایش پروفایل', bottom: Btn('ذخیره', busy: busy, onTap: save), children: [for (final w in [const PhotoGrid(), Field('نام یا نام مستعار', controller: d.name, max: 30), Pick('شهر', options: c.list('cities'), value: d.v['city_id'], onChanged: (v) => setState(() => d.v['city_id'] = v)), ...aboutFields(c, d, changed), ...goalFields(c, d, changed), interestField(c, d, changed)]) Padding(padding: const EdgeInsets.only(bottom: 20), child: w)]);
  }
}
