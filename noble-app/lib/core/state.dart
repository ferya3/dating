import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'api.dart';

class Person {
  Person(this.raw);
  final Json raw;
  String get id => raw['id'];
  String get name => raw['name'];
  int get age => raw['age'];
  bool get verified => raw['verified'] == true;
  bool get blurred => raw['blurred'] == true;
  List<String> get photos => List<String>.from(raw['photos']);
  List<String> get interests => List<String>.from(raw['interests']);
  List<Json> get prompts => List<Json>.from(raw['prompts']);
  Json? get compatibility => raw['compatibility'];
  int? get score => compatibility?['score'];
  List<String> get shared => List<String>.from(compatibility?['shared'] ?? const []);

  /// Present (even when empty) only on people who have already liked us.
  bool get likedMe => raw.containsKey('note');
  String? get note => raw['note'];
}

List<Person> people(dynamic list) => [for (final p in list as List) Person(p)];

class Catalog {
  Catalog(this.raw);
  final Json raw;
  List<Json> list(String group) => List<Json>.from(raw[group]);
  String label(String group, Object? id) => list(group).where((o) => o['id'] == id).map((o) => o['label'] as String).firstOrNull ?? '';
}

final apiProvider = Provider<Api>((_) => throw UnimplementedError());

/// True while someone is signed in.
class Session extends Notifier<bool> {
  @override
  bool build() {
    final api = ref.watch(apiProvider);
    api.onSignedOut = () => state = false;
    return api.signedIn;
  }

  void signedIn() => state = true;
}

final sessionProvider = NotifierProvider<Session, bool>(Session.new);

/// Everything personal watches the session, so nothing of one account is left for the next.
Api _mine(Ref ref) {
  ref.watch(sessionProvider);
  return ref.watch(apiProvider);
}

final catalogProvider = FutureProvider((ref) async => Catalog(await ref.watch(apiProvider).get('/catalog')));
final meProvider = FutureProvider<Json>((ref) async => await _mine(ref).get('/me'));
final conversationsProvider = FutureProvider((ref) async => List<Json>.from(await _mine(ref).get('/conversations')));
final likesProvider = FutureProvider<Json>((ref) async => await _mine(ref).get('/likes'));
final newsProvider = FutureProvider((ref) async => List<Json>.from(await _mine(ref).get('/notifications')));
final storiesProvider = FutureProvider<Json>((ref) async => await _mine(ref).get('/stories'));
final picksProvider = FutureProvider<Json>((ref) async => await _mine(ref).get('/compatibility'));

/// The order of the first page: all (best fit), new, nearby or popular.
class Sort extends Notifier<String> {
  @override
  String build() {
    ref.watch(sessionProvider);
    return 'all';
  }

  void pick(String v) => state = v;
}

final sortProvider = NotifierProvider<Sort, String>(Sort.new);

class Deck extends AsyncNotifier<Json> {
  @override
  Future<Json> build() async {
    final sort = ref.watch(sortProvider);
    return {...await _mine(ref).get('/discover', {'sort': sort}), 'sort': sort};
  }

  void drop(String id, {Object? likesLeft}) {
    final d = state.value;
    if (d == null) return;
    final rest = [for (final p in d['people']) if (p['id'] != id) p];
    // The deck is a page of the best people; when it runs out there may be more.
    if (rest.isEmpty) return ref.invalidateSelf();
    state = AsyncData({...d, 'people': rest, 'likes_left': ?likesLeft});
  }

  void putBack(Json person) => state = AsyncData({...?state.value, 'reason': null, 'people': [person, ...?(state.value?['people'] as List?)]});
}

final deckProvider = AsyncNotifierProvider<Deck, Json>(Deck.new);

extension Shortcuts on WidgetRef {
  Api get api => read(apiProvider);
  Catalog get catalog => watch(catalogProvider).requireValue; // the gate waits for it
  Json get me => watch(meProvider).requireValue;
}
