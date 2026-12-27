"""REC-25: the word put in place of another (case `sub` of tools/asr/bench.py) is another word: a word replaced by
itself is recited right, and no judge can catch it."""
import unicodedata


def bare(w):
    """The letters alone: no vowels or marks, one form of alif — what core/recite-check.js compares."""
    return ''.join('ا' if c in 'ٱأإآ' else c for c in w if not unicodedata.combining(c) and c != 'ـ')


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
