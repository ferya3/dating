import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import '../core/api.dart';
import '../core/state.dart';
import '../core/theme.dart';
import '../widgets/person.dart';
import '../widgets/ui.dart';
import 'chat.dart';
import 'premium.dart';

void go(BuildContext context, Widget page) => Navigator.push(context, MaterialPageRoute(builder: (_) => DecoratedBox(decoration: const BoxDecoration(gradient: C.backdrop), child: page)));
void upgrade(BuildContext context) => go(context, const PremiumPage());

/// Shows an error; one that a subscription would lift offers the way there.
Future<void> problem(BuildContext context, Object e) async {
  if (!context.mounted) return;
  if (e is ApiError && e.status == 402) {
    if (await ask(context, 'با اشتراک ویژه', e.message, 'دیدن اشتراک‌ها') && context.mounted) upgrade(context);
  } else {
    tell(context, errorText(e));
  }
}

/// Returns true when the answer was recorded.
Future<bool> swipe(BuildContext context, WidgetRef ref, Person p, String kind, {String note = ''}) async {
  try {
    final r = await ref.api.post('/likes', {'user_id': p.id, 'kind': kind, if (note.isNotEmpty) 'note': note});
    if (!context.mounted) return true;
    ref.invalidate(likesProvider);
    if (r['match'] != null) {
      ref.invalidate(conversationsProvider);
      HapticFeedback.mediumImpact();
      await _matched(context, r['match']);
    }
    return true;
  } catch (e) {
    if (context.mounted) await problem(context, e);
    return false;
  }
}

Future<void> _matched(BuildContext context, Json match) async {
  final p = Person(match['person']);
  final chat = await openSheet<bool>(context, title: 'هر دو پسندیدید', builder: (context) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Center(child: Stack(clipBehavior: Clip.none, alignment: Alignment.bottomCenter, children: [Avatar(p.photos.firstOrNull, size: 150), Positioned(bottom: -16, child: Container(padding: const EdgeInsets.all(10), decoration: BoxDecoration(color: C.black, shape: BoxShape.circle, border: Border.all(color: C.accent.withValues(alpha: .5))), child: const Mark(size: 26)))])),
        const SizedBox(height: 30), Text('حالا می‌توانی با ${p.name} حرف بزنی.', textAlign: TextAlign.center, style: const TextStyle(color: C.dim)), const SizedBox(height: 18),
        Btn('شروع گفتگو', onTap: () => Navigator.pop(context, true)), Btn('بعداً', tone: Tone.plain, onTap: () => Navigator.pop(context)),
      ]));
  if (chat == true && context.mounted) go(context, ChatPage(id: match['conversation_id'], person: p));
}

/// Straight to the conversation, whether or not there is one yet.
void openChat(BuildContext context, WidgetRef ref, Person p) {
  final known = (ref.read(conversationsProvider).value ?? const <Json>[]).where((c) => c['person']['id'] == p.id).firstOrNull;
  go(context, ChatPage(id: known?['id'], person: p));
}

/// Asks for an optional first line, then likes. Returns true when done.
Future<bool> likeWithNote(BuildContext context, WidgetRef ref, Person p) async {
  final note = await openSheet<String>(context, title: 'پسندیدن ${p.name}', builder: (_) => _LikeForm(p));
  return note != null && context.mounted && await swipe(context, ref, p, 'like', note: note);
}

class _LikeForm extends StatefulWidget {
  const _LikeForm(this.p);
  final Person p;
  @override
  State<_LikeForm> createState() => _LikeFormState();
}

class _LikeFormState extends State<_LikeForm> {
  final note = TextEditingController();
  @override
  void dispose() {
    note.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Field('یک جمله برای شروع (اختیاری)', controller: note, lines: 3, max: 200, hint: '${widget.p.name} این را کنار پسندت می‌بیند.', onChanged: (_) => setState(() {})),
        const SizedBox(height: 18),
        Btn(note.text.trim().isEmpty ? 'فرستادن پسند' : 'فرستادن با یادداشت', icon: Icons.favorite_outline_rounded, onTap: () => Navigator.pop(context, note.text.trim())),
      ]);
}

/// A profile opened from a grid. Someone who has already liked you is answered in one tap.
Future<void> openPerson(BuildContext context, WidgetRef ref, Person p, VoidCallback onDone) => openSheet(context, title: p.name, tall: true, builder: (sheet) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, spacing: 18, children: [
      Row(spacing: 10, children: [
        Expanded(child: Btn('پیام', icon: Icons.chat_bubble_outline_rounded, onTap: () { Navigator.pop(sheet); openChat(context, ref, p); })),
        Expanded(child: Btn(p.likedMe ? 'من هم' : 'پسندیدن', icon: Icons.favorite_outline_rounded, tone: Tone.line, onTap: () async {
          Navigator.pop(sheet);
          if (p.likedMe ? await swipe(context, ref, p, 'like') : await likeWithNote(context, ref, p)) onDone();
        })),
        RoundBtn('رد شدن از ${p.name}', Icons.thumb_down_outlined, onTap: () async {
          Navigator.pop(sheet);
          if (await swipe(context, ref, p, 'pass')) onDone();
        }),
      ]),
      AspectRatio(aspectRatio: 4 / 5, child: Hero45(p, menu: () { Navigator.pop(sheet); openSafety(context, ref, p, onGone: onDone); })),
      if ((p.note ?? '').isNotEmpty) Cream(child: Text(p.note!, style: display(25, color: C.cream))),
      Details(p, onUpgrade: () => upgrade(context)),
    ]));

/// Report, block, end the conversation. Calls [onGone] when the person should disappear.
Future<void> openSafety(BuildContext context, WidgetRef ref, Person p, {String? conversation, required VoidCallback onGone}) async {
  final choice = await openSheet<String>(context, title: p.name, builder: (s) => Column(spacing: 10, children: [
        Btn('گزارش و مسدود کردن', icon: Icons.flag_outlined, tone: Tone.line, onTap: () => Navigator.pop(s, 'report')), Btn('مسدود کردن', icon: Icons.person_off_outlined, tone: Tone.line, onTap: () => Navigator.pop(s, 'block')),
        if (conversation != null) Btn('پایان دادن به گفتگو', icon: Icons.lock_outline_rounded, tone: Tone.line, onTap: () => Navigator.pop(s, 'end')),
      ]));
  if (choice == null || !context.mounted) return;
  try {
    switch (choice) {
      case 'report':
        final r = await openSheet<Json>(context, title: 'گزارش ${p.name}', builder: (_) => const _ReportForm());
        if (r == null) return;
        await ref.api.post('/reports', {'user_id': p.id, ...r});
        if (context.mounted) tell(context, 'گزارشت رسید. او دیگر تو را نمی‌بیند و همکاران ما بررسی می‌کنند.');
      case 'block':
        if (!await ask(context, '${p.name} مسدود شود؟', 'دیگر همدیگر را نمی‌بینید و گفتگویتان بسته می‌شود.', 'مسدود کن', danger: true)) return;
        await ref.api.post('/blocks', {'user_id': p.id});
      case 'end':
        if (!await ask(context, 'گفتگو تمام شود؟', 'پیام‌ها برای هر دو نفر بسته می‌شوند و برنمی‌گردند.', 'تمام کن', danger: true)) return;
        await ref.api.delete('/conversations/$conversation');
    }
    ref.invalidate(conversationsProvider);
    ref.invalidate(likesProvider);
    onGone();
  } catch (e) {
    if (context.mounted) await problem(context, e);
  }
}

class _ReportForm extends ConsumerStatefulWidget {
  const _ReportForm();
  @override
  ConsumerState<_ReportForm> createState() => _ReportFormState();
}

class _ReportFormState extends ConsumerState<_ReportForm> {
  final details = TextEditingController();
  List<String> category = [];
  @override
  void dispose() {
    details.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, spacing: 18, children: [
        Choices('چه مشکلی بود؟', options: ref.catalog.list('report_categories'), value: category, onChanged: (v) => setState(() => category = v)),
        Field('چه اتفاقی افتاد؟ (اختیاری)', controller: details, lines: 3, max: 1000, hint: 'به او نمی‌گوییم چه کسی گزارش داده. اگر گفتگو داشته‌اید، ۵۰ پیام آخر برای بررسی همراه گزارش می‌رود.'),
        Btn('گزارش و مسدود کردن', icon: Icons.flag_outlined, tone: Tone.danger, onTap: category.isEmpty ? null : () => Navigator.pop(context, <String, dynamic>{'category': category.first, 'details': details.text.trim()})),
      ]);
}
