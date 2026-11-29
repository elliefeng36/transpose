// The three pages: my playlists, invites, and one playlist.
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { call, errorCode, type Invitation, type PlaylistPage as Page, type PlaylistSummary, type Song } from "./api.ts";
import { navigate, useNotify } from "./shell.ts";
import { AddButton, Collaborators, DropCap, LoadingStaff, StaffBody, StaffStart } from "./components.tsx";
import { Share, Trash, UserPlus } from "./icons.tsx";
import { formatLength, noteFor, otherPlatform, platformName, songIdOn, totalLength, type Platform } from "./music.ts";
import { NowPlaying } from "./player.tsx";
import { AddPlatformLinkSheet, AddSongSheet, ExportSheet, InviteMemberSheet, InviteSheet, NewPlaylistSheet } from "./sheets.tsx";

/** Loads something when the page opens, and again whenever `reload` is called. */
function useLoad<T>(load: () => Promise<T>) {
  const [state, setState] = useState<{ data?: T; error?: string }>({});
  const reload = useCallback(() => {
    load()
      .then((data) => setState({ data }))
      .catch((error) => setState((previous) => ({ ...previous, error: errorCode(error) })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(reload, [reload]);
  return { ...state, reload };
}

function LoadFailed() {
  return <p className="empty">Couldn't reach Transpose. Check your connection and reload the page.</p>;
}

// ---- my playlists ----

export function PlaylistsPage() {
  const { data, error } = useLoad(() => call("/playlists/list", {}).then(({ playlists }) => playlists));
  const [creating, setCreating] = useState(false);

  return (
    <>
      <div className="title-row">
        <DropCap text="My playlists" />
        <AddButton label="NEW PLAYLIST" onClick={() => setCreating(true)} />
      </div>
      {data === undefined ? (
        error !== undefined ? <LoadFailed /> : <LoadingStaff caption="Loading your playlists…" />
      ) : data.length === 0 ? (
        <p className="empty">No playlists yet. Start one, or accept an invite from a friend.</p>
      ) : (
        <ul className="staves" aria-label="Playlists">
          {data.map((playlist) => (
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
    <a className="staff" href={`#/playlist/${encodeURIComponent(playlist.playlist)}`}>
      <StaffStart />
      <StaffBody
        title={playlist.title}
        sub={<Collaborators owner={playlist.owner} members={playlist.members.map(({ member }) => member)} />}
      />
    </a>
  );
}

// ---- invites ----

export function InvitesPage({ onChanged }: { onChanged: () => void }) {
  const { data, error, reload } = useLoad(() => call("/invites/list", {}).then(({ invites }) => invites));
  const [open, setOpen] = useState<Invitation | null>(null);

  return (
    <>
      <div className="title-row" style={{ display: "block" }}>
        <DropCap text="Invites" />
        <p className="subtitle subtitle--italic">Open an invite to see who is on the playlist and choose whether to join.</p>
      </div>
      {data === undefined ? (
        error !== undefined ? <LoadFailed /> : <LoadingStaff caption="Loading your invites…" />
      ) : data.length === 0 ? (
        <p className="empty">No invites right now. When someone shares a playlist with you, it shows up here.</p>
      ) : (
        <ul className="staves" aria-label="Pending invites">
          {data.map((invitation) => (
            <li key={invitation.invite}>
              <button type="button" className="staff" onClick={() => setOpen(invitation)}>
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
            if (accepted) navigate(`#/playlist/${encodeURIComponent(open.playlist)}`);
            else reload();
          }}
        />
      )}
    </>
  );
}

// ---- one playlist ----

export function PlaylistPage({ id, account, defaultPlayer }: { id: string; account: string; defaultPlayer: Platform }) {
  const notify = useNotify();
  const { data: page, error, reload } = useLoad(() => call("/playlists/view", { playlist: id }).then(({ page }) => page));
  const [sheet, setSheet] = useState<"add" | "invite" | "export" | null>(null);
  const [linking, setLinking] = useState<{ song: Song; platform: Platform } | null>(null);

  // playback
  const [playing, setPlaying] = useState<string | null>(null);
  const [override, setOverride] = useState<Platform | null>(null);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(false);

  if (page === undefined || page === null) {
    if (error === "NOT_FOUND" || page === null) {
      return (
        <div style={{ marginTop: 48 }}>
          <DropCap text="Not available" />
          <p className="empty">
            This playlist doesn't exist, or you aren't on it. <a href="#/">Back to my playlists</a>
          </p>
        </div>
      );
    }
    return error !== undefined ? <LoadFailed /> : <LoadingStaff caption="Loading the playlist…" />;
  }

  const songs = page.songs.map(({ song }) => song);
  const index = songs.findIndex((song) => song._id === playing);
  const preferred = override ?? defaultPlayer;

  function step(direction: 1 | -1, automatic = false) {
    if (songs.length === 0) return;
    let next: number;
    if (shuffle && songs.length > 1) {
      do next = Math.floor(Math.random() * songs.length);
      while (next === index);
    } else {
      next = index + direction;
      if (next >= songs.length || next < 0) {
        if (!repeat && automatic) {
          setPlaying(null);
          return;
        }
        next = (next + songs.length) % songs.length;
      }
    }
    setPlaying(songs[next]!._id);
  }

  async function remove(song: Song) {
    try {
      await call("/playlists/remove-song", { playlist: id, id: song._id });
      if (playing === song._id) setPlaying(null);
      notify(`Removed ${song.title}.`);
      reload();
    } catch (failure) {
      notify(errorCode(failure) === "FORBIDDEN" ? "You can't remove songs from this playlist." : "Couldn't remove that song. Try again.");
    }
  }

  const members = page.members.map(({ member }) => member);
  const details = [`${songs.length} ${songs.length === 1 ? "song" : "songs"}`, totalLength(songs)].filter(Boolean);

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
          {page.owner === account && (
            <button type="button" className="text-button" onClick={() => setSheet("invite")}>
              <UserPlus />
              INVITE
            </button>
          )}
          <button type="button" className="text-button" onClick={() => setSheet("export")} disabled={songs.length === 0}>
            <Share />
            EXPORT
          </button>
          {page.canAdd && <AddButton label="ADD SONG" onClick={() => setSheet("add")} />}
        </div>
      </div>

      {songs.length === 0 ? (
        <p className="empty">
          No songs yet.{page.canAdd ? " Add one by searching, or paste a Spotify or YouTube link." : ""}
        </p>
      ) : (
        <ol className="staves staves--songs" aria-label="Songs">
          {songs.map((song) => (
            <li key={song._id}>
              {song._id === playing ? (
                <NowPlaying
                  song={song}
                  platform={songIdOn(song, preferred) !== undefined ? preferred : otherPlatform(preferred)}
                  preferred={preferred}
                  onSwitch={(platform) => setOverride(platform)}
                  onEnded={() => step(1, true)}
                  onPrevious={() => step(-1)}
                  onNext={() => step(1)}
                  shuffle={shuffle}
                  onShuffle={() => setShuffle(!shuffle)}
                  repeat={repeat}
                  onRepeat={() => setRepeat(!repeat)}
                  onAddLink={page.canAdd ? (platform) => setLinking({ song, platform }) : undefined}
                />
              ) : (
                <SongRow song={song} canRemove={page.canRemove} onPlay={() => setPlaying(song._id)} onRemove={() => remove(song)} />
              )}
            </li>
          ))}
        </ol>
      )}

      {sheet === "add" && (
        <AddSongSheet
          playlist={id}
          songs={page.songs.map(({ song }) => song)}
          onClose={() => setSheet(null)}
          onAdded={reload}
        />
      )}
      {sheet === "invite" && <InviteMemberSheet playlist={id} title={page.title} onClose={() => setSheet(null)} />}
      {sheet === "export" && <ExportSheet playlist={id} defaultPlayer={defaultPlayer} onClose={() => setSheet(null)} />}
      {linking !== null && (
        <AddPlatformLinkSheet
          playlist={id}
          song={linking.song}
          platform={linking.platform}
          onClose={() => setLinking(null)}
          onAdded={reload}
        />
      )}
    </>
  );
}

/** The artist, and a note when the song is only on one platform so far. */
function SongDetail({ song }: { song: Song }) {
  const missing = (["SPOTIFY", "YOUTUBE"] as const).find((platform) => songIdOn(song, platform) === undefined);
  return (
    <>
      {song.artist}
      {missing !== undefined && <em> · only on {platformName(otherPlatform(missing))}</em>}
    </>
  );
}

const REVEAL = 120;

/**
 * A song on its staff. Tapping plays it. Where the person may remove songs, swiping the row to
 * the left reveals Remove; with a mouse or keyboard, the trash button at the row's end does.
 */
function SongRow({ song, canRemove, onPlay, onRemove }: { song: Song; canRemove: boolean; onPlay: () => void; onRemove: () => void }) {
  const [open, setOpen] = useState(false);
  const [drag, setDrag] = useState<number | null>(null);
  const start = useRef<{ x: number; y: number; swiping: boolean } | null>(null);
  const swiped = useRef(false);
  const removeButton = useRef<HTMLButtonElement>(null);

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
    <div className="song">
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
          className="staff staff--song"
          aria-label={open ? `${song.title} by ${song.artist}, ready to remove. Activate to cancel.` : `Play ${song.title} by ${song.artist}`}
          onClick={() => {
            if (swiped.current) {
              swiped.current = false;
              return;
            }
            if (open) setOpen(false);
            else onPlay();
          }}
        >
          <StaffStart glyph={note.glyph} note label={length ? `${note.name}: ${length}` : note.name} />
          <StaffBody title={song.title} sub={<SongDetail song={song} />} end={length || undefined} />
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
