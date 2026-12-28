import 'dart:typed_data';
import 'dart:ui' as ui;
import 'package:flutter/material.dart';
import 'backend.dart';

Future<Uint8List> wrappedCard(String title, List<String> lines, bool beta) async {
  final recorder = ui.PictureRecorder();
  final canvas = Canvas(recorder);
  final rect = const Rect.fromLTWH(0, 0, 1080, 1920);
  canvas.drawRect(rect, Paint()..shader = const LinearGradient(
    begin: Alignment.topLeft, end: Alignment.bottomRight,
    colors: [Color(0xff2462db), Color(0xff171032)],
  ).createShader(rect));
  double text(String value, double y, double size, FontWeight weight) {
    final painter = TextPainter(
      text: TextSpan(text: value, style: TextStyle(color: Colors.white, fontSize: size, fontWeight: weight)),
      textDirection: TextDirection.ltr, maxLines: 5, ellipsis: '…',
    )..layout(maxWidth: 920);
    painter.paint(canvas, Offset(80, y));
    final height = painter.height;
    painter.dispose();
    return height;
  }
  text('TOCKET WRAPPED', 110, 38, FontWeight.bold);
  double y = 330 + text(title, 330, 84, FontWeight.w900) + 70;
  for (final line in lines.take(5)) {
    if (y > 1600) break;
    y += text(line, y, 44, FontWeight.w500) + 24;
  }
  if (beta) text('Play Beta · Unverified participation', 1810, 30, FontWeight.w500);
  final picture = recorder.endRecording();
  final image = await picture.toImage(1080, 1920);
  final bytes = await image.toByteData(format: ui.ImageByteFormat.png);
  image.dispose(); picture.dispose();
  if (bytes == null) throw StateError('Could not export image.');
  return bytes.buffer.asUint8List();
}

Future<void> showWrappedExport(BuildContext context, String title, List<String> lines, bool beta) async {
  final bytes = await wrappedCard(title, lines, beta);
  if (!context.mounted) return;
  await showDialog<void>(context: context, builder: (dialog) => AlertDialog(
    title: const Text('Wrapped image preview'),
    content: SizedBox(width: 240, child: Image.memory(bytes, fit: BoxFit.contain)),
    actions: [
      TextButton(onPressed: () => Navigator.pop(dialog), child: const Text('Close')),
      TextButton(onPressed: () async {
        try { await Backend.channel.invokeMethod('saveWrappedImage', bytes); }
        catch (_) { if (dialog.mounted) ScaffoldMessenger.of(dialog).showSnackBar(const SnackBar(content: Text('Could not save image.'))); }
      }, child: const Text('Save image')),
      FilledButton(onPressed: () async {
        try { await Backend.channel.invokeMethod('shareWrappedImage', bytes); }
        catch (_) { if (dialog.mounted) ScaffoldMessenger.of(dialog).showSnackBar(const SnackBar(content: Text('Could not open sharing.'))); }
      }, child: const Text('Share image')),
    ],
  ));
}
