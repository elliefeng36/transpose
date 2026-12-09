// The three pages: my playlists, invites, and one playlist.
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  call,
  errorCode,
  type Invitation,
  type PlaylistPage as Page,
  type PlaylistSummary,
  type Song,
} from "./api.ts";
import { navigate, useNotify } from "./shell.ts";
import {
  AddButton,
  Collaborators,
  Cover,
  DropCap,
  LoadingStaff,
  useLoadingShown,
  StaffBody,
  StaffStart,
} from "./components.tsx";
import { Leave, Search, Share, Trash, UserPlus, Users } from "./icons.tsx";
import {
  formatLength,
  noteFor,
  otherPlatform,
  platformName,
  songIdOn,
  totalLength,
  type Platform,
} from "./music.ts";
import { queueOf, type Playback } from "./playback.ts";
import {
  AddSongSheet,
  DeletePlaylistSheet,
  ExportSheet,
  InviteMemberSheet,
  InviteSheet,
  MembersSheet,
  NewPlaylistSheet,
} from "./sheets.tsx";

/** Loads something when the page opens, and again whenever `reload` is called. */
function useLoad<T>(load: () => Promise<T>, deps: unknown[] = []) {
  const [state, setState] = useState<{ data?: T; error?: string }>({});
  const reload = useCallback(() => {
    load()
      .then((data) => setState({ data }))
      .catch((error) =>
        setState((previous) => ({ ...previous, error: errorCode(error) })),
      );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(reload, [reload]);
  const loading = useLoadingShown(
    state.data === undefined && state.error === undefined,
  );
  return { ...state, loading, reload };
}

function LoadFailed() {
  return (
    <p className="empty">
      Couldn't reach Transpose. Check your connection and reload the page.
    </p>
  );
}

function matches(names: string[], query: string) {
  const text = query.trim().toLowerCase();
  return text === "" || names.some((name) => name.toLowerCase().includes(text));
}

function useSearch() {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const close = () => {
    setOpen(false);
    setQuery("");
  };
  return {
    query,
    setQuery,
    open,
    close,
    toggle: () => (open ? close() : setOpen(true)),
  };
}

type SearchState = ReturnType<typeof useSearch>;

function SearchBar({
  id,
  label,
  placeholder,
  search,
}: {
  id: string;
  label: string;
  placeholder: string;
  search: SearchState;
}) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (search.open) input.current?.focus();
  }, [search.open]);
  return (
    <div
      className={`search${search.open ? " search--open" : ""}`}
      data-tip={label}
    >
      <div className="search__pill">
        <input
          ref={input}
          id={id}
          className="search__input"
          type="search"
          autoComplete="off"
          placeholder={placeholder}
          aria-label={label}
          aria-hidden={!search.open}
          tabIndex={search.open ? undefined : -1}
          value={search.query}
          onChange={(event) => search.setQuery(event.target.value)}
          onBlur={() => {
            if (search.query.trim() === "") search.close();
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") search.close();
          }}
        />
        <button
          type="button"
          className="icon-button search__toggle"
          aria-label={label}
          aria-expanded={search.open}
          aria-controls={id}
          onPointerDown={(event) => event.preventDefault()}
          onClick={search.toggle}
        >
          <Search />
        </button>
      </div>
    </div>
  );
}

// ---- my playlists ----

export function PlaylistsPage() {
  const { data, error, loading } = useLoad(() =>
    call("/playlists/list", {}).then(({ playlists }) => playlists),
  );
  const [creating, setCreating] = useState(false);
  const search = useSearch();
  const shown = (data ?? []).filter((playlist) =>
    matches(
      [
        playlist.title,
        playlist.owner,
        ...playlist.members.map(({ member }) => member),
      ],
      search.query,
    ),
  );

  return (
    <>
      <div className="title-row">
        <DropCap text="My playlists" />
        <div className="actions">
          {data !== undefined && data.length > 0 && (
            <SearchBar
              id="playlists-search"
              label="Search playlists"
              placeholder="Search by playlist or collaborator"
              search={search}
            />
          )}
          <AddButton
            label="New playlist"
            iconOnly
            onClick={() => setCreating(true)}
          />
        </div>
      </div>
      {loading ? (
        <LoadingStaff caption="Loading your playlists…" />
      ) : data === undefined ? (
        error !== undefined ? (
          <LoadFailed />
        ) : null
      ) : data.length === 0 ? (
        <p className="empty">
          No playlists yet. Start one, or accept an invite from a friend.
        </p>
      ) : shown.length === 0 ? (
        <p className="empty">No playlists match “{search.query.trim()}”.</p>
      ) : (
        <ul className="staves" aria-label="Playlists">
          {shown.map((playlist) => (
            <li key={playlist.playlist}>
              <PlaylistRow playlist={playlist} />
            </li>
          ))}
        </ul>
      )}
      {creating && (
        <NewPlaylistSheet
          onClose={() => setCreating(false)}
          onCreated={(id) => navigate(`#/playlist/${encodeURIComponent(id)}`)}
        />
      )}
    </>
  );
}

function PlaylistRow({ playlist }: { playlist: PlaylistSummary }) {
  return (
    <a
      className="staff"
      href={`#/playlist/${encodeURIComponent(playlist.playlist)}`}
    >
      <StaffStart />
      <StaffBody
        title={playlist.title}
        sub={
          <Collaborators
            owner={playlist.owner}
            members={playlist.members.map(({ member }) => member)}
          />
        }
      />
    </a>
  );
}

// ---- invites ----

export function InvitesPage({ onChanged }: { onChanged: () => void }) {
  const { data, error, loading, reload } = useLoad(() =>
    call("/invites/list", {}).then(({ invites }) => invites),
  );
  const [open, setOpen] = useState<Invitation | null>(null);

  return (
    <>
      <div className="title-row" style={{ display: "block" }}>
        <DropCap text="Invites" />
        <p className="subtitle subtitle--italic">
          Open an invite to see who is on the playlist and choose whether to
          join.
        </p>
      </div>
      {loading ? (
        <LoadingStaff caption="Loading your invites…" />
      ) : data === undefined ? (
        error !== undefined ? (
          <LoadFailed />
        ) : null
      ) : data.length === 0 ? (
        <p className="empty">
          No invites right now. When someone shares a playlist with you, it
          shows up here.
        </p>
      ) : (
        <ul className="staves" aria-label="Pending invites">
          {data.map((invitation) => (
            <li key={invitation.invite}>
              <button
                type="button"
                className="staff"
                onClick={() => setOpen(invitation)}
              >
                <StaffStart />
                <StaffBody
                  title={invitation.title}
                  sub={
                    <>
                      inviter: <strong>{invitation.inviter}</strong>
                    </>
                  }
                />
              </button>
            </li>
          ))}
        </ul>
      )}
      {open !== null && (
        <InviteSheet
          invitation={open}
          onClose={() => setOpen(null)}
          onAnswered={(accepted) => {
            setOpen(null);
            onChanged();
            if (accepted)
              navigate(`#/playlist/${encodeURIComponent(open.playlist)}`);
            else reload();
          }}
        />
      )}
    </>
  );
}

// ---- one playlist ----

export function PlaylistPage({
  id,
  account,
  defaultPlayer,
  playback,
}: {
  id: string;
  /** the signed-in account, which may own the playlist */
  account: string;
  defaultPlayer: Platform;
  playback: Playback;
}) {
  const notify = useNotify();
  const isPlaying = playback.playlist === id;
  const {
    data: page,
    error,
    loading,
    reload,
  } = useLoad(
    () => call("/playlists/view", { playlist: id }).then(({ page }) => page),
    [isPlaying ? playback.revision : 0],
  );
  const [sheet, setSheet] = useState<
    "add" | "invite" | "members" | "export" | "delete" | null
  >(null);
  const search = useSearch();

  const { sync } = playback;
  useEffect(() => {
    if (page) sync(queueOf(id, page));
  }, [id, page, sync]);

  if (loading) return <LoadingStaff caption="Loading the playlist…" />;
  if (page === undefined || page === null) {
    if (error === "NOT_FOUND" || page === null) {
      return (
        <div style={{ marginTop: 48 }}>
          <DropCap text="Not available" />
          <p className="empty">
            This playlist doesn't exist, or you aren't on it.{" "}
            <a href="#/">Back to my playlists</a>
          </p>
        </div>
      );
    }
    return error !== undefined ? <LoadFailed /> : null;
  }

  const songs = page.songs.map(({ song }) => song);
  const shown = songs.filter((song) =>
    matches([song.title, song.artist], search.query),
  );
  const playing = isPlaying ? playback.playing : null;

  async function remove(song: Song) {
    try {
      await call("/playlists/remove-song", { playlist: id, id: song._id });
      if (playing === song._id) playback.stop();
      notify(`Removed ${song.title}.`);
      reload();
    } catch (failure) {
      notify(
        errorCode(failure) === "FORBIDDEN"
          ? "You can't remove songs from this playlist."
          : "Couldn't remove that song. Try again.",
      );
    }
  }

  const members = page.members.map(({ member }) => member);
  // with others on it, the playlist stays for them, so the button only takes you off it
  const shared = members.length > 0;
  const membersLabel = page.owner === account ? "Manage members" : "Members";
  const deleteLabel = shared ? "Leave playlist" : "Delete playlist";
  const details = [
    `${songs.length} ${songs.length === 1 ? "song" : "songs"}`,
    totalLength(songs),
  ].filter(Boolean);

  return (
    <>
      <div className="title-row">
        <div style={{ minWidth: 0 }}>
          <DropCap text={page.title} />
          <p className="subtitle">
            <Collaborators owner={page.owner} members={members} />
            {details.map((detail) => (
              <span key={detail}>
                <span aria-hidden="true"> · </span>
                {detail}
              </span>
            ))}
          </p>
        </div>
        <div className="actions">
          {songs.length > 0 && (
            <SearchBar
              id="songs-search"
              label="Search this playlist"
              placeholder="Search by title or artist"
              search={search}
            />
          )}
          <button
            type="button"
            className="icon-button"
            aria-label="Invite a friend"
            data-tip="Invite a friend"
            onClick={() => setSheet("invite")}
          >
            <UserPlus />
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label={membersLabel}
            data-tip={membersLabel}
            onClick={() => setSheet("members")}
          >
            <Users />
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label="Export"
            data-tip="Export"
            onClick={() => setSheet("export")}
            disabled={songs.length === 0}
          >
            <Share />
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label={deleteLabel}
            data-tip={deleteLabel}
            onClick={() => setSheet("delete")}
          >
            {shared ? <Leave /> : <Trash />}
          </button>
          {page.canAdd && (
            <AddButton
              label="Add song"
              iconOnly
              onClick={() => setSheet("add")}
            />
          )}
        </div>
      </div>

      {songs.length === 0 ? (
        <p className="empty">
          No songs yet.
          {page.canAdd
            ? " Add one by searching, or paste a Spotify or YouTube link."
            : ""}
        </p>
      ) : shown.length === 0 ? (
        <p className="empty">No songs match “{search.query.trim()}”.</p>
      ) : (
        <ol className="staves staves--songs" aria-label="Songs">
          {shown.map((song) => (
            <li key={song._id}>
              <SongRow
                song={song}
                playing={song._id === playing}
                canRemove={page.canRemove}
                onPlay={() => playback.play(queueOf(id, page), song._id)}
                onRemove={() => remove(song)}
              />
            </li>
          ))}
        </ol>
      )}

      {sheet === "add" && (
        <AddSongSheet
          playlist={id}
          songs={page.songs.map(({ song }) => song)}
          defaultPlayer={defaultPlayer}
          onClose={() => setSheet(null)}
          onAdded={reload}
        />
      )}
      {sheet === "invite" && (
        <InviteMemberSheet
          playlist={id}
          title={page.title}
          mayGive={{ canAdd: page.canAdd, canRemove: page.canRemove }}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet === "members" && (
        <MembersSheet
          playlist={id}
          title={page.title}
          owner={page.owner}
          members={page.members}
          you={account}
          onClose={() => setSheet(null)}
          onChanged={reload}
        />
      )}
      {sheet === "delete" && (
        <DeletePlaylistSheet
          playlist={id}
          title={page.title}
          owner={page.owner}
          members={page.members}
          songCount={songs.length}
          you={account}
          onClose={() => setSheet(null)}
          onDeleted={() => {
            if (isPlaying) playback.stop();
            setSheet(null);
            navigate("#/");
          }}
        />
      )}
      {sheet === "export" && (
        <ExportSheet
          playlist={id}
          defaultPlayer={defaultPlayer}
          onClose={() => setSheet(null)}
        />
      )}
    </>
  );
}

/** The artist, and a note when the song is only on one platform so far. */
function SongDetail({ song }: { song: Song }) {
  const missing = (["SPOTIFY", "YOUTUBE"] as const).find(
    (platform) => songIdOn(song, platform) === undefined,
  );
  return (
    <>
      {song.artist}
      {missing !== undefined && (
        <em> · only on {platformName(otherPlatform(missing))}</em>
      )}
    </>
  );
}

const REVEAL = 120;

/**
 * A song on its staff. Tapping plays it. Where the person may remove songs, swiping the row to
 * the left reveals Remove; with a mouse or keyboard, the trash button at the row's end does.
 */
function SongRow({
  song,
  playing,
  canRemove,
  onPlay,
  onRemove,
}: {
  song: Song;
  playing: boolean;
  canRemove: boolean;
  onPlay: () => void;
  onRemove: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [drag, setDrag] = useState<number | null>(null);
  const start = useRef<{ x: number; y: number; swiping: boolean } | null>(null);
  const swiped = useRef(false);
  const removeButton = useRef<HTMLButtonElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const wasPlaying = useRef(playing);

  useEffect(() => {
    if (playing && !wasPlaying.current)
      row.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    wasPlaying.current = playing;
  }, [playing]);

  const note = noteFor(song.duration);
  const length = formatLength(song.duration);
  const offset = drag ?? (open ? -REVEAL : 0);

  function down(event: ReactPointerEvent) {
    if (!canRemove || event.pointerType === "mouse") return;
    start.current = { x: event.clientX, y: event.clientY, swiping: false };
  }

  function move(event: ReactPointerEvent) {
    const from = start.current;
    if (from === null) return;
    const dx = event.clientX - from.x;
    const dy = event.clientY - from.y;
    if (!from.swiping) {
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy)) return;
      from.swiping = true;
    }
    setDrag(Math.max(-REVEAL - 20, Math.min(0, dx + (open ? -REVEAL : 0))));
  }

  function up() {
    if (start.current?.swiping && drag !== null) {
      setOpen(drag < -REVEAL / 2);
      swiped.current = true;
    }
    start.current = null;
    setDrag(null);
  }

  return (
    <div ref={row} className="song">
      {canRemove && (
        <button
          ref={removeButton}
          type="button"
          className="song__remove"
          tabIndex={open ? 0 : -1}
          aria-hidden={!open}
          onClick={onRemove}
        >
          <Trash />
          REMOVE
          <span className="sr"> {song.title}</span>
        </button>
      )}
      <div
        className={`song__slide${drag !== null ? " song__slide--dragging" : ""}`}
        style={{ transform: `translateX(${offset}px)` }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      >
        <button
          type="button"
          className={`staff staff--song${playing ? " staff--playing" : ""}`}
          aria-current={playing ? "true" : undefined}
          aria-label={
            open
              ? `${song.title} by ${song.artist}, ready to remove. Activate to cancel.`
              : `${playing ? "Playing" : "Play"} ${song.title} by ${song.artist}`
          }
          onClick={() => {
            if (swiped.current) {
              swiped.current = false;
              return;
            }
            if (open) setOpen(false);
            else onPlay();
          }}
        >
          <StaffStart
            glyph={note.glyph}
            note
            label={length ? `${note.name}: ${length}` : note.name}
          />
          <Cover
            className="staff__art"
            spotify={songIdOn(song, "SPOTIFY")}
            youtube={songIdOn(song, "YOUTUBE")}
          />
          <StaffBody
            title={song.title}
            sub={<SongDetail song={song} />}
            end={
              playing ? (
                <span className="staff__playing">PLAYING</span>
              ) : (
                length || undefined
              )
            }
          />
        </button>
        {canRemove && !open && (
          <button
            type="button"
            className="song__trash"
            aria-label={`Remove ${song.title}`}
            onClick={() => {
              setOpen(true);
              requestAnimationFrame(() => removeButton.current?.focus());
            }}
          >
            <Trash />
          </button>
        )}
      </div>
    </div>
  );
}
