import { httpWire } from "@mit-sdg/sync-engine-http/tooling";
import { buildApplication } from "./src/build.ts";
import { transposeHttpPolicy } from "./src/edge.ts";

export default {
  assemble: buildApplication,
  title: "Transpose",
  wireName: "TransposeWire",
  design: { version: 1, documents: [
    new URL("./design/types.md", import.meta.url),
    new URL("./design/compositions/Transposing.md", import.meta.url),
    new URL("./design/compositions/SharingPlaylists.md", import.meta.url),
    new URL("./design/compositions/Sessions.md", import.meta.url),
    new URL("./design/compositions/Library.md", import.meta.url),
  ] },
  // the browser's view of the API: the session moves into a cookie, errors into HTTP categories
  projections: [httpWire({ policy: transposeHttpPolicy("http://localhost:3000"), name: "TransposeWireHttp" })],
};
