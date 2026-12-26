import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import '../core/api.dart';
import '../core/theme.dart';

class Mark extends StatelessWidget {
  const Mark({super.key, this.size = 40});
  final double size;
  @override
  Widget build(BuildContext context) => CustomPaint(size: Size.square(size), painter: const _MarkPainter());
}

class _MarkPainter extends CustomPainter {
  const _MarkPainter();
  @override
  void paint(Canvas canvas, Size size) {
    final k = size.width / 100;
    final pen = Paint()..style = PaintingStyle.stroke..strokeWidth = 5 * k..shader = C.fill.createShader(Offset.zero & size);
    for (final x in const [40.0, 60.0]) {
      canvas.drawPath(Path()..addPolygon([Offset(x * k, 8 * k), Offset((x + 28) * k, 50 * k), Offset(x * k, 92 * k), Offset((x - 28) * k, 50 * k)], true), pen);
    }
  }
  @override
  bool shouldRepaint(_) => false;
}

class Wordmark extends StatelessWidget {
  const Wordmark({super.key, this.size = 28});
  final double size;
  @override
  Widget build(BuildContext context) => Text('NOBLE', textDirection: TextDirection.ltr, style: TextStyle(fontFamily: 'Marcellus', fontSize: size, letterSpacing: size * .14, height: 1.2, color: C.accent));
}

enum Tone { accent, line, plain, ink, danger }

class Btn extends StatelessWidget {
  const Btn(this.label, {super.key, required this.onTap, this.tone = Tone.accent, this.icon, this.busy = false, this.wide = true});
  final String label;
  final VoidCallback? onTap;
  final Tone tone;
  final IconData? icon;
  final bool busy, wide;
  @override
  Widget build(BuildContext context) {
    final color = switch (tone) { Tone.accent => C.onFill, Tone.line => C.accent, Tone.plain => C.dim, Tone.ink => C.cream, Tone.danger => C.alert };
    final edge = switch (tone) { Tone.line => C.accent.withValues(alpha: .75), Tone.danger => C.alert.withValues(alpha: .6), _ => null };
    final on = onTap != null && !busy;
    return Semantics(
      container: true, button: true, enabled: on,
      child: Opacity(
        opacity: onTap == null ? .45 : 1,
        child: Material(
          color: Colors.transparent,
          child: Ink(
            decoration: BoxDecoration(borderRadius: BorderRadius.circular(40), gradient: tone == Tone.accent ? C.fill : null, color: tone == Tone.ink ? C.black : null, border: edge == null ? null : Border.all(color: edge)),
            child: InkWell(
              borderRadius: BorderRadius.circular(40), onTap: on ? onTap : null,
              child: Container(
                constraints: const BoxConstraints(minHeight: 50), width: wide ? double.infinity : null, padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 8),
                child: Row(mainAxisSize: wide ? MainAxisSize.max : MainAxisSize.min, mainAxisAlignment: MainAxisAlignment.center, children: [
                  if (busy) SizedBox.square(dimension: 18, child: CircularProgressIndicator(strokeWidth: 2, color: color)) else if (icon != null) Icon(icon, size: 20, color: color),
                  if (busy || icon != null) const SizedBox(width: 10),
                  Flexible(child: Text(label, textAlign: TextAlign.center, style: TextStyle(color: color, fontWeight: tone == Tone.plain ? null : FontWeight.w700, height: 1.5))),
                ]),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class RoundBtn extends StatelessWidget {
  const RoundBtn(this.label, this.icon, {super.key, required this.onTap, this.size = 48, this.accent = false, this.bare = false, this.tint});
  final String label;
  final IconData icon;
  final VoidCallback? onTap;
  final double size;
  final bool accent, bare;
  final Color? tint;
  @override
  Widget build(BuildContext context) => Tooltip(
        message: label, excludeFromSemantics: true,
        child: Semantics(
          container: true, button: true, label: label, enabled: onTap != null, excludeSemantics: true, onTap: onTap,
          child: Opacity(
            opacity: onTap == null ? .4 : 1,
            child: Material(
              color: Colors.transparent, shape: const CircleBorder(),
              child: Ink(
                width: size, height: size,
                decoration: BoxDecoration(shape: BoxShape.circle, gradient: accent ? C.fill : null, color: accent || bare ? null : C.stone.withValues(alpha: .92)),
                child: InkWell(customBorder: const CircleBorder(), onTap: onTap, child: Icon(icon, size: bare ? 25 : size * .42, color: accent ? C.onFill : tint ?? C.cream)),
              ),
            ),
          ),
        ),
      );
}

class Field extends StatelessWidget {
  const Field(this.label, {super.key, required this.controller, this.hint, this.error, this.lines = 1, this.max, this.ltr = false, this.number = false, this.center = false, this.autofocus = false, this.onChanged, this.autofill, this.placeholder});
  final String label;
  final TextEditingController controller;
  final String? hint, error, placeholder;
  final int lines;
  final int? max;
  final bool ltr, number, center, autofocus;
  final ValueChanged<String>? onChanged;
  final Iterable<String>? autofill;
  @override
  Widget build(BuildContext context) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        ExcludeSemantics(child: Text(label, style: const TextStyle(color: C.dim, fontSize: 14))),
        const SizedBox(height: 6),
        Semantics(
          label: label,
          child: TextField(
            controller: controller, minLines: lines, maxLines: lines == 1 ? 1 : lines + 4, autofocus: autofocus, onChanged: onChanged, autofillHints: autofill, autocorrect: !ltr, enableSuggestions: !ltr,
            textDirection: ltr ? TextDirection.ltr : null, textAlign: center ? TextAlign.center : TextAlign.start, style: center ? const TextStyle(fontSize: 26, letterSpacing: 8) : null,
            keyboardType: number ? TextInputType.number : ltr ? TextInputType.emailAddress : lines > 1 ? TextInputType.multiline : null, inputFormatters: [if (max != null) LengthLimitingTextInputFormatter(max)],
            decoration: InputDecoration(helperText: hint, errorText: error, hintText: placeholder),
          ),
        ),
      ]);
}

class Pick extends StatelessWidget {
  const Pick(this.label, {super.key, required this.options, required this.value, required this.onChanged, this.empty});
  final String label;
  final List<Json> options;
  final String? value, empty;
  final ValueChanged<String?> onChanged;
  @override
  Widget build(BuildContext context) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        ExcludeSemantics(child: Text(label, style: const TextStyle(color: C.dim, fontSize: 14))),
        const SizedBox(height: 6),
        Semantics(
          label: label,
          child: DropdownButtonFormField<String>(
            key: ValueKey(value), initialValue: value ?? (empty == null ? null : ''), isExpanded: true, dropdownColor: C.stone, menuMaxHeight: 420, borderRadius: BorderRadius.circular(12),
            icon: const Icon(Icons.expand_more_rounded, color: C.dim), hint: const Text('انتخاب کن', style: TextStyle(color: C.dim)), style: const TextStyle(fontFamily: 'Vazirmatn', color: C.cream, fontSize: 15),
            items: [if (empty != null) DropdownMenuItem(value: '', child: Text(empty!, style: const TextStyle(color: C.dim))), for (final o in options) DropdownMenuItem(value: o['id'] as String, child: Text(o['label'], overflow: TextOverflow.ellipsis))],
            onChanged: (v) => onChanged(v == '' ? null : v),
          ),
        ),
      ]);
}

class Choices extends StatelessWidget {
  const Choices(this.label, {super.key, required this.options, required this.value, required this.onChanged, this.max = 1, this.note});
  final String label;
  final String? note;
  final List<Json> options;
  final List<String> value;
  final ValueChanged<List<String>> onChanged;
  final int max;
  @override
  Widget build(BuildContext context) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(label, style: const TextStyle(color: C.dim, fontSize: 14)),
        const SizedBox(height: 10),
        Wrap(spacing: 9, runSpacing: 9, children: [
          for (final o in options)
            Builder(builder: (_) {
              final id = o['id'] as String, on = value.contains(id), full = max > 1 && !on && value.length >= max;
              return Semantics(
                button: true, selected: on, enabled: !full,
                child: GestureDetector(
                  onTap: full ? null : () => onChanged(max == 1 ? [id] : on ? value.where((v) => v != id).toList() : [...value, id]),
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 160), padding: const EdgeInsets.symmetric(horizontal: 17, vertical: 9),
                    decoration: BoxDecoration(borderRadius: BorderRadius.circular(40), gradient: on ? C.fill : null, border: Border.all(color: on ? Colors.transparent : C.line)),
                    child: Text(o['label'], style: TextStyle(color: on ? C.onFill : full ? C.dim : C.cream, fontWeight: on ? FontWeight.w700 : null)),
                  ),
                ),
              );
            }),
        ]),
        if (note != null) Padding(padding: const EdgeInsets.only(top: 8), child: Text(note!, style: dimText)),
      ]);
}

class Toggle extends StatelessWidget {
  const Toggle(this.title, {super.key, this.note, required this.value, required this.onChanged});
  final String title;
  final String? note;
  final bool value;
  final ValueChanged<bool> onChanged;
  @override
  Widget build(BuildContext context) => MergeSemantics(
        child: InkWell(
          onTap: () => onChanged(!value),
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 8),
            child: Row(children: [
              Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(title), if (note != null) Text(note!, style: dimText)])),
              const SizedBox(width: 12), Switch(value: value, onChanged: onChanged),
            ]),
          ),
        ),
      );
}

class Cream extends StatelessWidget {
  const Cream({super.key, required this.child});
  final Widget child;
  @override
  Widget build(BuildContext context) => Container(width: double.infinity, padding: const EdgeInsets.all(22), decoration: BoxDecoration(color: C.coal, borderRadius: BorderRadius.circular(22), border: Border.all(color: C.accent.withValues(alpha: .7))), child: child);
}

class Blank extends StatelessWidget {
  const Blank(this.title, {super.key, this.note, this.action, this.onAction});
  final String title;
  final String? note, action;
  final VoidCallback? onAction;
  @override
  Widget build(BuildContext context) => Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(28),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            const Mark(size: 52), const SizedBox(height: 18), Text(title, style: display(28), textAlign: TextAlign.center),
            if (note != null) Padding(padding: const EdgeInsets.only(top: 6), child: Text(note!, textAlign: TextAlign.center, style: const TextStyle(color: C.dim))),
            if (action != null) Padding(padding: const EdgeInsets.only(top: 22), child: Btn(action!, wide: false, tone: Tone.line, onTap: onAction)),
          ]),
        ),
      );
}

/// One way to wait, to fail and to try again. Old data stays on screen while new data is on its way.
class Loaded<T> extends StatelessWidget {
  const Loaded(this.value, {super.key, required this.retry, required this.builder});
  final AsyncValue<T> value;
  final VoidCallback retry;
  final Widget Function(T) builder;
  @override
  Widget build(BuildContext context) => value.hasValue
      ? builder(value.requireValue)
      : value.hasError
          ? Blank('بارگذاری نشد', note: errorText(value.error!), action: 'تلاش دوباره', onAction: retry)
          : const Center(child: SizedBox.square(dimension: 28, child: CircularProgressIndicator(strokeWidth: 2)));
}

/// A page with a large title, kept to a readable width on tablets.
class Sheetless extends StatelessWidget {
  const Sheetless({super.key, required this.title, required this.children, this.actions = const [], this.onRefresh, this.back = false, this.bottom});
  final String title;
  final List<Widget> children, actions;
  final Future<void> Function()? onRefresh;
  final bool back;
  final Widget? bottom;
  @override
  Widget build(BuildContext context) {
    final list = ListView(padding: EdgeInsets.fromLTRB(18, 14, 18, 36 + (bottom == null ? MediaQuery.paddingOf(context).bottom : 0)), children: [
      Row(children: [if (back) Padding(padding: const EdgeInsetsDirectional.only(end: 8), child: RoundBtn('برگشت', Icons.arrow_back_rounded, size: 42, bare: true, onTap: () => Navigator.maybePop(context))), Expanded(child: Semantics(header: true, child: Text(title, style: display(34)))), ...actions]),
      const SizedBox(height: 16), ...children,
    ]);
    return Scaffold(
      body: SafeArea(bottom: false, child: Center(child: ConstrainedBox(constraints: const BoxConstraints(maxWidth: 620), child: onRefresh == null ? list : RefreshIndicator(color: C.accent, backgroundColor: C.stone, onRefresh: onRefresh!, child: list)))),
      bottomNavigationBar: bottom == null ? null : Container(decoration: const BoxDecoration(color: C.black, border: Border(top: BorderSide(color: C.line))), padding: EdgeInsets.fromLTRB(18, 12, 18, 12 + MediaQuery.paddingOf(context).bottom), child: Center(heightFactor: 1, child: ConstrainedBox(constraints: const BoxConstraints(maxWidth: 584), child: bottom))),
    );
  }
}

Future<T?> openSheet<T>(BuildContext context, {required String title, required WidgetBuilder builder, bool tall = false}) => showModalBottomSheet<T>(
      context: context, isScrollControlled: true, useSafeArea: true, constraints: const BoxConstraints(maxWidth: 620),
      builder: (context) => Padding(
        padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
        child: ConstrainedBox(
          constraints: BoxConstraints(minHeight: tall ? MediaQuery.sizeOf(context).height * .9 : 0),
          child: SingleChildScrollView(
            padding: EdgeInsets.fromLTRB(22, 18, 22, 22 + MediaQuery.paddingOf(context).bottom),
            child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              Row(children: [Expanded(child: Text(title, style: display(28))), RoundBtn('بستن', Icons.close_rounded, size: 40, onTap: () => Navigator.pop(context))]),
              const SizedBox(height: 14), builder(context),
            ]),
          ),
        ),
      ),
    );

Future<bool> ask(BuildContext context, String title, String text, String yes, {bool danger = false}) async =>
    await openSheet<bool>(context, title: title, builder: (context) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Text(text, style: const TextStyle(color: C.dim)), const SizedBox(height: 20),
          Btn(yes, tone: danger ? Tone.danger : Tone.accent, onTap: () => Navigator.pop(context, true)), Btn('نه، برگرد', tone: Tone.plain, onTap: () => Navigator.pop(context, false)),
        ])) ?? false;

void tell(BuildContext context, String text) => ScaffoldMessenger.of(context)
  ..hideCurrentSnackBar()
  ..showSnackBar(SnackBar(content: Text(text, style: const TextStyle(fontFamily: 'Vazirmatn', color: C.cream)), backgroundColor: C.stone, behavior: SnackBarBehavior.floating));
