// The popups: a new playlist, inviting someone, exporting, adding a song, and answering an invite.
import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  call,
  errorCode,
  exportPlaylist,
  type Invitation,
  type Member,
  type LinkPreview,
  type SearchResult,
  type Song,
  type SpotifyTrack,
} from "./api.ts";
import {
  CLEF,
  Cover,
  QUARTER_NOTE,
  QUARTER_REST,
  DropCap,
  LoadingStaff,
  useLoadingShown,
  Sheet,
  StaffLines,
} from "./components.tsx";
import { LinkIcon, Plus, Search, UserMinus } from "./icons.tsx";
import {
  formatLength,
  linkPlatform,
  otherPlatform,
  platformName,
  songIdOn,
  type Platform,
} from "./music.ts";
import { Player } from "./player.tsx";
import { useNotify } from "./shell.ts";
import { originalLink, parseSongLink } from "../link-parsing-utils.ts";
import { parsePlaylistCsv, playlistCsvMaxBytes } from "./playlist-csv.ts";

function useFocusFirst() {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return ref;
}

// ---- a new playlist ----

export function NewPlaylistSheet({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const heading = useId();
  const input = useFocusFirst();
  const csvInput = useRef<HTMLInputElement>(null);
  const notify = useNotify();
  const [title, setTitle] = useState("");
  const [csv, setCsv] = useState<File | null>(null);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const importing = useLoadingShown(progress !== "");

  function chooseCsv(file: File | null) {
    if (busy) return;
    setError(null);
    if (file && !/\.csv$/i.test(file.name)) {
      setError("Choose a playlist .csv file.");
      return;
    }
    setCsv(file);
    if (file)
      setTitle(
        (current) =>
          current.trim() ||
          file.name
            .replace(/\.csv$/i, "")
            .trim()
            .slice(0, 100),
      );
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const name = title.trim();
    if (name === "" || busy) return;
    setBusy(true);
    setError(null);
    let tracks: ReturnType<typeof parsePlaylistCsv> | undefined;
    if (csv) {
      try {
        if (csv.size > playlistCsvMaxBytes)
          throw new Error("Choose a CSV file no larger than 1 MB.");
        tracks = parsePlaylistCsv(await csv.text());
      } catch (failure) {
        setError(
          failure instanceof Error
            ? failure.message
            : "Couldn't read the CSV file.",
        );
        setBusy(false);
        return;
      }
    }
    try {
      const { playlist } = await call("/playlists/create", { title: name });
      if (tracks) {
        let added = 0;
        for (const [index, link] of tracks.links.entries()) {
          setProgress(
            `Importing track ${index + 1} of ${tracks.links.length}…`,
          );
          try {
            await call("/playlists/add-link", { playlist, link });
            added++;
          } catch (failure) {
            if (errorCode(failure) === "UNAUTHORIZED") break;
          }
        }
        const skipped = tracks.skipped + tracks.links.length - added;
        notify(
          `Imported ${added} of ${added + skipped} tracks.${skipped ? ` Skipped ${skipped} tracks.` : ""}`,
        );
      }
      onCreated(playlist);
      onClose();
    } catch (failure) {
      setError(
        errorCode(failure) === "CONFLICT"
          ? "There's already a playlist with that name on Transpose. Try another name."
          : "Couldn't create the playlist. Try again.",
      );
      setBusy(false);
    }
  }

  return (
    <Sheet
      labelledBy={heading}
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <form onSubmit={submit}>
        <div className="sheet__heading" style={{ display: "flex" }}>
          <DropCap as="h2" small text="New playlist" id={heading} />
        </div>
        <div className="field">
          <label className="label" htmlFor={`${heading}-title`}>
            NAME
          </label>
          <input
            ref={input}
            id={`${heading}-title`}
            className="input"
            maxLength={100}
            disabled={busy}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Road Trip"
          />
        </div>
        <div
          className="field"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            if (event.dataTransfer.files.length === 1)
              chooseCsv(event.dataTransfer.files[0]);
            else if (!busy) setError("Drop one playlist CSV at a time.");
          }}
        >
          <h3 className="label" id={`${heading}-csv-label`}>
            OR IMPORT FROM CSV
          </h3>
          <div
            className="playlist-import"
            role="group"
            aria-labelledby={`${heading}-csv-label`}
          >
            <p className="playlist-import__links">
              <a
                href="https://exportify.app/"
                target="_blank"
                rel="noopener noreferrer"
              >
                Import from Spotify
              </a>
              {" · "}
              <a
                href="https://exportyoutubeplaylist.com/tools/export-youtube-playlist-to-csv"
                target="_blank"
                rel="noopener noreferrer"
              >
                Import from YouTube
              </a>
            </p>
            <input
              ref={csvInput}
              hidden
              type="file"
              accept=".csv,text/csv"
              disabled={busy}
              onChange={(event) => {
                chooseCsv(event.target.files?.[0] ?? null);
                event.target.value = "";
              }}
            />
            <div className="playlist-import__actions">
              <button
                type="button"
                className="pill-button playlist-import__button"
                disabled={busy}
                aria-describedby={`${heading}-csv-hint`}
                onClick={() => csvInput.current?.click()}
              >
                {csv ? "Change CSV" : "Choose CSV"}
              </button>
              {csv && (
                <button
                  type="button"
                  className="pill-button playlist-import__button"
                  disabled={busy}
                  onClick={() => chooseCsv(null)}
                >
                  Remove CSV
                </button>
              )}
            </div>
            <p
              className="playlist-import__hint"
              id={`${heading}-csv-hint`}
              aria-live="polite"
            >
              {csv ? csv.name : "Or drag and drop the downloaded CSV here."}
            </p>
          </div>
        </div>
        {importing && <LoadingStaff inline caption={progress} />}
        {error !== null && (
          <p className="message message--error" role="alert">
            {error}
          </p>
        )}
        <div className="sheet__buttons">
          <button
            type="submit"
            className="pill-button pill-button--primary"
            disabled={busy || title.trim() === ""}
          >
            {csv ? "IMPORT PLAYLIST" : "CREATE"}
          </button>
        </div>
      </form>
    </Sheet>
  );
}

// ---- inviting someone to a playlist ----

type Permissions = { canAdd: boolean; canRemove: boolean };

/** What someone with these permissions can do, as the end of "They'll be able to …". */
function abilities({ canAdd, canRemove }: Permissions) {
  if (canAdd && canRemove) return "listen, add songs, and remove songs";
  if (canAdd) return "listen and add songs";
  if (canRemove) return "listen and remove songs";
  return "listen";
}

/**
 * Two switches, for adding songs (marked with a quarter note) and for removing them (marked
 * with a quarter rest), as pills that fill in when on. A permission the person choosing doesn't
 * have themselves can't be switched on.
 */
function PermissionChoices({
  legend,
  value,
  mayGive = { canAdd: true, canRemove: true },
  disabled = false,
  compact = false,
  onChange,
}: {
  legend: string;
  value: Permissions;
  mayGive?: Permissions;
  disabled?: boolean;
  /** smaller pills, for a row in the members list; the legend is only for screen readers */
  compact?: boolean;
  onChange: (value: Permissions) => void;
}) {
  const switches = [
    { key: "canAdd", label: "ADD SONGS", mark: QUARTER_NOTE, shape: "note" },
    { key: "canRemove", label: "REMOVE SONGS", mark: QUARTER_REST, shape: "rest" },
  ] as const;
  return (
    <fieldset className={`permissions${compact ? " permissions--compact" : ""}`}>
      <legend className={compact ? "sr" : "label"}>{legend}</legend>
      <div className="choices">
        {switches.map(({ key, label, mark, shape }) => (
          <label
            key={key}
            className={`choice choice--switch${!mayGive[key] ? " choice--unavailable" : ""}`}
          >
            <input
              type="checkbox"
              className="sr"
              checked={value[key]}
              disabled={disabled || (!mayGive[key] && !value[key])}
              onChange={(event) =>
                onChange({ ...value, [key]: event.target.checked })
              }
            />
            <span className="choice__text">
              <span
                className={`choice__mark choice__mark--${shape}`}
                aria-hidden="true"
              >
                {mark}
              </span>
              {label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function InviteMemberSheet({
  playlist,
  title,
  mayGive,
  onClose,
}: {
  playlist: string;
  title: string;
  /** what the inviter can do, and so may let someone else do: everything, for the owner */
  mayGive: Permissions;
  onClose: () => void;
}) {
  const heading = useId();
  const input = useFocusFirst();
  const notify = useNotify();
  const [name, setName] = useState("");
  const [allowed, setAllowed] = useState<Permissions>({
    canAdd: mayGive.canAdd,
    canRemove: false,
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const invitee = name.trim().toLowerCase();
    if (!/^[a-z0-9_-]{3,32}$/.test(invitee)) {
      setError("Usernames are 3–32 letters, numbers, dashes, or underscores.");
      return;
    }
    setBusy(true);
    try {
      await call("/playlists/invite", { playlist, invitee, ...allowed });
      notify(`Invited ${invitee} to ${title}.`);
      onClose();
    } catch (failure) {
      const code = errorCode(failure);
      setError(
        code === "NOT_FOUND"
          ? "No one has that username."
          : code === "FORBIDDEN"
            ? "They're already on this playlist, or already invited."
            : "Couldn't send the invite. Try again.",
      );
      setBusy(false);
    }
  }

  return (
    <Sheet labelledBy={heading} onClose={onClose}>
      <form onSubmit={submit}>
        <div className="sheet__heading" style={{ display: "flex" }}>
          <DropCap as="h2" small text="Invite a friend" id={heading} />
        </div>
        <p className="hint">
          They'll find the invite under Invites, and can listen to the playlist
          once they accept.
        </p>
        <div className="field">
          <label className="label" htmlFor={`${heading}-name`}>
            USERNAME
          </label>
          <input
            ref={input}
            id={`${heading}-name`}
            className="input"
            autoCapitalize="none"
            spellCheck={false}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <PermissionChoices
          legend="THEY CAN ALSO"
          value={allowed}
          mayGive={mayGive}
          disabled={busy}
          onChange={setAllowed}
        />
        <p className="hint permissions__summary" aria-live="polite">
          {`They'll be able to ${abilities(allowed)}.`}
          {(!mayGive.canAdd || !mayGive.canRemove) &&
            " You can only let them do what you can do here."}
        </p>
        {error !== null && (
          <p className="message message--error" role="alert">
            {error}
          </p>
        )}
        <div className="sheet__buttons">
          <button
            type="submit"
            className="pill-button pill-button--primary"
            disabled={busy || name.trim() === ""}
          >
            INVITE
          </button>
        </div>
      </form>
    </Sheet>
  );
}

// ---- exporting through Soundiiz ----

export function ExportSheet({
  playlist,
  defaultPlayer,
  onClose,
}: {
  playlist: string;
  defaultPlayer: Platform;
  onClose: () => void;
}) {
  const heading = useId();
  const [state, setState] = useState<{
    busy?: Platform;
    url?: string;
    error?: string;
  }>({});
  const preparing = useLoadingShown(state.busy !== undefined);

  async function prepare(platform: Platform) {
    setState({ busy: platform });
    try {
      const url = await exportPlaylist(
        playlist,
        platform === "SPOTIFY" ? "spotify" : "youtube",
      );
      setState({ url });
    } catch (failure) {
      setState({
        error:
          failure instanceof Error
            ? failure.message
            : "Couldn't prepare the export.",
      });
    }
  }

  const order: Platform[] = [defaultPlayer, otherPlatform(defaultPlayer)];
  return (
    <Sheet labelledBy={heading} onClose={onClose}>
      <div className="sheet__heading" style={{ display: "flex" }}>
        <DropCap as="h2" small text="Export" id={heading} />
      </div>
      <p className="hint">
        Soundiiz copies this playlist into your own account. You review its
        matches there before anything is saved. Later changes here need a new
        export.
      </p>
      {preparing ? (
        <LoadingStaff inline caption="Preparing the export…" />
      ) : state.url !== undefined ? (
        <div className="sheet__buttons">
          <a
            className="pill-button pill-button--primary"
            href={state.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onClose}
          >
            OPEN SOUNDIIZ
          </a>
        </div>
      ) : (
        <div className="sheet__buttons">
          {order.map((platform) => (
            <button
              key={platform}
              type="button"
              className={`pill-button${platform === defaultPlayer ? " pill-button--primary" : ""}`}
              disabled={state.busy !== undefined}
              onClick={() => prepare(platform)}
            >
              TO {platformName(platform).toUpperCase()}
            </button>
          ))}
        </div>
      )}
      {!preparing && state.error !== undefined && (
        <p className="message message--error" role="alert">
          {state.error}
        </p>
      )}
    </Sheet>
  );
}

// ---- adding a song: search what's registered and Spotify's catalog, or paste a link ----

// Spotify search is slower than ours, so it waits for a longer pause in typing.
const LOCAL_DELAY = 250;
const SPOTIFY_DELAY = 500;

/** Runs search a moment after text stops changing; null until the answer for the current text arrives. */
function useSearch<T>(
  text: string | null,
  delay: number,
  search: (text: string) => Promise<T[]>,
) {
  const [found, setFound] = useState<{ text: string; rows: T[] } | null>(null);
  useEffect(() => {
    if (text === null) return;
    let current = true;
    const timer = setTimeout(() => {
      search(text)
        .then((rows) => current && setFound({ text, rows }))
        .catch(() => current && setFound({ text, rows: [] }));
    }, delay);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [text]);
  return found !== null && found.text === text ? found.rows : null;
}

/** The end of a search result: a plus to add it, or a note that the playlist has it already. */
function ResultEnd({ here }: { here: boolean }) {
  return here ? (
    <span className="result__here">IN THIS PLAYLIST</span>
  ) : (
    <span className="result__plus" aria-hidden="true">
      <Plus size={22} />
    </span>
  );
}

const sameSong = (title: string, artist: string) =>
  `${title.toLowerCase()}\n${artist.toLowerCase()}`;

/**
 * A song picked from the search, to check before adding it: one already on Transpose, or a
 * link (from Spotify's search, or pasted). A Spotify result's details are known before the
 * lookup answers, so its player can show at once.
 */
type Pick =
  | { song: Song }
  | {
      link: string;
      known?: {
        platform: Platform;
        songId: string;
        title: string;
        artist: string;
        duration: number;
      };
    };

function addError(code: string) {
  if (code === "CONFLICT") return "That song is already in this playlist.";
  if (code === "INVALID_REQUEST")
    return "That link isn't a song we can find. Paste a link to a single track or video.";
  if (code === "FORBIDDEN") return "You can't add songs to this playlist.";
  return "Couldn't add the song. Try again.";
}

export function AddSongSheet({
  playlist,
  songs,
  defaultPlayer,
  onClose,
  onAdded,
}: {
  playlist: string;
  /** the songs already in the playlist, so the search can say so rather than offer them again */
  songs: Song[];
  /** the platform a song already on Transpose plays on first when it's checked */
  defaultPlayer: Platform;
  onClose: () => void;
  onAdded: () => void;
}) {
  const heading = useId();
  const input = useFocusFirst();
  const notify = useNotify();
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<Pick | null>(null);
  const pasted = linkPlatform(query);
  const pastedSong = pasted === null ? null : parseSongLink(query);
  const text =
    pasted === null && query.trim() !== "" ? query.trim().slice(0, 200) : null;

  const registered = useSearch<SearchResult>(
    text,
    LOCAL_DELAY,
    async (text) => (await call("/songs/search", { text })).songs,
  );
  const spotifyText = text !== null && text.length >= 2 ? text : null;
  const catalog = useSearch<SpotifyTrack>(
    spotifyText,
    SPOTIFY_DELAY,
    async (text) => (await call("/songs/search-spotify", { text })).tracks,
  );
  // a Spotify track that is already on Transpose shows once, as the registered song
  const known = new Set(
    (registered ?? []).map(({ song }) => sameSong(song.title, song.artist)),
  );
  const fromSpotify =
    catalog?.filter(
      (track) => !known.has(sameSong(track.title, track.artist)),
    ) ?? null;
  const here = new Set(songs.map((song) => song._id));
  const hereOnSpotify = new Set(
    songs
      .flatMap((song) => [song.default, ...song.links])
      .filter((link) => link.platform === "SPOTIFY")
      .map((link) => link.songId),
  );

  return (
    <>
      <Sheet labelledBy={heading} onClose={onClose}>
        <div className="sheet__heading" style={{ display: "flex" }}>
          <DropCap as="h2" small text="Add Song" id={heading} />
        </div>
        <div className="field">
          <label className="sr" htmlFor={`${heading}-query`}>
            Search songs, or paste a Spotify or YouTube link
          </label>
          <span className="field__icon">
            <Search />
          </span>
          <input
            ref={input}
            id={`${heading}-query`}
            className="input input--icon"
            type="search"
            autoComplete="off"
            placeholder="Search, or paste a Spotify or YouTube link"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>

        {pasted !== null ? (
          <button
            type="button"
            className="result result--link"
            onClick={() => setPicked({ link: query.trim() })}
          >
            {pastedSong !== null ? (
              <Cover
                spotify={
                  pastedSong.platform === "SPOTIFY"
                    ? pastedSong.songId
                    : undefined
                }
                youtube={
                  pastedSong.platform === "YOUTUBE"
                    ? pastedSong.songId
                    : undefined
                }
              />
            ) : (
              <span className="result__art" aria-hidden="true">
                <LinkIcon />
              </span>
            )}
            <span className="result__text">
              <span className="result__title">
                Add from this {platformName(pasted)} link
              </span>
              <span className="result__artist">
                Transpose will find the {platformName(otherPlatform(pasted))}{" "}
                version too.
              </span>
            </span>
            <span className="result__plus">
              <Plus size={22} />
            </span>
          </button>
        ) : text === null ? (
          <p className="hint">
            Search by title or artist: songs already on Transpose come first,
            then Spotify's catalog. Or paste a Spotify or YouTube link.
          </p>
        ) : registered?.length === 0 && spotifyText === null ? (
          <p className="hint">
            No songs on Transpose match that. Keep typing to search Spotify too.
          </p>
        ) : registered?.length === 0 && catalog?.length === 0 ? (
          <p className="hint">
            Nothing on Transpose or Spotify matches that. If it's on YouTube,
            paste its link to add it.
          </p>
        ) : (
          <>
            {registered !== null && registered.length > 0 && (
              <section
                className="results-group"
                aria-labelledby={`${heading}-registered`}
              >
                <h3
                  className="results-group__label"
                  id={`${heading}-registered`}
                >
                  ON TRANSPOSE
                </h3>
                <ul className="results">
                  {registered.map(({ song }) => (
                    <li key={song._id}>
                      <button
                        type="button"
                        className="result"
                        disabled={here.has(song._id)}
                        onClick={() => setPicked({ song })}
                      >
                        <Cover
                          spotify={songIdOn(song, "SPOTIFY")}
                          youtube={songIdOn(song, "YOUTUBE")}
                        />
                        <span className="result__text">
                          {!here.has(song._id) && (
                            <span className="sr">Add </span>
                          )}
                          <span className="result__title">{song.title}</span>
                          <span className="result__artist">{song.artist}</span>
                        </span>
                        <ResultEnd here={here.has(song._id)} />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {spotifyText !== null && (
              <section
                className="results-group"
                aria-labelledby={`${heading}-spotify`}
                aria-busy={fromSpotify === null}
              >
                <h3 className="results-group__label" id={`${heading}-spotify`}>
                  FROM SPOTIFY
                </h3>
                {fromSpotify === null ? (
                  <p className="results-group__note">Searching Spotify…</p>
                ) : fromSpotify.length === 0 ? (
                  <p className="results-group__note">
                    {catalog?.length === 0
                      ? "Spotify has nothing else that matches."
                      : "Nothing new: those are all on Transpose already."}
                  </p>
                ) : (
                  <ul className="results">
                    {fromSpotify.map((track) => (
                      <li key={track.songId}>
                        <button
                          type="button"
                          className="result"
                          disabled={hereOnSpotify.has(track.songId)}
                          onClick={() =>
                            setPicked({
                              link: track.url,
                              known: { platform: "SPOTIFY", ...track },
                            })
                          }
                        >
                          <Cover art={track.art} spotify={track.songId} />
                          <span className="result__text">
                            {!hereOnSpotify.has(track.songId) && (
                              <span className="sr">Add </span>
                            )}
                            <span className="result__title">
                              {track.title}
                            </span>
                            <span className="result__artist">
                              {track.artist}
                            </span>
                            <span className="result__meta">
                              {track.album} · {formatLength(track.duration)}
                            </span>
                          </span>
                          <ResultEnd here={hereOnSpotify.has(track.songId)} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}
          </>
        )}
      </Sheet>
      {picked !== null && (
        <SongPreviewSheet
          playlist={playlist}
          pick={picked}
          defaultPlayer={defaultPlayer}
          onClose={() => setPicked(null)}
          onAdded={(title) => {
            notify(`Added ${title}.`);
            onAdded();
            onClose();
          }}
        />
      )}
    </>
  );
}

// ---- checking a song before adding it ----

/**
 * The song in the same player as the bottom of the page, to check before adding it. A song not
 * on Transpose yet is looked up, and Transpose looks for it on the other platform too, so
 * switching platforms checks the match. A wrong match can be passed over for the next one.
 */
function SongPreviewSheet({
  playlist,
  pick,
  defaultPlayer,
  onClose,
  onAdded,
}: {
  playlist: string;
  pick: Pick;
  defaultPlayer: Platform;
  onClose: () => void;
  onAdded: (title: string) => void;
}) {
  const heading = useId();
  const registered = "song" in pick ? pick.song : null;
  const link = "link" in pick ? pick.link : null;
  // what the lookup answered, and whether it failed
  const [preview, setPreview] = useState<LinkPreview | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [chosen, setChosen] = useState<Platform | null>(null);
  const [rejected, setRejected] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const adding = useLoadingShown(busy);

  useEffect(() => {
    if (link === null) return;
    let current = true;
    call("/songs/preview", { link })
      .then((answer) => current && setPreview(answer))
      .catch(
        (failure) =>
          current &&
          setLookupError(
            errorCode(failure) === "INVALID_REQUEST"
              ? "That link isn't a song we can find. Paste a link to a single track or video."
              : "Couldn't look that song up. Try again.",
          ),
      );
    return () => {
      current = false;
    };
  }, [link]);

  // the song as the player wants it: a record already on Transpose, or one put together from
  // the lookup with the match it found
  let song: Song | null = registered;
  const details = preview?.song ?? ("known" in pick ? pick.known : undefined);
  const counterpart = preview?.counterpart ?? null;
  if (song === null && details !== undefined) {
    const match = counterpart === null ? null : parseSongLink(counterpart.url);
    song = {
      _id: "",
      platform: details.platform,
      title: details.title,
      artist: details.artist,
      ...(details.duration > 0 ? { duration: details.duration } : {}),
      default: {
        platform: details.platform,
        songId: details.songId,
        url: originalLink(details.platform, details.songId),
      },
      links:
        match === null
          ? []
          : [{ ...match, url: originalLink(match.platform, match.songId) }],
    };
  }
  const looking = useLoadingShown(song === null && lookupError === null);

  async function reject() {
    if (counterpart === null || preview === null) return;
    const wrong = parseSongLink(counterpart.url);
    if (wrong === null) return;
    setRejecting(true);
    setError(null);
    try {
      const answer = await call("/songs/reject-match", {
        match: counterpart.match,
        songId: wrong.songId,
      });
      setPreview({ ...preview, counterpart: answer.counterpart });
      setRejected(true);
    } catch {
      setError("Couldn't look for another match. Try again.");
    }
    setRejecting(false);
  }

  async function add() {
    if (song === null) return;
    setBusy(true);
    setError(null);
    try {
      if (registered !== null)
        await call("/playlists/add-song", { playlist, id: registered._id });
      else
        await call("/playlists/add-link", {
          playlist,
          link: preview?.song?.url ?? link!,
        });
      onAdded(song.title);
    } catch (failure) {
      setError(addError(errorCode(failure)));
      setBusy(false);
    }
  }

  let player: ReactNode = null;
  if (song !== null) {
    const from = song.default.platform;
    const other = otherPlatform(from);
    // a song on Transpose opens on the default player, like the playlist's; a new one opens
    // where it was found, and the switch checks the match
    const wanted = chosen ?? (registered === null ? from : defaultPlayer);
    // a match that was rejected away leaves only the song's own platform
    const platform =
      songIdOn(song, wanted) !== undefined ? wanted : otherPlatform(wanted);
    const otherName = platformName(other);
    let label: ReactNode;
    let note: ReactNode;
    if (registered !== null) {
      label = "ON TRANSPOSE";
      if (songIdOn(song, other) === undefined) note = `Not on ${otherName} yet.`;
    } else if (preview === null && lookupError === null) {
      label = `FROM ${platformName(from).toUpperCase()}`;
      note = `Looking for it on ${otherName}…`;
    } else if (counterpart === null) {
      label = `FROM ${platformName(from).toUpperCase()}`;
      note =
        lookupError !== null
          ? `Couldn't look for it on ${otherName} right now.`
          : rejected
            ? `No other ${otherName} matches. You can add its ${otherName} link from the player later.`
            : `Transpose couldn't find it on ${otherName}. You can add its ${otherName} link from the player later.`;
    } else if (platform === from) {
      label = `FROM ${platformName(from).toUpperCase()}`;
      note = `Transpose found it on ${otherName} too. Switch to check that it's the same song.`;
    } else {
      label = `${otherName.toUpperCase()} MATCH`;
      note = rejecting ? (
        `Looking for another ${otherName} match…`
      ) : (
        <>
          Not the same song?{" "}
          <button type="button" className="link-button" onClick={reject}>
            Try another match
          </button>
        </>
      );
    }
    player = (
      <div className="preview">
        <Player
          song={song}
          platform={platform}
          onSwitch={setChosen}
          autoplay={false}
          heading="h3"
          label={label}
          note={note}
        />
      </div>
    );
  }

  return (
    <Sheet labelledBy={heading} onClose={onClose} wide>
      <div className="sheet__heading" style={{ display: "flex" }}>
        <DropCap as="h2" small text="Add this song?" id={heading} />
      </div>
      {looking ? <LoadingStaff inline caption="Looking it up…" /> : player}
      {!looking && song === null && lookupError !== null && (
        <p className="message message--error" role="alert">
          {lookupError}
        </p>
      )}
      {!adding && error !== null && (
        <p className="message message--error" role="alert">
          {error}
        </p>
      )}
      {!looking && song !== null && (
        <div className="sheet__buttons">
          <button
            type="button"
            className="pill-button pill-button--primary"
            disabled={busy || adding || rejecting}
            onClick={add}
          >
            ADD TO PLAYLIST
          </button>
        </div>
      )}
      {adding && <LoadingStaff inline caption="Adding…" />}
    </Sheet>
  );
}

// ---- adding a song's link on the other platform by hand ----

export function AddPlatformLinkSheet({
  playlist,
  song,
  platform,
  onClose,
  onAdded,
}: {
  playlist: string;
  song: Song;
  platform: Platform;
  onClose: () => void;
  onAdded: () => void;
}) {
  const heading = useId();
  const input = useFocusFirst();
  const notify = useNotify();
  const [link, setLink] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const name = platformName(platform);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const pasted = link.trim();
    if (linkPlatform(pasted) !== platform) {
      setError(
        `Paste a ${name} link: it should start with ${platform === "SPOTIFY" ? "open.spotify.com/track/" : "youtube.com or youtu.be"}.`,
      );
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { song: owner } = await call("/songs/add-link", {
        playlist,
        id: song._id,
        link: pasted,
      });
      if (owner !== song._id) {
        setError(
          `That ${name} link already belongs to another song on Transpose, so it wasn't added here.`,
        );
        setBusy(false);
        return;
      }
      notify(`Added the ${name} link for ${song.title}.`);
      onAdded();
      onClose();
    } catch (failure) {
      const code = errorCode(failure);
      setError(
        code === "INVALID_REQUEST"
          ? `That isn't a ${name} link to a song we can find.`
          : code === "FORBIDDEN"
            ? "You can't add to this playlist."
            : code === "NOT_FOUND"
              ? "That song isn't on this playlist anymore."
              : "Couldn't add the link. Try again.",
      );
      setBusy(false);
    }
  }

  return (
    <Sheet labelledBy={heading} onClose={onClose}>
      <form onSubmit={submit}>
        <div className="sheet__heading" style={{ display: "flex" }}>
          <DropCap as="h2" small text={`Add the ${name} link`} id={heading} />
        </div>
        <p className="hint">
          Transpose couldn't find <em>{song.title}</em> by {song.artist} on{" "}
          {name}. If it's there under another name, paste its link and everyone
          on this playlist can play it on {name}.
        </p>
        <div className="field">
          <label className="label" htmlFor={`${heading}-link`}>
            {name.toUpperCase()} LINK
          </label>
          <input
            ref={input}
            id={`${heading}-link`}
            className="input"
            autoComplete="off"
            spellCheck={false}
            placeholder={
              platform === "SPOTIFY"
                ? "https://open.spotify.com/track/…"
                : "https://www.youtube.com/watch?v=…"
            }
            value={link}
            onChange={(event) => {
              setLink(event.target.value);
              setError(null);
            }}
          />
        </div>
        {error !== null && (
          <p className="message message--error" role="alert">
            {error}
          </p>
        )}
        <div className="sheet__buttons">
          <button
            type="submit"
            className="pill-button pill-button--primary"
            disabled={busy || link.trim() === ""}
          >
            ADD LINK
          </button>
        </div>
      </form>
    </Sheet>
  );
}

// ---- the people on a playlist, and destructive changes ----

/**
 * A popup asking before something that can't be undone. The confirm button is in the danger
 * colour, and Cancel sits beside it.
 */
function ConfirmSheet({
  title,
  confirm,
  busy,
  error,
  ready = true,
  onConfirm,
  onClose,
  children,
}: {
  title: string;
  confirm: string;
  busy: boolean;
  error: string | null;
  /** false until the popup has what it needs, such as a choice */
  ready?: boolean;
  onConfirm: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const heading = useId();
  return (
    <Sheet
      labelledBy={heading}
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <div className="sheet__heading" style={{ display: "flex" }}>
        <DropCap as="h2" small text={title} id={heading} />
      </div>
      {children}
      {error !== null && (
        <p className="message message--error" role="alert">
          {error}
        </p>
      )}
      <div className="sheet__buttons">
        <button
          type="button"
          className="pill-button pill-button--danger"
          disabled={busy || !ready}
          onClick={onConfirm}
        >
          {confirm}
        </button>
        <button
          type="button"
          className="pill-button"
          style={{ minWidth: 124 }}
          disabled={busy}
          onClick={onClose}
        >
          CANCEL
        </button>
      </div>
    </Sheet>
  );
}

/**
 * Everyone on a playlist and what they can do. The owner can switch each member's permissions,
 * which saves straight away, and remove a member after confirming.
 */
export function MembersSheet({
  playlist,
  title,
  owner,
  members,
  you,
  onClose,
  onChanged,
}: {
  playlist: string;
  title: string;
  owner: string;
  members: Member[];
  /** the signed-in account */
  you: string;
  onClose: () => void;
  onChanged: () => void;
}) {
  const heading = useId();
  const notify = useNotify();
  const isOwner = owner === you;
  // switches already saved, shown until the reloaded playlist catches up
  const [saved, setSaved] = useState<Record<string, Permissions>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [removeBusy, setRemoveBusy] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);

  async function change(member: string, permissions: Permissions) {
    setSaving(member);
    setError(null);
    try {
      await call("/playlists/set-permissions", { playlist, member, ...permissions });
      setSaved((current) => ({ ...current, [member]: permissions }));
      notify(`${member} can now ${abilities(permissions)}.`);
      onChanged();
    } catch {
      setError(`Couldn't change what ${member} can do. Try again.`);
    } finally {
      setSaving(null);
    }
  }

  async function remove(member: string) {
    setRemoveBusy(true);
    setRemoveError(null);
    try {
      await call("/playlists/remove-member", { playlist, member });
      notify(`Removed ${member} from ${title}.`);
      setRemoving(null);
      onChanged();
    } catch {
      setRemoveError(`Couldn't remove ${member}. Try again.`);
    } finally {
      setRemoveBusy(false);
    }
  }

  return (
    <>
      <Sheet labelledBy={heading} onClose={onClose}>
        <div className="sheet__heading" style={{ display: "flex" }}>
          <DropCap as="h2" small text="Members" id={heading} />
        </div>
        <p className="hint">
          {isOwner
            ? "Switch what each person can do, or remove them from the playlist."
            : `Only the owner, ${owner}, can change what people can do.`}
        </p>
        <ul className="members">
          <li className="members__row">
            <span className="members__name">
              {owner}
              {owner === you && <span className="members__you"> (you)</span>}
            </span>
            <span className="members__role">owner</span>
          </li>
          {members.map(({ member, canAdd, canRemove }) => {
            const value = saved[member] ?? { canAdd, canRemove };
            return (
              <li key={member} className="members__row">
                <span className="members__name">
                  {member}
                  {member === you && <span className="members__you"> (you)</span>}
                </span>
                {isOwner ? (
                  <>
                    <button
                      type="button"
                      className="icon-button members__remove"
                      aria-label={`Remove ${member} from ${title}`}
                      data-tip="Remove from playlist"
                      onClick={() => {
                        setRemoveError(null);
                        setRemoving(member);
                      }}
                    >
                      <UserMinus />
                    </button>
                    <PermissionChoices
                      compact
                      legend={`What ${member} can do`}
                      value={value}
                      disabled={saving !== null}
                      onChange={(next) => change(member, next)}
                    />
                  </>
                ) : (
                  <span className="members__role">{permissions(value)}</span>
                )}
              </li>
            );
          })}
        </ul>
        {members.length === 0 && (
          <p className="message">No one else is on this playlist yet.</p>
        )}
        {error !== null && (
          <p className="message message--error" role="alert">
            {error}
          </p>
        )}
      </Sheet>
      {removing !== null && (
        <ConfirmSheet
          title={`Remove ${removing}?`}
          confirm="REMOVE"
          busy={removeBusy}
          error={removeError}
          onConfirm={() => remove(removing)}
          onClose={() => setRemoving(null)}
        >
          <p className="hint">
            {title} will leave {removing}'s playlists. The songs they added stay.
            To bring them back, invite them again.
          </p>
        </ConfirmSheet>
      )}
    </>
  );
}

/**
 * Leaving or deleting a playlist, as each person on it sees it. A member leaves it: it comes off
 * their own list and stays for everyone else. The owner of a playlist others are on also leaves
 * it, after picking who owns it next. The owner of a playlist no one else is on deletes it for
 * good.
 */
export function DeletePlaylistSheet({
  playlist,
  title,
  owner,
  members,
  songCount,
  you,
  onClose,
  onDeleted,
}: {
  playlist: string;
  title: string;
  owner: string;
  members: Member[];
  songCount: number;
  you: string;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const heading = useId();
  const notify = useNotify();
  const isOwner = owner === you;
  const others = members.map(({ member }) => member);
  // anyone else on it keeps it, so this only takes you off it
  const leaving = others.length > 0;
  const [newOwner, setNewOwner] = useState<string | null>(
    others.length === 1 ? others[0]! : null,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    if (isOwner && others.length > 0 && newOwner === null) return;
    setBusy(true);
    setError(null);
    try {
      if (!isOwner) {
        await call("/playlists/leave", { playlist });
        notify(`Left ${title}.`);
      } else if (newOwner !== null) {
        await call("/playlists/hand-over", { playlist, newOwner });
        notify(`Left ${title}. ${newOwner} owns it now.`);
      } else {
        await call("/playlists/delete", { playlist });
        notify(`Deleted ${title}.`);
      }
      onDeleted();
    } catch (failure) {
      const code = errorCode(failure);
      setError(
        code === "CONFLICT"
          ? "Someone joined this playlist since you opened it. Close this and try again."
          : code === "FORBIDDEN"
            ? "That isn't possible anymore. Reload the page and try again."
            : leaving
              ? "Couldn't leave the playlist. Try again."
              : "Couldn't delete the playlist. Try again.",
      );
      setBusy(false);
    }
  }

  const songs = `${songCount} ${songCount === 1 ? "song" : "songs"}`;
  return (
    <ConfirmSheet
      title={leaving ? `Leave ${title}?` : `Delete ${title}?`}
      confirm={leaving ? "LEAVE" : "DELETE"}
      busy={busy}
      error={error}
      ready={!isOwner || others.length === 0 || newOwner !== null}
      onConfirm={confirm}
      onClose={onClose}
    >
      {!isOwner ? (
        <p className="hint">
          It stays for {owner} and everyone else on it, and comes off your
          playlists. To get it back, someone on it will have to invite you again.
        </p>
      ) : others.length === 0 ? (
        <p className="hint">
          No one else is on it, so this deletes {title}
          {songCount > 0 && ` and its ${songs}`} for good. It can't be undone.
        </p>
      ) : (
        <fieldset className="permissions">
          <legend className="hint">
            {others.length === 1
              ? `${others[0]} is still on this playlist, so it will stay for them and become theirs.`
              : `${others.length} other people are on this playlist, so it will stay for them. Who should own it now?`}{" "}
            It will leave your playlists.
          </legend>
          {others.length > 1 && (
            <div className="choices choices--names">
              {others.map((member) => (
                <label key={member} className="choice">
                  <input
                    type="radio"
                    className="sr"
                    name={`${heading}-owner`}
                    value={member}
                    checked={newOwner === member}
                    disabled={busy}
                    onChange={() => setNewOwner(member)}
                  />
                  {member}
                </label>
              ))}
            </div>
          )}
        </fieldset>
      )}
    </ConfirmSheet>
  );
}

// ---- answering an invitation ----

function permissions({
  canAdd,
  canRemove,
}: {
  canAdd: boolean;
  canRemove: boolean;
}) {
  if (canAdd && canRemove) return "can add · can remove";
  if (canAdd) return "can add";
  if (canRemove) return "can remove";
  return "can listen";
}

/** What an invitation lets someone do, as the middle of "… is inviting you to … <playlist>". */
function invitedTo({ canAdd, canRemove }: Permissions) {
  if (canAdd && canRemove) return "add and remove songs on";
  if (canAdd) return "add songs to";
  if (canRemove) return "listen to and remove songs from";
  return "listen to";
}

export function InviteSheet({
  invitation,
  onClose,
  onAnswered,
}: {
  invitation: Invitation;
  onClose: () => void;
  onAnswered: (accepted: boolean) => void;
}) {
  const heading = useId();
  const notify = useNotify();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function answer(accept: boolean) {
    setBusy(true);
    try {
      await call(accept ? "/invites/accept" : "/invites/decline", {
        invite: invitation.invite,
      });
      notify(
        accept
          ? `You joined ${invitation.title}.`
          : `Declined ${invitation.title}.`,
      );
      onAnswered(accept);
    } catch {
      setError("That invite isn't available anymore.");
      setBusy(false);
    }
  }

  return (
    <Sheet labelledBy={heading} onClose={onClose}>
      <div className="invite-staff">
        <StaffLines />
        <span className="clef" aria-hidden="true">
          {CLEF}
        </span>
        <div className="invite-staff__title">
          <h2 id={heading}>{invitation.title}</h2>
        </div>
        <p className="invite-staff__owner">
          <span>
            owner: <strong>{invitation.owner}</strong>
          </span>
        </p>
        <div className="invite-staff__members">
          <span>
            {invitation.members.length > 0
              ? "other members:"
              : "no other members yet"}
          </span>
          {invitation.members.map((member) => (
            <button
              key={member.member}
              type="button"
              className="chip"
              aria-describedby={`${heading}-${member.member}`}
            >
              <span className="chip__pill">{member.member}</span>
              <span
                id={`${heading}-${member.member}`}
                role="tooltip"
                className="chip__tip"
              >
                {permissions(member)}
              </span>
            </button>
          ))}
        </div>
      </div>
      <p className="invite-text">
        <strong>{invitation.inviter}</strong> is inviting you to{" "}
        {invitedTo(invitation)} <em>{invitation.title}</em>.
      </p>
      <p className="invite-question">Do you accept?</p>
      {error !== null && (
        <p className="message message--error" role="alert">
          {error}
        </p>
      )}
      <div className="sheet__buttons">
        <button
          type="button"
          className="pill-button pill-button--primary"
          disabled={busy}
          onClick={() => answer(true)}
        >
          YES
        </button>
        <button
          type="button"
          className="pill-button"
          style={{ minWidth: 124 }}
          disabled={busy}
          onClick={() => answer(false)}
        >
          NO
        </button>
      </div>
    </Sheet>
  );
}
