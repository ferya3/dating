import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import '../core/api.dart';
import '../core/fa.dart';
import '../core/state.dart';
import '../core/theme.dart';
import '../widgets/ui.dart';
import 'auth.dart';
import 'profile_form.dart';

const _titles = ['خودت را معرفی کن', 'هدفت چیست؟', 'چه چیزهایی دوست داری؟', 'کمی از خودت بگو', 'چند پرسش کوتاه', 'عکس‌هایت'];

class Setup extends ConsumerStatefulWidget {
  const Setup({super.key, required this.onDone});
  final VoidCallback onDone;
  @override
  ConsumerState<Setup> createState() => _SetupState();
}

class _SetupState extends ConsumerState<Setup> {
  final d = Draft();
  final y = TextEditingController(), dd = TextEditingController();
  String? month, gender, error;
  bool terms = false, sensitive = false, busy = false;
  int step = 0;
  void changed() => setState(() {});
  @override
  void dispose() {
    d.dispose();
    y.dispose();
    dd.dispose();
    super.dispose();
  }

  Future<void> next(DateTime? born) async {
    setState(() => error = null);
    if (step == 5) return widget.onDone();
    if (step == 3) {
      if (!await ask(context, '${fa(ageOf(born!))} ساله‌ای؟', 'تاریخ تولدت ${fa(int.parse(digits(dd.text)))} ${months[int.parse(month!) - 1]} ${fa(digits(y.text))} است. تاریخ تولد و جنسیت بعداً عوض نمی‌شوند.', 'بله، درست است')) return;
      setState(() => busy = true);
      try {
        await ref.api.put('/profile', {...d.toJson(), 'birth_date': iso(born), 'gender': gender, 'consent_terms': true, 'consent_sensitive': true});
        ref.invalidate(meProvider);
        await ref.read(meProvider.future);
      } catch (e) {
        if (mounted) setState(() { error = errorText(e); busy = false; });
        return;
      }
      busy = false;
    }
    if (mounted) setState(() => step++);
  }

  @override
  Widget build(BuildContext context) {
    final c = ref.catalog, me = ref.me, born = birthDate(y.text, month ?? '', dd.text);
    final ready = switch (step) { 0 => d.name.text.trim().length > 1 && born != null && gender != null && d.v['city_id'] != null, 1 => d.v['intent'] != null && d.v['seeking'] != null, 2 => d.v['interests'].length >= 3, 3 => terms && sensitive, _ => (me['photos'] as List).isNotEmpty };
    Widget consent(bool on, ValueChanged<bool> set, String text) => MergeSemantics(child: InkWell(onTap: () => setState(() => set(!on)), child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [Checkbox(value: on, onChanged: (v) => setState(() => set(v!)), activeColor: C.gold, checkColor: C.ink), Expanded(child: Padding(padding: const EdgeInsets.only(top: 9), child: Text(text, style: const TextStyle(fontSize: 14))))])));
    final fields = switch (step) {
      0 => [
          Field('نام یا نام مستعار', controller: d.name, max: 30, hint: 'لازم نیست نام خانوادگی بنویسی.', onChanged: (_) => changed()),
          Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 10, children: [Expanded(flex: 3, child: Field('روز تولد', controller: dd, number: true, max: 2, onChanged: (_) => changed())), Expanded(flex: 5, child: Pick('ماه', options: [for (final (i, m) in months.indexed) {'id': '${i + 1}', 'label': m}], value: month, onChanged: (v) => setState(() => month = v))), Expanded(flex: 4, child: Field('سال', controller: y, number: true, max: 4, placeholder: '۱۳۷۵', onChanged: (_) => changed()))]),
          if (born != null) Text('${fa(ageOf(born))} ساله. دیگران فقط سنت را می‌بینند.', style: dimText),
          Choices('من', options: c.list('genders'), value: [?gender], onChanged: (v) => setState(() => gender = v.first)), Pick('شهر', options: c.list('cities'), value: d.v['city_id'], onChanged: (v) => setState(() => d.v['city_id'] = v)),
        ],
      1 => goalFields(c, d, changed),
      2 => [interestField(c, d, changed)],
      3 => [...aboutFields(c, d, changed), const Divider(), consent(terms, (v) => terms = v, 'قوانین NOBLE را می‌پذیرم و ۱۸ سال یا بیشتر دارم.'),
          consent(sensitive, (v) => sensitive = v, 'رضایت می‌دهم اینکه با چه کسی می‌خواهم آشنا شوم و جواب پرسش‌هایم درباره‌ی باورهایم، فقط برای پیشنهاد افراد پردازش شود. هر وقت بخواهم می‌توانم با حذف حساب این رضایت را پس بگیرم.'),
          const Btn('خواندن قوانین و حریم خصوصی', tone: Tone.plain, onTap: openTerms)],
      4 => [Quiz(onSaved: () => setState(() => step = 5))],
      _ => [const PhotoGrid()],
    };
    return PopScope(
      canPop: step == 0,
      onPopInvokedWithResult: (didPop, _) { if (!didPop && step > 0 && step < 4) setState(() => step--); },
      child: Sheetless(key: ValueKey(step), title: _titles[step], bottom: Column(mainAxisSize: MainAxisSize.min, children: [
        if (error != null) Padding(padding: const EdgeInsets.only(bottom: 10), child: Text(error!, style: const TextStyle(color: C.alert))),
        Row(children: [
          Expanded(child: step == 4 ? Btn('بعداً جواب می‌دهم', tone: Tone.line, onTap: () => setState(() => step = 5)) : Btn(step == 5 ? 'ورود به NOBLE' : step == 3 ? 'ساختن پروفایل' : 'ادامه', busy: busy, onTap: ready ? () => next(born) : null)),
          if (step > 0 && step < 4) Btn('قبلی', wide: false, tone: Tone.plain, onTap: () => setState(() => step--)),
        ]),
      ]), children: [
        Semantics(label: 'مرحله‌ی ${fa(step + 1)} از ۶', child: Row(spacing: 5, children: [for (var i = 0; i < 6; i++) Expanded(child: Container(height: 4, decoration: BoxDecoration(borderRadius: BorderRadius.circular(4), color: i <= step ? C.gold : C.stone)))])),
        const SizedBox(height: 6), for (final f in fields) Padding(padding: const EdgeInsets.only(top: 18), child: f),
      ]),
    );
  }
}
