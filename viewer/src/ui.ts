// Class lists that more than one component uses. Preflight is off, so a list that needs a zero
// margin or padding says so.

export const MUTED = "text-label-2";
export const FOOTNOTE = "text-[13px]/[18px] tracking-[-0.006em]";
export const FOOTNOTE_MUTED = `${FOOTNOTE} ${MUTED}`;
export const CAPTION = "text-[12px]/[16px] tracking-[0]";
export const CAPTION_MUTED = `${CAPTION} ${MUTED}`;
export const SUBHEADLINE = "m-0 text-[15px]/[20px] tracking-[-0.016em]";
export const SUBHEADLINE_MUTED = `${SUBHEADLINE} ${MUTED}`;
export const HEADLINE_TYPE = "font-sans text-[17px]/[22px] font-semibold";
export const HEADLINE = `m-0 ${HEADLINE_TYPE}`;
export const TITLE =
  "mx-0 mt-0 mb-2 font-sans text-[28px]/[34px] font-bold tracking-[0.013em]";
export const BODY = "mx-0 mt-0 mb-4";
export const BODY_MUTED = `${BODY} ${MUTED}`;

export const CARD = "rounded-[12px] bg-surface p-4";
export const READABLE = "max-w-[672px]";
export const PLAIN_LIST = "m-0 list-none p-0";
export const SPLIT_ROW = "flex items-baseline justify-between gap-4";

export const FOCUS_RING =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#409cff] focus-visible:outline-solid";

const BUTTON_BASE = `inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-[12px] border-0 px-4 py-0 [font:inherit] font-semibold! no-underline active:opacity-75 disabled:cursor-default disabled:opacity-40 ${FOCUS_RING}`;
// #0066cc under white text is 5.5:1. System blue is 3.7:1 and fails the 4.5:1 floor for 17 pt text.
export const BUTTON = `${BUTTON_BASE} bg-[#06c] text-white`;
export const BUTTON_QUIET = `${BUTTON_BASE} bg-surface-2 text-label`;

export const SELECT_BASE =
  "min-h-11 rounded-[8px] border border-separator px-3 py-0 text-label [font:inherit]";
export const INPUT = `${SELECT_BASE} w-full bg-surface-2 disabled:opacity-50 aria-invalid:border-red ${FOCUS_RING}`;
export const TOGGLE = "inline-flex min-h-11 items-center gap-2";

const NOTICE = "m-0 rounded-[12px] border bg-surface px-4 py-3";
export const NOTICE_OK = `${NOTICE} border-green`;
export const NOTICE_ERROR = `${NOTICE} border-red`;

// A setting or endpoint group sits 16 px below the heading or group before it.
export const SETTING =
  "min-w-0 border-0 p-0 [:is([data-setting],h3,summary)+&]:mt-4";
export const SETTING_LABEL = "mb-1 block font-semibold";
export const SETTING_NOTE = `mx-0 mt-1 mb-0 ${FOOTNOTE}`;
// Zero specificity, so a child that sets its own margin keeps it.
export const STACK = "[:where(&>*+*)]:mt-4";
export const FORM_GRID = "grid gap-4";

export const ADAPTER_LIST = "mx-0 mt-0 mb-4 list-none p-0";
export const ADAPTER_ROW =
  "flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-separator px-0 py-2 first:border-t-0";
export const ADAPTER_NOTE = `m-0 ${FOOTNOTE}`;

export const PARTY_GRID =
  "mx-0 mt-4 mb-0 grid list-none grid-cols-[1fr] gap-4 p-0 min-[720px]:grid-cols-2 min-[1100px]:collapsed:grid-cols-3";
export const MON_CARD = `${CARD} flex flex-col gap-2`;
export const MON_NAMES = "min-w-0 flex-1";
export const MON_TITLE = "wrap-anywhere";
export const FACTS = `m-0 grid grid-cols-3 gap-2 ${FOOTNOTE}`;
export const FACT = "min-w-0";
export const FACT_LABEL = `${CAPTION} ${MUTED}`;
export const FACT_VALUE = "m-0 wrap-anywhere";

export const BADGES = "mx-0 mt-6 mb-0 flex flex-wrap gap-2";
export const BADGE =
  "flex min-h-15 min-w-0 flex-col items-center justify-center gap-0.5 rounded-[8px] bg-surface-2 p-1 text-center wrap-anywhere";

export const VISUALLY_HIDDEN =
  "absolute h-px w-px overflow-hidden whitespace-nowrap [clip-path:inset(50%)]";
