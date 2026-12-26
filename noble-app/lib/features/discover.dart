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
import 'search.dart';
import 'settings.dart';

class DiscoverTab extends ConsumerStatefulWidget {
  const DiscoverTab({super.key, required this.onMessages});
  final VoidCallback onMessages;
  @override
  ConsumerState<DiscoverTab> createState() => _DiscoverTabState();
}

class _DiscoverTabState extends ConsumerState<DiscoverTab> {
  bool busy = false;
  void drop(Person p) => ref.read(deckProvider.notifier).drop(p.id);

  Future<void> pass(Person p) async {
    if (busy) return;
    setState(() => busy = true);
    HapticFeedback.selectionClick();
    final done = await swipe(context, ref, p, 'pass');
    if (!mounted) return;
    setState(() => busy = false);
    if (!done) return;
    drop(p);
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(
        behavior: SnackBarBehavior.floating, backgroundColor: C.stone, duration: const Duration(seconds: 5), persist: false,
        content: Text('از ${p.name} رد شدی.', style: const TextStyle(fontFamily: 'Vazirmatn', color: C.cream)), action: SnackBarAction(label: 'برگرداندن', textColor: C.gold, onPressed: undo),
      ));
  }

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

  @override
  Widget build(BuildContext context) {
    final approved = (ref.me['photos'] as List).any((p) => p['status'] == 'approved');
    final talks = ref.watch(conversationsProvider).value ?? const <Json>[];
    final news = (ref.watch(newsProvider).value ?? const []).any((n) => n['read_at'] == null);
    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: Column(children: [
          Container(
            height: 58, padding: const EdgeInsets.symmetric(horizontal: 12), decoration: const BoxDecoration(border: Border(bottom: BorderSide(color: Color(0x803D4246)))),
            child: Row(children: [
              const SizedBox(width: 84), const Expanded(child: Center(child: Wordmark(size: 25))),
              RoundBtn('جست‌وجو', Icons.search_rounded, size: 42, bare: true, tint: C.gold, onTap: () => go(context, const SearchPage())),
              Stack(children: [RoundBtn(news ? 'اعلان‌ها، تازه دارد' : 'اعلان‌ها', Icons.notifications_none_rounded, size: 42, bare: true, tint: C.gold, onTap: () => go(context, const NewsPage())), if (news) const Positioned(top: 9, right: 10, child: IgnorePointer(child: CircleAvatar(radius: 4, backgroundColor: Color(0xFFFF5A5F))))]),
            ]),
          ),
          Expanded(
            child: LayoutBuilder(builder: (context, box) {
              final rest = 60.0 + 14 + (talks.isEmpty ? 0 : 102) + (approved ? 0 : 62);
              return RefreshIndicator(
                color: C.gold, backgroundColor: C.stone,
                onRefresh: () { ref..invalidate(conversationsProvider)..invalidate(newsProvider); return ref.refresh(deckProvider.future); },
                child: SingleChildScrollView(
                  physics: const AlwaysScrollableScrollPhysics(),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                    if (talks.isNotEmpty) SizedBox(height: 102, child: ListView(scrollDirection: Axis.horizontal, padding: const EdgeInsets.fromLTRB(10, 12, 10, 0), children: [for (final c in talks.take(12)) _Talk(c)])),
                    const SizedBox(height: 60, child: _Wishes()),
                    if (!approved) Container(height: 50, margin: const EdgeInsets.fromLTRB(20, 0, 20, 12), padding: const EdgeInsets.symmetric(horizontal: 14), alignment: Alignment.center, decoration: BoxDecoration(borderRadius: BorderRadius.circular(14), border: Border.all(color: C.gold.withValues(alpha: .4))), child: const FittedBox(child: Text('بعد از تأیید عکست، دیگران هم تو را می‌بینند.', style: TextStyle(fontSize: 13)))),
                    SizedBox(height: max(420, box.maxHeight - rest), child: Loaded(ref.watch(deckProvider), retry: () => ref.invalidate(deckProvider), builder: (d) {
                      final list = people(d['people']);
                      if (d['reason'] == 'hidden') return Blank('پروفایلت پنهان است', note: 'تا وقتی پنهانی، نه دیده می‌شوی و نه کسی را می‌بینی.', action: 'تنظیمات حریم خصوصی', onAction: () => go(context, const SettingsPage()));
                      if (list.isEmpty) return Blank('فعلاً کس دیگری نیست', note: 'استان یا فیلترهایت را کمی بازتر کن، یا فردا دوباره سر بزن.', action: 'تغییر فیلترها', onAction: () => go(context, const FiltersPage()));
                      return Carousel(list, builder: (p, near) => PersonCard(p, near: near, onOpen: () => openPerson(context, ref, p, () => drop(p)), onMessage: () => openChat(context, ref, p), onPass: busy ? null : () => pass(p), onLike: busy ? null : () => like(p)));
                    })),
                    const SizedBox(height: 14),
                  ]),
                ),
              );
            }),
          ),
        ]),
      ),
    );
  }
}

/// What the deck is narrowed to. The province changes right here; the rest is one tap away.
class _Wishes extends ConsumerWidget {
  const _Wishes();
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
    final wish = ref.me['preferences'], at = wish['province'] as String?;
    void more() => go(context, const FiltersPage());
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 18),
      child: Row(spacing: 9, children: [
        Expanded(child: Row(spacing: 9, children: [
          Flexible(child: _Chip(at == null ? 'همه‌ی استان‌ها' : ref.catalog.label('provinces', at), Icons.location_on_outlined, on: at != null, opens: true, onTap: () => province(context, ref))),
          _Chip('${fa(wish['age_min'])} تا ${fa(wish['age_max'])} سال', null, onTap: more),
        ])),
        RoundBtn('فیلترها', Icons.tune_rounded, size: 40, onTap: more),
      ]),
    );
  }
}

class _Chip extends StatelessWidget {
  const _Chip(this.label, this.icon, {required this.onTap, this.on = false, this.opens = false});
  final String label;
  final IconData? icon;
  final VoidCallback onTap;
  final bool on, opens;
  @override
  Widget build(BuildContext context) => Semantics(
        container: true, button: true,
        child: Material(
          color: Colors.transparent,
          child: Ink(
            height: 40, decoration: BoxDecoration(borderRadius: BorderRadius.circular(30), color: on ? C.gold.withValues(alpha: .14) : C.coal, border: Border.all(color: on ? C.gold : C.line)),
            child: InkWell(borderRadius: BorderRadius.circular(30), onTap: onTap, child: Padding(padding: const EdgeInsets.symmetric(horizontal: 13), child: Row(mainAxisSize: MainAxisSize.min, spacing: 6, children: [
              if (icon != null) Icon(icon, size: 18, color: C.gold), Flexible(child: Text(label, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 13.5, height: 1.4, color: on ? C.gold : C.cream))), if (opens) const Icon(Icons.expand_more_rounded, size: 18, color: C.dim),
            ]))),
          ),
        ),
      );
}

class _Talk extends StatelessWidget {
  const _Talk(this.c);
  final Json c;
  @override
  Widget build(BuildContext context) {
    final p = Person(c['person']), n = c['unread'] as int;
    return Semantics(
      button: true, label: n > 0 ? 'گفتگو با ${p.name}، ${fa(n)} پیام نخوانده' : 'گفتگو با ${p.name}', excludeSemantics: true,
      child: InkWell(
        borderRadius: BorderRadius.circular(18), onTap: () => go(context, ChatPage(id: c['id'], person: p)),
        child: SizedBox(width: 86, child: Column(children: [
          Badge(
            isLabelVisible: n > 0, offset: const Offset(-2, 0), backgroundColor: const Color(0xFFEBCB80), textColor: C.ink, largeSize: 20, label: Text(fa(n), style: const TextStyle(fontFamily: 'Vazirmatn', fontWeight: FontWeight.w700)),
            child: Container(padding: const EdgeInsets.all(2.5), decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: n > 0 ? C.gold : C.line, width: 1.6)), child: ClipOval(child: SizedBox.square(dimension: 58, child: Pic(p.photos.firstOrNull)))),
          ),
          const SizedBox(height: 3), Text(p.name, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 12.5, height: 1.4)),
        ])),
      ),
    );
  }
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
        final want = (min(box.maxWidth * .86, 400.0) / box.maxWidth);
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
              return Padding(padding: EdgeInsets.symmetric(horizontal: 6, vertical: 2 + 22 * (1 - near)), child: ExcludeSemantics(excluding: near < .5, child: widget.builder(widget.list[i % widget.list.length], near)));
            },
          ),
        ));
      });
}

/// The photo is the card. Everything else lies on it, dark enough below to be read on any picture.
class PersonCard extends ConsumerWidget {
  const PersonCard(this.p, {super.key, required this.near, required this.onOpen, required this.onMessage, required this.onPass, required this.onLike});
  final Person p;
  final double near;
  final VoidCallback onOpen, onMessage;
  final VoidCallback? onPass, onLike;
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = ref.catalog, bio = (p.raw['bio'] ?? '') as String;
    final interests = [...p.shared, ...p.interests.where((i) => !p.shared.contains(i))].take(3);
    final about = [if ((p.raw['job'] ?? '') != '') p.raw['job'] as String, placeOf(c, p.raw['city'])].join(' · ');
    const soft = TextStyle(fontSize: 14, height: 1.6, color: Color(0xFFE3E0DA));
    Widget glass(Widget child, {bool gold = false}) => Container(padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5), decoration: BoxDecoration(borderRadius: BorderRadius.circular(30), color: const Color(0x99141618), border: Border.all(color: gold ? C.gold.withValues(alpha: .8) : const Color(0x33FFFFFF))), child: child);
    return Container(
      decoration: BoxDecoration(borderRadius: BorderRadius.circular(28), color: C.coal, boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: .5 * near), blurRadius: 30, offset: const Offset(0, 12))]),
      foregroundDecoration: BoxDecoration(borderRadius: BorderRadius.circular(28), border: Border.all(color: Color.lerp(const Color(0x003D4246), C.gold, near)!.withValues(alpha: .75 * near), width: 1.2)),
      clipBehavior: Clip.antiAlias,
      child: Stack(fit: StackFit.expand, children: [
        Semantics(button: true, label: 'دیدن پروفایل ${p.name}', excludeSemantics: true, onTap: onOpen, child: GestureDetector(onTap: onOpen, child: Pic(p.photos.firstOrNull))),
        const IgnorePointer(child: DecoratedBox(decoration: BoxDecoration(gradient: LinearGradient(begin: Alignment.bottomCenter, end: Alignment.topCenter, colors: [Color(0xFA101214), Color(0xE0101214), Color(0x00101214)], stops: [0, .32, .66])))),
        PositionedDirectional(top: 14, start: 14, child: IgnorePointer(child: glass(Row(mainAxisSize: MainAxisSize.min, spacing: 7, children: [if (p.raw['recently_active'] == true) const CircleAvatar(radius: 4, backgroundColor: Color(0xFF7ED08A)), Text(c.label('intents', p.raw['intent']), style: const TextStyle(fontSize: 13, height: 1.5))])))),
        if (p.score != null) PositionedDirectional(top: 12, end: 12, child: IgnorePointer(child: Score(p.score!, size: 58))),
        PositionedDirectional(
          start: 18, end: 18, bottom: 18,
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            IgnorePointer(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              NameLine(p, size: 38),
              Text(about, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(color: Color(0xFFE8CB87), fontSize: 14, height: 1.6)),
              if (bio.isNotEmpty) Text(bio, maxLines: 1, overflow: TextOverflow.ellipsis, style: soft),
              const SizedBox(height: 10),
              SizedBox(height: 33, child: Wrap(clipBehavior: Clip.hardEdge, spacing: 7, runSpacing: 9, children: [for (final i in interests) glass(Text(c.label('interests', i), style: const TextStyle(fontSize: 12.5, height: 1.5)), gold: p.shared.contains(i))])),
            ])),
            const SizedBox(height: 16),
            Opacity(opacity: near, child: Row(spacing: 12, children: [
              RoundBtn('رد شدن از ${p.name}', Icons.close_rounded, size: 54, onTap: onPass),
              Expanded(child: Semantics(container: true, button: true, label: 'پیام، ${p.name}', excludeSemantics: true, onTap: onMessage, child: Btn('پیام', icon: Icons.chat_bubble_outline_rounded, onTap: onMessage))),
              RoundBtn('پسندیدن ${p.name}', Icons.favorite_rounded, size: 54, tint: C.gold, onTap: onLike),
            ])),
          ]),
        ),
      ]),
    );
  }
}
