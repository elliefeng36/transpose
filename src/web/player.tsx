// The now-playing row: an embedded YouTube or Spotify player with the playlist's controls.
// Playback stays on the original platform; the embeds' APIs report progress and take commands.
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { Song } from "./api.ts";
import { LinkIcon, Next, Pause, Play, Previous, Repeat, Shuffle, Swap } from "./icons.tsx";
import { formatLength, otherPlatform, platformName, songIdOn, type Platform } from "./music.ts";

type Controls = { toggle(): void; seek(seconds: number): void };

type EmbedProps = {
  id: string;
  onPlaying: (playing: boolean) => void;
  /** where playback is and how long the track is, in seconds */
  onProgress: (position: number, duration: number) => void;
  onEnded: () => void;
  controls: { current: Controls | null };
};

// Each embed API loads once, from a script tag, and announces itself on a window callback.
type Win = Window & Record<string, any>;
let youtubeApi: Promise<any> | null = null;
let spotifyApi: Promise<any> | null = null;

function loadScript(src: string, ready: string, value: (win: Win, arg: unknown) => unknown) {
  return new Promise<any>((resolve) => {
    const win = window as Win;
    const before = win[ready];
    win[ready] = (arg: unknown) => {
      before?.(arg);
      resolve(value(win, arg));
    };
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    document.head.append(script);
  });
}

function loadYoutube() {
  youtubeApi ??= loadScript("https://www.youtube.com/iframe_api", "onYouTubeIframeAPIReady", (win) => win["YT"]);
  return youtubeApi;
}

function loadSpotify() {
  spotifyApi ??= loadScript("https://open.spotify.com/embed/iframe-api/v1", "onSpotifyIframeApiReady", (_win, api) => api);
  return spotifyApi;
}

/** Keeps the latest callbacks in refs, so a player made once still calls the current ones. */
function useLatest<T>(value: T) {
  const ref = useRef(value);
  ref.current = value;
  return ref;
}

function YoutubeEmbed({ id, onPlaying, onProgress, onEnded, controls }: EmbedProps) {
  const host = useRef<HTMLDivElement>(null);
  const playing = useLatest(onPlaying);
  const progress = useLatest(onProgress);
  const ended = useLatest(onEnded);

  useEffect(() => {
    let player: any = null;
    let cancelled = false;
    // the YouTube API has no progress event, so ask it twice a second
    const timer = setInterval(() => {
      if (typeof player?.getCurrentTime !== "function") return;
      progress.current(player.getCurrentTime() ?? 0, player.getDuration() ?? 0);
    }, 500);
    loadYoutube().then((YT) => {
      if (cancelled || host.current === null) return;
      const mount = document.createElement("div");
      host.current.replaceChildren(mount);
      player = new YT.Player(mount, {
        videoId: id,
        width: "100%",
        height: "100%",
        playerVars: { autoplay: 1, playsinline: 1, rel: 0, origin: location.origin },
        events: {
          onStateChange: (event: { data: number }) => {
            if (event.data === 1) playing.current(true);
            if (event.data === 2) playing.current(false);
            if (event.data === 0) {
              playing.current(false);
              ended.current();
            }
          },
        },
      });
      controls.current = {
        toggle() {
          if (typeof player?.getPlayerState !== "function") return;
          if (player.getPlayerState() === 1) player.pauseVideo();
          else player.playVideo();
        },
        seek(seconds) {
          player?.seekTo?.(seconds, true);
        },
      };
    });
    return () => {
      cancelled = true;
      clearInterval(timer);
      controls.current = null;
      player?.destroy?.();
    };
  }, [id]);

  return <div ref={host} className="playing__embed" />;
}

function SpotifyEmbed({ id, onPlaying, onProgress, onEnded, controls }: EmbedProps) {
  const host = useRef<HTMLDivElement>(null);
  const playing = useLatest(onPlaying);
  const progress = useLatest(onProgress);
  const ended = useLatest(onEnded);

  useEffect(() => {
    let controller: any = null;
    let cancelled = false;
    loadSpotify().then((api) => {
      if (cancelled || host.current === null) return;
      const mount = document.createElement("div");
      host.current.replaceChildren(mount);
      api.createController(mount, { uri: `spotify:track:${id}`, width: "100%", height: 152 }, (made: any) => {
        if (cancelled) {
          made.destroy?.();
          return;
        }
        controller = made;
        let finished = false;
        made.addListener("ready", () => made.play?.());
        made.addListener("playback_update", (event: { data: { isPaused: boolean; position: number; duration: number } }) => {
          const { isPaused, position, duration } = event.data;
          playing.current(!isPaused);
          progress.current(position / 1000, duration / 1000);
          // the embed has no "ended" event; a position at the very end means the track finished
          if (duration > 0 && position < duration - 2000) finished = false;
          if (!finished && duration > 0 && position >= duration - 800) {
            finished = true;
            ended.current();
          }
        });
        controls.current = {
          toggle: () => made.togglePlay(),
          seek: (seconds) => made.seek(seconds),
        };
      });
    });
    return () => {
      cancelled = true;
      controls.current = null;
      controller?.destroy?.();
    };
  }, [id]);

  return <div ref={host} className="playing__embed playing__embed--spotify" />;
}

/**
 * A timeline under the song, drawn like a staff line: drag or click to jump, or use the arrow
 * keys. It works the same for both players, including the small Spotify one.
 */
function Timeline({ position, duration, onSeek }: { position: number; duration: number; onSeek: (seconds: number) => void }) {
  // while someone drags, show where they are rather than where the player is
  const [dragging, setDragging] = useState<number | null>(null);
  const shown = Math.min(dragging ?? position, duration || 0);
  const whole = Math.max(1, Math.round(duration));
  const fill = `${(shown / whole) * 100}%`;

  return (
    <div className="seek">
      <span aria-hidden="true">{formatLength(Math.floor(shown))}</span>
      <input
        type="range"
        min={0}
        max={whole}
        step={1}
        value={Math.floor(shown)}
        disabled={duration <= 0}
        aria-label="Position in the song"
        aria-valuetext={`${formatLength(Math.floor(shown))} of ${formatLength(whole)}`}
        style={{ "--fill": fill } as CSSProperties}
        onPointerDown={() => setDragging(shown)}
        onChange={(event) => {
          const seconds = Number(event.target.value);
          if (dragging !== null) setDragging(seconds);
          else onSeek(seconds); // keyboard
        }}
        onPointerUp={(event) => {
          onSeek(Number((event.target as HTMLInputElement).value));
          setDragging(null);
        }}
        onPointerCancel={() => setDragging(null)}
      />
      <span aria-hidden="true">{formatLength(whole)}</span>
    </div>
  );
}

export function NowPlaying({
  song,
  platform,
  preferred,
  onSwitch,
  onEnded,
  onPrevious,
  onNext,
  shuffle,
  onShuffle,
  repeat,
  onRepeat,
  onAddLink,
}: {
  song: Song;
  /** the platform it plays on: the preferred one, unless the song has no link there */
  platform: Platform;
  preferred: Platform;
  onSwitch: (platform: Platform) => void;
  onEnded: () => void;
  onPrevious: () => void;
  onNext: () => void;
  shuffle: boolean;
  onShuffle: () => void;
  repeat: boolean;
  onRepeat: () => void;
  /** offered when the song has no link on the other platform; absent when the person can't add */
  onAddLink?: (platform: Platform) => void;
}) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState({ position: 0, duration: 0 });
  const controls = useRef<Controls | null>(null);
  const id = songIdOn(song, platform)!;
  const other = otherPlatform(platform);
  const canSwitch = songIdOn(song, other) !== undefined;
  const Embed = platform === "YOUTUBE" ? YoutubeEmbed : SpotifyEmbed;
  const length = formatLength(song.duration);
  const row = useRef<HTMLElement>(null);

  useEffect(() => {
    row.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [song._id]);

  // a new song or player starts from the top
  useEffect(() => setProgress({ position: 0, duration: 0 }), [platform, id]);

  return (
    <section ref={row} className="playing" aria-label={`Now playing: ${song.title}`}>
      <Embed
        key={`${platform}:${id}`}
        id={id}
        onPlaying={setIsPlaying}
        onProgress={(position, duration) => setProgress({ position, duration })}
        onEnded={onEnded}
        controls={controls}
      />
      <div className="playing__info">
        <p className="playing__label">NOW PLAYING</p>
        <h2 className="playing__title">{song.title}</h2>
        <p className="playing__artist">
          {song.artist}
          {length && ` · ${length}`}
        </p>
        {platform !== preferred && (
          <p className="playing__note">Not on {platformName(preferred)} yet, so this plays on {platformName(platform)}.</p>
        )}
        <Timeline
          position={progress.position}
          duration={progress.duration || song.duration || 0}
          onSeek={(seconds) => {
            controls.current?.seek(seconds);
            setProgress((current) => ({ ...current, position: seconds }));
          }}
        />
        <div className="controls">
          <button type="button" className="icon-button" aria-label="Shuffle" aria-pressed={shuffle} onClick={onShuffle}>
            <Shuffle />
          </button>
          <button type="button" className="icon-button" aria-label="Previous song" onClick={onPrevious}>
            <Previous />
          </button>
          <button
            type="button"
            className="icon-button icon-button--big"
            aria-label={isPlaying ? "Pause" : "Play"}
            onClick={() => controls.current?.toggle()}
          >
            {isPlaying ? <Pause /> : <Play />}
          </button>
          <button type="button" className="icon-button" aria-label="Next song" onClick={onNext}>
            <Next />
          </button>
          <button type="button" className="icon-button" aria-label="Repeat the playlist" aria-pressed={repeat} onClick={onRepeat}>
            <Repeat />
          </button>
          <span className="controls__gap" aria-hidden="true" />
          {canSwitch ? (
            <button type="button" className="pill-button" onClick={() => onSwitch(other)}>
              <Swap />
              SWITCH TO {platformName(other).toUpperCase()}
            </button>
          ) : (
            onAddLink !== undefined && (
              <button type="button" className="pill-button" onClick={() => onAddLink(other)}>
                <LinkIcon />
                ADD {platformName(other).toUpperCase()} LINK
              </button>
            )
          )}
        </div>
      </div>
    </section>
  );
}
