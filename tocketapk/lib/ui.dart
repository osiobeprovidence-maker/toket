import 'package:flutter/material.dart';

const blue = Color(0xff2563eb);
String errorText(Object e) =>
    e.toString().replaceFirst('Exception: ', '').replaceAll('_', ' ');
String dateString(DateTime d) =>
    d.year.toString().padLeft(4, '0') +
    '-' +
    d.month.toString().padLeft(2, '0') +
    '-' +
    d.day.toString().padLeft(2, '0');
DateTime? ticketDate(dynamic value) =>
    DateTime.tryParse(value?.toString() ?? '');
const months = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
String prettyDate(dynamic value) {
  final d = ticketDate(value);
  return d == null
      ? 'Date unavailable'
      : months[d.month - 1] + ' ' + d.day.toString() + ', ' + d.year.toString();
}

String prettyTime(dynamic value, bool use24) {
  final parts = (value?.toString() ?? '').split(':');
  if (parts.length < 2) return value?.toString() ?? '';
  final h = int.tryParse(parts[0]);
  final m = int.tryParse(parts[1]);
  if (h == null || m == null || h > 23 || m > 59) return value.toString();
  final minute = m.toString().padLeft(2, '0');
  return use24
      ? h.toString().padLeft(2, '0') + ':' + minute
      : (h % 12 == 0 ? 12 : h % 12).toString() +
            ':' +
            minute +
            (h < 12 ? ' AM' : ' PM');
}

bool isPastTicket(dynamic t) {
  final d = ticketDate(t['eventDate']);
  final now = DateTime.now();
  return d != null &&
      DateTime(
        d.year,
        d.month,
        d.day,
      ).isBefore(DateTime(now.year, now.month, now.day));
}

Color panelColor(BuildContext context) =>
    Theme.of(context).brightness == Brightness.dark
    ? const Color(0xff14171e)
    : Colors.white;
Color mutedColor(BuildContext context) =>
    Theme.of(context).brightness == Brightness.dark
    ? const Color(0xff9499a6)
    : const Color(0xff646870);
