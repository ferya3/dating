import 'dart:async';
import 'dart:convert';
import 'dart:math';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:web_socket_channel/web_socket_channel.dart';
import 'api.dart';
import 'state.dart';

typedef Event = ({String type, Json data});

/// Reverb speaks the Pusher protocol. Events only say what changed; the data itself is fetched again.
class Realtime {
  Realtime(this._api, this._key, this._userId) {
    _open();
  }
  final Api _api;
  final String _key, _userId;
  final _events = StreamController<Event>.broadcast();
  WebSocketChannel? _socket;
  Timer? _retry, _ping;
  int _failures = 0;
  bool _closed = false;
  Stream<Event> get events => _events.stream;

  Future<void> _open() async {
    if (_closed) return;
    final socket = _socket = WebSocketChannel.connect(Uri.parse('${site.replaceFirst('http', 'ws')}/app/$_key?protocol=7&client=dart&version=1.0'));
    try {
      await socket.ready;
      socket.stream.listen((m) => _hear(jsonDecode(m as String)), onDone: () => _lost(socket), onError: (_) => _lost(socket), cancelOnError: true);
    } catch (_) {
      _lost(socket);
    }
  }

  Future<void> _hear(Json m) async {
    final data = m['data'] is String && (m['data'] as String).isNotEmpty ? jsonDecode(m['data']) : m['data'];
    switch (m['event'] as String) {
      case 'pusher:connection_established':
        _failures = 0;
        _ping?.cancel();
        _ping = Timer.periodic(const Duration(seconds: 25), (_) => _say('pusher:ping', {}));
        final channel = 'private-user.$_userId';
        try {
          final auth = await _api.post('/broadcasting/auth', {'socket_id': data['socket_id'], 'channel_name': channel});
          _say('pusher:subscribe', {'channel': channel, 'auth': (auth is String ? jsonDecode(auth) : auth)['auth']});
        } catch (_) {
          _socket?.sink.close();
        }
      case 'pusher_internal:subscription_succeeded':
        _events.add((type: 'connected', data: const {})); // whatever happened while we were away
      case 'pusher:ping':
        _say('pusher:pong', {});
      case final String type when !type.startsWith('pusher'):
        _events.add((type: type, data: Json.from(data ?? const {})));
    }
  }

  void _say(String event, Json data) => _socket?.sink.add(jsonEncode({'event': event, 'data': data}));
  void _lost(WebSocketChannel socket) {
    if (_closed || socket != _socket) return;
    _ping?.cancel();
    _retry?.cancel();
    _retry = Timer(Duration(milliseconds: min(30000, 1000 << min(_failures++, 5)) + Random().nextInt(700)), _open);
  }

  void close() {
    _closed = true;
    _retry?.cancel();
    _ping?.cancel();
    _socket?.sink.close();
    _events.close();
  }
}

final realtimeProvider = Provider<Realtime?>((ref) {
  if (!ref.watch(sessionProvider)) return null;
  final id = ref.watch(meProvider.select((m) => m.value?['id'] as String?));
  final key = ref.watch(catalogProvider.select((c) => c.value?.raw['realtime']['key'] as String?));
  if (id == null || key == null) return null;
  final live = Realtime(ref.watch(apiProvider), key, id);
  live.events.listen((e) {
    if (const ['message', 'ended', 'connected', 'notification'].contains(e.type)) ref.invalidate(conversationsProvider);
    if (e.type == 'notification') {
      ref..invalidate(likesProvider)..invalidate(newsProvider);
      ref.invalidate(meProvider);
    }
  });
  ref.onDispose(live.close);
  return live;
});
