// Primitives gallery entry (/dev/fixture/primitives): the meter below, between and past its marks.
import { ProteinMeter } from "./ProteinMeter.tsx";

const STATES = [
  { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 },
  { kcal: 420, protein: 14, carbs: 58, fat: 12, fiber: 5 },
  { kcal: 612, protein: 32, carbs: 71, fat: 19, fiber: 7 },
  { kcal: 780, protein: 56, carbs: 64, fat: 27, fiber: 6 },
];

export default function ProteinMeterHarness() {
  return (
    <div style={{ display: "grid", gap: "var(--s-3)" }}>
      {STATES.map((macros) => (
        <ProteinMeter key={macros.protein} macros={macros} />
      ))}
    </div>
  );
}
