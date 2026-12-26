import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import '../core/api.dart';
import '../core/state.dart';
import '../widgets/person.dart';
import '../widgets/ui.dart';
import 'actions.dart';

class SearchPage extends ConsumerStatefulWidget {
  const SearchPage({super.key});
  @override
  ConsumerState<SearchPage> createState() => _SearchPageState();
}

class _SearchPageState extends ConsumerState<SearchPage> {
  final filters = <String, String?>{};
  List<Person> found = [];
  int page = 1, turn = 0;
  bool more = false, busy = true;
  Object? error;
  @override
  void initState() {
    super.initState();
    load();
  }

  Future<void> load({bool next = false}) async {
    final mine = ++turn;
    setState(() { busy = true; error = null; if (!next) { page = 1; found = []; } });
    try {
      final r = await ref.api.get('/search', {for (final e in filters.entries) if (e.value != null) e.key: e.value, 'page': next ? page + 1 : 1});
      if (!mounted || mine != turn) return;
      setState(() { if (next) page++; found = [...found, ...people(r['people'])]; more = r['more']; busy = false; });
    } catch (e) {
      if (!mounted || mine != turn) return;
      if (e is ApiError && e.status == 402) {
        for (final k in ['education', 'marital', 'verified']) { filters.remove(k); }
        load();
        await problem(context, e);
        return;
      }
      setState(() { error = e; busy = false; });
    }
  }

  void put(String k, String? v) {
    filters[k] = v;
    load();
  }

  @override
  Widget build(BuildContext context) {
    final c = ref.catalog;
    Widget pick(String k, String label, String group) => Pick(label, empty: 'همه', options: c.list(group), value: filters[k], onChanged: (v) => put(k, v));
    return Sheetless(back: true, title: 'جست‌وجو', children: [
      Row(spacing: 10, children: [Expanded(child: pick('city_id', 'شهر', 'cities')), Expanded(child: pick('intent', 'هدف', 'intents'))]), const SizedBox(height: 12),
      Row(spacing: 10, children: [Expanded(child: pick('interest', 'علاقه', 'interests')), Expanded(child: pick('education', 'تحصیلات', 'education'))]), const SizedBox(height: 8),
      Toggle('فقط هویت‌های تأییدشده', value: filters['verified'] == '1', onChanged: (v) => put('verified', v ? '1' : null)), const SizedBox(height: 14),
      PeopleGrid(found, onOpen: (p) => openPerson(context, ref, p, () => setState(() => found.removeWhere((x) => x.id == p.id)))), const SizedBox(height: 16),
      if (busy) const Center(child: CircularProgressIndicator(strokeWidth: 2)) else if (error != null) Blank('بارگذاری نشد', note: errorText(error!), action: 'تلاش دوباره', onAction: load) else if (found.isEmpty) const Blank('کسی پیدا نشد', note: 'محدوده‌ی سن و فاصله از تنظیماتت هم در جست‌وجو اثر دارد.') else if (more) Btn('بیشتر', tone: Tone.line, onTap: () => load(next: true)),
    ]);
  }
}
