import 'dart:convert';
import 'dart:typed_data';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:noble/core/api.dart';
import 'package:noble/core/fa.dart';
import 'package:noble/core/realtime.dart';
import 'package:noble/core/state.dart';
import 'package:noble/features/chat.dart';
import 'package:noble/features/discover.dart';
import 'package:noble/features/stories.dart';
import 'package:noble/main.dart';
import 'package:noble/widgets/person.dart';

class FakeServer implements HttpClientAdapter {
  FakeServer(this.answer);
  final (int, Object?) Function(RequestOptions) answer;
  final asked = <RequestOptions>[];
  @override
  Future<ResponseBody> fetch(RequestOptions o, Stream<Uint8List>? _, Future<void>? _) async {
    asked.add(o);
    final (status, body) = answer(o);
    return ResponseBody.fromString(jsonEncode(body), status, headers: {Headers.contentTypeHeader: ['application/json']});
  }
  @override
  void close({bool force = false}) {}
}

Api apiWith(FakeServer server) => Api(dio: Dio(BaseOptions(baseUrl: 'http://test/api/v1'))..httpClientAdapter = server);

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUp(() => FlutterSecureStorage.setMockInitialValues({}));

  test('Jalali birth dates, Persian digits and money', () {
    expect(iso(birthDate('۱۳۷۴', '2', '۱۵')!), '1995-05-05');
    expect(birthDate('1374', '12', '30'), isNull); // not a leap year
    expect(iso(birthDate('1375', '12', '30')!), '1997-03-20');
    expect(birthDate('74', '2', '15'), isNull);
    expect(ageOf(DateTime(2008, 6, 10), DateTime(2026, 6, 9)), 17);
    expect(ageOf(DateTime(2008, 6, 10), DateTime(2026, 6, 10)), 18);
    expect(digits('۰۹۱۲٣'), '09123');
    expect(money(1490, 'EUR'), '۱۴.۹۰ یورو');
    expect(money(12900000, 'IRR'), '۱,۲۹۰,۰۰۰ تومان');
  });

  test('message ids are v4 UUIDs and never repeat', () {
    final ids = List.generate(500, (_) => uuid());
    expect(ids.toSet().length, 500);
    expect(ids.every(RegExp(r'^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$').hasMatch), isTrue);
  });

  test('a refused token is forgotten, and errors carry the server\'s words', () async {
    var signedOut = 0;
    final server = FakeServer((o) => switch (o.path) { '/me' => (401, {'message': 'Unauthenticated.'}), '/likes' => (402, {'code': 'like_limit', 'message': 'پسندهای امروزت تمام شد.'}), _ => (422, {'message': 'x', 'errors': {'name': ['نام لازم است.']}}) });
    final api = apiWith(server)..onSignedOut = () => signedOut++;
    await api.keep('secret');
    await expectLater(api.post('/likes'), throwsA(isA<ApiError>().having((e) => e.code, 'code', 'like_limit').having((e) => e.message, 'message', 'پسندهای امروزت تمام شد.')));
    await expectLater(api.put('/profile', {}), throwsA(isA<ApiError>().having((e) => e.message, 'message', 'نام لازم است.')));
    expect(api.signedIn, isTrue);
    await expectLater(api.get('/me'), throwsA(isA<ApiError>()));
    expect((api.signedIn, signedOut), (false, 1));
    expect(server.asked.first.headers['Authorization'], 'Bearer secret');
    expect(await const FlutterSecureStorage().read(key: 'token'), isNull);
  });

  testWidgets('welcome leads to sign-in, and a wrong code says so', (tester) async {
    final api = apiWith(FakeServer((o) => o.path == '/auth/code' ? (200, {'retry_after': 60}) : (422, {'code': 'code', 'message': 'کد درست نیست.'})));
    await tester.pumpWidget(ProviderScope(retry: (_, _) => null, overrides: [apiProvider.overrideWithValue(api)], child: const NobleApp()));
    await tester.pumpAndSettle();
    expect(Directionality.of(tester.element(find.text('ورود یا ثبت‌نام'))), TextDirection.rtl);
    await tester.ensureVisible(find.text('ورود یا ثبت‌نام'));
    await tester.tap(find.text('ورود یا ثبت‌نام'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), '09120000000');
    await tester.pump();
    await tester.tap(find.text('فرستادن کد'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 50));
    await tester.enterText(find.byType(TextField), '۱۲۳۴۵۶');
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 50));
    expect(find.text('کد درست نیست.'), findsOneWidget);
    expect(api.signedIn, isFalse);
    await tester.pumpWidget(const SizedBox());
  });

  testWidgets('the first message opens a conversation, the next ones go into it', (tester) async {
    final sent = <Json>[];
    final server = FakeServer((o) {
      if (o.method == 'POST' && o.path.endsWith('/messages')) {
        sent.insert(0, {'id': sent.length + 1, 'client_id': o.data['client_id'], 'mine': true, 'body': o.data['body'], 'image': null, 'created_at': '2026-12-26T12:00:00Z', 'flags': <String>[], 'read': false});
        return (201, o.path.startsWith('/people/') ? {'conversation_id': 'c1', 'message': sent.first} : sent.first);
      }
      return (200, o.path == '/conversations/c1/messages' ? {'messages': sent, 'more': false} : o.path == '/discover' ? {'people': <Json>[]} : o.path == '/me' ? {'id': 'me'} : <Json>[]);
    });
    final person = Person({'id': 'p1', 'name': 'سارا', 'age': 28, 'photos': <String>[], 'interests': <String>[], 'prompts': <Json>[]});
    await tester.pumpWidget(ProviderScope(retry: (_, _) => null, overrides: [apiProvider.overrideWithValue(apiWith(server)), realtimeProvider.overrideWithValue(null)], child: MaterialApp(home: ChatPage(id: null, person: person))));
    for (final text in ['سلام', 'خوبی؟']) {
      await tester.enterText(find.byType(TextField), text);
      await tester.pump();
      await tester.tap(find.byIcon(Icons.arrow_upward_rounded));
      await tester.pumpAndSettle();
      expect(find.text(text), findsOneWidget);
    }
    expect([for (final o in server.asked) if (o.method == 'POST' && o.path.endsWith('/messages')) o.path], ['/people/p1/messages', '/conversations/c1/messages']);
  });

  testWidgets('the sides of a card turn its photos, the middle opens the profile', (tester) async {
    var opened = 0;
    final person = Person({'id': 'p1', 'name': 'سارا', 'age': 28, 'city': 'babol', 'photos': ['/a', '/b', '/c'], 'interests': <String>[], 'prompts': <Json>[]});
    final server = FakeServer((o) => (200, {'provinces': [{'id': 'mazandaran', 'label': 'مازندران'}], 'cities': [{'id': 'babol', 'label': 'بابل', 'province': 'mazandaran'}]}));
    await tester.pumpWidget(ProviderScope(retry: (_, _) => null, overrides: [apiProvider.overrideWithValue(apiWith(server))], child: MaterialApp(home: Scaffold(body: Consumer(builder: (_, ref, _) => ref.watch(catalogProvider).hasValue ? PersonCard(person, near: 1, foot: 80, onOpen: () => opened++, onMessage: () {}, onLike: () {}) : const SizedBox())))));
    await tester.pumpAndSettle();
    expect(find.text('بابل، مازندران'), findsOneWidget);
    String shown() => tester.widget<Pic>(find.byType(Pic)).url!;
    final box = tester.getRect(find.byType(PersonCard));
    Future<void> tap(double x) async { await tester.tapAt(Offset(box.left + box.width * x, box.top + 120)); await tester.pump(); }
    await tap(.1);
    expect((shown(), opened), ('/b', 0));
    await tap(.9);
    await tap(.9);
    expect((shown(), opened), ('/c', 0));
    await tap(.5);
    expect(opened, 1);
  });

  testWidgets('stories follow each other, start where one left off, and close at the end', (tester) async {
    final server = FakeServer((o) => (204, null));
    Json story(String id, bool seen) => {'id': id, 'url': '/$id', 'at': '2026-12-26T12:00:00Z', 'seen': seen};
    Person person(String name) => Person({'id': name, 'name': name, 'age': 28, 'photos': <String>[]});
    await tester.pumpWidget(ProviderScope(retry: (_, _) => null, overrides: [apiProvider.overrideWithValue(apiWith(server))], child: MaterialApp(home: Builder(builder: (context) => TextButton(onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => StoryViewer([Reel(person('سارا'), [story('a', true), story('b', false)]), Reel(person('مینا'), [story('c', false)])], 0))), child: const Text('باز کن'))))));
    await tester.tap(find.text('باز کن'));
    Future<void> settle() async { for (var i = 0; i < 6; i++) { await tester.pump(const Duration(milliseconds: 100)); } }
    await settle();
    List<String> seen() => [for (final o in server.asked) o.path];
    expect(find.text('سارا'), findsOneWidget);
    expect(seen(), ['/stories/b/seen']); // the pictures fail to load here, which must not stop anything
    final size = tester.getSize(find.byType(StoryViewer));
    await tester.tapAt(Offset(size.width * .9, size.height / 2)); // back
    await settle();
    expect(seen().last, '/stories/a/seen');
    await tester.pump(const Duration(seconds: 6));
    await settle();
    expect(seen().last, '/stories/b/seen');
    await tester.tapAt(Offset(size.width * .2, size.height / 2)); // onwards, to the next person
    await settle();
    expect(find.text('مینا'), findsOneWidget);
    final hold = await tester.startGesture(Offset(size.width * .2, size.height / 2));
    await tester.pump(const Duration(seconds: 1));
    await tester.pump(const Duration(seconds: 9));
    expect(find.text('مینا'), findsOneWidget);
    await hold.up();
    await tester.pump();
    await tester.pump(const Duration(seconds: 7));
    await settle();
    expect(find.byType(StoryViewer), findsNothing);
  });
}
