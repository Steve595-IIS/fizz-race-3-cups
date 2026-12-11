import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHARACTER_ORDER,
  CHARACTER_SPRITES,
  EXCITED_CHIBI_CROPS,
  PERFECT_SIX_CLUB_NOTES,
  characterIdToEmoji,
  resolveCharacterByEmoji,
} from './characters.ts';

test('scientist and cat emojis resolve to Sayori sprite', () => {
  assert.equal(resolveCharacterByEmoji('🧑‍🔬').id, 'sayori');
  assert.equal(resolveCharacterByEmoji('🐱').id, 'sayori');
  assert.equal(resolveCharacterByEmoji('🧑‍🔬').src, CHARACTER_SPRITES.sayori.src);
});

test('dog, rabbit, and fox emojis resolve to Yuri, Natsuki, and Monika sprites', () => {
  assert.equal(resolveCharacterByEmoji('🐶').id, 'yuri');
  assert.equal(resolveCharacterByEmoji('🐰').id, 'natsuki');
  assert.equal(resolveCharacterByEmoji('🦊').id, 'monika');
});

test('characterIdToEmoji round-trips every character id cleanly', () => {
  for (const id of CHARACTER_ORDER) {
    const token = characterIdToEmoji(id);
    assert.equal(resolveCharacterByEmoji(token).id, id);
  }
});

test('excited chibi crops stay strictly inside their respective 2000px quadrants', () => {
  assert.ok(EXCITED_CHIBI_CROPS.sayori.sx + EXCITED_CHIBI_CROPS.sayori.sw <= 2000);
  assert.ok(EXCITED_CHIBI_CROPS.sayori.sy + EXCITED_CHIBI_CROPS.sayori.sh <= 2000);

  assert.ok(EXCITED_CHIBI_CROPS.natsuki.sx >= 2000);
  assert.ok(EXCITED_CHIBI_CROPS.natsuki.sy + EXCITED_CHIBI_CROPS.natsuki.sh <= 2000);

  assert.ok(EXCITED_CHIBI_CROPS.yuri.sx + EXCITED_CHIBI_CROPS.yuri.sw <= 2000);
  assert.ok(EXCITED_CHIBI_CROPS.yuri.sy >= 2000);

  assert.ok(EXCITED_CHIBI_CROPS.monika.sx >= 2000);
  assert.ok(EXCITED_CHIBI_CROPS.monika.sy >= 2000);
});

test('PERFECT_SIX_CLUB_NOTES contains all four club members with their 6/6 images and quotes', () => {
  assert.equal(PERFECT_SIX_CLUB_NOTES.length, 4);
  assert.deepEqual(
    PERFECT_SIX_CLUB_NOTES.map((m) => m.id),
    ['sayori', 'yuri', 'natsuki', 'monika'],
  );
  assert.equal(
    PERFECT_SIX_CLUB_NOTES[0].quote,
    "YAYYYY!! YOU GOT ALL 6 CORRECT!! You're a Chemistry genius!! I'm so proud of you!",
  );
  assert.equal(
    PERFECT_SIX_CLUB_NOTES[1].quote,
    'An absolutely perfect result... Your understanding of Chemistry is quite impressive. Congratulations!',
  );
  assert.equal(
    PERFECT_SIX_CLUB_NOTES[2].quote,
    "H-Hey! 6 out of 6?! Not bad! I guess you're actually smarter than you look...",
  );
  assert.equal(
    PERFECT_SIX_CLUB_NOTES[3].quote,
    "6/6! Perfect score! You really did it! Everyone, let's give our top student a round of applause! ♪",
  );
  for (const note of PERFECT_SIX_CLUB_NOTES) {
    assert.ok(note.src.startsWith('/assets/aistudio/'));
  }
});
