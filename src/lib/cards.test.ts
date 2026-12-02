import { describe, expect, it } from 'vitest'
import {
  applyCardEdits,
  applyGrade,
  cardEditDraft,
  createKnowledgeCard,
  draftSentenceCard,
  draftWordCard,
  appendExample,
  editKeyAction,
  exampleCountLabel,
  exampleLabel,
  isSameCard,
  listedExamples,
  prefillNewWord,
  cardRemovePrompt,
  exampleRemovePrompt,
  removeExample,
  reviewBackNote,
  nextExampleIndex,
  reviewSentence,
  selectExample,
  resetCardSchedule,
  suspendCard,
  unsuspendCard,
  withFirstExample,
  withNewWordFields,
  type CardDraft,
} from './cards.ts'
import { memoryStore } from './db.ts'
import { explanationWithMeaning } from './explain.ts'
import type { AnalyzedToken } from './tokens.ts'

const hoshuu: AnalyzedToken = {
  surface: '補習',
  lemma: '補習',
  reading: 'ほしゅう',
  pos: '名詞',
  posDetail: 'サ変接続',
  conjugatedType: '*',
  conjugatedForm: '*',
  segments: [{ text: '補習', ruby: 'ほしゅう' }],
  clickable: true,
}

const sentence = '今日の補習、サボるつもりだった。'

function draft(): CardDraft {
  return draftWordCard({
    tokens: [hoshuu],
    index: 0,
    sentence,
    speaker: '透',
    scriptTitle: '図工室の窓',
    deckId: 'shiori',
  })
}

describe('draftWordCard', () => {
  it('builds a word card from the dictionary form', () => {
    const card = draft()
    expect(card.kind).toBe('word')
    expect(card.lemma).toBe('補習')
    expect(card.reading).toBe('ほしゅう')
    expect(card.meaning).toContain('补习')
    expect(card.sentence).toBe(sentence)
    expect(card.explanation).toContain('课外补习')
    expect(card.speaker).toBe('透')
  })
})

describe('unknown words', () => {
  it('keeps a reading and a sentence-based note', () => {
    const token: AnalyzedToken = {
      surface: '銀河',
      lemma: '銀河',
      reading: 'ぎんが',
      pos: '名詞',
      posDetail: '一般',
      conjugatedType: '*',
      conjugatedForm: '*',
      segments: [{ text: '銀河', ruby: 'ぎんが' }],
      clickable: true,
    }
    const card = draftWordCard({
      tokens: [token],
      index: 0,
      sentence: '銀河が見える。',
      deckId: 'shiori',
    })
    expect(card.meaning).toContain('ぎんが')
    expect(card.meaning).not.toContain('词表未收录')
    expect(card.explanation).toContain('名词')
    expect(card.explanation).toContain('ぎんが')
    expect(card.surface).toBe('銀河')
  })
})

describe('draftSentenceCard', () => {
  it('keeps the sentence and a gloss list', () => {
    const card = draftSentenceCard({
      tokens: [hoshuu],
      sentence,
      deckId: 'shiori',
      scriptTitle: '図工室の窓',
    })
    expect(card.kind).toBe('sentence')
    expect(card.lemma).toBe(sentence)
    expect(card.meaning).toContain('補習')
    expect(card.reading).toContain('ほしゅう')
  })
})

describe('createKnowledgeCard', () => {
  const now = new Date('2026-04-01T00:00:00.000Z')

  it('starts as a new FSRS card due immediately', () => {
    const card = createKnowledgeCard(draft(), now, 'card-1')
    expect(card.id).toBe('card-1')
    expect(card.createdAt).toBe(now.toISOString())
    expect(card.fsrs.reps).toBe(0)
    expect(card.fsrs.lapses).toBe(0)
    expect(card.fsrs.state).toBe(0)
    expect(new Date(card.fsrs.due).getTime()).toBeLessThanOrEqual(now.getTime())
  })

  it('treats the same lemma and sentence in one deck as the same card', () => {
    const card = createKnowledgeCard(draft(), now, 'card-1')
    expect(isSameCard(card, draft())).toBe(true)
    expect(isSameCard(card, { ...draft(), deckId: 'other' })).toBe(false)
    expect(isSameCard(card, { ...draft(), kind: 'sentence' })).toBe(false)
  })

  it('records a grade onto the card', () => {
    const card = createKnowledgeCard(draft(), now, 'card-1')
    const next = applyGrade(card, 'good', now)
    expect(next.id).toBe(card.id)
    expect(next.fsrs.reps).toBe(1)
    expect(new Date(next.fsrs.due).getTime()).toBeGreaterThan(now.getTime())
    expect(card.fsrs.reps).toBe(0)
  })
})

describe('card removal', () => {
  it('says the card and its review progress leave the deck', () => {
    expect(cardRemovePrompt('傘')).toBe('这会从这一叠移出「傘」。复习进度也一起走。')
    expect(cardRemovePrompt('  ')).toBe('这会从这一叠移出这张卡。复习进度也一起走。')
  })
})

describe('card edits', () => {
  const now = new Date('2026-04-01T00:00:00.000Z')

  it('saves reading, gloss, and a note without touching the schedule', async () => {
    const card = createKnowledgeCard(draft(), now, 'card-1')
    const saved = applyCardEdits(card, { reading: 'ほしゅう', meaning: '课外补习', note: '学校里的说法' })
    expect(saved.reading).toBe('ほしゅう')
    expect(saved.meaning).toBe('课外补习')
    expect(saved.note).toBe('学校里的说法')
    expect(saved.fsrs).toBe(card.fsrs)
    expect(reviewBackNote(saved, true)).toBe('学校里的说法')
    expect(reviewBackNote(saved, false)).toBeNull()
    expect(reviewBackNote(card, true)).toBeNull()
    const store = memoryStore()
    await store.saveCard(saved)
    const loaded = await store.load()
    expect(loaded.cards[0]?.note).toBe('学校里的说法')
    expect(loaded.cards[0]?.meaning).toBe('课外补习')
    expect(loaded.cards[0]?.fsrs).toEqual(card.fsrs)
  })

  it('keeps a later edit of reading, gloss, and note on the review back', () => {
    const card = createKnowledgeCard(draft(), now, 'card-1')
    const saved = applyCardEdits(card, { reading: 'いっしょ', meaning: '一起', note: '两个人留下来' })
    const edited = applyCardEdits(saved, { reading: 'いっしょ', meaning: '一块儿', note: '留在图工室' })
    expect(edited.reading).toBe('いっしょ')
    expect(edited.meaning).toBe('一块儿')
    expect(edited.note).toBe('留在图工室')
    expect(edited.explanation).toBe(saved.explanation)
    expect(explanationWithMeaning(edited.explanation, edited.meaning)).toContain('一块儿')
    expect(explanationWithMeaning(edited.explanation, edited.meaning)).not.toContain('课外补习')
    expect(edited.fsrs).toBe(card.fsrs)
    expect(edited.fsrs).toBe(saved.fsrs)
    expect(reviewBackNote(edited, true)).toBe('留在图工室')
    expect(reviewBackNote(edited, false)).toBeNull()
  })

  it('cancel keeps the card as it was', () => {
    const card = createKnowledgeCard(draft(), now, 'card-1')
    const draftEdits = cardEditDraft(card)
    const touched = { ...draftEdits, meaning: '临时改动', note: '不保存' }
    expect(touched.meaning).not.toBe(card.meaning)
    expect(cardEditDraft(card)).toEqual({ reading: card.reading, meaning: card.meaning, note: '' })
    expect(card.note).toBeUndefined()
  })
})

describe('prefillNewWord', () => {
  it('prefills tokenizer reading and the lexicon gloss', () => {
    const base = draft()
    const fields = prefillNewWord({
      tokenReading: base.reading,
      lexiconReading: 'ほしゅう',
      lexiconMeanings: ['课外补习'],
      localExplanation: '这句更长的讲解。',
    })
    expect(fields).toEqual({ reading: 'ほしゅう', meaning: '课外补习', note: '' })
    const card = withNewWordFields(base, fields)
    expect(card.reading).toBe(base.reading)
    expect(card.meaning).toBe(base.meaning)
    expect(card.note).toBeUndefined()
  })

  it('uses the local explanation when the lexicon has no gloss', () => {
    const explanation = '这句里「銀河」读作「ぎんが」，是名词。'
    expect(
      prefillNewWord({ tokenReading: 'ぎんが', localExplanation: explanation }),
    ).toEqual({ reading: 'ぎんが', meaning: explanation, note: '' })
  })

  it('keeps a custom reading, gloss, and note', () => {
    const card = withNewWordFields(draft(), { reading: 'てがみ', meaning: '书信', note: '站台上的信' })
    expect(card.reading).toBe('てがみ')
    expect(card.meaning).toBe('书信')
    expect(card.note).toBe('站台上的信')
  })
})

describe('examples', () => {
  const now = new Date('2026-04-01T00:00:00.000Z')

  it('adds the current line, appends another, and does not duplicate it', () => {
    const first = withFirstExample(draft())
    const card = createKnowledgeCard(first, now, 'card-1')
    expect(listedExamples(card).map((item) => item.sentence)).toEqual([sentence])
    expect(exampleLabel(listedExamples(card), sentence)).toBe('已收入此句')
    expect(exampleLabel(listedExamples(card), '別の文。')).toBe('收入此句')
    const added = appendExample(card, { sentence: '別の文。', sentenceReading: 'べつのぶん', speaker: '透' })
    expect(added.fsrs).toBe(card.fsrs)
    expect(added.id).toBe(card.id)
    expect(reviewSentence(added)).toBe('別の文。')
    expect(listedExamples(added)).toHaveLength(2)
    expect(appendExample(added, { sentence: '別の文。', sentenceReading: 'べつのぶん', speaker: '透' })).toBe(added)
    expect(exampleLabel(listedExamples(added), '別の文。')).toBe('已收入此句')
    expect(exampleCountLabel(listedExamples(added).length)).toBe('2 条例句')
    const switched = selectExample(added, 0)
    expect(reviewSentence(switched)).toBe(sentence)
    expect(switched.fsrs).toBe(added.fsrs)
    const only = removeExample(switched, 1)
    expect(only.sentence).toBe(sentence)
    expect(listedExamples(only)).toHaveLength(1)
    expect(exampleRemovePrompt(listedExamples(only).length)).toBeNull()
    expect(removeExample(only, 0)).toBe(only)
    expect(only.id).toBe(card.id)
    expect(only.fsrs).toBe(card.fsrs)
    expect(exampleRemovePrompt(listedExamples(added).length)).toBe('这会移出这一句。')
    const step = nextExampleIndex(added)
    expect(step).toBe(0)
    const shown = selectExample(added, step)
    expect(reviewSentence(shown)).toBe(sentence)
    expect(shown.fsrs).toBe(added.fsrs)
    expect(nextExampleIndex(only)).toBe(-1)
  })

  it('asks before dropping one sentence and refuses the last one', () => {
    expect(exampleRemovePrompt(2)).toBe('这会移出这一句。')
    expect(exampleRemovePrompt(1)).toBeNull()
    expect(exampleRemovePrompt(0)).toBeNull()
  })
})

describe('suspendCard', () => {
  it('leaves the schedule untouched and can be restored', () => {
    const now = new Date('2026-04-01T00:00:00.000Z')
    const card = createKnowledgeCard(draft(), now, 'card-1')
    const graded = applyGrade(card, 'good', now)
    const held = suspendCard(graded)
    expect(held.suspended).toBe(true)
    expect(held.fsrs).toBe(graded.fsrs)
    expect(held.fsrs.reps).toBe(1)
    const back = unsuspendCard(held)
    expect(back.suspended).toBe(false)
    expect(back.fsrs).toBe(graded.fsrs)
    const noted = { ...graded, note: '窗边的注', meaning: '窗户' }
    const reset = resetCardSchedule(noted, now)
    expect(reset.lemma).toBe(noted.lemma)
    expect(reset.meaning).toBe('窗户')
    expect(reset.note).toBe('窗边的注')
    expect(reset.sentence).toBe(noted.sentence)
    expect(reset.fsrs.reps).toBe(0)
    expect(reset.fsrs.lapses).toBe(0)
    expect(reset.fsrs.state).toBe(0)
  })
})

describe('editKeyAction', () => {
  it('saves from reading or gloss, breaks a line in the note, and cancels on escape', () => {
    expect(editKeyAction('Enter', 'reading')).toBe('save')
    expect(editKeyAction('Enter', 'meaning')).toBe('save')
    expect(editKeyAction('Enter', 'note')).toBe('newline')
    expect(editKeyAction('Escape', 'note')).toBe('cancel')
    expect(editKeyAction('a', 'reading')).toBe('none')
  })
})
