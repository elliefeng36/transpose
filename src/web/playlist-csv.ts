import { originalLink, parseSongLink } from "../link-parsing-utils.ts";

export const playlistCsvMaxBytes = 1024 * 1024;

function csvRows(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  // A quoted field can contain delimiters, newlines, and escaped quotes.
  const cell = /(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r\n|\n|\r|$)/y;
  const csv = text.replace(/^\uFEFF/, "");
  let offset = 0;
  while (offset < csv.length) {
    cell.lastIndex = offset;
    const match = cell.exec(csv);
    if (!match || cell.lastIndex === offset) throw new Error("The file contains malformed CSV.");
    offset = cell.lastIndex;
    row.push(match[1] === undefined ? match[2] : match[1].replaceAll('""', '"'));
    if (match[3] !== ",") {
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
    }
  }
  if (row.some((value) => value.trim())) rows.push([...row, ""]);
  return rows;
}

export function parsePlaylistCsv(text: string) {
  const [first, ...rows] = csvRows(text);
  const headers = (first ?? []).map((header) => header.trim().toLowerCase().replace(/[\s_-]+/g, ""));
  const urlColumns = ["trackuri", "videourl"].map((name) => headers.indexOf(name)).filter((index) => index >= 0);
  if (!urlColumns.length) {
    throw new Error("Choose a playlist CSV from Exportify or YouTube Playlist to CSV.");
  }

  const links: string[] = [];
  let skipped = 0;
  const seen = new Set<string>();
  for (const row of rows) {
    let ref = null;
    for (const column of urlColumns) {
      ref = parseSongLink(row[column] ?? "");
      if (ref) break;
    }
    const canonical = ref && originalLink(ref.platform, ref.songId);
    if (!canonical || seen.has(canonical)) {
      skipped++;
      continue;
    }
    seen.add(canonical);
    links.push(canonical);
  }
  if (!links.length) throw new Error("No supported Spotify or YouTube tracks were found in this file.");
  return { links, skipped };
}
