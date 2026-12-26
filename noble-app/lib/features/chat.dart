import 'dart:async';
import 'dart:math';
import 'package:dio/dio.dart';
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
import 'profile_form.dart';

const _warnings = {
  'money': 'حرف پول یا اطلاعات بانکی است. به کسی که حضوری نمی‌شناسی پول نفرست؛ رایج‌ترین کلاهبرداری همین است.',
  'link': 'این پیام لینک دارد. اگر مطمئن نیستی بازش نکن و هیچ رمز یا کدی در آن وارد نکن.',
  'contact': 'پیشنهاد رفتن به پیام‌رسان دیگر است. تا نشناختی‌اش همین‌جا حرف بزن؛ بیرون از این‌جا گزارش و مسدود کردن کار نمی‌کند.',
  'abuse': 'اگر این پیام آزارت داد، از منوی بالا گزارشش کن.',
};

String uuid() {
  final r = Random.secure(), b = List.generate(16, (_) => r.nextInt(256));
  b[6] = b[6] & 15 | 64;
  b[8] = b[8] & 63 | 128;
  final h = b.map((x) => x.toRadixString(16).padLeft(2, '0')).join();
  return '${h.substring(0, 8)}-${h.substring(8, 12)}-${h.substring(12, 16)}-${h.substring(16, 20)}-${h.substring(20)}';
}

class _Out {
  _Out(this.body) : id = uuid();
  final String id, body;
  bool failed = false;
}

class ChatPage extends ConsumerStatefulWidget {
  const ChatPage({super.key, required this.id, required this.person});

  /// null until the first message is sent.
  final String? id;
  final Person person;
  @override
  ConsumerState<ChatPage> createState() => _ChatPageState();
}

class _ChatPageState extends ConsumerState<ChatPage> {
  final text = TextEditingController();
  late String? id = widget.id;
  late List<Json>? messages = id == null ? [] : null;
  final out = <_Out>[];
  /// One message, then it is their turn: the server keeps this rule, we only show it.
  bool waiting = false;
  bool more = false, typing = false, imaging = false, older = false;
  Object? error;
  Timer? quiet;
  DateTime lastTyping = DateTime(0);
  StreamSubscription<Event>? live;
  @override
  void initState() {
    super.initState();
    load();
    ref.listenManual(realtimeProvider, fireImmediately: true, (_, rt) {
      live?.cancel();
      live = rt?.events.listen((e) {
        if (!mounted) return;
        if (e.type == 'sync') return load().ignore();
        if (id == null || e.data['conversation_id'] != id) return;
        switch (e.type) {
          case 'typing':
            quiet?.cancel();
            setState(() => typing = true);
            quiet = Timer(const Duration(seconds: 4), () { if (mounted) setState(() => typing = false); });
          case 'message' || 'read':
            if (e.type == 'message') typing = false;
            load();
          case 'ended':
            tell(context, 'این گفتگو تمام شد.');
            Navigator.maybePop(context);
        }
      });
    });
  }

  @override
  void dispose() {
    live?.cancel();
    quiet?.cancel();
    text.dispose();
    super.dispose();
  }

  Future<void> load({bool before = false}) async {
    if (id == null) return;
    if (before) { if (older) return; setState(() => older = true); }
    try {
      final r = await ref.api.get('/conversations/$id/messages', before ? {'before': messages!.last['id']} : null);
      if (!mounted) return;
      final got = List<Json>.from(r['messages']);
      final wasNewest = messages?.where((m) => !m['mine']).firstOrNull?['id'];
      setState(() {
        error = null;
        waiting = r['waiting'] == true;
        if (before) {
          messages = [...messages!, ...got];
          more = r['more'];
        } else {
          // Keep what was scrolled back to, unless there is a gap between it and the new page.
          final last = got.isEmpty ? null : got.last['id'] as int;
          final kept = last == null ? <Json>[] : [...?messages?.where((m) => (m['id'] as int) < last)];
          final joined = messages != null && got.any((g) => messages!.any((m) => m['id'] == g['id']));
          messages = [...got, if (joined) ...kept];
          if (!joined || kept.isEmpty) more = r['more'];
        }
        final arrived = {for (final m in messages!) m['client_id']};
        out.removeWhere((o) => arrived.contains(o.id));
      });
      final newest = messages!.where((m) => !m['mine']).firstOrNull?['id'];
      if (newest != null && newest != wasNewest) {
        await ref.api.post('/conversations/$id/read');
        if (mounted) ref.invalidate(conversationsProvider);
      }
    } catch (e) {
      if (mounted) setState(() { if (messages == null) error = e; });
    } finally {
      if (before && mounted) setState(() => older = false);
    }
  }

  Future<void> deliver(_Out o, {bool confirmed = false}) async {
    setState(() { o.failed = false; if (!out.contains(o)) out.add(o); });
    void giveBack() => setState(() { out.remove(o); if (text.text.isEmpty) text.text = o.body; });
    try {
      final r = await ref.api.post(id == null ? '/people/${widget.person.id}/messages' : '/conversations/$id/messages', {'body': o.body, 'client_id': o.id, 'confirmed': confirmed});
      if (id == null) {
        id = r['conversation_id'];
        if (mounted) { ref.read(deckProvider.notifier).drop(widget.person.id); ref.invalidate(picksProvider); }
      }
      await load();
      if (mounted) { setState(() => out.remove(o)); ref.invalidate(conversationsProvider); }
    } on ApiError catch (e) {
      if (!mounted) return;
      if (e.code == 'confirm') {
        setState(() => out.remove(o));
        if (await ask(context, 'یک لحظه صبر کن', e.message, 'با این حال بفرست', danger: true)) return deliver(o, confirmed: true);
        if (mounted) giveBack();
      } else if (e.status >= 400 && e.status < 500 && e.status != 429) {
        giveBack();
        await problem(context, e);
      } else {
        setState(() => o.failed = true);
      }
    }
  }

  void send() {
    final body = text.text.trim();
    if (body.isEmpty) return;
    text.clear();
    deliver(_Out(body));
  }

  Future<void> image() async {
    final f = await pickImage('image');
    if (f == null || !mounted) return;
    setState(() => imaging = true);
    try {
      await ref.api.post('/conversations/$id/images', FormData.fromMap({'image': f, 'client_id': uuid()}));
      await load();
    } catch (e) {
      if (mounted) await problem(context, e);
    }
    if (mounted) setState(() => imaging = false);
  }

  void type(String v) {
    setState(() {});
    if (id == null || v.isEmpty || DateTime.now().difference(lastTyping).inSeconds < 3) return;
    lastTyping = DateTime.now();
    ref.api.post('/conversations/$id/typing').ignore();
  }

  @override
  Widget build(BuildContext context) {
    final p = widget.person, list = messages, fresh = list != null && list.isEmpty;
    final locked = waiting || fresh && out.any((o) => !o.failed);
    return Scaffold(
      body: SafeArea(
        child: Center(child: ConstrainedBox(constraints: const BoxConstraints(maxWidth: 680), child: Column(children: [
          Container(
            decoration: const BoxDecoration(border: Border(bottom: BorderSide(color: C.line))), padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
            child: Row(spacing: 10, children: [
              RoundBtn('برگشت', Icons.arrow_back_rounded, size: 42, bare: true, onTap: () => Navigator.maybePop(context)),
              Expanded(child: InkWell(onTap: () => go(context, PersonPage(p)), child: Row(spacing: 11, children: [Avatar(p.photos.firstOrNull, size: 46), Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [NameLine(p, size: 23), if (typing) const Text('در حال نوشتن…', style: TextStyle(color: C.accent, fontSize: 12, height: 1.2))]))]))),
              RoundBtn('گزینه‌های ${p.name}', Icons.more_horiz_rounded, size: 42, onTap: () => openSafety(context, ref, p, conversation: id, onGone: () { if (mounted) Navigator.pop(this.context); })),
            ]),
          ),
          Expanded(
            child: error != null ? Blank('بارگذاری نشد', note: errorText(error!), action: 'تلاش دوباره', onAction: load) : list == null ? const Center(child: CircularProgressIndicator(strokeWidth: 2)) : ListView(
                    reverse: true, padding: const EdgeInsets.all(14),
                    children: [
                      for (final o in out.reversed) _Bubble(mine: true, body: o.body, meta: o.failed ? 'فرستاده نشد. برای تلاش دوباره بزن.' : 'در حال فرستادن…', onTap: o.failed ? () => deliver(o) : null),
                      for (final (i, m) in list.indexed) ...[
                        for (final f in List<String>.from(m['flags']).where(_warnings.containsKey).take(1)) Container(margin: const EdgeInsets.symmetric(vertical: 6), padding: const EdgeInsets.all(13), decoration: BoxDecoration(borderRadius: BorderRadius.circular(12), border: Border.all(color: C.alert.withValues(alpha: .45))), child: Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 10, children: [const Icon(Icons.gpp_maybe_outlined, color: C.alert, size: 21), Expanded(child: Text(_warnings[f]!, style: const TextStyle(fontSize: 13.5)))])),
                        _Bubble(key: ValueKey(m['id']), mine: m['mine'], body: m['body'] ?? '', image: m['image'], meta: '${clock(m['created_at'])}${m['read'] ? ' · دیده شد' : ''}'),
                        if (i == list.length - 1 || day(list[i + 1]['created_at']) != day(m['created_at'])) Padding(padding: const EdgeInsets.all(8), child: Text(day(m['created_at']), textAlign: TextAlign.center, style: const TextStyle(color: C.dim, fontSize: 12))),
                      ],
                      if (more) Btn('پیام‌های قبلی', tone: Tone.plain, busy: older, onTap: () => load(before: true)) else Padding(padding: const EdgeInsets.all(18), child: Text('${fresh ? 'تا وقتی ${p.name} جواب ندهد فقط همین یک پیام را می‌توانی بفرستی، پس شروع خوبی بنویس.\n\n' : ''}پول، کد پیامک و عکس خصوصی نفرست. قرار اول را در جای عمومی بگذار.', textAlign: TextAlign.center, style: dimText)),
                    ],
                  ),
          ),
          if (locked) Container(
            margin: const EdgeInsets.fromLTRB(12, 6, 12, 14), padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 13), decoration: BoxDecoration(borderRadius: BorderRadius.circular(18), color: C.coal, border: Border.all(color: C.accent.withValues(alpha: .4))),
            child: Row(spacing: 12, children: [const Icon(Icons.hourglass_empty_rounded, color: C.accent, size: 22), Expanded(child: Text(waiting ? 'پیامت رسید. وقتی ${p.name} جواب بدهد، دوباره می‌توانی بنویسی.' : 'در حال فرستادن…', style: const TextStyle(fontSize: 14, height: 1.6)))]),
          ) else Padding(
            padding: const EdgeInsets.fromLTRB(12, 6, 12, 12),
            child: Row(crossAxisAlignment: CrossAxisAlignment.end, spacing: 8, children: [
              RoundBtn('فرستادن عکس', Icons.add_photo_alternate_outlined, onTap: imaging || id == null ? null : image),
              Expanded(child: Semantics(label: 'پیام', child: TextField(key: const ValueKey('message'), controller: text, minLines: 1, maxLines: 5, maxLength: 2000, onChanged: type, buildCounter: (_, {required currentLength, required isFocused, maxLength}) => null, decoration: const InputDecoration(hintText: 'پیام…', contentPadding: EdgeInsets.symmetric(horizontal: 16, vertical: 11))))),
              RoundBtn('فرستادن', Icons.arrow_upward_rounded, accent: true, onTap: text.text.trim().isEmpty ? null : send),
            ]),
          ),
        ]))),
      ),
    );
  }
}

class _Bubble extends StatefulWidget {
  const _Bubble({super.key, required this.mine, required this.body, required this.meta, this.image, this.onTap});
  final bool mine;
  final String body, meta;
  final String? image;
  final VoidCallback? onTap;
  @override
  State<_Bubble> createState() => _BubbleState();
}

class _BubbleState extends State<_Bubble> {
  // A picture someone sends is not shown before it is asked for.
  late bool shown = widget.mine;
  @override
  Widget build(BuildContext context) {
    final mine = widget.mine, ink = mine ? C.onFill : C.cream;
    return Align(
      alignment: mine ? AlignmentDirectional.centerStart : AlignmentDirectional.centerEnd,
      child: GestureDetector(
        onTap: widget.onTap,
        child: Container(
          margin: const EdgeInsets.symmetric(vertical: 4), padding: const EdgeInsets.symmetric(horizontal: 15, vertical: 8), constraints: BoxConstraints(maxWidth: min(MediaQuery.sizeOf(context).width, 680) * .8),
          decoration: BoxDecoration(color: mine ? null : C.coal, gradient: mine ? C.fill : null, border: mine ? null : Border.all(color: C.line), borderRadius: BorderRadiusDirectional.only(topStart: Radius.circular(mine ? 5 : 18), topEnd: Radius.circular(mine ? 18 : 5), bottomStart: const Radius.circular(18), bottomEnd: const Radius.circular(18))),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            if (widget.image != null) shown ? ClipRRect(borderRadius: BorderRadius.circular(10), child: SizedBox(width: 220, height: 280, child: Pic(widget.image, label: 'عکس فرستاده‌شده'))) : InkWell(onTap: () => setState(() => shown = true), child: Container(width: 210, height: 120, alignment: Alignment.center, decoration: BoxDecoration(color: C.stone, borderRadius: BorderRadius.circular(10)), child: const Text('عکس. برای دیدن بزن', style: TextStyle(color: C.accent, fontSize: 14)))),
            if (widget.body.isNotEmpty) Text(widget.body, style: TextStyle(color: ink)), Text(widget.meta, style: TextStyle(fontSize: 11, color: mine ? C.onFillDim : C.dim)),
          ]),
        ),
      ),
    );
  }
}

class PersonPage extends StatelessWidget {
  const PersonPage(this.person, {super.key});
  final Person person;
  @override
  Widget build(BuildContext context) => Sheetless(back: true, title: person.name, children: [AspectRatio(aspectRatio: 4 / 5, child: Hero45(person)), const SizedBox(height: 22), Details(person, onUpgrade: () => upgrade(context))]);
}
