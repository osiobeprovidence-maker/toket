import 'package:flutter_test/flutter_test.dart';
import 'package:tocketapk/ui.dart';

void main() {
  test('formats event dates and times', () {
    expect(dateString(DateTime(2027, 1, 9)), '2027-01-09');
    expect(prettyDate('2027-01-09'), 'Jan 9, 2027');
    expect(prettyTime('19:05', false), '7:05 PM');
    expect(prettyTime('19:05', true), '19:05');
    expect(ticketDate('invalid'), isNull);
  });
}
