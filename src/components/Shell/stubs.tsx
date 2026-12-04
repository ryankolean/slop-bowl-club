// Stand-ins for the C9 pages until each page task adds `src/pages/<Module>.tsx` (the router picks
// the real module up on its own).
import type { ComponentType } from "react";
import { ROUTES } from "../../contracts/constants.ts";
import { Link, type PageId } from "../../router.ts";
import { PagePlaceholder } from "./Shell.tsx";

function Placeholder(p: { id: string; title: string; body: string; build?: boolean }) {
  return (
    <PagePlaceholder testId={`page-${p.id}`} title={p.title}>
      <p>{p.body}</p>
      {p.build && <Link to={ROUTES.build}>Build a bowl</Link>}
    </PagePlaceholder>
  );
}

export const PAGE_STUBS: Record<PageId, ComponentType> = {
  landing: () => (
    <Placeholder
      id="landing"
      title="Slop bowls, built your way"
      body="Pick a base, a protein, veggies and a sauce, and watch it land."
      build
    />
  ),
  build: () => <Placeholder id="build" title="Build a bowl" body="The builder lands here soon." />,
  archetype: () => (
    <Placeholder id="archetype" title="A house bowl" body="This bowl's recipe lands here soon." />
  ),
  about: () => (
    <Placeholder id="about" title="About" body="Where the numbers and photos come from." />
  ),
  my: () => <Placeholder id="my" title="My bowls" body="Bowls you save show up here." build />,
  feed: () => <Placeholder id="feed" title="The Slop Feed" body="Coming later." />,
  published: () => <Placeholder id="published" title="A published bowl" body="Coming later." />,
};
