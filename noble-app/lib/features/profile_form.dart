import 'dart:typed_data';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import 'package:material_ui/material_ui.dart';
import '../core/api.dart';
import '../core/fa.dart';
import '../core/state.dart';
import '../core/theme.dart';
import '../widgets/person.dart';
import '../widgets/ui.dart';

/// What the profile form edits. Text lives in controllers, the rest in [v].
class Draft {
  Draft([Json? me]) : v = {for (final k in const ['height', 'education', 'smoking', 'marital', 'children', 'intent', 'city_id']) k: me?['profile'][k], 'interests': List<String>.from(me?['profile']['interests'] ?? const []), 'seeking': me?['preferences']['seeking']} {
    final p = me?['profile'];
    name.text = p?['name'] ?? '';
    bio.text = p?['bio'] ?? '';
    job.text = p?['job'] ?? '';
    if (p?['height'] != null) height.text = fa(p['height']);
    for (final (i, x) in List<Json>.from(p?['prompts'] ?? const []).take(3).indexed) {
      prompts[i] = x['id'];
      answers[i].text = x['answer'];
    }
  }
  final Json v;
  final name = TextEditingController(), bio = TextEditingController(), job = TextEditingController(), height = TextEditingController();
  final prompts = <String?>[null, null, null];
  final answers = List.generate(3, (_) => TextEditingController());
  Json toJson() => {...v, 'name': name.text.trim(), 'bio': bio.text.trim(), 'job': job.text.trim(), 'height': int.tryParse(digits(height.text)), 'prompts': [for (var i = 0; i < 3; i++) if (prompts[i] != null && answers[i].text.trim().isNotEmpty) {'id': prompts[i], 'answer': answers[i].text.trim()}]};
  void dispose() {
    for (final c in [name, bio, job, height, ...answers]) {
      c.dispose();
    }
  }
}

List<Widget> goalFields(Catalog c, Draft d, VoidCallback changed) => [
      Choices('دنبال چه هستی؟', options: c.list('intents'), value: [?d.v['intent']], note: 'فقط کسانی را نشانت می‌دهیم که هدفشان با تو جور باشد.', onChanged: (v) { d.v['intent'] = v.first; changed(); }),
      Choices('می‌خواهم آشنا شوم با', options: c.list('seeking'), value: [?d.v['seeking']], onChanged: (v) { d.v['seeking'] = v.first; changed(); }),
    ];
Widget interestField(Catalog c, Draft d, VoidCallback changed) => Choices('علاقه‌ها (${fa(d.v['interests'].length)} از ۱۰)', max: 10, options: c.list('interests'), value: d.v['interests'], onChanged: (v) { d.v['interests'] = v; changed(); });
List<Widget> aboutFields(Catalog c, Draft d, VoidCallback changed) => [
      Field('معرفی کوتاه', controller: d.bio, lines: 3, max: 500, hint: 'شماره، آی‌دی و محل دقیق کار یا خانه را ننویس.'),
      Field('شغل', controller: d.job, max: 60), Field('قد (سانتی‌متر)', controller: d.height, number: true, max: 3),
      for (final (k, l) in const [('education', 'تحصیلات'), ('smoking', 'سیگار'), ('marital', 'وضعیت تأهل'), ('children', 'فرزند')]) Pick(l, empty: 'نمی‌گویم', options: c.list(k), value: d.v[k], onChanged: (v) { d.v[k] = v; changed(); }),
      for (var i = 0; i < 3; i++)
        if (i == 0 || d.prompts[i - 1] != null || d.prompts[i] != null) ...[
          Pick('پرسش ${fa(i + 1)}', empty: 'بدون پرسش', options: c.list('prompts').where((o) => o['id'] == d.prompts[i] || !d.prompts.contains(o['id'])).toList(), value: d.prompts[i], onChanged: (v) { d.prompts[i] = v; changed(); }),
          if (d.prompts[i] != null) Field('جواب تو به پرسش ${fa(i + 1)}', controller: d.answers[i], lines: 2, max: 200),
        ],
    ];

/// Province first, then a city in it. Both are required, so the city is empty until it is chosen again.
class Place extends ConsumerStatefulWidget {
  const Place(this.d, {super.key, required this.onChanged});
  final Draft d;
  final VoidCallback onChanged;
  @override
  ConsumerState<Place> createState() => _PlaceState();
}

class _PlaceState extends ConsumerState<Place> {
  late String? province = ref.read(catalogProvider).requireValue.list('cities').where((o) => o['id'] == widget.d.v['city_id']).firstOrNull?['province'];
  void put(String? city) {
    widget.d.v['city_id'] = city;
    widget.onChanged();
  }

  @override
  Widget build(BuildContext context) {
    final c = ref.catalog;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, spacing: 18, children: [
      Pick('استان (لازم)', options: c.list('provinces'), value: province, onChanged: (v) { if (v != province) { province = v; put(null); } }),
      if (province != null) Column(crossAxisAlignment: CrossAxisAlignment.stretch, spacing: 6, children: [
        Pick('شهر (لازم)', key: ValueKey(province), options: c.list('cities').where((o) => o['province'] == province).toList(), value: widget.d.v['city_id'], onChanged: put),
        const Text('اگر شهرت در فهرست نیست، نزدیک‌ترین شهر را انتخاب کن.', style: dimText),
      ]),
    ]);
  }
}

Future<Uint8List?> pickBytes({ImageSource source = ImageSource.gallery}) async => (await ImagePicker().pickImage(source: source, maxWidth: 2400, maxHeight: 2400, imageQuality: 92, preferredCameraDevice: CameraDevice.front, requestFullMetadata: false))?.readAsBytes();
Future<MultipartFile?> pickImage(String name, {ImageSource source = ImageSource.gallery}) async {
  final bytes = await pickBytes(source: source);
  return bytes == null ? null : MultipartFile.fromBytes(bytes, filename: '$name.jpg');
}

class PhotoGrid extends ConsumerStatefulWidget {
  const PhotoGrid({super.key});
  @override
  ConsumerState<PhotoGrid> createState() => _PhotoGridState();
}

class _PhotoGridState extends ConsumerState<PhotoGrid> {
  bool busy = false;
  String? error;
  Future<void> run(Future<dynamic> Function() f) async {
    setState(() { busy = true; error = null; });
    try {
      await f();
      ref.invalidate(meProvider);
    } catch (e) {
      error = errorText(e);
    }
    if (mounted) setState(() => busy = false);
  }

  Future<void> add() async {
    final f = await pickImage('photo');
    if (f != null) await run(() => ref.api.post('/photos', FormData.fromMap({'photo': f})));
  }

  @override
  Widget build(BuildContext context) {
    final photos = List<Json>.from(ref.me['photos']);
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, spacing: 10, children: [
      GridView.count(shrinkWrap: true, physics: const NeverScrollableScrollPhysics(), crossAxisCount: 3, mainAxisSpacing: 10, crossAxisSpacing: 10, childAspectRatio: 3 / 4, children: [
        for (final (i, p) in photos.indexed)
          ClipRRect(borderRadius: BorderRadius.circular(14), child: Stack(fit: StackFit.expand, children: [
            Pic(p['url'], label: 'عکس ${fa(i + 1)} تو'),
            if (p['status'] != 'approved') Positioned(top: 0, left: 0, right: 0, child: Container(color: C.black.withValues(alpha: .75), padding: const EdgeInsets.all(3), child: Text(p['status'] == 'rejected' ? 'رد شد' : 'در حال بررسی', textAlign: TextAlign.center, style: TextStyle(fontSize: 12, color: p['status'] == 'rejected' ? C.alert : C.cream)))),
            Positioned(bottom: 5, left: 5, right: 5, child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
              RoundBtn(i == 0 ? 'عکس اصلی' : 'اصلی کردن این عکس', Icons.star_outline_rounded, size: 38, accent: i == 0, onTap: busy ? null : () { if (i > 0) run(() => ref.api.post('/photos/${p['id']}/main')); }),
              RoundBtn('حذف این عکس', Icons.delete_outline_rounded, size: 38, onTap: busy ? null : () async { if (await ask(context, 'عکس حذف شود؟', 'این کار برگشت ندارد.', 'حذف', danger: true)) await run(() => ref.api.delete('/photos/${p['id']}')); }),
            ])),
          ])),
        if (photos.length < 6)
          Semantics(button: true, child: InkWell(borderRadius: BorderRadius.circular(14), onTap: busy ? null : add, child: Container(decoration: BoxDecoration(borderRadius: BorderRadius.circular(14), color: C.accent.withValues(alpha: .06), border: Border.all(color: C.accent.withValues(alpha: .5))), child: Column(mainAxisAlignment: MainAxisAlignment.center, spacing: 6, children: [const Icon(Icons.add_a_photo_outlined, color: C.accent), Text(busy ? 'کمی صبر کن…' : 'افزودن عکس', style: const TextStyle(color: C.accent, fontSize: 14))])))),
      ]),
      if (error != null) Text(error!, style: const TextStyle(color: C.alert)),
      const Text('هر عکس بعد از تأیید همکاران ما به دیگران نشان داده می‌شود. مکان و مشخصات گوشی از داخل فایل پاک می‌شود.', style: dimText),
    ]);
  }
}

class Quiz extends ConsumerStatefulWidget {
  const Quiz({super.key, required this.onSaved});
  final VoidCallback onSaved;
  @override
  ConsumerState<Quiz> createState() => _QuizState();
}

class _QuizState extends ConsumerState<Quiz> {
  late final answers = Json.from(ref.read(meProvider).value?['answers'] is Map ? ref.read(meProvider).value!['answers'] : const {});
  int i = 0;
  bool busy = false;
  String? error;
  Future<void> pick(String id, int v, int total) async {
    if (busy) return;
    setState(() { answers[id] = v; busy = true; error = null; });
    if (i < total - 1) {
      await Future.delayed(const Duration(milliseconds: 180));
      if (mounted) setState(() { i++; busy = false; });
      return;
    }
    try {
      await ref.api.put('/answers', {'answers': answers});
      if (!mounted) return;
      ref..invalidate(meProvider)..invalidate(picksProvider)..invalidate(deckProvider);
      widget.onSaved();
    } catch (e) {
      error = errorText(e);
    }
    if (mounted) setState(() => busy = false);
  }

  @override
  Widget build(BuildContext context) {
    final questions = ref.catalog.list('questions'), q = questions[i];
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, spacing: 10, children: [
      LinearProgressIndicator(value: (i + 1) / questions.length, minHeight: 4, color: C.accent, backgroundColor: C.stone, borderRadius: BorderRadius.circular(4)),
      ConstrainedBox(constraints: const BoxConstraints(minHeight: 110), child: Padding(padding: const EdgeInsets.only(top: 12), child: Text(q['body'], style: display(29, weight: FontWeight.w500)))),
      for (final (k, w) in const ['اصلاً', 'کم', 'تا حدی', 'زیاد', 'کاملاً'].indexed) Btn(w, tone: answers[q['id']] == k + 1 ? Tone.accent : Tone.line, onTap: () => pick(q['id'], k + 1, questions.length)),
      if (error != null) Text(error!, style: const TextStyle(color: C.alert)),
      Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [Btn('پرسش قبل', wide: false, tone: Tone.plain, onTap: i == 0 ? null : () => setState(() => i--)), Text('${fa(i + 1)} از ${fa(questions.length)}', style: dimText)]),
      const Text('جواب‌هایت به کسی نشان داده نمی‌شود؛ فقط در درصد سازگاری اثر دارد.', style: dimText),
    ]);
  }
}
