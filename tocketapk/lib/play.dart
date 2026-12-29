import 'dart:async';
import 'dart:math';

import 'package:flutter/material.dart';

import 'backend.dart';
import 'ui.dart';
import 'play_beta.dart';
import 'wrapped_export.dart';

Map<String, dynamic> asMap(dynamic value) =>
    value is Map ? Map<String, dynamic>.from(value) : <String, dynamic>{};
List<dynamic> asList(dynamic value) => value is List ? value : <dynamic>[];
final _random = Random.secure();

class TicketsPlayPage extends StatefulWidget {
  final Backend backend;
  const TicketsPlayPage({super.key, required this.backend});
  @override
  State<TicketsPlayPage> createState() => _TicketsPlayPageState();
}

class _TicketsPlayPageState extends State<TicketsPlayPage> {
  late Future<List<dynamic>> events;
  bool busy = false;
  @override
  void initState() {
    super.initState();
    events = load();
  }

  Future<List<dynamic>> load() async => asList(
    asMap(await widget.backend.call('activityCentre:centre', {}))['events'],
  );
  Future<String?> chooseMode() => showModalBottomSheet<String>(
    context: context,
    showDragHandle: true,
    builder: (sheet) => SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(20, 8, 20, 24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'How do you want to experience this event?',
              style: Theme.of(sheet).textTheme.titleLarge
                  ?.copyWith(fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 12),
            ListTile(
              leading: const Icon(Icons.person_outline, color: blue),
              title: const Text('Play solo'),
              subtitle: const Text('Make your own experience.'),
              onTap: () => Navigator.pop(sheet, 'solo'),
            ),
            ListTile(
              leading: const Icon(Icons.groups_outlined, color: blue),
              title: const Text('Play with friends'),
              subtitle: const Text('Bring your people into the experience.'),
              onTap: () => Navigator.pop(sheet, 'friends'),
            ),
          ],
        ),
      ),
    ),
  );

  Future<void> open(dynamic event, {String? mode}) async {
    final selectedMode = mode ?? await chooseMode();
    if (selectedMode == null || !mounted) return;
    setState(() => busy = true);
    try {
      await widget.backend.call('eventExperience:startPlay', {
        'ticketId': event['ticketId'],
        'mode': selectedMode,
      }, mutation: true);
      final spaces = asList(
        await widget.backend.call('sharedExperience:mine', {}),
      );
      final existing = spaces
          .whereType<Map>()
          .where((space) => space['eventId'] == event['eventId'])
          .firstOrNull;
      final id = existing == null
          ? await widget.backend.call('sharedExperience:create', {
              'eventId': event['eventId'],
            }, mutation: true)
          : (existing['id'] ?? existing['_id']);
      if (!mounted) return;
      await Navigator.of(context).push(
        MaterialPageRoute<void>(
          builder: (_) => PlayBoard(
            backend: widget.backend,
            group: id as String,
            mode: selectedMode,
          ),
        ),
      );
    } catch (e) {
      if (mounted)
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(errorText(e))));
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => RefreshIndicator(
    onRefresh: () async {
      setState(() => events = load());
      await events;
    },
    child: FutureBuilder<List<dynamic>>(
      future: events,
      builder: (context, snap) {
        if (snap.connectionState == ConnectionState.waiting)
          return const Center(child: CircularProgressIndicator());
        if (snap.hasError)
          return Center(
            child: TextButton(
              onPressed: () => setState(() => events = load()),
              child: const Text('Retry loading Play'),
            ),
          );
        final seen = <String>{};
        final rows = (snap.data ?? [])
            .where((row) => seen.add((row['ticketId'] ?? '').toString()))
            .toList();
        final now = DateTime.now().millisecondsSinceEpoch;
        final upcoming = rows.where((e) => e['confirmedAt'] == null).toList();
        final active = rows
            .where(
              (e) =>
                  e['confirmedAt'] != null &&
                  (e['endAt'] is! num || (e['endAt'] as num).toInt() > now) &&
                  e['playStartedAt'] == null,
            )
            .toList();
        final inProgress = rows
            .where(
              (e) =>
                  e['confirmedAt'] != null &&
                  (e['endAt'] is! num || (e['endAt'] as num).toInt() > now) &&
                  e['playStartedAt'] != null,
            )
            .toList();
        final completed = rows
            .where(
              (e) =>
                  e['confirmedAt'] != null &&
                  e['endAt'] is num &&
                  (e['endAt'] as num).toInt() <= now,
            )
            .toList();
        Widget eventCard(dynamic event, String state) {
          final date =
              prettyDate(event['date']) +
              (event['time'] == null
                  ? ''
                  : ' · ' + prettyTime(event['time'], false));
          final ticketWasScanned =
              event['attendanceStatus'] == 'confirmed' &&
              event['confirmedAt'] == null;
          return Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Icon(
                        Icons.confirmation_number_outlined,
                        color: blue,
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              event['name'] ?? 'Event',
                              style: const TextStyle(
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                            const SizedBox(height: 3),
                            Text(
                              date,
                              style: TextStyle(color: mutedColor(context)),
                            ),
                            Text(
                              (event['venue'] ?? '').toString(),
                              style: TextStyle(color: mutedColor(context)),
                            ),
                          ],
                        ),
                      ),
                      Chip(
                        label: Text(state),
                        visualDensity: VisualDensity.compact,
                      ),
                    ],
                  ),
                  if (state == 'Upcoming') ...[
                    const SizedBox(height: 8),
                    Text(
                      ticketWasScanned
                          ? 'Your ticket was venue verified. Finish confirmation in Ticket details to unlock Play.'
                          : 'Your event is coming up. Check in when you arrive to unlock Play.',
                      style: TextStyle(color: mutedColor(context)),
                    ),
                  ],
                  if (state == 'Ready to play') ...[
                    const SizedBox(height: 10),
                    const Text('You’re checked in. Your experience is ready.'),
                    const SizedBox(height: 8),
                    FilledButton(
                      onPressed: busy ? null : () => open(event),
                      child: const Text('Start Playing'),
                    ),
                  ],
                  if (state == 'In progress') ...[
                    const SizedBox(height: 8),
                    Text(
                      'Your checklist and moments are saved.',
                      style: TextStyle(color: mutedColor(context)),
                    ),
                    const SizedBox(height: 8),
                    OutlinedButton(
                      onPressed: busy
                          ? null
                          : () => open(
                              event,
                              mode: event['playMode'] == 'friends'
                                  ? 'friends'
                                  : 'solo',
                            ),
                      child: const Text('Continue Playing'),
                    ),
                  ],
                  if (state == 'Completed') ...[
                    const SizedBox(height: 8),
                    Text(
                      'The event has ended. Your Tocket Wrapped will appear here when ready.',
                      style: TextStyle(color: mutedColor(context)),
                    ),
                    WrappedTicket(
                      backend: widget.backend,
                      ticketId: event['ticketId'].toString(),
                    ),
                  ],
                ],
              ),
            ),
          );
        }

        return ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.all(20),
          children: [
            Text(
              'Play',
              style: Theme.of(context).textTheme.headlineLarge
                  ?.copyWith(fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 6),
            Text(
              'A ticket gets you ready. Check in at the event to unlock your experience.',
              style: TextStyle(color: mutedColor(context)),
            ),
            const SizedBox(height: 24),
            if (rows.isEmpty)
              const Card(
                child: Padding(
                  padding: EdgeInsets.all(20),
                  child: Text(
                    'Linked event tickets will appear here. Attendance check-in unlocks Play when the event window opens.',
                  ),
                ),
              ),
            if (upcoming.isNotEmpty) ...[
              const Text(
                'Upcoming events',
                style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 8),
              for (final e in upcoming) eventCard(e, 'Upcoming'),
            ],
            if (active.isNotEmpty) ...[
              const SizedBox(height: 12),
              const Text(
                'Ready to play',
                style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 8),
              for (final e in active) eventCard(e, 'Ready to play'),
            ],
            if (inProgress.isNotEmpty) ...[
              const SizedBox(height: 12),
              const Text(
                'In progress',
                style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 8),
              for (final e in inProgress) eventCard(e, 'In progress'),
            ],
            if (completed.isNotEmpty) ...[
              const SizedBox(height: 12),
              const Text(
                'Completed',
                style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 8),
              for (final e in completed) eventCard(e, 'Completed'),
            ],
            const SizedBox(height: 20),
            PlayBetaPanel(
              backend: widget.backend,
              onOpen: (group, mode) async {
                await Navigator.of(context).push<void>(
                  MaterialPageRoute<void>(
                    builder: (_) => PlayBoard(
                      backend: widget.backend,
                      group: group,
                      mode: mode,
                    ),
                  ),
                );
              },
            ),
          ],
        );
      },
    ),
  );
}

class PlayBoard extends StatefulWidget {
  final Backend backend;
  final String group;
  final String mode;
  const PlayBoard({
    super.key,
    required this.backend,
    required this.group,
    this.mode = 'friends',
  });
  @override
  State<PlayBoard> createState() => _PlayBoardState();
}

class _PlayBoardState extends State<PlayBoard> {
  Map<String, dynamic>? data;
  String error = '', response = '', mediaId = '', selected = '';
  final Map<String, String> responseDrafts = {};
  final Map<String, String> mediaDrafts = {};
  bool busy = false, shared = false;
  int section = 0;
  final Map<String, Future<dynamic>> media = {};
  Backend get api => widget.backend;
  @override
  void initState() {
    super.initState();
    initialLoad();
  }

  Future<void> initialLoad() async {
    try {
      await refresh();
    } catch (e) {
      if (mounted) setState(() => error = errorText(e));
    }
  }

  Future<void> refresh() async {
    final result = await api.call('sharedExperience:view', {
      'id': widget.group,
    });
    if (mounted) setState(() => data = asMap(result));
  }

  Future<void> run(Future<void> Function() action) async {
    if (busy) return;
    setState(() {
      busy = true;
      error = '';
    });
    try {
      await action();
      await refresh();
    } catch (e) {
      if (mounted) setState(() => error = errorText(e));
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> pick(dynamic challenge, {bool closeNavigation = false}) =>
      run(() async {
        final id = challenge['revealed'] == true
            ? challenge['id']
            : await api.call('sharedExperience:reveal', {
                'id': widget.group,
                'number': challenge['number'],
              }, mutation: true);
        if (mounted)
          setState(() {
            selected = id;
            response = responseDrafts[id] ?? '';
            mediaId = mediaDrafts[id] ?? '';
            if (closeNavigation) selected = id;
          });
      });
  Future<void> upload({String? challenge}) => run(() async {
    final id = await api.uploadPlayMedia(
      widget.group,
      shared ? 'group' : 'private',
      challenge: challenge,
    );
    if (mounted && id.isNotEmpty)
      setState(() {
        mediaId = id;
        if (challenge != null) mediaDrafts[challenge] = id;
      });
  });

  String savedMediaFor(dynamic challenge) {
    if (challenge == null) return '';
    final method = challenge['method'];
    if (method != 'photo' && method != 'video') return '';
    for (final item in asList(data?['media']).reversed) {
      if (item['mine'] == true &&
          item['challengeId'] == challenge['id'] &&
          (item['mime'] ?? '').toString().startsWith(
            method == 'photo' ? 'image/' : 'video/',
          )) {
        return item['id'].toString();
      }
    }
    return '';
  }

  Future<void> complete() => run(() async {
    await api.call('sharedExperience:progress', {
      'id': widget.group,
      'challengeId': selected,
      'complete': true,
      if (response.trim().isNotEmpty) 'response': response.trim(),
      if (mediaId.isNotEmpty) 'mediaId': mediaId,
    }, mutation: true);
    if (mounted)
      setState(() {
        selected = '';
        response = '';
        mediaId = '';
      });
  });
  Future<void> invite() => run(() async {
    final token = List.generate(
      32,
      (_) => _random.nextInt(16).toRadixString(16),
    ).join();
    await api.call('sharedExperience:invite', {
      'id': widget.group,
      'token': token,
    }, mutation: true);
    await Backend.channel.invokeMethod(
      'shareText',
      'Join my Tocket event: https://tocket.vercel.app/i/' + token,
    );
  });
  Widget visibility() => SwitchListTile(
    contentPadding: EdgeInsets.zero,
    title: const Text('Share with group'),
    subtitle: Text(
      shared ? 'Group members can view this' : 'Only you can view this',
    ),
    value: shared,
    onChanged: (v) => setState(() => shared = v),
  );
  bool isComplete(dynamic c) => asList(data?['progress']).any(
    (p) =>
        p['challengeId'] == c['id'] &&
        p['mine'] == true &&
        p['completedAt'] != null,
  );

  Future<void> openChallenge(dynamic initial) async {
    if (initial['revealed'] != true && initial['locked'] == true) return;
    final challengeId = initial['revealed'] == true
        ? initial['id']
        : await api.call('sharedExperience:reveal', {
            'id': widget.group,
            'number': initial['number'],
          }, mutation: true);
    if (!mounted) return;
    response = responseDrafts[challengeId.toString()] ?? '';
    mediaId = mediaDrafts[challengeId.toString()] ?? '';
    setState(() => selected = challengeId.toString());
    await showDialog<void>(
      context: context,
      builder: (dialog) => StatefulBuilder(
        builder: (context, update) {
          final board = asList(data?['board']);
          final current = board.where((c) => c['id'] == selected).firstOrNull;
          if (current == null) return const SizedBox.shrink();
          final available = board
              .where((c) => c['locked'] != true || c['revealed'] == true)
              .toList();
          final index = available.indexWhere((c) => c['id'] == selected);
          Future<void> go(dynamic c) async {
            await pick(c);
            if (context.mounted) update(() {});
          }

          final eligible = available
              .where((c) => !isComplete(c) && c['id'] != selected)
              .toList();
          return AlertDialog(
            title: Text('Challenge #${current['number']}'),
            content: SizedBox(
              width: 420,
              child: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      isComplete(current)
                          ? 'Completed'
                          : current['category'].toString(),
                      style: const TextStyle(
                        color: blue,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      current['prompt'] ?? '',
                      style: Theme.of(context).textTheme.titleLarge,
                    ),
                    if (current['method'] == 'text' &&
                        !isComplete(current)) ...[
                      const SizedBox(height: 12),
                      TextFormField(
                        key: ValueKey(selected),
                        initialValue: response,
                        maxLines: 3,
                        maxLength: 2000,
                        onChanged: (v) {
                          response = v;
                          responseDrafts[selected] = v;
                          update(() {});
                        },
                        decoration: const InputDecoration(
                          labelText: 'Your response',
                        ),
                      ),
                    ],
                    if ((current['method'] == 'photo' ||
                            current['method'] == 'video') &&
                        !isComplete(current)) ...[
                      visibility(),
                      OutlinedButton(
                        onPressed: busy
                            ? null
                            : () async {
                                await upload(challenge: selected);
                                if (context.mounted) update(() {});
                              },
                        child: Text(
                          mediaId.isEmpty
                              ? 'Choose and upload media'
                              : 'Media uploaded',
                        ),
                      ),
                    ],
                    if (error.isNotEmpty)
                      Text(error, style: const TextStyle(color: Colors.red)),
                    if (!isComplete(current))
                      FilledButton(
                        onPressed:
                            busy ||
                                (current['method'] == 'text' &&
                                    response.trim().isEmpty) ||
                                ((current['method'] == 'photo' ||
                                        current['method'] == 'video') &&
                                    mediaId.isEmpty &&
                                    savedMediaFor(current).isEmpty)
                            ? null
                            : () async {
                                if (mediaId.isEmpty)
                                  mediaId = savedMediaFor(current);
                                try {
                                  await api.call('sharedExperience:progress', {
                                    'id': widget.group,
                                    'challengeId': selected,
                                    'complete': true,
                                    if (response.trim().isNotEmpty)
                                      'response': response.trim(),
                                    if (mediaId.isNotEmpty) 'mediaId': mediaId,
                                  }, mutation: true);
                                  await refresh();
                                  responseDrafts.remove(selected);
                                  mediaDrafts.remove(selected);
                                  if (!context.mounted) return;
                                  update(() {});
                                } catch (e) {
                                  if (context.mounted)
                                    setState(() => error = errorText(e));
                                  update(() {});
                                }
                              },
                        child: const Text('Mark complete'),
                      ),
                  ],
                ),
              ),
            ),
            actions: [
              TextButton(
                onPressed: busy || index <= 0
                    ? null
                    : () => go(available[index - 1]),
                child: const Text('Previous'),
              ),
              TextButton(
                onPressed: busy || index < 0 || index >= available.length - 1
                    ? null
                    : () => go(available[index + 1]),
                child: const Text('Next challenge'),
              ),
              TextButton(
                onPressed: busy || eligible.isEmpty
                    ? null
                    : () => go(eligible[_random.nextInt(eligible.length)]),
                child: const Text('Surprise me'),
              ),
              TextButton(
                onPressed: () => Navigator.pop(dialog),
                child: const Text('Close'),
              ),
            ],
          );
        },
      ),
    );
  }

  void openResults() {
    showTocketPanel<void>(
      context,
      (panel) => StatefulBuilder(
        builder: (context, update) => SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(20, 8, 20, 24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              const TocketHeader(
                title: 'Activity results',
                subtitle: 'Your saved event Moments and progress.',
              ),
              visibility(),
              FilledButton.icon(
                onPressed: busy
                    ? null
                    : () async {
                        await upload();
                        if (context.mounted) update(() {});
                      },
                icon: const Icon(Icons.add_a_photo_outlined),
                label: const Text('Upload moment'),
              ),
              const SizedBox(height: 12),
              if (asList(data?['media']).isEmpty)
                const Text('No Moments saved yet.'),
              for (final m in asList(data?['media'])) memoryCard(m),
              if (data?['wrappedReady'] == true)
                WrappedTicket(
                  backend: api,
                  ticketId: data?['event']?['beta'] == true
                      ? 'beta:${widget.group}'
                      : (data?['ticketId'] ?? '').toString(),
                ),
            ],
          ),
        ),
      ),
    );
  }

  Widget memoryCard(dynamic m) {
    final id = m['storageId'].toString();
    final mime = (m['mime'] ?? '').toString();
    return Card(
      child: ListTile(
        leading: Icon(
          mime.startsWith('video/')
              ? Icons.videocam_outlined
              : Icons.image_outlined,
        ),
        title: Text(
          (m['caption'] ?? '').toString().isEmpty
              ? 'Event memory'
              : m['caption'],
        ),
        subtitle: Text(
          m['visibility'] == 'private' ? 'Only you' : 'Group memory',
        ),
        onTap: () => run(() async {
          final bytes = await media.putIfAbsent(id, () => api.playMedia(id));
          if (!mounted) return;
          if (mime.startsWith('video/')) {
            await Backend.channel.invokeMethod('playVideo', bytes);
          } else {
            await showDialog<void>(
              context: context,
              builder: (c) => Dialog(
                child: SingleChildScrollView(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Image.memory(bytes, fit: BoxFit.contain),
                      TextButton(
                        onPressed: () => Navigator.pop(c),
                        child: const Text('Close'),
                      ),
                    ],
                  ),
                ),
              ),
            );
          }
        }),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final d = data;
    final board = asList(d?['board']);
    return Scaffold(
      appBar: AppBar(title: Text(d?['event']?['name'] ?? 'Play')),
      body: d == null
          ? Center(
              child: error.isEmpty
                  ? const CircularProgressIndicator()
                  : TextButton(
                      onPressed: () {
                        setState(() => error = '');
                        initialLoad();
                      },
                      child: Text('Retry · ' + error),
                    ),
            )
          : ListView(
              padding: const EdgeInsets.all(18),
              children: [
                Text(
                  widget.mode == 'solo' ? 'Play solo' : 'Play with friends',
                  style: Theme.of(context).textTheme.headlineSmall
                      ?.copyWith(fontWeight: FontWeight.bold),
                ),
                Text(
                  (d['stage'] ?? '').toString(),
                  style: TextStyle(color: mutedColor(context)),
                ),
                Wrap(
                  spacing: 8,
                  children: [
                    if (widget.mode == 'friends')
                      OutlinedButton.icon(
                        onPressed: busy ? null : invite,
                        icon: const Icon(Icons.person_add_outlined),
                        label: const Text('Invite friends'),
                      ),
                    if (d['admitted'] == true && d['confirmed'] != true)
                      FilledButton(
                        onPressed: busy
                            ? null
                            : () => run(() async {
                                await api.call('eventExperience:confirm', {
                                  'eventId': d['event']['id'],
                                  'publish': false,
                                  'visible': false,
                                }, mutation: true);
                              }),
                        child: const Text('Confirm attendance'),
                      ),
                  ],
                ),
                const SizedBox(height: 16),
                SegmentedButton<int>(
                  segments: const [
                    ButtonSegment(value: 0, label: Text('Challenges')),
                    ButtonSegment(value: 1, label: Text('Moments')),
                  ],
                  selected: {section},
                  onSelectionChanged: (s) => setState(() => section = s.first),
                ),
                const SizedBox(height: 18),
                if (error.isNotEmpty)
                  Text(error, style: const TextStyle(color: Colors.red)),
                if (busy) const LinearProgressIndicator(),
                if (section == 0) ...[
                  GridView.count(
                    shrinkWrap: true,
                    physics: const NeverScrollableScrollPhysics(),
                    crossAxisCount: 5,
                    mainAxisSpacing: 7,
                    crossAxisSpacing: 7,
                    children: [
                      for (final c in board)
                        FilledButton.tonal(
                          onPressed:
                              busy ||
                                  (c['locked'] == true && c['revealed'] != true)
                              ? null
                              : () => openChallenge(c),
                          style: FilledButton.styleFrom(
                            padding: EdgeInsets.zero,
                          ),
                          child: Text(c['number'].toString()),
                        ),
                    ],
                  ),
                  if (d['wrappedReady'] == true ||
                      asList(d['media']).isNotEmpty ||
                      asList(d['progress']).any(
                        (p) => p['mine'] == true && p['completedAt'] != null,
                      ))
                    Align(
                      alignment: Alignment.centerLeft,
                      child: OutlinedButton(
                        onPressed: openResults,
                        child: const Text('View activity results'),
                      ),
                    ),
                ] else ...[
                  visibility(),
                  FilledButton.icon(
                    onPressed: busy ? null : () => upload(),
                    icon: const Icon(Icons.add_a_photo_outlined),
                    label: const Text('Upload moment'),
                  ),
                  for (final m in asList(d['media'])) memoryCard(m),
                ],
              ],
            ),
    );
  }
}

class WrappedTicket extends StatefulWidget {
  final Backend backend;
  final String ticketId;
  const WrappedTicket({
    super.key,
    required this.backend,
    required this.ticketId,
  });
  @override
  State<WrappedTicket> createState() => _WrappedTicketState();
}

class WrappedDestination extends StatefulWidget {
  final Backend backend;
  final String ticketId;
  const WrappedDestination({
    super.key,
    required this.backend,
    required this.ticketId,
  });
  @override
  State<WrappedDestination> createState() => _WrappedDestinationState();
}

class _WrappedDestinationState extends State<WrappedDestination> {
  Map<String, dynamic> story = {};
  String error = '';
  Timer? timer;
  @override
  void initState() {
    super.initState();
    load();
  }

  Future<void> load() async {
    try {
      final result = asMap(
        await widget.backend.call('wrapped:forTicket', {
          'ticketId': widget.ticketId,
        }),
      );
      if (!mounted) return;
      setState(() {
        story = result;
        error = '';
      });
      if (result['state'] == 'processing') {
        await widget.backend.call('wrapped:ensure', {
          'ticketId': widget.ticketId,
        }, mutation: true);
        timer?.cancel();
        if (mounted) timer = Timer(const Duration(seconds: 20), load);
      }
    } catch (e) {
      if (mounted) setState(() => error = errorText(e));
    }
  }

  @override
  void dispose() {
    timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (story['state'] == 'ready')
      return WrappedStory(
        backend: widget.backend,
        ticketId: widget.ticketId,
        story: story,
      );
    return Scaffold(
      appBar: AppBar(title: const Text('Tocket Wrapped')),
      body: Center(
        child: story.isEmpty && error.isEmpty
            ? const CircularProgressIndicator()
            : TextButton(
                onPressed: () async {
                  if (story['state'] == 'failed') {
                    try {
                      await widget.backend.call('wrapped:ensure', {
                        'ticketId': widget.ticketId,
                      }, mutation: true);
                    } catch (e) {
                      if (mounted) setState(() => error = errorText(e));
                      return;
                    }
                  }
                  await load();
                },
                child: Text(
                  error.isNotEmpty
                      ? 'Retry · ' + error
                      : story['state'] == 'processing'
                      ? 'Preparing Wrapped… Refresh'
                      : story['state'] == 'failed'
                      ? 'Retry generation'
                      : 'Wrapped unavailable · Retry',
                ),
              ),
      ),
    );
  }
}

class _WrappedTicketState extends State<WrappedTicket> {
  Map<String, dynamic> story = {};
  bool failed = false;
  Timer? timer;
  @override
  void initState() {
    super.initState();
    load();
  }

  Future<void> load() async {
    try {
      final s = asMap(
        await widget.backend.call('wrapped:forTicket', {
          'ticketId': widget.ticketId,
        }),
      );
      if (!mounted) return;
      setState(() {
        story = s;
        failed = false;
      });
      if (s['state'] == 'processing') {
        await widget.backend.call('wrapped:ensure', {
          'ticketId': widget.ticketId,
        }, mutation: true);
        timer?.cancel();
        if (mounted) timer = Timer(const Duration(seconds: 20), load);
      }
    } catch (_) {
      if (mounted) setState(() => failed = true);
    }
  }

  @override
  void dispose() {
    timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (failed)
      return TextButton(onPressed: load, child: const Text('Retry Wrapped'));
    if (story['state'] == 'processing')
      return const Text('Preparing your Tocket Wrapped…');
    if (story['state'] == 'failed')
      return TextButton(
        onPressed: () async {
          await widget.backend.call('wrapped:ensure', {
            'ticketId': widget.ticketId,
          }, mutation: true);
          await load();
        },
        child: const Text('Retry Wrapped generation'),
      );
    if (story['state'] != 'ready') return const SizedBox.shrink();
    return FilledButton(
      onPressed: () => Navigator.of(context).push(
        MaterialPageRoute<void>(
          builder: (_) => WrappedStory(
            backend: widget.backend,
            ticketId: widget.ticketId,
            story: story,
          ),
        ),
      ),
      child: const Text('Open Tocket Wrapped'),
    );
  }
}

class WrappedStory extends StatefulWidget {
  final Backend backend;
  final String ticketId;
  final Map<String, dynamic> story;
  const WrappedStory({
    super.key,
    required this.backend,
    required this.ticketId,
    required this.story,
  });
  @override
  State<WrappedStory> createState() => _WrappedStoryState();
}

class _WrappedStoryState extends State<WrappedStory> {
  final controller = PageController();
  int page = 0;
  late List<Map<String, dynamic>> slides;
  @override
  void initState() {
    super.initState();
    final s = widget.story;
    final activities = asList(s['activities']);
    final memories = asList(s['memories']);
    final cmp = asMap(s['comparison']);
    final rank = asMap(cmp['personal']);
    final crew = asMap(cmp['crew']);
    final highlight = memories
        .where((m) => m['key'] == s['highlight'])
        .firstOrNull;
    slides = [
      {
        'title': 'YOUR NIGHT. YOUR STORY.',
        'lines': [s['name'], prettyDate(s['date'])],
      },
      {
        'title': 'YOUR EVENT IN NUMBERS',
        'lines': [
          activities.length.toString() + ' activities completed',
          memories.length.toString() + ' memories captured',
          asList(s['achievements']).length.toString() + ' achievements',
        ],
      },
      {
        'title': 'YOUR TOCKET PLAY',
        'lines': activities.isEmpty
            ? ['No completed activities recorded.']
            : [for (final a in activities) a['label']],
      },
      {
        'title': 'YOUR MOMENTS',
        'lines': [memories.length.toString() + ' memories'],
        'memory': highlight,
      },
      {
        'title': 'YOU VS THE CROWD',
        'lines': rank.isEmpty
            ? [
                'You’re building your event story. More crowd stats will appear as more attendees participate.',
              ]
            : [
                'TOP ' + rank['top'].toString() + '%',
                rank['average'].toString() +
                    ' average activities · ' +
                    rank['participants'].toString() +
                    ' participants',
              ],
      },
      if (crew.isNotEmpty)
        {
          'title': 'YOUR CREW VS THE CROWD',
          'lines': [
            crew['activities'].toString() + ' crew activities',
            crew['shared'].toString() + ' shared memories',
            if (crew['ranking'] != null)
              'TOP ' + crew['ranking']['top'].toString() + '%',
          ],
        },
      {
        'title': 'YOUR HIGHLIGHT',
        'lines': [
          highlight == null
              ? 'No accessible highlight yet.'
              : s['selectedHighlight'] == true
              ? 'Your selected highlight'
              : 'Suggested highlight',
        ],
        'memory': highlight,
      },
      {
        'title': 'YOUR ACHIEVEMENTS',
        'lines': asList(s['achievements']).isEmpty
            ? ['No achievements earned yet.']
            : asList(s['achievements']),
      },
      {
        'title': (s['personality'] ?? 'Your story').toString().toUpperCase(),
        'lines': ['Based on your event participation.'],
      },
      {
        'title': 'THAT WAS YOUR NIGHT.',
        'lines': [
          s['name'],
          activities.length.toString() +
              ' activities · ' +
              memories.length.toString() +
              ' memories',
          'Your memories. Your moments. Your story.',
        ],
      },
    ];
  }

  @override
  void dispose() {
    controller.dispose();
    super.dispose();
  }

  void go(int n) {
    controller.animateToPage(
      n,
      duration: const Duration(milliseconds: 250),
      curve: Curves.easeOut,
    );
  }

  Future<void> share(bool full) async {
    // Captions, media and crew details stay private in the shared text.
    final chosen = full ? slides : [slides[page]];
    final text = [
      'Tocket Wrapped · ' + widget.story['name'].toString(),
      for (final s in chosen)
        if (s['title'] != 'YOUR CREW VS THE CROWD' &&
            s['title'] != 'YOUR HIGHLIGHT' &&
            s['title'] != 'YOUR MOMENTS')
          s['title'].toString() + '\n' + asList(s['lines']).join('\n'),
    ].join('\n\n');
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: const Text('Share preview'),
        content: SingleChildScrollView(child: Text(text)),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(c, false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(c, true),
            child: const Text('Share'),
          ),
        ],
      ),
    );
    if (ok == true) await Backend.channel.invokeMethod('shareText', text);
  }

  Future<void> openMemory(dynamic m) async {
    try {
      final bytes = await widget.backend.playMedia(
        m['storageId'],
        event: m['source'] == 'event',
      );
      if (!mounted) return;
      if ((m['mime'] ?? '').toString().startsWith('video/')) {
        await Backend.channel.invokeMethod('playVideo', bytes);
      } else {
        await showDialog<void>(
          context: context,
          builder: (c) => Dialog(
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Image.memory(bytes),
                  Text((m['caption'] ?? '').toString()),
                  TextButton(
                    onPressed: () => Navigator.pop(c),
                    child: const Text('Close'),
                  ),
                ],
              ),
            ),
          ),
        );
      }
    } catch (e) {
      if (mounted)
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(errorText(e))));
    }
  }

  @override
  Widget build(BuildContext context) {
    const colors = [
      Color(0xffef534d),
      Color(0xffa13ad1),
      Color(0xffe54677),
      Color(0xffdb6834),
      Color(0xff7429d6),
    ];
    return Scaffold(
      body: Container(
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [colors[page % colors.length], const Color(0xff241044)],
          ),
        ),
        child: SafeArea(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 20,
                  vertical: 10,
                ),
                child: Row(
                  children: [
                    for (var i = 0; i < slides.length; i++)
                      Expanded(
                        child: Container(
                          height: 4,
                          margin: const EdgeInsets.symmetric(horizontal: 2),
                          decoration: BoxDecoration(
                            color: i <= page ? Colors.white : Colors.white38,
                            borderRadius: BorderRadius.circular(8),
                          ),
                        ),
                      ),
                  ],
                ),
              ),
              Row(
                children: [
                  const SizedBox(width: 20),
                  const Expanded(
                    child: Text(
                      'TOCKET WRAPPED',
                      style: TextStyle(
                        color: Colors.white,
                        fontWeight: FontWeight.bold,
                        letterSpacing: 3,
                      ),
                    ),
                  ),
                  IconButton(
                    color: Colors.white,
                    onPressed: () => Navigator.pop(context),
                    icon: const Icon(Icons.close),
                    tooltip: 'Close Wrapped',
                  ),
                ],
              ),
              Expanded(
                child: PageView.builder(
                  controller: controller,
                  itemCount: slides.length,
                  onPageChanged: (i) => setState(() => page = i),
                  itemBuilder: (c, i) {
                    final s = slides[i];
                    final memory = s['memory'];
                    return SingleChildScrollView(
                      padding: const EdgeInsets.all(24),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const SizedBox(height: 36),
                          Text(
                            s['title'],
                            style: const TextStyle(
                              color: Colors.white,
                              fontSize: 38,
                              height: 1,
                              fontWeight: FontWeight.w900,
                            ),
                          ),
                          const SizedBox(height: 22),
                          for (final line in asList(s['lines']))
                            Padding(
                              padding: const EdgeInsets.only(bottom: 10),
                              child: Text(
                                line.toString(),
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontSize: 19,
                                ),
                              ),
                            ),
                          if (memory != null)
                            OutlinedButton.icon(
                              style: OutlinedButton.styleFrom(
                                foregroundColor: Colors.white,
                              ),
                              onPressed: () => openMemory(memory),
                              icon: const Icon(Icons.image_outlined),
                              label: const Text('View my memory'),
                            ),
                          if (s['title'] == 'YOUR HIGHLIGHT' && memory != null)
                            TextButton(
                              style: TextButton.styleFrom(
                                foregroundColor: Colors.white,
                              ),
                              onPressed: () async {
                                try {
                                  await widget.backend.call(
                                    'wrapped:setHighlight',
                                    {
                                      'ticketId': widget.ticketId,
                                      'key': memory['key'],
                                    },
                                    mutation: true,
                                  );
                                  if (c.mounted)
                                    ScaffoldMessenger.of(c).showSnackBar(
                                      const SnackBar(
                                        content: Text('Highlight saved.'),
                                      ),
                                    );
                                } catch (e) {
                                  if (c.mounted)
                                    ScaffoldMessenger.of(c).showSnackBar(
                                      SnackBar(content: Text(errorText(e))),
                                    );
                                }
                              },
                              child: const Text('Set as favourite'),
                            ),
                        ],
                      ),
                    );
                  },
                ),
              ),
              Padding(
                padding: const EdgeInsets.all(16),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    IconButton(
                      color: Colors.white,
                      onPressed: page == 0 ? null : () => go(page - 1),
                      icon: const Icon(Icons.chevron_left),
                    ),
                    TextButton.icon(
                      style: TextButton.styleFrom(
                        foregroundColor: Colors.white,
                      ),
                      onPressed: () => share(false),
                      icon: const Icon(Icons.share),
                      label: const Text('Share'),
                    ),
                    IconButton(
                      color: Colors.white,
                      onPressed: () =>
                          go(page == slides.length - 1 ? 0 : page + 1),
                      icon: Icon(
                        page == slides.length - 1
                            ? Icons.replay
                            : Icons.chevron_right,
                      ),
                      tooltip: page == slides.length - 1 ? 'Replay' : 'Next',
                    ),
                  ],
                ),
              ),
              TextButton(
                style: TextButton.styleFrom(foregroundColor: Colors.white),
                onPressed: () => share(true),
                child: const Text('Share full recap'),
              ),
              TextButton(
                style: TextButton.styleFrom(foregroundColor: Colors.white),
                onPressed: () async {
                  final slide = slides[page];
                  final lines = slide['memory'] != null
                      ? [widget.story['name'].toString(), 'Your event moment']
                      : asList(slide['lines'])
                            .map((e) => e.toString())
                            .toList();
                  try {
                    await showWrappedExport(
                      context,
                      slide['title'].toString(),
                      lines,
                      widget.story['beta'] == true,
                    );
                  } catch (_) {
                    if (context.mounted)
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(
                          content: Text('Could not generate image.'),
                        ),
                      );
                  }
                },
                child: const Text('Download / share image'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
