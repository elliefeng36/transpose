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

[Searching](reaction:Library.Songs.SearchSongs) answers with [the registered songs whose title or artist contains the text](former:Library.Songs.SongSearch), so a song someone already brought in can be added without its link. Each song comes as its whole record, with its links on both platforms, so the browser can show its cover and play it before adding it.

[Searching Spotify](reaction:Library.Songs.SearchSpotify) finds songs nobody has brought in yet. It asks CatalogSearching, which searches Spotify's catalog and keeps the results for a day, and answers with [the tracks the search found](former:Library.Songs.SpotifyResults), best first, each with its title, artist, album, length, album cover, and link. Adding one is the same as pasting its link, so it goes through adding a pasted link below, and SongRegistering decides whether it is a new song or one that is already registered. Search stays separate from the search of registered songs, so those answer at once while Spotify's results load.

[Previewing a link](reaction:Library.Songs.PreviewLink) lets someone check a song from Spotify's search or a pasted link before adding it. CatalogSearching looks the link up without registering it, so a song that is checked and not added leaves nothing behind in SongRegistering. Matching then looks for the song on [the other platform](computation:otherPlatform) by its title, artist, and length, and the answer is [the song the lookup found](former:Library.Songs.LookedUp), with its title, artist, length (0 when the platform didn't report one), and link, and [the counterpart Matching chose](former:Library.Songs.Counterpart), or none. A link that isn't a song refuses BAD_LINK, and [without a live session](reaction:Library.Songs.PreviewLinkSignedOut) previewing answers NOT_SIGNED_IN. Adding the song afterwards registers its link, and the Transposing reactions ask Matching the same question, with the length from the same platform lookup. Matching remembers its answers, so the song gets the counterpart that was shown.

[Rejecting a match](reaction:Library.Songs.RejectMatch) is for a counterpart that turns out to be a different song. Matching moves on to the next candidate its search found, without searching again, and the answer is the new counterpart, or none when every candidate has been rejected. Because the reactions read the same match, a song added after a rejection gets the corrected counterpart, or none.

```computations
otherPlatform(platform: Platform) : Platform
  The platform a song from platform is looked for on: YouTube for a Spotify song, and Spotify for a YouTube song.
```

[Adding a registered song](reaction:Library.Songs.AddSong) requires PlaylistSharing's add permission (CANNOT_ADD otherwise) and a song that is still registered (SONG_MISSING otherwise). The song is recorded as added by the account.

[Adding a pasted link](reaction:Library.Songs.AddLink) registers the link with SongRegistering and adds the song it names. Registering may start the Transposing reactions, which look the song up on the other platform; the song is added after they finish, so the playlist's copy of the song already has both platforms' links. A link that isn't a song refuses BAD_LINK and adds nothing. [Without add permission](reaction:Library.Songs.AddLinkDenied) the link answers CANNOT_ADD before anything is registered, and [without a live session](reaction:Library.Songs.AddLinkSignedOut) it answers NOT_SIGNED_IN.

[Adding a link to a song by hand](reaction:Library.Songs.AddPlatformLink) is for a song the automatic search couldn't find on the other platform, such as a cover released under another name. It requires add permission on a playlist that has the song (CANNOT_ADD or SONG_MISSING otherwise), and SongRegistering's addLink decides the rest: a link already on another song changes nothing and answers with that song, so the caller can tell the link wasn't added.

[Removing a song](reaction:Library.Songs.RemoveSong) requires PlaylistSharing's remove permission (CANNOT_REMOVE otherwise) and a song that is in the playlist (SONG_MISSING otherwise).

```endpoints
Library.Songs.SearchSongs at /songs/search
Library.Songs.SearchSpotify at /songs/search-spotify
Library.Songs.PreviewLink at /songs/preview
Library.Songs.PreviewLinkSignedOut at /songs/preview
Library.Songs.RejectMatch at /songs/reject-match
Library.Songs.AddSong at /playlists/add-song
Library.Songs.AddLink at /playlists/add-link
Library.Songs.AddLinkDenied at /playlists/add-link
Library.Songs.AddLinkSignedOut at /playlists/add-link
Library.Songs.AddPlatformLink at /songs/add-link
Library.Songs.RemoveSong at /playlists/remove-song
```

## Sharing

[Listing invitations](reaction:Library.Sharing.ListInvites) answers with [each invitation waiting for the account](former:Library.Sharing.Invitations): the playlist's title, who invited them, whether they would be able to add and remove songs, the owner, and the current members with their permissions, so the invitee can see who they would be joining.

[Inviting someone](reaction:Library.Sharing.InviteMember) names them by username and says whether they may add songs and whether they may remove them, so an owner can invite someone who can only listen. A username with no account answers NO_SUCH_USER. Otherwise PlaylistSharing decides: the owner and members may invite, but not someone who is already on the playlist or already invited, and a member can't give a permission they don't have.

[Accepting](reaction:Library.Sharing.AcceptInvite) makes the account a member with the permissions the invitation gave, and the playlist joins their list. [Declining](reaction:Library.Sharing.DeclineInvite) removes the invitation. Either works only for the invitee.

```endpoints
Library.Sharing.ListInvites at /invites/list
Library.Sharing.InviteMember at /playlists/invite
Library.Sharing.AcceptInvite at /invites/accept
Library.Sharing.DeclineInvite at /invites/decline
```

## Managing

The owner can [change what a member may do](reaction:Library.Managing.SetPermissions) or [remove a member](reaction:Library.Managing.RemoveMember); PlaylistSharing refuses anyone else with SHARING_DENIED. A removed member's playlist leaves their list.

A member can [leave a playlist](reaction:Library.Managing.LeavePlaylist), which takes it off their list and leaves it for everyone else. The owner can't leave that way, because a playlist always has an owner. Instead, the owner of a playlist that others are on [hands it to one of them](reaction:Library.Managing.HandOverPlaylist) and leaves. The new owner's membership ends, everyone else stays with the permissions they had, and the SharingPlaylists reaction makes them the playlist's owner too, so the answer waits for it. Handing it to someone who isn't a member refuses SHARING_DENIED, and [without a live session](reaction:Library.Managing.HandOverPlaylistSignedOut) it answers NOT_SIGNED_IN.

The owner of a playlist no one else is on can [delete it](reaction:Library.Managing.DeletePlaylist) for good. Its songs go, its title is free again, and the SharingPlaylists reaction ends its share along with any pending invitations; the answer waits for that. A playlist with members [answers PLAYLIST_SHARED](reaction:Library.Managing.DeletePlaylistShared) and has to be handed over instead, so no one loses a playlist they're on. Anyone but the owner [gets NOT_OWNER](reaction:Library.Managing.DeletePlaylistDenied), and [without a live session](reaction:Library.Managing.DeletePlaylistSignedOut) deleting answers NOT_SIGNED_IN. So a playlist ends only when the last person on it deletes it.

```endpoints
Library.Managing.SetPermissions at /playlists/set-permissions
Library.Managing.RemoveMember at /playlists/remove-member
Library.Managing.LeavePlaylist at /playlists/leave
Library.Managing.HandOverPlaylist at /playlists/hand-over
Library.Managing.HandOverPlaylistSignedOut at /playlists/hand-over
Library.Managing.DeletePlaylist at /playlists/delete
Library.Managing.DeletePlaylistShared at /playlists/delete
Library.Managing.DeletePlaylistDenied at /playlists/delete
Library.Managing.DeletePlaylistSignedOut at /playlists/delete
```
