// Pieces every page shares: the staff rows, illuminated titles, popups, and the loading staff.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Close, MusicNote, Plus } from "./icons.tsx";

export const CLEF = "\u{1D11E}";
// the marks on the permission switches: a note for adding songs, a rest for removing them
export const QUARTER_NOTE = "\u{1D15F}";
export const QUARTER_REST = "\u{1D13D}";

/** A title whose first letter is an illuminated initial. */
export function DropCap({
  text,
  as = "h1",
  small = false,
  id,
}: {
  text: string;
  as?: "h1" | "h2";
  small?: boolean;
  id?: string;
}) {
  const Tag = as;
  const [first = "", ...rest] = Array.from(text);
  return (
    <Tag id={id} className={`dropcap${small ? " dropcap--small" : ""}`}>
      <span className="dropcap__initial">{first}</span>
      <span className="dropcap__rest">{rest.join("")}</span>
    </Tag>
  );
}

/** Three of the five lines; the row's border draws the top and bottom ones. */
export function StaffLines() {
  return (
    <>
      <span aria-hidden="true" className="ln ln1" />
      <span aria-hidden="true" className="ln ln2" />
      <span aria-hidden="true" className="ln ln3" />
    </>
  );
}

/** The left end of a staff: lines with a treble clef, or with a note for a song. */
export function StaffStart({
  glyph = CLEF,
  note = false,
  label,
}: {
  glyph?: string;
  note?: boolean;
  label?: string;
}) {
  return (
    <span
      className="staff__clef"
      aria-hidden={label === undefined ? "true" : undefined}
    >
      <StaffLines />
      <span className={note ? "note" : "clef"} title={label}>
        {glyph}
      </span>
    </span>
  );
}

/** The writing on a staff: a title on the second line and a line of detail on the fourth. */
export function StaffBody({
  title,
  sub,
  end,
}: {
  title: ReactNode;
  sub: ReactNode;
  end?: ReactNode;
}) {
  return (
    <span className="staff__body">
      <StaffLines />
      <span className="mask staff__title">{title}</span>
      <span className="mask staff__sub">{sub}</span>
      {end !== undefined && <span className="staff__end">{end}</span>}
    </span>
  );
}

/** "collaborators: owner, member, member", with the owner first and in bold. */
export function Collaborators({
  owner,
  members,
}: {
  owner: string;
  members: string[];
}) {
  return (
    <>
      collaborators: <strong title="owner">{owner}</strong>
      {members.map((member) => `, ${member}`).join("")}
    </>
  );
}

export function AddButton({
  label,
  iconOnly = false,
  onClick,
}: {
  label: string;
  iconOnly?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="add-button"
      data-tip={iconOnly ? label : undefined}
      onClick={onClick}
    >
      <span className="add-button__circle">
        <Plus />
      </span>
      {iconOnly ? <span className="sr">{label}</span> : label}
    </button>
  );
}

// ---- album covers ----

// A Spotify track's cover comes from Spotify's oEmbed, which needs no key and answers the
// browser directly. Each track is asked about once per page load.
const spotifyCovers = new Map<string, Promise<string | null>>();
const knownCovers = new Map<string, string | null>();

function spotifyCover(id: string) {
  let cover = spotifyCovers.get(id);
  if (cover === undefined) {
    const track = `https://open.spotify.com/track/${id}`;
    cover = fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(track)}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((body) =>
        typeof body?.thumbnail_url === "string" ? body.thumbnail_url : null,
      )
      .catch(() => null)
      .then((url: string | null) => {
        knownCovers.set(id, url);
        return url;
      });
    spotifyCovers.set(id, cover);
  }
  return cover;
}

/** A Spotify track's album cover, or null while it loads or when Spotify has none. */
export function useSpotifyCover(id: string) {
  const [cover, setCover] = useState(() => knownCovers.get(id) ?? null);
  useEffect(() => {
    let live = true;
    setCover(knownCovers.get(id) ?? null);
    spotifyCover(id).then((url) => live && setCover(url));
    return () => {
      live = false;
    };
  }, [id]);
  return cover;
}

// mqdefault is 16:9 with no black bars, so it crops cleanly to a square
const youtubeThumbnail = (id: string) =>
  `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;

/**
 * A song's album cover, square: the art given, else the Spotify track's cover, else the YouTube
 * video's thumbnail. A note stands in until there is one, or when there's none. The class sets its
 * size: small in a list of results, or the height of a song's staff.
 */
export function Cover({
  art,
  spotify,
  youtube,
  className = "result__art",
}: {
  art?: string;
  spotify?: string;
  youtube?: string;
  className?: string;
}) {
  const box = useRef<HTMLSpanElement>(null);
  const fallback = youtube !== undefined ? youtubeThumbnail(youtube) : null;
  const ready = () =>
    art ||
    (spotify === undefined
      ? fallback
      : knownCovers.has(spotify)
        ? (knownCovers.get(spotify) ?? fallback)
        : null);
  const [src, setSrc] = useState<string | null>(ready);
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    setBroken(false);
    const now = ready();
    setSrc(now);
    if (now !== null || spotify === undefined || knownCovers.has(spotify))
      return;
    // wait until the row is on screen, so a long list doesn't ask for every cover at once
    const element = box.current;
    if (element === null) return;
    let live = true;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      spotifyCover(spotify).then((url) => {
        if (live) setSrc(url ?? fallback);
      });
    });
    observer.observe(element);
    return () => {
      live = false;
      observer.disconnect();
    };
  }, [art, spotify, youtube]);

  return (
    <span ref={box} className={className} aria-hidden="true">
      {src !== null && !broken ? (
        <img
          src={src}
          alt=""
          decoding="async"
          onError={() => setBroken(true)}
        />
      ) : (
        <MusicNote />
      )}
    </span>
  );
}

/**
 * A popup in the double frame. It uses <dialog>, so focus stays inside it and Escape closes it.
 * Clicking the dimmed page behind it closes it too.
 */
export function Sheet({
  labelledBy,
  onClose,
  wide = false,
  children,
}: {
  labelledBy: string;
  onClose: () => void;
  /** room for a player beside its details, as at the bottom of the page */
  wide?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog === null) return;
    const opener = document.activeElement as HTMLElement | null;
    dialog.showModal();
    return () => {
      dialog.close();
      opener?.focus?.();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={`sheet${wide ? " sheet--wide" : ""}`}
      aria-labelledby={labelledBy}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
    >
      <button
        type="button"
        className="icon-button sheet__close"
        aria-label="Close"
        onClick={onClose}
      >
        <Close />
      </button>
      {children}
    </dialog>
  );
}

/**
 * Whether to show a loading animation, so it doesn't flicker: nothing for a load that finishes
 * within `delay`, and once it's up, it stays for at least `hold`, even if the load finishes
 * sooner. Show the animation instead of what was loading while this is true.
 */
export function useLoadingShown(
  loading: boolean,
  { delay = 100, hold = 1000 }: { delay?: number; hold?: number } = {},
) {
  const [shown, setShown] = useState(false);
  const shownAt = useRef(0);
  useEffect(() => {
    if (loading === shown) return;
    const wait = loading
      ? delay
      : Math.max(0, shownAt.current + hold - Date.now());
    const timer = setTimeout(() => {
      shownAt.current = Date.now();
      setShown(loading);
    }, wait);
    return () => clearTimeout(timer);
  }, [loading, shown, delay, hold]);
  return shown;
}

/** The loading screen: an empty staff that fills with notes, then clears and starts again. */
export function LoadingStaff({
  caption = "Loading…",
  inline = false,
}: {
  caption?: string;
  inline?: boolean;
}) {
  const head = (cx: number, cy: number) => (
    <ellipse
      cx={cx}
      cy={cy}
      rx="9.5"
      ry="6.8"
      transform={`rotate(-22 ${cx} ${cy})`}
      style={{ stroke: "none" }}
    />
  );
  const stem = (d: string) => (
    <path d={d} style={{ fill: "none", strokeWidth: 2 }} />
  );
  return (
    <div className={`loading${inline ? " loading--inline" : ""}`}>
      <svg viewBox="0 0 430 175" aria-hidden="true">
        <path
          d="M16 50H411M16 70H411M16 90H411M16 110H411M16 130H411"
          style={{ fill: "none", stroke: "var(--staff)", strokeWidth: 1.5 }}
        />
        <text
          x="20"
          y="130"
          style={{
            fontFamily: "var(--music)",
            fontSize: 80,
            fill: "var(--ink)",
          }}
        >
          {CLEF}
        </text>
        <g style={{ fill: "var(--ink)", stroke: "var(--ink)" }}>
          {/* sixteenths: C D F D */}
          <g className="nt" style={{ animationName: "k1" }}>
            {head(110, 80)}
            {stem("M101.4 82V152")}
          </g>
          <g className="nt" style={{ animationName: "k2" }}>
            {head(140, 70)}
            {stem("M131.4 72V152")}
          </g>
          <g className="nt" style={{ animationName: "k3" }}>
            {head(170, 50)}
            {stem("M161.4 52V152")}
          </g>
          <g className="nt" style={{ animationName: "k4" }}>
            {head(200, 70)}
            {stem("M191.4 72V152")}
            <rect
              x="100.4"
              y="146"
              width="92"
              height="6"
              style={{ stroke: "none" }}
            />
            <rect
              x="100.4"
              y="136"
              width="92"
              height="6"
              style={{ stroke: "none" }}
            />
          </g>
          {/* dotted eighths: A A */}
          <g className="nt" style={{ animationName: "k5" }}>
            <path d="M244 30H272" style={{ fill: "none", strokeWidth: 1.5 }} />
            {head(258, 30)}
            {stem("M249.4 32V100")}
            <circle cx="274" cy="20" r="3" style={{ stroke: "none" }} />
          </g>
          <g className="nt" style={{ animationName: "k6" }}>
            <path d="M292 30H320" style={{ fill: "none", strokeWidth: 1.5 }} />
            {head(306, 30)}
            {stem("M297.4 32V100")}
            <circle cx="322" cy="20" r="3" style={{ stroke: "none" }} />
            <rect
              x="248.4"
              y="94"
              width="50"
              height="6"
              style={{ stroke: "none" }}
            />
          </g>
          {/* dotted quarter: G */}
          <g className="nt" style={{ animationName: "k7" }}>
            {head(356, 40)}
            {stem("M347.4 42V108")}
            <circle cx="372" cy="40" r="3" style={{ stroke: "none" }} />
          </g>
          <path d="M400 50V130" style={{ fill: "none", strokeWidth: 1.5 }} />
          <rect
            x="406"
            y="50"
            width="5"
            height="80"
            style={{ stroke: "none" }}
          />
        </g>
      </svg>
      <p role="status" className="loading__caption">
        {caption}
      </p>
    </div>
  );
}
