// W20 D in the `primitives` fixture: the toast copy as a static stack, plus buttons that raise the
// real toast through toast() so hover, focus and Undo can be tried by hand.
import { ToastHost } from "./ToastHost.tsx";
import { toast } from "./store.ts";
import styles from "./Toast.module.css";

const SAMPLES = [
  "Link copied",
  "Saved to My bowls",
  "Couldn't copy. Press and hold the link instead.",
  "Bowl's full, chef.",
];
const UNDO_SAMPLES = ["Removed broccoli.", "Rolled a new bowl."];

export default function ToastHarness() {
  return (
    <div className={styles["harness"]}>
      {SAMPLES.map((text) => (
        <div key={text} className={`${styles["toast"]} frame-pill`}>
          <span>{text}</span>
        </div>
      ))}
      {UNDO_SAMPLES.map((text) => (
        <div key={text} className={`${styles["toast"]} frame-pill`}>
          <span>{text}</span>
          <span className={styles["action"]}>Undo</span>
        </div>
      ))}
      <div className={styles["harnessButtons"]}>
        <button
          type="button"
          onClick={() => {
            toast({ text: "Link copied" });
          }}
        >
          Show a toast
        </button>
        <button
          type="button"
          onClick={() => {
            toast({
              text: "Removed broccoli.",
              undo: () => {
                toast({ text: "Back in" });
              },
            });
          }}
        >
          Show an Undo toast
        </button>
      </div>
      <ToastHost />
    </div>
  );
}
