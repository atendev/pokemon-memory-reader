import { BODY_MUTED, READABLE, TITLE } from "./ui";

/** Stands in for a screen whose ticket hasn't landed. */
export function Placeholder({ title }: { title: string }) {
  return (
    <section className={READABLE} aria-labelledby="placeholder-title">
      <h2 id="placeholder-title" className={TITLE}>
        {title}
      </h2>
      <p className={BODY_MUTED}>This screen isn't built yet.</p>
    </section>
  );
}
