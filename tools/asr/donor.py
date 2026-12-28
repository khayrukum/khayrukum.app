"""REC-25: the word put in place of another (case `sub` of tools/asr/bench.py) is another word: a word replaced by
itself is recited right, and no judge can catch it."""
import re

SAME = {'\u0670': '\u0627', '\u0671': '\u0627', '\u0623': '\u0627', '\u0625': '\u0627', '\u0622': '\u0627', '\u0649': '\u064a', '\u0629': '\u0647', '\u0624': '\u0648', '\u0626': '\u064a', '\u0621': ''}


def bare(w):
    """What core/recite-check.js compares: its skeleton(), letter for letter (TST-149 holds the two together)."""
    return re.sub('[^\u0621-\u063f\u0641-\u064a]', '', ''.join(SAME.get(c, c) for c in w))


def other_word(words, j, word):
    """j, or the nearest place after it (round the end) whose word is not `word`; j when every word is the same.
    It takes nothing from the bench's random numbers: every other clip stays as it was measured before."""
    return next((i % len(words) for i in range(j, j + len(words)) if bare(words[i % len(words)]) != bare(word)), j)


def selftest():
    a, b = 'باب', 'دار'
    assert other_word([a, b, a], 1, a) == 1, 'another word already: kept'
    assert other_word([a, b, a], 0, a) == 1 and other_word([b, a, a], 1, a) == 0, 'the next one, round the end'
    assert other_word(['بَابٌ', b], 0, a) == 1, 'the same letters with other vowels are the same word'
    assert other_word([a, a], 1, a) == 1, 'nothing else to take'
    print('donor: selftest ok')


if __name__ == '__main__':
    selftest()
