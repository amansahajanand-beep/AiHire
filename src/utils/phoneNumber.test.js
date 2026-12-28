import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeStoredPhone,
  parsePhoneForForm,
  phoneNumberError,
  phoneToE164,
} from './phoneNumber.js';

test('legacy 10-digit profiles continue to display as India +91', () => {
  assert.deepEqual(parsePhoneForForm('9876543210'), {
    countryCode: '+91',
    nationalNumber: '9876543210',
  });
  assert.equal(normalizeStoredPhone('9876543210'), '+919876543210');
});

test('international profile numbers retain their calling code when reopened', () => {
  assert.deepEqual(parsePhoneForForm('+447911123456'), {
    countryCode: '+44',
    nationalNumber: '7911123456',
  });
});

test('selected country code is included in the saved phone value', () => {
  assert.equal(phoneToE164('+1', '(415) 555-2671'), '+14155552671');
  assert.equal(phoneNumberError('+1', '4155552671'), '');
});

test('phone validation requires exactly 10 digits for every selected country code', () => {
  assert.equal(phoneNumberError('+44', '1234567890'), '');
  assert.match(phoneNumberError('+44', '123456789'), /exactly 10 digits/);
  assert.match(phoneNumberError('+91', '98765432101'), /exactly 10 digits/);
});
