# SharingPlaylists

A playlist and its share stay in step. The sharing concept manages invitations and membership independently of playlist contents, and these reactions keep the two concepts agreeing on which playlists exist and who owns them.

After a playlist is created, [initialize its share](reaction:SharingPlaylists.InitializeSharing) using its new playlist ID and the creator as the owner. After a playlist is deleted, [end its share](reaction:SharingPlaylists.EndSharing), which removes its memberships and pending invitations. After the owner hands the share to one of its members, [the playlist follows](reaction:SharingPlaylists.FollowNewOwner), so the new owner is the playlist's owner too.
