"""Full-name validation for sign-up.

A name is one or more words made of letters (any alphabet, with accents and combining marks, so e.g. José, Müller or
Devanagari names work), joined by a single space, hyphen or apostrophe: "Mary-Jane Watson", "O'Connor", "Anne Marie".
Digits, symbols (@ # $ % ! * < > ...), tabs/newlines and doubled separators are refused. Leading/trailing whitespace is
not an error: it is trimmed, and the trimmed name is what gets stored.

The same rule is applied in the browser (src/utils/fullName.js); this copy is the one that cannot be bypassed.
"""

import unicodedata

MESSAGE = "Please enter a valid full name using letters, spaces, hyphens, or apostrophes."

_SEPARATORS = {" ", "-", "'", "’"}  # space, hyphen, straight and curly apostrophe


def _is_letter(ch: str) -> bool:
    return unicodedata.category(ch).startswith("L")


def _is_mark(ch: str) -> bool:
    return unicodedata.category(ch).startswith("M")


def normalise(name: str | None) -> str:
    return (name or "").strip()


def check(name: str | None) -> str | None:
    """Return None when the name is acceptable, otherwise the message to show."""
    text = normalise(name)
    if not text or not _is_letter(text[0]):
        return MESSAGE
    previous = text[0]
    for ch in text[1:]:
        if _is_letter(ch):
            pass
        elif _is_mark(ch):
            # An accent or vowel sign belongs to the letter before it; it cannot start a word.
            if not (_is_letter(previous) or _is_mark(previous)):
                return MESSAGE
        elif ch in _SEPARATORS:
            # A separator must follow a letter (or accent mark): never two in a row.
            if not (_is_letter(previous) or _is_mark(previous)):
                return MESSAGE
        else:
            return MESSAGE
        previous = ch
    # The name may not end on a separator, and needs at least two characters overall.
    if previous in _SEPARATORS or len(text) < 2:
        return MESSAGE
    return None
