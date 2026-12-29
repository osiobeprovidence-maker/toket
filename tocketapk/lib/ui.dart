import 'package:flutter/material.dart';

const blue = Color(0xff2563eb);
const primaryBlue = Color(0xff1a56db);
Color surfaceColor(BuildContext context) =>
    Theme.of(context).brightness == Brightness.dark
    ? const Color(0xff14171e)
    : Colors.white;
Color borderColor(BuildContext context) =>
    Theme.of(context).brightness == Brightness.dark
    ? const Color(0xff30343d)
    : const Color(0xffe4e5e7);

ThemeData tocketTheme(Brightness brightness) {
  final dark = brightness == Brightness.dark;
  final surface = dark ? const Color(0xff14171e) : Colors.white;
  final border = dark ? const Color(0xff30343d) : const Color(0xffe4e5e7);
  final primary = dark ? blue : primaryBlue;
  final base = ThemeData(
    useMaterial3: true,
    brightness: brightness,
    fontFamily: 'DMSans',
  );
  final shape = RoundedRectangleBorder(
    borderRadius: BorderRadius.circular(16),
    side: BorderSide(color: border),
  );
  final input = OutlineInputBorder(
    borderRadius: BorderRadius.circular(12),
    borderSide: BorderSide(color: border),
  );
  final heading = base.textTheme;
  TextStyle? display(TextStyle? style) => style?.copyWith(
    fontFamily: 'PlusJakartaSans',
    fontWeight: FontWeight.w700,
    letterSpacing: -0.6,
  );
  return base.copyWith(
    colorScheme: ColorScheme.fromSeed(
      seedColor: primary,
      brightness: brightness,
      surface: surface,
    ),
    scaffoldBackgroundColor: dark
        ? const Color(0xff0b0b0e)
        : const Color(0xfffcfcfb),
    textTheme: heading.copyWith(
      headlineLarge: display(heading.headlineLarge),
      headlineMedium: display(heading.headlineMedium),
      headlineSmall: display(heading.headlineSmall),
      titleLarge: display(heading.titleLarge),
      titleMedium: display(heading.titleMedium),
    ),
    dividerColor: border,
    appBarTheme: AppBarTheme(
      centerTitle: false,
      elevation: 0,
      scrolledUnderElevation: 0,
      backgroundColor: dark ? const Color(0xff0b0b0e) : const Color(0xfffcfcfb),
    ),
    cardTheme: CardThemeData(
      color: surface,
      elevation: 0,
      shape: shape,
      margin: EdgeInsets.zero,
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: surface,
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
      border: input,
      enabledBorder: input,
      focusedBorder: input.copyWith(
        borderSide: BorderSide(color: primary, width: 1.5),
      ),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: primary,
        foregroundColor: Colors.white,
        minimumSize: const Size(0, 44),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        textStyle: const TextStyle(
          fontFamily: 'DMSans',
          fontWeight: FontWeight.w600,
        ),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        minimumSize: const Size(0, 44),
        side: BorderSide(color: border),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
    ),
    bottomSheetTheme: BottomSheetThemeData(
      backgroundColor: surface,
      showDragHandle: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
    ),
    dialogTheme: DialogThemeData(
      backgroundColor: surface,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
    ),
  );
}

class TocketHeader extends StatelessWidget {
  final String title;
  final String? subtitle;
  final Widget? action;
  const TocketHeader({
    super.key,
    required this.title,
    this.subtitle,
    this.action,
  });
  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: 20),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Expanded(
              child: Text(
                title,
                style: Theme.of(context).textTheme.headlineMedium,
              ),
            ),
            if (action != null) action!,
          ],
        ),
        if (subtitle != null) ...[
          const SizedBox(height: 5),
          Text(subtitle!, style: TextStyle(color: mutedColor(context))),
        ],
      ],
    ),
  );
}

class TocketPanel extends StatelessWidget {
  final Widget child;
  final EdgeInsets padding;
  const TocketPanel({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(16),
  });
  @override
  Widget build(BuildContext context) => Container(
    decoration: BoxDecoration(
      color: surfaceColor(context),
      border: Border.all(color: borderColor(context)),
      borderRadius: BorderRadius.circular(16),
    ),
    padding: padding,
    child: child,
  );
}

Future<T?> showTocketPanel<T>(BuildContext context, WidgetBuilder builder) =>
    showModalBottomSheet<T>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      constraints: const BoxConstraints(maxWidth: 480),
      builder: (context) => Padding(
        padding: EdgeInsets.only(
          bottom: MediaQuery.viewInsetsOf(context).bottom,
        ),
        child: SafeArea(top: false, child: builder(context)),
      ),
    );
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
