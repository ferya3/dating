import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import '../core/fa.dart';
import '../core/state.dart';
import '../core/theme.dart';
import '../widgets/ui.dart';

const _news = {
  'like': (Icons.favorite_outline_rounded, 'یک نفر تو را پسندید.'), 'match': (Icons.chat_bubble_outline_rounded, 'هر دو پسندیدید. گفتگویتان باز شد.'), 'photo_rejected': (Icons.image_not_supported_outlined, 'یکی از عکس‌هایت تأیید نشد. عکس دیگری بگذار.'),
  'story_live': (Icons.motion_photos_on_outlined, 'استوری‌ات تأیید شد و تا ۲۴ ساعت دیده می‌شود.'), 'story_rejected': (Icons.image_not_supported_outlined, 'استوری‌ات تأیید نشد. عکس دیگری بگذار.'),
  'verified': (Icons.verified_outlined, 'هویتت تأیید شد.'), 'verification_failed': (Icons.face_outlined, 'سلفی‌ات تأیید نشد. می‌توانی دوباره بگیری.'), 'warning': (Icons.gpp_maybe_outlined, 'از همکاران ما تذکر گرفتی.'), 'subscription': (Icons.workspace_premium_outlined, 'اشتراکت فعال شد.'),
};

class NewsPage extends ConsumerStatefulWidget {
  const NewsPage({super.key});
  @override
  ConsumerState<NewsPage> createState() => _NewsPageState();
}

class _NewsPageState extends ConsumerState<NewsPage> {
  @override
  void initState() {
    super.initState();
    // Seen by opening the page. What was new stays marked until it is opened again.
    ref.api.post('/notifications/read').ignore();
  }

  @override
  Widget build(BuildContext context) => Loaded(ref.watch(newsProvider), retry: () => ref.invalidate(newsProvider), builder: (all) {
        final list = all.where((n) => _news.containsKey(n['type']));
        return PopScope(
          onPopInvokedWithResult: (_, _) => ref.invalidate(newsProvider),
          child: Sheetless(back: true, title: 'اعلان‌ها', children: [
            if (list.isEmpty) const Padding(padding: EdgeInsets.only(top: 70), child: Blank('خبر تازه‌ای نیست', note: 'پسندها، آشنایی‌ها و نتیجه‌ی بررسی عکس‌هایت این‌جا می‌آید.')),
            for (final n in list) ...[
              Padding(padding: const EdgeInsets.symmetric(vertical: 13), child: Row(spacing: 14, children: [
                Icon(_news[n['type']]!.$1, color: n['read_at'] == null ? C.accent : C.dim), Expanded(child: Text(_news[n['type']]!.$2, style: TextStyle(fontWeight: n['read_at'] == null ? FontWeight.w700 : null))), Text(when(n['created_at']), style: dimText),
              ])), const Divider(),
            ],
          ]),
        );
      });
}
