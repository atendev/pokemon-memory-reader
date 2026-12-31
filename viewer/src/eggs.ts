import { useState } from "react";
import { browserStorage } from "./storage";

export const SHOW_EGG_SPECIES_KEY = "pmr.showEggSpecies";

type Reader = Pick<Storage, "getItem">;
type Writer = Pick<Storage, "setItem">;

/** The saved setting. Off unless saved on, so a missing, unreadable or unknown value keeps eggs closed. */
export function readShowEggSpecies(storage: Reader | null): boolean {
  try {
    return storage?.getItem(SHOW_EGG_SPECIES_KEY) === "1";
  } catch {
    return false;
  }
}

export function writeShowEggSpecies(storage: Writer | null, show: boolean) {
  try {
    storage?.setItem(SHOW_EGG_SPECIES_KEY, show ? "1" : "0");
  } catch {}
}

/** Whether an egg names the species inside, restored from `localStorage` and saved on every change. */
export function useShowEggSpecies(): readonly [
  boolean,
  (show: boolean) => void,
] {
  const [show, setShow] = useState(() => readShowEggSpecies(browserStorage()));
  const set = (next: boolean) => {
    writeShowEggSpecies(browserStorage(), next);
    setShow(next);
  };
  return [show, set] as const;
}
