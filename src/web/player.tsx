import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from "react";
import type { Song } from "./api.ts";
import { useSpotifyCover } from "./components.tsx";
import {
  Close,
  LinkIcon,
  MusicNote,
  Next,
  Pause,
  Play,
  Previous,
  Repeat,
  Shuffle,
  SpotifyLogo,
  Swap,
} from "./icons.tsx";
import {
  formatLength,
  otherPlatform,
  platformName,
  songIdOn,
  type Platform,
} from "./music.ts";

type Controls = { toggle(): void; seek(seconds: number): void; pause(): void };

type EmbedProps = {
  id: string;
  /** whether it starts playing as soon as it loads */
  autoplay: boolean;
  /** the song's length in seconds, when Transpose knows it */
  length: number | undefined;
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

function loadScript(
  src: string,
  ready: string,
  value: (win: Win, arg: unknown) => unknown,
) {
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
  youtubeApi ??= loadScript(
    "https://www.youtube.com/iframe_api",
    "onYouTubeIframeAPIReady",
    (win) => win["YT"],
  );
  return youtubeApi;
}

function loadSpotify() {
  spotifyApi ??= loadScript(
    "https://open.spotify.com/embed/iframe-api/v1",
    "onSpotifyIframeApiReady",
    (_win, api) => api,
  );
  return spotifyApi;
}

// Only one embed plays at a time: playing a song to check it before adding it pauses the
// playlist at the bottom of the page, and the other way round.
const embeds = new Set<Controls>();

function playAlone(mine: Controls) {
  for (const other of embeds) if (other !== mine) other.pause();
}

// ---- whether Spotify plays only previews ----

// Spotify's player plays a short preview of each song to someone who isn't logged in to Spotify in
// this browser. It doesn't say so until a song plays, and then the length it reports is the
// preview's, not the song's. Transpose remembers what it last saw, so every Spotify cover can ask
// for a login before anything plays, until a whole song plays again.
const PREVIEW_KEY = "transpose.spotifyPreviewOnly";
const PREVIEW_SECONDS = 31; // Spotify's previews are 30 seconds at most

function readPreviewOnly() {
  try {
    return localStorage.getItem(PREVIEW_KEY) === "true";
  } catch {
    return false;
  }
}

let spotify = { previewOnly: readPreviewOnly(), reloads: 0 };
const spotifyListeners = new Set<() => void>();

function updateSpotify(change: Partial<typeof spotify>) {
  spotify = { ...spotify, ...change };
  try {
    localStorage.setItem(PREVIEW_KEY, String(spotify.previewOnly));
  } catch {
    // private windows can refuse storage; it's just forgotten on reload
  }
  for (const listener of spotifyListeners) listener();
}

function previewSeen(previewOnly: boolean) {
  if (previewOnly !== spotify.previewOnly) updateSpotify({ previewOnly });
}

// Logging in happens in a new tab. Back here, the Spotify players load again so they pick up the
// login, and the next song that plays says whether it worked.
let awaitingLogin = false;
window.addEventListener("focus", () => {
  if (!awaitingLogin) return;
  awaitingLogin = false;
  updateSpotify({ previewOnly: false, reloads: spotify.reloads + 1 });
});

function useSpotifyState() {
  return useSyncExternalStore(
    (listener) => {
      spotifyListeners.add(listener);
      return () => spotifyListeners.delete(listener);
    },
    () => spotify,
  );
}

/** Keeps the latest callbacks in refs, so a player made once still calls the current ones. */
function useLatest<T>(value: T) {
  const ref = useRef(value);
  ref.current = value;
  return ref;
}

function YoutubeEmbed({
  id,
  autoplay,
  onPlaying,
  onProgress,
  onEnded,
  controls,
}: EmbedProps) {
  const host = useRef<HTMLDivElement>(null);
  const playing = useLatest(onPlaying);
  const progress = useLatest(onProgress);
  const ended = useLatest(onEnded);
  // until it first plays, the video shows its thumbnail rather than a black first frame
  const [started, setStarted] = useState(false);

  useEffect(() => {
    let player: any = null;
    let cancelled = false;
    const mine: Controls = {
      toggle() {
        if (typeof player?.getPlayerState !== "function") return;
        if (player.getPlayerState() === 1) player.pauseVideo();
        else player.playVideo();
      },
      seek(seconds) {
        player?.seekTo?.(seconds, true);
      },
      pause() {
        player?.pauseVideo?.();
      },
    };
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
        playerVars: {
          autoplay: autoplay ? 1 : 0,
          playsinline: 1,
          rel: 0,
          origin: location.origin,
        },
        events: {
          onStateChange: (event: { data: number }) => {
            if (event.data === 1) {
              setStarted(true);
              playAlone(mine);
              playing.current(true);
            }
            if (event.data === 2) playing.current(false);
            if (event.data === 0) {
              playing.current(false);
              ended.current();
            }
          },
        },
      });
      embeds.add(mine);
      controls.current = mine;
    });
    return () => {
      cancelled = true;
      clearInterval(timer);
      embeds.delete(mine);
      controls.current = null;
      player?.destroy?.();
    };
  }, [id]);

  return (
    <div className="playing__embed">
      <div ref={host} className="playing__frame" />
      {!started && (
        <img
          className="playing__poster"
          src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`}
          alt=""
          aria-hidden="true"
          onClick={() => controls.current?.toggle()}
        />
      )}
    </div>
  );
}

function SpotifyEmbed({
  id,
  autoplay,
  length,
  onPlaying,
  onProgress,
  onEnded,
  controls,
}: EmbedProps) {
  const host = useRef<HTMLDivElement>(null);
  const playing = useLatest(onPlaying);
  const progress = useLatest(onProgress);
  const ended = useLatest(onEnded);
  const songLength = useLatest(length);
  const { previewOnly, reloads } = useSpotifyState();

  useEffect(() => {
    let controller: any = null;
    let cancelled = false;
    const mine: Controls = {
      toggle: () => controller?.togglePlay(),
      seek: (seconds) => controller?.seek(seconds),
      pause: () => controller?.pause?.(),
    };
    loadSpotify().then((api) => {
      if (cancelled || host.current === null) return;
      const mount = document.createElement("div");
      host.current.replaceChildren(mount);
      api.createController(
        mount,
        { uri: `spotify:track:${id}`, width: "100%", height: 152 },
        (made: any) => {
          if (cancelled) {
            made.destroy?.();
            return;
          }
          controller = made;
          let finished = false;
          let paused = true;
          made.addListener("ready", () => {
            if (autoplay) made.play?.();
          });
          made.addListener(
            "playback_update",
            (event: {
              data: { isPaused: boolean; position: number; duration: number };
            }) => {
              const { isPaused, position, duration } = event.data;
              if (!isPaused && duration > 0) {
                // a song Transpose knows is that short isn't a preview
                const seconds = duration / 1000;
                const known = songLength.current;
                previewSeen(
                  seconds <= PREVIEW_SECONDS &&
                    (known === undefined || known > seconds + 5),
                );
              }
              if (paused && !isPaused) playAlone(mine);
              paused = isPaused;
              playing.current(!isPaused);
              progress.current(position / 1000, duration / 1000);
              // the embed has no "ended" event; a position at the very end means the track finished
              if (duration > 0 && position < duration - 2000) finished = false;
              if (!finished && duration > 0 && position >= duration - 800) {
                finished = true;
                ended.current();
              }
            },
          );
          embeds.add(mine);
          controls.current = mine;
        },
      );
    });
    return () => {
      cancelled = true;
      embeds.delete(mine);
      controls.current = null;
      controller?.destroy?.();
    };
  }, [id, reloads]);

  // The embed plays the song, but the title beside it already says what it is, so its own card
  // stays under the album cover. Spotify's logo in the corner opens the track on Spotify.
  const cover = useSpotifyCover(id);
  return (
    <div className="playing__embed playing__embed--spotify">
      <div ref={host} className="playing__frame" />
      <div
        className={`playing__cover${previewOnly ? " playing__cover--preview" : ""}`}
        aria-hidden="true"
        onClick={() => controls.current?.toggle()}
      >
        {cover !== null ? <img src={cover} alt="" /> : <MusicNote />}
      </div>
      {previewOnly && (
        <a
          className="playing__login"
          href={`https://accounts.spotify.com/login?continue=${encodeURIComponent("https://open.spotify.com/")}`}
          target="_blank"
          rel="noopener noreferrer"
          title="Spotify plays only previews until you log in to Spotify in this browser."
          onClick={() => {
            awaitingLogin = true;
          }}
        >
          LOG IN
          <span className="sr"> to Spotify to hear whole songs, not previews</span>
        </a>
      )}
      <a
        className="playing__brand"
        href={`https://open.spotify.com/track/${id}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Open in Spotify"
        title="Open in Spotify"
      >
        <SpotifyLogo />
      </a>
    </div>
  );
}

/**
 * A timeline under the song, drawn like a staff line: drag or click to jump, or use the arrow
 * keys. It works the same for both players, including the small Spotify one.
 */
function Timeline({
  position,
  duration,
  onSeek,
}: {
  position: number;
  duration: number;
  onSeek: (seconds: number) => void;
}) {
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

function useDockHeight(dock: { current: HTMLElement | null }) {
  useLayoutEffect(() => {
    const root = document.documentElement;
    const section = dock.current;
    if (section === null) return;
    const measure = () =>
      root.style.setProperty("--dock", `${section.offsetHeight}px`);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(section);
    return () => {
      observer.disconnect();
      root.style.removeProperty("--dock");
    };
  }, [dock]);
}

/**
 * A song in an embedded Spotify or YouTube player, with Transpose's own controls around it: the
 * title and artist, a timeline, play and pause, and a switch to the song's link on the other
 * platform. The player at the bottom of the page uses it, and so does the preview of a song
 * before it's added to a playlist.
 */
export function Player({
  song,
  platform,
  onSwitch,
  autoplay = true,
  onEnded = () => {},
  heading: Heading = "h2",
  label,
  note,
  before,
  after,
  otherwise,
}: {
  song: Song;
  /** the platform it plays on; the song has a link there */
  platform: Platform;
  onSwitch: (platform: Platform) => void;
  /** whether a song starts as soon as it loads; a playing song keeps playing when switched */
  autoplay?: boolean;
  onEnded?: () => void;
  heading?: "h2" | "h3";
  /** the small capitals above the title */
  label?: ReactNode;
  /** a line under the artist */
  note?: ReactNode;
  /** controls before and after the play button */
  before?: ReactNode;
  after?: ReactNode;
  /** what stands in for the switch when the song has no link on the other platform */
  otherwise?: ReactNode;
}) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState({ position: 0, duration: 0 });
  const controls = useRef<Controls | null>(null);
  const id = songIdOn(song, platform)!;
  const other = otherPlatform(platform);
  const canSwitch = songIdOn(song, other) !== undefined;
  const Embed = platform === "YOUTUBE" ? YoutubeEmbed : SpotifyEmbed;
  const length = formatLength(song.duration);

  // a new song or player starts from the top
  useEffect(() => setProgress({ position: 0, duration: 0 }), [platform, id]);

  return (
    <div className="playing__inner">
      <Embed
        key={`${platform}:${id}`}
        id={id}
        autoplay={autoplay || isPlaying}
        length={song.duration}
        onPlaying={setIsPlaying}
        onProgress={(position, duration) => setProgress({ position, duration })}
        onEnded={onEnded}
        controls={controls}
      />
      <div className="playing__info">
        {label !== undefined && <p className="playing__label">{label}</p>}
        <Heading className="playing__title">{song.title}</Heading>
        <p className="playing__artist">
          {song.artist}
          {length && ` · ${length}`}
        </p>
        {note !== undefined && <p className="playing__note">{note}</p>}
      </div>
      <Timeline
        position={progress.position}
        duration={progress.duration || song.duration || 0}
        onSeek={(seconds) => {
          controls.current?.seek(seconds);
          setProgress((current) => ({ ...current, position: seconds }));
        }}
      />
      <div className="controls">
        {before}
        <button
          type="button"
          className="icon-button icon-button--big"
          aria-label={isPlaying ? "Pause" : "Play"}
          data-tip={isPlaying ? "Pause" : "Play"}
          onClick={() => controls.current?.toggle()}
        >
          {isPlaying ? <Pause /> : <Play />}
        </button>
        {after}
        <span className="controls__gap" aria-hidden="true" />
        {canSwitch ? (
          <button
            type="button"
            className="pill-button"
            onClick={() => onSwitch(other)}
          >
            <Swap />
            SWITCH TO {platformName(other).toUpperCase()}
          </button>
        ) : (
          otherwise
        )}
      </div>
    </div>
  );
}

/** The player docked at the bottom of the page, for the playlist that's playing. */
export function NowPlaying({
  song,
  playlist,
  title,
  platform,
  preferred,
  onSwitch,
  onEnded,
  onPrevious,
  onNext,
  onStop,
  shuffle,
  onShuffle,
  repeat,
  onRepeat,
  onAddLink,
}: {
  song: Song;
  playlist: string;
  title: string;
  /** the platform it plays on: the preferred one, unless the song has no link there */
  platform: Platform;
  preferred: Platform;
  onSwitch: (platform: Platform) => void;
  onEnded: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onStop: () => void;
  shuffle: boolean;
  onShuffle: () => void;
  repeat: boolean;
  onRepeat: () => void;
  /** offered when the song has no link on the other platform; absent when the person can't add */
  onAddLink?: (platform: Platform) => void;
}) {
  const other = otherPlatform(platform);
  const dock = useRef<HTMLElement>(null);
  useDockHeight(dock);

  return (
    <section
      ref={dock}
      className="playing"
      aria-label={`Now playing: ${song.title}`}
    >
      <Player
        song={song}
        platform={platform}
        onSwitch={onSwitch}
        onEnded={onEnded}
        label={
          <>
            NOW PLAYING
            <span aria-hidden="true"> · </span>
            <a
              className="playing__from"
              href={`#/playlist/${encodeURIComponent(playlist)}`}
            >
              <span className="sr">from </span>
              {title}
            </a>
          </>
        }
        note={
          platform !== preferred
            ? `Not on ${platformName(preferred)} yet, so this plays on ${platformName(platform)}.`
            : undefined
        }
        before={
          <>
            <button
              type="button"
              className="icon-button"
              aria-label="Shuffle"
              data-tip="Shuffle"
              aria-pressed={shuffle}
              onClick={onShuffle}
            >
              <Shuffle />
            </button>
            <button
              type="button"
              className="icon-button"
              aria-label="Previous song"
              data-tip="Previous"
              onClick={onPrevious}
            >
              <Previous />
            </button>
          </>
        }
        after={
          <>
            <button
              type="button"
              className="icon-button"
              aria-label="Next song"
              data-tip="Next"
              onClick={onNext}
            >
              <Next />
            </button>
            <button
              type="button"
              className="icon-button"
              aria-label="Repeat the playlist"
              data-tip="Repeat"
              aria-pressed={repeat}
              onClick={onRepeat}
            >
              <Repeat />
            </button>
          </>
        }
        otherwise={
          onAddLink !== undefined && (
            <button
              type="button"
              className="pill-button"
              onClick={() => onAddLink(other)}
            >
              <LinkIcon />
              ADD {platformName(other).toUpperCase()} LINK
            </button>
          )
        }
      />
      <button
        type="button"
        className="icon-button playing__close"
        aria-label="Stop playing"
        data-tip="Stop"
        onClick={onStop}
      >
        <Close />
      </button>
    </section>
  );
}
