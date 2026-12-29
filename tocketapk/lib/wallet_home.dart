import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter/material.dart';

import 'add_ticket.dart';
import 'backend.dart';
import 'ui.dart';
import 'play.dart';
import 'chat.dart';

class WalletHome extends StatefulWidget {
  final Backend backend;
  final VoidCallback onLogout;
  final ThemeMode mode;
  final ValueChanged<ThemeMode> onTheme;
  final bool use24;
  final ValueChanged<bool> onTime;
  const WalletHome({
    super.key,
    required this.backend,
    required this.onLogout,
    required this.mode,
    required this.onTheme,
    required this.use24,
    required this.onTime,
  });
  @override
  State<WalletHome> createState() => _WalletHomeState();
}

class _WalletHomeState extends State<WalletHome> with WidgetsBindingObserver {
  Backend get api => widget.backend;
  int tab = 0;
  bool loading = true, admin = false, notifications = false;
  String error = '', walletSearch = '', historySearch = '', year = 'All years';
  String? avatar;
  List<dynamic> tickets = [], notices = [], activities = [];
  String inboxCategory = 'All', inboxReadFilter = 'All';
  bool inboxSettingsOpen = false;
  Map<String, dynamic> inboxPrefs = {
    'ticketNotifications': true,
    'dayBefore': true,
    'eventDay': true,
    'likesComments': true,
    'socialInteractions': true,
    'announcements': true,
    'pushNotifications': true,
  };
  Map<String, dynamic> access = {}, dashboard = {};
  final Map<String, Future<Uint8List?>> images = {};
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    Backend.channel.setMethodCallHandler((call) async {
      if (call.method == 'openInbox' && mounted) setState(() => tab = 3);
      return null;
    });
    load();
    Backend.channel
        .invokeMethod<bool>('takeOpenInbox')
        .then((open) {
          if (open == true && mounted) setState(() => tab = 3);
        })
        .catchError((Object _) => null);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    Backend.channel.setMethodCallHandler(null);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed && mounted) {
      load();
    }
  }

  Future<dynamic> optional(Future<dynamic> f, [dynamic fallback]) async {
    try {
      return await f;
    } catch (_) {
      return fallback;
    }
  }

  Future<void> load() async {
    try {
      final results = await Future.wait([
        api.call('wallet:list', {}),
        optional(api.call('notifications:list', {}), <dynamic>[]),
        optional(api.call('activityCentre:inbox', {}), <dynamic>[]),
        optional(
          api.call('notifications:getPreferences', {}),
          <String, dynamic>{},
        ),
        optional(api.call('admin:access', {}), <String, dynamic>{}),
        optional(api.call('avatars:get', {})),
        optional(api.profileInfo()),
        optional(
          Backend.channel.invokeMethod<bool>('notificationStatus'),
          false,
        ),
      ]);
      if (!mounted) return;
      final profile = results[6];
      if (profile is Map &&
          profile['displayName'] is String &&
          (profile['displayName'] as String).isNotEmpty) {
        api.name = profile['displayName'];
      }
      setState(() {
        tickets = List<dynamic>.from(results[0]?['tickets'] ?? []);
        notices = List<dynamic>.from(results[1] ?? []);
        activities = List<dynamic>.from(results[2] ?? []);
        inboxPrefs = {
          ...inboxPrefs,
          ...Map<String, dynamic>.from(results[3] ?? {}),
        };
        access = Map<String, dynamic>.from(results[4] ?? {});
        avatar = results[5] as String?;
        notifications = results[7] == true;
        admin = access['isSuperAdmin'] == true;
        loading = false;
        error = '';
      });
      if (notifications) await syncReminders();
    } catch (e) {
      if (mounted)
        setState(() {
          loading = false;
          error = errorText(e);
        });
    }
  }

  Future<void> syncReminders() async {
    final now = DateTime.now();
    final rows = <Map<String, dynamic>>[];
    for (final t in tickets) {
      if (t['attended'] == true || t['isSample'] == true) continue;
      final d = ticketDate(t['eventDate']);
      if (d == null) continue;
      final match = RegExp(
        r'^(\d{1,2}):(\d{2})\s*(AM|PM)?$',
        caseSensitive: false,
      ).firstMatch((t['eventTime'] ?? '').toString().trim());
      if (match == null) continue;
      var hour = int.parse(match.group(1)!);
      final minute = int.parse(match.group(2)!);
      final period = match.group(3)?.toUpperCase();
      if (period != null) hour = hour % 12 + (period == 'PM' ? 12 : 0);
      if (hour > 23 || minute > 59) continue;
      final start = DateTime(d.year, d.month, d.day, hour, minute);
      final midnight = DateTime(d.year, d.month, d.day);
      var morning = DateTime(d.year, d.month, d.day, 9);
      final hourBefore = start.subtract(const Duration(hours: 1));
      if (morning.isAfter(hourBefore))
        morning = hourBefore.isBefore(midnight) ? midnight : hourBefore;
      final slots = [
        (
          'threeDays',
          start.subtract(const Duration(hours: 72)),
          'Your event is in 3 days',
        ),
        (
          'dayBefore',
          start.subtract(const Duration(hours: 24)),
          'Your event is in 1 day',
        ),
        ('eventDayMorning', morning, 'Your event is today'),
        ('eventDay', start, 'Your event is starting'),
      ];
      for (final slot in slots) {
        final expires = slot.$1 == 'eventDay'
            ? start.add(const Duration(minutes: 15))
            : slot.$1 == 'eventDayMorning'
            ? start
            : slot.$2.add(const Duration(hours: 1));
        if (!now.isBefore(expires)) continue;
        rows.add({
          'key': '${t['id']}|${dateString(d)}|${slot.$1}',
          'due': slot.$2.millisecondsSinceEpoch,
          'expires': expires.millisecondsSinceEpoch,
          'title': slot.$3,
          'body':
              (t['eventName'] ?? 'Your event').toString() +
              (t['venue'] == null || t['venue'] == ''
                  ? ''
                  : ' · ' + t['venue'].toString()),
        });
      }
    }
    await Backend.channel.invokeMethod('syncReminders', jsonEncode(rows));
  }

  void message(String text) {
    if (mounted)
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(text)));
  }

  Future<void> run(Future<void> Function() action) async {
    try {
      await action();
    } catch (e) {
      message(errorText(e));
    }
  }

  Future<void> toggleNotifications(bool value) => run(() async {
    if (value) {
      final allowed =
          await Backend.channel.invokeMethod<bool>('requestNotifications') ??
          false;
      if (!allowed) {
        message(
          'Allow notifications in Android settings to receive reminders.',
        );
        return;
      }
      await syncReminders();
    } else {
      await Backend.channel.invokeMethod('disableNotifications');
    }
    if (mounted) setState(() => notifications = value);
    message(
      value ? 'Device reminders enabled.' : 'Device reminders turned off.',
    );
  });
  Future<void> logout() => run(() async {
    await Backend.channel.invokeMethod('clearReminders');
    await api.signOut();
    widget.onLogout();
  });
  Future<void> verify() => run(() async {
    await api.verifyEmail();
    message('Verification email sent. Sign in again after verifying.');
  });
  Future<void> openAdmin() => run(() async {
    await api.call('admin:enter', {}, mutation: true);
    final d = await api.call('admin:dashboard', {});
    if (mounted)
      setState(() {
        dashboard = Map<String, dynamic>.from(d);
        tab = 6;
      });
  });
  Future<void> addTicket() async {
    final saved = await Navigator.of(context)
        .push<bool>(MaterialPageRoute(builder: (_) => AddTicket(backend: api)));
    if (saved == true) await load();
  }

  Future<void> attended(Map<String, dynamic> t) => run(() async {
    final update = Map<String, dynamic>.from(t)
      ..['attended'] = t['attended'] != true
      ..['updatedAt'] = DateTime.now().toUtc().toIso8601String();
    await api.call('wallet:save', {
      'subject': api.uid,
      'details': update,
      'importing': false,
    }, mutation: true);
    await load();
  });
  Future<void> remove(Map<String, dynamic> t) => run(() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: const Text('Remove ticket?'),
        content: Text(t['eventName'] ?? 'Ticket'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(c, false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(c, true),
            child: const Text('Remove'),
          ),
        ],
      ),
    );
    if (ok != true) return;
    await api.call('wallet:remove', {
      'subject': api.uid,
      'ticketId': t['id'],
    }, mutation: true);
    if (mounted) Navigator.of(context).pop();
    await load();
  });
  Future<void> showFile(Map<String, dynamic> t) => run(() async {
    final file = t['originalFile'];
    if (file == null || file['storageId'] == null) return;
    final bytes = await api.fileBytes(file['storageId']);
    if (!mounted) return;
    if (file['mimeType'].toString() == 'application/pdf') {
      await Backend.channel.invokeMethod('openTicketFile', {
        'bytes': bytes,
        'name': file['name'] ?? 'tocket-ticket.pdf',
        'mimeType': 'application/pdf',
      });
      return;
    }
    await showDialog<void>(
      context: context,
      builder: (c) => Dialog(
        insetPadding: const EdgeInsets.all(16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Padding(
              padding: const EdgeInsets.all(14),
              child: Row(
                children: [
                  Expanded(
                    child: Text(
                      file['name'] ?? 'Original ticket',
                      style: const TextStyle(fontWeight: FontWeight.w700),
                    ),
                  ),
                  IconButton(
                    onPressed: () => Navigator.pop(c),
                    icon: const Icon(Icons.close),
                  ),
                ],
              ),
            ),
            Flexible(
              child: InteractiveViewer(
                child: Image.memory(bytes, fit: BoxFit.contain),
              ),
            ),
            const SizedBox(height: 14),
          ],
        ),
      ),
    );
  });

  Future<void> editTicket(Map<String, dynamic> ticket) async {
    final updated = Map<String, dynamic>.from(ticket);
    final fields = <String, TextEditingController>{
      'eventName': TextEditingController(
        text: ticket['eventName']?.toString() ?? '',
      ),
      'venue': TextEditingController(text: ticket['venue']?.toString() ?? ''),
      'city': TextEditingController(text: ticket['city']?.toString() ?? ''),
      'ticketType': TextEditingController(
        text: ticket['ticketType']?.toString() ?? '',
      ),
      'ticketHolder': TextEditingController(
        text: ticket['ticketHolder']?.toString() ?? '',
      ),
      'bookingReference': TextEditingController(
        text: ticket['bookingReference']?.toString() ?? '',
      ),
    };
    DateTime? date = ticketDate(ticket['eventDate']);
    final timeText = TextEditingController(
      text: ticket['eventTime']?.toString() ?? '',
    );
    final saved = await showTocketPanel<bool>(
      context,
      (panel) => StatefulBuilder(
        builder: (context, refresh) => Padding(
          padding: const EdgeInsets.fromLTRB(20, 8, 20, 20),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const TocketHeader(
                  title: 'Edit ticket',
                  subtitle: 'Update the details saved with this ticket.',
                ),
                for (final item in fields.entries)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 10),
                    child: TextField(
                      controller: item.value,
                      decoration: InputDecoration(
                        labelText: switch (item.key) {
                          'eventName' => 'Event name',
                          'ticketType' => 'Ticket type',
                          'ticketHolder' => 'Ticket holder',
                          'bookingReference' => 'Booking reference',
                          _ => item.key == 'venue' ? 'Venue' : 'City',
                        },
                      ),
                    ),
                  ),
                OutlinedButton.icon(
                  onPressed: () async {
                    final result = await showDatePicker(
                      context: context,
                      initialDate: date ?? DateTime.now(),
                      firstDate: DateTime(2000),
                      lastDate: DateTime(2100),
                    );
                    if (result != null) refresh(() => date = result);
                  },
                  icon: const Icon(Icons.calendar_today_outlined),
                  label: Text(
                    date == null
                        ? 'Choose event date'
                        : prettyDate(dateString(date!)),
                  ),
                ),
                const SizedBox(height: 8),
                TextField(
                  controller: timeText,
                  decoration: const InputDecoration(
                    labelText: 'Event time',
                    hintText: '19:30',
                  ),
                ),
                const SizedBox(height: 16),
                FilledButton(
                  onPressed: () {
                    if (fields['eventName']!.text.trim().isEmpty ||
                        date == null)
                      return;
                    for (final item in fields.entries) {
                      updated[item.key] = item.value.text.trim();
                    }
                    updated['eventDate'] = dateString(date!);
                    updated['eventTime'] = timeText.text.trim();
                    updated['updatedAt'] = DateTime.now()
                        .toUtc()
                        .toIso8601String();
                    Navigator.pop(panel, true);
                  },
                  child: const Text('Save ticket'),
                ),
              ],
            ),
          ),
        ),
      ),
    );
    for (final c in [...fields.values, timeText]) {
      c.dispose();
    }
    if (saved != true) return;
    await api.call('wallet:save', {
      'subject': api.uid,
      'details': updated,
      'importing': false,
    }, mutation: true);
    await load();
    message('Ticket updated.');
  }

  Future<void> showTicket(Map<String, dynamic> ticket) async {
    final file = ticket['originalFile'];
    if (file is Map &&
        file['storageId'] != null &&
        (file['mimeType'] ?? '').toString() == 'application/pdf') {
      await showFile(ticket);
      return;
    }
    Uint8List? original;
    if (file is Map && file['storageId'] != null) {
      try {
        original = await api.fileBytes(file['storageId'].toString());
      } catch (_) {}
    }
    if (!mounted) return;
    await showDialog<void>(
      context: context,
      builder: (dialog) => Dialog(
        insetPadding: const EdgeInsets.all(14),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(18, 14, 10, 10),
              child: Row(
                children: [
                  Expanded(
                    child: Text(
                      ticket['eventName'] ?? 'Your ticket',
                      style: Theme.of(dialog).textTheme.titleLarge,
                    ),
                  ),
                  IconButton(
                    onPressed: () => Navigator.pop(dialog),
                    icon: const Icon(Icons.close),
                  ),
                ],
              ),
            ),
            Flexible(
              child: original != null
                  ? InteractiveViewer(
                      child: Image.memory(original, fit: BoxFit.contain),
                    )
                  : Container(
                      width: double.infinity,
                      margin: const EdgeInsets.symmetric(horizontal: 16),
                      padding: const EdgeInsets.all(22),
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(18),
                        gradient: const LinearGradient(
                          colors: [Color(0xff25344a), Color(0xff101827)],
                        ),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text(
                            'tocket',
                            style: TextStyle(
                              color: Colors.white70,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                          const SizedBox(height: 35),
                          Text(
                            ticket['eventName'] ?? 'Ticket',
                            style: const TextStyle(
                              color: Colors.white,
                              fontSize: 22,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                          const SizedBox(height: 12),
                          Text(
                            '${prettyDate(ticket['eventDate'])} · ${prettyTime(ticket['eventTime'], widget.use24)}',
                            style: const TextStyle(color: Colors.white70),
                          ),
                          const SizedBox(height: 8),
                          Text(
                            '${ticket['venue'] ?? ''} · ${ticket['city'] ?? ''}',
                            style: const TextStyle(color: Colors.white70),
                          ),
                          const SizedBox(height: 20),
                          Text(
                            'REFERENCE  ${ticket['bookingReference'] ?? '—'}',
                            style: const TextStyle(
                              color: Colors.white,
                              fontFamily: 'monospace',
                            ),
                          ),
                        ],
                      ),
                    ),
            ),
            const SizedBox(height: 16),
          ],
        ),
      ),
    );
  }

  void details(Map<String, dynamic> t) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (c) => SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(24, 8, 24, 24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                t['eventName'] ?? 'Ticket',
                style: Theme.of(c).textTheme.headlineSmall,
              ),
              const SizedBox(height: 16),
              detailLine(
                Icons.calendar_today,
                prettyDate(t['eventDate']) +
                    ' · ' +
                    prettyTime(t['eventTime'], widget.use24),
              ),
              detailLine(
                Icons.place_outlined,
                (t['venue'] ?? '').toString() +
                    ', ' +
                    (t['city'] ?? '').toString(),
              ),
              detailLine(
                Icons.confirmation_number_outlined,
                (t['ticketType'] ?? '').toString(),
              ),
              detailLine(
                Icons.person_outline,
                (t['ticketHolder'] ?? '').toString(),
              ),
              detailLine(Icons.tag, (t['bookingReference'] ?? '').toString()),
              const SizedBox(height: 10),
              TicketAttendanceAction(
                backend: api,
                ticket: t,
                use24: widget.use24,
              ),
              FilledButton.icon(
                onPressed: () => showTicket(t),
                icon: const Icon(Icons.confirmation_number_outlined),
                label: const Text('Show ticket'),
              ),
              OutlinedButton.icon(
                onPressed: () => editTicket(t),
                icon: const Icon(Icons.edit_outlined),
                label: const Text('Edit ticket'),
              ),
              if (t['originalFile']?['storageId'] != null)
                TextButton.icon(
                  onPressed: () => showFile(t),
                  icon: const Icon(Icons.image_outlined),
                  label: const Text('View original'),
                ),
              TextButton.icon(
                onPressed: () {
                  Navigator.pop(c);
                  attended(t);
                },
                icon: const Icon(Icons.check_circle_outline),
                label: Text(
                  t['attended'] == true ? 'Mark not attended' : 'Mark attended',
                ),
              ),
              TextButton(
                onPressed: () => remove(t),
                child: const Text('Remove ticket'),
              ),
              WrappedTicket(backend: api, ticketId: t['id'].toString()),
            ],
          ),
        ),
      ),
    );
  }

  Widget detailLine(IconData icon, String text) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 7),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, size: 19, color: mutedColor(context)),
        const SizedBox(width: 12),
        Expanded(child: Text(text)),
      ],
    ),
  );
  Future<Uint8List?> artwork(dynamic t) {
    final f = t['originalFile'];
    if (f == null ||
        f['storageId'] == null ||
        !(f['mimeType'] ?? '').toString().startsWith('image/'))
      return Future.value(null);
    final id = f['storageId'].toString();
    return images.putIfAbsent(
      id,
      () =>
          api.fileBytes(id).then<Uint8List?>((b) => b).catchError((_) => null),
    );
  }

  Widget art(dynamic t, {bool small = false}) => FutureBuilder<Uint8List?>(
    future: artwork(t),
    builder: (c, snap) {
      final image = snap.data;
      return LayoutBuilder(
        builder: (context, constraints) {
          final height = small
              ? 64.0
              : (constraints.maxWidth * 0.75).clamp(176.0, 300.0);
          return Container(
            height: height,
            width: small ? 72 : double.infinity,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(small ? 10 : 0),
              gradient: const LinearGradient(
                colors: [Color(0xff263347), Color(0xff131c2b)],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              ),
            ),
            clipBehavior: Clip.antiAlias,
            child: Stack(
              fit: StackFit.expand,
              children: [
                if (image != null)
                  Image.memory(
                    image,
                    fit: BoxFit.contain,
                    alignment: Alignment.center,
                    gaplessPlayback: true,
                    errorBuilder: (_, __, ___) => const SizedBox.shrink(),
                  ),
                if (small)
                  const Center(
                    child: Icon(
                      Icons.confirmation_number_outlined,
                      color: Colors.white70,
                    ),
                  )
                else
                  Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Row(
                          children: [
                            Text(
                              'tocket',
                              style: TextStyle(
                                color: Colors.white,
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                            Spacer(),
                            Icon(
                              Icons.confirmation_number_outlined,
                              color: Colors.white70,
                              size: 18,
                            ),
                          ],
                        ),
                        if (image == null)
                          Text(
                            t['eventName'] ?? 'Ticket',
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              color: Colors.white,
                              fontSize: 19,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                      ],
                    ),
                  ),
              ],
            ),
          );
        },
      );
    },
  );
  Widget card(dynamic t) => Card(
    elevation: 0,
    clipBehavior: Clip.antiAlias,
    margin: const EdgeInsets.only(bottom: 14),
    shape: RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(18),
      side: BorderSide(color: Theme.of(context).dividerColor),
    ),
    child: InkWell(
      onTap: () => details(Map<String, dynamic>.from(t)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          art(t),
          Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  prettyDate(t['eventDate']) +
                      ' · ' +
                      prettyTime(t['eventTime'], widget.use24),
                  style: TextStyle(fontSize: 12, color: mutedColor(context)),
                ),
                const SizedBox(height: 5),
                Text(
                  t['eventName'] ?? 'Ticket',
                  style: const TextStyle(
                    fontSize: 19,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  (t['venue'] ?? '').toString() +
                      ', ' +
                      (t['city'] ?? '').toString(),
                  style: TextStyle(color: mutedColor(context)),
                ),
                const Divider(height: 24),
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        t['ticketType'] ?? '',
                        style: const TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                    Text(
                      t['bookingReference'] ?? '',
                      style: TextStyle(
                        fontSize: 11,
                        color: mutedColor(context),
                        fontFamily: 'monospace',
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    ),
  );
  Widget compact(dynamic t, {bool history = false}) => Card(
    elevation: 0,
    margin: const EdgeInsets.only(bottom: 8),
    shape: RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(14),
      side: BorderSide(color: Theme.of(context).dividerColor),
    ),
    child: InkWell(
      borderRadius: BorderRadius.circular(14),
      onTap: () => details(Map<String, dynamic>.from(t)),
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Row(
          children: [
            art(t, small: true),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    t['eventName'] ?? 'Ticket',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontWeight: FontWeight.bold),
                  ),
                  Text(
                    prettyDate(t['eventDate']) +
                        ' · ' +
                        (t['venue'] ?? '').toString(),
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(fontSize: 12, color: mutedColor(context)),
                  ),
                  Text(
                    t['ticketType'] ?? '',
                    style: const TextStyle(fontSize: 12, color: blue),
                  ),
                  if (history)
                    TextButton.icon(
                      onPressed: () => attended(Map<String, dynamic>.from(t)),
                      icon: Icon(
                        t['attended'] == true
                            ? Icons.check_circle
                            : Icons.check_circle_outline,
                        size: 17,
                      ),
                      label: Text(
                        t['attended'] == true ? 'Attended' : 'Mark attended',
                      ),
                    ),
                ],
              ),
            ),
            const Icon(Icons.chevron_right, size: 20),
          ],
        ),
      ),
    ),
  );
  Widget heading(String title, [String? trailing]) => Padding(
    padding: const EdgeInsets.only(bottom: 12),
    child: Row(
      children: [
        Expanded(
          child: Text(
            title,
            style: const TextStyle(fontSize: 21, fontWeight: FontWeight.bold),
          ),
        ),
        if (trailing != null)
          Text(
            trailing,
            style: TextStyle(fontSize: 12, color: mutedColor(context)),
          ),
      ],
    ),
  );
  Widget search(String key, String hint, ValueChanged<String> changed) =>
      TextField(
        key: ValueKey(key),
        onChanged: changed,
        decoration: InputDecoration(
          hintText: hint,
          prefixIcon: const Icon(Icons.search),
          isDense: true,
          border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
        ),
      );
  bool matches(dynamic t, String q) =>
      q.trim().isEmpty ||
      ['eventName', 'venue', 'city', 'ticketType', 'bookingReference'].any(
        (k) => (t[k] ?? '').toString().toLowerCase().contains(
          q.trim().toLowerCase(),
        ),
      );
  Widget wallet() {
    final filtered = tickets.where((t) => matches(t, walletSearch)).toList();
    final upcoming = filtered.where((t) => !isPastTicket(t)).toList()
      ..sort(
        (a, b) => (a['eventDate'] ?? '').toString().compareTo(
          (b['eventDate'] ?? '').toString(),
        ),
      );
    final recent = [...filtered]
      ..sort(
        (a, b) => (b['createdAt'] ?? '').toString().compareTo(
          (a['createdAt'] ?? '').toString(),
        ),
      );
    return RefreshIndicator(
      onRefresh: load,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: EdgeInsets.fromLTRB(
          16,
          20,
          16,
          MediaQuery.paddingOf(context).bottom + 96,
        ),
        children: [
          TocketHeader(
            title: 'Your tickets.',
            subtitle: 'Everything you have saved, all in one pocket.',
            action: FilledButton.icon(
              onPressed: addTicket,
              icon: const Icon(Icons.add),
              label: const Text('Add ticket'),
            ),
          ),
          const SizedBox(height: 12),
          Text(
            tickets.length.toString() +
                ' saved  ·  ' +
                tickets.where((t) => !isPastTicket(t)).length.toString() +
                ' upcoming',
            style: TextStyle(fontSize: 12, color: mutedColor(context)),
          ),
          const SizedBox(height: 20),
          search(
            'wallet-search',
            'Search event, venue, city or reference',
            (v) => setState(() => walletSearch = v),
          ),
          const SizedBox(height: 24),
          heading('Upcoming', upcoming.length.toString() + ' events'),
          if (upcoming.isEmpty)
            empty(
              'No upcoming tickets',
              walletSearch.isEmpty
                  ? 'Add a ticket to get started.'
                  : 'Try a different search.',
              Icons.confirmation_number_outlined,
            ),
          for (final t in upcoming) card(t),
          if (recent.isNotEmpty) ...[
            const SizedBox(height: 14),
            heading('Recently added'),
            for (final t in recent.take(4)) compact(t),
          ],
        ],
      ),
    );
  }

  Widget empty(String title, String body, IconData icon) => Container(
    padding: const EdgeInsets.all(24),
    decoration: BoxDecoration(
      color: panelColor(context),
      borderRadius: BorderRadius.circular(20),
      border: Border.all(color: Theme.of(context).dividerColor),
    ),
    child: Column(
      children: [
        Icon(icon, color: mutedColor(context), size: 28),
        const SizedBox(height: 8),
        Text(title, style: const TextStyle(fontWeight: FontWeight.bold)),
        const SizedBox(height: 4),
        Text(
          body,
          textAlign: TextAlign.center,
          style: TextStyle(color: mutedColor(context), fontSize: 13),
        ),
      ],
    ),
  );
  Widget history() {
    final past = tickets.where(isPastTicket).toList()
      ..sort(
        (a, b) => (b['eventDate'] ?? '').toString().compareTo(
          (a['eventDate'] ?? '').toString(),
        ),
      );
    final years =
        past
            .map((t) => ticketDate(t['eventDate'])?.year.toString())
            .whereType<String>()
            .toSet()
            .toList()
          ..sort((a, b) => b.compareTo(a));
    final shown = past
        .where(
          (t) =>
              matches(t, historySearch) &&
              (year == 'All years' ||
                  ticketDate(t['eventDate'])?.year.toString() == year),
        )
        .toList();
    return RefreshIndicator(
      onRefresh: load,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(16, 20, 16, 32),
        children: [
          Text(
            'History.',
            style: Theme.of(context).textTheme.headlineLarge
                ?.copyWith(fontWeight: FontWeight.bold, letterSpacing: -1),
          ),
          const SizedBox(height: 5),
          Text(
            'Past events from your wallet. Mark the ones you attended.',
            style: TextStyle(color: mutedColor(context)),
          ),
          const SizedBox(height: 12),
          Text(
            past.length.toString() +
                ' past  ·  ' +
                past.where((t) => t['attended'] == true).length.toString() +
                ' attended',
            style: TextStyle(fontSize: 12, color: mutedColor(context)),
          ),
          const SizedBox(height: 20),
          search(
            'history-search',
            'Search past events or venues',
            (v) => setState(() => historySearch = v),
          ),
          if (years.isNotEmpty) ...[
            const SizedBox(height: 12),
            Wrap(
              spacing: 6,
              children: [
                for (final y in ['All years', ...years])
                  ChoiceChip(
                    label: Text(y),
                    selected: year == y,
                    onSelected: (_) => setState(() => year = y),
                  ),
              ],
            ),
          ],
          const SizedBox(height: 20),
          if (past.isEmpty)
            empty(
              'No past events yet',
              'Your past tickets will appear here after the event date.',
              Icons.history,
            ),
          if (past.isNotEmpty && shown.isEmpty)
            empty(
              'No matching events',
              'Try another search or year.',
              Icons.search,
            ),
          for (final t in shown) compact(t, history: true),
        ],
      ),
    );
  }

  Future<void> editName() => run(() async {
    final input = TextEditingController(text: api.name ?? '');
    final result = await showDialog<String>(
      context: context,
      builder: (c) => AlertDialog(
        title: const Text('Edit profile'),
        content: TextField(
          controller: input,
          decoration: const InputDecoration(labelText: 'Full name'),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(c),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () {
              if (input.text.trim().isNotEmpty)
                Navigator.pop(c, input.text.trim());
            },
            child: const Text('Save'),
          ),
        ],
      ),
    );
    input.dispose();
    if (result == null) return;
    await api.updateName(result);
    await load();
    message('Profile updated.');
  });
  Future<void> changeAvatar() => run(() async {
    final f = await api.pickFile();
    if (f == null) return;
    if (!(f['mimeType'] ?? '').toString().startsWith('image/'))
      throw Exception('Choose an image.');
    await api.uploadAvatar(f);
    await load();
    message('Profile picture updated.');
  });
  Widget section(String title, List<Widget> children) => Padding(
    padding: const EdgeInsets.only(bottom: 24),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          title.toUpperCase(),
          style: TextStyle(
            fontSize: 12,
            fontWeight: FontWeight.w700,
            letterSpacing: 1,
            color: mutedColor(context),
          ),
        ),
        const SizedBox(height: 10),
        Card(
          elevation: 0,
          margin: EdgeInsets.zero,
          color: panelColor(context),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(18),
            side: BorderSide(color: Theme.of(context).dividerColor),
          ),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: children,
            ),
          ),
        ),
      ],
    ),
  );
  Widget profile() {
    final past = tickets.where(isPastTicket).length;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 20, 16, 28),
      children: [
        Text(
          'Profile.',
          style: Theme.of(context).textTheme.headlineLarge
              ?.copyWith(fontWeight: FontWeight.bold, letterSpacing: -1),
        ),
        const SizedBox(height: 5),
        Text(
          'Manage your account, appearance and preferences.',
          style: TextStyle(color: mutedColor(context)),
        ),
        const SizedBox(height: 24),
        section('Account', [
          Row(
            children: [
              CircleAvatar(
                radius: 30,
                backgroundImage: avatar == null ? null : NetworkImage(avatar!),
                child: avatar == null
                    ? const Icon(Icons.person_outline, size: 30)
                    : null,
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      api.name ?? 'Tocket user',
                      style: const TextStyle(
                        fontSize: 19,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    Text(
                      api.email ?? '',
                      style: TextStyle(color: mutedColor(context)),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 8,
            children: [
              OutlinedButton.icon(
                onPressed: editName,
                icon: const Icon(Icons.edit_outlined, size: 17),
                label: const Text('Edit profile'),
              ),
              OutlinedButton.icon(
                onPressed: changeAvatar,
                icon: const Icon(Icons.camera_alt_outlined, size: 17),
                label: const Text('Photo'),
              ),
              if (avatar != null)
                TextButton(
                  onPressed: () => run(() async {
                    await api.call('avatars:clear', {}, mutation: true);
                    await load();
                  }),
                  child: const Text('Remove photo'),
                ),
            ],
          ),
          const Divider(height: 28),
          Row(
            children: [
              stat('Saved', tickets.length),
              stat('Upcoming', tickets.length - past),
              stat(
                'Attended',
                tickets.where((t) => t['attended'] == true).length,
              ),
            ],
          ),
        ]),
        if (admin)
          section('Super admin', [
            FilledButton.icon(
              onPressed: openAdmin,
              icon: const Icon(Icons.admin_panel_settings),
              label: const Text('Open super admin console'),
            ),
          ]),
        if (access['needsVerification'] == true)
          section('Verification', [
            const Text('Verify your email to enable admin access.'),
            TextButton(
              onPressed: verify,
              child: const Text('Send verification email'),
            ),
          ]),
        section('Tocket', [
          ListTile(
            contentPadding: EdgeInsets.zero,
            leading: const Icon(Icons.notifications_none, color: blue),
            title: const Text('Activity Centre'),
            subtitle: const Text('Event updates and social activity'),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => setState(() => tab = 3),
          ),
          ListTile(
            contentPadding: EdgeInsets.zero,
            leading: const Icon(Icons.event_available_outlined, color: blue),
            title: const Text('Attendance'),
            subtitle: const Text('Events you have attended'),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => setState(() => tab = 5),
          ),
          ListTile(
            contentPadding: EdgeInsets.zero,
            leading: const Icon(
              Icons.dashboard_customize_outlined,
              color: blue,
            ),
            title: const Text('Organizer event studio'),
            subtitle: const Text('Open organizer tools on Tocket web'),
            trailing: const Icon(Icons.open_in_new),
            onTap: () => run(() async {
              await Backend.channel.invokeMethod(
                'openWebRoute',
                '/event-studio',
              );
            }),
          ),
        ]),
        section('Preferences', [
          const Text('Theme', style: TextStyle(fontWeight: FontWeight.bold)),
          const SizedBox(height: 8),
          SegmentedButton<ThemeMode>(
            segments: const [
              ButtonSegment(value: ThemeMode.light, label: Text('Light')),
              ButtonSegment(value: ThemeMode.dark, label: Text('Dark')),
              ButtonSegment(value: ThemeMode.system, label: Text('System')),
            ],
            selected: {widget.mode},
            onSelectionChanged: (s) => widget.onTheme(s.first),
          ),
          const Divider(height: 28),
          const Text(
            'Time display',
            style: TextStyle(fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 8),
          SegmentedButton<bool>(
            segments: const [
              ButtonSegment(value: false, label: Text('12 hour')),
              ButtonSegment(value: true, label: Text('24 hour')),
            ],
            selected: {widget.use24},
            onSelectionChanged: (s) => widget.onTime(s.first),
          ),
          const Divider(height: 28),
          SwitchListTile(
            contentPadding: EdgeInsets.zero,
            title: const Text('Device reminders'),
            subtitle: const Text('Remind me the day before an event'),
            value: notifications,
            onChanged: toggleNotifications,
          ),
        ]),
        section('Account actions', [
          TextButton.icon(
            onPressed: () => run(() async {
              await Backend.channel.invokeMethod('openProfileWeb');
            }),
            icon: const Icon(Icons.open_in_browser),
            label: const Text('Manage password and account on web'),
          ),
          TextButton.icon(
            onPressed: logout,
            icon: const Icon(Icons.logout),
            label: const Text('Sign out'),
          ),
        ]),
      ],
    );
  }

  Widget stat(String label, int value) => Expanded(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: TextStyle(fontSize: 12, color: mutedColor(context))),
        Text(
          value.toString(),
          style: const TextStyle(fontSize: 22, fontWeight: FontWeight.bold),
        ),
      ],
    ),
  );
  Future<void> saveInboxPreferences() => run(() async {
    final zone =
        await Backend.channel.invokeMethod<String>('timeZone') ?? 'UTC';
    await api.call('notifications:preferences', {
      'zone': zone,
      'ticketNotifications': inboxPrefs['ticketNotifications'] == true,
      'dayBefore': inboxPrefs['dayBefore'] == true,
      'eventDay': inboxPrefs['eventDay'] == true,
      'likesComments': inboxPrefs['likesComments'] == true,
      'socialInteractions': inboxPrefs['socialInteractions'] == true,
      'announcements': inboxPrefs['announcements'] == true,
      'pushNotifications': inboxPrefs['pushNotifications'] == true,
    }, mutation: true);
    message('Inbox preferences saved.');
  });

  Future<void> markEverythingRead() => run(() async {
    dynamic count;
    do {
      count = await api.call('notifications:readAll', {}, mutation: true);
    } while (count == 100);
    await api.call('activityCentre:markAllInboxRead', {}, mutation: true);
    await load();
  });

  int noticeTime(dynamic n) {
    final at = n['_creationTime'] ?? n['eventAt'];
    if (at is num) return at.toInt();
    return DateTime.tryParse('${n['eventDate'] ?? ''}T12:00:00')
            ?.millisecondsSinceEpoch ??
        0;
  }

  Widget inbox() {
    final rows = <Map<String, dynamic>>[
      ...notices.whereType<Map>().map(
        (n) => {
          'id': 'notice:${n['_id']}',
          'kind': 'Notification',
          'category': 'Notifications',
          'at': noticeTime(n),
          'title': n['title'] ?? 'Event update',
          'description': n['body'] ?? '',
          'read': n['read'] == true,
          'notice': n,
        },
      ),
      ...activities.whereType<Map>().map(
        (a) => {
          'id': 'activity:${a['id']}',
          'kind': a['kind'] ?? 'Activity',
          'category':
              (a['kind'] == 'Friend request' || a['kind'] == 'Message request')
              ? 'Notifications'
              : 'Activities',
          'at': a['at'] is num ? (a['at'] as num).toInt() : 0,
          'title': a['title'] ?? 'Activity',
          'description': a['description'] ?? '',
          'read': a['read'] == true,
          'activity': a,
        },
      ),
    ]..sort((a, b) => (b['at'] as int).compareTo(a['at'] as int));
    final visible = rows
        .where(
          (r) =>
              (inboxCategory == 'All' || r['category'] == inboxCategory) &&
              (inboxReadFilter == 'All' ||
                  (inboxReadFilter == 'Unread'
                      ? r['read'] != true
                      : r['read'] == true)),
        )
        .toList();
    final unread = rows.where((r) => r['read'] != true).length;
    return RefreshIndicator(
      onRefresh: load,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(16, 20, 16, 32),
        children: [
          TocketHeader(
            title: 'Inbox',
            subtitle: 'Notifications, event updates and social activity in one place.',
            action: IconButton(
              tooltip: 'Inbox settings',
              onPressed: () =>
                  setState(() => inboxSettingsOpen = !inboxSettingsOpen),
              icon: const Icon(Icons.settings_outlined),
            ),
          ),
          if (inboxSettingsOpen)
            TocketPanel(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Inbox preferences',
                    style: Theme.of(context).textTheme.titleLarge,
                  ),
                  for (final pref in const [
                    (
                      'ticketNotifications',
                      'Ticket notifications',
                      'Ticket changes and event reminders.',
                    ),
                    (
                      'dayBefore',
                      'Day-before reminders',
                      'Remind you before an event starts.',
                    ),
                    (
                      'eventDay',
                      'Event-day reminders',
                      'Remind you on the event date.',
                    ),
                    (
                      'likesComments',
                      'Likes and comments',
                      'Activity on event posts you shared.',
                    ),
                    (
                      'socialInteractions',
                      'Followers and social interactions',
                      'New connections and social updates.',
                    ),
                    (
                      'announcements',
                      'Platform announcements',
                      'Tocket updates and event announcements.',
                    ),
                    (
                      'pushNotifications',
                      'Push notifications',
                      'Allow Tocket to send device alerts.',
                    ),
                  ])
                    SwitchListTile(
                      contentPadding: EdgeInsets.zero,
                      title: Text(pref.$2),
                      subtitle: Text(pref.$3),
                      value: inboxPrefs[pref.$1] == true,
                      onChanged: (v) => setState(() => inboxPrefs[pref.$1] = v),
                    ),
                  SwitchListTile(
                    contentPadding: EdgeInsets.zero,
                    title: const Text('Email notifications'),
                    subtitle: const Text(
                      'Email delivery is not connected to this account yet.',
                    ),
                    value: false,
                    onChanged: null,
                  ),
                  Align(
                    alignment: Alignment.centerRight,
                    child: FilledButton(
                      onPressed: saveInboxPreferences,
                      child: const Text('Save preferences'),
                    ),
                  ),
                  const Divider(),
                  SwitchListTile(
                    contentPadding: EdgeInsets.zero,
                    title: const Text('Android reminders'),
                    subtitle: const Text(
                      'Local event reminders on this device.',
                    ),
                    value: notifications,
                    onChanged: toggleNotifications,
                  ),
                  TextButton(
                    onPressed: () => run(
                      () async =>
                          Backend.channel.invokeMethod('notificationSettings'),
                    ),
                    child: const Text('Android notification settings'),
                  ),
                ],
              ),
            ),
          Row(
            children: [
              Expanded(child: heading('Updates\n$unread unread')),
              OutlinedButton.icon(
                onPressed: unread == 0 ? null : markEverythingRead,
                icon: const Icon(Icons.done_all),
                label: const Text('Mark all read'),
              ),
            ],
          ),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: [
                for (final f in ['All', 'Notifications', 'Activities'])
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: ChoiceChip(
                      label: Text(f),
                      selected: inboxCategory == f,
                      onSelected: (_) => setState(() => inboxCategory = f),
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 8),
          Wrap(
            spacing: 4,
            children: [
              for (final f in ['All', 'Unread', 'Read'])
                ChoiceChip(
                  label: Text(f),
                  selected: inboxReadFilter == f,
                  onSelected: (_) => setState(() => inboxReadFilter = f),
                ),
            ],
          ),
          const SizedBox(height: 12),
          if (visible.isEmpty)
            empty(
              'Nothing here yet',
              'New notifications and activities will appear here.',
              Icons.notifications_none,
            ),
          for (final row in visible)
            Card(
              margin: const EdgeInsets.only(bottom: 10),
              child: ListTile(
                leading: CircleAvatar(
                  backgroundColor: blue.withValues(alpha: .10),
                  backgroundImage:
                      row['activity'] is Map &&
                          (row['activity'] as Map)['avatarUrl'] is String
                      ? NetworkImage(
                          (row['activity'] as Map)['avatarUrl'] as String,
                        )
                      : null,
                  child:
                      row['activity'] is Map &&
                          (row['activity'] as Map)['avatarUrl'] is String
                      ? null
                      : Icon(
                          row['category'] == 'Activities'
                              ? Icons.bolt_outlined
                              : Icons.notifications_none,
                          color: blue,
                        ),
                ),
                title: Row(
                  children: [
                    Expanded(
                      child: Text(
                        row['title'].toString(),
                        style: const TextStyle(fontWeight: FontWeight.w700),
                      ),
                    ),
                    if (row['read'] != true)
                      const Icon(Icons.circle, size: 9, color: blue),
                  ],
                ),
                subtitle: Padding(
                  padding: const EdgeInsets.only(top: 5),
                  child: Text(
                    '${row['description']}\n${DateTime.fromMillisecondsSinceEpoch(row['at'] as int).toLocal().toString().substring(0, 16)} · ${row['kind']}',
                  ),
                ),
                isThreeLine: true,
                onTap: () => run(() async {
                  final n = row['notice'];
                  final a = row['activity'];
                  if (n is Map) {
                    if (n['read'] != true)
                      await api.call('notifications:read', {
                        'id': n['_id'],
                      }, mutation: true);
                    final destination = Uri.tryParse(
                      (n['destination'] ?? '').toString(),
                    );
                    String? wrappedId;
                    if (destination?.path == '/wrapped')
                      wrappedId = destination?.queryParameters['ticket'];
                    if (destination != null &&
                        destination.pathSegments.length == 3 &&
                        destination.pathSegments.first == 'experience' &&
                        destination.pathSegments.last == 'results')
                      wrappedId = 'beta:${destination.pathSegments[1]}';
                    if (wrappedId != null && mounted)
                      await Navigator.of(context).push(
                        MaterialPageRoute<void>(
                          builder: (_) => WrappedDestination(
                            backend: api,
                            ticketId: wrappedId!,
                          ),
                        ),
                      );
                    final ticketId = (n['ticketId'] ?? '').toString();
                    if (ticketId.isNotEmpty && mounted) {
                      setState(() => tab = 1);
                      final match = tickets
                          .where((t) => t['id'].toString() == ticketId)
                          .firstOrNull;
                      if (match is Map)
                        details(Map<String, dynamic>.from(match));
                    }
                  } else if (a is Map) {
                    await api.call('activityCentre:markInboxRead', {
                      'activityId': a['id'],
                    }, mutation: true);
                    final ticketId = (a['ticketId'] ?? '').toString();
                    if (ticketId.isNotEmpty && mounted) {
                      setState(() => tab = 1);
                      final match = tickets
                          .where((t) => t['id'].toString() == ticketId)
                          .firstOrNull;
                      if (match is Map)
                        details(Map<String, dynamic>.from(match));
                    }
                  }
                  await load();
                }),
                trailing: PopupMenuButton<String>(
                  onSelected: (v) => run(() async {
                    final n = row['notice'];
                    final a = row['activity'];
                    if (v == 'read') {
                      if (n is Map)
                        await api.call('notifications:read', {
                          'id': n['_id'],
                        }, mutation: true);
                      if (a is Map)
                        await api.call('activityCentre:markInboxRead', {
                          'activityId': a['id'],
                        }, mutation: true);
                    } else if (v == 'delete' && n is Map)
                      await api.call('notifications:remove', {
                        'id': n['_id'],
                      }, mutation: true);
                    await load();
                  }),
                  itemBuilder: (_) => [
                    if (row['read'] != true)
                      const PopupMenuItem(
                        value: 'read',
                        child: Text('Mark as read'),
                      ),
                    if (row['notice'] is Map)
                      const PopupMenuItem(
                        value: 'delete',
                        child: Text('Delete'),
                      ),
                  ],
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget adminView() {
    final members = List<dynamic>.from(dashboard['members'] ?? []);
    final visits = List<dynamic>.from(dashboard['visits'] ?? []);
    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        Text('Super admin', style: Theme.of(context).textTheme.headlineLarge),
        const SizedBox(height: 12),
        Text(members.length.toString() + ' tracked users'),
        const SizedBox(height: 20),
        heading('Users'),
        for (final m in members)
          ListTile(
            title: Text((m['name'] ?? m['email'] ?? '').toString()),
            subtitle: Text(m['email'] ?? ''),
          ),
        const SizedBox(height: 20),
        heading('Recent admin visits'),
        for (final v in visits)
          ListTile(
            title: Text(v['email'] ?? ''),
            subtitle: Text(
              DateTime.fromMillisecondsSinceEpoch(v['at']).toLocal().toString(),
            ),
          ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      leading: tab >= 3
          ? IconButton(
              icon: const Icon(Icons.arrow_back),
              onPressed: () => setState(
                () => tab = tab == 6
                    ? 4
                    : tab == 5
                    ? 4
                    : 0,
              ),
            )
          : null,
      automaticallyImplyLeading: false,
      title: const Text(
        'tocket',
        style: TextStyle(
          fontSize: 25,
          fontWeight: FontWeight.bold,
          letterSpacing: -1,
        ),
      ),
      actions: [
        if (tab != 3)
          IconButton(
            tooltip: 'Notifications',
            onPressed: () => setState(() => tab = 3),
            icon: Badge(
              isLabelVisible:
                  notices.any((n) => n['read'] != true) ||
                  activities.any((n) => n is Map && n['read'] != true),
              child: const Icon(Icons.notifications_none),
            ),
          ),
        PopupMenuButton<String>(
          tooltip: 'Profile and settings',
          onSelected: (value) {
            if (value == 'logout') {
              unawaited(logout());
            } else {
              setState(
                () => tab = value == 'history'
                    ? 5
                    : value == 'admin'
                    ? 6
                    : 4,
              );
            }
          },
          itemBuilder: (_) => [
            const PopupMenuItem(value: 'profile', child: Text('View profile')),
            const PopupMenuItem(value: 'settings', child: Text('Settings')),
            const PopupMenuItem(
              value: 'history',
              child: Text('Activity history'),
            ),
            if (admin)
              const PopupMenuItem(value: 'admin', child: Text('Super admin')),
            const PopupMenuDivider(),
            const PopupMenuItem(value: 'logout', child: Text('Log out')),
          ],
          child: CircleAvatar(
            radius: 15,
            backgroundImage: avatar == null ? null : NetworkImage(avatar!),
            child: avatar == null
                ? const Icon(Icons.person_outline, size: 21)
                : null,
          ),
        ),
        const SizedBox(width: 6),
      ],
    ),
    body: loading
        ? const Center(child: CircularProgressIndicator())
        : error.isNotEmpty
        ? Center(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(error),
                TextButton(onPressed: load, child: const Text('Retry')),
              ],
            ),
          )
        : tab == 0
        ? ChatPage(backend: api)
        : tab == 1
        ? wallet()
        : tab == 2
        ? TicketsPlayPage(backend: api)
        : tab == 3
        ? inbox()
        : tab == 4
        ? profile()
        : tab == 5
        ? history()
        : adminView(),
    bottomNavigationBar: tab >= 3
        ? null
        : NavigationBar(
            selectedIndex: tab,
            onDestinationSelected: (i) => setState(() => tab = i),
            destinations: const [
              NavigationDestination(
                icon: Icon(Icons.forum_outlined),
                label: 'Chat',
              ),
              NavigationDestination(
                icon: Icon(Icons.confirmation_number_outlined),
                label: 'Tickets',
              ),
              NavigationDestination(
                icon: Icon(Icons.sports_esports_outlined),
                label: 'Play',
              ),
            ],
          ),
  );
}

class TicketAttendanceAction extends StatefulWidget {
  final Backend backend;
  final Map<String, dynamic> ticket;
  final bool use24;
  const TicketAttendanceAction({
    super.key,
    required this.backend,
    required this.ticket,
    required this.use24,
  });

  @override
  State<TicketAttendanceAction> createState() => _TicketAttendanceActionState();
}

class _TicketAttendanceActionState extends State<TicketAttendanceAction> {
  late Future<Map<String, dynamic>?> linked;
  bool busy = false;
  Backend get api => widget.backend;

  @override
  void initState() {
    super.initState();
    linked = load();
  }

  Future<Map<String, dynamic>?> load() async {
    final value = await api.call('eventExperience:forTicket', {
      'ticketId': widget.ticket['id'].toString(),
    });
    return value is Map ? Map<String, dynamic>.from(value) : null;
  }

  Future<void> checkIn(Map<String, dynamic> data) async {
    final event = Map<String, dynamic>.from(data['event'] as Map);
    final pass = Map<String, dynamic>.from(data['pass'] as Map);
    final ok = await showDialog<bool>(
      context: context,
      builder: (dialog) => AlertDialog(
        title: const Text('Confirm attendance'),
        content: Text(
          'Are you at ${event['name']} and ready to check in?\n\n'
          '${event['venue']} · ${prettyDate(event['date'])} · ${prettyTime(event['time'], widget.use24)}\n'
          '${widget.ticket['ticketType']} · ${widget.ticket['bookingReference']}\n\n'
          'This records your confirmation. It will not mark this ticket as venue verified.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialog, false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(dialog, true),
            child: const Text('Confirm Attendance'),
          ),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    setState(() => busy = true);
    try {
      if (pass['admitted'] == true && pass['confirmedAt'] == null) {
        await api.call('eventExperience:confirm', {
          'eventId': event['_id'],
          'publish': false,
          'visible': false,
        }, mutation: true);
      } else {
        await api.call('eventExperience:confirmAttendance', {
          'ticketId': widget.ticket['id'].toString(),
        }, mutation: true);
      }
      if (!mounted) return;
      setState(() => linked = load());
      await showSuccess(event, pass['admitted'] == true);
    } catch (e) {
      if (mounted)
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(errorText(e))));
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> showSuccess(
    Map<String, dynamic> event,
    bool venueVerified,
  ) async {
    await showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      isScrollControlled: true,
      builder: (sheet) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 8, 20, 24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if ((event['coverUrl'] ?? '').toString().startsWith('https://'))
                ClipRRect(
                  borderRadius: BorderRadius.circular(18),
                  child: Image.network(
                    event['coverUrl'].toString(),
                    height: 150,
                    width: double.infinity,
                    fit: BoxFit.cover,
                    errorBuilder: (_, __, ___) => const SizedBox.shrink(),
                  ),
                ),
              const SizedBox(height: 14),
              Text(
                venueVerified
                    ? 'VENUE VERIFIED'
                    : 'ATTENDANCE CONFIRMED · USER CONFIRMED',
                style: const TextStyle(
                  color: blue,
                  fontWeight: FontWeight.bold,
                  letterSpacing: 1,
                ),
              ),
              const SizedBox(height: 6),
              Text(
                'YOU’RE IN!',
                style: Theme.of(sheet).textTheme.headlineMedium
                    ?.copyWith(fontWeight: FontWeight.w900),
              ),
              Text('Welcome to ${event['name']}. Your experience starts now.'),
              const SizedBox(height: 16),
              SizedBox(
                width: double.infinity,
                child: FilledButton.icon(
                  onPressed: () {
                    Navigator.pop(sheet);
                    unawaited(chooseModeAndStart(event));
                  },
                  icon: const Icon(Icons.play_arrow),
                  label: const Text('Start Playing'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> chooseModeAndStart(Map<String, dynamic> event) async {
    final mode = await showModalBottomSheet<String>(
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
    if (mode == null || !mounted) return;
    setState(() => busy = true);
    try {
      await api.call('eventExperience:startPlay', {
        'ticketId': widget.ticket['id'].toString(),
        'mode': mode,
      }, mutation: true);
      final group = await api.call('sharedExperience:create', {
        'eventId': event['_id'],
      }, mutation: true);
      if (!mounted) return;
      await Navigator.of(context).push(
        MaterialPageRoute<void>(
          builder: (_) =>
              PlayBoard(backend: api, group: group as String, mode: mode),
        ),
      );
      setState(() => linked = load());
    } catch (e) {
      if (mounted)
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(errorText(e))));
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => FutureBuilder<Map<String, dynamic>?>(
    future: linked,
    builder: (context, snapshot) {
      final data = snapshot.data;
      if (data == null) return const SizedBox.shrink();
      final pass = Map<String, dynamic>.from(data['pass'] as Map);
      final event = Map<String, dynamic>.from(data['event'] as Map);
      if (event['status'] == 'cancelled') {
        return const Card(
          child: Padding(
            padding: EdgeInsets.all(12),
            child: Text('This event was cancelled. Check-in is unavailable.'),
          ),
        );
      }
      final confirmedAt = pass['confirmedAt'];
      final canCheckIn = data['checkInEligible'] == true;
      final windowClose = data['checkInClosesAt'] is num
          ? DateTime.fromMillisecondsSinceEpoch(
              (data['checkInClosesAt'] as num).toInt(),
            )
          : null;
      final isVenueVerified =
          pass['verificationStatus'] == 'venue_verified' ||
          pass['admitted'] == true;
      if (confirmedAt != null) {
        return Card(
          color: Colors.green.withValues(alpha: .08),
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Text(
              isVenueVerified
                  ? 'Attendance confirmed · Venue verified'
                  : 'Attendance confirmed · User confirmed',
            ),
          ),
        );
      }
      if (pass['admitted'] == true) {
        return Card(
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('Your ticket was verified by event staff.'),
                const SizedBox(height: 8),
                FilledButton(
                  onPressed: busy ? null : () => checkIn(data),
                  child: Text(busy ? 'Confirming…' : 'Confirm attendance'),
                ),
              ],
            ),
          ),
        );
      }
      if (!canCheckIn)
        return Card(
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Text(
              windowClose != null && DateTime.now().isAfter(windowClose)
                  ? 'The check-in window has closed.'
                  : 'Your event is coming up. Check in when you arrive to unlock Play.',
              style: TextStyle(color: mutedColor(context)),
            ),
          ),
        );
      return Card(
        color: blue.withValues(alpha: .07),
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Have you arrived at the event? Check in to unlock your Tocket Play experience.',
              ),
              const SizedBox(height: 8),
              FilledButton.icon(
                onPressed: busy ? null : () => checkIn(data),
                icon: const Icon(Icons.location_on_outlined),
                label: Text(busy ? 'Checking in…' : 'I’m Here'),
              ),
            ],
          ),
        ),
      );
    },
  );
}
