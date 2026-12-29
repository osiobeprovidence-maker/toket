import 'dart:async';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:video_player/video_player.dart';

import 'backend.dart';
import 'group_chat.dart';
import 'ui.dart';

class ChatPage extends StatefulWidget {
  final Backend backend;
  const ChatPage({super.key, required this.backend});
  @override
  State<ChatPage> createState() => _ChatPageState();
}

class _ChatPageState extends State<ChatPage> {
  final picker = ImagePicker();
  String area = 'Chats', search = '', eventId = '', error = '';
  bool busy = false;
  List<dynamic> chats = [],
      groups = [],
      requests = [],
      events = [],
      people = [],
      statuses = [],
      messageMatches = [],
      groupInvites = [];
  Timer? searchTimer;
  Backend get api => widget.backend;

  @override
  void initState() {
    super.initState();
    load();
  }

  @override
  void dispose() {
    searchTimer?.cancel();
    super.dispose();
  }

  Future<dynamic> optional(
    String path, [
    Map<String, dynamic> args = const {},
  ]) async {
    try {
      return await api.call(path, args);
    } catch (_) {
      return [];
    }
  }

  Future<void> load() async {
    try {
      final values = await Future.wait([
        api.call('chats:list', {}),
        optional('circles:myCircles'),
        optional('chats:requests'),
        optional('chats:myEventEvents'),
        optional('chats:statuses'),
        optional('circles:targetedInvitations'),
      ]);
      if (!mounted) return;
      setState(() {
        chats = List<dynamic>.from(values[0] ?? []);
        groups = List<dynamic>.from(values[1] ?? []);
        requests = List<dynamic>.from(values[2] ?? []);
        events = List<dynamic>.from(values[3] ?? []);
        statuses = List<dynamic>.from(values[4] ?? []);
        groupInvites = List<dynamic>.from(values[5] ?? []);
        error = '';
      });
      if (search.trim().length >= 2) await searchPeople(search);
    } catch (e) {
      if (mounted) setState(() => error = errorText(e));
    }
  }

  Future<void> searchPeople(String value) async {
    try {
      final results = await Future.wait([
        api.call('chats:searchPeople', {'search': value}),
        api.call('chats:searchMessages', {'search': value}),
      ]);
      if (mounted && value == search)
        setState(() {
          people = List<dynamic>.from(results[0] ?? []);
          messageMatches = List<dynamic>.from(results[1] ?? []);
        });
    } catch (_) {
      if (mounted)
        setState(() {
          people = [];
          messageMatches = [];
        });
    }
  }

  Future<void> choosePerson(Map person, {bool forEvent = false}) async {
    if (forEvent) {
      if (eventId.isEmpty) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(const SnackBar(content: Text('Choose an event first.')));
        return;
      }
      try {
        final id = await api.call('chats:startEvent', {
          'eventId': eventId,
          'target': person['owner'],
        }, mutation: true);
        Map<String, dynamic>? existing;
        for (final item in chats) {
          if (item is Map && item['_id'] == id) {
            existing = Map<String, dynamic>.from(item);
            break;
          }
        }
        final row =
            existing ??
            {
              '_id': id,
              'kind': 'event',
              'title': 'Event chat',
              'otherName': person['name'],
            };
        if (mounted)
          await Navigator.of(context).push(
            MaterialPageRoute(
              builder: (_) => ChatThreadPage(
                backend: api,
                conversation: Map<String, dynamic>.from(row),
              ),
            ),
          );
        await load();
      } catch (e) {
        if (mounted)
          ScaffoldMessenger.of(context)
              .showSnackBar(SnackBar(content: Text(errorText(e))));
      }
      return;
    }
    if (person['connected'] == true) {
      try {
        final id = await api.call('chats:start', {
          'target': person['owner'],
        }, mutation: true);
        Map<String, dynamic>? existing;
        for (final item in chats) {
          if (item is Map && item['_id'] == id) {
            existing = Map<String, dynamic>.from(item);
            break;
          }
        }
        final row =
            existing ??
            {
              '_id': id,
              'kind': 'direct',
              'title': person['name'],
              'otherName': person['name'],
            };
        if (mounted)
          await Navigator.of(context).push(
            MaterialPageRoute(
              builder: (_) => ChatThreadPage(
                backend: api,
                conversation: Map<String, dynamic>.from(row),
              ),
            ),
          );
        await load();
      } catch (e) {
        if (mounted)
          ScaffoldMessenger.of(context)
              .showSnackBar(SnackBar(content: Text(errorText(e))));
      }
      return;
    }
    final message = TextEditingController();
    final sent = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text('Message ${person['name']}'),
        content: TextField(
          controller: message,
          autofocus: true,
          maxLength: 2000,
          maxLines: 4,
          decoration: const InputDecoration(
            hintText: 'Write a short introduction',
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext, false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(dialogContext, true),
            child: const Text('Send request'),
          ),
        ],
      ),
    );
    if (sent != true || message.text.trim().isEmpty) return;
    try {
      await api.call('chats:request', {
        'target': person['owner'],
        'text': message.text.trim(),
      }, mutation: true);
      if (mounted)
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(const SnackBar(content: Text('Message request sent.')));
      await load();
    } catch (e) {
      if (mounted)
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(errorText(e))));
    } finally {
      message.dispose();
    }
  }

  Future<void> personAction(Map person) async {
    if (area != 'Find People' || person['connected'] == true) {
      await choosePerson(person);
      return;
    }
    try {
      final requestId = person['incomingRequestId']?.toString();
      if (requestId != null) {
        await api.call('eventSocial:accept', {'id': requestId}, mutation: true);
        if (mounted)
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text('You and ${person['name']} are connected.')),
          );
      } else if (person['outgoingPending'] == true) {
        if (mounted)
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('Your connection request is waiting for a reply.'),
            ),
          );
      } else {
        await api.call('eventSocial:requestConnection', {
          'target': person['owner'],
        }, mutation: true);
        if (mounted)
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text('Connection request sent to ${person['name']}.'),
            ),
          );
      }
      await load();
      if (search.trim().length >= 2) await searchPeople(search);
    } catch (e) {
      if (mounted)
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(errorText(e))));
    }
  }

  Future<void> startEventChat(Map person) =>
      choosePerson(person, forEvent: true);

  Future<void> createStatus() async {
    final text = TextEditingController();
    Map<String, dynamic>? file;
    final publish = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => StatefulBuilder(
        builder: (context, refresh) => AlertDialog(
          title: const Text('Add status'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: text,
                autofocus: true,
                maxLength: 500,
                maxLines: 4,
                decoration: const InputDecoration(
                  hintText: 'Share a moment with your connections',
                ),
              ),
              const SizedBox(height: 8),
              OutlinedButton.icon(
                onPressed: () async {
                  final picked = await picker.pickMedia();
                  if (picked == null) return;
                  final bytes = await picked.readAsBytes();
                  final mime =
                      picked.mimeType ??
                      (picked.name.toLowerCase().endsWith('.mp4')
                          ? 'video/mp4'
                          : 'image/jpeg');
                  if (!mime.startsWith('image/') && !mime.startsWith('video/'))
                    return;
                  if (bytes.length > 20 * 1024 * 1024) {
                    if (mounted)
                      ScaffoldMessenger.of(this.context).showSnackBar(
                        const SnackBar(
                          content: Text(
                            'Choose a photo or video smaller than 20 MB.',
                          ),
                        ),
                      );
                    return;
                  }
                  file = {'bytes': bytes, 'mime': mime};
                  refresh(() {});
                },
                icon: const Icon(Icons.add_photo_alternate_outlined),
                label: Text(
                  file == null ? 'Add photo or video' : 'Media ready',
                ),
              ),
              const Align(
                alignment: Alignment.centerLeft,
                child: Padding(
                  padding: EdgeInsets.only(top: 8),
                  child: Text(
                    'Audience: My Connections · Expires after 24 hours',
                    style: TextStyle(fontSize: 12, color: Colors.grey),
                  ),
                ),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(dialogContext, false),
              child: const Text('Cancel'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(dialogContext, true),
              child: const Text('Share'),
            ),
          ],
        ),
      ),
    );
    if (publish != true || (text.text.trim().isEmpty && file == null)) {
      text.dispose();
      return;
    }
    try {
      String? storageId;
      String? mediaType;
      if (file != null) {
        final url =
            await api.call('chats:uploadUrl', {}, mutation: true) as String;
        final uploaded = await api.request(
          url,
          bytes: file!['bytes'] as Uint8List,
          contentType: file!['mime'] as String,
        );
        storageId = uploaded['storageId']?.toString();
        mediaType = (file!['mime'] as String).startsWith('video/')
            ? 'video'
            : 'image';
      }
      await api.call('chats:createStatus', {
        'text': text.text.trim(),
        'background': '#2563EB',
        'audience': 'connections',
        'people': <String>[],
        if (storageId != null) 'storageId': storageId,
        if (mediaType != null) 'mediaType': mediaType,
      }, mutation: true);
      await load();
      if (mounted)
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Status shared. It expires after 24 hours.'),
          ),
        );
    } catch (e) {
      if (mounted)
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(errorText(e))));
    } finally {
      text.dispose();
    }
  }

  Future<void> viewStatus(Map status) async {
    try {
      await api.call('chats:markStatusViewed', {
        'statusId': status['_id'],
      }, mutation: true);
      if (!mounted) return;
      await showDialog<void>(
        context: context,
        builder: (dialogContext) => AlertDialog(
          contentPadding: const EdgeInsets.fromLTRB(20, 18, 20, 8),
          title: Text(
            status['mine'] == true
                ? 'Your status'
                : (status['ownerName'] ?? 'Tocket member'),
          ),
          content: SizedBox(
            width: 320,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (status['mediaUrl'] != null &&
                    status['mediaType'] == 'image')
                  ClipRRect(
                    borderRadius: BorderRadius.circular(14),
                    child: Image.network(
                      status['mediaUrl'].toString(),
                      fit: BoxFit.contain,
                    ),
                  ),
                if (status['mediaUrl'] != null &&
                    status['mediaType'] == 'video')
                  ChatMedia(url: status['mediaUrl'].toString(), video: true),
                if ((status['text'] ?? '').toString().isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.only(top: 12),
                    child: Text(
                      status['text'].toString(),
                      textAlign: TextAlign.center,
                    ),
                  ),
                if (status['mine'] == true)
                  Padding(
                    padding: const EdgeInsets.only(top: 10),
                    child: Text(
                      '${status['viewCount'] ?? 0} views',
                      style: Theme.of(context).textTheme.labelMedium,
                    ),
                  ),
              ],
            ),
          ),
          actions: [
            if (status['mine'] != true)
              TextButton.icon(
                onPressed: () async {
                  final owner = status['owner']?.toString();
                  if (owner == null) return;
                  Navigator.pop(dialogContext);
                  final text = TextEditingController();
                  final reply = await showDialog<bool>(
                    context: this.context,
                    builder: (d) => AlertDialog(
                      title: const Text('Reply privately'),
                      content: TextField(
                        controller: text,
                        autofocus: true,
                        maxLines: 3,
                      ),
                      actions: [
                        TextButton(
                          onPressed: () => Navigator.pop(d, false),
                          child: const Text('Cancel'),
                        ),
                        FilledButton(
                          onPressed: () => Navigator.pop(d, true),
                          child: const Text('Send'),
                        ),
                      ],
                    ),
                  );
                  if (reply == true && text.text.trim().isNotEmpty) {
                    try {
                      final id = await api.call('chats:start', {
                        'target': owner,
                      }, mutation: true);
                      await api.call('chats:send', {
                        'conversationId': id,
                        'text': text.text.trim(),
                      }, mutation: true);
                      await load();
                    } catch (e) {
                      if (mounted)
                        ScaffoldMessenger.of(
                          this.context,
                        ).showSnackBar(SnackBar(content: Text(errorText(e))));
                    }
                  }
                  text.dispose();
                },
                icon: const Icon(Icons.reply),
                label: const Text('Reply'),
              ),
            TextButton(
              onPressed: () => Navigator.pop(dialogContext),
              child: const Text('Close'),
            ),
          ],
        ),
      );
      await load();
    } catch (e) {
      if (mounted)
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(errorText(e))));
    }
  }

  Future<void> messagingSettings() async {
    Map<String, dynamic> prefs = {
      'whoCanMessage': 'everyone',
      'readReceipts': true,
      'messageNotifications': true,
      'groupNotifications': true,
    };
    try {
      prefs = Map<String, dynamic>.from(
        await api.call('chats:myPreferences', {}) as Map,
      );
    } catch (_) {}
    var who = prefs['whoCanMessage']?.toString() ?? 'everyone';
    var receipts = prefs['readReceipts'] == true,
        messagesEnabled = prefs['messageNotifications'] != false,
        groupsEnabled = prefs['groupNotifications'] != false;
    final blocked = List<dynamic>.from(await optional('chats:blockedPeople'));
    final save = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => StatefulBuilder(
        builder: (context, refresh) => AlertDialog(
          title: const Text('Messaging settings'),
          content: SizedBox(
            width: 400,
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  DropdownButtonFormField<String>(
                    initialValue: who,
                    decoration: const InputDecoration(
                      labelText: 'Who can message me',
                    ),
                    items: const [
                      DropdownMenuItem(
                        value: 'everyone',
                        child: Text('Everyone can send a request'),
                      ),
                      DropdownMenuItem(
                        value: 'connections',
                        child: Text('Connections only'),
                      ),
                      DropdownMenuItem(
                        value: 'nobody',
                        child: Text('No new message requests'),
                      ),
                    ],
                    onChanged: (v) => refresh(() => who = v ?? who),
                  ),
                  SwitchListTile(
                    title: const Text('Read receipts'),
                    subtitle: const Text(
                      'Let people know when messages are read.',
                    ),
                    value: receipts,
                    onChanged: (v) => refresh(() => receipts = v),
                  ),
                  SwitchListTile(
                    title: const Text('Private message alerts'),
                    value: messagesEnabled,
                    onChanged: (v) => refresh(() => messagesEnabled = v),
                  ),
                  SwitchListTile(
                    title: const Text('Group message alerts'),
                    value: groupsEnabled,
                    onChanged: (v) => refresh(() => groupsEnabled = v),
                  ),
                  if (blocked.isNotEmpty) ...[
                    const Divider(),
                    const Align(
                      alignment: Alignment.centerLeft,
                      child: Text(
                        'Blocked users',
                        style: TextStyle(fontWeight: FontWeight.bold),
                      ),
                    ),
                    for (final raw in blocked)
                      if (raw is Map)
                        ListTile(
                          dense: true,
                          title: Text(raw['name'] ?? 'Tocket member'),
                          trailing: TextButton(
                            onPressed: () async {
                              await api.call('chats:blockPerson', {
                                'target': raw['owner'],
                                'blocked': false,
                              }, mutation: true);
                              refresh(() {});
                            },
                            child: const Text('Unblock'),
                          ),
                        ),
                  ],
                  const Text(
                    'Tocket Nearby does not simulate Bluetooth or offline messages.',
                    style: TextStyle(color: Colors.grey, fontSize: 12),
                  ),
                ],
              ),
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(dialogContext, false),
              child: const Text('Cancel'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(dialogContext, true),
              child: const Text('Save'),
            ),
          ],
        ),
      ),
    );
    if (save != true) return;
    try {
      await api.call('chats:savePreferences', {
        'whoCanMessage': who,
        'readReceipts': receipts,
        'messageNotifications': messagesEnabled,
        'groupNotifications': groupsEnabled,
      }, mutation: true);
      if (mounted)
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Messaging settings saved.')),
        );
    } catch (e) {
      if (mounted)
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(errorText(e))));
    }
  }

  Future<void> createGroup() async {
    final name = TextEditingController();
    final description = TextEditingController();
    final friends = List<dynamic>.from(await optional('contacts:friends'));
    final selected = <String>{};
    final searchPeople = TextEditingController();
    final phone = TextEditingController();
    Map<String, dynamic>? picture;
    var creating = false;
    var validation = '';
    final created = await showTocketPanel<bool>(
      context,
      (sheet) => StatefulBuilder(
        builder: (context, refresh) {
          final query = searchPeople.text.trim().toLowerCase();
          final filtered = friends.where((raw) {
            if (raw is! Map) return false;
            final label =
                '${raw['name'] ?? raw['displayName'] ?? ''} ${raw['email'] ?? ''}'
                    .toLowerCase();
            return query.isEmpty || label.contains(query);
          }).toList();
          return SizedBox(
            height: MediaQuery.sizeOf(context).height * .88,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(20, 8, 12, 12),
                  child: Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'Create Group',
                              style: Theme.of(context).textTheme.titleLarge
                                  ?.copyWith(fontWeight: FontWeight.bold),
                            ),
                            Text(
                              'Create a group and invite your connections.',
                              style: TextStyle(color: mutedColor(context)),
                            ),
                          ],
                        ),
                      ),
                      IconButton(
                        tooltip: 'Close',
                        onPressed: creating ? null : () => Navigator.pop(sheet),
                        icon: const Icon(Icons.close),
                      ),
                    ],
                  ),
                ),
                const Divider(height: 1),
                Expanded(
                  child: ListView(
                    padding: const EdgeInsets.all(20),
                    children: [
                      TextField(
                        controller: name,
                        maxLength: 60,
                        decoration: const InputDecoration(
                          labelText: 'Group name',
                          hintText: 'Give your group a name',
                        ),
                      ),
                      TextField(
                        controller: description,
                        maxLength: 500,
                        maxLines: 2,
                        decoration: const InputDecoration(
                          labelText: 'Description (optional)',
                        ),
                      ),
                      const SizedBox(height: 8),
                      Row(
                        children: [
                          if (picture != null)
                            ClipRRect(
                              borderRadius: BorderRadius.circular(12),
                              child: Image.memory(
                                picture!['bytes'] as Uint8List,
                                width: 54,
                                height: 54,
                                fit: BoxFit.cover,
                              ),
                            ),
                          if (picture != null) const SizedBox(width: 10),
                          Expanded(
                            child: OutlinedButton.icon(
                              onPressed: creating
                                  ? null
                                  : () async {
                                      final file = await picker.pickImage(
                                        source: ImageSource.gallery,
                                      );
                                      if (file == null) return;
                                      final bytes = await file.readAsBytes();
                                      if (bytes.length > 5 * 1024 * 1024) {
                                        if (mounted)
                                          ScaffoldMessenger.of(this.context)
                                              .showSnackBar(
                                                const SnackBar(
                                                  content: Text(
                                                    'Choose a group picture smaller than 5 MB.',
                                                  ),
                                                ),
                                              );
                                        return;
                                      }
                                      picture = {
                                        'bytes': bytes,
                                        'mime': file.mimeType ?? 'image/jpeg',
                                      };
                                      refresh(() {});
                                    },
                              icon: const Icon(Icons.image_outlined),
                              label: Text(
                                picture == null
                                    ? 'Add group image'
                                    : 'Change image',
                              ),
                            ),
                          ),
                          if (picture != null)
                            IconButton(
                              tooltip: 'Remove image',
                              onPressed: creating
                                  ? null
                                  : () => refresh(() => picture = null),
                              icon: const Icon(Icons.delete_outline),
                            ),
                        ],
                      ),
                      const SizedBox(height: 22),
                      Text(
                        'Invite connections · ${selected.length} selected',
                        style: Theme.of(context).textTheme.titleMedium
                            ?.copyWith(fontWeight: FontWeight.w700),
                      ),
                      const SizedBox(height: 10),
                      TextField(
                        controller: searchPeople,
                        onChanged: (_) => refresh(() {}),
                        decoration: const InputDecoration(
                          prefixIcon: Icon(Icons.search),
                          hintText: 'Search connections',
                        ),
                      ),
                      Row(
                        children: [
                          Expanded(
                            child: TextField(
                              controller: phone,
                              keyboardType: TextInputType.phone,
                              decoration: const InputDecoration(
                                prefixIcon: Icon(Icons.phone_outlined),
                                hintText: 'Phone with country code',
                              ),
                            ),
                          ),
                          const SizedBox(width: 6),
                          IconButton.filledTonal(
                            tooltip: 'Find by phone',
                            onPressed: () async {
                              final number = phone.text.trim();
                              if (number.isEmpty) return;
                              try {
                                final results = await api.call(
                                  'contacts:match',
                                  {
                                    'phones': [number],
                                  },
                                );
                                if (!context.mounted) return;
                                refresh(() {
                                  if (results is List)
                                    for (final person
                                        in results.whereType<Map>()) {
                                      if (!friends.any(
                                        (f) =>
                                            f is Map &&
                                            f['owner'] == person['owner'],
                                      ))
                                        friends.add(person);
                                    }
                                  validation =
                                      results is List && results.isNotEmpty
                                      ? ''
                                      : 'No discoverable Tocket connection found for that number.';
                                  searchPeople.clear();
                                });
                              } catch (e) {
                                if (context.mounted)
                                  refresh(() => validation = errorText(e));
                              }
                            },
                            icon: const Icon(Icons.search),
                          ),
                          IconButton(
                            tooltip: 'Import a contact',
                            onPressed: () async {
                              try {
                                final number = await Backend.channel
                                    .invokeMethod<String>('pickGroupContact');
                                if (number == null || number.isEmpty) return;
                                phone.text = number;
                                final results = await api.call(
                                  'contacts:match',
                                  {
                                    'phones': [number],
                                  },
                                );
                                if (!context.mounted) return;
                                refresh(() {
                                  if (results is List)
                                    for (final person
                                        in results.whereType<Map>()) {
                                      if (!friends.any(
                                        (f) =>
                                            f is Map &&
                                            f['owner'] == person['owner'],
                                      ))
                                        friends.add(person);
                                    }
                                  validation =
                                      results is List && results.isNotEmpty
                                      ? ''
                                      : 'No discoverable Tocket connection found for that contact.';
                                });
                              } catch (e) {
                                if (context.mounted)
                                  refresh(() => validation = errorText(e));
                              }
                            },
                            icon: const Icon(Icons.contacts_outlined),
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      if (filtered.isEmpty)
                        Padding(
                          padding: const EdgeInsets.all(20),
                          child: Text(
                            friends.isEmpty
                                ? 'Add connections before creating a group.'
                                : 'No connections match your search.',
                            textAlign: TextAlign.center,
                          ),
                        ),
                      for (final raw in filtered)
                        CheckboxListTile(
                          dense: true,
                          contentPadding: EdgeInsets.zero,
                          secondary: CircleAvatar(
                            backgroundImage:
                                raw['avatarUrl'] is String &&
                                    (raw['avatarUrl'] as String).isNotEmpty
                                ? NetworkImage(raw['avatarUrl'] as String)
                                : null,
                            child:
                                raw['avatarUrl'] is String &&
                                    (raw['avatarUrl'] as String).isNotEmpty
                                ? null
                                : Text(
                                    (raw['name'] ?? raw['displayName'] ?? 'T')
                                        .toString()
                                        .characters
                                        .first
                                        .toUpperCase(),
                                  ),
                          ),
                          title: Text(
                            raw['name'] ??
                                raw['displayName'] ??
                                'Tocket connection',
                          ),
                          subtitle: raw['email'] == null
                              ? null
                              : Text(raw['email'].toString()),
                          value: selected.contains(raw['owner']?.toString()),
                          onChanged: creating
                              ? null
                              : (value) => refresh(() {
                                  final id = raw['owner']?.toString();
                                  if (id == null) return;
                                  if (value == true)
                                    selected.add(id);
                                  else
                                    selected.remove(id);
                                }),
                        ),
                      if (validation.isNotEmpty)
                        Padding(
                          padding: const EdgeInsets.only(top: 12),
                          child: Text(
                            validation,
                            style: const TextStyle(color: Colors.redAccent),
                          ),
                        ),
                    ],
                  ),
                ),
                SafeArea(
                  top: false,
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(20, 10, 20, 12),
                    child: SizedBox(
                      width: double.infinity,
                      child: FilledButton(
                        onPressed: creating
                            ? null
                            : () async {
                                if (name.text.trim().length < 2) {
                                  refresh(
                                    () => validation = 'Enter a group name with at least 2 characters.',
                                  );
                                  return;
                                }
                                if (selected.isEmpty) {
                                  refresh(
                                    () => validation = 'Choose at least one connection to invite.',
                                  );
                                  return;
                                }
                                refresh(() => creating = true);
                                try {
                                  String? avatarStorageId;
                                  if (picture != null) {
                                    final url = await api.call(
                                      'chats:uploadUrl',
                                      {},
                                      mutation: true,
                                    ) as String;
                                    final uploaded = await api.request(
                                      url,
                                      bytes: picture!['bytes'] as Uint8List,
                                      contentType: picture!['mime'] as String,
                                    );
                                    avatarStorageId = uploaded['storageId']
                                        ?.toString();
                                  }
                                  final id = await api.call('circles:create', {
                                    'name': name.text.trim(),
                                    'description': description.text.trim(),
                                    'type': 'friends',
                                    'discoverable': false,
                                    'allowInvites': true,
                                    'members': selected.toList(),
                                    if (avatarStorageId != null)
                                      'avatarStorageId': avatarStorageId,
                                  }, mutation: true);
                                  if (sheet.mounted)
                                    Navigator.pop(sheet, id.toString());
                                } catch (e) {
                                  if (sheet.mounted)
                                    refresh(() {
                                      creating = false;
                                      validation = errorText(e);
                                    });
                                }
                              },
                        child: Text(creating ? 'Creating…' : 'Create Group'),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          );
        },
      ),
    );
    searchPeople.dispose();
    phone.dispose();
    if (created is! String) {
      name.dispose();
      description.dispose();
      return;
    }
    try {
      final id = created;
      await load();
      final circle = groups.whereType<Map>().cast<Map>().firstWhere(
        (item) => item['_id'] == id,
        orElse: () => {
          '_id': id,
          'name': name.text.trim(),
          'memberCount': selected.length + 1,
        },
      );
      if (mounted)
        await Navigator.of(context).push(
          MaterialPageRoute(
            builder: (_) => CircleChatPage(
              backend: api,
              circle: Map<String, dynamic>.from(circle),
            ),
          ),
        );
      await load();
    } catch (e) {
      if (mounted)
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(errorText(e))));
    } finally {
      name.dispose();
      description.dispose();
    }
  }

  Widget heading(String text) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 10),
    child: Text(
      text,
      style: Theme.of(context).textTheme.titleLarge
          ?.copyWith(fontWeight: FontWeight.bold),
    ),
  );

  Widget empty(String title, String subtitle, IconData icon) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 28),
    child: Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 34, color: blue),
        const SizedBox(height: 8),
        Text(title, style: const TextStyle(fontWeight: FontWeight.w700)),
        const SizedBox(height: 4),
        Text(
          subtitle,
          textAlign: TextAlign.center,
          style: const TextStyle(color: Colors.grey),
        ),
      ],
    ),
  );

  Widget _statusTile(Map? item, {bool own = false}) {
    final name = own
        ? 'Add Status'
        : (item?['ownerName'] ?? 'Tocket member').toString();
    final isMine = item?['mine'] == true;
    final viewed = item?['viewed'] == true || isMine;
    final image = item?['mediaUrl']?.toString();
    return SizedBox(
      width: 74,
      child: InkWell(
        onTap: own
            ? createStatus
            : () {
                if (item != null) viewStatus(item);
              },
        borderRadius: BorderRadius.circular(14),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 5),
          child: Column(
            children: [
              Container(
                width: 58,
                height: 58,
                padding: const EdgeInsets.all(2),
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: viewed
                      ? null
                      : const LinearGradient(colors: [blue, Color(0xff41c7ec)]),
                  color: viewed ? Colors.grey.withValues(alpha: .35) : null,
                ),
                child: Container(
                  padding: const EdgeInsets.all(2),
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: Theme.of(context).scaffoldBackgroundColor,
                  ),
                  child: CircleAvatar(
                    backgroundColor: blue.withValues(alpha: .12),
                    backgroundImage:
                        image != null && item?['mediaType'] == 'image'
                        ? NetworkImage(image)
                        : null,
                    child: image == null || item?['mediaType'] != 'image'
                        ? Icon(
                            own ? Icons.add : Icons.person_outline,
                            color: blue,
                          )
                        : null,
                  ),
                ),
              ),
              const SizedBox(height: 4),
              Text(
                name,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: Theme.of(context).textTheme.labelSmall,
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final direct = chats
        .where((item) => item is Map && item['kind'] == 'direct')
        .toList();
    final eventChats = chats
        .where((item) => item is Map && item['kind'] == 'event')
        .toList();
    return RefreshIndicator(
      onRefresh: load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 28),
        children: [
          Row(
            children: [
              Expanded(child: heading('Messages')),
              IconButton(
                onPressed: () => setState(() => area = 'Find People'),
                tooltip: 'Find people',
                icon: const Icon(Icons.person_add_alt_1),
              ),
              IconButton(
                onPressed: createGroup,
                tooltip: 'Create group',
                icon: const Icon(Icons.group_add_outlined),
              ),
            ],
          ),
          TextField(
            decoration: const InputDecoration(
              prefixIcon: Icon(Icons.search),
              hintText: 'Search messages and contacts...',
            ),
            onChanged: (value) {
              setState(() {
                search = value;
                people = [];
                messageMatches = [];
              });
              searchTimer?.cancel();
              if (value.trim().length >= 2)
                searchTimer = Timer(
                  const Duration(milliseconds: 350),
                  () => searchPeople(value),
                );
            },
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(child: heading('Status')),
              IconButton(
                onPressed: createStatus,
                tooltip: 'Add status',
                icon: const Icon(Icons.add_circle_outline, color: blue),
              ),
            ],
          ),
          SizedBox(
            height: 94,
            child: ListView(
              scrollDirection: Axis.horizontal,
              children: [
                _statusTile(null, own: true),
                for (final raw in statuses)
                  if (raw is Map) _statusTile(raw),
              ],
            ),
          ),
          const SizedBox(height: 8),
          if (search.trim().length >= 2 && people.isNotEmpty) ...[
            heading(area == 'Find People' ? 'Find People' : 'People'),
            for (final raw in people)
              if (raw is Map)
                ListTile(
                  leading: const CircleAvatar(
                    child: Icon(Icons.person_outline),
                  ),
                  title: Text(raw['name'] ?? 'Tocket member'),
                  subtitle: Text(
                    raw['connected'] == true
                        ? 'Connected'
                        : raw['incomingRequestId'] != null
                        ? 'Accept connection request'
                        : raw['outgoingPending'] == true
                        ? 'Request sent'
                        : 'Connect',
                  ),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => personAction(raw),
                ),
            const Divider(height: 24),
          ],
          if (search.trim().length >= 2 && messageMatches.isNotEmpty) ...[
            heading('Messages'),
            for (final raw in messageMatches)
              if (raw is Map)
                ListTile(
                  leading: const Icon(Icons.chat_bubble_outline, color: blue),
                  title: Text(raw['title'] ?? 'Conversation'),
                  subtitle: Text(
                    raw['text'] ?? '',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                  onTap: () async {
                    if (raw['kind'] == 'circle') {
                      final circle = groups
                          .whereType<Map>()
                          .cast<Map>()
                          .firstWhere(
                            (g) => g['_id'] == raw['conversationId'],
                            orElse: () => {
                              '_id': raw['conversationId'],
                              'name': raw['title'],
                            },
                          );
                      await Navigator.of(context).push(
                        MaterialPageRoute(
                          builder: (_) => CircleChatPage(
                            backend: api,
                            circle: Map<String, dynamic>.from(circle),
                          ),
                        ),
                      );
                      await load();
                    } else {
                      final item = chats
                          .whereType<Map>()
                          .cast<Map>()
                          .firstWhere(
                            (c) => c['_id'] == raw['conversationId'],
                            orElse: () => {
                              '_id': raw['conversationId'],
                              'kind': raw['kind'],
                              'title': raw['title'],
                            },
                          );
                      await Navigator.of(context).push(
                        MaterialPageRoute(
                          builder: (_) => ChatThreadPage(
                            backend: api,
                            conversation: Map<String, dynamic>.from(item),
                          ),
                        ),
                      );
                      await load();
                    }
                  },
                ),
            const Divider(height: 24),
          ],
          if (area != 'Find People')
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: [
                  for (final label in [
                    'Chats',
                    'Groups',
                    'Event Chats',
                    'Requests',
                  ])
                    Padding(
                      padding: const EdgeInsets.only(right: 6),
                      child: ChoiceChip(
                        label: Text(label),
                        selected: area == label,
                        onSelected: (_) => setState(() => area = label),
                      ),
                    ),
                ],
              ),
            ),
          const SizedBox(height: 8),
          if (error.isNotEmpty)
            Card(
              child: ListTile(
                title: Text(error),
                trailing: IconButton(
                  onPressed: load,
                  icon: const Icon(Icons.refresh),
                ),
              ),
            ),
          if (area == 'Find People') ...[
            if (search.trim().length < 2)
              empty(
                'Find people on Tocket',
                'Search by display name to connect with people.',
                Icons.person_search_outlined,
              ),
            if (search.trim().length >= 2 && people.isEmpty)
              empty(
                'No matching profiles',
                'Try another name.',
                Icons.person_search_outlined,
              ),
          ] else if (area == 'Chats') ...[
            if (direct.isEmpty)
              empty(
                'No conversations yet',
                'Search for a connected friend to start a private chat.',
                Icons.forum_outlined,
              ),
            for (final item in direct)
              _conversationTile(item as Map, unread: item['unread'] ?? 0),
          ] else if (area == 'Groups') ...[
            if (groupInvites.isNotEmpty) ...[
              heading('Group invitations'),
              for (final raw in groupInvites)
                if (raw is Map)
                  Card(
                    child: ListTile(
                      leading: const CircleAvatar(
                        child: Icon(Icons.group_outlined),
                      ),
                      title: Text(raw['name'] ?? 'Private group'),
                      subtitle: Text(
                        'Invited by ${raw['ownerName'] ?? 'Tocket member'}',
                      ),
                      trailing: TextButton(
                        onPressed: () async {
                          try {
                            final id = await api.call('circles:join', {
                              'code': raw['code'],
                            }, mutation: true);
                            await load();
                            final circle = groups
                                .whereType<Map>()
                                .cast<Map>()
                                .firstWhere(
                                  (g) => g['_id'] == id,
                                  orElse: () => {
                                    '_id': id,
                                    'name': raw['name'],
                                  },
                                );
                            if (mounted)
                              await Navigator.of(context).push(
                                MaterialPageRoute(
                                  builder: (_) => CircleChatPage(
                                    backend: api,
                                    circle: Map<String, dynamic>.from(circle),
                                  ),
                                ),
                              );
                            await load();
                          } catch (e) {
                            if (mounted)
                              ScaffoldMessenger.of(context).showSnackBar(
                                SnackBar(content: Text(errorText(e))),
                              );
                          }
                        },
                        child: const Text('Join'),
                      ),
                    ),
                  ),
            ],
            if (groups.isEmpty)
              empty(
                'No Circle groups yet',
                'Create or join a Circle to start coordinating with a group.',
                Icons.groups_outlined,
              ),
            for (final item in groups)
              if (item is Map)
                ListTile(
                  leading: const CircleAvatar(
                    child: Icon(Icons.groups_outlined),
                  ),
                  title: Text(item['name'] ?? 'Circle'),
                  subtitle: Text(
                    (item['latestMessage'] ??
                            item['event']?['name'] ??
                            '${item['memberCount'] ?? 0} members')
                        .toString(),
                  ),
                  trailing: item['unreadCount'] == 0
                      ? null
                      : Badge(label: Text('${item['unreadCount']}')),
                  onTap: () => Navigator.of(context)
                      .push(
                        MaterialPageRoute(
                          builder: (_) => CircleChatPage(
                            backend: api,
                            circle: Map<String, dynamic>.from(item),
                          ),
                        ),
                      )
                      .then((_) => load()),
                ),
          ] else if (area == 'Event Chats') ...[
            DropdownButtonFormField<String>(
              initialValue: eventId.isEmpty ? null : eventId,
              decoration: const InputDecoration(
                labelText: 'Start a private event chat',
              ),
              hint: const Text('Choose one of your ticketed events'),
              items: events
                  .whereType<Map>()
                  .map(
                    (event) => DropdownMenuItem(
                      value: event['_id'].toString(),
                      child: Text('${event['name']} · ${event['date']}'),
                    ),
                  )
                  .toList(),
              onChanged: (value) => setState(() => eventId = value ?? ''),
            ),
            if (eventId.isNotEmpty) ...[
              const SizedBox(height: 8),
              for (final raw in people)
                if (raw is Map && raw['connected'] == true)
                  ListTile(
                    leading: const Icon(Icons.event_outlined),
                    title: Text(raw['name'] ?? 'Friend'),
                    subtitle: const Text('Both people need a ticket'),
                    trailing: const Icon(Icons.add_comment_outlined),
                    onTap: () => startEventChat(raw),
                  ),
            ],
            const SizedBox(height: 12),
            for (final item in eventChats)
              _conversationTile(item as Map, unread: item['unread'] ?? 0),
            if (eventChats.isEmpty && eventId.isEmpty)
              empty(
                'No event chats yet',
                'Choose an event and search for a connected friend to start one.',
                Icons.event_note_outlined,
              ),
          ] else ...[
            if (requests.isEmpty)
              empty(
                'No message requests',
                'Requests from people you are not connected with will appear here.',
                Icons.mark_chat_unread_outlined,
              ),
            for (final raw in requests)
              if (raw is Map)
                Card(
                  child: ListTile(
                    leading: const CircleAvatar(
                      child: Icon(Icons.person_outline),
                    ),
                    title: Text(raw['senderName'] ?? 'Tocket member'),
                    subtitle: Text(raw['text'] ?? ''),
                    isThreeLine: true,
                    trailing: Wrap(
                      spacing: 4,
                      children: [
                        IconButton(
                          tooltip: 'Decline',
                          onPressed: () async {
                            await api.call('chats:respondToRequest', {
                              'requestId': raw['_id'],
                              'accept': false,
                            }, mutation: true);
                            await load();
                          },
                          icon: const Icon(Icons.close),
                        ),
                        IconButton(
                          tooltip: 'Accept',
                          onPressed: () async {
                            final id = await api.call(
                              'chats:respondToRequest',
                              {'requestId': raw['_id'], 'accept': true},
                              mutation: true,
                            );
                            await load();
                            final row = {
                              '_id': id,
                              'kind': 'direct',
                              'title': raw['senderName'],
                              'unread': 0,
                            };
                            if (mounted)
                              await Navigator.of(context).push(
                                MaterialPageRoute(
                                  builder: (_) => ChatThreadPage(
                                    backend: api,
                                    conversation: row,
                                  ),
                                ),
                              );
                          },
                          icon: const Icon(Icons.check, color: blue),
                        ),
                      ],
                    ),
                  ),
                ),
          ],
          const SizedBox(height: 20),
          Card(
            color: blue.withValues(alpha: .07),
            child: const ListTile(
              leading: Icon(Icons.bluetooth_searching, color: blue),
              title: Text('Tocket Nearby'),
              subtitle: Text(
                'Offline peer messaging is not available in this build. No devices are simulated.',
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _conversationTile(Map item, {required dynamic unread}) => ListTile(
    leading: CircleAvatar(
      child: Icon(
        item['kind'] == 'event' ? Icons.event_outlined : Icons.person_outline,
      ),
    ),
    title: Text(item['title'] ?? item['otherName'] ?? 'Conversation'),
    subtitle: Text(
      '${item['kind'] == 'event' ? '${item['otherName'] ?? 'Friend'} · ' : ''}${item['preview'] ?? 'Open conversation'}',
      maxLines: 1,
      overflow: TextOverflow.ellipsis,
    ),
    trailing: unread is num && unread > 0
        ? Badge(label: Text('$unread'))
        : null,
    onTap: () => Navigator.of(context)
        .push(
          MaterialPageRoute(
            builder: (_) => ChatThreadPage(
              backend: api,
              conversation: Map<String, dynamic>.from(item),
            ),
          ),
        )
        .then((_) => load()),
  );
}

class ChatThreadPage extends StatefulWidget {
  final Backend backend;
  final Map<String, dynamic> conversation;
  const ChatThreadPage({
    super.key,
    required this.backend,
    required this.conversation,
  });
  @override
  State<ChatThreadPage> createState() => _ChatThreadPageState();
}

class _ChatThreadPageState extends State<ChatThreadPage> {
  final composer = TextEditingController();
  final picker = ImagePicker();
  List<dynamic> messages = [];
  bool loading = true, sending = false;
  Timer? poll;
  @override
  void initState() {
    super.initState();
    load();
    poll = Timer.periodic(const Duration(seconds: 8), (_) => load());
  }

  @override
  void dispose() {
    poll?.cancel();
    composer.dispose();
    super.dispose();
  }

  Future<void> load() async {
    try {
      final id = widget.conversation['_id'];
      final result = await widget.backend.call('chats:messages', {
        'conversationId': id,
      });
      await widget.backend.call('chats:markRead', {
        'conversationId': id,
      }, mutation: true);
      if (mounted)
        setState(() {
          messages = List<dynamic>.from(result ?? []);
          loading = false;
        });
    } catch (e) {
      if (mounted)
        setState(() {
          loading = false;
        });
    }
  }

  Future<void> send() async {
    if (composer.text.trim().isEmpty || sending) return;
    setState(() => sending = true);
    try {
      await widget.backend.call('chats:send', {
        'conversationId': widget.conversation['_id'],
        'text': composer.text.trim(),
      }, mutation: true);
      composer.clear();
      await load();
    } catch (e) {
      if (mounted)
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(errorText(e))));
    } finally {
      if (mounted) setState(() => sending = false);
    }
  }

  Future<void> shareMedia() async {
    try {
      final file = await picker.pickMedia();
      if (file == null) return;
      final size = await file.length();
      if (size > 20 * 1024 * 1024)
        throw Exception('Choose a photo or video smaller than 20 MB.');
      final bytes = await file.readAsBytes();
      final mime =
          file.mimeType ??
          (file.name.toLowerCase().endsWith('.mp4')
              ? 'video/mp4'
              : 'image/jpeg');
      if (!mime.startsWith('image/') && !mime.startsWith('video/'))
        throw Exception('Choose a photo or video.');
      final uploadUrl = await widget.backend.call('chats:uploadUrl', {});
      final result = await widget.backend.request(
        uploadUrl.toString(),
        bytes: bytes,
        contentType: mime,
      );
      final storageId = result is Map ? result['storageId'] : null;
      if (storageId == null)
        throw Exception('The upload did not return a file id.');
      await widget.backend.call('chats:send', {
        'conversationId': widget.conversation['_id'],
        'text': composer.text.trim(),
        'storageId': storageId,
        'mediaType': mime.startsWith('video/') ? 'video' : 'image',
      }, mutation: true);
      composer.clear();
      await load();
    } catch (e) {
      if (mounted)
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(errorText(e))));
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: Text(
        widget.conversation['title'] ??
            widget.conversation['otherName'] ??
            'Chat',
      ),
    ),
    body: Column(
      children: [
        Expanded(
          child: loading
              ? const Center(child: CircularProgressIndicator())
              : messages.isEmpty
              ? const Center(child: Text('No messages yet. Say hello.'))
              : ListView.builder(
                  padding: const EdgeInsets.all(12),
                  itemCount: messages.length,
                  itemBuilder: (context, i) {
                    final m = messages[i] as Map;
                    final mine = m['mine'] == true;
                    return Align(
                      alignment: mine
                          ? Alignment.centerRight
                          : Alignment.centerLeft,
                      child: Container(
                        margin: const EdgeInsets.symmetric(vertical: 4),
                        padding: const EdgeInsets.symmetric(
                          horizontal: 13,
                          vertical: 9,
                        ),
                        constraints: BoxConstraints(
                          maxWidth: MediaQuery.sizeOf(context).width * .78,
                        ),
                        decoration: BoxDecoration(
                          color: mine
                              ? blue
                              : Theme.of(context)
                                    .colorScheme
                                    .surfaceContainerHighest,
                          borderRadius: BorderRadius.circular(16),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.end,
                          children: [
                            if (m['mediaUrl'] != null)
                              ChatMedia(
                                url: m['mediaUrl'].toString(),
                                video: m['mediaType'] == 'video',
                              ),
                            if ((m['text'] ?? '').toString().isNotEmpty)
                              Align(
                                alignment: Alignment.centerLeft,
                                child: Text(m['text'].toString()),
                              ),
                            Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Text(
                                  DateTime.fromMillisecondsSinceEpoch(
                                    (m['createdAt'] as num?)?.toInt() ?? 0,
                                  ).toLocal().toString().substring(11, 16),
                                  style: Theme.of(context).textTheme.labelSmall
                                      ?.copyWith(
                                        color: mine ? Colors.white70 : null,
                                      ),
                                ),
                                if (mine)
                                  Padding(
                                    padding: const EdgeInsets.only(left: 4),
                                    child: Icon(
                                      m['read'] == true
                                          ? Icons.done_all
                                          : Icons.done,
                                      size: 14,
                                      color: m['read'] == true
                                          ? Colors.lightBlueAccent
                                          : Colors.white70,
                                    ),
                                  ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    );
                  },
                ),
        ),
        SafeArea(
          top: false,
          child: Padding(
            padding: const EdgeInsets.all(8),
            child: Row(
              children: [
                IconButton(
                  onPressed: sending ? null : shareMedia,
                  tooltip: 'Share photo or video',
                  icon: const Icon(Icons.add_photo_alternate_outlined),
                ),
                Expanded(
                  child: TextField(
                    controller: composer,
                    minLines: 1,
                    maxLines: 4,
                    decoration: const InputDecoration(
                      hintText: 'Write a message',
                      isDense: true,
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                IconButton.filled(
                  onPressed: sending ? null : send,
                  icon: sending
                      ? const SizedBox.square(
                          dimension: 18,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        )
                      : const Icon(Icons.send),
                ),
              ],
            ),
          ),
        ),
      ],
    ),
  );
}

class ChatMedia extends StatefulWidget {
  final String url;
  final bool video;
  const ChatMedia({super.key, required this.url, required this.video});
  @override
  State<ChatMedia> createState() => _ChatMediaState();
}

class _ChatMediaState extends State<ChatMedia> {
  VideoPlayerController? controller;
  @override
  void initState() {
    super.initState();
    if (widget.video) {
      controller = VideoPlayerController.networkUrl(Uri.parse(widget.url))
        ..initialize().then((_) {
          if (mounted) setState(() {});
        });
    }
  }

  @override
  void dispose() {
    controller?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (!widget.video)
      return ClipRRect(
        borderRadius: BorderRadius.circular(12),
        child: Image.network(
          widget.url,
          width: 240,
          fit: BoxFit.cover,
          errorBuilder: (_, __, ___) => const SizedBox(
            width: 220,
            height: 100,
            child: Center(child: Text('Photo unavailable')),
          ),
        ),
      );
    final player = controller;
    if (player == null || !player.value.isInitialized)
      return const SizedBox(
        width: 220,
        height: 130,
        child: Center(child: CircularProgressIndicator()),
      );
    return SizedBox(
      width: 250,
      child: Column(
        children: [
          AspectRatio(
            aspectRatio: player.value.aspectRatio,
            child: VideoPlayer(player),
          ),
          Row(
            children: [
              IconButton(
                onPressed: () => setState(
                  () => player.value.isPlaying ? player.pause() : player.play(),
                ),
                icon: Icon(
                  player.value.isPlaying ? Icons.pause : Icons.play_arrow,
                ),
              ),
              Expanded(
                child: VideoProgressIndicator(player, allowScrubbing: true),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
