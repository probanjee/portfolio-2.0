import { describe, it, expect, vi } from 'vitest';
import {
  formatTime,
  parseTrackFromFilename,
  cycleLoopMode,
  getNextTrackIndex,
  buildInitialPlaylist,
} from '../musicPlayerService';

describe('musicPlayerService', () => {
  describe('formatTime', () => {
    it('formats seconds into zero-padded MM:SS', () => {
      expect(formatTime(0)).toBe('00:00');
      expect(formatTime(9)).toBe('00:09');
      expect(formatTime(131)).toBe('02:11');
      expect(formatTime(218.8)).toBe('03:38');
    });

    it('clamps invalid or negative durations safely', () => {
      expect(formatTime(-10)).toBe('00:00');
      expect(formatTime(NaN)).toBe('00:00');
      expect(formatTime(Infinity)).toBe('00:00');
      expect(formatTime(null)).toBe('00:00');
    });
  });

  describe('parseTrackFromFilename', () => {
    it('extracts artist and title when separated by dash', () => {
      expect(parseTrackFromFilename('/src/assets/music/Arijit Singh - Kesariya.mp3')).toEqual({
        artist: 'Arijit Singh',
        title: 'Kesariya',
      });
    });

    it('cleans underscores and hyphens into title case when no artist separator exists', () => {
      expect(parseTrackFromFilename('midnight_lofi-beats.wav')).toEqual({
        artist: 'Local Audio',
        title: 'Midnight Lofi Beats',
      });
    });

    it('returns fallback metadata for empty filename', () => {
      expect(parseTrackFromFilename('')).toEqual({
        title: 'Untitled Track',
        artist: 'Local Audio',
      });
    });
  });

  describe('cycleLoopMode', () => {
    it('cycles cleanly off -> all -> one -> off', () => {
      expect(cycleLoopMode('off')).toBe('all');
      expect(cycleLoopMode('all')).toBe('one');
      expect(cycleLoopMode('one')).toBe('off');
    });
  });

  describe('getNextTrackIndex', () => {
    it('handles empty playlist safely', () => {
      expect(getNextTrackIndex({ currentIndex: 0, total: 0 })).toBe(-1);
    });

    it('keeps current track when auto-advancing in loop one mode', () => {
      expect(
        getNextTrackIndex({
          currentIndex: 1,
          total: 3,
          loopMode: 'one',
          autoAdvance: true,
        })
      ).toBe(1);
    });

    it('stops at end of playlist when auto-advancing with loop off', () => {
      expect(
        getNextTrackIndex({
          currentIndex: 2,
          total: 3,
          loopMode: 'off',
          autoAdvance: true,
        })
      ).toBe(-1);
    });

    it('wraps cleanly forward and backward on manual stepping', () => {
      expect(
        getNextTrackIndex({
          currentIndex: 2,
          total: 3,
          loopMode: 'off',
          direction: 1,
          autoAdvance: false,
        })
      ).toBe(0);

      expect(
        getNextTrackIndex({
          currentIndex: 0,
          total: 3,
          loopMode: 'all',
          direction: -1,
          autoAdvance: false,
        })
      ).toBe(2);
    });

    it('avoids repeating same track in shuffle mode when total > 1', () => {
      const idx = getNextTrackIndex({
        currentIndex: 1,
        total: 3,
        shuffle: true,
        direction: 1,
        randomFn: () => 0.4, // Math.floor(0.4 * 3) === 1 === currentIndex
      });
      expect(idx).toBe(2);
    });
  });

  describe('buildInitialPlaylist', () => {
    it('merges bundled tracks before configured tracks and deduplicates by id/src', () => {
      const bundled = [{ id: 'song-1', title: 'Track 1', src: '/a.mp3' }];
      const configured = [
        { id: 'song-1', title: 'Duplicate', src: '/a.mp3' },
        { id: 'synth-1', title: 'Synth Track', synthPreset: 'midnight' },
        { id: 'invalid-empty', title: 'Broken' },
      ];

      const merged = buildInitialPlaylist(bundled, configured);
      expect(merged).toHaveLength(2);
      expect(merged[0].id).toBe('song-1');
      expect(merged[1].id).toBe('synth-1');
    });
  });
});
