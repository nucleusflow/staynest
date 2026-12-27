import test from 'node:test';
import assert from 'node:assert/strict';
import './validation.js';

const V = globalThis.StaynestValidation;

test('email and phone validation accept valid formats and reject invalid ones', () => {
  assert.equal(V.isValidEmail('guest@staynest.in'), true);
  assert.equal(V.isValidEmail('invalid-email'), false);
  assert.equal(V.isValidPhone('+91 98200 11223'), true);
  assert.equal(V.isValidPhone('123'), false);
});

test('password validation requires length >= 8, letter, and digit', () => {
  assert.equal(V.validatePassword('short1').valid, false);
  assert.equal(V.validatePassword('onlyletters').valid, false);
  assert.equal(V.validatePassword('12345678').valid, false);
  assert.equal(V.validatePassword('Staynest2026').valid, true);
});

test('nightsBetween and calculateBookingTotal compute exact stay cost', () => {
  assert.equal(V.nightsBetween('2027-01-10', '2027-01-13'), 3);
  const res = V.calculateBookingTotal(8500, '2027-01-10', '2027-01-13');
  assert.equal(res.nights, 3);
  assert.equal(res.total, 25500);

  const invalid = V.calculateBookingTotal(8500, '2027-01-13', '2027-01-10');
  assert.equal(invalid.nights, 0);
  assert.equal(invalid.total, 0);
});

test('validateDates rejects past check-in and check-out <= check-in', () => {
  const past = V.validateDates('2026-12-20', '2026-12-22', '2026-12-27');
  assert.equal(past.valid, false);
  assert.ok(past.errors.checkIn);

  const reversed = V.validateDates('2026-12-30', '2026-12-29', '2026-12-27');
  assert.equal(reversed.valid, false);
  assert.ok(reversed.errors.checkOut);

  const ok = V.validateDates('2026-12-28', '2026-12-31', '2026-12-27');
  assert.equal(ok.valid, true);
});

test('datesOverlap and computeAvailableRooms guard inventory properly', () => {
  assert.equal(V.datesOverlap('2027-01-10', '2027-01-14', '2027-01-12', '2027-01-16'), true);
  // Adjacent check-out == next check-in does NOT overlap
  assert.equal(V.datesOverlap('2027-01-10', '2027-01-12', '2027-01-12', '2027-01-15'), false);

  const room = { id: 'r1', total_rooms: 2, max_guests: 3 };
  const bookings = [
    { room_id: 'r1', booking_status: 'Confirmed', check_in: '2027-01-10', check_out: '2027-01-14' },
    { room_id: 'r1', booking_status: 'Cancelled', check_in: '2027-01-10', check_out: '2027-01-14' },
    { room_id: 'r1', booking_status: 'Confirmed', check_in: '2027-01-12', check_out: '2027-01-15' },
  ];
  assert.equal(V.computeAvailableRooms(room, bookings, '2027-01-12', '2027-01-13'), 0);
  assert.equal(V.computeAvailableRooms(room, bookings, '2027-01-15', '2027-01-17'), 2);
});

test('validateGuests enforces positive integer within room capacity', () => {
  assert.equal(V.validateGuests(0, 2).valid, false);
  assert.equal(V.validateGuests(3, 2).valid, false);
  assert.equal(V.validateGuests(2, 2).valid, true);
});

test('escapeHTML and sanitizeUrl block XSS and dangerous URL schemes', () => {
  assert.equal(V.escapeHTML('<script>alert("x")</script>'), '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
  assert.equal(V.sanitizeUrl('javascript:alert(1)', 'fallback.jpg'), 'fallback.jpg');
  assert.equal(V.sanitizeUrl('assets/images/hotel-goa.jpg'), 'assets/images/hotel-goa.jpg');
  assert.equal(V.sanitizeUrl('https://example.com/room.jpg'), 'https://example.com/room.jpg');
});
