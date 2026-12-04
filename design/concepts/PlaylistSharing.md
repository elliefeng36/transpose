# PlaylistSharing

## Purpose

Let playlist owners and their collaborators invite others, and let owners control who can view, add, and remove songs.

## Principle

The owner invites a friend, choosing whether they may add songs and whether they may remove them. When the friend accepts, they can see the playlist, do what the invitation allowed, and invite friends of their own, giving them no more than they have. The owner can change a member's permissions or remove the member. Members can leave at any time, and the owner can leave by handing the playlist to a member, who becomes its owner.

## Types

```types
external Playlist
    The playlist being shared.
external User
    The owner, member, or invitee.
```

## State

```state
a set of Shares with
  a unique playlist Playlist
  an owner User
  a memberships set of Memberships
  an invites set of Invites
a set of Memberships with
  a member User
  a canAdd Flag
  a canRemove Flag
a set of Invites with
  an inviter User
  an invitee User
  a canAdd Flag
  a canRemove Flag
Rule: an invitation's canAdd and canRemove are the permissions its invitee gets on accepting.
```

## Actions

```actions
startSharing (playlist: Playlist, owner: User) : returns (playlist: Playlist)
  where no share exists or this user already owns it
  then
    ensure there is a share
    returns playlist
  where a different user owns the share
  then
    refuses SHARING_DENIED "This playlist already has an owner."

invite (playlist: Playlist, inviter: User, invitee: User, canAdd?: Flag, canRemove?: Flag) : returns (invite: Invite)
  where inviter owns the share or belongs to it, invitee is neither the owner, a member, nor already invited, and an inviter who is a member has every permission the invitation gives
  then
    create an invitation for invitee with canAdd and canRemove, which are true and false when absent
    returns invite
  where the conditions above do not hold
  then
    refuses SHARING_DENIED "The invitation is not allowed."

accept (invite: Invite, user: User) : returns (invite: Invite)
  where user is the pending invitee
  then
    create a membership with the invitation's canAdd and canRemove, remove the invitation
    returns invite
  where the conditions above do not hold
  then
    refuses SHARING_DENIED "The invitation is unavailable."

decline (invite: Invite, user: User) : returns (invite: Invite)
  where user is the pending invitee
  then
    remove the invitation
    returns invite
  where the conditions above do not hold
  then
    refuses SHARING_DENIED "The invitation is unavailable."

setPermissions (playlist: Playlist, owner: User, member: User, canAdd: Flag, canRemove: Flag) : returns (playlist: Playlist)
  where owner owns the share and member belongs to it
  then
    change the member's permissions
    returns playlist
  where the conditions above do not hold
  then
    refuses SHARING_DENIED "The permission change is not allowed."

removeMember (playlist: Playlist, owner: User, member: User) : returns (playlist: Playlist)
  where owner owns the share and member belongs to it
  then
    remove the membership
    returns playlist
  where the conditions above do not hold
  then
    refuses SHARING_DENIED "The removal is not allowed."

leave (playlist: Playlist, member: User) : returns (playlist: Playlist)
  where member belongs to the share
  then
    remove the membership
    returns playlist
  where the conditions above do not hold
  then
    refuses SHARING_DENIED "The membership is unavailable."

transfer (playlist: Playlist, owner: User, newOwner: User) : returns (playlist: Playlist)
  where owner owns the share and newOwner belongs to it
  then
    make newOwner the share's owner, remove newOwner's membership, and remove owner from the share
    returns playlist
  where the conditions above do not hold
  then
    refuses SHARING_DENIED "Only the owner can hand the playlist to one of its members."

stopSharing (playlist: Playlist, owner: User) : returns (playlist: Playlist)
  where owner owns the share
  then
    remove the share and all memberships and invitations
    returns playlist
  where the conditions above do not hold
  then
    refuses SHARING_DENIED "The share is unavailable."
```

## Queries

```queries
_canView (playlist: Playlist, user: User) : one (allowed: Flag)
    True for the owner and active members.
_canAdd (playlist: Playlist, user: User) : one (allowed: Flag)
    True for the owner and members with add permission.
_canRemove (playlist: Playlist, user: User) : one (allowed: Flag)
    True for the owner and members with remove permission.
_getMembers (playlist: Playlist) : many (owner: User, member: User, canAdd: Flag, canRemove: Flag)
    One row per member with the share's owner and the member's permissions.
_getInvites (invitee: User) : many (invite: Invite, playlist: Playlist, inviter: User, invitee: User, canAdd: Flag, canRemove: Flag)
    Pending invitations for the user, with the permissions each gives.
_getSharedPlaylists (user: User) : many (playlist: Playlist)
    Playlists the user owns or belongs to.
```
