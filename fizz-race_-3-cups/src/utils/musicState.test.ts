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

  // Even if coming from a 0/6 finished room, Extended Boardwork plays Dreams of Love and Literature
  assert.deepEqual(resolveMusicCue('extended', 'finished', true), {
    track: 'dreams_of_love',
    loop: true,
    src: MUSIC_TRACKS.dreams_of_love,
  });
});

test('Sayo-nara plays without looping only when finishing with absolute 0 out of 6 in solo or multiplayer', () => {
  assert.deepEqual(resolveMusicCue('solo_fin', null, true), {
    track: 'sayonara',
    loop: false,
    src: MUSIC_TRACKS.sayonara,
  });

  assert.deepEqual(resolveMusicCue('start', 'finished', true), {
    track: 'sayonara',
    loop: false,
    src: MUSIC_TRACKS.sayonara,
  });

  // Active gameplay still uses Okay Everyone even if 0/6 flag were false/true mid-match
  assert.deepEqual(resolveMusicCue('solo_game', null, true), {
    track: 'okay_everyone',
    loop: true,
    src: MUSIC_TRACKS.okay_everyone,
  });
});

test('I Still Love You plays without looping on 0/6 ending after Monika is deleted', () => {
  assert.deepEqual(resolveMusicCue('solo_fin', null, true, true), {
    track: 'i_still_love_you',
    loop: false,
    src: MUSIC_TRACKS.i_still_love_you,
  });

  assert.deepEqual(resolveMusicCue('start', 'finished', true, true), {
    track: 'i_still_love_you',
    loop: false,
    src: MUSIC_TRACKS.i_still_love_you,
  });
});

