#!/usr/bin/env python3
"""The words of a film as rows, before anything is drawn.

  rows.py write <folder> ...   words.txt in the folder becomes WORDS.md, and exam.txt, if it is there, EXAM.md
  rows.py hear <folder> [2]    WORDS.md as a viewer hears it: up to the first time to think, or the stretch after it
  rows.py exam <folder>        the questions of EXAM.md without their answers

A line of words.txt is one of these; all others are copied, such as '## Part 1: ...' and notes. One row is one sentence.

  n: the sentence || the picture at its end     n is the narrator, l the learner
  think 8 || the picture                        the listener of the exam answers here; the film goes on
  pause 2 || the picture                        nobody speaks for 2 s

'@crash n: ...' gives a row a name. {crash} is then its number, in both files, also after a row was put in before it.
{=The shop saves} is the number of the one sentence that begins so.

In exam.txt a question begins with '1. ' and its answer, on a line below it, with '*Best:*'.
"""
import re
import sys
from pathlib import Path

VOICES = {'n': 'narrator', 'l': 'learner'}
HEAD = ['| # | Voice | Sentence | The picture at its end |', '|---|---|---|---|']
SENTENCE = re.compile(r'(?:@(\w+) )?([nl]): (.+?) \|\| (.+)')
REST = re.compile(r'(think|pause) (\d+) \|\| (.+)')
TWO_SENTENCES = re.compile(r'[.?!] +[A-Z]')
NEARLY_A_ROW = re.compile(r'(@\w+ +)?\w ?: |@\w+ |(think|pause) \d')

ROW = re.compile(r'\| (\d+) \| (.+?) \| (.+) \| (.+) \|')
REST_ROW = re.compile(r'\| \| \| \*\*`(think|pause) (\d+)`\*\* \| (.+) \|')
QUESTION = re.compile(r'\d+\. ')
ANSWER = re.compile(r'\s*\*Best:\*')


def read(file):
    if not file.is_file():
        sys.exit(f'there is no file {file}')
    return file.read_text(encoding='utf-8')


def cell(text):
    return text.replace('|', r'\|')


def plain(cells):
    return [text.replace(r'\|', '|') for text in cells]


def read_rows(source):
    """The lines of WORDS.md, the sentences, and the number of each row that has a name."""
    lines, sentences, names = [], [], {}
    in_table = False
    for number, line in enumerate(read(source).splitlines(), 1):
        sentence, rest = SENTENCE.fullmatch(line), REST.fullmatch(line)
        if not sentence and not rest:
            if NEARLY_A_ROW.match(line):
                sys.exit(f"{source}, line {number}: a row is 'n: sentence || picture', 'think 8 || picture' or 'pause 2 || picture'")
            in_table = False
            lines.append(line)
            continue
        if not in_table:
            lines += HEAD
            in_table = True
        if rest:
            kind, seconds, picture = rest.groups()
            lines.append(f'| | | **`{kind} {seconds}`** | {cell(picture)} |')
            continue
        name, voice, words, picture = sentence.groups()
        sentences.append(words)
        if name in names:
            sys.exit(f'{source}, line {number}: two rows are called @{name}')
        if name:
            names[name] = len(sentences)
        lines.append(f'| {len(sentences)} | {VOICES[voice]} | {cell(words)} | {cell(picture)} |')
    return lines, sentences, names


def with_numbers(text, sentences, names, file):
    def of_name(match):
        if match[1] not in names:
            sys.exit(f'{file}: no row is called {match[0]}')
        return str(names[match[1]])

    def of_beginning(match):
        rows = [n for n, words in enumerate(sentences, 1) if words.startswith(match[1])]
        if len(rows) != 1:
            sys.exit(f'{file}: {len(rows)} sentences begin as {match[0]} says')
        return str(rows[0])

    return re.sub(r'\{=([^}]+)\}', of_beginning, re.sub(r'\{(\w+)\}', of_name, text))


def write(folder):
    source, exam = folder / 'words.txt', folder / 'exam.txt'
    lines, sentences, names = read_rows(source)
    text = '\n'.join(lines) + '\n'
    (folder / 'WORDS.md').write_text(with_numbers(text, sentences, names, source), encoding='utf-8')
    if exam.exists():
        (folder / 'EXAM.md').write_text(with_numbers(read(exam), sentences, names, exam), encoding='utf-8')
    print(f"{folder / 'WORDS.md'}, rows: {len(sentences)}")
    double = [str(n) for n, words in enumerate(sentences, 1) if TWO_SENTENCES.search(words)]
    if double:
        print(f"more than one sentence: {', '.join(double)}. Give each its own row and picture")


def hear(folder, wanted):
    stretch, heading, heard = 1, None, False
    for line in read(folder / 'WORDS.md').splitlines():
        row, rest = ROW.fullmatch(line), REST_ROW.fullmatch(line)
        if line.startswith('#'):
            heading = line.strip('# ')
        elif row and stretch == wanted:
            if heading:
                print(f'\n{heading}')
            number, voice, words, picture = plain(row.groups())
            print(f'{number:>4} {voice}: {words}\n       [{picture}]')
            heading, heard = None, True
        elif row:
            heading = None
        elif rest:
            kind, seconds, picture = plain(rest.groups())
            if stretch == wanted:
                print(f'     nobody speaks for {seconds} s\n       [{picture}]')
                heard = True
            if kind == 'think' and stretch == wanted:
                print(f'\nTime to think. Write your own answer down now, then ask for stretch {wanted + 1}.')
                return
            stretch += kind == 'think'
    print('\nThe film ends here.' if heard else f'There is no stretch {wanted}.')


def exam(folder):
    questions = []
    in_answer = False
    for line in read(folder / 'EXAM.md').splitlines():
        if QUESTION.match(line):
            questions.append([])
            in_answer = False
        elif ANSWER.match(line):
            in_answer = True
            if questions:
                questions[-1].append(None)
        if questions and not in_answer:
            questions[-1].append(line)
    for number, lines in enumerate(questions, 1):
        if None not in lines:
            sys.exit(f"question {number} has no line that begins with *Best:*, so its answer cannot be left out")
    for lines in questions:
        print('\n'.join(line for line in lines if line))


def main(words):
    if not words:
        print(__doc__.strip())
        return
    command, folders = words[0], [Path(word) for word in words[1:]]
    if command == 'write' and folders:
        for folder in folders:
            write(folder)
    elif command == 'hear' and len(folders) == 1:
        hear(folders[0], 1)
    elif command == 'hear' and len(folders) == 2 and words[2].isdigit():
        hear(folders[0], int(words[2]))
    elif command == 'exam' and len(folders) == 1:
        exam(folders[0])
    else:
        sys.exit(__doc__)


main(sys.argv[1:])
