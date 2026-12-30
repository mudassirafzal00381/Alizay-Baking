'use client';
import { useEffect, useRef } from 'react';

// A plain form that opens /menu with the choices in the address; it also works before the page
// is ready. Empty fields are left out, so that the address stays short.
const MenuFinder = ({ filters, list, sorts, count }) => {
  const form = useRef(null);
  useEffect(() => {
    const element = form.current;
    const tidy = ({ formData }) => [...formData.entries()].forEach(([key, value]) => { if (!String(value).trim()) formData.delete(key); });
    element.addEventListener('formdata', tidy);
    return () => element.removeEventListener('formdata', tidy);
  }, []);
  const selects = [...list.map(({ key, label, any, choices }) => [key, label, any, choices]), ['sort', 'Sort by', 'Suggested', sorts]];
  return (
    <form ref={form} className="finder" action="/menu" role="search" aria-label="Find in the menu" autoComplete="off">
      <div className="search">
        <label htmlFor="find">Search the menu</label>
        <input id="find" name="q" type="search" defaultValue={filters.q || ''} placeholder="Birthday, chocolate, cupcake" maxLength={80} />
        <button type="submit">Search</button>
      </div>
      <details className="filters">
        <summary>Filter and sort{count > 0 ? ` (${count})` : ''}</summary>
        <div>
          {selects.map(([key, label, any, choices]) => (
            <label key={key}><span>{label}</span>
              <select name={key} defaultValue={filters[key] || ''}><option value="">{any}</option>{choices.map(([value, words]) => <option key={value} value={value}>{words}</option>)}</select>
            </label>
          ))}
          <button className="main" type="submit">Show results</button>
        </div>
      </details>
    </form>
  );
};
export default MenuFinder;
