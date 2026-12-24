"""Numbers, codes and amounts as they are said."""

import re

from word_lists import is_common

SMALL_NUMBERS = """
    zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen
    sixteen seventeen eighteen nineteen
    """.split()
TENS = "x x twenty thirty forty fifty sixty seventy eighty ninety".split()
LARGE_NUMBERS = ((10**9, "billion"), (10**6, "million"), (1000, "thousand"))
UNITS = {
    "ms": "milliseconds",
    "s": "seconds",
    "gb": "gigabytes",
    "mb": "megabytes",
    "kb": "kilobytes",
    "tb": "terabytes",
    "hz": "hertz",
    "fps": "frames per second",
    "x": "times",
    "k": "thousand",
}
CAPITALS = re.compile(r"[A-Z]{2,6}")


def one_by_one(digits):
    return " ".join(SMALL_NUMBERS[int(digit)] for digit in digits)


def number(n):
    if n < 20:
        return SMALL_NUMBERS[n]
    if n < 100:
        return TENS[n // 10] + (f" {SMALL_NUMBERS[n % 10]}" if n % 10 else "")
    if n < 1000:
        return f"{SMALL_NUMBERS[n // 100]} hundred" + (f" {number(n % 100)}" if n % 100 else "")
    size, name = next(large for large in LARGE_NUMBERS if n >= large[0])
    return f"{number(n // size)} {name}" + (f" {number(n % size)}" if n % size else "")


def _in_pairs(n):
    """8080 "eighty eighty", 1905 "nineteen oh five", 1900 "nineteen hundred"."""
    rest = n % 100
    if not rest:
        return f"{number(n // 100)} hundred"
    return f"{number(n // 100)} {'oh ' if rest < 10 else ''}{number(rest)}"


def digits(text):
    """A written number as words: 3,200 / 99.9% / $5 / 200ms / 8080 (a bare four-digit number is
    read in pairs, like a year or a port)."""
    match = re.fullmatch(r"(\$?)([\d,]*\d)(?:\.(\d+))?(%|[A-Za-z]{1,3})?", text)
    if not match:
        return None
    dollar, whole, decimals, unit = match.groups()
    if unit and unit != "%" and unit.lower() not in UNITS:
        return None
    n = int(whole.replace(",", ""))
    if n >= 10**12:
        return one_by_one(str(n))
    is_bare = len(whole) == 4 and "," not in whole and not (dollar or decimals or unit)
    is_paired = is_bare and n >= 1100 and n % 1000 and not 2000 <= n < 2010
    said = _in_pairs(n) if is_paired else number(n)
    if decimals:
        said += f" point {one_by_one(decimals)}"
    if dollar:
        said += " dollars"
    if unit:
        said += " percent" if unit == "%" else f" {UNITS[unit.lower()]}"
    return said


def status(text, about_web=False):
    """A status code with a nought in its middle, as it is said: 401 "four oh one"; one of 200 to
    399 only in a line that speaks of codes, as 301 may be a count."""
    if not re.fullmatch(r"[2-5]0[1-9]" if about_web else r"[45]0[1-9]", text):
        return None
    return f"{SMALL_NUMBERS[int(text[0])]} oh {SMALL_NUMBERS[int(text[2])]}"


def _bytes(said, sounds, heard):
    return f"{said} byte", [f"{sound} b aɪ t" for sound in sounds], f"{heard}b[iy]te"


# quantities as Kubernetes writes them, told apart by their capitals: as the voice says the unit,
# its sounds, and how an ear may write it
AMOUNTS = {
    "Ki": _bytes("kibby", ["k ɪ b i"], "k[ie]b+(i|y|ie|ey|e)"),
    "Mi": _bytes("mebby", ["m ɛ b i", "m eɪ b i"], "m[aei]b+(i|y|ie|ey|e)"),
    "Gi": _bytes("gibby", ["ɡ ɪ b i"], "g[ie]b+(i|y|ie|ey|e)"),
    "Ti": _bytes("tebby", ["t ɛ b i"], "t[aei]b+(i|y|ie|ey|e)"),
    "m": (
        "milli core",
        ["m ɪ l i k oːɹ", "m ɪ l ɪ k oːɹ", "m ɪ l ə k oːɹ", "m ɪ l i k ɔːɹ"],
        "mill?(i|y|ie|e|a)co(re?|ar)",
    ),
}
LEAST_MILLICORES = 50


def amount(text, about_cpu=False):
    """512Mi, 1.5Gi, 100m (thousandths of a CPU: from 50 on, or in a line that speaks of one):
    as it is said, the sounds of its unit, and a pattern of what an ear writes for all of it."""
    match = re.fullmatch(r"(?:([\d,]*\d)(?:\.(\d+))?)?(Ki|Mi|Gi|Ti|m)B?", text)
    if not match:
        return None
    whole, decimals, unit = match.groups()
    if text.endswith("B") and (unit == "m" or not whole):
        return None
    if unit == "m":
        is_cpu = whole and (about_cpu or float(whole.replace(",", "")) >= LEAST_MILLICORES)
        if not is_cpu:
            return None
    said, sounds, heard = AMOUNTS[unit]
    is_one = whole == "1" and not decimals
    if not is_one:
        said += "s"
        sounds = [f"{sound} {'z' if unit == 'm' else 's'}" for sound in sounds]
        heard += "s"
    if not whole:
        return said, sounds, heard
    count = number(int(whole.replace(",", "")))
    if decimals:
        count += f" point {one_by_one(decimals)}"
    as_words = re.sub(r"\W", "", count).replace("hundred", "hundred(and)?")
    as_digits = re.sub(r"\D", "", text)
    return f"{count} {said}", sounds, f"({as_words}|{as_digits}){heard}"


def _is_word(letters, terms):
    if letters.lower() in terms:
        return True
    if len(letters) <= 2:
        return False
    return is_common(letters) or (len(letters) > 3 and bool(re.search("[aeiouy]", letters.lower())))


def _digits_inside(text, sign_by_sign):
    n = int(text)
    if sign_by_sign or text[0] == "0" or len(text) > 4:
        return one_by_one(text)
    if len(text) == 3 and n % 100 > 9:
        return f"{number(n // 100)} {number(n % 100)}"
    return digits(text)


def letters_and_digits(text, terms):
    """Both in one word: p99 "P ninety nine", base64 "base sixty four", c09 "C zero nine", and an
    id such as 4e2 sign by sign, "four E two"."""
    parts = re.findall(r"[A-Za-z]+|\d+|\.", text)
    has_both = re.search(r"\d", text) and re.search(r"[A-Za-z]", text)
    is_ordinal = re.fullmatch(r"\d*(1st|2nd|3rd|\dth)", text.lower())
    if "".join(parts) != text or not has_both or is_ordinal:
        return None
    sign_by_sign = len(parts) > 2 and "." not in parts
    said = []
    for part in parts:
        if part == ".":
            said.append("point")
        elif part.isdigit():
            said.append(_digits_inside(part, sign_by_sign))
        elif _is_word(part, terms):
            said.append(terms.get(part.lower(), {}).get("say", part))
        else:
            said.append(" ".join(part.upper()))
    return " ".join(said)
