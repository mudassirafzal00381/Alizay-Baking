// @vitest-environment jsdom
// Two sections of the first page move when they are seen: never before their pictures are there, and never hidden for good
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Reveal from '../../website/src/components/Reveal.js';

let see;
const show = () => render(<Reveal className="box"><img alt="" src="/cakes/wedding.webp" /></Reveal>).container.firstChild;
const seen = (yes) => act(async () => see([{ isIntersecting: yes }]));
const picture = (box, complete) => Object.defineProperty(box.querySelector('img'), 'complete', { value: complete });
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('IntersectionObserver', class { constructor(tell) { see = tell; } observe() {} disconnect() {} });
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('a section that moves when it is seen', () => {
  it('waits until it is seen and its picture has arrived', async () => {
    const box = show();
    picture(box, false);
    await seen(false);
    expect(box.className).toBe('box wait');
    await seen(true);
    expect(box.className).toBe('box wait');
    await act(async () => { box.querySelector('img').dispatchEvent(new Event('load')); });
    expect(box.className).toBe('box go');
    act(() => vi.advanceTimersByTime(2600));
    expect(box.className).toBe('box go still');
  });
  it('starts at once when the picture is already there, and also when it never comes', async () => {
    const quick = show();
    picture(quick, true);
    await seen(true);
    expect(quick.className).toContain('go');
    cleanup();
    const slow = show();
    picture(slow, false);
    await seen(true);
    act(() => vi.advanceTimersByTime(6000));
    expect(slow.className).toContain('go');
  });
  it('hides nothing for visitors who want less movement, or in an old browser', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    expect(show().className).toBe('box');
    cleanup();
    delete window.IntersectionObserver;
    expect(show().className).toBe('box');
  });
});
