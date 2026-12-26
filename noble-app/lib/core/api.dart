import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

typedef Json = Map<String, dynamic>;

/// The site's address. Nginx answers the API, the socket and the web pages on this one address.
const site = String.fromEnvironment('SITE_URL', defaultValue: 'http://localhost:8088');

class ApiError implements Exception {
  ApiError(this.status, this.code, this.message);
  final int status;
  final String code, message;
  @override
  String toString() => message;
}

String errorText(Object e) => e is ApiError ? e.message : 'مشکلی پیش آمد. دوباره امتحان کن.';

/// The access token lives in the Keychain / Keystore, never in plain preferences.
class Api {
  Api({Dio? dio, FlutterSecureStorage? store})
      : _store = store ?? const FlutterSecureStorage(iOptions: IOSOptions(accessibility: KeychainAccessibility.first_unlock_this_device)),
        _dio = dio ?? Dio(BaseOptions(baseUrl: '$site/api/v1', connectTimeout: const Duration(seconds: 12), receiveTimeout: const Duration(seconds: 30))) {
    if (kReleaseMode && !kIsWeb && !site.startsWith('https://')) throw StateError('SITE_URL must be https in a release build');
    _dio.options
      ..headers['Accept'] = 'application/json'
      ..validateStatus = (_) => true;
  }
  final Dio _dio;
  final FlutterSecureStorage _store;
  String? _token;
  void Function()? onSignedOut;

  bool get signedIn => _token != null;
  Future<void> restore() async {
    try {
      _token = await _store.read(key: 'token');
    } catch (_) {
      _token = null; // the key store was reset: sign in again
    }
  }

  Future<void> keep(String token) async {
    _token = token;
    await _store.write(key: 'token', value: token);
  }

  Future<void> forget() async {
    _token = null;
    await _store.delete(key: 'token');
    onSignedOut?.call();
  }

  Future<dynamic> get(String path, [Json? query]) => call('GET', path, query: query);
  Future<dynamic> post(String path, [Object? body]) => call('POST', path, body: body);
  Future<dynamic> put(String path, Object body) => call('PUT', path, body: body);
  Future<dynamic> delete(String path, [Object? body]) => call('DELETE', path, body: body);

  Future<dynamic> call(String method, String path, {Object? body, Json? query}) async {
    final sent = _token;
    final Response<dynamic> r;
    try {
      r = await _dio.request(path, data: body, queryParameters: query, options: Options(method: method, headers: sent == null ? null : {'Authorization': 'Bearer $sent'}));
    } on DioException {
      throw ApiError(0, 'offline', 'اینترنت وصل نیست یا سرور جواب نمی‌دهد.');
    }
    final status = r.statusCode ?? 0;
    if (status >= 200 && status < 300) return r.data == '' ? null : r.data;
    // Only if this request carried the token we still hold: an old answer must not end a new session.
    if (status == 401 && sent != null && sent == _token) await forget();
    final data = r.data is Map ? r.data as Map : const {};
    final errors = data['errors'];
    final first = errors is Map && errors.isNotEmpty ? (errors.values.first as List).first as String : null;
    throw ApiError(status, '${data['code'] ?? ''}', first ?? (status == 401 ? 'دوباره وارد شو.' : status == 429 ? '${data['code'] == null ? 'کمی صبر کن و دوباره امتحان کن.' : data['message']}' : data['code'] != null ? '${data['message']}' : 'مشکلی پیش آمد. دوباره امتحان کن.'));
  }

  static String media(String url) => url.startsWith('http') || url.startsWith('data:') ? url : '$site$url';
}
