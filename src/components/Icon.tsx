// Line icon set drawn to match the logo (1.6px strokes, round caps).
const P: Record<string, string> = {
  search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm10 2-4.35-4.35",
  heart: "M12 20s-7-4.35-7-10a4 4 0 0 1 7-2.65A4 4 0 0 1 19 10c0 5.65-7 10-7 10Z",
  menu: "M4 7h16M4 12h16M4 17h16",
  close: "M6 6l12 12M18 6 6 18",
  copy: "M9 9h10v10H9zM5 15V5h10",
  check: "m5 12 4.5 4.5L19 7",
  arrow: "M5 12h14m-5-5 5 5-5 5",
  external: "M14 4h6v6m0-6L10 14M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-13v4l3 2",
  shield: "M12 3 5 6v5c0 4.5 3 8.4 7 10 4-1.6 7-5.5 7-10V6l-7-3Zm-3 9 2 2 4-4",
  tag: "M3 12V4h8l10 10-8 8L3 12Zm5-4h.01",
  truck: "M3 6h11v9H3zM14 9h4l3 3v3h-7M7 18a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm10 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z",
  spark: "M12 3v4m0 10v4M3 12h4m10 0h4M6 6l2.5 2.5m7 7L18 18M6 18l2.5-2.5m7-7L18 6",
  share: "M12 3v12m0-12L8 7m4-4 4 4M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 9a7 7 0 0 1 14 0",
  mail: "M3 6h18v12H3zM3 7l9 6 9-6",
  flag: "M5 21V4m0 0h11l-2 4 2 4H5",
  // category icons
  shirt: "M8 4 4 7l2 4 2-1v10h8V10l2 1 2-4-4-3c-.5 1.5-2 2.5-4 2.5S8.5 5.5 8 4Z",
  shoe: "M3 16c0-3 1-7 2-9l4 3c2 1.5 6 2 9 3 2 .6 3 2 3 3v1H3v-1Z",
  beauty: "M9 3h6v4H9zM8 7h8v13a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V7Zm0 5h8",
  home: "M4 11 12 4l8 7v9H4v-9Zm6 9v-6h4v6",
  sofa: "M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3M3 12a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v5H3v-5Zm2 5v2m14-2v2",
  device: "M7 3h10a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Zm4 15h2",
  grocery: "M5 8h14l-1.5 12h-11L5 8Zm4 0V6a3 3 0 0 1 6 0v2",
  plane: "M10 14 3 11l1.5-1.5L11 11l4.5-6.5a1.5 1.5 0 0 1 2.5 1.5L13 12l1.5 6.5L13 20l-3-6Z",
  dining: "M7 3v8a2 2 0 0 0 2 2v8M5 3v5m4-5v5m8-5c-1.7 0-3 2.2-3 5s1 4 3 4v9",
  baby: "M12 13a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-6 8a6 6 0 0 1 12 0M10.5 9h.01M13.5 9h.01",
  paw: "M12 20c-2.5 0-5-1.5-5-4s2.5-4.5 5-4.5 5 2 5 4.5-2.5 4-5 4ZM6 10a1.5 2 0 1 0 0-.1M18 10a1.5 2 0 1 0 0-.1M9.5 6a1.5 2 0 1 0 0-.1M14.5 6a1.5 2 0 1 0 0-.1",
  wellness: "M12 20s-7-4.35-7-10a4 4 0 0 1 7-2.65A4 4 0 0 1 19 10c0 5.65-7 10-7 10Zm-4-8h2.5l1.5-2 2 4 1.5-2H16",
  sport: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3.5 9c5 0 9 4 9 9M20.5 15c-5 0-9-4-9-9",
  car: "M4 16v-4l2-5h12l2 5v4H4Zm0 0v2m16-2v2M7 13h.01M17 13h.01",
  ticket: "M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4V7Zm10 0v10",
  gift: "M4 10h16v10H4zM3 7h18v3H3zm9 0v13M12 7c-1-3-5-3-5-1s5 1 5 1Zm0 0c1-3 5-3 5-1s-5 1-5 1Z",
  pencil: "M4 20l4-1L19 8l-3-3L5 16l-1 4Zm10-13 3 3",
  basket: "M4 10h16l-2 10H6L4 10Zm4 0 3-6m5 6-3-6M9 14v3m3-3v3m3-3v3",
};

export function Icon({ name, size = 20, className, label }: { name: string; size?: number; className?: string; label?: string }) {
  const d = P[name] ?? P.tag;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round"
      className={className} aria-hidden={label ? undefined : true} role={label ? "img" : undefined} aria-label={label}>
      <path d={d} />
    </svg>
  );
}
