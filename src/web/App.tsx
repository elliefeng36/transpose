import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { call, errorCode, SIGNED_OUT_EVENT, type Song } from "./api.ts";
import { DropCap, LoadingStaff, useLoadingShown } from "./components.tsx";
import { Moon, SignOut, Sun } from "./icons.tsx";
import type { Platform } from "./music.ts";
import { InvitesPage, PlaylistPage, PlaylistsPage } from "./pages.tsx";
import { usePlayback } from "./playback.ts";
import { NowPlaying } from "./player.tsx";
import { AddPlatformLinkSheet } from "./sheets.tsx";
import { NotifyContext } from "./shell.ts";

// ---- small shared state ----

function readStored(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStored(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // private windows can refuse storage; the setting just won't be remembered
  }
}

type Theme = "light" | "dark";

function useTheme(): [Theme, (theme: Theme) => void] {
  const [theme, setTheme] = useState<Theme>(
    document.documentElement.dataset["theme"] === "dark" ? "dark" : "light",
  );
  const choose = useCallback((next: Theme) => {
    document.documentElement.dataset["theme"] = next;
    writeStored("transpose.theme", next);
    setTheme(next);
  }, []);
  return [theme, choose];
}

function defaultPlayerKey(account: string) {
  return `transpose.player.${account}`;
}

/** Which player songs open in, remembered per account in this browser. */
function useDefaultPlayer(
  account: string,
): [Platform, (platform: Platform) => void] {
  const key = defaultPlayerKey(account);
  const [player, setPlayer] = useState<Platform>(
    readStored(key) === "SPOTIFY" ? "SPOTIFY" : "YOUTUBE",
  );
  const choose = useCallback(
    (next: Platform) => {
      writeStored(key, next);
      setPlayer(next);
    },
    [key],
  );
  return [player, choose];
}

type Route =
  | { page: "playlists" }
  | { page: "invites" }
  | { page: "playlist"; id: string };

function parseRoute(hash: string): Route {
  const [, page, id] = hash.replace(/^#/, "").split("/");
  if (page === "invites") return { page: "invites" };
  if (page === "playlist" && id)
    return { page: "playlist", id: decodeURIComponent(id) };
  return { page: "playlists" };
}

function useRoute() {
  const [route, setRoute] = useState(() => parseRoute(location.hash));
  useEffect(() => {
    const changed = () => {
      setRoute(parseRoute(location.hash));
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", changed);
    return () => window.removeEventListener("hashchange", changed);
  }, []);
  return route;
}

// ---- the app ----

export function App() {
  // undefined while we ask the server whether this browser is signed in
  const [account, setAccount] = useState<string | null | undefined>(undefined);
  const [theme, setTheme] = useTheme();
  const [status, setStatus] = useState<string | null>(null);
  const statusTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const notify = useCallback((message: string) => {
    setStatus(message);
    clearTimeout(statusTimer.current);
    statusTimer.current = setTimeout(() => setStatus(null), 4000);
  }, []);

  useEffect(() => {
    call("/auth/current", {})
      .then(({ account }) => setAccount(account))
      .catch(() => setAccount(null));
    const signedOut = () => setAccount(null);
    window.addEventListener(SIGNED_OUT_EVENT, signedOut);
    return () => window.removeEventListener(SIGNED_OUT_EVENT, signedOut);
  }, []);

  const opening = useLoadingShown(account === undefined);
  let content: ReactNode;
  if (account === undefined || opening) {
    content = (
      <div className="page">
        <Navbar theme={theme} onTheme={setTheme} />
        {opening && <LoadingStaff caption="Opening Transpose…" />}
      </div>
    );
  } else if (account === null) {
    content = (
      <AuthPage theme={theme} onTheme={setTheme} onSignedIn={setAccount} />
    );
  } else {
    content = (
      <Library
        key={account}
        account={account}
        theme={theme}
        onTheme={setTheme}
        onSignedOut={() => setAccount(null)}
      />
    );
  }

  return (
    <NotifyContext.Provider value={notify}>
      {content}
      {status !== null && (
        <p className="status" role="status">
          {status}
        </p>
      )}
    </NotifyContext.Provider>
  );
}

function Library({
  account,
  theme,
  onTheme,
  onSignedOut,
}: {
  account: string;
  theme: Theme;
  onTheme: (theme: Theme) => void;
  onSignedOut: () => void;
}) {
  const route = useRoute();
  const [player, setPlayer] = useDefaultPlayer(account);
  const playback = usePlayback(player);
  const [inviteCount, setInviteCount] = useState(0);
  const [linking, setLinking] = useState<{
    playlist: string;
    song: Song;
    platform: Platform;
  } | null>(null);

  const refreshInvites = useCallback(() => {
    call("/invites/list", {})
      .then(({ invites }) => setInviteCount(invites.length))
      .catch(() => {});
  }, []);
  useEffect(refreshInvites, [refreshInvites, route]);

  async function signOut() {
    await call("/auth/sign-out", {}).catch(() => {});
    onSignedOut();
  }

  const { current } = playback;
  return (
    <div className="page">
      <Navbar
        theme={theme}
        onTheme={onTheme}
        current={route.page === "invites" ? "invites" : "playlists"}
        inviteCount={inviteCount}
        account={{
          name: account,
          player,
          onPlayer: setPlayer,
          onSignOut: signOut,
        }}
      />
      <main className="main">
        {route.page === "playlists" && <PlaylistsPage />}
        {route.page === "invites" && <InvitesPage onChanged={refreshInvites} />}
        {route.page === "playlist" && (
          <PlaylistPage
            key={route.id}
            id={route.id}
            account={account}
            defaultPlayer={player}
            playback={playback}
          />
        )}
      </main>
      {current !== null && (
        <NowPlaying
          song={current.song}
          playlist={current.queue.playlist}
          title={current.queue.title}
          platform={current.platform}
          preferred={current.preferred}
          onSwitch={playback.setOverride}
          onEnded={() => playback.step(1, true)}
          onPrevious={() => playback.step(-1)}
          onNext={() => playback.step(1)}
          onStop={playback.stop}
          shuffle={playback.shuffle}
          onShuffle={playback.toggleShuffle}
          repeat={playback.repeat}
          onRepeat={playback.toggleRepeat}
          onAddLink={
            current.queue.canAdd
              ? (platform) =>
                  setLinking({
                    playlist: current.queue.playlist,
                    song: current.song,
                    platform,
                  })
              : undefined
          }
        />
      )}
      {linking !== null && (
        <AddPlatformLinkSheet
          playlist={linking.playlist}
          song={linking.song}
          platform={linking.platform}
          onClose={() => setLinking(null)}
          onAdded={() => playback.refresh(linking.playlist)}
        />
      )}
    </div>
  );
}

// ---- navbar ----

function Navbar({
  theme,
  onTheme,
  current,
  inviteCount = 0,
  account,
}: {
  theme: Theme;
  onTheme: (theme: Theme) => void;
  current?: "playlists" | "invites";
  inviteCount?: number;
  account?: {
    name: string;
    player: Platform;
    onPlayer: (platform: Platform) => void;
    onSignOut: () => void;
  };
}) {
  return (
    <header className="navbar">
      <div className="themes" role="group" aria-label="Color theme">
        <button
          type="button"
          className="theme-toggle"
          aria-label="Dark mode"
          data-tip="Dark mode"
          aria-pressed={theme === "dark"}
          onClick={() => onTheme("dark")}
        >
          <Moon />
        </button>
        <span aria-hidden="true" style={{ fontSize: 26, padding: "0 3px" }}>
          /
        </span>
        <button
          type="button"
          className="theme-toggle"
          aria-label="Light mode"
          data-tip="Light mode"
          aria-pressed={theme === "light"}
          onClick={() => onTheme("light")}
        >
          <Sun />
        </button>
      </div>
      <div className="navbar__brand">
        <a className="wordmark" href="#/">
          TRANSPOSE
        </a>
        {current !== undefined && (
          <nav className="navbar__links" aria-label="Main">
            <a
              className="navlink"
              href="#/"
              aria-current={current === "playlists" ? "page" : undefined}
            >
              MY PLAYLISTS
            </a>
            <a
              className="navlink"
              href="#/invites"
              aria-current={current === "invites" ? "page" : undefined}
            >
              INVITES
              {inviteCount > 0 && (
                <span className="badge">
                  {inviteCount}
                  <span className="sr"> pending</span>
                </span>
              )}
            </a>
          </nav>
        )}
      </div>
      {account !== undefined ? <AccountMenu {...account} /> : <span />}
    </header>
  );
}

/** The username; it opens settings, where the default player is chosen. */
function AccountMenu({
  name,
  player,
  onPlayer,
  onSignOut,
}: {
  name: string;
  player: Platform;
  onPlayer: (platform: Platform) => void;
  onSignOut: () => void;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <div className="account" ref={box}>
      <button
        ref={button}
        type="button"
        className="account__button"
        aria-expanded={open}
        aria-controls="settings"
        onClick={() => setOpen(!open)}
      >
        <span className="account__label">USER</span>
        <span className="account__name">{name}</span>
        <span className="sr">, settings</span>
      </button>
      {open && (
        <section
          id="settings"
          className="settings"
          aria-labelledby="settings-title"
        >
          <DropCap as="h2" small text="Settings" id="settings-title" />
          <p className="subtitle" style={{ marginTop: 8, fontSize: 16 }}>
            Signed in as <strong>{name}</strong>
          </p>
          <fieldset>
            <legend>DEFAULT PLAYER</legend>
            <div className="choices">
              {(["SPOTIFY", "YOUTUBE"] as const).map((platform) => (
                <label key={platform} className="choice">
                  <input
                    type="radio"
                    className="sr"
                    name="default-player"
                    value={platform}
                    checked={player === platform}
                    onChange={() => onPlayer(platform)}
                  />
                  {platform}
                </label>
              ))}
            </div>
            <p className="settings__help">
              Songs play here by default. The switch on the player changes it
              until you play another playlist.
            </p>
          </fieldset>
          <div className="settings__footer">
            <button type="button" className="pill-button" onClick={onSignOut}>
              <SignOut />
              SIGN OUT
            </button>
          </div>
        </section>
      )}
    </div>
  );
}

// ---- signing in ----

function AuthPage({
  theme,
  onTheme,
  onSignedIn,
}: {
  theme: Theme;
  onTheme: (theme: Theme) => void;
  onSignedIn: (account: string) => void;
}) {
  const [mode, setMode] = useState<"sign-in" | "register">("sign-in");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [platform, setPlatform] = useState<Platform>("SPOTIFY");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const name = username.trim().toLowerCase();
    if (!/^[a-z0-9_-]{3,32}$/.test(name)) {
      setError("Usernames are 3–32 letters, numbers, dashes, or underscores.");
      return;
    }
    if (password.length < 8 || password.length > 128) {
      setError("Passwords are 8–128 characters.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const path = mode === "sign-in" ? "/auth/sign-in" : "/auth/register";
      const { account } = await call(path, { username: name, password });
      if (mode === "register") writeStored(defaultPlayerKey(account), platform);
      onSignedIn(account);
    } catch (failure) {
      const code = errorCode(failure);
      setError(
        code === "CONFLICT"
          ? "That username is taken. Try another, or sign in."
          : code === "UNAUTHORIZED"
            ? mode === "sign-in"
              ? "That username and password don't match."
              : "Usernames are 3–32 letters, numbers, dashes, or underscores."
            : "Something went wrong. Try again in a moment.",
      );
      setBusy(false);
    }
  }

  const registering = mode === "register";
  return (
    <div className="page">
      <Navbar theme={theme} onTheme={onTheme} />
      <main className="auth">
        <DropCap text={registering ? "Create an account" : "Sign in"} />
        <form onSubmit={submit} noValidate>
          <div className="field">
            <label className="label" htmlFor="username">
              USERNAME
            </label>
            <input
              id="username"
              className="input"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              required
            />
          </div>
          <div className="field">
            <label className="label" htmlFor="password">
              PASSWORD
            </label>
            <input
              id="password"
              className="input"
              type="password"
              autoComplete={registering ? "new-password" : "current-password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </div>
          {registering && (
            <div className="field">
              <span className="label" id="signup-platform-label">
                DEFAULT PLAYBACK PLATFORM
              </span>
              <div
                className="choices"
                role="group"
                aria-labelledby="signup-platform-label"
                aria-describedby="signup-platform-hint"
              >
                <button type="button" className="choice" disabled={busy}
                  aria-pressed={platform === "SPOTIFY"} onClick={() => setPlatform("SPOTIFY")}>
                  Spotify
                </button>
                <button type="button" className="choice" disabled={busy}
                  aria-pressed={platform === "YOUTUBE"} onClick={() => setPlatform("YOUTUBE")}>
                  YouTube
                </button>
              </div>
              <p id="signup-platform-hint" className="auth__platform-hint">
                You can change this later in Settings.
              </p>
            </div>
          )}
          {error !== null && (
            <p className="message message--error" role="alert">
              {error}
            </p>
          )}
          <div className="sheet__buttons">
            <button
              type="submit"
              className="pill-button pill-button--primary"
              disabled={busy}
            >
              {registering ? "CREATE ACCOUNT" : "SIGN IN"}
            </button>
          </div>
        </form>
        <p className="auth__switch">
          {registering ? "Already have an account? " : "New to Transpose? "}
          <button
            type="button"
            className="link-button"
            onClick={() => {
              setMode(registering ? "sign-in" : "register");
              setError(null);
            }}
          >
            {registering ? "Sign in" : "Create an account"}
          </button>
        </p>
      </main>
    </div>
  );
}
