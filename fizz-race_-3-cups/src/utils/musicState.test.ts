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

test('music stops on post-game lab report and extended boardwork screens', () => {
  assert.deepEqual(resolveMusicCue('solo_fin', null), {
    track: 'none',
    loop: false,
    src: null,
  });

  assert.deepEqual(resolveMusicCue('start', 'finished'), {
    track: 'none',
    loop: false,
    src: null,
  });

  assert.deepEqual(resolveMusicCue('extended', null), {
    track: 'none',
    loop: false,
    src: null,
  });
});
