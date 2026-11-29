import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FastForward,
  ListMusic,
  Music2,
  Pause,
  Play,
  Plus,
  Repeat,
  Rewind,
  Shuffle,
  SkipBack,
  SkipForward,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { portfolioData } from '../../data/portfolioData';
import {
  AmbientSynthEngine,
  buildInitialPlaylist,
  cycleLoopMode,
  formatTime,
  getNextTrackIndex,
  loadBundledMusicTracks,
  parseTrackFromFilename,
} from '../../services/musicPlayerService';

const SEEK_STEP_SECONDS = 10;
let hasShownFavSongsNotice = false;

export const SongPlayer = () => {
  const initialPlaylist = useMemo(() => {
    const discovered = loadBundledMusicTracks();
    return buildInitialPlaylist(discovered, portfolioData.playlist || []);
  }, []);

  const [playlist, setPlaylist] = useState(initialPlaylist);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(() => initialPlaylist[0]?.duration || 30);
  const [shuffle, setShuffle] = useState(false);
  const [loopMode, setLoopMode] = useState('all'); // 'off' | 'all' | 'one'
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(0.7);
  const [showQueue, setShowQueue] = useState(false);
  const [showIntroNotice, setShowIntroNotice] = useState(false);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [audioError, setAudioError] = useState('');

  const audioRef = useRef(null);
  const synthRef = useRef(null);
  const fileInputRef = useRef(null);
  const blobUrlsRef = useRef([]);

  // Show the floating popup banner once on initial visit, stay for 4 seconds, then fade out
  useEffect(() => {
    if (hasShownFavSongsNotice) return;

    let hideTimer;
    const showTimer = setTimeout(() => {
      hasShownFavSongsNotice = true;
      setShowIntroNotice(true);
      hideTimer = setTimeout(() => {
        setShowIntroNotice(false);
      }, 4000);
    }, 350);

    return () => {
      clearTimeout(showTimer);
      if (hideTimer) clearTimeout(hideTimer);
    };
  }, []);

  const currentTrack = playlist[currentIndex] || null;
  const effectiveDuration = Math.max(duration || currentTrack?.duration || 0, 1);
  const progressPct = Math.min(100, Math.max(0, (currentTime / effectiveDuration) * 100));

  const getSynth = useCallback(() => {
    if (!synthRef.current) {
      synthRef.current = new AmbientSynthEngine();
    }
    return synthRef.current;
  }, []);

  // Cleanup Web Audio context & temporary object URLs on unmount
  useEffect(() => {
    const urls = blobUrlsRef.current;
    return () => {
      if (synthRef.current) {
        synthRef.current.dispose();
        synthRef.current = null;
      }
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  // Sync mute and volume across HTML5 <audio> and Web Audio synth
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = isMuted ? 0 : volume;
      audioRef.current.muted = isMuted;
    }
    if (synthRef.current) {
      synthRef.current.setVolume(volume);
      synthRef.current.setMuted(isMuted);
    }
  }, [volume, isMuted]);

  const stopAllAudioSources = useCallback(() => {
    if (synthRef.current) {
      synthRef.current.stop();
    }
    if (audioRef.current) {
      audioRef.current.pause();
    }
  }, []);

  const selectTrack = useCallback(
    (index, shouldPlay = isPlaying) => {
      if (!playlist.length || index < 0 || index >= playlist.length) return;
      const target = playlist[index];
      stopAllAudioSources();
      setAudioError('');
      setCurrentIndex(index);
      setCurrentTime(0);
      setDuration(target.duration || 0);
      setIsPlaying(shouldPlay);
    },
    [isPlaying, playlist, stopAllAudioSources]
  );

  const handleTrackComplete = useCallback(() => {
    const nextIdx = getNextTrackIndex({
      currentIndex,
      total: playlist.length,
      shuffle,
      loopMode,
      direction: 1,
      autoAdvance: true,
    });

    if (nextIdx === -1) {
      stopAllAudioSources();
      setIsPlaying(false);
      setCurrentTime(0);
      return;
    }

    if (nextIdx === currentIndex && loopMode === 'one') {
      setCurrentTime(0);
      if (currentTrack?.src && audioRef.current) {
        audioRef.current.currentTime = 0;
        audioRef.current.play().catch(() => {});
      }
      return;
    }

    selectTrack(nextIdx, true);
  }, [currentIndex, currentTrack, loopMode, playlist.length, selectTrack, shuffle, stopAllAudioSources]);

  // Orchestrate playback whenever track or play state changes
  useEffect(() => {
    if (!currentTrack) return;

    const audioEl = audioRef.current;
    const synth = getSynth();

    if (!isPlaying) {
      stopAllAudioSources();
      return;
    }

    if (currentTrack.src && audioEl) {
      synth.stop();
      if (audioEl.getAttribute('src') !== currentTrack.src) {
        audioEl.src = currentTrack.src;
        audioEl.load();
      }
      audioEl.volume = isMuted ? 0 : volume;
      audioEl.muted = isMuted;
      audioEl.play().catch((err) => {
        if (err?.name !== 'AbortError') {
          setIsPlaying(false);
        }
      });
    } else {
      if (audioEl) {
        audioEl.pause();
        audioEl.removeAttribute('src');
      }
      synth.setVolume(volume);
      synth.setMuted(isMuted);
      synth.start(currentTrack.synthPreset || 'midnight');
    }
  }, [currentTrack, getSynth, isMuted, isPlaying, stopAllAudioSources, volume]);

  // Advance timer smoothly when playing built-in synth tracks
  useEffect(() => {
    if (!isPlaying || !currentTrack || currentTrack.src) return;

    const timer = setInterval(() => {
      setCurrentTime((prev) => Math.min(effectiveDuration, +(prev + 0.25).toFixed(2)));
    }, 250);

    return () => clearInterval(timer);
  }, [currentTrack, effectiveDuration, isPlaying]);

  useEffect(() => {
    if (isPlaying && currentTrack && !currentTrack.src && currentTime >= effectiveDuration) {
      handleTrackComplete();
    }
  }, [currentTime, currentTrack, effectiveDuration, handleTrackComplete, isPlaying]);

  const togglePlayPause = () => {
    if (!currentTrack) return;
    setAudioError('');
    if (!currentTrack.src) {
      getSynth().ensureContext();
    }
    setIsPlaying((prev) => !prev);
  };

  const handleStepTrack = (direction) => {
    if (!playlist.length) return;
    if (direction < 0 && currentTime > 4) {
      handleSeek(0);
      return;
    }
    const nextIdx = getNextTrackIndex({
      currentIndex,
      total: playlist.length,
      shuffle,
      loopMode,
      direction,
      autoAdvance: false,
    });
    if (nextIdx >= 0) {
      if (!playlist[nextIdx].src && isPlaying) {
        getSynth().ensureContext();
      }
      selectTrack(nextIdx, isPlaying);
    }
  };

  const handleSeek = (targetSeconds) => {
    const clamped = Math.max(0, Math.min(effectiveDuration, targetSeconds));
    setCurrentTime(clamped);
    if (currentTrack?.src && audioRef.current && Number.isFinite(audioRef.current.duration)) {
      audioRef.current.currentTime = clamped;
    }
  };

  const handleSkipSeconds = (delta) => {
    handleSeek(currentTime + delta);
  };

  const appendAudioFiles = (fileList) => {
    const files = Array.from(fileList || []).filter(
      (f) => f.type.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|flac|aac)$/i.test(f.name)
    );
    if (!files.length) return;

    const newTracks = files.map((file, idx) => {
      const objectUrl = URL.createObjectURL(file);
      blobUrlsRef.current.push(objectUrl);
      const parsed = parseTrackFromFilename(file.name);
      return {
        id: `uploaded-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        title: parsed.title,
        artist: parsed.artist === 'Local Audio' ? 'Added Track' : parsed.artist,
        album: 'Local Queue',
        src: objectUrl,
        duration: 0,
        isCustomUpload: true,
      };
    });

    const insertIndex = playlist.length;
    setPlaylist((prev) => [...prev, ...newTracks]);
    setAudioError('');
    setCurrentIndex(insertIndex);
    setCurrentTime(0);
    setDuration(0);
    setIsPlaying(true);
    setShowQueue(true);
  };

  const handleRemoveUploadedTrack = (idxToRemove, e) => {
    e.stopPropagation();
    if (playlist.length <= 1) return;
    const removed = playlist[idxToRemove];
    if (removed?.src && removed.src.startsWith('blob:')) {
      URL.revokeObjectURL(removed.src);
    }

    const updated = playlist.filter((_, i) => i !== idxToRemove);
    setPlaylist(updated);

    if (idxToRemove === currentIndex) {
      stopAllAudioSources();
      const fallbackIndex = Math.max(0, idxToRemove - 1);
      setCurrentIndex(fallbackIndex);
      setCurrentTime(0);
      setDuration(updated[fallbackIndex]?.duration || 0);
    } else if (idxToRemove < currentIndex) {
      setCurrentIndex((prev) => Math.max(0, prev - 1));
    }
  };

  const trackCountLabel = `${String(currentIndex + 1).padStart(2, '0')} / ${String(playlist.length).padStart(2, '0')}`;
  const loopLabel =
    loopMode === 'one' ? 'Repeat current track (Loop 1)' : loopMode === 'all' ? 'Repeat playlist' : 'Repeat off';

  return (
    <motion.section
      id="music-player"
      aria-label="Floating vinyl audio player"
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.45 }}
      className="relative z-10"
    >
      {/* Hidden native audio element for real MP3 / WAV / local upload tracks */}
      <audio
        ref={audioRef}
        onTimeUpdate={() => {
          if (audioRef.current) {
            setCurrentTime(audioRef.current.currentTime || 0);
          }
        }}
        onLoadedMetadata={() => {
          if (audioRef.current && Number.isFinite(audioRef.current.duration) && audioRef.current.duration > 0) {
            const loadedDur = audioRef.current.duration;
            setDuration(loadedDur);
            setPlaylist((prev) =>
              prev.map((item, idx) => (idx === currentIndex ? { ...item, duration: loadedDur } : item))
            );
          }
        }}
        onEnded={handleTrackComplete}
        onError={() => {
          if (currentTrack?.src) {
            setAudioError('Audio file could not be loaded');
            setIsPlaying(false);
          }
        }}
      />

      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.ogg,.m4a,.flac"
        multiple
        className="hidden"
        onChange={(e) => {
          appendAudioFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {/* One-time wipe & fade popup callout above the player */}
      <div className="pointer-events-none absolute inset-x-0 bottom-full mb-3 z-20 flex justify-center px-2">
        <AnimatePresence>
          {showIntroNotice && (
            <motion.div
              role="status"
              aria-live="polite"
              initial={{ opacity: 0, y: 8, clipPath: 'inset(-2px 100% -12px -2px)' }}
              animate={{ opacity: 1, y: 0, clipPath: 'inset(-2px -2px -12px -2px)' }}
              exit={{ opacity: 0, y: -4, filter: 'blur(4px)' }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              onClick={() => setShowIntroNotice(false)}
              className="pointer-events-auto max-w-full cursor-pointer"
            >
              <div className="relative glass-panel px-4 py-2 sm:px-5 sm:py-2.5 rounded-2xl border border-[#087F79]/30 dark:border-[#55D6C8]/30 shadow-lg flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full bg-[#087F79]/15 dark:bg-[#55D6C8]/15 flex items-center justify-center shrink-0">
                  <Music2 className="w-3.5 h-3.5 text-[#087F79] dark:text-[#55D6C8]" />
                </span>
                <span className="font-mono text-xs sm:text-[13px] font-medium text-[#17202B] dark:text-[#F4F6F8] sm:whitespace-nowrap">
                  While visiting my portfolio, check my fav songs also
                </span>
                <span
                  aria-hidden="true"
                  className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-3 rotate-45 bg-[#FFFFFF]/95 dark:bg-[#151A22]/95 border-r border-b border-[#087F79]/30 dark:border-[#55D6C8]/30"
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDraggingOver(true);
        }}
        onDragLeave={() => setIsDraggingOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDraggingOver(false);
          appendAudioFiles(e.dataTransfer.files);
        }}
        className={`glass-panel rounded-3xl px-3.5 py-4 sm:px-7 sm:py-5 transition-all duration-300 ${
          isDraggingOver
            ? 'ring-2 ring-[#087F79] dark:ring-[#55D6C8] scale-[1.005]'
            : ''
        }`}
      >
        {/* Main Floating Vinyl Deck */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 md:gap-7">
          {/* Left Zone: Turntable Vinyl Disk + Tonearm + Song Meta */}
          <div className="flex items-center gap-4 min-w-0 md:max-w-[360px] lg:max-w-[400px]">
            <button
              type="button"
              onClick={togglePlayPause}
              aria-label={isPlaying ? 'Pause vinyl track' : 'Play vinyl track'}
              className="relative w-[96px] h-[92px] shrink-0 rounded-2xl liquid-glass-well p-1 flex items-center justify-center group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#087F79] dark:focus-visible:ring-[#55D6C8]"
              title={isPlaying ? 'Click to pause' : 'Click to spin & play'}
            >
              <svg viewBox="0 0 110 100" className="w-full h-full overflow-visible select-none" aria-hidden="true">
                {/* Spinning Vinyl Record (center: 46,50, r: 40) */}
                <g
                  className={isPlaying ? 'vinyl-spin-running' : 'vinyl-spin-paused'}
                  style={{ transformOrigin: '46px 50px', transformBox: 'view-box' }}
                >
                  <circle cx="46" cy="50" r="40" fill="#1F242D" stroke="rgba(255,255,255,0.22)" strokeWidth="1.4" />
                  {/* Subtle half-split specular sheen */}
                  <path d="M 46 10 A 40 40 0 0 1 46 90 Z" fill="rgba(255,255,255,0.085)" />
                  {/* Concentric grooves */}
                  <circle cx="46" cy="50" r="35" fill="none" stroke="rgba(255,255,255,0.10)" strokeWidth="0.9" />
                  <circle cx="46" cy="50" r="30" fill="none" stroke="rgba(255,255,255,0.10)" strokeWidth="0.9" />
                  <circle cx="46" cy="50" r="25" fill="none" stroke="rgba(255,255,255,0.10)" strokeWidth="0.9" />
                  <circle cx="46" cy="50" r="20" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="0.9" />
                  {/* Center collar & theme teal label */}
                  <circle cx="46" cy="50" r="15" fill="#12161D" />
                  <circle cx="46" cy="50" r="11" className="fill-[#087F79] dark:fill-[#55D6C8]" />
                  {/* Rotation markers */}
                  <circle cx="46" cy="42.5" r="1.4" fill="#F4F6F8" opacity="0.9" />
                  <circle cx="46" cy="18" r="1.1" fill="rgba(255,255,255,0.35)" />
                  {/* Spindle hole */}
                  <circle cx="46" cy="50" r="3.8" fill="#F3F5F7" stroke="#0B0D10" strokeWidth="0.8" />
                </g>

                {/* Articulated Tonearm pivoting between rest (0deg) and outer-middle grooves (+18deg) */}
                <g
                  style={{
                    transformOrigin: '94px 18px',
                    transformBox: 'view-box',
                    transform: isPlaying ? 'rotate(18deg)' : 'rotate(0deg)',
                    transition: 'transform 0.55s cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                >
                  <circle cx="94" cy="18" r="9.5" fill="#12161D" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
                  <rect x="91" y="4" width="6" height="8" rx="1.5" fill="#9CA3AF" transform="rotate(14 94 8)" />
                  <circle cx="94" cy="18" r="4.5" fill="#9CA3AF" />
                  <circle cx="94" cy="18" r="2" fill="#1F2937" />
                  <path d="M 94 18 C 97 38, 95 57, 88 70" fill="none" stroke="#E5E7EB" strokeWidth="2.6" strokeLinecap="round" />
                  <path d="M 94 18 C 97 38, 95 57, 88 70" fill="none" stroke="#111827" strokeWidth="1.2" strokeLinecap="round" />
                  <g transform="translate(88, 70) rotate(-72)">
                    <rect x="-8" y="-2.6" width="9.5" height="5.2" rx="1.2" fill="#12161D" stroke="#E5E7EB" strokeWidth="0.8" />
                    <circle cx="-5.2" cy="0" r="0.9" className="fill-[#087F79] dark:fill-[#55D6C8]" />
                  </g>
                </g>
              </svg>
            </button>

            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-mono text-[10px] font-bold uppercase tracking-wider bg-[#087F79]/15 text-[#087F79] dark:bg-[#55D6C8]/15 dark:text-[#55D6C8]">
                  <span
                    className={`w-1.5 h-1.5 rounded-full bg-[#087F79] dark:bg-[#55D6C8] ${
                      isPlaying ? 'animate-pulse' : ''
                    }`}
                  />
                  <span>{isPlaying ? 'PLAYING' : 'PAUSED'}</span>
                </span>

                {/* Mini 3-bar Equalizer */}
                <span className="inline-flex items-end gap-[2px] h-[11px]" aria-hidden="true">
                  {[0, 0.22, 0.45].map((delay, i) => (
                    <span
                      key={i}
                      style={isPlaying ? { animationDelay: `${delay}s` } : { transform: 'scaleY(0.32)' }}
                      className={`w-[2.5px] h-full rounded-full bg-[#087F79] dark:bg-[#55D6C8] ${
                        isPlaying ? 'eq-bar-active' : 'opacity-50'
                      }`}
                    />
                  ))}
                </span>

                <span className="font-mono text-[11px] text-[#5B6573] dark:text-[#A7B0BC] tabular-nums">
                  {trackCountLabel}
                </span>
              </div>

              <h3 className="text-sm sm:text-base font-extrabold text-[#17202B] dark:text-[#F4F6F8] truncate">
                {currentTrack?.title || 'No Track Selected'}
              </h3>

              <p className="font-mono text-xs text-[#5B6573] dark:text-[#A7B0BC] truncate">
                {audioError ? (
                  <span className="text-rose-500 dark:text-rose-400">{audioError}</span>
                ) : (
                  <>
                    {currentTrack?.artist || 'Prosun Studio'} &bull; {currentTrack?.album || 'Playlist'}
                  </>
                )}
              </p>
            </div>
          </div>

          {/* Right Zone: Full-Width Scrubber + Transport Controls */}
          <div className="flex-1 min-w-0 space-y-2">
            {/* Scrubber Row */}
            <div className="space-y-1">
              <div className="relative w-full h-4 flex items-center group">
                <div className="w-full h-1.5 rounded-full bg-[#17202B]/15 dark:bg-white/15 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#087F79] dark:bg-[#55D6C8] transition-[width] duration-150"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <div
                  className="pointer-events-none absolute w-3.5 h-3.5 rounded-full bg-[#F4F6F8] border-[2.5px] border-[#087F79] dark:border-[#55D6C8] -translate-x-1/2 shadow-sm transition-[left] duration-150 group-hover:scale-110"
                  style={{ left: `${progressPct}%` }}
                />
                <input
                  type="range"
                  min={0}
                  max={effectiveDuration}
                  step={0.5}
                  value={Math.min(currentTime, effectiveDuration)}
                  aria-label="Seek track timeline"
                  onChange={(e) => handleSeek(Number(e.target.value))}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
              </div>

              <div className="flex justify-between font-mono text-[11px] font-semibold text-[#5B6573] dark:text-[#A7B0BC] tabular-nums">
                <span>{formatTime(currentTime)}</span>
                <span>{formatTime(currentTrack?.duration || duration)}</span>
              </div>
            </div>

            {/* Transport Row */}
            <div className="flex items-center justify-between gap-1 sm:gap-2 px-0.5">
              {/* Shuffle (Left Edge) */}
              <button
                type="button"
                onClick={() => setShuffle((prev) => !prev)}
                aria-label={shuffle ? 'Disable shuffle' : 'Enable shuffle'}
                aria-pressed={shuffle}
                title="Shuffle"
                className={`p-1.5 sm:p-2 rounded-full transition-colors ${
                  shuffle
                    ? 'bg-[#087F79]/15 text-[#087F79] dark:bg-[#55D6C8]/15 dark:text-[#55D6C8]'
                    : 'text-[#5B6573] dark:text-[#A7B0BC] hover:text-[#087F79] dark:hover:text-[#55D6C8]'
                }`}
              >
                <Shuffle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>

              {/* Center 5 Core Transport Buttons */}
              <div className="flex items-center justify-center gap-1 sm:gap-5">
                <button
                  type="button"
                  onClick={() => handleSkipSeconds(-SEEK_STEP_SECONDS)}
                  aria-label="Rewind 10 seconds"
                  title="Rewind 10s"
                  className="p-1.5 sm:p-2 rounded-full text-[#17202B] dark:text-[#F4F6F8] hover:text-[#087F79] dark:hover:text-[#55D6C8] transition-colors"
                >
                  <Rewind className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => handleStepTrack(-1)}
                  aria-label="Previous track"
                  title="Previous track"
                  className="p-1.5 sm:p-2 rounded-full text-[#17202B] dark:text-[#F4F6F8] hover:text-[#087F79] dark:hover:text-[#55D6C8] transition-colors"
                >
                  <SkipBack className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>

                <button
                  type="button"
                  onClick={togglePlayPause}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  title={isPlaying ? 'Pause' : 'Play'}
                  className="w-10 h-10 sm:w-11 sm:h-11 rounded-full liquid-btn-primary flex items-center justify-center transition-transform hover:scale-105 active:scale-95"
                >
                  {isPlaying ? (
                    <Pause className="w-4 h-4 sm:w-[18px] sm:h-[18px] fill-current" />
                  ) : (
                    <Play className="w-4 h-4 sm:w-[18px] sm:h-[18px] fill-current ml-0.5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleStepTrack(1)}
                  aria-label="Next track"
                  title="Next track"
                  className="p-1.5 sm:p-2 rounded-full text-[#17202B] dark:text-[#F4F6F8] hover:text-[#087F79] dark:hover:text-[#55D6C8] transition-colors"
                >
                  <SkipForward className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => handleSkipSeconds(SEEK_STEP_SECONDS)}
                  aria-label="Forward 10 seconds"
                  title="Forward 10s"
                  className="p-1.5 sm:p-2 rounded-full text-[#17202B] dark:text-[#F4F6F8] hover:text-[#087F79] dark:hover:text-[#55D6C8] transition-colors"
                >
                  <FastForward className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>
              </div>

              {/* Repeat/Loop + Mute + Queue Toggle (Right Edge) */}
              <div className="flex items-center gap-0.5 sm:gap-1">
                <button
                  type="button"
                  onClick={() => setLoopMode((prev) => cycleLoopMode(prev))}
                  aria-label={loopLabel}
                  title={loopLabel}
                  className={`relative p-1.5 sm:p-2 rounded-full transition-colors ${
                    loopMode !== 'off'
                      ? 'bg-[#087F79]/15 text-[#087F79] dark:bg-[#55D6C8]/15 dark:text-[#55D6C8]'
                      : 'text-[#5B6573] dark:text-[#A7B0BC] hover:text-[#087F79] dark:hover:text-[#55D6C8]'
                  }`}
                >
                  <Repeat className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  {loopMode === 'one' && (
                    <span className="absolute -top-0.5 -right-0.5 font-mono text-[8px] font-extrabold leading-none px-1 py-0.5 rounded-full bg-[#087F79] text-white dark:bg-[#55D6C8] dark:text-[#0B0D10]">
                      1
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setIsMuted((prev) => !prev)}
                  aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
                  title={isMuted ? 'Unmute' : 'Mute'}
                  className={`p-1.5 sm:p-2 rounded-full transition-colors ${
                    isMuted
                      ? 'bg-rose-500/15 text-rose-500 dark:text-rose-400'
                      : 'text-[#5B6573] dark:text-[#A7B0BC] hover:text-[#087F79] dark:hover:text-[#55D6C8]'
                  }`}
                >
                  {isMuted ? <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
                </button>

                <button
                  type="button"
                  onClick={() => setShowQueue((prev) => !prev)}
                  aria-expanded={showQueue}
                  aria-label="Toggle playlist and add songs"
                  title="Playlist & Add Song"
                  className={`p-1.5 sm:p-2 rounded-full transition-colors ${
                    showQueue
                      ? 'bg-[#087F79]/15 text-[#087F79] dark:bg-[#55D6C8]/15 dark:text-[#55D6C8]'
                      : 'text-[#5B6573] dark:text-[#A7B0BC] hover:text-[#087F79] dark:hover:text-[#55D6C8]'
                  }`}
                >
                  <ListMusic className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Expandable Queue & Instant Audio Drop Drawer */}
        <AnimatePresence>
          {showQueue && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22 }}
              className="overflow-hidden"
            >
              <div className="mt-4 pt-4 border-t border-[#17202B]/10 dark:border-white/10 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-[#5B6573] dark:text-[#A7B0BC]">
                    Queue ({playlist.length} tracks)
                  </span>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-mono font-semibold bg-[#087F79]/15 text-[#087F79] dark:bg-[#55D6C8]/15 dark:text-[#55D6C8] hover:bg-[#087F79]/25 dark:hover:bg-[#55D6C8]/25 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Song (.mp3/.wav)</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {playlist.map((track, idx) => {
                    const active = idx === currentIndex;
                    return (
                      <div
                        key={track.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => selectTrack(idx, true)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            selectTrack(idx, true);
                          }
                        }}
                        className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-left cursor-pointer transition-all ${
                          active
                            ? 'bg-[#087F79]/10 border-[#087F79]/40 dark:bg-[#55D6C8]/10 dark:border-[#55D6C8]/40'
                            : 'bg-white/30 dark:bg-white/[0.03] border-[#17202B]/10 dark:border-white/10 hover:border-[#087F79]/30 dark:hover:border-[#55D6C8]/30'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className={`font-mono text-[10px] font-bold ${
                                active
                                  ? 'text-[#087F79] dark:text-[#55D6C8]'
                                  : 'text-[#5B6573] dark:text-[#A7B0BC]'
                              }`}
                            >
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                            <p className="text-xs font-bold text-[#17202B] dark:text-[#F4F6F8] truncate">
                              {track.title}
                            </p>
                          </div>
                          <p className="font-mono text-[10px] text-[#5B6573] dark:text-[#A7B0BC] truncate pl-5">
                            {track.artist} &bull; {track.album || (track.src ? 'Audio' : 'Ambient Synth')}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="font-mono text-[10px] text-[#5B6573] dark:text-[#A7B0BC] tabular-nums">
                            {track.duration ? formatTime(track.duration) : '--:--'}
                          </span>
                          {track.isCustomUpload && (
                            <button
                              type="button"
                              aria-label={`Remove ${track.title}`}
                              onClick={(e) => handleRemoveUploadedTrack(idx, e)}
                              className="p-1 rounded-full text-[#5B6573] hover:text-rose-500 transition-colors"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.section>
  );
};

export default SongPlayer;
