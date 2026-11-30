// The popups: a new playlist, inviting someone, exporting, adding a song, and answering an invite.
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import {
  call,
  errorCode,
  exportPlaylist,
  type Invitation,
  type SearchResult,
  type Song,
  type SpotifyTrack,
} from "./api.ts";
import {
  CLEF,
  DropCap,
  LoadingStaff,
  useLoadingShown,
  Sheet,
  StaffLines,
} from "./components.tsx";
import { LinkIcon, MusicNote, Plus, Search } from "./icons.tsx";
import {
  formatLength,
  linkPlatform,
  otherPlatform,
  platformName,
  type Platform,
} from "./music.ts";
import { useNotify } from "./shell.ts";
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
        {progress && <p role="status">{progress}</p>}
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

export function InviteMemberSheet({
  playlist,
  title,
  onClose,
}: {
  playlist: string;
  title: string;
  onClose: () => void;
}) {
  const heading = useId();
  const input = useFocusFirst();
  const notify = useNotify();
  const [name, setName] = useState("");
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
      await call("/playlists/invite", { playlist, invitee });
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
          They can add songs once they accept. They'll find the invite under
          Invites.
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
  const preparing = useLoadingShown(state.busy !== undefined, { hold: 0 });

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
      {state.url !== undefined ? (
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
      {preparing && <LoadingStaff inline caption="Preparing the export…" />}
      {state.error !== undefined && (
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

export function AddSongSheet({
  playlist,
  songs,
  onClose,
  onAdded,
}: {
  playlist: string;
  /** the songs already in the playlist, so the search can say so rather than offer them again */
  songs: Song[];
  onClose: () => void;
  onAdded: () => void;
}) {
  const heading = useId();
  const input = useFocusFirst();
  const notify = useNotify();
  const [query, setQuery] = useState("");
  // what the loading staff says while a song is being added
  const [busy, setBusy] = useState<string | null>(null);
  const adding = useLoadingShown(busy !== null, { hold: 0 });
  const [error, setError] = useState<string | null>(null);
  const pasted = linkPlatform(query);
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
    (registered ?? []).map((song) => sameSong(song.title, song.artist)),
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

  function explain(code: string) {
    if (code === "CONFLICT") return "That song is already in this playlist.";
    if (code === "INVALID_REQUEST")
      return "That link isn't a song we can find. Paste a link to a single track or video.";
    if (code === "FORBIDDEN") return "You can't add songs to this playlist.";
    return "Couldn't add the song. Try again.";
  }

  async function add(
    label: string,
    caption: string,
    request: () => Promise<unknown>,
  ) {
    setBusy(caption);
    setError(null);
    try {
      await request();
      notify(`Added ${label}.`);
      onAdded();
      onClose();
    } catch (failure) {
      setError(explain(errorCode(failure)));
      setBusy(null);
    }
  }

  const addLink = (label: string, link: string, platform: Platform) =>
    add(
      label,
      `Finding it on ${platformName(otherPlatform(platform))} too…`,
      () => call("/playlists/add-link", { playlist, link }),
    );

  return (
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
          onChange={(event) => {
            setQuery(event.target.value);
            setError(null);
          }}
          disabled={busy !== null}
        />
      </div>

      {busy !== null ? (
        adding && <LoadingStaff inline caption={busy} />
      ) : pasted !== null ? (
        <button
          type="button"
          className="result result--link"
          onClick={() => addLink("the song", query.trim(), pasted)}
        >
          <span className="result__art" aria-hidden="true">
            <LinkIcon />
          </span>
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
          Search by title or artist: songs already on Transpose come first, then
          Spotify's catalog. Or paste a Spotify or YouTube link.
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
              <h3 className="results-group__label" id={`${heading}-registered`}>
                ON TRANSPOSE
              </h3>
              <ul className="results">
                {registered.map((result) => (
                  <li key={result.song}>
                    <button
                      type="button"
                      className="result"
                      disabled={here.has(result.song)}
                      onClick={() =>
                        add(result.title, "Adding…", () =>
                          call("/playlists/add-song", {
                            playlist,
                            id: result.song,
                          }),
                        )
                      }
                    >
                      <span className="result__art" aria-hidden="true">
                        <MusicNote />
                      </span>
                      <span className="result__text">
                        {!here.has(result.song) && (
                          <span className="sr">Add </span>
                        )}
                        <span className="result__title">{result.title}</span>
                        <span className="result__artist">{result.artist}</span>
                      </span>
                      <ResultEnd here={here.has(result.song)} />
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
                          addLink(track.title, track.url, "SPOTIFY")
                        }
                      >
                        <span className="result__art" aria-hidden="true">
                          <MusicNote />
                        </span>
                        <span className="result__text">
                          {!hereOnSpotify.has(track.songId) && (
                            <span className="sr">Add </span>
                          )}
                          <span className="result__title">{track.title}</span>
                          <span className="result__artist">{track.artist}</span>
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
      {error !== null && (
        <p className="message message--error" role="alert">
          {error}
        </p>
      )}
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
        <strong>{invitation.inviter}</strong> is inviting you to add songs to{" "}
        <em>{invitation.title}</em>.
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
