// Run with: node --test src/utils/fullName.test.js   (Node's built-in runner, no extra package)
import test from 'node:test';
import assert from 'node:assert/strict';
import { FULL_NAME_MESSAGE, normaliseFullName, validateFullName } from './fullName.js';

const VALID = [
  'John Smith', 'Rahul Sharma', 'Mary-Jane Watson', "O'Connor", 'O’Connor', 'José García', 'Anne Marie',
  'Müller', 'Zoë', 'Åsa Öberg', '李小龍', 'राहुल शर्मा', 'Jean-Luc Picard', 'Al', 'José Garcia',
];
const INVALID = [
  'John@Smith', 'Rahul#123', '@@@', '123456', 'John!', '<script>alert(1)</script>', '', ' ', '      ',
  'John Smith 3rd', 'John$', '50%', 'Ann*', 'a<b', 'John  Smith', 'Mary--Jane', '-John', 'John-', "'John", "John'",
  'John - Smith', 'J', 'John\tSmith', 'John\nSmith', 'John Smith', '_John', 'Jo_hn', '́John', 'A'.repeat(121),
];

for (const name of VALID) test(`accepts ${JSON.stringify(name)}`, () => assert.equal(validateFullName(name), ''));
for (const name of INVALID) {
  test(`refuses ${JSON.stringify(name.slice(0, 30))}`, () => assert.equal(validateFullName(name), FULL_NAME_MESSAGE));
}

test('surrounding spaces are trimmed, not refused', () => {
  assert.equal(validateFullName('  John Smith  '), '');
  assert.equal(normaliseFullName('  John Smith  '), 'John Smith');
});
test('null and undefined are refused', () => {
  assert.equal(validateFullName(null), FULL_NAME_MESSAGE);
  assert.equal(validateFullName(undefined), FULL_NAME_MESSAGE);
});
