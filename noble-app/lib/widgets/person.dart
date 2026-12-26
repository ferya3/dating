import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import '../core/api.dart';
import '../core/fa.dart';
import '../core/state.dart';
import '../core/theme.dart';
import 'ui.dart';

class Pic extends StatelessWidget {
  const Pic(this.url, {super.key, this.label});
  final String? url, label;
  @override
  Widget build(BuildContext context) => url == null
      ? const ColoredBox(color: C.stone, child: SizedBox.expand())
      : Image.network(Api.media(url!), key: ValueKey(url), fit: BoxFit.cover, width: double.infinity, height: double.infinity, semanticLabel: label, excludeFromSemantics: label == null, gaplessPlayback: true,
          frameBuilder: (_, child, frame, sync) => ColoredBox(color: C.stone, child: AnimatedOpacity(opacity: frame == null && !sync ? 0 : 1, duration: const Duration(milliseconds: 250), child: child)),
          filterQuality: FilterQuality.medium, errorBuilder: (_, _, _) => const ColoredBox(color: C.stone, child: Center(child: Icon(Icons.image_not_supported_outlined, color: C.dim))));
}

class Avatar extends StatelessWidget {
  const Avatar(this.url, {super.key, this.size = 56});
  final String? url;
  final double size;
  @override
  Widget build(BuildContext context) => Container(width: size, height: size, clipBehavior: Clip.antiAlias, decoration: const BoxDecoration(shape: BoxShape.circle), foregroundDecoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: C.accent.withValues(alpha: .4))), child: Pic(url));
}

class NameLine extends StatelessWidget {
  const NameLine(this.p, {super.key, this.size = 24});
  final Person p;
  final double size;
  @override
  Widget build(BuildContext context) => Row(mainAxisSize: MainAxisSize.min, children: [
        Flexible(child: Text('${p.name}، ${fa(p.age)}', overflow: TextOverflow.ellipsis, maxLines: 1, style: display(size))),
        if (p.verified) Padding(padding: const EdgeInsetsDirectional.only(start: 6), child: Icon(Icons.verified_rounded, color: C.amber, size: size * .72, semanticLabel: 'هویت تأییدشده')),
      ]);
}

/// "Kashan, Isfahan"; the province is left out where it would repeat the city, and abroad.
String placeOf(Catalog c, String? city) {
  final o = c.list('cities').where((x) => x['id'] == city).firstOrNull, province = c.label('provinces', o?['province']);
  return o == null ? '' : o['province'] == 'abroad' || province == o['label'] ? o['label'] : '${o['label']}، $province';
}

String whereOf(Catalog c, Person p) => [placeOf(c, p.raw['city']), if ((p.raw['distance_km'] ?? 0) > 0) 'حدود ${fa(p.raw['distance_km'])} کیلومتر', c.label('intents', p.raw['intent'])].where((x) => x.isNotEmpty).join(' · ');

/// The number, inside a ring filled to the same amount.
class Score extends StatelessWidget {
  const Score(this.value, {super.key, this.size = 64});
  final int value;
  final double size;
  @override
  Widget build(BuildContext context) => Semantics(
        label: 'سازگاری ${fa(value)} از صد', excludeSemantics: true,
        child: Container(
          width: size, height: size, decoration: BoxDecoration(shape: BoxShape.circle, color: C.black.withValues(alpha: .7)),
          child: Stack(fit: StackFit.expand, children: [
            CircularProgressIndicator(value: value / 100, strokeWidth: size * .045, color: C.accent, backgroundColor: C.line, strokeCap: StrokeCap.round),
            Center(child: Text('${fa(value)}٪', style: TextStyle(fontWeight: FontWeight.w700, fontSize: size * .26, height: 1.2, color: C.cream))),
          ]),
        ),
      );
}

const parts = {'goals': 'هدف رابطه', 'interests': 'علاقه‌های مشترک', 'values': 'ارزش‌ها و شخصیت', 'distance': 'فاصله', 'lifestyle': 'سبک زندگی', 'age': 'سن دلخواه'};

class Breakdown extends ConsumerWidget {
  const Breakdown(this.data, {super.key, required this.onUpgrade});
  final Json data;
  final VoidCallback onUpgrade;
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    if (data['parts'] == null) return Btn('جزئیات این عدد با اشتراک ویژه باز می‌شود', icon: Icons.lock_outline_rounded, tone: Tone.line, onTap: onUpgrade);
    final weights = ref.catalog.raw['weights'];
    return Column(children: [
      for (final MapEntry(:key, value: label) in parts.entries)
        Padding(
          padding: const EdgeInsets.only(bottom: 12),
          child: Column(children: [
            Row(children: [
              Expanded(child: Text.rich(TextSpan(text: label, style: const TextStyle(fontSize: 14), children: [TextSpan(text: '  (${fa(weights[key])}٪ از امتیاز)', style: dimText)]))),
              Text(data['parts'][key] == null ? 'اطلاعات کافی نیست' : '${fa(data['parts'][key])}٪', style: TextStyle(fontSize: 14, color: data['parts'][key] == null ? C.dim : C.accent)),
            ]),
            const SizedBox(height: 5),
            ExcludeSemantics(child: LinearProgressIndicator(value: (data['parts'][key] ?? 0) / 100, minHeight: 4, color: C.accent, backgroundColor: C.stone, borderRadius: BorderRadius.circular(4))),
          ]),
        ),
    ]);
  }
}

/// Everything below the first photo. People's own words sit on cream, facts stay on black.
class Details extends ConsumerWidget {
  const Details(this.p, {super.key, required this.onUpgrade});
  final Person p;
  final VoidCallback onUpgrade;
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = ref.catalog;
    final facts = <(IconData, String)>[
      (Icons.work_outline_rounded, p.raw['job'] ?? ''), (Icons.school_outlined, c.label('education', p.raw['education'])), (Icons.straighten_rounded, p.raw['height'] == null ? '' : '${fa(p.raw['height'])} سانتی‌متر'),
      (Icons.favorite_outline_rounded, c.label('marital', p.raw['marital'])), (Icons.child_care_rounded, c.label('children', p.raw['children'])), (Icons.smoking_rooms_rounded, c.label('smoking', p.raw['smoking'])),
    ].where((f) => f.$2.isNotEmpty);
    final interests = [...p.shared, ...p.interests.where((i) => !p.shared.contains(i))];
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, spacing: 22, children: [
      if ((p.raw['bio'] ?? '') != '') Text(p.raw['bio'], style: display(25, weight: FontWeight.w500)),
      if (facts.isNotEmpty) Column(children: [for (final (icon, text) in facts) Padding(padding: const EdgeInsets.symmetric(vertical: 4), child: Row(children: [Icon(icon, size: 20, color: C.accent), const SizedBox(width: 12), Expanded(child: Text(text))]))]),
      for (final x in p.prompts) Cream(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(c.label('prompts', x['id']), style: const TextStyle(color: C.accent, fontSize: 13)), const SizedBox(height: 4), Text(x['answer'], style: display(27, color: C.cream))])),
      for (final (i, url) in p.photos.skip(1).indexed) ClipRRect(borderRadius: BorderRadius.circular(18), child: AspectRatio(aspectRatio: 4 / 5, child: Pic(url, label: 'عکس ${fa(i + 2)} از ${p.name}'))),
      if (interests.isNotEmpty) Wrap(spacing: 8, runSpacing: 8, children: [for (final i in interests) Container(padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 5), decoration: BoxDecoration(borderRadius: BorderRadius.circular(30), border: Border.all(color: p.shared.contains(i) ? C.accent : C.line)), child: Text(c.label('interests', i), style: TextStyle(fontSize: 14, color: p.shared.contains(i) ? C.accent : C.cream)))]),
      if (p.score != null) ...[const Divider(), Row(children: [Score(p.score!), const SizedBox(width: 14), Expanded(child: Text('چقدر به هم می‌آیید', style: display(26)))]), Breakdown(p.compatibility!, onUpgrade: onUpgrade)],
    ]);
  }
}

class Hero45 extends ConsumerWidget {
  const Hero45(this.p, {super.key, this.menu});
  final Person p;
  final VoidCallback? menu;
  @override
  Widget build(BuildContext context, WidgetRef ref) => ClipRRect(
        borderRadius: BorderRadius.circular(26),
        child: Stack(fit: StackFit.expand, children: [
          Pic(p.photos.firstOrNull, label: 'عکس ${p.name}'),
          const DecoratedBox(decoration: BoxDecoration(gradient: LinearGradient(begin: Alignment.bottomCenter, end: Alignment.topCenter, colors: [C.black, Color(0x22070707), Color(0x00070707)], stops: [0, .5, .7]))),
          if (menu != null) PositionedDirectional(top: 14, end: 14, child: RoundBtn('گزینه‌های ${p.name}', Icons.more_horiz_rounded, size: 44, onTap: menu)),
          if (p.blurred) PositionedDirectional(top: 18, start: 14, end: 70, child: Align(alignment: AlignmentDirectional.centerStart, child: Container(padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5), decoration: BoxDecoration(color: C.black.withValues(alpha: .75), borderRadius: BorderRadius.circular(30)), child: const Text('عکس‌ها بعد از آشنایی باز می‌شوند', style: TextStyle(fontSize: 13))))),
          PositionedDirectional(bottom: 20, start: 20, end: 20, child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [NameLine(p, size: 34), Text(whereOf(ref.catalog, p), style: const TextStyle(fontSize: 14))])), if (p.score != null) Score(p.score!, size: 70)])),
        ]),
      );
}

class PeopleGrid extends ConsumerWidget {
  const PeopleGrid(this.list, {super.key, required this.onOpen});
  final List<Person> list;
  final ValueChanged<Person> onOpen;
  @override
  Widget build(BuildContext context, WidgetRef ref) => GridView.count(
        shrinkWrap: true, physics: const NeverScrollableScrollPhysics(), crossAxisCount: MediaQuery.sizeOf(context).width > 560 ? 3 : 2, mainAxisSpacing: 12, crossAxisSpacing: 12, childAspectRatio: 3 / 4.1,
        children: [
          for (final p in list)
            Semantics(
              button: true, label: 'دیدن پروفایل ${p.name}',
              child: GestureDetector(
                onTap: () => onOpen(p),
                child: ClipRRect(borderRadius: BorderRadius.circular(18), child: Stack(fit: StackFit.expand, children: [
                  Pic(p.photos.firstOrNull),
                  const DecoratedBox(decoration: BoxDecoration(gradient: LinearGradient(begin: Alignment.bottomCenter, end: Alignment.topCenter, colors: [C.black, Color(0x00070707)], stops: [0, .65]))),
                  if (p.score != null) PositionedDirectional(top: 10, end: 10, child: Container(padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 2), decoration: BoxDecoration(color: C.black.withValues(alpha: .75), borderRadius: BorderRadius.circular(20)), child: Text('${fa(p.score!)}٪', style: const TextStyle(color: C.accent, fontWeight: FontWeight.w700, fontSize: 13)))),
                  PositionedDirectional(bottom: 12, start: 14, end: 14, child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    if ((p.note ?? '').isNotEmpty) Container(margin: const EdgeInsets.only(bottom: 8), padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 6), decoration: BoxDecoration(gradient: C.fill, borderRadius: BorderRadius.circular(12)), child: Text(p.note!, maxLines: 3, overflow: TextOverflow.ellipsis, style: const TextStyle(color: C.onFill, fontSize: 13, height: 1.5))),
                    NameLine(p), Text(whereOf(ref.catalog, p), maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 12)),
                  ])),
                ])),
              ),
            ),
        ],
      );
}
