import 'package:dio/dio.dart' show FormData, MultipartFile;
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart' show ImageSource;
import 'package:material_ui/material_ui.dart';
import '../core/api.dart';
import '../core/fa.dart';
import '../core/state.dart';
import '../core/theme.dart';
import '../widgets/person.dart';
import '../widgets/ui.dart';
import 'actions.dart';
import 'profile_form.dart';

/// One person's stories. Without a person they are one's own.
class Reel {
  const Reel(this.person, this.stories);
  final Person? person;
  final List<Json> stories;

  /// Begins at the first one not seen yet.
  int get first { final i = stories.indexWhere((s) => s['seen'] == false); return i < 0 ? 0 : i; }
}

/// Camera or gallery, a look at the picture, and off it goes.
Future<void> addStory(BuildContext context, WidgetRef ref) async {
  final from = await openSheet<ImageSource>(context, title: 'استوری تازه', builder: (s) => Column(spacing: 10, children: [
        Btn('گرفتن عکس', icon: Icons.photo_camera_outlined, tone: Tone.line, onTap: () => Navigator.pop(s, ImageSource.camera)),
        Btn('انتخاب از گالری', icon: Icons.photo_library_outlined, tone: Tone.line, onTap: () => Navigator.pop(s, ImageSource.gallery)),
      ]));
  if (from == null) return;
  Uint8List? bytes;
  try {
    bytes = await pickBytes(source: from);
  } catch (_) {
    if (context.mounted) tell(context, 'به دوربین یا گالری دسترسی نیست. از تنظیمات گوشی اجازه بده.');
  }
  if (bytes == null || !context.mounted) return;
  final done = await openSheet<bool>(context, title: 'استوری تازه', builder: (_) => _NewStory(bytes!));
  if (done == true && context.mounted) tell(context, 'استوری‌ات رسید. بعد از تأیید نشان داده می‌شود.');
}

class _NewStory extends ConsumerStatefulWidget {
  const _NewStory(this.bytes);
  final Uint8List bytes;
  @override
  ConsumerState<_NewStory> createState() => _NewStoryState();
}

class _NewStoryState extends ConsumerState<_NewStory> {
  bool busy = false;
  String? error;
  Future<void> send() async {
    setState(() { busy = true; error = null; });
    try {
      await ref.api.post('/stories', FormData.fromMap({'photo': MultipartFile.fromBytes(widget.bytes, filename: 'story.jpg')}));
      ref.invalidate(storiesProvider);
      if (mounted) Navigator.pop(context, true);
    } catch (e) {
      if (mounted) setState(() { busy = false; error = errorText(e); });
    }
  }

  @override
  Widget build(BuildContext context) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, spacing: 16, children: [
        Center(child: ConstrainedBox(constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(context).height * .48), child: ClipRRect(borderRadius: BorderRadius.circular(22), child: Image.memory(widget.bytes, semanticLabel: 'پیش‌نمایش استوری')))),
        const Text('همکاران ما اول عکس را می‌بینند. بعد از تأیید، تا ۲۴ ساعت به کسانی نشان داده می‌شود که با آن‌ها گفتگو داری یا به هم پیشنهاد می‌شوید.', style: dimText),
        if (error != null) Semantics(liveRegion: true, child: Text(error!, style: const TextStyle(color: C.alert))),
        Btn('گذاشتن استوری', icon: Icons.add_rounded, busy: busy, onTap: send),
      ]);
}

/// Full screen, one after another and then on to the next person. What was tapped at the end is done on the page below.
Future<void> openStories(BuildContext context, WidgetRef ref, List<Reel> reels, int start, {void Function(Person)? onGone}) async {
  final left = await Navigator.push<(String, Person?)>(context, PageRouteBuilder(opaque: true, transitionDuration: const Duration(milliseconds: 220), pageBuilder: (_, _, _) => StoryViewer(reels, start), transitionsBuilder: (_, a, _, child) => FadeTransition(opacity: a, child: child)));
  if (!context.mounted) return;
  ref.invalidate(storiesProvider);
  if (left == null) return;
  final p = left.$2;
  void gone() { ref.invalidate(storiesProvider); if (p != null) onGone?.call(p); }
  switch (left.$1) {
    case 'add': await addStory(context, ref);
    case 'message': openChat(context, ref, p!);
    case 'profile': await openPerson(context, ref, p!, gone);
    case 'safety': await openSafety(context, ref, p!, onGone: gone);
  }
}

/// The left moves on, the right goes back, holding stops it.
class StoryViewer extends ConsumerStatefulWidget {
  const StoryViewer(this.reels, this.start, {super.key});
  final List<Reel> reels;
  final int start;
  @override
  ConsumerState<StoryViewer> createState() => _StoryViewerState();
}

class _StoryViewerState extends ConsumerState<StoryViewer> with SingleTickerProviderStateMixin {
  // "preserve": this is a clock, not decoration, so it keeps its pace when animations are turned off.
  late final clock = AnimationController(vsync: this, duration: const Duration(seconds: 6), animationBehavior: AnimationBehavior.preserve)..addStatusListener((s) { if (s == AnimationStatus.completed) move(1); });
  late int g = widget.start, i = widget.reels[g].first;
  String? ready;
  Reel get reel => widget.reels[g];
  Json get story => reel.stories[i];

  @override
  void dispose() {
    clock.dispose();
    super.dispose();
  }

  /// Counted from when the picture is there, not from when it was asked for.
  void shown(String id) {
    if (!mounted || ready == id || story['id'] != id) return;
    ready = id;
    if (reel.person != null) ref.api.post('/stories/$id/seen').ignore();
    clock.forward(from: 0);
  }

  void at(int person, int n) { clock.reset(); setState(() { g = person; i = n; ready = null; }); }
  void move(int by) {
    if (!mounted) return;
    if (i + by >= 0 && i + by < reel.stories.length) return at(g, i + by);
    if (g + by >= 0 && g + by < widget.reels.length) return at(g + by, by > 0 ? widget.reels[g + by].first : widget.reels[g + by].stories.length - 1);
    if (by > 0) { Navigator.pop(context); } else if (ready != null) { clock.forward(from: 0); }
  }

  void leave(String to) => Navigator.pop(context, (to, reel.person));
  Future<void> remove() async {
    clock.stop();
    if (!await ask(context, 'استوری حذف شود؟', 'این کار برگشت ندارد.', 'حذف', danger: true)) { if (mounted && ready != null) clock.forward(); return; }
    try {
      await ref.api.delete('/stories/${story['id']}');
      if (mounted) Navigator.pop(context);
    } catch (e) {
      if (mounted) await problem(context, e);
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = reel.person, id = story['id'] as String, waiting = story['status'] == 'pending', views = story['views'] as int? ?? 0, pad = MediaQuery.paddingOf(context);
    Widget shade(AlignmentGeometry from, EdgeInsets inset, Widget child) => Container(padding: inset, decoration: BoxDecoration(gradient: LinearGradient(begin: from, end: from == Alignment.topCenter ? Alignment.bottomCenter : Alignment.topCenter, colors: const [Color(0xD0000000), Color(0x00000000)])), child: child);
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.light,
      child: Material(color: Colors.black, child: Stack(fit: StackFit.expand, children: [
        Semantics(
          label: p == null ? 'استوری تو' : 'استوری ${p.name}', button: true, onTap: () => move(1),
          child: GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTapDown: (_) => clock.stop(), onTapUp: (d) => move(d.localPosition.dx < MediaQuery.sizeOf(context).width * .66 ? 1 : -1),
            onTapCancel: () { if (ready != null) clock.forward(); }, onLongPressStart: (_) => clock.stop(), onLongPressEnd: (_) { if (ready != null) clock.forward(); },
            onVerticalDragStart: (_) => clock.stop(), onVerticalDragEnd: (d) { if ((d.primaryVelocity ?? 0) > 250) { Navigator.pop(context); } else if (ready != null) { clock.forward(); } },
            child: Image.network(Api.media(story['url']), key: ValueKey(id), fit: BoxFit.contain, excludeFromSemantics: true,
                frameBuilder: (_, child, frame, sync) {
                  if (frame != null || sync) WidgetsBinding.instance.addPostFrameCallback((_) => shown(id));
                  return frame == null && !sync ? const Center(child: CircularProgressIndicator(color: C.dim, strokeWidth: 2)) : child;
                },
                errorBuilder: (_, _, _) { WidgetsBinding.instance.addPostFrameCallback((_) => shown(id)); return const Center(child: Icon(Icons.image_not_supported_outlined, color: C.dim, size: 40)); }),
          ),
        ),
        Align(alignment: Alignment.topCenter, child: shade(Alignment.topCenter, EdgeInsets.fromLTRB(16, pad.top + 10, 16, 40), Column(mainAxisSize: MainAxisSize.min, spacing: 12, children: [
          ExcludeSemantics(child: Row(spacing: 6, children: [
            for (var k = 0; k < reel.stories.length; k++) Expanded(child: ClipRRect(borderRadius: BorderRadius.circular(3), child: SizedBox(height: 4, child: AnimatedBuilder(animation: clock, builder: (_, _) => LinearProgressIndicator(value: k < i ? 1 : k == i ? clock.value : 0, backgroundColor: const Color(0x59FFFFFF), color: const Color(0xFFC4281F)))))),
          ])),
          Row(spacing: 10, children: [
            if (p != null) Avatar(p.photos.firstOrNull, size: 42),
            Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(p?.name ?? 'استوری تو', maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w700)), Text(waiting ? 'در حال بررسی' : when(story['at']), style: const TextStyle(fontSize: 12, color: Color(0xFFDAD7D6)))])),
            if (p != null) RoundBtn('گزارش یا مسدود کردن', Icons.more_vert_rounded, size: 44, onTap: () => leave('safety')),
            RoundBtn('بستن', Icons.close_rounded, size: 44, onTap: () => Navigator.pop(context)),
          ]),
        ]))),
        Align(alignment: Alignment.bottomCenter, child: shade(Alignment.bottomCenter, EdgeInsets.fromLTRB(16, 44, 16, pad.bottom + 16), Row(spacing: 12, children: p != null
            ? [Expanded(child: Btn('پیام به ${p.name}', icon: Icons.chat_rounded, onTap: () => leave('message'))), RoundBtn('پروفایل ${p.name}', Icons.person_outline_rounded, onTap: () => leave('profile'))]
            : [
                if (!waiting) const Icon(Icons.visibility_outlined, size: 21),
                Expanded(child: Text(waiting ? 'بعد از تأیید همکاران ما، ۲۴ ساعت دیده می‌شود.' : views > 0 ? '${fa(views)} نفر دیده‌اند' : 'هنوز کسی ندیده', style: const TextStyle(fontSize: 14))),
                RoundBtn('حذف این استوری', Icons.delete_outline_rounded, onTap: remove), RoundBtn('استوری تازه', Icons.add_rounded, onTap: () => leave('add')),
              ]))),
      ])),
    );
  }
}
