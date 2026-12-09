import type { StatusResource } from "@pokemon-memory-reader/api/schemas";
import { connectionLabel } from "./display";
import { Icon } from "./Icon";
import { hrefFor, type Route, SCREENS, type ScreenId } from "./routes";
import { FOCUS_RING, MUTED } from "./ui";

const COLLAPSIBLE = "collapsed:hidden phone:hidden";

const DOT = {
  game: "bg-green",
  no_game: "bg-orange",
  unidentified: "bg-orange",
  disconnected: "bg-gray",
  down: "bg-red",
};

const NAV = `flex min-h-11 min-w-11 cursor-pointer items-center gap-3 rounded-[10px] border-0 [font:inherit] [letter-spacing:inherit] no-underline hover:bg-surface-2 hover:text-label ${FOCUS_RING}`;

export function StatusBlock({ status }: { status: StatusResource | null }) {
  const adapter =
    status?.adapter?.bridge?.emulator?.name ?? status?.adapter?.id;
  const label = connectionLabel(status);
  return (
    <div
      className="flex min-h-11 items-center gap-2 px-3 py-0 text-[15px]/[20px] tracking-[-0.016em] collapsed:justify-center collapsed:p-0 phone:justify-center phone:p-0"
      role="status"
      aria-label={label}
    >
      <span
        className={`size-2 flex-none rounded-[50%] ${DOT[status === null ? "down" : status.state]}`}
        aria-hidden="true"
      />
      <span className={COLLAPSIBLE}>
        {label}
        {adapter ? <span className={MUTED}> · {adapter}</span> : null}
        {status?.game ? (
          <span className={MUTED}> · {status.game.name}</span>
        ) : null}
      </span>
    </div>
  );
}

function NavLink({
  target,
  label,
  route,
  live = false,
}: {
  target: ScreenId | "about";
  label: string;
  route: Route;
  live?: boolean;
}) {
  const current = route === target;
  return (
    <a
      className={`${NAV} px-3 py-0 collapsed:justify-center collapsed:p-0 phone:justify-center phone:p-0 ${current ? "bg-surface-2 text-label" : `bg-transparent ${MUTED}`}`}
      href={hrefFor(target)}
      aria-current={current ? "page" : undefined}
      aria-label={label}
      title={label}
    >
      <Icon name={target} className={current ? "text-blue" : ""} />
      <span className={`min-w-0 flex-1 ${COLLAPSIBLE}`}>{label}</span>
      {live ? (
        <span
          data-live-dot=""
          className="size-2 flex-none rounded-[50%] bg-red"
          role="img"
          aria-label="Battle in progress"
        />
      ) : null}
    </a>
  );
}

/** The collapsible left sidebar (spec §11.1). Collapsed, it is an icon rail with the same links. */
export function Sidebar({
  route,
  collapsed,
  onToggle,
  status,
  battleLive = false,
}: {
  route: Route;
  collapsed: boolean;
  onToggle: () => void;
  status: StatusResource | null;
  /** A red dot on Battle while a battle is live. */
  battleLive?: boolean;
}) {
  return (
    <aside className="sticky top-0 flex h-screen w-64 flex-none flex-col gap-4 overflow-y-auto border-r-[0.5px] border-separator bg-surface px-2 py-4 collapsed:w-18 phone:w-18">
      <div className="flex items-center justify-between gap-2 py-0 pr-1 pl-3 collapsed:justify-center collapsed:p-0 phone:justify-center phone:p-0">
        <h1
          className={`m-0 font-sans text-[17px]/[22px] font-semibold tracking-[-0.024em] ${COLLAPSIBLE}`}
        >
          Pokémon Memory Reader
        </h1>
        <button
          type="button"
          className={`${NAV} justify-center bg-transparent p-0 ${MUTED} phone:hidden`}
          onClick={onToggle}
          aria-expanded={!collapsed}
          aria-controls="screens"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <svg
            className="flex-none"
            viewBox="0 0 24 24"
            width="24"
            height="24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d={collapsed ? "M9 5l7 7-7 7" : "M15 5l-7 7 7 7"} />
          </svg>
        </button>
      </div>
      <nav id="screens" aria-label="Screens" className="flex flex-col gap-1">
        {SCREENS.map((screen) => (
          <NavLink
            key={screen.id}
            target={screen.id}
            label={screen.label}
            route={route}
            live={screen.id === "battle" && battleLive}
          />
        ))}
      </nav>
      <div className="mt-auto flex flex-col gap-1">
        <NavLink target="about" label="About" route={route} />
        <StatusBlock status={status} />
      </div>
    </aside>
  );
}
