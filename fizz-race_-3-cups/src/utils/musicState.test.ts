import test from 'node:test';
import assert from 'node:assert/strict';
import { MUSIC_TRACKS, resolveMusicCue } from './musicState.ts';

test('Main Theme plays without looping on menu and lobby only', () => {
  assert.deepEqual(resolveMusicCue('start', null), {
    track: 'main_theme',
    loop: false,
    src: MUSIC_TRACKS.main_theme,
  });

  assert.deepEqual(resolveMusicCue('start', 'lobby'), {
    track: 'main_theme',
    loop: false,
    src: MUSIC_TRACKS.main_theme,
  });
});

test('Okay everyone plays on a loop during active solo and multiplayer play', () => {
  assert.deepEqual(resolveMusicCue('solo_game', null), {
    track: 'okay_everyone',
    loop: true,
    src: MUSIC_TRACKS.okay_everyone,
  });

  for (const status of ['picking', 'revealing', 'round_result'] as const) {
    assert.deepEqual(resolveMusicCue('start', status), {
      track: 'okay_everyone',
      loop: true,
      src: MUSIC_TRACKS.okay_everyone,
    });
  }
});

test('Your Reality plays without looping on solo and multiplayer results', () => {
  assert.deepEqual(resolveMusicCue('solo_fin', null), {
    track: 'your_reality',
    loop: false,
    src: MUSIC_TRACKS.your_reality,
  });

  assert.deepEqual(resolveMusicCue('start', 'finished'), {
    track: 'your_reality',
    loop: false,
    src: MUSIC_TRACKS.your_reality,
  });
});

test('Dreams of Love and Literature loops on Extended Rate Law Boardwork', () => {
  assert.deepEqual(resolveMusicCue('extended', null), {
    track: 'dreams_of_love',
    loop: true,
    src: MUSIC_TRACKS.dreams_of_love,
  });

  // Even when entering Extended Boardwork from a finished multiplayer room
  assert.deepEqual(resolveMusicCue('extended', 'finished'), {
    track: 'dreams_of_love',
    loop: true,
    src: MUSIC_TRACKS.dreams_of_love,
  });
});
