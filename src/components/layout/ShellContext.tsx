import { createContext, useContext, useEffect } from "react";

export interface ShellApi {
  /** Pages publish their own title so the top bar can show it. */
  publishTitle: (title: string) => void;
  /** Opens the workspace command palette (Ctrl/Cmd+K). */
  openPalette: () => void;
}

const noop = () => {};
const DEFAULT_SHELL: ShellApi = { publishTitle: noop, openPalette: noop };

export const ShellContext = createContext<ShellApi>(DEFAULT_SHELL);

export function useShell() {
  return useContext(ShellContext);
}

/** True inside a signed-in workspace (its phone top bar shows the page title). */
export function useInShell() {
  return useContext(ShellContext) !== DEFAULT_SHELL;
}

/** Publish this page's title to the workspace top bar. */
export function usePublishPageTitle(title: string) {
  const { publishTitle } = useShell();
  useEffect(() => {
    publishTitle(title);
  }, [title, publishTitle]);
}
