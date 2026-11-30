# Library

## Importing playlist CSVs

When a signed-in user submits a new playlist with a CSV from Exportify or YouTube Playlist to CSV, the browser translates Spotify track URIs or YouTube video URLs into song links and requests [playlist creation](reaction:Library.Creating.CreatePlaylist). For each usable track link in file order, it calls [the add-link reaction](reaction:Library.Songs.AddLink). That reaction checks the session and add permission, registers or reuses the song, waits for cross-platform matching, then adds the resulting record to the new playlist. Successful additions remain if another track cannot be registered or is a duplicate. The browser reports skipped rows and stops sending requests if the session expires.

The library is what a signed-in person works with: the playlists they belong to, the songs in them, and the invitations that bring people in. Every request resolves its session to an account first, and that account is the owner, adder, inviter, or member the request acts as. A missing or expired session answers NOT_SIGNED_IN and changes nothing.

## Reading

[Listing playlists](reaction:Library.Reading.ListPlaylists) answers with [each playlist the account owns or belongs to](former:Library.Reading.Playlists): its title, its owner, and its other members. Belonging comes from PlaylistSharing; titles and owners come from Playlisting.

[Opening a playlist](reaction:Library.Reading.ViewPlaylist) is allowed only to the owner and members, as PlaylistSharing decides; anyone else gets PLAYLIST_UNAVAILABLE. The answer is [the playlist as that account sees it](former:Library.Reading.PlaylistPage): its title and owner, whether this account may add or remove songs, each member with their permissions, and the songs in the order they were added. Playlisting keeps a copy of each song's record, so each song is read afresh from SongRegistering through [its id](computation:songIdOf); links added after the song joined the playlist therefore show up.

```computations
songIdOf(song: SongRegistering.Song) : String
  The id of a song record a playlist keeps, so the current record can be read from SongRegistering.
```

```endpoints
Library.Reading.ListPlaylists at /playlists/list
Library.Reading.ViewPlaylist at /playlists/view
```

## Creating

[Creating a playlist](reaction:Library.Creating.CreatePlaylist) makes the account its owner. The answer waits for the SharingPlaylists reaction that starts the playlist's share, so the new playlist is already in the creator's list. Without a live session, [creating answers NOT_SIGNED_IN](reaction:Library.Creating.CreatePlaylistSignedOut) instead.

```endpoints
Library.Creating.CreatePlaylist at /playlists/create
Library.Creating.CreatePlaylistSignedOut at /playlists/create
```

## Songs

[Searching](reaction:Library.Songs.SearchSongs) answers with [the registered songs whose title or artist contains the text](former:Library.Songs.SongSearch), so a song someone already brought in can be added without its link.

[Searching Spotify](reaction:Library.Songs.SearchSpotify) finds songs nobody has brought in yet. It asks CatalogSearching, which searches Spotify's catalog and keeps the results for a day, and answers with [the tracks the search found](former:Library.Songs.SpotifyResults), best first, each with its title, artist, album, length, and link. Adding one is the same as pasting its link, so it goes through adding a pasted link below, and SongRegistering decides whether it is a new song or one that is already registered. Search stays separate from the search of registered songs, so those answer at once while Spotify's results load.

[Adding a registered song](reaction:Library.Songs.AddSong) requires PlaylistSharing's add permission (CANNOT_ADD otherwise) and a song that is still registered (SONG_MISSING otherwise). The song is recorded as added by the account.

[Adding a pasted link](reaction:Library.Songs.AddLink) registers the link with SongRegistering and adds the song it names. Registering may start the Transposing reactions, which look the song up on the other platform; the song is added after they finish, so the playlist's copy of the song already has both platforms' links. A link that isn't a song refuses BAD_LINK and adds nothing. [Without add permission](reaction:Library.Songs.AddLinkDenied) the link answers CANNOT_ADD before anything is registered, and [without a live session](reaction:Library.Songs.AddLinkSignedOut) it answers NOT_SIGNED_IN.

[Adding a link to a song by hand](reaction:Library.Songs.AddPlatformLink) is for a song the automatic search couldn't find on the other platform, such as a cover released under another name. It requires add permission on a playlist that has the song (CANNOT_ADD or SONG_MISSING otherwise), and SongRegistering's addLink decides the rest: a link already on another song changes nothing and answers with that song, so the caller can tell the link wasn't added.

[Removing a song](reaction:Library.Songs.RemoveSong) requires PlaylistSharing's remove permission (CANNOT_REMOVE otherwise) and a song that is in the playlist (SONG_MISSING otherwise).

```endpoints
Library.Songs.SearchSongs at /songs/search
Library.Songs.SearchSpotify at /songs/search-spotify
Library.Songs.AddSong at /playlists/add-song
Library.Songs.AddLink at /playlists/add-link
Library.Songs.AddLinkDenied at /playlists/add-link
Library.Songs.AddLinkSignedOut at /playlists/add-link
Library.Songs.AddPlatformLink at /songs/add-link
Library.Songs.RemoveSong at /playlists/remove-song
```

## Sharing

[Listing invitations](reaction:Library.Sharing.ListInvites) answers with [each invitation waiting for the account](former:Library.Sharing.Invitations): the playlist's title, who invited them, the owner, and the current members with their permissions, so the invitee can see who they would be joining.

[Inviting someone](reaction:Library.Sharing.InviteMember) names them by username. A username with no account answers NO_SUCH_USER. Otherwise PlaylistSharing decides: the owner and members may invite, and not someone who is already on the playlist or already invited.

[Accepting](reaction:Library.Sharing.AcceptInvite) makes the account a member who can add songs, and the playlist joins their list. [Declining](reaction:Library.Sharing.DeclineInvite) removes the invitation. Either works only for the invitee.

```endpoints
Library.Sharing.ListInvites at /invites/list
Library.Sharing.InviteMember at /playlists/invite
Library.Sharing.AcceptInvite at /invites/accept
Library.Sharing.DeclineInvite at /invites/decline
```
