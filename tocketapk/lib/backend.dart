import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:flutter/services.dart';

class Backend {
  static const channel = MethodChannel('app.tocket/device');
  static const convexUrl =
      'https://fantastic-labrador-205.eu-west-1.convex.cloud';
  static const convexSite =
      'https://fantastic-labrador-205.eu-west-1.convex.site';
  static const apiKey = 'AIzaSyAvGQA7ASX2Mss60EFN40f33yQ0pvt_yOY';
  final http = HttpClient()..connectionTimeout = const Duration(seconds: 25);
  String? token, refreshToken, uid, email, name;
  DateTime? expires;
  bool get signedIn => refreshToken != null;

  Future<dynamic> request(
    String url, {
    Object? data,
    Uint8List? bytes,
    String? bearer,
    String? contentType,
  }) async {
    final req = await http
        .postUrl(Uri.parse(url))
        .timeout(const Duration(seconds: 30));
    if (bearer != null)
      req.headers.set(HttpHeaders.authorizationHeader, 'Bearer $bearer');
    req.headers.set(
      HttpHeaders.contentTypeHeader,
      contentType ?? 'application/json',
    );
    if (bytes != null) {
      req.add(bytes);
    } else if (data != null) {
      req.write(jsonEncode(data));
    }
    final res = await req.close().timeout(const Duration(seconds: 45));
    final body = await utf8.decoder.bind(res).join();
    final decoded = body.isEmpty ? <String, dynamic>{} : jsonDecode(body);
    if (res.statusCode >= 400) {
      final error = decoded is Map ? decoded['error'] : null;
      throw Exception(
        error is Map
            ? (error['message'] ?? 'Request failed')
            : (error ?? 'Request failed (${res.statusCode})'),
      );
    }
    return decoded;
  }

  Future<void> signIn(
    String address,
    String password, {
    bool create = false,
  }) async {
    final action = create ? 'signUp' : 'signInWithPassword';
    final r = await request(
      'https://identitytoolkit.googleapis.com/v1/accounts:$action?key=$apiKey',
      data: {'email': address, 'password': password, 'returnSecureToken': true},
    );
    token = r['idToken'];
    refreshToken = r['refreshToken'];
    uid = r['localId'];
    email = r['email'] ?? address;
    name = r['displayName'] ?? email?.split('@').first;
    expires = DateTime.now().add(
      Duration(seconds: int.tryParse(r['expiresIn'].toString()) ?? 3600),
    );
    await persist();
  }

  Future<void> persist() async {
    await channel.invokeMethod(
      'saveSession',
      jsonEncode({
        'refreshToken': refreshToken,
        'uid': uid,
        'email': email,
        'name': name,
      }),
    );
  }

  Future<bool> restore() async {
    try {
      final raw = await channel.invokeMethod<String>('loadSession');
      if (raw == null) return false;
      final s = jsonDecode(raw);
      refreshToken = s['refreshToken'];
      uid = s['uid'];
      email = s['email'];
      name = s['name'];
      if (refreshToken == null) return false;
      await refresh();
      return true;
    } catch (_) {
      token = null;
      refreshToken = null;
      uid = null;
      return false;
    }
  }

  Future<void> refresh() async {
    try {
      final raw = await channel.invokeMethod<String>('loadSession');
      if (raw != null) {
        final stored = jsonDecode(raw);
        if (stored['uid'] == uid && stored['refreshToken'] is String) {
          refreshToken = stored['refreshToken'];
        }
      }
    } catch (_) {}
    final req = await http.postUrl(
      Uri.parse('https://securetoken.googleapis.com/v1/token?key=$apiKey'),
    );
    req.headers.set(
      HttpHeaders.contentTypeHeader,
      'application/x-www-form-urlencoded',
    );
    req.write(
      Uri(
        queryParameters: {
          'grant_type': 'refresh_token',
          'refresh_token': refreshToken!,
        },
      ).query,
    );
    final res = await req.close();
    final r = jsonDecode(await utf8.decoder.bind(res).join());
    if (res.statusCode != 200) throw Exception('Please sign in again.');
    token = r['id_token'];
    refreshToken = r['refresh_token'];
    uid = r['user_id'];
    expires = DateTime.now().add(
      Duration(seconds: int.tryParse(r['expires_in'].toString()) ?? 3600),
    );
    await persist();
  }

  Future<String> idToken() async {
    if (refreshToken == null) throw Exception('Please sign in.');
    if (token == null ||
        expires == null ||
        expires!.isBefore(DateTime.now().add(const Duration(minutes: 2))))
      await refresh();
    return token!;
  }

  Future<dynamic> call(
    String path,
    Map<String, dynamic> args, {
    bool mutation = false,
  }) async {
    final r = await request(
      '$convexUrl/api/${mutation ? 'mutation' : 'query'}',
      bearer: await idToken(),
      data: {'path': path, 'args': args, 'format': 'json'},
    );
    if (r['status'] != 'success')
      throw Exception(r['errorMessage'] ?? 'Backend request failed.');
    return r['value'];
  }

  Future<void> signInGoogle() async {
    final handoff = await channel.invokeMapMethod<String, dynamic>(
      'googleSignIn',
    );
    if (handoff == null) throw Exception('Sign-in cancelled.');
    final exchanged = await request(
      '$convexUrl/api/action',
      data: {
        'path': 'mobileExchange:exchange',
        'args': {'code': handoff['code'], 'verifier': handoff['verifier']},
        'format': 'json',
      },
    );
    if (exchanged['status'] != 'success')
      throw Exception(exchanged['errorMessage'] ?? 'Google sign-in expired.');
    final id = exchanged['value'] as String;
    final r = await request(
      'https://identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=$apiKey',
      data: {
        'requestUri': 'https://tocket.vercel.app',
        'postBody': Uri(
          queryParameters: {'id_token': id, 'providerId': 'google.com'},
        ).query,
        'returnSecureToken': true,
        'returnIdpCredential': true,
      },
    );
    token = r['idToken'];
    refreshToken = r['refreshToken'];
    uid = r['localId'];
    email = r['email'];
    name = r['displayName'] ?? email?.split('@').first;
    expires = DateTime.now().add(
      Duration(seconds: int.tryParse(r['expiresIn'].toString()) ?? 3600),
    );
    if (token == null || refreshToken == null)
      throw Exception('Google sign-in could not be completed.');
    await persist();
  }

  Future<void> resetPassword(String address) async {
    await request(
      'https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=$apiKey',
      data: {'requestType': 'PASSWORD_RESET', 'email': address},
    );
  }

  Future<void> verifyEmail() async {
    await request(
      'https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=$apiKey',
      data: {'requestType': 'VERIFY_EMAIL', 'idToken': await idToken()},
    );
  }

  Future<Map<String, dynamic>> profileInfo() async {
    final r = await request(
      'https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=$apiKey',
      data: {'idToken': await idToken()},
    );
    final users = r['users'] as List<dynamic>? ?? [];
    return users.isEmpty
        ? <String, dynamic>{}
        : Map<String, dynamic>.from(users.first);
  }

  Future<void> updateName(String displayName) async {
    final r = await request(
      'https://identitytoolkit.googleapis.com/v1/accounts:update?key=$apiKey',
      data: {
        'idToken': await idToken(),
        'displayName': displayName,
        'returnSecureToken': true,
      },
    );
    name = r['displayName'] ?? displayName;
    if (r['idToken'] != null) token = r['idToken'];
    if (r['refreshToken'] != null) refreshToken = r['refreshToken'];
    await persist();
  }

  Future<void> uploadAvatar(Map<String, dynamic> file) async {
    final bytes = file['bytes'] as Uint8List;
    final mime = file['mimeType'] as String;
    if (!['image/jpeg', 'image/png', 'image/webp'].contains(mime) ||
        bytes.length > 5 * 1024 * 1024) {
      throw Exception('Choose a JPG, PNG or WEBP image under 5 MB.');
    }
    final url =
        await call('avatars:generateUploadUrl', {}, mutation: true) as String;
    final result = await request(url, bytes: bytes, contentType: mime);
    await call('avatars:save', {
      'storageId': result['storageId'],
    }, mutation: true);
  }

  Future<void> signOut() async {
    token = null;
    refreshToken = null;
    uid = null;
    email = null;
    name = null;
    expires = null;
    await channel.invokeMethod('clearSession');
  }

  Future<Map<String, dynamic>?> pickFile() async {
    final f = await channel.invokeMapMethod<String, dynamic>('pickFile');
    return f;
  }

  Future<String> uploadPlayMedia(
    String group,
    String visibility, {
    String? challenge,
    String caption = '',
  }) async {
    final file = await channel.invokeMapMethod<String, dynamic>('pickMedia');
    if (file == null) return '';
    final bytes = file['bytes'] as Uint8List;
    final mime = file['mimeType'] as String;
    final uri = Uri.parse('$convexSite/shared-media').replace(
      queryParameters: {
        'id': group,
        'visibility': visibility,
        if (challenge != null) 'challengeId': challenge,
      },
    );
    final result = await request(
      uri.toString(),
      bytes: bytes,
      bearer: await idToken(),
      contentType: mime,
    );
    final id = result['mediaId'] as String;
    if (caption.trim().isNotEmpty)
      await call('sharedMediaEdits:caption', {
        'id': id,
        'caption': caption,
      }, mutation: true);
    return id;
  }

  Future<Uint8List> playMedia(String id, {bool event = false}) async {
    final uri = event
        ? Uri.parse('$convexSite/event-media')
              .replace(queryParameters: {'id': id})
        : Uri.parse('$convexSite/shared-media')
              .replace(queryParameters: {'storageId': id});
    final req = await http.getUrl(uri);
    req.headers.set(
      HttpHeaders.authorizationHeader,
      'Bearer ${await idToken()}',
    );
    final res = await req.close();
    if (res.statusCode != 200) throw Exception('Memory unavailable.');
    final bytes = BytesBuilder();
    await for (final part in res) {
      bytes.add(part);
    }
    return bytes.takeBytes();
  }

  Future<void> saveTicket(
    Map<String, dynamic> details,
    Map<String, dynamic>? file,
  ) async {
    String? storageId;
    if (file != null) {
      final url = await call('wallet:uploadUrl', {
        'subject': uid,
      }, mutation: true) as String;
      final bytes = file['bytes'] as Uint8List;
      final result = await request(
        url,
        bytes: bytes,
        contentType: file['mimeType'],
      );
      storageId = result['storageId'];
      details['originalFile'] = {
        'id': details['id'],
        'name': file['name'],
        'mimeType': file['mimeType'],
        'size': bytes.length,
      };
    }
    await call('wallet:save', {
      'subject': uid,
      'details': details,
      'importing': false,
      if (storageId != null) 'storageId': storageId,
    }, mutation: true);
  }

  Future<Uint8List> fileBytes(String storageId) async {
    final req = await http.getUrl(
      Uri.parse(
        '$convexSite/wallet-file?id=${Uri.encodeQueryComponent(storageId)}',
      ),
    );
    req.headers.set(
      HttpHeaders.authorizationHeader,
      'Bearer ${await idToken()}',
    );
    final res = await req.close();
    if (res.statusCode != 200) throw Exception('Could not open file.');
    return Uint8List.fromList(await res.expand((x) => x).toList());
  }
}
