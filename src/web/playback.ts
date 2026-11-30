import { useCallback, useState } from "react";
import { call, type PlaylistPage, type Song } from "./api.ts";
import { otherPlatform, songIdOn, type Platform } from "./music.ts";

export type Queue = {
  playlist: string;
  title: string;
  canAdd: boolean;
  songs: Song[];
};

export function queueOf(playlist: string, page: PlaylistPage): Queue {
  return {
    playlist,
    title: page.title,
    canAdd: page.canAdd,
    songs: page.songs.map(({ song }) => song),
  };
}

export type State = {
  queue: Queue;
  song: string;
  override: Platform | null;
  revision: number;
};

export function started(
  current: State | null,
  queue: Queue,
  song: string,
): State {
  const same = current !== null && current.queue.playlist === queue.playlist;
  return {
    queue,
    song,
    override: same ? current.override : null,
    revision: same ? current.revision : 0,
  };
}

export function synced(
  current: State | null,
  queue: Queue,
  refreshed = false,
): State | null {
  if (current === null || current.queue.playlist !== queue.playlist)
    return current;
  if (!queue.songs.some((song) => song._id === current.song)) return null;
  return {
    ...current,
    queue,
    revision: refreshed ? current.revision + 1 : current.revision,
  };
}

export type PlayOrder = {
  shuffle: boolean;
  repeat: boolean;
  automatic: boolean;
};

export function stepped(
  current: State | null,
  direction: 1 | -1,
  { shuffle, repeat, automatic }: PlayOrder,
  random: () => number = Math.random,
): State | null {
  if (current === null) return current;
  const { songs } = current.queue;
  if (songs.length === 0) return null;
  const index = songs.findIndex((song) => song._id === current.song);
  let next: number;
  if (shuffle && songs.length > 1) {
    do next = Math.floor(random() * songs.length);
    while (next === index);
  } else {
    next = index + direction;
    if (next >= songs.length || next < 0) {
      if (automatic && !repeat) return null;
      next = (next + songs.length) % songs.length;
    }
  }
  return { ...current, song: songs[next]!._id };
}

export type Current = {
  queue: Queue;
  song: Song;
  preferred: Platform;
  platform: Platform;
};

export type Playback = ReturnType<typeof usePlayback>;

export function usePlayback(defaultPlayer: Platform) {
  const [state, setState] = useState<State | null>(null);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(false);

  const play = useCallback((queue: Queue, song: string) => {
    setState((current) => started(current, queue, song));
  }, []);

  const sync = useCallback((queue: Queue) => {
    setState((current) => synced(current, queue));
  }, []);

  const refresh = useCallback(async (playlist: string) => {
    const { page } = await call("/playlists/view", { playlist }).catch(() => ({
      page: null,
    }));
    if (page === null) return;
    const queue = queueOf(playlist, page);
    setState((current) => synced(current, queue, true));
  }, []);

  const stop = useCallback(() => setState(null), []);

  const step = useCallback(
    (direction: 1 | -1, automatic = false) => {
      setState((current) =>
        stepped(current, direction, { shuffle, repeat, automatic }),
      );
    },
    [shuffle, repeat],
  );

  const setOverride = useCallback((override: Platform) => {
    setState((current) => current && { ...current, override });
  }, []);
  const toggleShuffle = useCallback(() => setShuffle((on) => !on), []);
  const toggleRepeat = useCallback(() => setRepeat((on) => !on), []);

  let current: Current | null = null;
  const song = state?.queue.songs.find(({ _id }) => _id === state.song);
  if (state !== null && song !== undefined) {
    const preferred = state.override ?? defaultPlayer;
    const platform =
      songIdOn(song, preferred) !== undefined
        ? preferred
        : otherPlatform(preferred);
    current = { queue: state.queue, song, preferred, platform };
  }

  return {
    current,
    playlist: state?.queue.playlist ?? null,
    playing: state?.song ?? null,
    revision: state?.revision ?? 0,
    shuffle,
    repeat,
    play,
    sync,
    refresh,
    stop,
    step,
    setOverride,
    toggleShuffle,
    toggleRepeat,
  };
}
