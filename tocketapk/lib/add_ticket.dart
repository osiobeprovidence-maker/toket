import 'dart:typed_data';

import 'package:flutter/material.dart';

import 'backend.dart';
import 'ui.dart';

class AddTicket extends StatefulWidget {
  final Backend backend;
  const AddTicket({super.key, required this.backend});
  @override
  State<AddTicket> createState() => _AddTicketState();
}

class _AddTicketState extends State<AddTicket> {
  final form = GlobalKey<FormState>();
  final event = TextEditingController(),
      venue = TextEditingController(),
      city = TextEditingController(),
      type = TextEditingController(),
      holder = TextEditingController(),
      reference = TextEditingController();
  DateTime? date;
  TimeOfDay? time;
  Map<String, dynamic>? file;
  bool busy = false;
  String error = '';
  @override
  void initState() {
    super.initState();
    holder.text = widget.backend.name ?? '';
  }

  @override
  void dispose() {
    for (final c in [event, venue, city, type, holder, reference]) {
      c.dispose();
    }
    super.dispose();
  }

  Widget field(TextEditingController c, String label) => Padding(
    padding: const EdgeInsets.only(bottom: 12),
    child: TextFormField(
      controller: c,
      decoration: InputDecoration(labelText: label),
      validator: (v) => v == null || v.trim().isEmpty ? 'Enter $label' : null,
    ),
  );
  Future<void> pick() async {
    try {
      final f = await widget.backend.pickFile();
      if (mounted && f != null) setState(() => file = f);
    } catch (e) {
      if (mounted) setState(() => error = errorText(e));
    }
  }

  Future<void> save() async {
    if (!form.currentState!.validate() || date == null || time == null) {
      setState(() => error = 'Choose an event date and time.');
      return;
    }
    setState(() {
      busy = true;
      error = '';
    });
    try {
      final now = DateTime.now().toUtc().toIso8601String();
      final t = time!;
      final details = <String, dynamic>{
        'id': 'tkt-${DateTime.now().microsecondsSinceEpoch}',
        'eventName': event.text.trim(),
        'eventDate': dateString(date!),
        'eventTime':
            '${t.hour.toString().padLeft(2, '0')}:${t.minute.toString().padLeft(2, '0')}',
        'venue': venue.text.trim(),
        'city': city.text.trim(),
        'ticketType': type.text.trim(),
        'ticketHolder': holder.text.trim(),
        'bookingReference': reference.text.trim(),
        'attended': false,
        'isSample': false,
        'createdAt': now,
        'updatedAt': now,
      };
      await widget.backend.saveTicket(details, file);
      if (mounted) Navigator.pop(context, true);
    } catch (e) {
      if (mounted) setState(() => error = errorText(e));
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Add ticket')),
    body: Form(
      key: form,
      child: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          OutlinedButton.icon(
            onPressed: busy ? null : pick,
            icon: const Icon(Icons.attach_file),
            label: Text(file?['name'] ?? 'Attach image or PDF'),
          ),
          if (file != null) ...[
            const SizedBox(height: 10),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Row(
                  children: [
                    if ((file!['mimeType'] ?? '').toString().startsWith(
                          'image/',
                        ) &&
                        file!['bytes'] is Uint8List)
                      ClipRRect(
                        borderRadius: BorderRadius.circular(10),
                        child: Image.memory(
                          file!['bytes'] as Uint8List,
                          width: 70,
                          height: 70,
                          fit: BoxFit.contain,
                        ),
                      )
                    else
                      const SizedBox(
                        width: 70,
                        height: 70,
                        child: Center(
                          child: Icon(
                            Icons.picture_as_pdf_outlined,
                            size: 34,
                            color: blue,
                          ),
                        ),
                      ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            file!['name']?.toString() ?? 'Ticket attachment',
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(fontWeight: FontWeight.w600),
                          ),
                          Text(
                            'Check the details against your ticket before saving.',
                            style: TextStyle(
                              fontSize: 12,
                              color: mutedColor(context),
                            ),
                          ),
                        ],
                      ),
                    ),
                    IconButton(
                      tooltip: 'Remove attachment',
                      onPressed: busy
                          ? null
                          : () => setState(() => file = null),
                      icon: const Icon(Icons.close),
                    ),
                  ],
                ),
              ),
            ),
          ],
          const SizedBox(height: 14),
          field(event, 'Event name'),
          OutlinedButton(
            onPressed: () async {
              final d = await showDatePicker(
                context: context,
                initialDate: date ?? DateTime.now(),
                firstDate: DateTime(2000),
                lastDate: DateTime(2100),
              );
              if (mounted && d != null) setState(() => date = d);
            },
            child: Text(date == null ? 'Choose event date' : dateString(date!)),
          ),
          OutlinedButton(
            onPressed: () async {
              final t = await showTimePicker(
                context: context,
                initialTime: time ?? TimeOfDay.now(),
              );
              if (mounted && t != null) setState(() => time = t);
            },
            child: Text(
              time == null ? 'Choose event time' : time!.format(context),
            ),
          ),
          const SizedBox(height: 12),
          field(venue, 'Venue'),
          field(city, 'City'),
          field(type, 'Ticket type'),
          field(holder, 'Ticket holder'),
          field(reference, 'Booking reference'),
          if (error.isNotEmpty)
            Text(error, style: const TextStyle(color: Colors.redAccent)),
          const SizedBox(height: 12),
          FilledButton(
            onPressed: busy ? null : save,
            child: Text(busy ? 'Saving…' : 'Save to wallet'),
          ),
        ],
      ),
    ),
  );
}
