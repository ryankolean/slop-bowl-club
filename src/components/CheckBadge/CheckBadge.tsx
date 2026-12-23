// The drawn check on anything picked (spec, States: Selected): ingredient cards, filter chips and
// sauce chips. Decorative: `aria-pressed` carries the state. The caller's class sets size and place.
import styles from "./CheckBadge.module.css";

export function CheckBadge({
  className,
  testId,
}: {
  className?: string | undefined;
  testId?: string | undefined;
}) {
  return (
    <span
      aria-hidden="true"
      className={`${styles["badge"]} frame-circle ${className ?? ""}`}
      data-testid={testId}
    >
      <svg viewBox="0 0 24 24" focusable="false">
        <path d="M6.2 12.9c1.6 1 2.9 2.4 3.9 4.2 1.9-4.3 4.4-7.7 7.8-10.4" />
      </svg>
    </span>
  );
}
