import 'package:flutter/material.dart';

import 'backend.dart';
import 'ui.dart';

class PlayBetaPanel extends StatefulWidget {
  final Backend backend;
  final Future<void> Function(String, String) onOpen;
  const PlayBetaPanel({super.key, required this.backend, required this.onOpen});
  @override
  State<PlayBetaPanel> createState() => _PlayBetaPanelState();
}

class _PlayBetaPanelState extends State<PlayBetaPanel> {
  List<dynamic>? rows;
  String error = '';
  bool busy = false;
  @override
  void initState() { super.initState(); load(); }

  Future<void> load() async {
    try {
      final result = await widget.backend.call('playBeta:list', {});
      if (mounted) setState(() { rows = List<dynamic>.from(result as List); error = ''; });
    } catch (e) {
      if (mounted) setState(() => error = errorText(e));
    }
  }

  Future<void> create() async {
    final details = await showModalBottomSheet<Map<String, dynamic>>(
      context: context, isScrollControlled: true, showDragHandle: true,
      builder: (_) => const _BetaForm(),
    );
    if (details == null || !mounted) return;
    setState(() { busy = true; error = ''; });
    try {
      final zone = await Backend.channel.invokeMethod<String>('timeZone') ?? 'UTC';
      final group = await widget.backend.call('playBeta:create', {...details, 'zone': zone}, mutation: true) as String;
      if (!mounted) return;
      await widget.onOpen(group, details['mode'] as String);
      await load();
    } catch (e) {
      if (mounted) setState(() => error = errorText(e));
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> remove(String id) async {
    final confirmed = await showDialog<bool>(context: context, builder: (c) => AlertDialog(
      title: const Text('Delete Beta experience?'),
      content: const Text('This removes access to this experience for its members.'),
      actions: [
        TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Cancel')),
        FilledButton(onPressed: () => Navigator.pop(c, true), child: const Text('Delete')),
      ],
    ));
    if (confirmed != true || !mounted) return;
    setState(() { busy = true; error = ''; });
    try {
      await widget.backend.call('playBeta:remove', {'id': id}, mutation: true);
      await load();
    } catch (e) {
      if (mounted) setState(() => error = errorText(e));
    } finally { if (mounted) setState(() => busy = false); }
  }

  @override
  Widget build(BuildContext context) => Card(child: Padding(
    padding: const EdgeInsets.all(18),
    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      const Text('BETA', style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold)),
      const Text('Want to play before checking in?', style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold)),
      const SizedBox(height: 6),
      const Text('Start an unverified experience using your event details.'),
      const SizedBox(height: 12),
      FilledButton(onPressed: busy ? null : create, child: const Text('Enter event details')),
      if (error.isNotEmpty) ...[
        Text(error, style: const TextStyle(color: Colors.red)),
        TextButton(onPressed: load, child: const Text('Refresh experiences')),
      ],
      if (rows == null && error.isEmpty) const LinearProgressIndicator(),
      for (final row in rows ?? [])
        ListTile(
          contentPadding: EdgeInsets.zero,
          title: Text(row['name'].toString()),
          subtitle: Text('${prettyDate(row['date'])} · ${row['venue']} · Unverified'),
          trailing: PopupMenuButton<String>(
            onSelected: (action) async {
              if (busy) return;
              if (action == 'delete') { await remove(row['id'] as String); return; }
              setState(() => busy = true);
              try {
                await widget.onOpen(row['experienceId'] as String, row['mode'] as String);
                await load();
              } finally { if (mounted) setState(() => busy = false); }
            },
            itemBuilder: (_) => const [
              PopupMenuItem(value: 'open', child: Text('Resume')),
              PopupMenuItem(value: 'delete', child: Text('Delete')),
            ],
          ),
        ),
    ]),
  ));
}

class _BetaForm extends StatefulWidget {
  const _BetaForm();
  @override
  State<_BetaForm> createState() => _BetaFormState();
}
class _BetaFormState extends State<_BetaForm> {
  final form = GlobalKey<FormState>();
  final name = TextEditingController(), venue = TextEditingController(), description = TextEditingController();
  DateTime? date;
  TimeOfDay? time;
  String mode = 'solo';
  String error = '';
  @override
  void dispose() { name.dispose(); venue.dispose(); description.dispose(); super.dispose(); }
  void submit() {
    if (!form.currentState!.validate()) return;
    if (date == null) { setState(() => error = 'Choose an event date.'); return; }
    final t = time;
    Navigator.pop(context, {
      'name': name.text.trim(), 'venue': venue.text.trim(), 'date': dateString(date!),
      'time': t == null ? '' : '${t.hour.toString().padLeft(2, '0')}:${t.minute.toString().padLeft(2, '0')}',
      'description': description.text.trim(), 'mode': mode,
    });
  }
  @override
  Widget build(BuildContext context) => SafeArea(child: SingleChildScrollView(
    padding: EdgeInsets.fromLTRB(20, 8, 20, 20 + MediaQuery.viewInsetsOf(context).bottom),
    child: Form(key: form, child: Column(mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start, children: [
        const Text('Review event details', style: TextStyle(fontSize: 22, fontWeight: FontWeight.bold)),
        const Text('Beta participation does not verify attendance.'),
        TextFormField(controller: name, maxLength: 120, decoration: const InputDecoration(labelText: 'Event name'),
          validator: (v) => v == null || v.trim().isEmpty ? 'Enter an event name' : null),
        TextFormField(controller: venue, maxLength: 240, decoration: const InputDecoration(labelText: 'Venue or location'),
          validator: (v) => v == null || v.trim().isEmpty ? 'Enter a venue' : null),
        TextButton(onPressed: () async {
          final value = await showDatePicker(context: context, initialDate: date ?? DateTime.now(),
            firstDate: DateTime(1900), lastDate: DateTime(2100));
          if (value != null && mounted) setState(() { date = value; error = ''; });
        }, child: Text(date == null ? 'Choose event date' : dateString(date!))),
        TextButton(onPressed: () async {
          final value = await showTimePicker(context: context, initialTime: time ?? TimeOfDay.now());
          if (value != null && mounted) setState(() => time = value);
        }, child: Text(time == null ? 'Start time (optional)' : time!.format(context))),
        TextFormField(controller: description, maxLength: 2000, maxLines: 2,
          decoration: const InputDecoration(labelText: 'Description (optional)')),
        DropdownButton<String>(value: mode, isExpanded: true,
          items: const [DropdownMenuItem(value: 'solo', child: Text('Play Solo')),
            DropdownMenuItem(value: 'friends', child: Text('Play With Friends'))],
          onChanged: (v) { if (v != null) setState(() => mode = v); }),
        if (error.isNotEmpty) Text(error, style: const TextStyle(color: Colors.red)),
        const SizedBox(height: 12),
        SizedBox(width: double.infinity, child: FilledButton(onPressed: submit, child: const Text('Start Play Beta'))),
      ]),
    ),
  ));
}
