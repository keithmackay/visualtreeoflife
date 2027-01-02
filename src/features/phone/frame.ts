// Helpers for features that float something over the tree on a phone (see phone.ts, which this never imports):
// the phone layout is read from the media query and from `data-view` on #app.

export const PHONE_QUERY = '(max-width: 760px)';

export const isPhone = (): boolean => typeof matchMedia === 'function' && matchMedia(PHONE_QUERY).matches;

/** On a phone showing the card tab, goes back to the tree: a tour or a journey plays over the tree only. */
export function showTreeView(): void {
  const app = document.querySelector<HTMLElement>('#app');
  if (!isPhone() || app?.dataset.view !== 'card') return;
  app.querySelector<HTMLButtonElement>('.view-tabs [data-view="tree"]')?.click();
}

/** The most the camera lifts a taxon: a caption never asks for more than this share of the stage. */
const MAX_LIFT = 0.4;

/**
 * How many pixels to move the taxon up so a caption over the foot of the tree does not hide it: half of
 * what the caption covers, so the taxon sits in the middle of what is left.
 */
export function cameraLift(stage: { top: number; bottom: number }, captionTop: number): number {
  const covered = Math.max(0, stage.bottom - captionTop);
  return Math.min(covered / 2, (stage.bottom - stage.top) * MAX_LIFT);
}

/** Where `TreeView.centerOn` puts a taxon across the stage; keep in step with it. */
export function anchorX(width: number, expanded: boolean): number {
  const narrow = width < 600;
  return expanded ? (narrow ? 64 : width * 0.36) : width * (narrow ? 0.3 : 0.5);
}
