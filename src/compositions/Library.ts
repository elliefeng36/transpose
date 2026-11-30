/**
 * The signed-in library: the playlists someone belongs to, their songs, and the invitations
 * that bring people in.
 *
 * Every endpoint resolves the session to its account first and uses that account as the
 * owner, adder, inviter, or member, so a request can't act for anyone else. A missing or
 * expired session gets NOT_SIGNED_IN. Permission checks are sibling branches, as in the
 * sandbox endpoints these were moved from (src/sandbox/playlist-endpoints.ts).
 */
import { endpoint, receive, respond } from "@mit-sdg/sync-engine/boundary";
import { compute, each, former, no, where } from "@mit-sdg/sync-engine/language";
import { computations, concepts } from "../concepts.ts";
import {
  inviteeInput,
  inviteInput,
  linkInput,
  songLinkInput,
  playlistInput,
  searchInput,
  sessionOnlyInput,
  songInput,
  titleInput,
} from "./validators.ts";

const { Authenticating, CatalogSearching, Playlisting, PlaylistSharing, Sessioning, SongRegistering } = concepts;

// ---- reading ----

/** Each playlist the account owns or belongs to, with its title, owner, and members. */
const Playlists = former(
  "the playlists (user) belongs to",
  ({ user }, { playlist, title, owner, member }) =>
    each(PlaylistSharing._getSharedPlaylists({ user }).is({ playlist }))
      .where(Playlisting._details({ playlist }).is({ title, owner }))
      .form({
        playlist,
        title,
        owner,
        members: each(PlaylistSharing._getMembers({ playlist }).is({ member })).form({ member }),
      }),
);

/**
 * One playlist as the account sees it: what it may do, who is on it, and its songs in order.
 * The playlist keeps a copy of each song's record; each song is read afresh from
 * SongRegistering so links added since (by the Transposing reactions, or by hand) show up.
 */
const PlaylistPage = former(
  "the page for (playlist) as (user) sees it",
  ({ playlist, user }, { title, owner, canAdd, canRemove, member, memberAdds, memberRemoves, stored, id, song }) =>
    where(
      Playlisting._details({ playlist }).is({ title, owner }),
      PlaylistSharing._canAdd({ playlist, user }).is({ allowed: canAdd }),
      PlaylistSharing._canRemove({ playlist, user }).is({ allowed: canRemove }),
    ).form({
      playlist,
      title,
      owner,
      canAdd,
      canRemove,
      members: each(
        PlaylistSharing._getMembers({ playlist }).is({
          member,
          canAdd: memberAdds,
          canRemove: memberRemoves,
        }),
      ).form({ member, canAdd: memberAdds, canRemove: memberRemoves }),
      songs: each(Playlisting._getSongs({ playlist }).is({ song: stored }))
        .where(compute(computations.songIdOf, { song: stored }, id), SongRegistering._record({ id }).is({ song }))
        .form({ song }),
    }),
).optional();

const ListPlaylists = endpoint(
  "/playlists/list",
  ({ session, user }) =>
    receive({ session }).then(
      where(no(Sessioning._active({ session })))
        .then(respond({ error: "NOT_SIGNED_IN" }))
        .named("signed-out"),
      where(Sessioning._active({ session }).is({ subject: user }))
        .then(respond({ playlists: Playlists({ user }) }))
        .named("list"),
    ),
  { input: { required: ["session"] }, validators: { input: sessionOnlyInput } },
);

const ViewPlaylist = endpoint(
  "/playlists/view",
  ({ session, user, playlist }) =>
    receive({ session, playlist }).then(
      where(no(Sessioning._active({ session })))
        .then(respond({ error: "NOT_SIGNED_IN" }))
        .named("signed-out"),
      where(
        Sessioning._active({ session }).is({ subject: user }),
        PlaylistSharing._canView({ playlist, user }).is({ allowed: false }),
      )
        .then(respond({ error: "PLAYLIST_UNAVAILABLE" }))
        .named("unavailable"),
      where(
        Sessioning._active({ session }).is({ subject: user }),
        PlaylistSharing._canView({ playlist, user }).is({ allowed: true }),
      )
        .then(respond({ page: PlaylistPage({ playlist, user }) }))
        .named("shown"),
    ),
  { input: { required: ["session", "playlist"] }, validators: { input: playlistInput } },
);

// ---- creating ----

// The SharingPlaylists reaction makes the creator the owner of the new playlist's share, so
// the response waits for it; the playlist then shows up in the creator's list right away.
// Waiting for a flow to settle needs a whole endpoint chain, so the signed-out answer is a
// separate declaration on the same path. A path declares its input contract once.
const CreatePlaylist = endpoint(
  "/playlists/create",
  ({ session, user, title, playlist }) =>
    receive({ session, title })
      .where(Sessioning._active({ session }).is({ subject: user }))
      .then(Playlisting.create({ title, owner: user }).responds({ playlist }))
      .afterFlowSettles()
      .then(respond({ playlist })),
  { input: { required: ["session", "title"] }, validators: { input: titleInput } },
);

const CreatePlaylistSignedOut = endpoint(
  "/playlists/create",
  ({ session, title }) =>
    receive({ session, title })
      .where(no(Sessioning._active({ session })))
      .then(respond({ error: "NOT_SIGNED_IN" })),
);

// ---- songs ----

/** Registered songs whose title or artist contains the text. */
const SongSearch = former(
  "the registered songs matching (text)",
  ({ text }, { song, platform, title, artist }) =>
    each(SongRegistering._search({ text }).is({ song, platform, title, artist })).form({
      song,
      platform,
      title,
      artist,
    }),
);

const SearchSongs = endpoint(
  "/songs/search",
  ({ session, text }) =>
    receive({ session, text }).then(
      where(no(Sessioning._active({ session })))
        .then(respond({ error: "NOT_SIGNED_IN" }))
        .named("signed-out"),
      where(Sessioning._active({ session }))
        .then(respond({ songs: SongSearch({ text }) }))
        .named("search"),
    ),
  { input: { required: ["session", "text"] }, validators: { input: searchInput } },
);

/** The Spotify tracks a catalog search found, best first, each with the link that adds it. */
const SpotifyResults = former(
  "the Spotify tracks (search) found",
  ({ search }, { songId, url, title, artist, album, duration }) =>
    each(CatalogSearching._results({ search }).is({ songId, url, title, artist, album, duration })).form({
      songId,
      url,
      title,
      artist,
      album,
      duration,
    }),
);

// Songs nobody has brought in yet: Spotify's own catalog. Adding one goes through /playlists/add-link.
const SearchSpotify = endpoint(
  "/songs/search-spotify",
  ({ session, text, search }) =>
    receive({ session, text }).then(
      where(no(Sessioning._active({ session })))
        .then(respond({ error: "NOT_SIGNED_IN" }))
        .named("signed-out"),
      where(Sessioning._active({ session }))
        .then(CatalogSearching.search({ text }).responds({ search }))
        .then(respond({ tracks: SpotifyResults({ search }) }))
        .named("search"),
    ),
  { input: { required: ["session", "text"] }, validators: { input: searchInput } },
);

const AddSong = endpoint(
  "/playlists/add-song",
  ({ session, user, playlist, id, song }) =>
    receive({ session, playlist, id }).then(
      where(no(Sessioning._active({ session })))
        .then(respond({ error: "NOT_SIGNED_IN" }))
        .named("signed-out"),
      where(
        Sessioning._active({ session }).is({ subject: user }),
        PlaylistSharing._canAdd({ playlist, user }).is({ allowed: false }),
      )
        .then(respond({ error: "CANNOT_ADD" }))
        .named("denied"),
      where(
        Sessioning._active({ session }).is({ subject: user }),
        PlaylistSharing._canAdd({ playlist, user }).is({ allowed: true }),
        no(SongRegistering._record({ id })),
      )
        .then(respond({ error: "SONG_MISSING" }))
        .named("missing"),
      where(
        Sessioning._active({ session }).is({ subject: user }),
        PlaylistSharing._canAdd({ playlist, user }).is({ allowed: true }),
        SongRegistering._record({ id }).is({ song }),
      )
        .then(Playlisting.addSong({ playlist, song, user }))
        .then(respond({ added: true }))
        .named("add"),
    ),
  { input: { required: ["session", "playlist", "id"] }, validators: { input: songInput } },
);

// Registering a pasted link starts the Transposing reactions, which look the song up on the
// other platform. The playlist keeps a copy of the song record, so the copy is taken after
// they finish and already holds both platforms' links. Waiting needs a whole endpoint chain,
// so the signed-out and denied answers are separate declarations on the same path.
const AddLink = endpoint(
  "/playlists/add-link",
  ({ session, adder, user, playlist, link, id, song }) =>
    receive({ session, playlist, link })
      .where(
        Sessioning._active({ session }).is({ subject: adder }),
        PlaylistSharing._canAdd({ playlist, user: adder }).is({ allowed: true }),
      )
      .then(SongRegistering.register({ link }).responds({ song: id }))
      .afterFlowSettles()
      // a stage after the wait reads state afresh, so it looks the session up again
      .where(
        Sessioning._active({ session }).is({ subject: user }),
        SongRegistering._record({ id }).is({ song }),
      )
      .then(Playlisting.addSong({ playlist, song, user }))
      .then(respond({ song: id })),
  { input: { required: ["session", "playlist", "link"] }, validators: { input: linkInput } },
);

const AddLinkSignedOut = endpoint(
  "/playlists/add-link",
  ({ session, playlist, link }) =>
    receive({ session, playlist, link })
      .where(no(Sessioning._active({ session })))
      .then(respond({ error: "NOT_SIGNED_IN" })),
);

const AddLinkDenied = endpoint(
  "/playlists/add-link",
  ({ session, user, playlist, link }) =>
    receive({ session, playlist, link })
      .where(
        Sessioning._active({ session }).is({ subject: user }),
        PlaylistSharing._canAdd({ playlist, user }).is({ allowed: false }),
      )
      .then(respond({ error: "CANNOT_ADD" })),
);

// For a song the automatic search couldn't find on the other platform, such as a cover under
// another name, anyone who may add songs to a playlist that has it can paste the link by hand.
// SongRegistering decides the rest: a link already on another song changes nothing and answers
// with that song, so the caller can tell.
const AddPlatformLink = endpoint(
  "/songs/add-link",
  ({ session, user, playlist, id, link, owner }) =>
    receive({ session, playlist, id, link }).then(
      where(no(Sessioning._active({ session })))
        .then(respond({ error: "NOT_SIGNED_IN" }))
        .named("signed-out"),
      where(
        Sessioning._active({ session }).is({ subject: user }),
        PlaylistSharing._canAdd({ playlist, user }).is({ allowed: false }),
      )
        .then(respond({ error: "CANNOT_ADD" }))
        .named("denied"),
      where(
        Sessioning._active({ session }).is({ subject: user }),
        PlaylistSharing._canAdd({ playlist, user }).is({ allowed: true }),
        no(Playlisting._getStoredSong({ playlist, id })),
      )
        .then(respond({ error: "SONG_MISSING" }))
        .named("missing"),
      where(
        Sessioning._active({ session }).is({ subject: user }),
        PlaylistSharing._canAdd({ playlist, user }).is({ allowed: true }),
        Playlisting._getStoredSong({ playlist, id }),
      )
        .then(SongRegistering.addLink({ song: id, link }).responds({ song: owner }))
        .then(respond({ song: owner }))
        .named("add"),
    ),
  { input: { required: ["session", "playlist", "id", "link"] }, validators: { input: songLinkInput } },
);

const RemoveSong = endpoint(
  "/playlists/remove-song",
  ({ session, user, playlist, id, song }) =>
    receive({ session, playlist, id }).then(
      where(no(Sessioning._active({ session })))
        .then(respond({ error: "NOT_SIGNED_IN" }))
        .named("signed-out"),
      where(
        Sessioning._active({ session }).is({ subject: user }),
        PlaylistSharing._canRemove({ playlist, user }).is({ allowed: false }),
      )
        .then(respond({ error: "CANNOT_REMOVE" }))
        .named("denied"),
      where(
        Sessioning._active({ session }).is({ subject: user }),
        PlaylistSharing._canRemove({ playlist, user }).is({ allowed: true }),
        no(Playlisting._getStoredSong({ playlist, id })),
      )
        .then(respond({ error: "SONG_MISSING" }))
        .named("missing"),
      where(
        Sessioning._active({ session }).is({ subject: user }),
        PlaylistSharing._canRemove({ playlist, user }).is({ allowed: true }),
        Playlisting._getStoredSong({ playlist, id }).is({ song }),
      )
        .then(Playlisting.removeSong({ playlist, song }))
        .then(respond({ removed: true }))
        .named("remove"),
    ),
  { input: { required: ["session", "playlist", "id"] }, validators: { input: songInput } },
);

// ---- sharing ----

/** Each pending invitation for the account, with the playlist it is for and who is already on it. */
const Invitations = former(
  "the invitations waiting for (user)",
  ({ user }, { invite, playlist, inviter, title, owner, member, canAdd, canRemove }) =>
    each(PlaylistSharing._getInvites({ invitee: user }).is({ invite, playlist, inviter }))
      .where(Playlisting._details({ playlist }).is({ title, owner }))
      .form({
        invite,
        playlist,
        inviter,
        title,
        owner,
        members: each(
          PlaylistSharing._getMembers({ playlist }).is({ member, canAdd, canRemove }),
        ).form({ member, canAdd, canRemove }),
      }),
);

const ListInvites = endpoint(
  "/invites/list",
  ({ session, user }) =>
    receive({ session }).then(
      where(no(Sessioning._active({ session })))
        .then(respond({ error: "NOT_SIGNED_IN" }))
        .named("signed-out"),
      where(Sessioning._active({ session }).is({ subject: user }))
        .then(respond({ invites: Invitations({ user }) }))
        .named("list"),
    ),
  { input: { required: ["session"] }, validators: { input: sessionOnlyInput } },
);

// Invitations go to accounts by username. PlaylistSharing decides whether the inviter may
// invite them (only the owner may, and not someone already on the playlist or invited).
const InviteMember = endpoint(
  "/playlists/invite",
  ({ session, user, playlist, invitee, invite }) =>
    receive({ session, playlist, invitee }).then(
      where(no(Sessioning._active({ session })))
        .then(respond({ error: "NOT_SIGNED_IN" }))
        .named("signed-out"),
      where(
        Sessioning._active({ session }),
        Authenticating._registered({ username: invitee }).is({ registered: false }),
      )
        .then(respond({ error: "NO_SUCH_USER" }))
        .named("unknown"),
      where(
        Sessioning._active({ session }).is({ subject: user }),
        Authenticating._registered({ username: invitee }).is({ registered: true }),
      )
        .then(PlaylistSharing.invite({ playlist, inviter: user, invitee }).responds({ invite }))
        .then(respond({ invite }))
        .named("invite"),
    ),
  { input: { required: ["session", "playlist", "invitee"] }, validators: { input: inviteeInput } },
);

const AcceptInvite = endpoint(
  "/invites/accept",
  ({ session, user, invite, accepted }) =>
    receive({ session, invite }).then(
      where(no(Sessioning._active({ session })))
        .then(respond({ error: "NOT_SIGNED_IN" }))
        .named("signed-out"),
      where(Sessioning._active({ session }).is({ subject: user }))
        .then(PlaylistSharing.accept({ invite, user }).responds({ invite: accepted }))
        .then(respond({ invite: accepted }))
        .named("accept"),
    ),
  { input: { required: ["session", "invite"] }, validators: { input: inviteInput } },
);

const DeclineInvite = endpoint(
  "/invites/decline",
  ({ session, user, invite, declined }) =>
    receive({ session, invite }).then(
      where(no(Sessioning._active({ session })))
        .then(respond({ error: "NOT_SIGNED_IN" }))
        .named("signed-out"),
      where(Sessioning._active({ session }).is({ subject: user }))
        .then(PlaylistSharing.decline({ invite, user }).responds({ invite: declined }))
        .then(respond({ invite: declined }))
        .named("decline"),
    ),
  { input: { required: ["session", "invite"] }, validators: { input: inviteInput } },
);

export const composition = {
  Reading: { ListPlaylists, ViewPlaylist, Playlists, PlaylistPage },
  Creating: { CreatePlaylist, CreatePlaylistSignedOut },
  Songs: { SearchSongs, SongSearch, SearchSpotify, SpotifyResults, AddSong, AddLink, AddLinkSignedOut, AddLinkDenied, AddPlatformLink, RemoveSong },
  Sharing: { ListInvites, Invitations, InviteMember, AcceptInvite, DeclineInvite },
};
