"use client";

import React, { useRef, useState, useEffect, useCallback } from "react";

// --- Types ---
export type VideoCaption = {
  src: string;
  language: string;
  label: string;
  default?: boolean;
};

type VideoPlayerProps = {
  /** Video source URL (mp4, webm, ogg) */
  src: string;
  /** Poster image shown before play */
  poster?: string;
  /** Video title (used for aria-label) */
  title?: string;
  /** Description below the player */
  description?: string;
  /** Captions (WebVTT) */
  captions?: VideoCaption[];
  /** Autoplay (muted) on load — disabled by default */
  autoPlay?: boolean;
  /** Loop playback */
  loop?: boolean;
  /** Show playback speed controls */
  showPlaybackRate?: boolean;
  /** Custom class for wrapper */
  className?: string;
};

// --- Time formatter ---
const formatTime = (seconds: number): string => {
  if (!isFinite(seconds) || isNaN(seconds)) return "0:00";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
};

// --- Volume icon (changes based on level) ---
const VolumeIcon = ({ level }: { level: "muted" | "low" | "high" }) => {
  if (level === "muted") {
    return (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" />
      </svg>
    );
  }
  return (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15.536 8.464a5 5 0 010 7.072M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
      {level === "high" && <path strokeLinecap="round" strokeLinejoin="round" d="M18.364 5.636a9 9 0 010 12.728" />}
    </svg>
  );
};

// --- Play/Pause icon ---
const PlayPauseIcon = ({ playing }: { playing: boolean }) => {
  if (playing) {
    return (
      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
        <rect x="6" y="4" width="4" height="16" rx="1" />
        <rect x="14" y="4" width="4" height="16" rx="1" />
      </svg>
    );
  }
  return (
    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
      <path d="M8 5v14l11-7z" />
    </svg>
  );
};

export function VideoPlayer({
  src,
  poster,
  title,
  description,
  captions,
  autoPlay = false,
  loop = false,
  showPlaybackRate = false,
  className = "",
}: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // --- State ---
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true); // Start muted (safe default)
  const [volume, setVolume] = useState(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);

  // --- Video event handlers ---
  const togglePlay = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) v.play().catch(() => setHasError(true));
    else v.pause();
  }, []);

  const toggleMute = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setIsMuted(v.muted);
  }, []);

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = videoRef.current;
    if (!v) return;
    const newVol = Number(e.target.value);
    v.volume = newVol;
    setVolume(newVol);
    if (newVol > 0 && v.muted) {
      v.muted = false;
      setIsMuted(false);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = videoRef.current;
    if (!v) return;
    const time = Number(e.target.value);
    v.currentTime = time;
    setCurrentTime(time);
  };

  const handlePlaybackRateChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const v = videoRef.current;
    if (!v) return;
    const rate = Number(e.target.value);
    v.playbackRate = rate;
    setPlaybackRate(rate);
  };

  const toggleFullscreen = useCallback(() => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  // --- Fullscreen change listener ---
  useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", handler);
    return () => document.removeEventListener("fullscreenchange", handler);
  }, []);

  // --- Media event bindings ---
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;

    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onTimeUpdate = () => setCurrentTime(v.currentTime);
    const onLoadedMetadata = () => {
      setDuration(v.duration);
      setIsLoading(false);
    };
    const onProgress = () => {
      if (v.buffered.length > 0) {
        setBuffered(v.buffered.end(v.buffered.length - 1));
      }
    };
    const onWaiting = () => setIsLoading(true);
    const onCanPlay = () => setIsLoading(false);
    const onError = () => {
      setIsLoading(false);
      setHasError(true);
    };

    v.addEventListener("play", onPlay);
    v.addEventListener("pause", onPause);
    v.addEventListener("timeupdate", onTimeUpdate);
    v.addEventListener("loadedmetadata", onLoadedMetadata);
    v.addEventListener("progress", onProgress);
    v.addEventListener("waiting", onWaiting);
    v.addEventListener("canplay", onCanPlay);
    v.addEventListener("error", onError);

    return () => {
      v.removeEventListener("play", onPlay);
      v.removeEventListener("pause", onPause);
      v.removeEventListener("timeupdate", onTimeUpdate);
      v.removeEventListener("loadedmetadata", onLoadedMetadata);
      v.removeEventListener("progress", onProgress);
      v.removeEventListener("waiting", onWaiting);
      v.removeEventListener("canplay", onCanPlay);
      v.removeEventListener("error", onError);
    };
  }, []);

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;
  const bufferedPercent = duration > 0 ? (buffered / duration) * 100 : 0;

  const volumeLevel: "muted" | "low" | "high" = isMuted || volume === 0 ? "muted" : volume < 0.5 ? "low" : "high";

  // --- Render ---
  return (
    <figure className={`w-full ${className}`}>
      <div
        ref={containerRef}
        className="relative w-full bg-black rounded-lg overflow-hidden group"
        style={{ aspectRatio: "16/9" }}
      >
        {/* Video element */}
        <video
          ref={videoRef}
          src={src}
          poster={poster}
          autoPlay={autoPlay}
          loop={loop}
          muted={isMuted}
          playsInline
          preload="metadata"
          aria-label={title || "Video player"}
          onClick={togglePlay}
          className="w-full h-full object-contain cursor-pointer"
        >
          {captions?.map((cap) => (
            <track
              key={cap.src}
              kind="captions"
              src={cap.src}
              srcLang={cap.language}
              label={cap.label}
              default={cap.default}
            />
          ))}
          Your browser does not support the video tag.
        </video>

        {/* Loading spinner */}
        {isLoading && !hasError && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <svg className="w-10 h-10 animate-spin text-white" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
          </div>
        )}

        {/* Error state */}
        {hasError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#171717] text-white p-4 text-center">
            <svg className="w-10 h-10 mb-2 opacity-70" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 3l18 18" />
            </svg>
            <p className="text-sm font-medium">Video unavailable</p>
            <p className="text-xs opacity-70 mt-1">The video could not be loaded.</p>
          </div>
        )}

        {/* Controls overlay (hidden during fullscreen idle) */}
        {!hasError && (
          <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-2 md:p-3 transition-opacity motion-reduce:transition-none">
            {/* Progress bar */}
            <div className="relative w-full h-1 bg-white/30 rounded-full mb-2 cursor-pointer group/progress">
              {/* Buffered */}
              <div
                className="absolute top-0 left-0 h-full bg-white/40 rounded-full pointer-events-none"
                style={{ width: `${bufferedPercent}%` }}
              />
              {/* Played */}
              <div
                className="absolute top-0 left-0 h-full bg-[#0866FF] rounded-full pointer-events-none"
                style={{ width: `${progressPercent}%` }}
              />
              <input
                type="range"
                min={0}
                max={duration || 0}
                step={0.1}
                value={currentTime}
                onChange={handleSeek}
                aria-label="Seek video"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
            </div>

            {/* Buttons row */}
            <div className="flex items-center gap-2 text-white">
              {/* Play/Pause */}
              <button
                type="button"
                onClick={togglePlay}
                aria-label={isPlaying ? "Pause" : "Play"}
                className="shrink-0 w-8 h-8 flex items-center justify-center rounded hover:bg-white/20 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <PlayPauseIcon playing={isPlaying} />
              </button>

              {/* Time */}
              <span className="text-xs font-medium tabular-nums shrink-0">
                {formatTime(currentTime)} / {formatTime(duration)}
              </span>

              {/* Volume */}
              <div className="hidden sm:flex items-center gap-1 group/volume shrink-0">
                <button
                  type="button"
                  onClick={toggleMute}
                  aria-label={isMuted ? "Unmute" : "Mute"}
                  className="w-8 h-8 flex items-center justify-center rounded hover:bg-white/20 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <VolumeIcon level={volumeLevel} />
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={isMuted ? 0 : volume}
                  onChange={handleVolumeChange}
                  aria-label="Volume"
                  className="w-16 h-1 accent-[#0866FF] cursor-pointer"
                />
              </div>

              {/* Spacer */}
              <div className="flex-1" />

              {/* Playback speed */}
              {showPlaybackRate && (
                <select
                  value={playbackRate}
                  onChange={handlePlaybackRateChange}
                  aria-label="Playback speed"
                  className="hidden sm:block bg-black/50 text-white text-xs border border-white/20 rounded px-1.5 py-0.5 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <option value={0.5}>0.5x</option>
                  <option value={0.75}>0.75x</option>
                  <option value={1}>1x</option>
                  <option value={1.25}>1.25x</option>
                  <option value={1.5}>1.5x</option>
                  <option value={2}>2x</option>
                </select>
              )}

              {/* Fullscreen */}
              {typeof document !== "undefined" && document.fullscreenEnabled && (
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
                  className="shrink-0 w-8 h-8 flex items-center justify-center rounded hover:bg-white/20 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  {isFullscreen ? (
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 9V5a1 1 0 011-1h4a1 1 0 011 1v4m0 6v4a1 1 0 01-1 1h-4a1 1 0 01-1-1v-4m-3 0H5a1 1 0 01-1-1v-4a1 1 0 011-1h4m6 0h4a1 1 0 011 1v4a1 1 0 01-1 1h-4" />
                    </svg>
                  ) : (
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
                    </svg>
                  )}
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Title & Description */}
      {(title || description) && (
        <figcaption className="mt-3">
          {title && (
            <p className="text-sm font-semibold text-[#171717]">{title}</p>
          )}
          {description && (
            <p className="text-xs text-[#65676B] mt-1">{description}</p>
          )}
        </figcaption>
      )}
    </figure>
  );
}