import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';

import 'backend.dart';
import 'chat.dart' show ChatMedia;
import 'ui.dart';

class CircleChatPage extends StatefulWidget {
  final Backend backend;
  final Map<String, dynamic> circle;
  const CircleChatPage({
    super.key,
    required this.backend,
    required this.circle,
  });
  @override
  State<CircleChatPage> createState() => _CircleChatPageState();
}

class _CircleChatPageState extends State<CircleChatPage> {
  final composer = TextEditingController();
  final scroll = ScrollController();
  final picker = ImagePicker();
  Map<String, dynamic> data = {};
  Map<String, dynamic> details = {};
  Timer? poll, sharingTimer;
  DateTime? sharingUntil;
  bool loading = false, busy = false;
  int pinIndex = 0;
  Map? reply;
  String get id => widget.circle['_id'].toString();
  Backend get api => widget.backend;
  List<Map> rows(String key) =>
      (data[key] as List? ?? []).whereType<Map>().toList();
  Map? get me => rows('members').where((m) => m['isMe'] == true).firstOrNull;
  bool get admin => me?['role'] == 'owner' || me?['role'] == 'admin';
  Map get group => data['circle'] as Map? ?? widget.circle;
  final commands = const {
    'circle': 'Group coordination',
    'status': 'Post an update',
    'battery': 'Share your battery percentage',
    'location': 'Share your location',
    'midpoint': 'Create a meeting point',
    'meetup': 'Schedule a meetup',
    'help': 'Show commands',
  };
  @override
  void initState() {
    super.initState();
    load();
    poll = Timer.periodic(const Duration(seconds: 8), (_) => load());
  }

  @override
  void dispose() {
    poll?.cancel();
    sharingTimer?.cancel();
    composer.dispose();
    scroll.dispose();
    super.dispose();
  }

  Future<dynamic> call(
    String path,
    Map<String, dynamic> args, {
    bool mutation = true,
  }) => api.call(path, args, mutation: mutation);
  Future<void> load() async {
    if (loading) return;
    loading = true;
    try {
      final value = await call('circles:live', {
        'circleId': id,
      }, mutation: false);
      final extra = await call('groupConversation:details', {
        'circleId': id,
      }, mutation: false);
      final atBottom =
          !scroll.hasClients ||
          scroll.position.maxScrollExtent - scroll.offset < 100;
      final oldCount = rows('messages').length;
      if (mounted) {
        setState(() {
          data = Map<String, dynamic>.from(value);
          details = Map<String, dynamic>.from(extra);
        });
        if (atBottom && oldCount != rows('messages').length) {
          WidgetsBinding.instance.addPostFrameCallback((_) {
            if (mounted && scroll.hasClients)
              scroll.jumpTo(scroll.position.maxScrollExtent);
          });
        }
      }
      if (oldCount != rows('messages').length || oldCount == 0) {
        await call('circles:markRead', {'circleId': id});
      }
    } catch (e) {
      if (mounted && data.isEmpty) notify(e);
    } finally {
      loading = false;
    }
  }

  void notify(Object e) {
    if (mounted)
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(errorText(e))));
  }

  Future<void> run(Future<void> Function() action) async {
    if (busy) return;
    setState(() => busy = true);
    try {
      await action();
      await load();
    } catch (e) {
      notify(e);
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<String> upload(XFile file) async {
    final bytes = await file.readAsBytes();
    if (bytes.length > 20 * 1024 * 1024)
      throw Exception('Choose a file under 20 MB.');
    final mime =
        file.mimeType ??
        (file.name.toLowerCase().endsWith('.mp4') ? 'video/mp4' : 'image/jpeg');
    final url = await call('chats:uploadUrl', {}) as String;
    final result = await api.request(url, bytes: bytes, contentType: mime);
    return result['storageId'] as String;
  }

  Future<void> send({XFile? file}) async {
    final text = composer.text.trim();
    if (file == null && text.startsWith('/')) {
      final parts = text.split(RegExp(r'\s+'));
      final cmd = parts.first.substring(1);
      composer.clear();
      await command(cmd, parts.skip(1).join(' '));
      return;
    }
    if (text.isEmpty && file == null) return;
    await run(() async {
      final storage = file == null ? null : await upload(file);
      final mime = file?.mimeType ?? '';
      await call('groupConversation:send', {
        'circleId': id,
        'text': text,
        if (reply != null) 'replyTo': reply!['_id'],
        if (storage != null) 'storageId': storage,
        if (storage != null)
          'mediaType': mime.startsWith('video/') ? 'video' : 'image',
      });
      composer.clear();
      if (mounted) setState(() => reply = null);
    });
  }

  Future<void> pickMedia() async {
    final file = await picker.pickMedia();
    if (file != null) await send(file: file);
  }

  Future<void> command(String cmd, [String arg = '']) async {
    if (!commands.containsKey(cmd)) {
      notify(Exception('Unknown command. Use /help.'));
      return;
    }
    if (cmd == 'battery' && arg.isNotEmpty) {
      final n = int.tryParse(arg);
      if (n == null || n < 0 || n > 100) {
        notify(Exception('Enter a percentage from 0 to 100.'));
        return;
      }
      await run(() async {
        await call('circles:setBattery', {'circleId': id, 'batteryPct': n});
      });
      return;
    }
    if (cmd == 'help' || cmd == 'circle') {
      await coordination(help: cmd == 'help');
      return;
    }
    if (cmd == 'location') {
      await locationSheet();
      return;
    }
    final name = TextEditingController(
      text: cmd == 'midpoint' || cmd == 'meetup' ? arg : '',
    );
    final value = TextEditingController(
      text: cmd == 'status' || cmd == 'battery' ? arg : '',
    );
    final coords = TextEditingController();
    final description = TextEditingController();
    final when = TextEditingController();
    XFile? photo;
    if (!mounted) return;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, refresh) => AlertDialog(
          title: Text(
            cmd == 'midpoint'
                ? 'Meeting point'
                : cmd == 'meetup'
                ? 'Meetup'
                : cmd == 'battery'
                ? 'Battery percentage'
                : 'Group status',
          ),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (cmd == 'status' || cmd == 'battery')
                  TextField(
                    controller: value,
                    keyboardType: cmd == 'battery'
                        ? TextInputType.number
                        : TextInputType.text,
                    decoration: InputDecoration(
                      labelText: cmd == 'battery'
                          ? 'Your reported percentage'
                          : 'Status',
                    ),
                  ),
                if (cmd == 'midpoint' || cmd == 'meetup') ...[
                  TextField(
                    controller: name,
                    decoration: const InputDecoration(labelText: 'Name'),
                  ),
                  TextField(
                    controller: coords,
                    decoration: const InputDecoration(
                      labelText: 'Latitude, longitude',
                    ),
                  ),
                  TextButton(
                    onPressed: () async {
                      try {
                        final p = await Backend.channel
                            .invokeMapMethod<String, dynamic>('groupLocation');
                        if (p != null) coords.text = "${p['lat']}, ${p['lon']}";
                      } catch (e) {
                        notify(e);
                      }
                    },
                    child: const Text('Use my current location'),
                  ),
                  TextField(
                    controller: description,
                    decoration: const InputDecoration(
                      labelText: 'Instructions',
                    ),
                  ),
                  if (cmd == 'meetup')
                    TextField(
                      controller: when,
                      decoration: const InputDecoration(
                        labelText: 'Date and time (YYYY-MM-DD HH:MM)',
                      ),
                    ),
                  TextButton(
                    onPressed: () async {
                      photo = await picker.pickImage(
                        source: ImageSource.gallery,
                      );
                      if (ctx.mounted) refresh(() {});
                    },
                    child: Text(
                      photo == null ? 'Add optional photo' : 'Photo selected',
                    ),
                  ),
                ],
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('Cancel'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(ctx, true),
              child: const Text('Share'),
            ),
          ],
        ),
      ),
    );
    if (confirmed == true) {
      await run(() async {
        if (cmd == 'status') {
          if (value.text.trim().isEmpty) throw Exception('Enter a status.');
          await call('circles:setStatus', {
            'circleId': id,
            'text': value.text.trim(),
          });
        } else if (cmd == 'battery') {
          final n = int.tryParse(value.text);
          if (n == null || n < 0 || n > 100)
            throw Exception('Enter a percentage from 0 to 100.');
          await call('circles:setBattery', {'circleId': id, 'batteryPct': n});
        } else {
          final pair = coords.text
              .split(',')
              .map((s) => double.tryParse(s.trim()))
              .toList();
          if (name.text.trim().isEmpty ||
              pair.length != 2 ||
              pair[0] == null ||
              pair[1] == null ||
              pair[0]!.abs() > 90 ||
              pair[1]!.abs() > 180)
            throw Exception('Enter a name and valid coordinates.');
          final time = cmd == 'meetup' ? DateTime.tryParse(when.text) : null;
          if (cmd == 'meetup' && time == null)
            throw Exception('Enter a valid meetup date and time.');
          final image = photo == null ? null : await upload(photo!);
          await call('groupConversation:addPoint', {
            'circleId': id,
            'name': name.text.trim(),
            'description': description.text.trim(),
            'lat': pair[0],
            'lon': pair[1],
            if (image != null) 'imageStorageId': image,
            if (time != null) 'meetAt': time.millisecondsSinceEpoch,
          });
        }
      });
    }
    name.dispose();
    value.dispose();
    coords.dispose();
    description.dispose();
    when.dispose();
  }

  Future<void> coordination({required bool help}) async {
    if (!mounted) return;
    final selected = await showDialog<String>(context: context, builder: (ctx) => SimpleDialog(
      title: Text(help ? 'Group commands' : 'Group coordination'),
      children: [
        for (final entry in commands.entries)
          SimpleDialogOption(onPressed: () => Navigator.pop(ctx, entry.key),
            child: Text('/${entry.key} · ${entry.value}')),
        if (!help)
          for (final pin in pins)
            SimpleDialogOption(onPressed: () => Navigator.pop(ctx, 'pin'), child: Text(pin['label'].toString())),
      ],
    ));
    if (selected == null) return;
    if (selected == 'pin') { if (mounted) await showPins(); return; }
    if (selected == 'help' || selected == 'circle') return;
    await command(selected);
  }
  Future<void> locationSheet() async {
    int duration = 60;
    if (!mounted) return;
    final choice = await showDialog<int>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, refresh) => AlertDialog(
          title: const Text('Share location'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Text(
                'Your location is shared with this group while this chat is open.',
              ),
              DropdownButton<int>(
                value: duration,
                items: [15, 60, 240]
                    .map(
                      (n) =>
                          DropdownMenuItem(value: n, child: Text('$n minutes')),
                    )
                    .toList(),
                onChanged: (n) => refresh(() => duration = n ?? 60),
              ),
            ],
          ),
          actions: [
            if (me?['location'] != null)
              TextButton(
                onPressed: () => Navigator.pop(ctx, 0),
                child: const Text('Stop sharing'),
              ),
            FilledButton(
              onPressed: () => Navigator.pop(ctx, duration),
              child: const Text('Share'),
            ),
          ],
        ),
      ),
    );
    if (choice == null) return;
    await run(() async {
      sharingTimer?.cancel();
      if (choice == 0) {
        sharingUntil = null;
        await call('circles:setLocation', {'circleId': id, 'enabled': false});
      } else {
        await sharePosition(choice);
        sharingUntil = DateTime.now().add(Duration(minutes: choice));
        sharingTimer = Timer.periodic(const Duration(seconds: 30), (
          timer,
        ) async {
          if (sharingUntil == null || DateTime.now().isAfter(sharingUntil!)) {
            timer.cancel();
            return;
          }
          try {
            await sharePosition(choice);
          } catch (_) {
            timer.cancel();
          }
        });
      }
    });
  }

  Future<void> sharePosition(int duration) async {
    final p = await Backend.channel.invokeMapMethod<String, dynamic>(
      'groupLocation',
    );
    if (p == null) throw Exception('Location unavailable.');
    await call('circles:setLocation', {
      'circleId': id,
      'enabled': true,
      'lat': p['lat'],
      'lon': p['lon'],
      'accuracy': p['accuracy'],
      'durationMinutes': duration,
    });
  }

  Future<void> invitePeople() async {
    final search = TextEditingController();
    List<Map> found = [];
    final selected = <String, Map>{};
    String message = '';
    if (!mounted) return;
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, refresh) {
          Future<void> find({String? phone}) async {
            try {
              final result = phone != null
                  ? await call('contacts:match', {
                      'phones': [phone],
                    })
                  : await call('chats:searchPeople', {
                      'search': search.text.trim(),
                    }, mutation: false);
              if (ctx.mounted)
                refresh(() {
                  found = (result as List)
                      .whereType<Map>()
                      .where(
                        (p) =>
                            p['blocked'] != true &&
                            !rows('members')
                                .any((m) => m['owner'] == p['owner']),
                      )
                      .toList();
                  message = found.isEmpty
                      ? 'No discoverable members found.'
                      : '';
                });
            } catch (e) {
              if (ctx.mounted) refresh(() => message = errorText(e));
            }
          }

          return SafeArea(
            child: Padding(
              padding: EdgeInsets.fromLTRB(
                18,
                18,
                18,
                MediaQuery.viewInsetsOf(ctx).bottom + 18,
              ),
              child: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(
                      'Invite members',
                      style: Theme.of(ctx).textTheme.titleLarge,
                    ),
                    TextField(
                      controller: search,
                      decoration: const InputDecoration(
                        labelText: 'Search Tocket members',
                      ),
                      onSubmitted: (_) => find(),
                    ),
                    Wrap(
                      children: [
                        TextButton(
                          onPressed: () => find(),
                          child: const Text('Search'),
                        ),
                        TextButton(
                          onPressed: () async {
                            try {
                              final phone = await Backend.channel
                                  .invokeMethod<String>('pickGroupContact');
                              if (phone != null) await find(phone: phone);
                            } catch (e) {
                              if (ctx.mounted)
                                refresh(() => message = errorText(e));
                            }
                          },
                          child: const Text('Import contact'),
                        ),
                      ],
                    ),
                    for (final person in found)
                      CheckboxListTile(
                        contentPadding: EdgeInsets.zero,
                        title: Text(person['name']?.toString() ?? 'Member'),
                        value: selected.containsKey(person['owner']),
                        onChanged: (on) => refresh(() {
                          final owner = person['owner'].toString();
                          if (on == true)
                            selected[owner] = person;
                          else
                            selected.remove(owner);
                        }),
                      ),
                    if (selected.isNotEmpty)
                      Text(
                        'Selected: ${selected.values.map((p) => p['name']).join(', ')}',
                      ),
                    if (message.isNotEmpty) Text(message),
                    FilledButton(
                      onPressed: selected.isEmpty
                          ? null
                          : () async {
                              try {
                                final result = await call(
                                  'circles:invitePeople',
                                  {
                                    'circleId': id,
                                    'targets': selected.keys.toList(),
                                  },
                                );
                                if (ctx.mounted)
                                  refresh(() {
                                    message =
                                        "${result['sent']} invitation(s) sent, ${result['skipped']} skipped.";
                                    selected.clear();
                                  });
                              } catch (e) {
                                if (ctx.mounted)
                                  refresh(() => message = errorText(e));
                              }
                            },
                      child: const Text('Send invitations'),
                    ),
                    TextButton(
                      onPressed: () async {
                        try {
                          final code = await call('circles:createInvitation', {
                            'circleId': id,
                          });
                          await Clipboard.setData(
                            ClipboardData(
                              text:
                                  'https://tocket.vercel.app/circles?join=$code',
                            ),
                          );
                          if (ctx.mounted)
                            refresh(() => message = 'Invitation link copied.');
                        } catch (e) {
                          if (ctx.mounted)
                            refresh(() => message = errorText(e));
                        }
                      },
                      child: const Text('Copy invitation link'),
                    ),
                  ],
                ),
              ),
            ),
          );
        },
      ),
    );
    search.dispose();
  }

  Future<void> editInfo() async {
    final name = TextEditingController(text: group['name']?.toString());
    final description = TextEditingController(
      text: group['description']?.toString(),
    );
    XFile? image;
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, refresh) => AlertDialog(
          title: const Text('Edit group'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                TextField(
                  controller: name,
                  decoration: const InputDecoration(labelText: 'Group name'),
                ),
                TextField(
                  controller: description,
                  decoration: const InputDecoration(labelText: 'Description'),
                ),
                TextButton(
                  onPressed: () async {
                    image = await picker.pickImage(source: ImageSource.gallery);
                    if (ctx.mounted) refresh(() {});
                  },
                  child: Text(
                    image == null ? 'Change image' : 'Image selected',
                  ),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('Cancel'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(ctx, true),
              child: const Text('Save'),
            ),
          ],
        ),
      ),
    );
    if (ok == true)
      await run(() async {
        final storage = image == null ? null : await upload(image!);
        await call('groupConversation:updateInfo', {
          'circleId': id,
          'name': name.text.trim(),
          'description': description.text.trim(),
          if (storage != null) 'avatarStorageId': storage,
        });
      });
    name.dispose();
    description.dispose();
  }

  Future<void> info() async {
    if (!mounted) return;
    await Navigator.of(context).push(
      MaterialPageRoute(
        builder: (ctx) => Scaffold(
          appBar: AppBar(title: const Text('Group info')),
          body: StatefulBuilder(
            builder: (ctx, refresh) => ListView(
              padding: const EdgeInsets.all(16),
              children: [
                Center(
                  child: avatar(
                    group['name']?.toString() ?? 'Group',
                    group['avatarUrl']?.toString(),
                    radius: 42,
                  ),
                ),
                Center(
                  child: Text(
                    group['name']?.toString() ?? 'Group',
                    style: Theme.of(ctx).textTheme.titleLarge,
                  ),
                ),
                Text(group['description']?.toString() ?? ''),
                Text(
                  'Created ${DateTime.fromMillisecondsSinceEpoch((group['createdAt'] as num? ?? 0).toInt()).toLocal().toString().split(' ').first}',
                ),
                if (admin)
                  TextButton(
                    onPressed: () async {
                      await editInfo();
                      if (ctx.mounted) refresh(() {});
                    },
                    child: const Text('Edit group'),
                  ),
                if (admin || group['allowInvites'] == true)
                  FilledButton(
                    onPressed: invitePeople,
                    child: const Text('Invite members'),
                  ),
                const SizedBox(height: 16),
                for (final role in ['owner', 'admin', 'member']) ...[
                  Text(
                    role == 'owner'
                        ? 'Owner'
                        : role == 'admin'
                        ? 'Admins'
                        : 'Members',
                    style: Theme.of(ctx).textTheme.titleMedium,
                  ),
                  for (final m in rows(
                    'members',
                  ).where((m) => m['role'] == role))
                    ListTile(
                      leading: avatar(
                        m['name']?.toString() ?? 'Member',
                        (details['avatars'] as Map?)?[m['owner']]?.toString(),
                      ),
                      title: Text(
                        '${m['name']}${m['isMe'] == true ? ' (you)' : ''}',
                      ),
                      trailing: admin && m['isMe'] != true && role != 'owner'
                          ? PopupMenuButton<String>(
                              onSelected: (action) async {
                                await run(() async {
                                  if (action == 'remove' ||
                                      action == 'transfer') {
                                    await call('circles:manage', {
                                      'circleId': id,
                                      'action': action,
                                      'target': m['owner'],
                                    });
                                  } else {
                                    await call('groupConversation:setRole', {
                                      'circleId': id,
                                      'owner': m['owner'],
                                      'role': action,
                                    });
                                  }
                                });
                                if (ctx.mounted) refresh(() {});
                              },
                              itemBuilder: (_) => [
                                if (me?['role'] == 'owner')
                                  PopupMenuItem(
                                    value: role == 'admin' ? 'member' : 'admin',
                                    child: Text(
                                      role == 'admin'
                                          ? 'Make member'
                                          : 'Make admin',
                                    ),
                                  ),
                                if (me?['role'] == 'owner')
                                  const PopupMenuItem(
                                    value: 'transfer',
                                    child: Text('Transfer ownership'),
                                  ),
                                const PopupMenuItem(
                                  value: 'remove',
                                  child: Text('Remove'),
                                ),
                              ],
                            )
                          : null,
                    ),
                ],
                if (admin)
                  for (final setting in ['allowInvites', 'discoverable'])
                    SwitchListTile(
                      title: Text(
                        setting == 'allowInvites'
                            ? 'Members can invite'
                            : 'Discoverable',
                      ),
                      value: group[setting] == true,
                      onChanged: (v) async {
                        await run(() async {
                          await call('circles:updateSettings', {
                            'circleId': id,
                            'allowInvites': setting == 'allowInvites'
                                ? v
                                : group['allowInvites'],
                            'discoverable': setting == 'discoverable'
                                ? v
                                : group['discoverable'],
                          });
                        });
                        if (ctx.mounted) refresh(() {});
                      },
                    ),
                if (me?['role'] != 'owner')
                  TextButton(
                    onPressed: () async {
                      await run(() async {
                        await call('circles:manage', {
                          'circleId': id,
                          'action': 'leave',
                        });
                        if (ctx.mounted) Navigator.pop(ctx);
                        if (mounted) Navigator.pop(context);
                      });
                    },
                    child: const Text('Leave group'),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget avatar(String name, String? url, {double radius = 20}) => CircleAvatar(
    radius: radius,
    backgroundImage: url != null && url.isNotEmpty ? NetworkImage(url) : null,
    child: url == null || url.isEmpty
        ? Text(name.isEmpty ? '?' : name[0].toUpperCase())
        : null,
  );
  Future<void> showMap(double lat, double lon, String name) async {
    if (!mounted) return;
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(name),
        content: SizedBox(
          width: 320,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              mapTile(lat, lon, size: 240),
              Text('$lat, $lon'),
              const Text(
                '© OpenStreetMap contributors',
                style: TextStyle(fontSize: 10),
              ),
              TextButton(
                onPressed: () => Backend.channel.invokeMethod(
                  'groupDirections',
                  '$lat,$lon',
                ),
                child: const Text('Directions'),
              ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Close'),
          ),
        ],
      ),
    );
  }

  Widget mapTile(double lat, double lon, {double size = 48}) {
    const z = 15;
    final n = math.pow(2, z).toDouble();
    final x = ((lon + 180) / 360 * n).floor().clamp(0, n.toInt() - 1);
    final rad = lat.clamp(-85.0, 85.0) * math.pi / 180;
    final y =
        ((1 - math.log(math.tan(rad) + 1 / math.cos(rad)) / math.pi) / 2 * n)
            .floor()
            .clamp(0, n.toInt() - 1);
    return SizedBox(
      width: size,
      height: size,
      child: Stack(
        fit: StackFit.expand,
        children: [
          Image.network(
            'https://tile.openstreetmap.org/$z/$x/$y.png',
            fit: BoxFit.cover,
            errorBuilder: (_, __, ___) =>
                const ColoredBox(color: Color(0xffe2e8f0)),
          ),
          const Center(
            child: Icon(Icons.location_on, color: Colors.red, size: 24),
          ),
        ],
      ),
    );
  }

  List<Map> get pins => [
    for (final m in rows('members')) ...[
      if (m['location'] is Map)
        {
          'label': "${m['name']} shared a location",
          'location': m['location'],
          'kind': 'location',
        },
      if (m['batteryPct'] is num)
        {
          'label': "${m['name']} · ${m['batteryPct']}% battery",
          'kind': 'battery',
        },
      if ((m['status'] ?? '').toString().isNotEmpty)
        {'label': "${m['name']} · ${m['status']}", 'kind': 'status'},
    ],
    for (final p in rows('points'))
      {'label': p['name'], 'location': p, 'kind': 'point'},
  ];
  Future<void> openPin(Map pin) async {
    final loc = pin['location'];
    if (loc is Map && loc['lat'] is num && loc['lon'] is num) {
      await showMap(
        (loc['lat'] as num).toDouble(),
        (loc['lon'] as num).toDouble(),
        pin['label'].toString(),
      );
    } else if (mounted) {
      await showDialog<void>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: const Text('Group update'),
          content: Text(pin['label'].toString()),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text('Close'),
            ),
          ],
        ),
      );
    }
  }

  Future<void> showPins() async {
    await showModalBottomSheet<void>(
      context: context,
      builder: (ctx) => SafeArea(
        child: ListView(
          shrinkWrap: true,
          children: [
            const ListTile(title: Text('Pinned group information')),
            for (final p in pins)
              ListTile(
                title: Text(p['label'].toString()),
                onTap: () {
                  Navigator.pop(ctx);
                  openPin(p);
                },
              ),
          ],
        ),
      ),
    );
  }

  Future<void> messageActions(Map message) async {
    final action = await showModalBottomSheet<String>(
      context: context,
      builder: (ctx) => SafeArea(
        child: Wrap(
          children: [
            for (final item in [
              'Reply',
              '👍',
              '❤️',
              '😂',
              '🎉',
              '🙏',
              'Forward',
            ])
              ListTile(
                title: Text(item),
                onTap: () => Navigator.pop(ctx, item),
              ),
          ],
        ),
      ),
    );
    if (action == null) return;
    if (action == 'Reply') {
      if (mounted) setState(() => reply = message);
      return;
    }
    if (action == 'Forward') {
      try {
        final groups = (await call(
          'circles:myCircles',
          {},
          mutation: false,
        ) as List).whereType<Map>().toList();
        if (!mounted) return;
        final target = await showDialog<String>(
          context: context,
          builder: (ctx) => SimpleDialog(
            title: const Text('Forward to group'),
            children: [
              for (final g in groups)
                SimpleDialogOption(
                  onPressed: () => Navigator.pop(ctx, g['_id'].toString()),
                  child: Text(g['name'].toString()),
                ),
            ],
          ),
        );
        if (target != null)
          await run(() async {
            await call('groupConversation:send', {
              'circleId': target,
              'text': message['text'] ?? '',
              'forwarded': true,
              if (message['storageId'] != null)
                'storageId': message['storageId'],
              if (message['mediaType'] != null)
                'mediaType': message['mediaType'],
            });
          });
      } catch (e) {
        notify(e);
      }
      return;
    }
    await run(() async {
      await call('groupConversation:react', {
        'circleId': id,
        'messageId': message['_id'],
        'emoji': action,
      });
    });
  }

  @override
  Widget build(BuildContext context) {
    final messages = rows('messages');
    final pinned = pins;
    final current = pinned.isEmpty ? null : pinned[pinIndex % pinned.length];
    final text = composer.text;
    final suggestions = text.startsWith('/') && !text.contains(' ')
        ? commands.keys
              .where((k) => k.startsWith(text.substring(1).toLowerCase()))
              .toList()
        : <String>[];
    return Scaffold(
      appBar: AppBar(
        title: InkWell(
          onTap: info,
          child: Row(
            children: [
              avatar(
                group['name']?.toString() ?? 'Group',
                group['avatarUrl']?.toString(),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      group['name']?.toString() ?? 'Group',
                      overflow: TextOverflow.ellipsis,
                    ),
                    Text(
                      '${rows('members').length} members',
                      style: Theme.of(context).textTheme.labelSmall,
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        actions: [
          if (admin || group['allowInvites'] == true)
            IconButton(
              onPressed: invitePeople,
              tooltip: 'Invite members',
              icon: const Icon(Icons.person_add_alt),
            ),
        ],
      ),
      body: Column(
        children: [
          if (current != null)
            Material(
              color: Theme.of(context).colorScheme.primaryContainer
                  .withValues(alpha: .45),
              child: ListTile(
                dense: true,
                leading: current['location'] is Map
                    ? mapTile(
                        ((current['location'] as Map)['lat'] as num).toDouble(),
                        ((current['location'] as Map)['lon'] as num).toDouble(),
                      )
                    : const Icon(Icons.push_pin_outlined),
                title: Text(
                  current['label'].toString(),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                onTap: () => openPin(current),
                trailing: Wrap(
                  children: [
                    if (pinned.length > 1)
                      IconButton(
                        tooltip: 'Next pin',
                        onPressed: () => setState(() => pinIndex++),
                        icon: const Icon(Icons.navigate_next),
                      ),
                    IconButton(
                      tooltip: 'All pins',
                      onPressed: showPins,
                      icon: const Icon(Icons.expand_more),
                    ),
                  ],
                ),
              ),
            ),
          Expanded(
            child: messages.isEmpty
                ? const Center(child: Text('Start the group conversation.'))
                : ListView.builder(
                    controller: scroll,
                    padding: const EdgeInsets.all(12),
                    itemCount: messages.length,
                    itemBuilder: (ctx, index) {
                      final m = messages[index];
                      final own = m['owner'] == me?['owner'];
                      final time = DateTime.fromMillisecondsSinceEpoch(
                        (m['createdAt'] as num? ?? 0).toInt(),
                      ).toLocal();
                      final reactions = (m['reactions'] as List? ?? [])
                          .whereType<Map>()
                          .map((r) => r['emoji'].toString())
                          .join(' ');
                      final parent = messages
                          .where((x) => x['_id'] == m['replyTo'])
                          .firstOrNull;
                      final point = rows('points')
                          .where((p) => p['_id'] == m['meetingPointId'])
                          .firstOrNull;
                      final read = (details['readerTimes'] as List? ?? [])
                          .whereType<Map>()
                          .any(
                            (r) =>
                                r['owner'] != m['owner'] &&
                                (r['at'] as num? ?? 0) >=
                                    (m['createdAt'] as num? ?? 0),
                          );
                      return Align(
                        alignment: own
                            ? Alignment.centerRight
                            : Alignment.centerLeft,
                        child: GestureDetector(
                          onLongPress: () => messageActions(m),
                          child: Container(
                            constraints: BoxConstraints(
                              maxWidth: MediaQuery.sizeOf(ctx).width * .80,
                            ),
                            margin: const EdgeInsets.symmetric(vertical: 4),
                            padding: const EdgeInsets.all(11),
                            decoration: BoxDecoration(
                              color: own
                                  ? blue
                                  : Theme.of(ctx)
                                        .colorScheme
                                        .surfaceContainerHighest,
                              borderRadius: BorderRadius.circular(16),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                if (!own)
                                  Text(
                                    m['authorName']?.toString() ?? 'Member',
                                    style: const TextStyle(
                                      color: blue,
                                      fontSize: 12,
                                    ),
                                  ),
                                if (m['forwarded'] == true)
                                  const Text(
                                    'Forwarded',
                                    style: TextStyle(fontSize: 11),
                                  ),
                                if (parent != null)
                                  Text(
                                    'Reply: ${parent['text'] ?? 'Media'}',
                                    style: const TextStyle(fontSize: 11),
                                  ),
                                if (m['mediaUrl'] != null)
                                  ChatMedia(
                                    url: m['mediaUrl'].toString(),
                                    video: m['mediaType'] == 'video',
                                  ),
                                if ((m['text'] ?? '').toString().isNotEmpty)
                                  Text(
                                    m['text'].toString(),
                                    style: TextStyle(
                                      color: own ? Colors.white : null,
                                    ),
                                  ),
                                if (point != null)
                                  TextButton(
                                    onPressed: () => openPin({
                                      'label': point['name'],
                                      'location': point,
                                    }),
                                    child: const Text('View meeting point'),
                                  ),
                                if (reactions.isNotEmpty) Text(reactions),
                                Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Text(
                                      '${time.hour.toString().padLeft(2, '0')}:${time.minute.toString().padLeft(2, '0')}',
                                      style: TextStyle(
                                        fontSize: 10,
                                        color: own ? Colors.white70 : null,
                                      ),
                                    ),
                                    if (own)
                                      Icon(
                                        read ? Icons.done_all : Icons.done,
                                        size: 14,
                                        color: Colors.white70,
                                      ),
                                    InkWell(
                                      onTap: () => messageActions(m),
                                      child: const Icon(
                                        Icons.more_horiz,
                                        size: 18,
                                      ),
                                    ),
                                  ],
                                ),
                              ],
                            ),
                          ),
                        ),
                      );
                    },
                  ),
          ),
          if (suggestions.isNotEmpty)
            ConstrainedBox(
              constraints: const BoxConstraints(maxHeight: 180),
              child: ListView(
                shrinkWrap: true,
                children: [
                  for (final cmd in suggestions)
                    ListTile(
                      dense: true,
                      title: Text('/$cmd'),
                      subtitle: Text(commands[cmd]!),
                      onTap: () {
                        composer.clear();
                        setState(() {});
                        command(cmd);
                      },
                    ),
                ],
              ),
            ),
          if (reply != null)
            ListTile(
              dense: true,
              title: Text('Replying to ${reply!['authorName'] ?? 'member'}'),
              subtitle: Text(
                reply!['text']?.toString() ?? 'Media',
                maxLines: 1,
              ),
              trailing: IconButton(
                onPressed: () => setState(() => reply = null),
                icon: const Icon(Icons.close),
              ),
            ),
          SafeArea(
            top: false,
            child: Padding(
              padding: const EdgeInsets.all(8),
              child: Row(
                children: [
                  IconButton(
                    onPressed: busy ? null : pickMedia,
                    tooltip: 'Attach photo or video',
                    icon: const Icon(Icons.add_photo_alternate_outlined),
                  ),
                  Expanded(
                    child: TextField(
                      controller: composer,
                      onChanged: (_) => setState(() {}),
                      onSubmitted: (_) => send(),
                      decoration: const InputDecoration(
                        hintText: 'Message or /command',
                      ),
                    ),
                  ),
                  IconButton(
                    onPressed: () async {
                      final emoji = await showDialog<String>(
                        context: context,
                        builder: (ctx) => SimpleDialog(
                          title: const Text('Emoji'),
                          children: [
                            for (final e in [
                              '😀',
                              '❤️',
                              '👍',
                              '😂',
                              '🎉',
                              '🙏',
                            ])
                              SimpleDialogOption(
                                onPressed: () => Navigator.pop(ctx, e),
                                child: Text(e),
                              ),
                          ],
                        ),
                      );
                      if (emoji != null && mounted)
                        setState(() => composer.text += emoji);
                    },
                    icon: const Icon(Icons.sentiment_satisfied_outlined),
                  ),
                  IconButton.filled(
                    onPressed: busy ? null : () => send(),
                    icon: const Icon(Icons.send),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
