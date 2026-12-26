import 'dart:async';
import 'dart:convert';
import 'dart:math';
import 'package:flutter/widgets.dart' show AppLifecycleListener;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:web_socket_channel/web_socket_channel.dart';
import 'api.dart';
import 'state.dart';

typedef Event = ({String type, Json data});

/// Reverb speaks the Pusher protocol. Events only say what changed; the data itself is fetched again.
/// "sync" means: something may have been missed, look again. It comes after every connection, and every few
/// seconds for as long as there is none, so messages still arrive on networks that block sockets.
class Realtime {
  Realtime(this._api, this._key, this._userId) {
    _open();
    _look = Timer.periodic(const Duration(seconds: 5), (_) { if (!_live && _awake) _tell('sync'); });
    // A phone cuts sockets in the background without telling us.
    _life = AppLifecycleListener(onHide: () => _awake = false, onShow: () { _awake = true; _again(); });
  }
  final Api _api;
  final String _key, _userId;
  final _events = StreamController<Event>.broadcast();
  WebSocketChannel? _socket;
  Timer? _retry, _ping;
  late final Timer _look;
  late final AppLifecycleListener _life;
  DateTime _heard = DateTime.now();
  int _failures = 0;
  bool _closed = false, _live = false, _awake = true;
  Stream<Event> get events => _events.stream;

  void _tell(String type, [Json data = const {}]) { if (!_closed) _events.add((type: type, data: data)); }

  void _again() {
    if (_closed) return;
    final old = _socket;
    _socket = null;
    _live = false;
    _failures = 0;
    _ping?.cancel();
    _retry?.cancel();
    old?.sink.close().ignore();
    _tell('sync');
    _open();
  }

  Future<void> _open() async {
    if (_closed) return;
    final socket = _socket = WebSocketChannel.connect(Uri.parse('${site.replaceFirst('http', 'ws')}/app/$_key?protocol=7&client=dart&version=1.0'));
    try {
      await socket.ready;
      if (socket != _socket || _closed) return socket.sink.close().ignore();
      socket.stream.listen((m) { if (socket == _socket) _hear(jsonDecode(m as String)); }, onDone: () => _lost(socket), onError: (_) => _lost(socket), cancelOnError: true);
    } catch (_) {
      _lost(socket);
    }
  }

  Future<void> _hear(Json m) async {
    _heard = DateTime.now();
    final data = m['data'] is String && (m['data'] as String).isNotEmpty ? jsonDecode(m['data']) : m['data'];
    switch (m['event'] as String) {
      case 'pusher:connection_established':
        _failures = 0;
        _ping?.cancel();
        _ping = Timer.periodic(const Duration(seconds: 25), (_) => DateTime.now().difference(_heard).inSeconds > 60 ? _again() : _say('pusher:ping', {}));
        final channel = 'private-user.$_userId';
        try {
          final auth = await _api.post('/broadcasting/auth', {'socket_id': data['socket_id'], 'channel_name': channel});
          _say('pusher:subscribe', {'channel': channel, 'auth': (auth is String ? jsonDecode(auth) : auth)['auth']});
        } catch (_) {
          _socket?.sink.close();
        }
      case 'pusher_internal:subscription_succeeded':
        _live = true;
        _tell('sync'); // whatever happened while we were away
      case 'pusher:ping':
        _say('pusher:pong', {});
      case final String type when !type.startsWith('pusher'):
        _tell(type, Json.from(data ?? const {}));
    }
  }

  void _say(String event, Json data) => _socket?.sink.add(jsonEncode({'event': event, 'data': data}));
  void _lost(WebSocketChannel socket) {
    if (_closed || socket != _socket) return;
    _live = false;
    _ping?.cancel();
    _retry?.cancel();
    _retry = Timer(Duration(milliseconds: min(30000, 1000 << min(_failures++, 5)) + Random().nextInt(700)), _open);
  }

  void close() {
    _closed = true;
    _look.cancel();
    _life.dispose();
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
    if (const ['message', 'ended', 'sync', 'notification'].contains(e.type)) ref.invalidate(conversationsProvider);
    if (e.type == 'notification') {
      ref..invalidate(likesProvider)..invalidate(newsProvider)..invalidate(storiesProvider);
      ref.invalidate(meProvider);
    }
  });
  ref.onDispose(live.close);
  return live;
});
