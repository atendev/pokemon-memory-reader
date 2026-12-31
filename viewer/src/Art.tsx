import type { Type } from "@pokemon-memory-reader/api/schemas";
import {
  createContext,
  type ReactNode,
  useContext,
  useSyncExternalStore,
} from "react";
import {
  type IconFailures,
  type IconSettings,
  itemIconUrl,
  menuIconUrl,
  NO_ICONS,
  spriteUrl,
  typeIconUrl,
} from "./icons";

interface IconContextValue {
  readonly settings: IconSettings;
  readonly failures: IconFailures;
}

const IconContext = createContext<IconContextValue | null>(null);

/** Gives the art below it the loaded game's icon settings. Without one, nothing requests an image. */
export function IconsProvider({
  settings,
  failures,
  children,
}: IconContextValue & { children: ReactNode }) {
  return (
    <IconContext.Provider value={{ settings, failures }}>
      {children}
    </IconContext.Provider>
  );
}

/** A URL to try, or null when the viewer should show the fallback. */
function useIconUrl(pick: (settings: IconSettings) => string | null): {
  url: string | null;
  fail: () => void;
} {
  const context = useContext(IconContext);
  const settings = context?.settings ?? NO_ICONS;
  const url = pick(settings);
  const failures = context?.failures;
  const failed = useSyncExternalStore(
    failures?.subscribe ?? NOOP_SUBSCRIBE,
    () => (url !== null && failures?.has(url)) ?? false,
    () => (url !== null && failures?.has(url)) ?? false,
  );
  return {
    url: failed ? null : url,
    fail: () => {
      if (url !== null) failures?.fail(url);
    },
  };
}

/** The types with a colour of their own. Any other type, or none, is grey. */
const TYPE_COLORS: Partial<Record<Type, string>> = {
  fire: "bg-[#ff6b35]",
  water: "bg-[#4a90ff]",
  grass: "bg-[#30d158]",
  electric: "bg-[#ffd60a]",
  ice: "bg-[#64d2ff]",
  fighting: "bg-[#c0392b]",
  poison: "bg-[#bf5af2]",
  ground: "bg-[#c8a064]",
  flying: "bg-[#8fa8ff]",
  psychic: "bg-[#ff5fa2]",
  bug: "bg-[#a4c639]",
  rock: "bg-[#a08a5a]",
  ghost: "bg-[#6e5aa8]",
  dragon: "bg-[#5e5ce6]",
  dark: "bg-[#5a4a42]",
  steel: "bg-[#aab4c0]",
  fairy: "bg-[#ff9ec4]",
};

function typeColor(type: Type | null): string {
  return (type && TYPE_COLORS[type]) || "bg-gray";
}

const NOOP_SUBSCRIBE = () => () => {};

/** A sprite box is a fixed size, so the page doesn't move when the image arrives or is missing. */
export const SPRITE_SIZE = 64;
export const MENU_ICON_SIZE = 40;

interface SpeciesArtProps {
  id: number;
  /** null shows `#<id>` in the fallback tile. */
  name: string | null;
  /** The primary type tints the fallback tile. */
  type?: Type | null;
  shiny?: boolean;
  /** Eggs have no species art, so they show the untinted tile and make no request. */
  egg?: boolean;
  /** `sprite` is the card front sprite, `menu` the Gen 3 menu icon. */
  variant: "sprite" | "menu";
  /** Where the box sits in its row or column. */
  className?: string;
}

/** A Pokémon's art at a fixed size, or a tinted tile with the name's first letter (spec §11.9). */
export function SpeciesArt({
  id,
  name,
  type = null,
  shiny = false,
  egg = false,
  variant,
  className = "",
}: SpeciesArtProps) {
  const size = variant === "sprite" ? SPRITE_SIZE : MENU_ICON_SIZE;
  const { url, fail } = useIconUrl((settings) =>
    egg
      ? null
      : variant === "sprite"
        ? spriteUrl(settings, id, shiny)
        : menuIconUrl(settings, id),
  );
  const box = `inline-flex flex-none items-center justify-center overflow-hidden ${className}`;
  if (url !== null) {
    return (
      <span className={box} style={{ width: size, height: size }}>
        <img
          src={url}
          width={size}
          height={size}
          alt=""
          decoding="async"
          onError={fail}
          className="block object-contain [image-rendering:pixelated]"
        />
      </span>
    );
  }
  const label = egg ? "E" : name === null ? `#${id}` : name.slice(0, 1);
  return (
    <span
      className={`${box} font-semibold uppercase ${
        variant === "sprite"
          ? "rounded-[12px] text-[24px]"
          : "rounded-[8px] text-[15px]"
      } ${typeColor(egg ? null : type)}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
      data-art="tile"
    >
      {label}
    </span>
  );
}

/** An item or ball: its icon beside the name, or the name alone when there is no icon. */
export function ItemArt({ id, name }: { id: number; name: string | null }) {
  const { url, fail } = useIconUrl((settings) => itemIconUrl(settings, id));
  const text = name ?? `#${id}`;
  if (url === null) return <>{text}</>;
  return (
    <span className="inline-flex items-center gap-1">
      <img
        className="-my-1 mx-0 flex-none [image-rendering:pixelated]"
        src={url}
        width={24}
        height={24}
        alt=""
        decoding="async"
        onError={fail}
      />
      {text}
    </span>
  );
}

/** A type: its icon beside the name, or a dot in the type's colour. */
export function TypeArt({ type }: { type: Type }) {
  const { url, fail } = useIconUrl((settings) => typeIconUrl(settings, type));
  return (
    <span className="inline-flex items-center gap-1 capitalize">
      {url === null ? (
        <span
          data-art="dot"
          className={`size-2 rounded-[50%] ${typeColor(type)}`}
          aria-hidden="true"
        />
      ) : (
        <img
          className="flex-none [image-rendering:pixelated]"
          src={url}
          width={32}
          height={14}
          alt=""
          decoding="async"
          onError={fail}
        />
      )}
      {type}
    </span>
  );
}
