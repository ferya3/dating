import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import '../core/fa.dart';
import '../core/state.dart';
import '../core/theme.dart';
import '../widgets/person.dart';
import '../widgets/ui.dart';
import 'actions.dart';
import 'search.dart';
import 'settings.dart';

class DiscoverTab extends ConsumerStatefulWidget {
  const DiscoverTab({super.key});
  @override
  ConsumerState<DiscoverTab> createState() => _DiscoverTabState();
}

class _DiscoverTabState extends ConsumerState<DiscoverTab> {
  bool busy = false, canUndo = false;
  Future<void> answer(Person p, bool like) async {
    if (busy) return;
    setState(() => busy = true);
    HapticFeedback.selectionClick();
    final done = like ? await likeWithNote(context, ref, p) : await swipe(context, ref, p, 'pass');
    if (!mounted) return;
    if (done) ref.read(deckProvider.notifier).drop(p.id);
    setState(() { busy = false; if (done) canUndo = !like; });
  }

  Future<void> undo() async {
    try {
      final r = await ref.api.post('/likes/rewind');
      if (r['person'] != null) ref.read(deckProvider.notifier).putBack(r['person']);
      if (mounted) setState(() => canUndo = false);
    } catch (e) {
      if (mounted) await problem(context, e);
    }
  }

  @override
  Widget build(BuildContext context) {
    final deck = ref.watch(deckProvider), me = ref.me;
    final approved = (me['photos'] as List).any((p) => p['status'] == 'approved');
    return Scaffold(
      body: SafeArea(
        child: Column(children: [
          Padding(padding: const EdgeInsets.fromLTRB(18, 10, 18, 8), child: Row(spacing: 8, children: [Expanded(child: Text('کشف', style: display(34))), RoundBtn('جست‌وجو', Icons.search_rounded, size: 46, onTap: () => go(context, const SearchPage())), RoundBtn('فیلترها', Icons.tune_rounded, size: 46, onTap: () => go(context, const FiltersPage()))])),
          Expanded(
            child: Loaded(deck, retry: () => ref.invalidate(deckProvider), builder: (d) {
              final list = people(d['people']);
              if (d['reason'] == 'hidden') return Blank('پروفایلت پنهان است', note: 'تا وقتی پنهانی، نه دیده می‌شوی و نه کسی را می‌بینی.', action: 'تنظیمات حریم خصوصی', onAction: () => go(context, const SettingsPage()));
              if (list.isEmpty) return Blank('فعلاً کس دیگری نیست', note: 'فیلترهایت را کمی بازتر کن، یا فردا دوباره سر بزن.', action: 'تغییر فیلترها', onAction: () => go(context, const FiltersPage()));
              final p = list.first;
              return Stack(children: [
                AnimatedSwitcher(
                  duration: const Duration(milliseconds: 320), switchInCurve: Curves.easeOutCubic,
                  transitionBuilder: (child, a) => FadeTransition(opacity: a, child: SlideTransition(position: Tween(begin: const Offset(0, .04), end: Offset.zero).animate(a), child: child)),
                  child: LayoutBuilder(key: ValueKey(p.id), builder: (context, box) => ListView(padding: const EdgeInsets.fromLTRB(18, 4, 18, 120), children: [
                        Center(child: ConstrainedBox(constraints: const BoxConstraints(maxWidth: 560), child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, spacing: 22, children: [
                          if (!approved) Container(padding: const EdgeInsets.all(13), decoration: BoxDecoration(borderRadius: BorderRadius.circular(12), border: Border.all(color: C.gold.withValues(alpha: .4))), child: const Text('تا دست‌کم یک عکس تأییدشده نداشته باشی، به دیگران نشان داده نمی‌شوی.', style: TextStyle(fontSize: 13))),
                          SizedBox(height: (box.maxHeight - 112 - (approved ? 0 : 80)).clamp(340, 680), child: Hero45(p, menu: () => openSafety(context, ref, p, onGone: () => ref.read(deckProvider.notifier).drop(p.id)))),
                          Details(p, onUpgrade: () => upgrade(context)),
                          if (d['likes_left'] != null) Text('امروز ${fa(d['likes_left'])} پسند دیگر داری.', textAlign: TextAlign.center, style: dimText),
                        ]))),
                      ])),
                ),
                Positioned(left: 0, right: 0, bottom: 0, child: IgnorePointer(child: Container(height: 150, decoration: const BoxDecoration(gradient: LinearGradient(begin: Alignment.bottomCenter, end: Alignment.topCenter, colors: [C.black, Color(0xF00B0A08), Color(0x000B0A08)], stops: [0, .6, 1]))))),
                Positioned(left: 0, right: 0, bottom: 14, child: Row(mainAxisAlignment: MainAxisAlignment.center, spacing: 20, children: [
                  RoundBtn('رد شدن از ${p.name}', Icons.close_rounded, size: 60, onTap: busy ? null : () => answer(p, false)), RoundBtn('برگرداندن نفر قبلی', Icons.undo_rounded, size: 46, onTap: canUndo && !busy ? undo : null), RoundBtn('پسندیدن ${p.name}', Icons.favorite_outline_rounded, size: 70, gold: true, onTap: busy ? null : () => answer(p, true)),
                ])),
              ]);
            }),
          ),
        ]),
      ),
    );
  }
}
