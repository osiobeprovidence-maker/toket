import 'dart:async';

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:video_player/video_player.dart';

import 'backend.dart';
import 'ui.dart';

class ChatPage extends StatefulWidget {
  final Backend backend;
  const ChatPage({super.key, required this.backend});
  @override
  State<ChatPage> createState() => _ChatPageState();
}

class _ChatPageState extends State<ChatPage> {
  String area = 'Chats', search = '', eventId = '', error = '';
  bool busy = false;
  List<dynamic> chats = [], groups = [], requests = [], events = [], people = [];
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

  Future<dynamic> optional(String path, [Map<String, dynamic> args = const {}]) async {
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
      ]);
      if (!mounted) return;
      setState(() {
        chats = List<dynamic>.from(values[0] ?? []);
        groups = List<dynamic>.from(values[1] ?? []);
        requests = List<dynamic>.from(values[2] ?? []);
        events = List<dynamic>.from(values[3] ?? []);
        error = '';
      });
      if (search.trim().length >= 2) await searchPeople(search);
    } catch (e) {
      if (mounted) setState(() => error = errorText(e));
    }
  }

  Future<void> searchPeople(String value) async {
    try {
      final result = await api.call('chats:searchPeople', {'search': value});
      if (mounted && value == search) setState(() => people = List<dynamic>.from(result ?? []));
    } catch (_) {
      if (mounted) setState(() => people = []);
    }
  }

  Future<void> choosePerson(Map person, {bool forEvent = false}) async {
    if (forEvent) {
      if (eventId.isEmpty) {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Choose an event first.')));
        return;
      }
      try {
        final id = await api.call('chats:startEvent', {'eventId': eventId, 'target': person['owner']}, mutation: true);
        Map<String, dynamic>? existing;
        for (final item in chats) { if (item is Map && item['_id'] == id) { existing = Map<String, dynamic>.from(item); break; } }
        final row = existing ?? {'_id': id, 'kind': 'event', 'title': 'Event chat', 'otherName': person['name']};
        if (mounted) await Navigator.of(context).push(MaterialPageRoute(builder: (_) => ChatThreadPage(backend: api, conversation: Map<String, dynamic>.from(row))));
        await load();
      } catch (e) {
        if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(errorText(e))));
      }
      return;
    }
    if (person['connected'] == true) {
      try {
        final id = await api.call('chats:start', {'target': person['owner']}, mutation: true);
        Map<String, dynamic>? existing;
        for (final item in chats) { if (item is Map && item['_id'] == id) { existing = Map<String, dynamic>.from(item); break; } }
        final row = existing ?? {'_id': id, 'kind': 'direct', 'title': person['name'], 'otherName': person['name']};
        if (mounted) await Navigator.of(context).push(MaterialPageRoute(builder: (_) => ChatThreadPage(backend: api, conversation: Map<String, dynamic>.from(row))));
        await load();
      } catch (e) {
        if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(errorText(e))));
      }
      return;
    }
    final message = TextEditingController();
    final sent = await showDialog<bool>(context: context, builder: (dialogContext) => AlertDialog(
      title: Text('Message ${person['name']}'),
      content: TextField(controller: message, autofocus: true, maxLength: 2000, maxLines: 4, decoration: const InputDecoration(hintText: 'Write a short introduction')),
      actions: [TextButton(onPressed: () => Navigator.pop(dialogContext, false), child: const Text('Cancel')), FilledButton(onPressed: () => Navigator.pop(dialogContext, true), child: const Text('Send request'))],
    ));
    if (sent != true || message.text.trim().isEmpty) return;
    try {
      await api.call('chats:request', {'target': person['owner'], 'text': message.text.trim()}, mutation: true);
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Message request sent.')));
      await load();
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(errorText(e))));
    } finally {
      message.dispose();
    }
  }

  Future<void> startEventChat(Map person) => choosePerson(person, forEvent: true);

  Widget heading(String text) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 10),
    child: Text(text, style: Theme.of(context).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.bold)),
  );

  Widget empty(String title, String subtitle, IconData icon) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 28),
    child: Column(mainAxisSize: MainAxisSize.min, children: [Icon(icon, size: 34, color: blue), const SizedBox(height: 8), Text(title, style: const TextStyle(fontWeight: FontWeight.w700)), const SizedBox(height: 4), Text(subtitle, textAlign: TextAlign.center, style: const TextStyle(color: Colors.grey))]),
  );

  @override
  Widget build(BuildContext context) {
    final direct = chats.where((item) => item is Map && item['kind'] == 'direct').toList();
    final eventChats = chats.where((item) => item is Map && item['kind'] == 'event').toList();
    return RefreshIndicator(
      onRefresh: load,
      child: ListView(padding: const EdgeInsets.fromLTRB(16, 12, 16, 28), children: [
        Row(children: [Expanded(child: heading('Chat')), IconButton(onPressed: load, tooltip: 'Refresh messages', icon: const Icon(Icons.refresh))]),
        const Text('Connect with friends, your Circles, and people attending your events.'),
        const SizedBox(height: 16),
        TextField(decoration: const InputDecoration(prefixIcon: Icon(Icons.search), hintText: 'Search people or chats'), onChanged: (value) {
          setState(() { search = value; people = []; });
          searchTimer?.cancel();
          if (value.trim().length >= 2) searchTimer = Timer(const Duration(milliseconds: 350), () => searchPeople(value));
        }),
        const SizedBox(height: 12),
        if (search.trim().length >= 2 && people.isNotEmpty) ...[
          heading('People'),
          for (final raw in people) if (raw is Map) ListTile(leading: const CircleAvatar(child: Icon(Icons.person_outline)), title: Text(raw['name'] ?? 'Tocket member'), subtitle: Text(raw['connected'] == true ? 'Connected' : 'Message request'), trailing: const Icon(Icons.chevron_right), onTap: () => choosePerson(raw)),
          const Divider(height: 24),
        ],
        SingleChildScrollView(scrollDirection: Axis.horizontal, child: Row(children: [
          for (final label in ['Chats', 'Groups', 'Event Chats', 'Requests']) Padding(padding: const EdgeInsets.only(right: 6), child: ChoiceChip(label: Text(label), selected: area == label, onSelected: (_) => setState(() => area = label))),
        ])),
        const SizedBox(height: 8),
        if (error.isNotEmpty) Card(child: ListTile(title: Text(error), trailing: IconButton(onPressed: load, icon: const Icon(Icons.refresh)))),
        if (area == 'Chats') ...[
          if (direct.isEmpty) empty('No conversations yet', 'Search for a connected friend to start a private chat.', Icons.forum_outlined),
          for (final item in direct) _conversationTile(item as Map, unread: item['unread'] ?? 0),
        ] else if (area == 'Groups') ...[
          if (groups.isEmpty) empty('No Circle groups yet', 'Create or join a Circle to start coordinating with a group.', Icons.groups_outlined),
          for (final item in groups) if (item is Map) ListTile(leading: const CircleAvatar(child: Icon(Icons.groups_outlined)), title: Text(item['name'] ?? 'Circle'), subtitle: Text((item['latestMessage'] ?? item['event']?['name'] ?? '${item['memberCount'] ?? 0} members').toString()), trailing: item['unreadCount'] == 0 ? null : Badge(label: Text('${item['unreadCount']}')), onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => CircleChatPage(backend: api, circle: Map<String, dynamic>.from(item)))) .then((_) => load())),
        ] else if (area == 'Event Chats') ...[
          DropdownButtonFormField<String>(initialValue: eventId.isEmpty ? null : eventId, decoration: const InputDecoration(labelText: 'Start a private event chat'), hint: const Text('Choose one of your ticketed events'), items: events.whereType<Map>().map((event) => DropdownMenuItem(value: event['_id'].toString(), child: Text('${event['name']} · ${event['date']}'))).toList(), onChanged: (value) => setState(() => eventId = value ?? '')),
          if (eventId.isNotEmpty) ...[
            const SizedBox(height: 8),
            for (final raw in people) if (raw is Map && raw['connected'] == true) ListTile(leading: const Icon(Icons.event_outlined), title: Text(raw['name'] ?? 'Friend'), subtitle: const Text('Both people need a ticket'), trailing: const Icon(Icons.add_comment_outlined), onTap: () => startEventChat(raw)),
          ],
          const SizedBox(height: 12),
          for (final item in eventChats) _conversationTile(item as Map, unread: item['unread'] ?? 0),
          if (eventChats.isEmpty && eventId.isEmpty) empty('No event chats yet', 'Choose an event and search for a connected friend to start one.', Icons.event_note_outlined),
        ] else ...[
          if (requests.isEmpty) empty('No message requests', 'Requests from people you are not connected with will appear here.', Icons.mark_chat_unread_outlined),
          for (final raw in requests) if (raw is Map) Card(child: ListTile(leading: const CircleAvatar(child: Icon(Icons.person_outline)), title: Text(raw['senderName'] ?? 'Tocket member'), subtitle: Text(raw['text'] ?? ''), isThreeLine: true, trailing: Wrap(spacing: 4, children: [IconButton(tooltip: 'Decline', onPressed: () async { await api.call('chats:respondToRequest', {'requestId': raw['_id'], 'accept': false}, mutation: true); await load(); }, icon: const Icon(Icons.close)), IconButton(tooltip: 'Accept', onPressed: () async { final id = await api.call('chats:respondToRequest', {'requestId': raw['_id'], 'accept': true}, mutation: true); await load(); final row = {'_id': id, 'kind': 'direct', 'title': raw['senderName'], 'unread': 0}; if (mounted) await Navigator.of(context).push(MaterialPageRoute(builder: (_) => ChatThreadPage(backend: api, conversation: row))); }, icon: const Icon(Icons.check, color: blue))]))),
        ],
        const SizedBox(height: 20),
        Card(color: blue.withValues(alpha: .07), child: const ListTile(leading: Icon(Icons.bluetooth_searching, color: blue), title: Text('Tocket Nearby'), subtitle: Text('Offline peer messaging is not available in this build. No devices are simulated.'))),
      ]),
    );
  }

  Widget _conversationTile(Map item, {required dynamic unread}) => ListTile(
    leading: CircleAvatar(child: Icon(item['kind'] == 'event' ? Icons.event_outlined : Icons.person_outline)),
    title: Text(item['title'] ?? item['otherName'] ?? 'Conversation'),
    subtitle: Text('${item['kind'] == 'event' ? '${item['otherName'] ?? 'Friend'} · ' : ''}${item['preview'] ?? 'Open conversation'}', maxLines: 1, overflow: TextOverflow.ellipsis),
    trailing: unread is num && unread > 0 ? Badge(label: Text('$unread')) : null,
    onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => ChatThreadPage(backend: api, conversation: Map<String, dynamic>.from(item)))).then((_) => load()),
  );
}

class ChatThreadPage extends StatefulWidget {
  final Backend backend;
  final Map<String, dynamic> conversation;
  const ChatThreadPage({super.key, required this.backend, required this.conversation});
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
  void dispose() { poll?.cancel(); composer.dispose(); super.dispose(); }
  Future<void> load() async {
    try {
      final id = widget.conversation['_id'];
      final result = await widget.backend.call('chats:messages', {'conversationId': id});
      await widget.backend.call('chats:markRead', {'conversationId': id}, mutation: true);
      if (mounted) setState(() { messages = List<dynamic>.from(result ?? []); loading = false; });
    } catch (e) { if (mounted) setState(() { loading = false; }); }
  }
  Future<void> send() async {
    if (composer.text.trim().isEmpty || sending) return;
    setState(() => sending = true);
    try {
      await widget.backend.call('chats:send', {'conversationId': widget.conversation['_id'], 'text': composer.text.trim()}, mutation: true);
      composer.clear();
      await load();
    } catch (e) { if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(errorText(e)))); }
    finally { if (mounted) setState(() => sending = false); }
  }
  Future<void> shareMedia() async {
    try {
      final file = await picker.pickMedia();
      if (file == null) return;
      final size = await file.length();
      if (size > 20 * 1024 * 1024) throw Exception('Choose a photo or video smaller than 20 MB.');
      final bytes = await file.readAsBytes();
      final mime = file.mimeType ?? (file.name.toLowerCase().endsWith('.mp4') ? 'video/mp4' : 'image/jpeg');
      if (!mime.startsWith('image/') && !mime.startsWith('video/')) throw Exception('Choose a photo or video.');
      final uploadUrl = await widget.backend.call('chats:uploadUrl', {});
      final result = await widget.backend.request(uploadUrl.toString(), bytes: bytes, contentType: mime);
      final storageId = result is Map ? result['storageId'] : null;
      if (storageId == null) throw Exception('The upload did not return a file id.');
      await widget.backend.call('chats:send', {'conversationId': widget.conversation['_id'], 'text': composer.text.trim(), 'storageId': storageId, 'mediaType': mime.startsWith('video/') ? 'video' : 'image'}, mutation: true);
      composer.clear();
      await load();
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(errorText(e))));
    }
  }
  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text(widget.conversation['title'] ?? widget.conversation['otherName'] ?? 'Chat')),
    body: Column(children: [
      Expanded(child: loading ? const Center(child: CircularProgressIndicator()) : messages.isEmpty ? const Center(child: Text('No messages yet. Say hello.')) : ListView.builder(padding: const EdgeInsets.all(12), itemCount: messages.length, itemBuilder: (context, i) { final m = messages[i] as Map; final mine = m['mine'] == true; return Align(alignment: mine ? Alignment.centerRight : Alignment.centerLeft, child: Container(margin: const EdgeInsets.symmetric(vertical: 4), padding: const EdgeInsets.symmetric(horizontal: 13, vertical: 9), constraints: BoxConstraints(maxWidth: MediaQuery.sizeOf(context).width * .78), decoration: BoxDecoration(color: mine ? blue : Theme.of(context).colorScheme.surfaceContainerHighest, borderRadius: BorderRadius.circular(16)), child: Column(crossAxisAlignment: CrossAxisAlignment.end, children: [if (m['mediaUrl'] != null) ChatMedia(url: m['mediaUrl'].toString(), video: m['mediaType'] == 'video'), if ((m['text'] ?? '').toString().isNotEmpty) Align(alignment: Alignment.centerLeft, child: Text(m['text'].toString())), Text(DateTime.fromMillisecondsSinceEpoch((m['createdAt'] as num?)?.toInt() ?? 0).toLocal().toString().substring(11, 16), style: Theme.of(context).textTheme.labelSmall?.copyWith(color: mine ? Colors.white70 : null))]))); })),
      SafeArea(top: false, child: Padding(padding: const EdgeInsets.all(8), child: Row(children: [IconButton(onPressed: sending ? null : shareMedia, tooltip: 'Share photo or video', icon: const Icon(Icons.add_photo_alternate_outlined)), Expanded(child: TextField(controller: composer, minLines: 1, maxLines: 4, decoration: const InputDecoration(hintText: 'Write a message', isDense: true))), const SizedBox(width: 8), IconButton.filled(onPressed: sending ? null : send, icon: sending ? const SizedBox.square(dimension: 18, child: CircularProgressIndicator(strokeWidth: 2)) : const Icon(Icons.send))]))),
    ]),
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
  void initState() { super.initState(); if (widget.video) { controller = VideoPlayerController.networkUrl(Uri.parse(widget.url))..initialize().then((_) { if (mounted) setState(() {}); }); } }
  @override
  void dispose() { controller?.dispose(); super.dispose(); }
  @override
  Widget build(BuildContext context) {
    if (!widget.video) return ClipRRect(borderRadius: BorderRadius.circular(12), child: Image.network(widget.url, width: 240, fit: BoxFit.cover, errorBuilder: (_, __, ___) => const SizedBox(width: 220, height: 100, child: Center(child: Text('Photo unavailable')))));
    final player = controller;
    if (player == null || !player.value.isInitialized) return const SizedBox(width: 220, height: 130, child: Center(child: CircularProgressIndicator()));
    return SizedBox(width: 250, child: Column(children: [AspectRatio(aspectRatio: player.value.aspectRatio, child: VideoPlayer(player)), Row(children: [IconButton(onPressed: () => setState(() => player.value.isPlaying ? player.pause() : player.play()), icon: Icon(player.value.isPlaying ? Icons.pause : Icons.play_arrow)), Expanded(child: VideoProgressIndicator(player, allowScrubbing: true))]) ]));
  }
}

class CircleChatPage extends StatefulWidget {
  final Backend backend;
  final Map<String, dynamic> circle;
  const CircleChatPage({super.key, required this.backend, required this.circle});
  @override
  State<CircleChatPage> createState() => _CircleChatPageState();
}
class _CircleChatPageState extends State<CircleChatPage> {
  final composer = TextEditingController();
  Map<String, dynamic>? data;
  Timer? poll;
  @override
  void initState() { super.initState(); load(); poll = Timer.periodic(const Duration(seconds: 8), (_) => load()); }
  @override
  void dispose() { poll?.cancel(); composer.dispose(); super.dispose(); }
  Future<void> load() async {
    try {
      final value = await widget.backend.call('circles:live', {'circleId': widget.circle['_id']});
      await widget.backend.call('circles:markRead', {'circleId': widget.circle['_id']}, mutation: true);
      if (mounted) setState(() => data = Map<String, dynamic>.from(value));
    } catch (_) {}
  }
  Future<void> send() async {
    if (composer.text.trim().isEmpty) return;
    try { await widget.backend.call('circles:sendMessage', {'circleId': widget.circle['_id'], 'text': composer.text.trim(), 'kind': 'text'}, mutation: true); composer.clear(); await load(); }
    catch (e) { if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(errorText(e)))); }
  }
  @override
  Widget build(BuildContext context) {
    final messages = List<dynamic>.from(data?['messages'] ?? []);
    return Scaffold(appBar: AppBar(title: Text(widget.circle['name'] ?? 'Circle chat')), body: Column(children: [Expanded(child: messages.isEmpty ? const Center(child: Text('No Circle messages yet.')) : ListView(padding: const EdgeInsets.all(12), children: [for (final raw in messages) if (raw is Map) Align(alignment: raw['owner'] == widget.backend.uid ? Alignment.centerRight : Alignment.centerLeft, child: Card(child: Padding(padding: const EdgeInsets.all(12), child: Text(raw['text'] ?? ''))))])), SafeArea(top: false, child: Padding(padding: const EdgeInsets.all(8), child: Row(children: [Expanded(child: TextField(controller: composer, decoration: const InputDecoration(hintText: 'Message your Circle'))), IconButton.filled(onPressed: send, icon: const Icon(Icons.send))])))]));
  }
}
