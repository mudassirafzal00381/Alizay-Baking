'use client';
import { useEffect, useRef } from 'react';

const LONGEST = 6000; // on a very slow connection the section appears without its pictures
const arrived = (image) => (image.complete ? undefined : new Promise((done) => ['load', 'error'].forEach((name) => image.addEventListener(name, done, { once: true }))));

// Starts the movement of a section when it comes into view and its pictures are there, once. Until then
// its CSS waits (`wait`); without JavaScript, or for visitors who want less movement, everything simply stands there.
const Reveal = ({ as: Tag = 'div', className = '', children, ...rest }) => {
  const box = useRef(null);
  useEffect(() => {
    const element = box.current;
    if (!window.IntersectionObserver || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const timers = [];
    const later = (work, time) => timers.push(setTimeout(work, time));
    let gone = false;
    const start = () => {
      if (gone || !element.classList.contains('wait')) return;
      element.classList.replace('wait', 'go');
      later(() => element.classList.add('still'), 2600); // what changes later has not to wait for its turn
    };
    element.classList.add('wait');
    const watcher = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      watcher.disconnect();
      later(start, LONGEST);
      Promise.all([...element.querySelectorAll('img')].map(arrived)).then(start);
    }, { threshold: 0.35 });
    watcher.observe(element);
    return () => { gone = true; watcher.disconnect(); timers.forEach(clearTimeout); element.classList.remove('wait', 'go', 'still'); };
  }, []);
  return <Tag ref={box} className={className} {...rest}>{children}</Tag>;
};
export default Reveal;
