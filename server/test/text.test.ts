import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers.ts';
const { ageOf, clean, parsePhone, scan, validDate } = await import('../src/text.ts');
const { seal, open, totpAt } = await import('../src/crypto.ts');
const { config } = await import('../src/config.ts');

test('phone numbers in every common spelling', () => {
  for (const p of ['09121234567', '۰۹۱۲۱۲۳۴۵۶۷', '9121234567', '989121234567', '+98 912 123 4567', '00989121234567'])
    assert.equal(parsePhone(p), '+989121234567', p);
  assert.equal(parsePhone('+4915112345678'), '+4915112345678');
  for (const p of ['', '0912', '02188776655', '+98218877665', 'abc', '15112345678']) assert.equal(parsePhone(p), null, p);
});

test('age changes on the birthday, not before', () => {
  assert.equal(ageOf('2008-12-26', new Date('2026-12-25T12:00:00Z')), 17);
  assert.equal(ageOf('2008-12-26', new Date('2026-12-26T12:00:00Z')), 18);
  assert.equal(validDate('2001-02-29'), false);
});

test('scanner finds card numbers, links, contacts and abuse', () => {
  assert.ok(scan('۴۱۱۱ ۱۱۱۱ ۱۱۱۱ ۱۱۱۱').includes('money'));
  assert.ok(scan('می‌تونی برام پول بفرستی؟ یه واریز کوچیک').includes('money'));
  assert.ok(scan('بیا t.me/abcd').includes('link'));
  assert.ok(scan('شماره‌ام ۰۹۱۲ ۱۲۳ ۴۵۶۷').includes('contact'));
  assert.ok(scan('خیلی کثافتی، کثافت').includes('abuse'));
});

test('scanner leaves ordinary sentences alone', () => {
  for (const s of ['دوام این رابطه مهم است', 'اقوام ما شیراز هستند', 'دیروز ۳۵ کیلومتر رکاب زدم', 'کارتون قدیمی دوست دارم', 'قرار ساعت ۱۸:۳۰؟', 'بی‌شک می‌آیم'])
    assert.deepEqual(scan(s), [], s);
});

test('bidi tricks are stripped, half-spaces survive', () => assert.equal(clean(' می‌روم\u202e\u0007 '), 'می‌روم'));

test('ciphertext cannot be moved to another context or altered', () => {
  const c = seal('سلام', 'msg:1');
  assert.equal(open(c, 'msg:1'), 'سلام');
  assert.throws(() => open(c, 'msg:2'));
  c[c.length - 1]! ^= 1;
  assert.throws(() => open(c, 'msg:1'));
});

test('TOTP matches the RFC 6238 vector', () => assert.equal(totpAt('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', 1), '287082'));

test('keys have the right size', () => assert.equal(config.dataKey.length, 32));
