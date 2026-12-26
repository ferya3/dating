import 'dart:math';
import 'dart:ui' show PointerDeviceKind;
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import '../core/api.dart';
import '../core/fa.dart';
import '../core/state.dart';
import '../core/theme.dart';
import '../widgets/person.dart';
import '../widgets/ui.dart';
import 'actions.dart';
import 'chat.dart';
import 'news.dart';
import 'settings.dart';
import 'tabs.dart';

class DiscoverTab extends ConsumerStatefulWidget {
  const DiscoverTab({super.key, required this.onMenu, required this.onSearch});
  final VoidCallback onMenu, onSearch;
  @override
  ConsumerState<DiscoverTab> createState() => _DiscoverTabState();
}

class _DiscoverTabState extends ConsumerState<DiscoverTab> {
  bool busy = false;
  void drop(Person p) => ref.read(deckProvider.notifier).drop(p.id);

  Future<void> like(Person p) async {
    if (busy) return;
    setState(() => busy = true);
    HapticFeedback.lightImpact();
    final done = await swipe(context, ref, p, 'like');
    if (!mounted) return;
    setState(() => busy = false);
    if (done) drop(p);
  }

  Future<void> undo() async {
    try {
      final r = await ref.api.post('/likes/rewind');
      if (r['person'] != null && mounted) ref.read(deckProvider.notifier).putBack(r['person']);
    } catch (e) {
      if (mounted) await problem(context, e);
    }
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
      case 'undo': await undo();
      case 'refresh': ref.invalidate(deckProvider);
    }
  }

  @override
  Widget build(BuildContext context) {
    final mine = ref.me['photos'] as List, approved = mine.any((p) => p['status'] == 'approved');
    final talks = ref.watch(conversationsProvider).value ?? const <Json>[], deck = ref.watch(deckProvider);
    final near = people(deck.value?['people'] ?? const []);
    final news = (ref.watch(newsProvider).value ?? const []).any((n) => n['read_at'] == null), likes = ref.watch(likesProvider).value?['total'] as int? ?? 0;
    final sort = ref.watch(sortProvider), bar = MediaQuery.paddingOf(context).bottom;
    Widget dot(Widget child, bool on) => Stack(children: [child, if (on) const PositionedDirectional(top: 2, end: 2, child: IgnorePointer(child: CircleAvatar(radius: 6, backgroundColor: C.black, child: CircleAvatar(radius: 4.5, backgroundColor: C.accent))))]);
    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: LayoutBuilder(builder: (context, box) {
          final rest = 80.0 + 104 + 72 + 62 + (approved ? 0 : 62);
          return RefreshIndicator(
            color: C.cream, backgroundColor: C.stone,
            onRefresh: () { ref..invalidate(conversationsProvider)..invalidate(newsProvider)..invalidate(likesProvider); return ref.refresh(deckProvider.future); },
            child: SingleChildScrollView(
              physics: const AlwaysScrollableScrollPhysics(),
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                SizedBox(height: 80, child: Padding(padding: const EdgeInsets.symmetric(horizontal: 20), child: Row(children: [
                  dot(RoundBtn(likes > 0 ? 'منو، ${fa(likes)} پسند تازه' : 'منو', Icons.menu_rounded, onTap: widget.onMenu), likes > 0), const SizedBox(width: 14),
                  Expanded(child: Semantics(header: true, child: const Text('خانه', style: TextStyle(fontSize: 27, height: 1.4)))),
                  dot(RoundBtn(news ? 'بیشتر، اعلان تازه داری' : 'بیشتر', Icons.more_vert_rounded, onTap: more), news),
                ]))),
                SizedBox(height: 104, child: ListView(scrollDirection: Axis.horizontal, padding: const EdgeInsets.symmetric(horizontal: 13), children: [
                  _Face(mine.firstOrNull?['url'], 'تو', hint: 'عکس‌ها و پروفایل خودت', plus: true, onTap: () => go(context, const EditPage())),
                  for (final c in talks.take(8)) _Face.talk(c, onTap: () => go(context, ChatPage(id: c['id'], person: Person(c['person'])))),
                  for (final p in near.take(max(0, 10 - talks.length))) _Face(p.photos.firstOrNull, p.name, ring: C.red, hint: 'دیدن پروفایل ${p.name}', onTap: () => openPerson(context, ref, p, () => drop(p))),
                ])),
                SizedBox(height: 72, child: Center(child: Padding(padding: const EdgeInsets.symmetric(horizontal: 20), child: _SearchBar(onSearch: widget.onSearch)))),
                SizedBox(height: 62, child: ListView(scrollDirection: Axis.horizontal, padding: const EdgeInsets.fromLTRB(20, 8, 20, 10), children: [
                  for (final (id, label) in const [('all', 'همه'), ('new', 'تازه‌ها'), ('nearby', 'نزدیک'), ('popular', 'محبوب')]) Padding(padding: const EdgeInsetsDirectional.only(end: 11), child: _Sort(label, on: id == sort, onTap: () => ref.read(sortProvider.notifier).pick(id))),
                ])),
                if (!approved) Container(height: 50, margin: const EdgeInsets.fromLTRB(20, 0, 20, 12), padding: const EdgeInsets.symmetric(horizontal: 14), alignment: Alignment.center, decoration: BoxDecoration(borderRadius: BorderRadius.circular(25), color: C.coal), child: const FittedBox(child: Text('بعد از تأیید عکست، دیگران هم تو را می‌بینند.', style: TextStyle(fontSize: 13)))),
                // The card runs on behind the bar; what is written on it stays above.
                SizedBox(height: max(400, box.maxHeight - rest), child: Loaded(deck, retry: () => ref.invalidate(deckProvider), builder: (d) {
                  final list = people(d['people']);
                  Widget blank(String title, String note, String action, Widget page) => Padding(padding: EdgeInsets.only(bottom: bar), child: Blank(title, note: note, action: action, onAction: () => go(context, page)));
                  if (d['reason'] == 'hidden') return blank('پروفایلت پنهان است', 'تا وقتی پنهانی، نه دیده می‌شوی و نه کسی را می‌بینی.', 'تنظیمات حریم خصوصی', const SettingsPage());
                  if (list.isEmpty) return blank('فعلاً کس دیگری نیست', 'استان یا فیلترهایت را کمی بازتر کن، یا فردا دوباره سر بزن.', 'تغییر فیلترها', const FiltersPage());
                  return Carousel(list, key: ValueKey(d['sort']), builder: (p, near) => PersonCard(p, key: ValueKey(p.id), near: near, foot: bar, onOpen: () => openPerson(context, ref, p, () => drop(p)), onMessage: () => openChat(context, ref, p), onLike: busy ? null : () => like(p)));
                })),
              ]),
            ),
          );
        }),
      ),
    );
  }
}

/// A round picture with a ring and a name: you, the people you talk to, then the people suggested.
class _Face extends StatelessWidget {
  const _Face(this.url, this.name, {required this.hint, required this.onTap, this.ring, this.plus = false, this.count = 0});
  factory _Face.talk(Json c, {required VoidCallback onTap}) {
    final p = Person(c['person']), n = c['unread'] as int;
    return _Face(p.photos.firstOrNull, p.name, ring: n > 0 ? C.amber : C.red, count: n, hint: n > 0 ? 'گفتگو با ${p.name}، ${fa(n)} پیام نخوانده' : 'گفتگو با ${p.name}', onTap: onTap);
  }
  final String? url;
  final String name, hint;
  final VoidCallback onTap;
  final Color? ring;
  final bool plus;
  final int count;
  @override
  Widget build(BuildContext context) => Semantics(
        button: true, label: hint, excludeSemantics: true, onTap: onTap,
        child: InkWell(borderRadius: BorderRadius.circular(20), onTap: onTap, child: SizedBox(width: 84, child: Column(children: [
          SizedBox(width: 74, height: 74, child: Stack(children: [
            Container(padding: const EdgeInsets.all(3), decoration: BoxDecoration(shape: BoxShape.circle, border: ring == null ? null : Border.all(color: ring!, width: 1.8)), child: ClipOval(child: SizedBox.expand(child: Pic(url)))),
            if (plus) const PositionedDirectional(bottom: 2, end: 2, child: CircleAvatar(radius: 11, backgroundColor: C.black, child: CircleAvatar(radius: 9, backgroundColor: C.red, child: Icon(Icons.add_rounded, size: 14, color: C.cream)))),
            if (count > 0) PositionedDirectional(top: 0, end: 0, child: CircleAvatar(radius: 10, backgroundColor: C.amber, child: Text(fa(count), style: const TextStyle(fontSize: 12, height: 1.3, color: C.black, fontWeight: FontWeight.w700)))),
          ])),
          const SizedBox(height: 4), Text(name, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 13, height: 1.5)),
        ]))),
      );
}

/// Search, and what the deck is narrowed to. The province changes right here; the rest is one tap away.
class _SearchBar extends ConsumerWidget {
  const _SearchBar({required this.onSearch});
  final VoidCallback onSearch;
  Future<void> province(BuildContext context, WidgetRef ref) async {
    final wish = Json.from(ref.read(meProvider).requireValue['preferences'])..remove('seeking');
    final options = ref.read(catalogProvider).requireValue.list('provinces');
    final v = await openSheet<String>(context, title: 'از کدام استان؟', builder: (sheet) => Choices('فقط کسانی را می‌بینی که در این استان زندگی می‌کنند.', options: [{'id': '', 'label': 'همه‌ی استان‌ها'}, ...options], value: [wish['province'] ?? ''], onChanged: (v) => Navigator.pop(sheet, v.firstOrNull ?? '')));
    if (v == null || v == (wish['province'] ?? '') || !context.mounted) return;
    try {
      await ref.api.put('/preferences', {...wish, 'province': v == '' ? null : v});
      ref..invalidate(meProvider)..invalidate(deckProvider)..invalidate(picksProvider);
    } catch (e) {
      if (context.mounted) await problem(context, e);
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final at = ref.me['preferences']['province'] as String?, name = at == null ? 'همه‌ی استان‌ها' : ref.catalog.label('provinces', at);
    return Material(
      color: C.stone, borderRadius: BorderRadius.circular(28), clipBehavior: Clip.antiAlias,
      child: SizedBox(height: 54, child: Row(children: [
        Expanded(child: Semantics(button: true, child: InkWell(onTap: onSearch, child: const Padding(padding: EdgeInsetsDirectional.only(start: 18), child: Row(spacing: 12, children: [Icon(Icons.search_rounded, size: 25), Text('جست‌وجو', style: TextStyle(fontSize: 14, color: Color(0xFFD0CECE)))]))))),
        Semantics(button: true, label: 'استان: $name', excludeSemantics: true, onTap: () => province(context, ref), child: InkWell(onTap: () => province(context, ref), child: Padding(padding: const EdgeInsets.symmetric(horizontal: 8), child: Row(spacing: 4, children: [
          const Icon(Icons.location_on_rounded, size: 17, color: C.accent), ConstrainedBox(constraints: const BoxConstraints(maxWidth: 130), child: Text(name, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 13))), const Icon(Icons.expand_more_rounded, size: 18),
        ])))),
        RoundBtn('فیلترها', Icons.tune_rounded, bare: true, onTap: () => go(context, const FiltersPage())), const SizedBox(width: 6),
      ])),
    );
  }
}

class _Sort extends StatelessWidget {
  const _Sort(this.label, {required this.on, required this.onTap});
  final String label;
  final bool on;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) => Semantics(
        container: true, button: true, selected: on,
        child: Material(color: on ? C.red : C.stone, borderRadius: BorderRadius.circular(24), clipBehavior: Clip.antiAlias, child: InkWell(onTap: onTap, child: Padding(padding: const EdgeInsets.symmetric(horizontal: 21), child: Center(child: Text(label, style: const TextStyle(fontSize: 14, height: 1.4)))))),
      );
}

/// One card in the middle and its neighbours looking in from the sides. It goes round, so there is always someone on both.
class Carousel extends StatefulWidget {
  const Carousel(this.list, {super.key, required this.builder});
  final List<Person> list;
  final Widget Function(Person, double near) builder;
  @override
  State<Carousel> createState() => _CarouselState();
}

class _CarouselState extends State<Carousel> {
  static const _turns = 500;
  PageController? pages;
  double part = 0;
  bool get round => widget.list.length > 2;
  int home(int index) => round ? widget.list.length * _turns + index : index;

  @override
  void didUpdateWidget(Carousel old) {
    super.didUpdateWidget(old);
    final p = pages;
    if (p == null || !p.hasClients || old.list.length == widget.list.length && old.list.first.id == widget.list.first.id) return;
    final was = old.list[(p.page ?? 0).round() % old.list.length].id, still = widget.list.indexWhere((x) => x.id == was);
    final gone = old.list.indexWhere((x) => x.id == was);
    // Stay with the same person; if it is they who left, the next one takes the place.
    final to = widget.list.length > old.list.length ? 0 : still >= 0 ? still : gone % widget.list.length;
    WidgetsBinding.instance.addPostFrameCallback((_) { if (mounted && p.hasClients) p.jumpToPage(home(to)); });
  }

  @override
  void dispose() {
    pages?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => LayoutBuilder(builder: (context, box) {
        final want = (min(box.maxWidth * .745, 380.0) / box.maxWidth);
        if (pages == null || (want - part).abs() > .001) {
          final old = pages, at = old != null && old.hasClients ? old.page!.round() : home(0);
          part = want;
          pages = PageController(viewportFraction: want, initialPage: at);
          if (old != null) WidgetsBinding.instance.addPostFrameCallback((_) => old.dispose());
        }
        final c = pages!;
        return ScrollConfiguration(behavior: ScrollConfiguration.of(context).copyWith(dragDevices: PointerDeviceKind.values.toSet(), scrollbars: false), child: PageView.builder(
          controller: c, itemCount: round ? null : widget.list.length, clipBehavior: Clip.none,
          itemBuilder: (context, i) => AnimatedBuilder(
            animation: c,
            builder: (context, _) {
              final at = c.hasClients && c.position.haveDimensions ? c.page! : c.initialPage.toDouble();
              final near = (1 - (at - i).abs()).clamp(0.0, 1.0);
              return Padding(padding: const EdgeInsets.symmetric(horizontal: 9), child: near >= .5
                  ? widget.builder(widget.list[i % widget.list.length], near)
                  // A neighbour is not used from the side: touching it brings it to the middle.
                  : ExcludeSemantics(child: GestureDetector(behavior: HitTestBehavior.opaque, onTap: () => c.animateToPage(i, duration: const Duration(milliseconds: 380), curve: Curves.easeOutCubic), child: AbsorbPointer(child: widget.builder(widget.list[i % widget.list.length], near)))));
            },
          ),
        ));
      });
}

/// The photo is the card. Its sides turn the pages when there is more than one; the rest opens the profile.
class PersonCard extends ConsumerStatefulWidget {
  const PersonCard(this.p, {super.key, required this.near, required this.foot, required this.onOpen, required this.onMessage, required this.onLike});
  final Person p;

  /// 1 in the middle, 0 at the sides; and how much of the bottom lies behind the bar.
  final double near, foot;
  final VoidCallback onOpen, onMessage;
  final VoidCallback? onLike;
  @override
  ConsumerState<PersonCard> createState() => _PersonCardState();
}

class _PersonCardState extends ConsumerState<PersonCard> {
  int at = 0;
  @override
  Widget build(BuildContext context) {
    final p = widget.p, n = p.photos.length, i = n == 0 ? 0 : at % n;
    void tap(TapUpDetails d, double width) {
      final x = d.localPosition.dx / width;
      if (n < 2 || x > .34 && x < .66) return widget.onOpen();
      setState(() => at = (i + (x < .5 ? 1 : n - 1)) % n); // onwards is to the left, as one reads
    }

    return ClipRRect(
      borderRadius: const BorderRadius.vertical(top: Radius.circular(26)),
      child: LayoutBuilder(builder: (context, box) => Stack(fit: StackFit.expand, children: [
        Semantics(button: true, label: 'دیدن پروفایل ${p.name}', excludeSemantics: true, onTap: widget.onOpen, child: GestureDetector(onTapUp: (d) => tap(d, box.maxWidth), child: Pic(p.photos.elementAtOrNull(i)))),
        const IgnorePointer(child: DecoratedBox(decoration: BoxDecoration(gradient: LinearGradient(begin: Alignment.bottomCenter, end: Alignment.topCenter, colors: [Color(0xF2070707), Color(0xA6070707), Color(0x00070707)], stops: [0, .32, .6])))),
        if (n > 1) Positioned(top: 13, left: 16, right: 16, child: IgnorePointer(child: Row(spacing: 6, children: [for (var k = 0; k < n; k++) Expanded(child: Container(height: 4, decoration: BoxDecoration(borderRadius: BorderRadius.circular(3), color: k == i ? const Color(0xFFC4281F) : const Color(0x73FFFFFF))))]))),
        PositionedDirectional(
          start: 18, end: 14, bottom: widget.foot + 16,
          child: Opacity(opacity: .35 + .65 * widget.near, child: Row(crossAxisAlignment: CrossAxisAlignment.end, spacing: 10, children: [
            Expanded(child: IgnorePointer(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(children: [Flexible(child: Text.rich(TextSpan(text: '${p.name}، ${fa(p.age)}', children: const [TextSpan(text: ' ساله', style: TextStyle(fontSize: 14))]), maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 25, height: 1.5))), if (p.verified) const Padding(padding: EdgeInsetsDirectional.only(start: 6), child: Icon(Icons.verified_rounded, size: 19, color: C.amber, semanticLabel: 'هویت تأییدشده'))]),
              Text(placeOf(ref.catalog, p.raw['city']), maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 13.5, height: 1.6, color: Color(0xFFDAD7D6))),
              if (p.score != null) Text('${fa(p.score!)}٪ سازگار با تو', style: const TextStyle(fontSize: 13.5, height: 1.6, color: Color(0xFFDAD7D6))),
            ]))),
            Column(mainAxisSize: MainAxisSize.min, spacing: 14, children: [
              RoundBtn('پسندیدن ${p.name}', Icons.favorite_rounded, size: 52, onTap: widget.onLike),
              RoundBtn('پیام، ${p.name}', Icons.chat_rounded, size: 52, onTap: widget.onMessage),
            ]),
          ])),
        ),
      ])),
    );
  }
}
