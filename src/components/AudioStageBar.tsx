import { useEffect, useState } from "react";
import { Pause, Play, Sparkles, Volume2, VolumeX } from "lucide-react";
import {
  GAMING_TRACKS,
  gamingAudio,
  type AudioSnapshot,
  type TrackId
} from "../audio/gamingSynth.ts";
import type { BackdropFxMode } from "./GamingBackdrop.tsx";

interface AudioStageBarProps {
  fxMode: BackdropFxMode;
  onFxModeChange: (mode: BackdropFxMode) => void;
}

export function AudioStageBar({ fxMode, onFxModeChange }: AudioStageBarProps) {
  const [audio, setAudio] = useState<AudioSnapshot>(() =>
    gamingAudio.getSnapshot()
  );

  useEffect(() => {
    return gamingAudio.subscribe(setAudio);
  }, []);

  // Unlock and start gaming soundtrack smoothly on first user interaction unless user explicitly paused
  useEffect(() => {
    if (audio.userPaused || audio.isPlaying) return;

    const handleFirstGesture = (event: Event) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("[data-audio-control='true']")) {
        return;
      }
      void gamingAudio.play(false);
    };

    window.addEventListener("pointerdown", handleFirstGesture, { once: true });
    window.addEventListener("keydown", handleFirstGesture, { once: true });
    return () => {
      window.removeEventListener("pointerdown", handleFirstGesture);
      window.removeEventListener("keydown", handleFirstGesture);
    };
  }, [audio.userPaused, audio.isPlaying]);

  const activeTrack =
    GAMING_TRACKS.find((t) => t.id === audio.trackId) ?? GAMING_TRACKS[0];
  const volumePercent = Math.round(audio.volume * 100);

  return (
    <section
      aria-label="Soundtrack and background animation controls"
      data-audio-control="true"
      className="rounded-xl border border-[#1B2E1B] bg-[#070B07]/90 backdrop-blur-sm px-4 py-3 flex flex-wrap items-center justify-between gap-3"
    >
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => void gamingAudio.toggle()}
          className={`inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            audio.isPlaying
              ? "bg-[#39FF14] text-black hover:bg-[#5CFF3B]"
              : "bg-[#101C10] text-[#39FF14] border border-[#39FF14]/60 hover:bg-[#162916]"
          }`}
        >
          {audio.isPlaying ? (
            <>
              <Pause className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Pause Music</span>
            </>
          ) : (
            <>
              <Play className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Play Gaming Music</span>
            </>
          )}
        </button>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-black/80 border border-[#192919]">
          {GAMING_TRACKS.map((track) => {
            const active = track.id === audio.trackId;
            return (
              <button
                key={track.id}
                type="button"
                onClick={() => {
                  gamingAudio.setTrack(track.id as TrackId);
                  if (!audio.isPlaying && !audio.userPaused) {
                    void gamingAudio.play(true);
                  }
                }}
                aria-pressed={active}
                className={`px-2.5 py-1.5 min-h-[32px] rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? "bg-[#122910] text-[#39FF14] border border-[#39FF14]/50"
                    : "text-zinc-300 hover:text-zinc-100"
                }`}
              >
                {track.label}
              </button>
            );
          })}
        </div>

        <span className="text-xs text-zinc-400 font-mono tabular-nums whitespace-nowrap">
          {audio.isPlaying ? `Playing: ${activeTrack.label} (${activeTrack.bpm} BPM)` : `Ready: ${activeTrack.label}`}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              gamingAudio.setVolume(audio.volume > 0 ? 0 : 0.32)
            }
            aria-label={audio.volume === 0 ? "Unmute music" : "Mute music"}
            className="p-2 min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-[#1B2E1B] bg-black/70 text-zinc-200 hover:text-[#39FF14] hover:border-[#39FF14]/50 transition-colors cursor-pointer"
          >
            {audio.volume === 0 ? (
              <VolumeX className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Volume2 className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
          <label className="flex items-center gap-2 text-xs text-zinc-300 whitespace-nowrap">
            <span>Volume</span>
            <input
              type="range"
              min={0}
              max={100}
              value={volumePercent}
              onChange={(e) =>
                gamingAudio.setVolume(Number(e.target.value) / 100)
              }
              aria-label="Music volume"
              aria-valuetext={`${volumePercent}%`}
              className="w-20 sm:w-24 accent-[#39FF14] cursor-pointer"
            />
            <span className="font-mono tabular-nums text-zinc-400 w-9 text-right">
              {volumePercent}%
            </span>
          </label>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-black/80 border border-[#192919]">
          <Sparkles
            className="w-3.5 h-3.5 text-[#39FF14] ml-1.5 mr-0.5 shrink-0"
            aria-hidden="true"
          />
          {(
            [
              { id: "full", label: "Full FX" },
              { id: "subtle", label: "Subtle" },
              { id: "off", label: "Static" }
            ] as const
          ).map((mode) => {
            const active = fxMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => onFxModeChange(mode.id)}
                aria-pressed={active}
                className={`px-2.5 py-1.5 min-h-[32px] rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? "bg-[#122910] text-[#39FF14] border border-[#39FF14]/50"
                    : "text-zinc-300 hover:text-zinc-100"
                }`}
              >
                {mode.label}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
