import 'package:shamsi_date/shamsi_date.dart';

String fa(Object n) => '$n'.replaceAllMapped(RegExp(r'\d'), (m) => '۰۱۲۳۴۵۶۷۸۹'[int.parse(m[0]!)]);

/// Persian and Arabic digits to Latin ones.
String digits(String s) => String.fromCharCodes(s.runes.map((r) => r >= 0x6f0 && r <= 0x6f9 ? r - 0x6f0 + 48 : r >= 0x660 && r <= 0x669 ? r - 0x660 + 48 : r));

const months = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];

/// Jalali parts to a date, or null when there is no such day.
DateTime? birthDate(String y, String m, String d) {
  final p = [y, m, d].map((x) => int.tryParse(digits(x.trim()))).toList();
  if (p.contains(null) || p[0]! < 1280 || p[0]! > 1450 || p[1]! < 1 || p[1]! > 12 || p[2]! < 1) return null;
  if (p[2]! > Jalali(p[0]!, p[1]!).monthLength) return null;
  return Jalali(p[0]!, p[1]!, p[2]!).toDateTime();
}

String iso(DateTime d) => '${d.year}-${'${d.month}'.padLeft(2, '0')}-${'${d.day}'.padLeft(2, '0')}';
int ageOf(DateTime born, [DateTime? at]) {
  final now = at ?? DateTime.now();
  return now.year - born.year - ((now.month, now.day).before((born.month, born.day)) ? 1 : 0);
}

extension on (int, int) {
  bool before((int, int) o) => $1 < o.$1 || ($1 == o.$1 && $2 < o.$2);
}

DateTime _local(String s) => DateTime.parse(s).toLocal();
String clock(String s) => fa('${'${_local(s).hour}'.padLeft(2, '0')}:${'${_local(s).minute}'.padLeft(2, '0')}');
String fullDate(String s) {
  final j = Jalali.fromDateTime(_local(s));
  return '${fa(j.day)} ${months[j.month - 1]} ${fa(j.year)}';
}

String day(String s) {
  final d = _local(s), now = DateTime.now();
  final gap = DateTime.utc(now.year, now.month, now.day).difference(DateTime.utc(d.year, d.month, d.day)).inDays;
  if (gap == 0) return 'امروز';
  if (gap == 1) return 'دیروز';
  final j = Jalali.fromDateTime(d);
  return '${fa(j.day)} ${months[j.month - 1]}';
}

String when(String s) => day(s) == 'امروز' ? clock(s) : day(s);
String money(int amount, String currency) =>
    currency == 'IRR' ? '${fa((amount ~/ 10).toString().replaceAllMapped(RegExp(r'\B(?=(\d{3})+$)'), (_) => ','))} تومان' : '${fa((amount / 100).toStringAsFixed(2))} یورو';
