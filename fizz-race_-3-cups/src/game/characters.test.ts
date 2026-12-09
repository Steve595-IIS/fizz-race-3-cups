import test from 'node:test';
import assert from 'node:assert/strict';
import { CHARACTER_SPRITES, resolveCharacterByEmoji } from './characters.ts';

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
