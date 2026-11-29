// Small things the app shell gives every page.
import { createContext, useContext } from "react";

/** Shows a short message at the bottom of the page. */
export const NotifyContext = createContext<(message: string) => void>(() => {});
export const useNotify = () => useContext(NotifyContext);

export function navigate(hash: string) {
  location.hash = hash;
}
