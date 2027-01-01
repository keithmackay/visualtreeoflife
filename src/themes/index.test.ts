import { afterEach, describe, expect, it } from 'vitest';
import { Bus } from '../bus';
import { applyTheme, chooseTheme, DEFAULT_THEME, storedTheme, THEME_COOKIE, themePicker, THEMES } from './index';

const forget = (): void => {
  document.cookie = `${THEME_COOKIE}=; Max-Age=0; Path=/`;
};

describe('looks', () => {
  afterEach(forget);

  it('defaults to steampunk, which leads the list', () => {
    forget();
    expect(DEFAULT_THEME).toBe('steampunk');
    expect(THEMES[0]?.id).toBe('steampunk');
    expect(storedTheme()).toBe('steampunk');
  });

  it('does not remember a look that was only applied', () => {
    applyTheme('modern');
    expect(document.documentElement.dataset.theme).toBe('modern');
    expect(document.cookie).not.toContain(THEME_COOKIE);
    expect(storedTheme()).toBe('steampunk');
  });

  it('remembers the look a visitor picks in a cookie, and tells the app', () => {
    const bus = new Bus();
    const seen: string[] = [];
    bus.on('theme', (id) => seen.push(id));
    const picker = themePicker(bus).querySelector('select')!;
    expect([...picker.options].map((o) => o.value)[0]).toBe('steampunk');
    picker.value = 'atomic';
    picker.dispatchEvent(new Event('change'));
    expect(document.cookie).toContain(`${THEME_COOKIE}=atomic`);
    expect(storedTheme()).toBe('atomic');
    expect(seen).toEqual(['atomic']);
  });

  it('ignores a cookie naming a look that does not exist', () => {
    document.cookie = `${THEME_COOKIE}=vaporwave; Path=/`;
    expect(storedTheme()).toBe('steampunk');
    chooseTheme('vaporwave');
    expect(storedTheme()).toBe('steampunk');
  });
});
