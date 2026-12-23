// The header's three icons, drawn at 28 px with the same uneven 2 px pen line as the allergen icons.
// Decorative: each control carries its own accessible name.
const PATHS = {
  // A steaming bowl.
  bowl: "M3.2 13.2c7-.7 14.6-.6 21.6.1M4.4 13.4c.3 4.9 3.1 8.5 6.9 9.5 2 .4 4 .4 5.8-.1 3.8-1.1 6.4-4.6 6.6-9.4M10.5 25.3c2.3.4 4.8.3 7-.1M11.1 9.5c-1.5-1.5 1.2-2.8 0-4.6M16.8 9.4c-1.4-1.5 1.2-2.8.1-4.7",
  soundOn:
    "M4 10.9c1.6.2 3.1.1 4.6 0 1.9-1.5 3.6-3.1 5.6-4.6.4 5.1.4 10.3 0 15.4-2-1.4-3.7-3-5.6-4.5-1.5-.1-3-.1-4.6.1-.3-2.1-.2-4.3 0-6.4zM18.1 10.7c1.6 2 1.6 4.7.1 6.8M21.5 7.8c3 3.6 3 9 .1 12.6",
  soundOff:
    "M4 10.9c1.6.2 3.1.1 4.6 0 1.9-1.5 3.6-3.1 5.6-4.6.4 5.1.4 10.3 0 15.4-2-1.4-3.7-3-5.6-4.5-1.5-.1-3-.1-4.6.1-.3-2.1-.2-4.3 0-6.4zM18.7 11.1c2 1.8 3.8 3.7 5.6 5.8M24.2 11c-1.8 1.9-3.6 3.9-5.5 5.9",
  back: "M23.4 14.2c-6.1-.3-12.2-.2-18.3-.1M11.5 7.3c-2.1 2.4-4.3 4.6-6.8 6.8 2.5 2 4.8 4.2 7 6.6",
} as const;

export function HeaderIcon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg
      viewBox="0 0 28 28"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
