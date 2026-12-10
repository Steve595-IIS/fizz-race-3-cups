import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHARACTER_ORDER,
  CHARACTER_SPRITES,
  EXCITED_CHIBI_CROPS,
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
