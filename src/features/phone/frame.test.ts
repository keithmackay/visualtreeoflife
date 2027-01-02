import { beforeEach, describe, expect, it, vi } from 'vitest';
import { anchorX, cameraLift, isPhone, showTreeView } from './frame';

describe('phone frame helpers', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('isPhone reads the phone media query', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(max-width: 760px)' }));
    expect(isPhone()).toBe(true);
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    expect(isPhone()).toBe(false);
  });

  it('showTreeView clicks the Tree tab only on a phone showing the card', () => {
    document.body.innerHTML = `<div id="app" data-view="card"><nav class="view-tabs">
      <button data-view="tree"></button><button data-view="card"></button></nav></div>`;
    const tree = document.querySelector<HTMLButtonElement>('[data-view="tree"]')!;
    const click = vi.fn();
    tree.addEventListener('click', click);
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    showTreeView();
    expect(click).not.toHaveBeenCalled();
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    showTreeView();
    expect(click).toHaveBeenCalledTimes(1);
    document.querySelector<HTMLElement>('#app')!.dataset.view = 'tree';
    showTreeView();
    expect(click).toHaveBeenCalledTimes(1);
  });

  it('cameraLift moves the taxon up by half of what a caption covers', () => {
    expect(cameraLift({ top: 0, bottom: 500 }, 300)).toBe(100);
    expect(cameraLift({ top: 0, bottom: 500 }, 600)).toBe(0);
    expect(cameraLift({ top: 0, bottom: 500 }, 500)).toBe(0);
  });

  it('cameraLift never moves the taxon more than 40% of the stage', () => {
    expect(cameraLift({ top: 0, bottom: 500 }, 20)).toBe(200);
  });

  it('anchorX mirrors where the view puts a taxon across the stage', () => {
    expect(anchorX(390, true)).toBe(64);
    expect(anchorX(390, false)).toBeCloseTo(117);
    expect(anchorX(1400, true)).toBeCloseTo(504);
    expect(anchorX(1400, false)).toBe(700);
  });
});
