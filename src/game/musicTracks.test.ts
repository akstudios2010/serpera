import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_MUSIC_TRACK_ID,
  getMusicTrackById,
  isValidMusicTrackId,
  MUSIC_TRACKS,
} from './musicTracks';

test('MUSIC_TRACKS provides 30 distinct tracks with valid BPM and note arrays', () => {
  assert.equal(MUSIC_TRACKS.length, 30);
  assert.equal(DEFAULT_MUSIC_TRACK_ID, 'arcade-retro');
  const ids = new Set(MUSIC_TRACKS.map((t) => t.id));
  const names = new Set(MUSIC_TRACKS.map((t) => t.name));
  assert.equal(ids.size, 30);
  assert.equal(names.size, 30);

  for (const track of MUSIC_TRACKS) {
    assert.ok(track.bpm >= 60 && track.bpm <= 180);
    assert.ok(track.bassNotes.length >= 4);
    assert.ok(track.leadNotes.length >= 4);
    assert.ok(track.padNotes.length >= 2);
  }
});

test('getMusicTrackById resolves exact track and falls back to default', () => {
  assert.equal(getMusicTrackById('eight-bit-adventure').name, '8-Bit Adventure');
  assert.equal(getMusicTrackById('space-atmosphere').name, 'Space Atmosphere');
  assert.equal(getMusicTrackById('missing-track').id, DEFAULT_MUSIC_TRACK_ID);
  assert.equal(isValidMusicTrackId('chill-synth'), true);
  assert.equal(isValidMusicTrackId('fake-track'), false);
});
