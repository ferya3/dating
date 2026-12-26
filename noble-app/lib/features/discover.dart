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

  Future<void> message(Person p) async {
    if (await likeWithNote(context, ref, p) && mounted) {
      drop(p);
      tell(context, 'پیامت کنار پسندت به ${p.name} رسید. اگر او هم بپسندد، گفتگو باز می‌شود.');
    }
  }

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
              final rest = 82.0 + 46 + (talks.isEmpty ? 16 : 146) + (approved ? 0 : 62);
              return SingleChildScrollView(
                child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                  SizedBox(height: 82, child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
                    ShaderMask(shaderCallback: (r) => const LinearGradient(colors: [Color(0xFFD6B36A), Color(0xFFF7E8C4), Color(0xFFD6B36A)]).createShader(r), child: const Text('آشنایی، به شکلی تازه', style: TextStyle(fontSize: 21, fontWeight: FontWeight.w700, height: 1.5, color: Colors.white))),
                    const Text('پیوند دل‌ها در سراسر دنیا', style: TextStyle(color: C.dim, fontSize: 13, height: 1.5)),
                  ])),
                  if (!approved) Container(height: 50, margin: const EdgeInsets.fromLTRB(20, 0, 20, 12), padding: const EdgeInsets.symmetric(horizontal: 14), alignment: Alignment.center, decoration: BoxDecoration(borderRadius: BorderRadius.circular(14), border: Border.all(color: C.gold.withValues(alpha: .4))), child: const FittedBox(child: Text('بعد از تأیید عکست، دیگران هم تو را می‌بینند.', style: TextStyle(fontSize: 13)))),
                  SizedBox(height: 46, child: Padding(padding: const EdgeInsetsDirectional.only(start: 20, end: 10), child: Row(children: [Expanded(child: Text('پروفایل‌های پیشنهادی', style: display(25))), RoundBtn('فیلترها', Icons.tune_rounded, size: 42, bare: true, onTap: () => go(context, const FiltersPage()))]))),
                  SizedBox(height: max(400, box.maxHeight - rest), child: Loaded(ref.watch(deckProvider), retry: () => ref.invalidate(deckProvider), builder: (d) {
                    final list = people(d['people']);
                    if (d['reason'] == 'hidden') return Blank('پروفایلت پنهان است', note: 'تا وقتی پنهانی، نه دیده می‌شوی و نه کسی را می‌بینی.', action: 'تنظیمات حریم خصوصی', onAction: () => go(context, const SettingsPage()));
                    if (list.isEmpty) return Blank('فعلاً کس دیگری نیست', note: 'فیلترهایت را کمی بازتر کن، یا فردا دوباره سر بزن.', action: 'تغییر فیلترها', onAction: () => go(context, const FiltersPage()));
                    return Carousel(list, builder: (p, near) => PersonCard(p, near: near, onOpen: () => openPerson(context, ref, p, () => drop(p)), onMessage: () => message(p), onPass: busy ? null : () => pass(p)));
                  })),
                  if (talks.isEmpty) const SizedBox(height: 16) else SizedBox(height: 146, child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Padding(padding: const EdgeInsets.fromLTRB(20, 6, 20, 2), child: Semantics(button: true, child: InkWell(onTap: widget.onMessages, child: Text('پیام‌ها', style: display(25))))),
                    Expanded(child: ListView(scrollDirection: Axis.horizontal, padding: const EdgeInsets.symmetric(horizontal: 12), children: [for (final c in talks.take(12)) _Talk(c)])),
                  ])),
                ]),
              );
            }),
          ),
        ]),
      ),
    );
  }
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
        final want = (min(box.maxWidth * .72, 340.0) / box.maxWidth);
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
              return Padding(padding: EdgeInsets.symmetric(horizontal: 7, vertical: 4 + 26 * (1 - near)), child: ExcludeSemantics(excluding: near < .5, child: widget.builder(widget.list[i % widget.list.length], near)));
            },
          ),
        ));
      });
}

class PersonCard extends ConsumerWidget {
  const PersonCard(this.p, {super.key, required this.near, required this.onOpen, required this.onMessage, required this.onPass});
  final Person p;
  final double near;
  final VoidCallback onOpen, onMessage;
  final VoidCallback? onPass;
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = ref.catalog, bio = (p.raw['bio'] ?? '') as String;
    final interests = [...p.shared, ...p.interests.where((i) => !p.shared.contains(i))].take(3).map((i) => c.label('interests', i)).join('، ');
    const small = TextStyle(color: Color(0xFFCDB27A), fontSize: 13, height: 1.5);
    return Container(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(22), color: Color.lerp(const Color(0xFF25292C), C.coal, near), boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: .45 * near), blurRadius: 30, offset: const Offset(0, 14))],
      ),
      foregroundDecoration: BoxDecoration(borderRadius: BorderRadius.circular(22), border: Border.all(color: Color.lerp(const Color(0x003D4246), C.gold, near)!, width: 1.4)),
      clipBehavior: Clip.antiAlias,
      child: Column(children: [
        Expanded(child: Stack(fit: StackFit.expand, children: [
          GestureDetector(onTap: onOpen, child: Pic(p.photos.firstOrNull, label: 'عکس ${p.name}')),
          PositionedDirectional(top: 10, start: 10, child: Opacity(opacity: near, child: RoundBtn('رد شدن از ${p.name}', Icons.close_rounded, size: 38, onTap: onPass))),
        ])),
        Stack(clipBehavior: Clip.none, children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(18, 10, 18, 16),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Padding(padding: EdgeInsetsDirectional.only(end: p.score == null ? 0 : 66), child: NameLine(p, size: 28)),
              if ((p.raw['job'] ?? '') != '') Text(p.raw['job'], maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(color: C.gold, fontSize: 14, height: 1.5)),
              const SizedBox(height: 4),
              Row(children: [const Icon(Icons.location_on_outlined, size: 16, color: C.gold), const SizedBox(width: 4), Text(c.label('cities', p.raw['city']), style: small), const SizedBox(width: 12), const Icon(Icons.interests_outlined, size: 15, color: C.gold), const SizedBox(width: 5), Expanded(child: Text(interests, maxLines: 1, overflow: TextOverflow.ellipsis, style: small))]),
              if (bio.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 6), child: Text(bio, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 13.5, height: 1.65, color: Color(0xFFD5D3CF)))),
              const SizedBox(height: 14),
              Row(spacing: 10, children: [Expanded(flex: 11, child: _Pill('دیدن پروفایل', gold: true, onTap: onOpen, hint: p.name)), Expanded(flex: 9, child: _Pill('پیام', onTap: onMessage, hint: p.name))]),
            ]),
          ),
          if (p.score != null) PositionedDirectional(top: -32, end: 16, child: Score(p.score!, size: 62)),
        ]),
      ]),
    );
  }
}

class _Pill extends StatelessWidget {
  const _Pill(this.label, {required this.onTap, required this.hint, this.gold = false});
  final String label, hint;
  final VoidCallback onTap;
  final bool gold;
  @override
  Widget build(BuildContext context) => Semantics(
        container: true, button: true, label: '$label، $hint', excludeSemantics: true, onTap: onTap,
        child: Material(
          color: Colors.transparent,
          child: Ink(
            height: 44, decoration: BoxDecoration(borderRadius: BorderRadius.circular(30), gradient: gold ? C.gild : null, border: gold ? null : Border.all(color: C.gold, width: 1.3)),
            child: InkWell(borderRadius: BorderRadius.circular(30), onTap: onTap, child: Center(child: Text(label, maxLines: 1, style: TextStyle(fontSize: 14.5, height: 1.4, fontWeight: FontWeight.w700, color: gold ? C.ink : C.gold)))),
          ),
        ),
      );
}
