import 'dart:ui' show ImageFilter;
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
import 'news.dart';
import 'premium.dart';
import 'profile_form.dart';
import 'search.dart';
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
    if (state == AppLifecycleState.resumed) ref..invalidate(meProvider)..invalidate(conversationsProvider)..invalidate(likesProvider)..invalidate(newsProvider)..invalidate(storiesProvider);
  }

  Future<void> more() async {
    final news = (ref.read(newsProvider).value ?? const []).any((n) => n['read_at'] == null);
    final choice = await openSheet<String>(context, title: 'بیشتر', builder: (s) => Column(spacing: 10, children: [
          Btn(news ? 'اعلان‌ها (تازه دارد)' : 'اعلان‌ها', icon: Icons.notifications_none_rounded, tone: Tone.line, onTap: () => Navigator.pop(s, 'news')),
          Btn('چه کسی را نشانم بده', icon: Icons.tune_rounded, tone: Tone.line, onTap: () => Navigator.pop(s, 'filters')),
          Btn('برگرداندن آخرین نفری که رد کردم', icon: Icons.undo_rounded, tone: Tone.line, onTap: () => Navigator.pop(s, 'undo')),
          Btn('تازه کردن پیشنهادها', icon: Icons.refresh_rounded, tone: Tone.line, onTap: () => Navigator.pop(s, 'refresh')),
        ]));
    if (!mounted) return;
    switch (choice) {
      case 'news': go(context, const NewsPage());
      case 'filters': go(context, const FiltersPage());
      case 'undo':
        try {
          final r = await ref.api.post('/likes/rewind');
          if (!mounted) return;
          if (r['person'] != null) ref.read(deckProvider.notifier).putBack(r['person']);
          show(0);
        } catch (e) {
          if (mounted) await problem(context, e);
        }
      case 'refresh':
        ref..invalidate(deckProvider)..invalidate(storiesProvider);
        show(0);
    }
  }

  final shell = GlobalKey<ScaffoldState>();
  void show(int i) => setState(() { tab = i; seen.add(i); });
  @override
  Widget build(BuildContext context) {
    ref.watch(realtimeProvider);
    final unread = (ref.watch(conversationsProvider).value ?? const []).fold<int>(0, (n, c) => n + (c['unread'] as int));
    final likes = ref.watch(likesProvider).value?['total'] as int? ?? 0, news = (ref.watch(newsProvider).value ?? const []).any((n) => n['read_at'] == null);
    final pages = [DiscoverTab(onSearch: () => show(1)), const SearchPage(back: false), MessagesTab(onDiscover: () => show(0))];
    return PopScope(
      canPop: tab == 0, onPopInvokedWithResult: (did, _) { if (!did) show(0); },
      child: Scaffold(
        key: shell, extendBody: true, drawer: const _Menu(), drawerEdgeDragWidth: 0,
        body: IndexedStack(index: tab, children: [for (final (i, p) in pages.indexed) seen.contains(i) ? TickerMode(enabled: i == tab, child: p) : const SizedBox()]),
        bottomNavigationBar: _Bar(at: tab, unread: unread, likes: likes, news: news, onTap: show, onMenu: () => shell.currentState!.openDrawer(), onMore: more),
      ),
    );
  }
}

/// Frosted glass that floats over the page, with a red light where we are: three places between the menu and "more".
class _Bar extends StatelessWidget {
  const _Bar({required this.at, required this.unread, required this.likes, required this.news, required this.onTap, required this.onMenu, required this.onMore});
  final int at, unread, likes;
  final bool news;
  final ValueChanged<int> onTap;
  final VoidCallback onMenu, onMore;
  @override
  Widget build(BuildContext context) => Padding(
        padding: EdgeInsets.fromLTRB(16, 0, 16, 12 + MediaQuery.paddingOf(context).bottom),
        child: Center(heightFactor: 1, child: ConstrainedBox(constraints: const BoxConstraints(maxWidth: 420), child: ClipRRect(
          borderRadius: BorderRadius.circular(34),
          child: BackdropFilter(
            filter: ImageFilter.blur(sigmaX: 22, sigmaY: 22),
            child: Container(
              height: 68, decoration: BoxDecoration(borderRadius: BorderRadius.circular(34), color: const Color(0xA6202021), border: Border.all(color: const Color(0x1FFFFFFF))),
              child: Stack(children: [
                AnimatedAlign(
                  duration: const Duration(milliseconds: 320), curve: Curves.easeOutCubic, alignment: AlignmentDirectional((at - 1) * .8, 0),
                  child: const FractionallySizedBox(widthFactor: .5, heightFactor: 1, child: DecoratedBox(decoration: BoxDecoration(gradient: RadialGradient(radius: 1.25, colors: [Color(0xB3A11C16), Color(0x00A11C16)])))),
                ),
                Row(children: [
                  Expanded(child: _tab(Icons.menu_rounded, likes > 0 ? 'منو، ${fa(likes)} پسند تازه' : 'منو', onMenu, dot: likes > 0)),
                  for (final (i, (icon, label)) in const [(Icons.home_rounded, 'خانه'), (Icons.search_rounded, 'جست‌وجو'), (Icons.chat_rounded, 'پیام‌ها')].indexed)
                    Expanded(child: _tab(icon, label, () => onTap(i), on: i == at, count: i == 2 ? unread : 0)),
                  Expanded(child: _tab(Icons.more_vert_rounded, news ? 'بیشتر، اعلان تازه داری' : 'بیشتر', onMore, dot: news)),
                ]),
              ]),
            ),
          ),
        ))),
      );

  Widget _tab(IconData icon, String label, VoidCallback tap, {bool on = false, int count = 0, bool dot = false}) => Semantics(
        button: true, selected: on, label: count > 0 ? '$label، ${fa(count)} تازه' : label, excludeSemantics: true, onTap: tap,
        child: InkResponse(onTap: tap, radius: 34, child: Center(child: Badge(
          isLabelVisible: count > 0, backgroundColor: C.amber, textColor: C.black, label: Text(fa(count), style: const TextStyle(fontFamily: 'Vazirmatn', fontWeight: FontWeight.w700)),
          child: AnimatedContainer(duration: const Duration(milliseconds: 260), width: 48, height: 48, decoration: BoxDecoration(shape: BoxShape.circle, color: on ? C.red : const Color(0x00A11C16)), child: Stack(alignment: Alignment.center, children: [Icon(icon, size: 25, color: C.cream), if (dot) const PositionedDirectional(top: 9, end: 9, child: CircleAvatar(radius: 4.5, backgroundColor: C.accent))])),
        ))),
      );
}

/// Everything that is not one of the three places in the bar.
class _Menu extends ConsumerWidget {
  const _Menu();
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final me = ref.me, likes = ref.watch(likesProvider).value?['total'] as int? ?? 0;
    final news = (ref.watch(newsProvider).value ?? const []).where((n) => n['read_at'] == null).length;
    Widget row(IconData icon, String title, Widget Function() page, [int n = 0]) => Semantics(button: true, child: InkWell(
          borderRadius: BorderRadius.circular(16), onTap: () { Navigator.pop(context); go(context, page()); },
          child: Padding(padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 13), child: Row(spacing: 16, children: [Icon(icon, size: 23), Expanded(child: Text(title, style: const TextStyle(fontSize: 15.5))), if (n > 0) Badge(backgroundColor: C.red, textColor: C.onFill, label: Text(fa(n), style: const TextStyle(fontFamily: 'Vazirmatn', fontWeight: FontWeight.w700)))])),
        ));
    return Drawer(
      backgroundColor: C.page, width: 300, shape: const RoundedRectangleBorder(borderRadius: BorderRadiusDirectional.horizontal(end: Radius.circular(30))),
      child: SafeArea(child: ListView(padding: const EdgeInsets.fromLTRB(14, 22, 14, 14), children: [
        Padding(padding: const EdgeInsets.symmetric(horizontal: 12), child: Row(spacing: 14, children: [Avatar((me['photos'] as List).firstOrNull?['url'], size: 62), Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text('${me['profile']['name']}، ${fa(me['age'])}', maxLines: 1, overflow: TextOverflow.ellipsis, style: display(25)), Text(placeOf(ref.catalog, me['profile']['city_id']), maxLines: 1, overflow: TextOverflow.ellipsis, style: dimText)]))])),
        const SizedBox(height: 22),
        row(Icons.person_outline_rounded, 'پروفایل من', () => const ProfileTab()),
        row(Icons.favorite_outline_rounded, 'علاقه‌ها', () => Builder(builder: (context) => LikesTab(onEdit: () => go(context, const EditPage()))), likes),
        row(Icons.auto_awesome_outlined, 'سازگاری', () => const CompatibilityTab()),
        row(Icons.notifications_none_rounded, 'اعلان‌ها', () => const NewsPage(), news),
        row(Icons.workspace_premium_outlined, 'NOBLE Premium', () => const PremiumPage()),
        row(Icons.settings_outlined, 'تنظیمات و حریم خصوصی', () => const SettingsPage()),
        const SizedBox(height: 26), const Center(child: Wordmark(size: 19)),
      ])),
    );
  }
}

class LikesTab extends ConsumerWidget {
  const LikesTab({super.key, required this.onEdit});
  final VoidCallback onEdit;
  @override
  Widget build(BuildContext context, WidgetRef ref) => Loaded(ref.watch(likesProvider), retry: () => ref.invalidate(likesProvider), builder: (d) {
        final list = people(d['people']), locked = (d['total'] as int) - list.length;
        return Sheetless(back: true, title: 'علاقه‌ها', onRefresh: () => ref.refresh(likesProvider.future), children: d['total'] == 0
            ? [const SizedBox(height: 60), Blank('هنوز پسندی نرسیده', note: 'جواب دادن به یکی دو پرسش در پروفایلت، شروع گفتگو را برای دیگران آسان‌تر می‌کند.', action: 'کامل کردن پروفایل', onAction: onEdit)]
            : [
                PeopleGrid(list, onOpen: (p) => openPerson(context, ref, p, () => ref.invalidate(likesProvider))),
                if (locked > 0) Container(margin: const EdgeInsets.only(top: 18), padding: const EdgeInsets.all(20), decoration: BoxDecoration(borderRadius: BorderRadius.circular(18), border: Border.all(color: C.accent.withValues(alpha: .4))), child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, spacing: 10, children: [Text('${fa(locked)} نفر دیگر تو را پسندیده‌اند', style: display(26)), const Text('هر روز یکی را رایگان نشانت می‌دهیم. با اشتراک ویژه همه را یکجا می‌بینی.', style: TextStyle(color: C.dim)), Btn('دیدن همه', onTap: () => upgrade(context))])),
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
        return Sheetless(title: 'پیام‌ها', onRefresh: () => ref.refresh(conversationsProvider.future), children: [
          if (all.isEmpty) ...[const SizedBox(height: 60), Blank('هنوز گفتگویی نداری', note: 'در پروفایل هر کسی «پیام» را بزن و شروع کن.', action: 'دیدن آدم‌ها', onAction: onDiscover)],
          if (fresh.isNotEmpty) ...[
            Text('تازه آشنا شدید', style: display(24)), const SizedBox(height: 10),
            SizedBox(height: 116, child: ListView(scrollDirection: Axis.horizontal, children: [for (final c in fresh) Padding(padding: const EdgeInsetsDirectional.only(end: 16), child: InkWell(onTap: () => open(c), child: Column(children: [Avatar(Person(c['person']).photos.firstOrNull, size: 78), Text(c['person']['name'], style: const TextStyle(fontSize: 13))])))])), const SizedBox(height: 14),
          ],
          for (final c in talks) ...[
            InkWell(onTap: () => open(c), child: Padding(padding: const EdgeInsets.symmetric(vertical: 12), child: Row(spacing: 14, children: [
              Avatar(Person(c['person']).photos.firstOrNull, size: 60),
              Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Row(children: [Expanded(child: NameLine(Person(c['person']))), Text(when(c['last']['at']), style: const TextStyle(color: C.dim, fontSize: 12))]),
                Row(children: [Expanded(child: Text('${c['last']['mine'] ? 'تو: ' : ''}${c['last']['body']}', maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 14, color: c['unread'] > 0 ? C.cream : C.dim, fontWeight: c['unread'] > 0 ? FontWeight.w700 : null))), if (c['unread'] > 0) Badge(backgroundColor: C.accent, textColor: C.onFill, label: Text(fa(c['unread']), semanticsLabel: '${fa(c['unread'])} پیام نخوانده', style: const TextStyle(fontFamily: 'Vazirmatn', fontWeight: FontWeight.w700)))]),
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
        return Sheetless(back: true, title: 'سازگاری', onRefresh: () => ref.refresh(picksProvider.future), children: [
          const Text('کسانی که بر اساس حرف‌های خودتان بیشترین همخوانی را با تو دارند. اشتراک کسی در این ترتیب اثر ندارد.', style: TextStyle(color: C.dim)), const SizedBox(height: 18),
          if (left) Padding(padding: const EdgeInsets.only(bottom: 18), child: Cream(child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, spacing: 10, children: [Text('ارزش‌هایت را بگو', style: display(29, color: C.cream)), Text('با ${fa(d['questions'])} پرسش کوتاه، درصدها از حدس به واقعیت نزدیک‌تر می‌شوند.', style: const TextStyle(color: C.cream)), Btn(d['answered'] > 0 ? 'ادامه‌ی پرسش‌ها' : 'شروع پرسش‌ها', tone: Tone.accent, onTap: quiz)]))),
          if (best == null) const Blank('هنوز کسی نیست', note: 'وقتی آدم‌های هم‌هدف در محدوده‌ی تو باشند، این‌جا می‌بینی‌شان.') else ...[
            Container(padding: const EdgeInsets.all(20), decoration: BoxDecoration(borderRadius: BorderRadius.circular(24), border: Border.all(color: C.accent.withValues(alpha: .4))), child: Column(children: [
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
    Widget row(IconData icon, String title, String note, Widget page) => Column(children: [InkWell(onTap: () => go(context, page), child: Padding(padding: const EdgeInsets.symmetric(vertical: 13), child: Row(spacing: 15, children: [Icon(icon, color: C.accent), Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(title), Text(note, style: dimText)])), const Icon(Icons.chevron_right_rounded, color: C.dim)]))), const Divider()]);
    final ink = paid ? C.cream : C.onFill;
    return Sheetless(back: true, title: 'پروفایل', onRefresh: () => ref.refresh(meProvider.future), children: [
      Center(child: Avatar((me['photos'] as List).firstOrNull?['url'], size: 144)), const SizedBox(height: 10),
      Text('${p['name']}، ${fa(me['age'])}', textAlign: TextAlign.center, style: display(34)), Text('${placeOf(c, p['city_id'])} · ${c.label('intents', p['intent'])}', textAlign: TextAlign.center, style: dimText), const SizedBox(height: 20),
      if (warnings > 0) Container(margin: const EdgeInsets.only(bottom: 16), padding: const EdgeInsets.all(14), decoration: BoxDecoration(borderRadius: BorderRadius.circular(12), border: Border.all(color: C.alert.withValues(alpha: .5))), child: Text('تا حالا ${fa(warnings)} تذکر گرفته‌ای. تکرار تخلف به بسته شدن حساب می‌رسد.', style: const TextStyle(fontSize: 14))),
      Semantics(button: true, child: GestureDetector(onTap: () => go(context, const PremiumPage()), child: Container(padding: const EdgeInsets.all(18), decoration: BoxDecoration(borderRadius: BorderRadius.circular(18), gradient: paid ? null : C.fill, border: paid ? Border.all(color: C.accent.withValues(alpha: .5)) : null), child: Row(spacing: 14, children: [Icon(Icons.workspace_premium_outlined, size: 34, color: ink), Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(paid ? 'اشتراک ${tierNames[sub['tier']]}' : 'NOBLE Premium', style: display(24, color: ink)), Text(paid ? 'تا ${fullDate(sub['until'])}' : 'پسند نامحدود، دیدن همه‌ی علاقه‌مندان و جزئیات سازگاری', style: TextStyle(fontSize: 13, color: ink))]))])))), const SizedBox(height: 12),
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
    return Sheetless(back: true, title: 'ویرایش پروفایل', bottom: Btn('ذخیره', busy: busy, onTap: save), children: [for (final w in [const PhotoGrid(), Field('نام یا نام مستعار', controller: d.name, max: 30), Place(d, onChanged: changed), ...aboutFields(c, d, changed), ...goalFields(c, d, changed), interestField(c, d, changed)]) Padding(padding: const EdgeInsets.only(bottom: 20), child: w)]);
  }
}
