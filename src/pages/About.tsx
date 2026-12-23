// /about (C9, T42): the spec's Operations checklist for the About page: what is stored, Turnstile,
// no cookies or accounts, retention, removal requests, approximate data, the legend and credits.
// Credits come from the generated src/art/credits.json, so kit tasks never edit this page.
import type { ReactNode } from "react";
import credits from "../art/credits.json";
import type { CreditLine } from "../art/types.ts";
import { SOUND_CREDITS } from "../audio/credits.ts";
import { ALLERGENS, ROUTES, STORAGE_KEYS } from "../contracts/constants.ts";
import { ALLERGEN_INFO, AllergenTag, NO_ALLERGENS } from "../components/AllergenTags/index.ts";
import type { IconKind } from "../components/AllergenTags/index.ts";
import { RELOADED_KEY } from "../platform/recovery.ts";
import { Link } from "../router.ts";
import styles from "./About.module.css";

const REPO = "https://github.com/ryankolean/slop-bowl-club";

/** The public removal form; issues keep the owner's email address off the site. */
export const REMOVAL_URL = `${REPO}/issues/new?template=removal.yml`;

const CREDITS = credits as readonly CreditLine[];

const LOCAL: readonly [string, string][] = [
  [STORAGE_KEYS.local.myBowls, "the bowls you save: name, date and share code"],
  [STORAGE_KEYS.local.filters, "your diet and allergen filters"],
  [STORAGE_KEYS.local.anonId, "a random anonymous id, made on your first visit"],
  [STORAGE_KEYS.local.uploaded, "codes of bowls whose preview image this browser already sent"],
  [STORAGE_KEYS.local.sound, "sound on or off"],
  [STORAGE_KEYS.local.shortcuts, "whether you have seen the keyboard shortcuts"],
  [STORAGE_KEYS.local.installSnoozeUntil, "when to ask about adding the app to your home screen"],
];

const SESSION: readonly [string, string][] = [
  [STORAGE_KEYS.session.draft, "the bowl you are building, so a reload keeps it (this tab only)"],
];

const LEGEND_ROWS: readonly IconKind[] = [...ALLERGENS, "none"];
// Same title as the Legend sheet; importing it from Legend would pull GSAP (Sheet, Popover) into
// the initial bundle for one string.
const LEGEND_TITLE = "Allergen tags";

function Section(p: { id: string; title: string; children: ReactNode }) {
  return (
    <section
      className={styles["section"]}
      aria-labelledby={`about-${p.id}`}
      data-testid={`about-section-${p.id}`}
    >
      <h3 className={styles["heading"]} id={`about-${p.id}`}>
        {p.title}
      </h3>
      {p.children}
    </section>
  );
}

function Keys({ rows }: { rows: readonly [string, string][] }) {
  return (
    <ul className={styles["keys"]}>
      {rows.map(([key, what]) => (
        <li key={key}>
          <code className={styles["key"]}>{key}</code> {what}
        </li>
      ))}
    </ul>
  );
}

function Credit({ c }: { c: CreditLine }) {
  const license = c.license_url ? (
    <a href={c.license_url} rel="license noreferrer" target="_blank">
      {c.license}
    </a>
  ) : (
    c.license
  );
  const source = c.source.startsWith("https://") ? (
    <a href={c.source} rel="noreferrer" target="_blank">
      source
    </a>
  ) : (
    c.source
  );
  return (
    <li className={styles["credit"]} data-credit={c.id}>
      <strong>{c.id}</strong>
      {c.title ? `: ${c.title}` : ""}
      {c.author ? `, by ${c.author}` : ""}. {license}, {source}.
      {c.placeholder ? " (stand-in art)" : ""}
    </li>
  );
}

export function About() {
  return (
    <article className={styles["page"]} data-testid="page-about">
      <h2 className={styles["title"]}>About Slop Bowl Club</h2>
      <p className={styles["lede"]}>
        A toy for building bowls. No sign-up, no tracking you around the web. Here is what it keeps
        and why.
      </p>

      <Section id="stored" title="What we keep">
        <p>In your browser (localStorage, stays until you clear site data):</p>
        <Keys rows={LOCAL} />
        <p>In your browser for this tab only (sessionStorage):</p>
        <Keys rows={SESSION} />
        <p>On our server:</p>
        <ul className={styles["list"]}>
          <li>
            Your anonymous id, only as an HMAC (a keyed hash). We cannot turn it back into the id.
          </li>
          <li>Ratings and published bowls, once the Slop Feed is live, and only if you post.</li>
          <li>Preview images for share links, one per unique bowl code.</li>
          <li>Daily counts of things like &quot;bowl revealed&quot;, never per person.</li>
        </ul>
        <p>
          One more for this tab only: <code className={styles["key"]}>{RELOADED_KEY}</code> notes
          that a page went missing after an update, so the tab reloads once and not forever.
        </p>
      </Section>

      <Section id="cookies" title="No cookies, no accounts">
        <p>
          There are no cookies and no accounts. The anonymous id above is browser storage, not a
          cookie: clear this site&apos;s data and it is gone. Visit counts come from Cloudflare Web
          Analytics, which is cookieless too.
        </p>
      </Section>

      <Section id="turnstile" title="Bot check">
        <p>
          Before anything is saved on our server (a preview image, a published bowl, a rating),
          Cloudflare Turnstile runs an invisible check that you are a person and not a script. It
          only runs for those saves.
        </p>
      </Section>

      <Section id="retention" title="How long things stay">
        <ul className={styles["list"]}>
          <li>Published bowls, ratings and preview images: until removed.</li>
          <li>Rate-limit records: 48 hours.</li>
          <li>Events: daily totals only.</li>
        </ul>
      </Section>

      <Section id="removal" title="Want something taken down?">
        <p>
          Open a removal request on GitHub with the link to the bowl or image. No email needed.
          GitHub issues are public, so leave personal details out.
        </p>
        <p>
          <a
            className={`${styles["action"]} frame-pill`}
            href={REMOVAL_URL}
            rel="noreferrer"
            target="_blank"
            data-testid="about-removal-link"
          >
            Request a removal
          </a>
        </p>
      </Section>

      <Section id="approximate" title="The numbers are estimates">
        <p>
          Nutrition and allergen data are approximate. Portions, recipes and brands vary, so treat
          the macros as a ballpark and always check labels if allergies matter to you.
        </p>
      </Section>

      <Section id="legend" title={LEGEND_TITLE}>
        <ul className={styles["legend"]} data-testid="about-legend">
          {LEGEND_ROWS.map((kind) => (
            <li key={kind} className={styles["legendRow"]} data-legend-row={kind}>
              <AllergenTag kind={kind} />
              <span className={styles["muted"]} data-description>
                {(kind === "none" ? NO_ALLERGENS : ALLERGEN_INFO[kind]).description}
              </span>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="credits" title="Credits">
        <p>
          Sounds: {SOUND_CREDITS.source}. {SOUND_CREDITS.license}.
        </p>
        <details className={styles["details"]} data-testid="about-credits">
          <summary className={styles["summary"]}>Photos and art ({CREDITS.length})</summary>
          <ul className={styles["credits"]}>
            {CREDITS.map((c) => (
              <Credit key={c.id} c={c} />
            ))}
          </ul>
        </details>
        <p>
          The code is open on <a href={REPO}>GitHub</a>.
        </p>
      </Section>

      <p>
        <Link to={ROUTES.build} className={`${styles["action"]} frame-pill`}>
          Build a bowl
        </Link>
      </p>
    </article>
  );
}

export default About;
