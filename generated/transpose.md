<!-- Generated from the Transpose assembly. Do not edit. -->
<!-- Manifest producer: @mit-sdg/sync-engine@1.1.0; concept specification: sync-engine.concept-specification@1; renderer: @mit-sdg/sync-engine@1.1.0. -->

# Transpose — assembled read-back

_Assembled by sync-engine from registered concepts and composition. Edit the concept_
_specifications and composition source, then regenerate this file._

## Concepts

### Authenticating

Defined in [Authenticating](../design/concepts/Authenticating.md), line 1.

#### Actions

- `register(username: String, password: String) : returns (account: Account)`
  - Refuses `INVALID_CREDENTIALS`: Invalid username or password format.
  - Refuses `USERNAME_TAKEN`: That username is already registered.
- `authenticate(username: String, password: String) : returns (account: Account)`
  - Refuses `INVALID_CREDENTIALS`: Incorrect username or password.

#### Queries

- `_registered(username: String) : one (registered: Flag)`

#### Instances

- `Authenticating` — instance of `Authenticating` — [Transpose application types](../design/types.md), line 13.

### CatalogSearching

Defined in [CatalogSearching](../design/concepts/CatalogSearching.md), line 1.

#### Actions

- `search(text: String) : returns (search: Search)`
  - Refuses `BLANK_SEARCH`: Type part of a song's title or artist to search for.
- `lookup(link: String) : returns (lookup: Lookup)`
  - Refuses `BAD_LINK`: That isn't a link to a song we can find.

#### Queries

- `_results(search: Search) : many (songId: String, url: String, title: String, artist: String, album: String, duration: Number, art: String)`
- `_lookup(lookup: Lookup) : optional (platform: Platform, songId: String, url: String, title: String, artist: String, duration: Number)`

#### Instances

- `CatalogSearching` — instance of `CatalogSearching` — [Transpose application types](../design/types.md), line 32.
  - `Platform` is `Platform` — [Transpose application types](../design/types.md), line 33.

### Matching

Defined in [Matching](../design/concepts/Matching.md), line 1.

#### Actions

- `find(platform: Platform, title: String, artist: String, duration?: Number) : returns (match: Match)`
- `reject(match: Match, songId: String) : returns (match: Match)`

#### Queries

- `_url(match: Match) : optional (url: String)`

#### Instances

- `Matching` — instance of `Matching` — [Transpose application types](../design/types.md), line 25.
  - `Platform` is `Platform` — [Transpose application types](../design/types.md), line 26.

### PlaylistSharing

Defined in [PlaylistSharing](../design/concepts/PlaylistSharing.md), line 1.

#### Actions

- `startSharing(playlist: Playlist, owner: User) : returns (playlist: Playlist)`
  - Refuses `SHARING_DENIED`: This playlist already has an owner.
- `invite(playlist: Playlist, inviter: User, invitee: User, canAdd?: Flag, canRemove?: Flag) : returns (invite: Invite)`
  - Refuses `SHARING_DENIED`: The invitation is not allowed.
- `accept(invite: Invite, user: User) : returns (invite: Invite)`
  - Refuses `SHARING_DENIED`: The invitation is unavailable.
- `decline(invite: Invite, user: User) : returns (invite: Invite)`
  - Refuses `SHARING_DENIED`: The invitation is unavailable.
- `setPermissions(playlist: Playlist, owner: User, member: User, canAdd: Flag, canRemove: Flag) : returns (playlist: Playlist)`
  - Refuses `SHARING_DENIED`: The permission change is not allowed.
- `removeMember(playlist: Playlist, owner: User, member: User) : returns (playlist: Playlist)`
  - Refuses `SHARING_DENIED`: The removal is not allowed.
- `leave(playlist: Playlist, member: User) : returns (playlist: Playlist)`
  - Refuses `SHARING_DENIED`: The membership is unavailable.
- `transfer(playlist: Playlist, owner: User, newOwner: User) : returns (playlist: Playlist)`
  - Refuses `SHARING_DENIED`: Only the owner can hand the playlist to one of its members.
- `stopSharing(playlist: Playlist, owner: User) : returns (playlist: Playlist)`
  - Refuses `SHARING_DENIED`: The share is unavailable.

#### Queries

- `_canView(playlist: Playlist, user: User) : one (allowed: Flag)`
- `_canAdd(playlist: Playlist, user: User) : one (allowed: Flag)`
- `_canRemove(playlist: Playlist, user: User) : one (allowed: Flag)`
- `_getMembers(playlist: Playlist) : many (owner: User, member: User, canAdd: Flag, canRemove: Flag)`
- `_getInvites(invitee: User) : many (invite: Invite, playlist: Playlist, inviter: User, invitee: User, canAdd: Flag, canRemove: Flag)`
- `_getSharedPlaylists(user: User) : many (playlist: Playlist)`

#### Instances

- `PlaylistSharing` — instance of `PlaylistSharing` — [Transpose application types](../design/types.md), line 28.
  - `Playlist` is `Playlisting.Playlist` — [Transpose application types](../design/types.md), line 30.
  - `User` is `Authenticating.Account` — [Transpose application types](../design/types.md), line 29.

### Playlisting

Defined in [Playlisting](../design/concepts/Playlisting.md), line 1.

#### Actions

- `create(title: String, owner: User) : returns (playlist: Playlist)`
  - Refuses `PLAYLIST_EXISTS`: Playlist already exists.
- `addSong(playlist: Playlist, song: Song, user: User) : returns (song: Song)`
  - Refuses `PLAYLIST_NOT_FOUND`: Playlist not found.
  - Refuses `SONG_IN_PLAYLIST`: Song already exists in the playlist.
- `removeSong(playlist: Playlist, song: Song) : returns (song: Song)`
  - Refuses `PLAYLIST_NOT_FOUND`: Playlist not found.
  - Refuses `SONG_NOT_IN_PLAYLIST`: Song does not exist in the playlist.
- `delete(playlist: Playlist, owner: User) : returns (playlist: Playlist)`
  - Refuses `NOT_OWNER`: Only the playlist's owner can do that.
- `transfer(playlist: Playlist, owner: User, newOwner: User) : returns (playlist: Playlist)`
  - Refuses `NOT_OWNER`: Only the playlist's owner can do that.

#### Queries

- `_getPlaylist(title: String) : one (playlist: Playlist)`
- `_details(playlist: Playlist) : optional (title: String, owner: User)`
- `_getSongs(playlist: Playlist) : many (song: Song)`
- `_getStoredSong(playlist: Playlist, id: String) : optional (song: Song)`
- `_isOwner(playlist: Playlist, user: User) : one (allowed: Flag)`
- `_getSongsAddedByUser(user: User, playlist: Playlist) : many (song: Song)`

#### Instances

- `Playlisting` — instance of `Playlisting` — [Transpose application types](../design/types.md), line 21.
  - `Song` is `SongRegistering.Song` — [Transpose application types](../design/types.md), line 23.
  - `User` is `Authenticating.Account` — [Transpose application types](../design/types.md), line 22.

### Sessioning

Defined in [Sessioning](../design/concepts/Sessioning.md), line 1.

#### Actions

- `start(subject: User) : returns (session: Session, expiresAt: DateTime)`
- `end(session: Session) : returns (ended: Flag)`

#### Queries

- `_active(session: Session) : optional (subject: User)`

#### Instances

- `Sessioning` — instance of `Sessioning` — [Transpose application types](../design/types.md), line 15.
  - `User` is `Authenticating.Account` — [Transpose application types](../design/types.md), line 16.

### SongRegistering

Defined in [SongRegistering](../design/concepts/SongRegistering.md), line 1.

#### Actions

- `register(link: String) : returns (song: Song)`
  - Refuses `BAD_LINK`: That isn't a link to a song we can find.
- `addLink(song: Song, link: String) : returns (song: Song)`
  - Refuses `BAD_LINK`: That isn't a link to a song we can find.
- `unregister(song: Song) : returns (song: Song)`

#### Queries

- `_record(id: String) : optional (song: Song)`
- `_details(song: Song) : optional (platform: Platform, title: String, artist: String, isrc?: String, duration?: Number)`
- `_links(song: Song) : many (platform: Platform, songId: String, url: String)`
- `_link(song: Song, platform: Platform) : optional (url: String)`
- `_search(text: String) : many (song: Song, platform: Platform, title: String, artist: String)`

#### Instances

- `SongRegistering` — instance of `SongRegistering` — [Transpose application types](../design/types.md), line 18.
  - `Platform` is `Platform` — [Transpose application types](../design/types.md), line 19.

## Application types

Concrete types:

- `Platform` — [Transpose application types](../design/types.md), line 8.

## Computations

- `otherPlatform(platform: Platform) : Platform` — [Library](../design/compositions/Library.md), line 45.
- `songIdOf(song: SongRegistering.Song) : String` — [Library](../design/compositions/Library.md), line 16.

## Formers

_Formers name result shapes evaluated when asked. The source former owns_
_the authored explanation; this section records the generated shape._

### the Spotify tracks (search) found

Authored path: `Library.Songs.SpotifyResults`.
- Covered by [Library](../design/compositions/Library.md), line 38.

```former
Former "the Spotify tracks (search) found" — inputs (search); bindings (songId, url, title, artist, album, duration, art); promises exactly one record — forms:
  each CatalogSearching._results (search) has (album, art, artist, duration, songId, title, url)
    form a record of
      album
      art
      artist
      duration
      songId
      title
      url
```

### the invitations waiting for (user)

Authored path: `Library.Sharing.Invitations`.
- Covered by [Library](../design/compositions/Library.md), line 73.

```former
Former "the invitations waiting for (user)" — inputs (user); bindings (invite, playlist, inviter, canAdd, canRemove, title, owner, member, memberAdds, memberRemoves); promises exactly one record — forms:
  each PlaylistSharing._getInvites (invitee: user) has (canAdd, canRemove, invite, inviter, playlist)
    where Playlisting._details (playlist) has (owner, title)
    form a record of
      canAdd
      canRemove
      invite
      inviter
      members: each PlaylistSharing._getMembers (playlist) has (canAdd: memberAdds, canRemove: memberRemoves, member)
        form a record of
          canAdd: memberAdds
          canRemove: memberRemoves
          member
      owner
      playlist
      title
```

### the link (match) chose

Authored path: `Library.Songs.Counterpart`.
- Covered by [Library](../design/compositions/Library.md), line 40.

```former
Former "the link (match) chose" — inputs (match); bindings (url); promises at most one record — forms:
  a record of
    where Matching._url (match) has (url)
    match
    url
```

### the page for (playlist) as (user) sees it

Authored path: `Library.Reading.PlaylistPage`.
- Covered by [Library](../design/compositions/Library.md), line 13.

```former
Former "the page for (playlist) as (user) sees it" — inputs (playlist, user); bindings (title, owner, canAdd, canRemove, member, memberAdds, memberRemoves, stored, id, song); promises at most one record — forms:
  a record of
    where Playlisting._details (playlist) has (owner, title)
    where PlaylistSharing._canAdd (playlist, user) has (allowed: canAdd)
    where PlaylistSharing._canRemove (playlist, user) has (allowed: canRemove)
    canAdd
    canRemove
    members: each PlaylistSharing._getMembers (playlist) has (canAdd: memberAdds, canRemove: memberRemoves, member)
      form a record of
        canAdd: memberAdds
        canRemove: memberRemoves
        member
    owner
    playlist
    songs: each Playlisting._getSongs (playlist) has (song: stored)
      where id is songIdOf (song: stored)
      where SongRegistering._record (id) has (song)
      form a record of
        song
    title
```

### the playlists (user) belongs to

Authored path: `Library.Reading.Playlists`.
- Covered by [Library](../design/compositions/Library.md), line 11.

```former
Former "the playlists (user) belongs to" — inputs (user); bindings (playlist, title, owner, member); promises exactly one record — forms:
  each PlaylistSharing._getSharedPlaylists (user) has (playlist)
    where Playlisting._details (playlist) has (owner, title)
    form a record of
      members: each PlaylistSharing._getMembers (playlist) has (member)
        form a record of
          member
      owner
      playlist
      title
```

### the registered songs matching (text)

Authored path: `Library.Songs.SongSearch`.
- Covered by [Library](../design/compositions/Library.md), line 36.

```former
Former "the registered songs matching (text)" — inputs (text); bindings (id, song); promises exactly one record — forms:
  each SongRegistering._search (text) has (song: id)
    where SongRegistering._record (id) has (song)
    form a record of
      song
```

### the song (lookup) found

Authored path: `Library.Songs.LookedUp`.
- Covered by [Library](../design/compositions/Library.md), line 40.

```former
Former "the song (lookup) found" — inputs (lookup); bindings (platform, songId, url, title, artist, duration); promises at most one record — forms:
  a record of
    where CatalogSearching._lookup (lookup) has (artist, duration, platform, songId, title, url)
    artist
    duration
    platform
    songId
    title
    url
```

## Reactions

### DeliverFaultToAsker

```reaction
when any action is faulted, not asked by DeliverFaultToAsker
where
  earlier, RequestBoundary.request (requestId)
then
  RequestBoundary.respondFramework (error: "INTERNAL_ERROR", requestId)
```

### DeliverRefusalToAsker

```reaction
when any action is refused (message), except RequestBoundary
where
  earlier, RequestBoundary.request (requestId)
then
  RequestBoundary.respond (error: message, requestId)
```

### Library.Creating.CreatePlaylist

Authored path: `Library.Creating.CreatePlaylist`.
- Covered by [Library](../design/compositions/Library.md), line 5.
- Covered by [Library](../design/compositions/Library.md), line 27.
- Covered by [Library](../design/compositions/Library.md), line 30.

```reaction
when RequestBoundary.request (path: "/playlists/create", requestId, session, title)
where
  Sessioning._active (session) has (subject: user)
then
  Playlisting.create (owner: user, title)
```

### Library.Creating.CreatePlaylist#2

Authored path: `Library.Creating.CreatePlaylist`.
- Covered by [Library](../design/compositions/Library.md), line 5.
- Covered by [Library](../design/compositions/Library.md), line 27.
- Covered by [Library](../design/compositions/Library.md), line 30.

```reaction
when Playlisting.create (owner: user, title, playlist), asked by Library.Creating.CreatePlaylist
at the flow's settlement frontier
where
  earlier, RequestBoundary.request (path: "/playlists/create", requestId, session, title)
then
  RequestBoundary.respond (playlist, requestId)
```

### Library.Creating.CreatePlaylistSignedOut

Authored path: `Library.Creating.CreatePlaylistSignedOut`.
- Covered by [Library](../design/compositions/Library.md), line 27.
- Covered by [Library](../design/compositions/Library.md), line 31.

```reaction
when RequestBoundary.request (path: "/playlists/create", requestId, session, title)
where
  no Sessioning._active (session)
then
  RequestBoundary.respond (error: "NOT_SIGNED_IN", requestId)
```

### Library.Managing.DeletePlaylist

Authored path: `Library.Managing.DeletePlaylist`.
- Covered by [Library](../design/compositions/Library.md), line 92.
- Covered by [Library](../design/compositions/Library.md), line 100.

```reaction
when RequestBoundary.request (path: "/playlists/delete", playlist, requestId, session)
where
  Sessioning._active (session) has (subject: user)
  Playlisting._isOwner (playlist, user) has (allowed: true)
  no PlaylistSharing._getMembers (playlist)
then
  Playlisting.delete (owner: user, playlist)
```

### Library.Managing.DeletePlaylist#2

Authored path: `Library.Managing.DeletePlaylist`.
- Covered by [Library](../design/compositions/Library.md), line 92.
- Covered by [Library](../design/compositions/Library.md), line 100.

```reaction
when Playlisting.delete (owner: user, playlist), asked by Library.Managing.DeletePlaylist
at the flow's settlement frontier
where
  earlier, RequestBoundary.request (path: "/playlists/delete", playlist, requestId, session)
then
  RequestBoundary.respond (deleted: true, requestId)
```

### Library.Managing.DeletePlaylistDenied

Authored path: `Library.Managing.DeletePlaylistDenied`.
- Covered by [Library](../design/compositions/Library.md), line 92.
- Covered by [Library](../design/compositions/Library.md), line 102.

```reaction
when RequestBoundary.request (path: "/playlists/delete", playlist, requestId, session)
where
  Sessioning._active (session) has (subject: user)
  Playlisting._isOwner (playlist, user) has (allowed: false)
then
  RequestBoundary.respond (error: "NOT_OWNER", requestId)
```

### Library.Managing.DeletePlaylistShared

Authored path: `Library.Managing.DeletePlaylistShared`.
- Covered by [Library](../design/compositions/Library.md), line 92.
- Covered by [Library](../design/compositions/Library.md), line 101.

```reaction
when RequestBoundary.request (path: "/playlists/delete", playlist, requestId, session)
where
  Sessioning._active (session) has (subject: user)
  Playlisting._isOwner (playlist, user) has (allowed: true)
  PlaylistSharing._getMembers (playlist)
then
  RequestBoundary.respond (error: "PLAYLIST_SHARED", requestId)
```

### Library.Managing.DeletePlaylistSignedOut

Authored path: `Library.Managing.DeletePlaylistSignedOut`.
- Covered by [Library](../design/compositions/Library.md), line 92.
- Covered by [Library](../design/compositions/Library.md), line 103.

```reaction
when RequestBoundary.request (path: "/playlists/delete", playlist, requestId, session)
where
  no Sessioning._active (session)
then
  RequestBoundary.respond (error: "NOT_SIGNED_IN", requestId)
```

### Library.Managing.HandOverPlaylist

Authored path: `Library.Managing.HandOverPlaylist`.
- Covered by [Library](../design/compositions/Library.md), line 90.
- Covered by [Library](../design/compositions/Library.md), line 98.

```reaction
when RequestBoundary.request (newOwner, path: "/playlists/hand-over", playlist, requestId, session)
where
  Sessioning._active (session) has (subject: user)
then
  PlaylistSharing.transfer (newOwner, owner: user, playlist)
```

### Library.Managing.HandOverPlaylist#2

Authored path: `Library.Managing.HandOverPlaylist`.
- Covered by [Library](../design/compositions/Library.md), line 90.
- Covered by [Library](../design/compositions/Library.md), line 98.

```reaction
when PlaylistSharing.transfer (newOwner, owner: user, playlist), asked by Library.Managing.HandOverPlaylist
at the flow's settlement frontier
where
  earlier, RequestBoundary.request (newOwner, path: "/playlists/hand-over", playlist, requestId, session)
then
  RequestBoundary.respond (owner: newOwner, requestId)
```

### Library.Managing.HandOverPlaylistSignedOut

Authored path: `Library.Managing.HandOverPlaylistSignedOut`.
- Covered by [Library](../design/compositions/Library.md), line 90.
- Covered by [Library](../design/compositions/Library.md), line 99.

```reaction
when RequestBoundary.request (newOwner, path: "/playlists/hand-over", playlist, requestId, session)
where
  no Sessioning._active (session)
then
  RequestBoundary.respond (error: "NOT_SIGNED_IN", requestId)
```

### Library.Managing.LeavePlaylist:leave

Authored path: `Library.Managing.LeavePlaylist`.
- Covered by [Library](../design/compositions/Library.md), line 90.
- Covered by [Library](../design/compositions/Library.md), line 97.

```reaction
when RequestBoundary.request (path: "/playlists/leave", playlist, requestId, session)
where
  Sessioning._active (session) has (subject: user)
then
  PlaylistSharing.leave (member: user, playlist)
```

### Library.Managing.LeavePlaylist:leave#2

Authored path: `Library.Managing.LeavePlaylist`.
- Covered by [Library](../design/compositions/Library.md), line 90.
- Covered by [Library](../design/compositions/Library.md), line 97.

```reaction
when PlaylistSharing.leave (member: user, playlist), asked by Library.Managing.LeavePlaylist:leave
where
  earlier, RequestBoundary.request (path: "/playlists/leave", playlist, requestId, session)
then
  RequestBoundary.respond (left: true, requestId)
```

### Library.Managing.LeavePlaylist:signed-out

Authored path: `Library.Managing.LeavePlaylist`.
- Covered by [Library](../design/compositions/Library.md), line 90.
- Covered by [Library](../design/compositions/Library.md), line 97.

```reaction
when RequestBoundary.request (path: "/playlists/leave", playlist, requestId, session)
where
  no Sessioning._active (session)
then
  RequestBoundary.respond (error: "NOT_SIGNED_IN", requestId)
```

### Library.Managing.RemoveMember:remove

Authored path: `Library.Managing.RemoveMember`.
- Covered by [Library](../design/compositions/Library.md), line 88.
- Covered by [Library](../design/compositions/Library.md), line 96.

```reaction
when RequestBoundary.request (member, path: "/playlists/remove-member", playlist, requestId, session)
where
  Sessioning._active (session) has (subject: user)
then
  PlaylistSharing.removeMember (member, owner: user, playlist)
```

### Library.Managing.RemoveMember:remove#2

Authored path: `Library.Managing.RemoveMember`.
- Covered by [Library](../design/compositions/Library.md), line 88.
- Covered by [Library](../design/compositions/Library.md), line 96.

```reaction
when PlaylistSharing.removeMember (member, owner: user, playlist), asked by Library.Managing.RemoveMember:remove
where
  earlier, RequestBoundary.request (member, path: "/playlists/remove-member", playlist, requestId, session)
then
  RequestBoundary.respond (removed: member, requestId)
```

### Library.Managing.RemoveMember:signed-out

Authored path: `Library.Managing.RemoveMember`.
- Covered by [Library](../design/compositions/Library.md), line 88.
- Covered by [Library](../design/compositions/Library.md), line 96.

```reaction
when RequestBoundary.request (member, path: "/playlists/remove-member", playlist, requestId, session)
where
  no Sessioning._active (session)
then
  RequestBoundary.respond (error: "NOT_SIGNED_IN", requestId)
```

### Library.Managing.SetPermissions:set

Authored path: `Library.Managing.SetPermissions`.
- Covered by [Library](../design/compositions/Library.md), line 88.
- Covered by [Library](../design/compositions/Library.md), line 95.

```reaction
when RequestBoundary.request (canAdd, canRemove, member, path: "/playlists/set-permissions", playlist, requestId, session)
where
  Sessioning._active (session) has (subject: user)
then
  PlaylistSharing.setPermissions (canAdd, canRemove, member, owner: user, playlist)
```

### Library.Managing.SetPermissions:set#2

Authored path: `Library.Managing.SetPermissions`.
- Covered by [Library](../design/compositions/Library.md), line 88.
- Covered by [Library](../design/compositions/Library.md), line 95.

```reaction
when PlaylistSharing.setPermissions (canAdd, canRemove, member, owner: user, playlist), asked by Library.Managing.SetPermissions:set
where
  earlier, RequestBoundary.request (canAdd, canRemove, member, path: "/playlists/set-permissions", playlist, requestId, session)
then
  RequestBoundary.respond (canAdd, canRemove, member, requestId)
```

### Library.Managing.SetPermissions:signed-out

Authored path: `Library.Managing.SetPermissions`.
- Covered by [Library](../design/compositions/Library.md), line 88.
- Covered by [Library](../design/compositions/Library.md), line 95.

```reaction
when RequestBoundary.request (canAdd, canRemove, member, path: "/playlists/set-permissions", playlist, requestId, session)
where
  no Sessioning._active (session)
then
  RequestBoundary.respond (error: "NOT_SIGNED_IN", requestId)
```

### Library.Reading.ListPlaylists:list

Authored path: `Library.Reading.ListPlaylists`.
- Covered by [Library](../design/compositions/Library.md), line 11.
- Covered by [Library](../design/compositions/Library.md), line 21.

```reaction
when RequestBoundary.request (path: "/playlists/list", requestId, session)
where
  Sessioning._active (session) has (subject: user)
then
  RequestBoundary.respond (playlists: former "the playlists (user) belongs to" with (user), requestId)
```

### Library.Reading.ListPlaylists:signed-out

Authored path: `Library.Reading.ListPlaylists`.
- Covered by [Library](../design/compositions/Library.md), line 11.
- Covered by [Library](../design/compositions/Library.md), line 21.

```reaction
when RequestBoundary.request (path: "/playlists/list", requestId, session)
where
  no Sessioning._active (session)
then
  RequestBoundary.respond (error: "NOT_SIGNED_IN", requestId)
```

### Library.Reading.ViewPlaylist:shown

Authored path: `Library.Reading.ViewPlaylist`.
- Covered by [Library](../design/compositions/Library.md), line 13.
- Covered by [Library](../design/compositions/Library.md), line 22.

```reaction
when RequestBoundary.request (path: "/playlists/view", playlist, requestId, session)
where
  Sessioning._active (session) has (subject: user)
  PlaylistSharing._canView (playlist, user) has (allowed: true)
then
  RequestBoundary.respond (page: former "the page for (playlist) as (user) sees it" with (playlist, user), requestId)
```

### Library.Reading.ViewPlaylist:signed-out

Authored path: `Library.Reading.ViewPlaylist`.
- Covered by [Library](../design/compositions/Library.md), line 13.
- Covered by [Library](../design/compositions/Library.md), line 22.

```reaction
when RequestBoundary.request (path: "/playlists/view", playlist, requestId, session)
where
  no Sessioning._active (session)
then
  RequestBoundary.respond (error: "NOT_SIGNED_IN", requestId)
```

### Library.Reading.ViewPlaylist:unavailable

Authored path: `Library.Reading.ViewPlaylist`.
- Covered by [Library](../design/compositions/Library.md), line 13.
- Covered by [Library](../design/compositions/Library.md), line 22.

```reaction
when RequestBoundary.request (path: "/playlists/view", playlist, requestId, session)
where
  Sessioning._active (session) has (subject: user)
  PlaylistSharing._canView (playlist, user) has (allowed: false)
then
  RequestBoundary.respond (error: "PLAYLIST_UNAVAILABLE", requestId)
```

### Library.Sharing.AcceptInvite:accept

Authored path: `Library.Sharing.AcceptInvite`.
- Covered by [Library](../design/compositions/Library.md), line 77.
- Covered by [Library](../design/compositions/Library.md), line 82.

```reaction
when RequestBoundary.request (invite, path: "/invites/accept", requestId, session)
where
  Sessioning._active (session) has (subject: user)
then
  PlaylistSharing.accept (invite, user)
```

### Library.Sharing.AcceptInvite:accept#2

Authored path: `Library.Sharing.AcceptInvite`.
- Covered by [Library](../design/compositions/Library.md), line 77.
- Covered by [Library](../design/compositions/Library.md), line 82.

```reaction
when PlaylistSharing.accept (invite, user, result.invite: accepted), asked by Library.Sharing.AcceptInvite:accept
where
  earlier, RequestBoundary.request (invite, path: "/invites/accept", requestId, session)
then
  RequestBoundary.respond (invite: accepted, requestId)
```

### Library.Sharing.AcceptInvite:signed-out

Authored path: `Library.Sharing.AcceptInvite`.
- Covered by [Library](../design/compositions/Library.md), line 77.
- Covered by [Library](../design/compositions/Library.md), line 82.

```reaction
when RequestBoundary.request (invite, path: "/invites/accept", requestId, session)
where
  no Sessioning._active (session)
then
  RequestBoundary.respond (error: "NOT_SIGNED_IN", requestId)
```

### Library.Sharing.DeclineInvite:decline

Authored path: `Library.Sharing.DeclineInvite`.
- Covered by [Library](../design/compositions/Library.md), line 77.
- Covered by [Library](../design/compositions/Library.md), line 83.

```reaction
when RequestBoundary.request (invite, path: "/invites/decline", requestId, session)
where
  Sessioning._active (session) has (subject: user)
then
  PlaylistSharing.decline (invite, user)
```

### Library.Sharing.DeclineInvite:decline#2

Authored path: `Library.Sharing.DeclineInvite`.
- Covered by [Library](../design/compositions/Library.md), line 77.
- Covered by [Library](../design/compositions/Library.md), line 83.

```reaction
when PlaylistSharing.decline (invite, user, result.invite: declined), asked by Library.Sharing.DeclineInvite:decline
where
  earlier, RequestBoundary.request (invite, path: "/invites/decline", requestId, session)
then
  RequestBoundary.respond (invite: declined, requestId)
```

### Library.Sharing.DeclineInvite:signed-out

Authored path: `Library.Sharing.DeclineInvite`.
- Covered by [Library](../design/compositions/Library.md), line 77.
- Covered by [Library](../design/compositions/Library.md), line 83.

```reaction
when RequestBoundary.request (invite, path: "/invites/decline", requestId, session)
where
  no Sessioning._active (session)
then
  RequestBoundary.respond (error: "NOT_SIGNED_IN", requestId)
```

### Library.Sharing.InviteMember:invite

Authored path: `Library.Sharing.InviteMember`.
- Covered by [Library](../design/compositions/Library.md), line 75.
- Covered by [Library](../design/compositions/Library.md), line 81.

```reaction
when RequestBoundary.request (canAdd, canRemove, invitee, path: "/playlists/invite", playlist, requestId, session)
where
  Sessioning._active (session) has (subject: user)
  Authenticating._registered (username: invitee) has (registered: true)
then
  PlaylistSharing.invite (canAdd, canRemove, invitee, inviter: user, playlist)
```

### Library.Sharing.InviteMember:invite#2

Authored path: `Library.Sharing.InviteMember`.
- Covered by [Library](../design/compositions/Library.md), line 75.
- Covered by [Library](../design/compositions/Library.md), line 81.

```reaction
when PlaylistSharing.invite (canAdd, canRemove, invitee, inviter: user, playlist, invite), asked by Library.Sharing.InviteMember:invite
where
  earlier, RequestBoundary.request (canAdd, canRemove, invitee, path: "/playlists/invite", playlist, requestId, session)
then
  RequestBoundary.respond (invite, requestId)
```

### Library.Sharing.InviteMember:signed-out

Authored path: `Library.Sharing.InviteMember`.
- Covered by [Library](../design/compositions/Library.md), line 75.
- Covered by [Library](../design/compositions/Library.md), line 81.

```reaction
when RequestBoundary.request (canAdd, canRemove, invitee, path: "/playlists/invite", playlist, requestId, session)
where
  no Sessioning._active (session)
then
  RequestBoundary.respond (error: "NOT_SIGNED_IN", requestId)
```

### Library.Sharing.InviteMember:unknown

Authored path: `Library.Sharing.InviteMember`.
- Covered by [Library](../design/compositions/Library.md), line 75.
- Covered by [Library](../design/compositions/Library.md), line 81.

```reaction
when RequestBoundary.request (canAdd, canRemove, invitee, path: "/playlists/invite", playlist, requestId, session)
where
  Sessioning._active (session)
  Authenticating._registered (username: invitee) has (registered: false)
then
  RequestBoundary.respond (error: "NO_SUCH_USER", requestId)
```

### Library.Sharing.ListInvites:list

Authored path: `Library.Sharing.ListInvites`.
- Covered by [Library](../design/compositions/Library.md), line 73.
- Covered by [Library](../design/compositions/Library.md), line 80.

```reaction
when RequestBoundary.request (path: "/invites/list", requestId, session)
where
  Sessioning._active (session) has (subject: user)
then
  RequestBoundary.respond (invites: former "the invitations waiting for (user)" with (user), requestId)
```

### Library.Sharing.ListInvites:signed-out

Authored path: `Library.Sharing.ListInvites`.
- Covered by [Library](../design/compositions/Library.md), line 73.
- Covered by [Library](../design/compositions/Library.md), line 80.

```reaction
when RequestBoundary.request (path: "/invites/list", requestId, session)
where
  no Sessioning._active (session)
then
  RequestBoundary.respond (error: "NOT_SIGNED_IN", requestId)
```

### Library.Songs.AddLink

Authored path: `Library.Songs.AddLink`.
- Covered by [Library](../design/compositions/Library.md), line 5.
- Covered by [Library](../design/compositions/Library.md), line 51.
- Covered by [Library](../design/compositions/Library.md), line 64.

```reaction
when RequestBoundary.request (link, path: "/playlists/add-link", playlist, requestId, session)
where
  Sessioning._active (session) has (subject: adder)
  PlaylistSharing._canAdd (playlist, user: adder) has (allowed: true)
then
  SongRegistering.register (link)
```

### Library.Songs.AddLink#2

Authored path: `Library.Songs.AddLink`.
- Covered by [Library](../design/compositions/Library.md), line 5.
- Covered by [Library](../design/compositions/Library.md), line 51.
- Covered by [Library](../design/compositions/Library.md), line 64.

```reaction
when SongRegistering.register (link, song: id), asked by Library.Songs.AddLink
at the flow's settlement frontier
where
  SongRegistering._record (id) has (song)
  earlier, RequestBoundary.request (link, path: "/playlists/add-link", playlist, requestId, session)
  Sessioning._active (session) has (subject: user)
then
  Playlisting.addSong (playlist, song, user)
```

### Library.Songs.AddLink#3

Authored path: `Library.Songs.AddLink`.
- Covered by [Library](../design/compositions/Library.md), line 5.
- Covered by [Library](../design/compositions/Library.md), line 51.
- Covered by [Library](../design/compositions/Library.md), line 64.

```reaction
when Playlisting.addSong (playlist, song, user), asked by Library.Songs.AddLink#2
where
  earlier, SongRegistering.register (link, song: id), asked by Library.Songs.AddLink
  earlier, RequestBoundary.request (link, path: "/playlists/add-link", playlist, requestId, session)
then
  RequestBoundary.respond (requestId, song: id)
```

### Library.Songs.AddLinkDenied

Authored path: `Library.Songs.AddLinkDenied`.
- Covered by [Library](../design/compositions/Library.md), line 51.
- Covered by [Library](../design/compositions/Library.md), line 65.

```reaction
when RequestBoundary.request (link, path: "/playlists/add-link", playlist, requestId, session)
where
  Sessioning._active (session) has (subject: user)
  PlaylistSharing._canAdd (playlist, user) has (allowed: false)
then
  RequestBoundary.respond (error: "CANNOT_ADD", requestId)
```

### Library.Songs.AddLinkSignedOut

Authored path: `Library.Songs.AddLinkSignedOut`.
- Covered by [Library](../design/compositions/Library.md), line 51.
- Covered by [Library](../design/compositions/Library.md), line 66.

```reaction
when RequestBoundary.request (link, path: "/playlists/add-link", playlist, requestId, session)
where
  no Sessioning._active (session)
then
  RequestBoundary.respond (error: "NOT_SIGNED_IN", requestId)
```

### Library.Songs.AddPlatformLink:add

Authored path: `Library.Songs.AddPlatformLink`.
- Covered by [Library](../design/compositions/Library.md), line 53.
- Covered by [Library](../design/compositions/Library.md), line 67.

```reaction
when RequestBoundary.request (id, link, path: "/songs/add-link", playlist, requestId, session)
where
  Sessioning._active (session) has (subject: user)
  PlaylistSharing._canAdd (playlist, user) has (allowed: true)
  Playlisting._getStoredSong (id, playlist)
then
  SongRegistering.addLink (link, song: id)
```

### Library.Songs.AddPlatformLink:add#2

Authored path: `Library.Songs.AddPlatformLink`.
- Covered by [Library](../design/compositions/Library.md), line 53.
- Covered by [Library](../design/compositions/Library.md), line 67.

```reaction
when SongRegistering.addLink (link, song: id, result.song: owner), asked by Library.Songs.AddPlatformLink:add
where
  earlier, RequestBoundary.request (id, link, path: "/songs/add-link", playlist, requestId, session)
then
  RequestBoundary.respond (requestId, song: owner)
```

### Library.Songs.AddPlatformLink:denied

Authored path: `Library.Songs.AddPlatformLink`.
- Covered by [Library](../design/compositions/Library.md), line 53.
- Covered by [Library](../design/compositions/Library.md), line 67.

```reaction
when RequestBoundary.request (id, link, path: "/songs/add-link", playlist, requestId, session)
where
  Sessioning._active (session) has (subject: user)
  PlaylistSharing._canAdd (playlist, user) has (allowed: false)
then
  RequestBoundary.respond (error: "CANNOT_ADD", requestId)
```

### Library.Songs.AddPlatformLink:missing

Authored path: `Library.Songs.AddPlatformLink`.
- Covered by [Library](../design/compositions/Library.md), line 53.
- Covered by [Library](../design/compositions/Library.md), line 67.

```reaction
when RequestBoundary.request (id, link, path: "/songs/add-link", playlist, requestId, session)
where
  Sessioning._active (session) has (subject: user)
  PlaylistSharing._canAdd (playlist, user) has (allowed: true)
  no Playlisting._getStoredSong (id, playlist)
then
  RequestBoundary.respond (error: "SONG_MISSING", requestId)
```

### Library.Songs.AddPlatformLink:signed-out

Authored path: `Library.Songs.AddPlatformLink`.
- Covered by [Library](../design/compositions/Library.md), line 53.
- Covered by [Library](../design/compositions/Library.md), line 67.

```reaction
when RequestBoundary.request (id, link, path: "/songs/add-link", playlist, requestId, session)
where
  no Sessioning._active (session)
then
  RequestBoundary.respond (error: "NOT_SIGNED_IN", requestId)
```

### Library.Songs.AddSong:add

Authored path: `Library.Songs.AddSong`.
- Covered by [Library](../design/compositions/Library.md), line 49.
- Covered by [Library](../design/compositions/Library.md), line 63.

```reaction
when RequestBoundary.request (id, path: "/playlists/add-song", playlist, requestId, session)
where
  Sessioning._active (session) has (subject: user)
  PlaylistSharing._canAdd (playlist, user) has (allowed: true)
  SongRegistering._record (id) has (song)
then
  Playlisting.addSong (playlist, song, user)
```

### Library.Songs.AddSong:add#2

Authored path: `Library.Songs.AddSong`.
- Covered by [Library](../design/compositions/Library.md), line 49.
- Covered by [Library](../design/compositions/Library.md), line 63.

```reaction
when Playlisting.addSong (playlist, song, user), asked by Library.Songs.AddSong:add
where
  earlier, RequestBoundary.request (id, path: "/playlists/add-song", playlist, requestId, session)
then
  RequestBoundary.respond (added: true, requestId)
```

### Library.Songs.AddSong:denied

Authored path: `Library.Songs.AddSong`.
- Covered by [Library](../design/compositions/Library.md), line 49.
- Covered by [Library](../design/compositions/Library.md), line 63.

```reaction
when RequestBoundary.request (id, path: "/playlists/add-song", playlist, requestId, session)
where
  Sessioning._active (session) has (subject: user)
  PlaylistSharing._canAdd (playlist, user) has (allowed: false)
then
  RequestBoundary.respond (error: "CANNOT_ADD", requestId)
```

### Library.Songs.AddSong:missing

Authored path: `Library.Songs.AddSong`.
- Covered by [Library](../design/compositions/Library.md), line 49.
- Covered by [Library](../design/compositions/Library.md), line 63.

```reaction
when RequestBoundary.request (id, path: "/playlists/add-song", playlist, requestId, session)
where
  Sessioning._active (session) has (subject: user)
  PlaylistSharing._canAdd (playlist, user) has (allowed: true)
  no SongRegistering._record (id)
then
  RequestBoundary.respond (error: "SONG_MISSING", requestId)
```

### Library.Songs.AddSong:signed-out

Authored path: `Library.Songs.AddSong`.
- Covered by [Library](../design/compositions/Library.md), line 49.
- Covered by [Library](../design/compositions/Library.md), line 63.

```reaction
when RequestBoundary.request (id, path: "/playlists/add-song", playlist, requestId, session)
where
  no Sessioning._active (session)
then
  RequestBoundary.respond (error: "NOT_SIGNED_IN", requestId)
```

### Library.Songs.PreviewLink

Authored path: `Library.Songs.PreviewLink`.
- Covered by [Library](../design/compositions/Library.md), line 40.
- Covered by [Library](../design/compositions/Library.md), line 60.

```reaction
when RequestBoundary.request (link, path: "/songs/preview", requestId, session)
where
  Sessioning._active (session)
then
  CatalogSearching.lookup (link)
```

### Library.Songs.PreviewLink#2

Authored path: `Library.Songs.PreviewLink`.
- Covered by [Library](../design/compositions/Library.md), line 40.
- Covered by [Library](../design/compositions/Library.md), line 60.

```reaction
when CatalogSearching.lookup (link, lookup), asked by Library.Songs.PreviewLink
where
  CatalogSearching._lookup (lookup) has (artist, duration, platform, title)
  other is otherPlatform (platform)
then
  Matching.find (artist, duration, platform: other, title)
```

### Library.Songs.PreviewLink#3

Authored path: `Library.Songs.PreviewLink`.
- Covered by [Library](../design/compositions/Library.md), line 40.
- Covered by [Library](../design/compositions/Library.md), line 60.

```reaction
when Matching.find (artist, duration, platform: other, title, match), asked by Library.Songs.PreviewLink#2
where
  earlier, CatalogSearching.lookup (link, lookup), asked by Library.Songs.PreviewLink
  earlier, RequestBoundary.request (link, path: "/songs/preview", requestId, session)
then
  RequestBoundary.respond (counterpart: former "the link (match) chose" with (match), requestId, song: former "the song (lookup) found" with (lookup))
```

### Library.Songs.PreviewLinkSignedOut

Authored path: `Library.Songs.PreviewLinkSignedOut`.
- Covered by [Library](../design/compositions/Library.md), line 40.
- Covered by [Library](../design/compositions/Library.md), line 61.

```reaction
when RequestBoundary.request (link, path: "/songs/preview", requestId, session)
where
  no Sessioning._active (session)
then
  RequestBoundary.respond (error: "NOT_SIGNED_IN", requestId)
```

### Library.Songs.RejectMatch:reject

Authored path: `Library.Songs.RejectMatch`.
- Covered by [Library](../design/compositions/Library.md), line 42.
- Covered by [Library](../design/compositions/Library.md), line 62.

```reaction
when RequestBoundary.request (match, path: "/songs/reject-match", requestId, session, songId)
where
  Sessioning._active (session)
then
  Matching.reject (match, songId)
```

### Library.Songs.RejectMatch:reject#2

Authored path: `Library.Songs.RejectMatch`.
- Covered by [Library](../design/compositions/Library.md), line 42.
- Covered by [Library](../design/compositions/Library.md), line 62.

```reaction
when Matching.reject (match, songId), asked by Library.Songs.RejectMatch:reject
where
  earlier, RequestBoundary.request (match, path: "/songs/reject-match", requestId, session, songId)
then
  RequestBoundary.respond (counterpart: former "the link (match) chose" with (match), requestId)
```

### Library.Songs.RejectMatch:signed-out

Authored path: `Library.Songs.RejectMatch`.
- Covered by [Library](../design/compositions/Library.md), line 42.
- Covered by [Library](../design/compositions/Library.md), line 62.

```reaction
when RequestBoundary.request (match, path: "/songs/reject-match", requestId, session, songId)
where
  no Sessioning._active (session)
then
  RequestBoundary.respond (error: "NOT_SIGNED_IN", requestId)
```

### Library.Songs.RemoveSong:denied

Authored path: `Library.Songs.RemoveSong`.
- Covered by [Library](../design/compositions/Library.md), line 55.
- Covered by [Library](../design/compositions/Library.md), line 68.

```reaction
when RequestBoundary.request (id, path: "/playlists/remove-song", playlist, requestId, session)
where
  Sessioning._active (session) has (subject: user)
  PlaylistSharing._canRemove (playlist, user) has (allowed: false)
then
  RequestBoundary.respond (error: "CANNOT_REMOVE", requestId)
```

### Library.Songs.RemoveSong:missing

Authored path: `Library.Songs.RemoveSong`.
- Covered by [Library](../design/compositions/Library.md), line 55.
- Covered by [Library](../design/compositions/Library.md), line 68.

```reaction
when RequestBoundary.request (id, path: "/playlists/remove-song", playlist, requestId, session)
where
  Sessioning._active (session) has (subject: user)
  PlaylistSharing._canRemove (playlist, user) has (allowed: true)
  no Playlisting._getStoredSong (id, playlist)
then
  RequestBoundary.respond (error: "SONG_MISSING", requestId)
```

### Library.Songs.RemoveSong:remove

Authored path: `Library.Songs.RemoveSong`.
- Covered by [Library](../design/compositions/Library.md), line 55.
- Covered by [Library](../design/compositions/Library.md), line 68.

```reaction
when RequestBoundary.request (id, path: "/playlists/remove-song", playlist, requestId, session)
where
  Sessioning._active (session) has (subject: user)
  PlaylistSharing._canRemove (playlist, user) has (allowed: true)
  Playlisting._getStoredSong (id, playlist) has (song)
then
  Playlisting.removeSong (playlist, song)
```

### Library.Songs.RemoveSong:remove#2

Authored path: `Library.Songs.RemoveSong`.
- Covered by [Library](../design/compositions/Library.md), line 55.
- Covered by [Library](../design/compositions/Library.md), line 68.

```reaction
when Playlisting.removeSong (playlist, song), asked by Library.Songs.RemoveSong:remove
where
  earlier, RequestBoundary.request (id, path: "/playlists/remove-song", playlist, requestId, session)
then
  RequestBoundary.respond (removed: true, requestId)
```

### Library.Songs.RemoveSong:signed-out

Authored path: `Library.Songs.RemoveSong`.
- Covered by [Library](../design/compositions/Library.md), line 55.
- Covered by [Library](../design/compositions/Library.md), line 68.

```reaction
when RequestBoundary.request (id, path: "/playlists/remove-song", playlist, requestId, session)
where
  no Sessioning._active (session)
then
  RequestBoundary.respond (error: "NOT_SIGNED_IN", requestId)
```

### Library.Songs.SearchSongs:search

Authored path: `Library.Songs.SearchSongs`.
- Covered by [Library](../design/compositions/Library.md), line 36.
- Covered by [Library](../design/compositions/Library.md), line 58.

```reaction
when RequestBoundary.request (path: "/songs/search", requestId, session, text)
where
  Sessioning._active (session)
then
  RequestBoundary.respond (requestId, songs: former "the registered songs matching (text)" with (text))
```

### Library.Songs.SearchSongs:signed-out

Authored path: `Library.Songs.SearchSongs`.
- Covered by [Library](../design/compositions/Library.md), line 36.
- Covered by [Library](../design/compositions/Library.md), line 58.

```reaction
when RequestBoundary.request (path: "/songs/search", requestId, session, text)
where
  no Sessioning._active (session)
then
  RequestBoundary.respond (error: "NOT_SIGNED_IN", requestId)
```

### Library.Songs.SearchSpotify:search

Authored path: `Library.Songs.SearchSpotify`.
- Covered by [Library](../design/compositions/Library.md), line 38.
- Covered by [Library](../design/compositions/Library.md), line 59.

```reaction
when RequestBoundary.request (path: "/songs/search-spotify", requestId, session, text)
where
  Sessioning._active (session)
then
  CatalogSearching.search (text)
```

### Library.Songs.SearchSpotify:search#2

Authored path: `Library.Songs.SearchSpotify`.
- Covered by [Library](../design/compositions/Library.md), line 38.
- Covered by [Library](../design/compositions/Library.md), line 59.

```reaction
when CatalogSearching.search (text, search), asked by Library.Songs.SearchSpotify:search
where
  earlier, RequestBoundary.request (path: "/songs/search-spotify", requestId, session, text)
then
  RequestBoundary.respond (requestId, tracks: former "the Spotify tracks (search) found" with (search))
```

### Library.Songs.SearchSpotify:signed-out

Authored path: `Library.Songs.SearchSpotify`.
- Covered by [Library](../design/compositions/Library.md), line 38.
- Covered by [Library](../design/compositions/Library.md), line 59.

```reaction
when RequestBoundary.request (path: "/songs/search-spotify", requestId, session, text)
where
  no Sessioning._active (session)
then
  RequestBoundary.respond (error: "NOT_SIGNED_IN", requestId)
```

### Sessions.CurrentAccount.CurrentUser:active

Authored path: `Sessions.CurrentAccount.CurrentUser`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 12.
- Covered by [Sessions](../design/compositions/Sessions.md), line 15.

```reaction
when RequestBoundary.request (path: "/auth/current", requestId, session)
where
  Sessioning._active (session) has (subject: user)
then
  RequestBoundary.respond (account: user, requestId)
```

### Sessions.CurrentAccount.CurrentUser:inactive

Authored path: `Sessions.CurrentAccount.CurrentUser`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 12.
- Covered by [Sessions](../design/compositions/Sessions.md), line 15.

```reaction
when RequestBoundary.request (path: "/auth/current", requestId, session)
where
  no Sessioning._active (session)
then
  RequestBoundary.respond (error: "NOT_SIGNED_IN", requestId)
```

### Sessions.EnteringApplication.Register

Authored path: `Sessions.EnteringApplication.Register`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 5.
- Covered by [Sessions](../design/compositions/Sessions.md), line 8.

```reaction
when RequestBoundary.request (password, path: "/auth/register", requestId, username)
then
  Authenticating.register (password, username)
```

### Sessions.EnteringApplication.Register#2

Authored path: `Sessions.EnteringApplication.Register`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 5.
- Covered by [Sessions](../design/compositions/Sessions.md), line 8.

```reaction
when Authenticating.register (password, username, account), asked by Sessions.EnteringApplication.Register
then
  Sessioning.start (subject: account)
```

### Sessions.EnteringApplication.Register#3

Authored path: `Sessions.EnteringApplication.Register`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 5.
- Covered by [Sessions](../design/compositions/Sessions.md), line 8.

```reaction
when Sessioning.start (subject: account, expiresAt, session), asked by Sessions.EnteringApplication.Register#2
where
  earlier, RequestBoundary.request (password, path: "/auth/register", requestId, username)
then
  RequestBoundary.respond (account, expiresAt, requestId, session)
```

### Sessions.EnteringApplication.SignIn

Authored path: `Sessions.EnteringApplication.SignIn`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 5.
- Covered by [Sessions](../design/compositions/Sessions.md), line 9.

```reaction
when RequestBoundary.request (password, path: "/auth/sign-in", requestId, username)
then
  Authenticating.authenticate (password, username)
```

### Sessions.EnteringApplication.SignIn#2

Authored path: `Sessions.EnteringApplication.SignIn`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 5.
- Covered by [Sessions](../design/compositions/Sessions.md), line 9.

```reaction
when Authenticating.authenticate (password, username, account), asked by Sessions.EnteringApplication.SignIn
then
  Sessioning.start (subject: account)
```

### Sessions.EnteringApplication.SignIn#3

Authored path: `Sessions.EnteringApplication.SignIn`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 5.
- Covered by [Sessions](../design/compositions/Sessions.md), line 9.

```reaction
when Sessioning.start (subject: account, expiresAt, session), asked by Sessions.EnteringApplication.SignIn#2
where
  earlier, RequestBoundary.request (password, path: "/auth/sign-in", requestId, username)
then
  RequestBoundary.respond (account, expiresAt, requestId, session)
```

### Sessions.LeavingApplication.SignOut

Authored path: `Sessions.LeavingApplication.SignOut`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 18.
- Covered by [Sessions](../design/compositions/Sessions.md), line 21.

```reaction
when RequestBoundary.request (path: "/auth/sign-out", requestId, session)
then
  Sessioning.end (session)
```

### Sessions.LeavingApplication.SignOut#2

Authored path: `Sessions.LeavingApplication.SignOut`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 18.
- Covered by [Sessions](../design/compositions/Sessions.md), line 21.

```reaction
when Sessioning.end (session, ended), asked by Sessions.LeavingApplication.SignOut
where
  earlier, RequestBoundary.request (path: "/auth/sign-out", requestId, session)
then
  RequestBoundary.respond (requestId, signedOut: ended)
```

### SharingPlaylists.EndSharing

Authored path: `SharingPlaylists.EndSharing`.
- Covered by [SharingPlaylists](../design/compositions/SharingPlaylists.md), line 5.

```reaction
when Playlisting.delete (owner, playlist)
then
  PlaylistSharing.stopSharing (owner, playlist)
```

### SharingPlaylists.FollowNewOwner

Authored path: `SharingPlaylists.FollowNewOwner`.
- Covered by [SharingPlaylists](../design/compositions/SharingPlaylists.md), line 5.

```reaction
when PlaylistSharing.transfer (newOwner, owner, playlist)
then
  Playlisting.transfer (newOwner, owner, playlist)
```

### SharingPlaylists.InitializeSharing

Authored path: `SharingPlaylists.InitializeSharing`.
- Covered by [SharingPlaylists](../design/compositions/SharingPlaylists.md), line 5.

```reaction
when Playlisting.create (owner, playlist)
then
  PlaylistSharing.startSharing (owner, playlist)
```

### Transposing.FindSpotifyLink

Authored path: `Transposing.FindSpotifyLink`.
- Covered by [Transposing](../design/compositions/Transposing.md), line 5.

```reaction
when SongRegistering.register (song)
where
  SongRegistering._details (song) has (artist, platform: "YOUTUBE", title)
  whether SongRegistering._details (song) has (duration)
  no SongRegistering._link (platform: "SPOTIFY", song)
then
  Matching.find (artist, duration, platform: "SPOTIFY", title)
```

### Transposing.FindSpotifyLink#2

Authored path: `Transposing.FindSpotifyLink`.
- Covered by [Transposing](../design/compositions/Transposing.md), line 5.

```reaction
when Matching.find (artist, duration, platform: "SPOTIFY", title, match), asked by Transposing.FindSpotifyLink
where
  Matching._url (match) has (url)
  earlier, SongRegistering.register (song)
  SongRegistering._details (song) has (artist, platform: "YOUTUBE", title)
then
  SongRegistering.addLink (link: url, song)
```

### Transposing.FindYoutubeLink

Authored path: `Transposing.FindYoutubeLink`.
- Covered by [Transposing](../design/compositions/Transposing.md), line 5.

```reaction
when SongRegistering.register (song)
where
  SongRegistering._details (song) has (artist, platform: "SPOTIFY", title)
  whether SongRegistering._details (song) has (duration)
  no SongRegistering._link (platform: "YOUTUBE", song)
then
  Matching.find (artist, duration, platform: "YOUTUBE", title)
```

### Transposing.FindYoutubeLink#2

Authored path: `Transposing.FindYoutubeLink`.
- Covered by [Transposing](../design/compositions/Transposing.md), line 5.

```reaction
when Matching.find (artist, duration, platform: "YOUTUBE", title, match), asked by Transposing.FindYoutubeLink
where
  Matching._url (match) has (url)
  earlier, SongRegistering.register (song)
  SongRegistering._details (song) has (artist, platform: "SPOTIFY", title)
then
  SongRegistering.addLink (link: url, song)
```

## Endpoint input contracts

Before recording an action ask, the boundary rejects a body that is not an
object or lacks a required key. The response uses `INVALID_INPUT` and names
the path or missing key. A declared default fills an absent key. Endpoints
not listed here have no explicit input contract.

- `/auth/current` — requires `session`
- `/auth/register` — requires `username`, `password`
- `/auth/sign-in` — requires `username`, `password`
- `/auth/sign-out` — requires `session`
- `/invites/accept` — requires `session`, `invite`
- `/invites/decline` — requires `session`, `invite`
- `/invites/list` — requires `session`
- `/playlists/add-link` — requires `session`, `playlist`, `link`
- `/playlists/add-song` — requires `session`, `playlist`, `id`
- `/playlists/create` — requires `session`, `title`
- `/playlists/delete` — requires `session`, `playlist`
- `/playlists/hand-over` — requires `session`, `playlist`, `newOwner`
- `/playlists/invite` — requires `session`, `playlist`, `invitee`, `canAdd`, `canRemove`
- `/playlists/leave` — requires `session`, `playlist`
- `/playlists/list` — requires `session`
- `/playlists/remove-member` — requires `session`, `playlist`, `member`
- `/playlists/remove-song` — requires `session`, `playlist`, `id`
- `/playlists/set-permissions` — requires `session`, `playlist`, `member`, `canAdd`, `canRemove`
- `/playlists/view` — requires `session`, `playlist`
- `/songs/add-link` — requires `session`, `playlist`, `id`, `link`
- `/songs/preview` — requires `session`, `link`
- `/songs/reject-match` — requires `session`, `match`, `songId`
- `/songs/search` — requires `session`, `text`
- `/songs/search-spotify` — requires `session`, `text`
