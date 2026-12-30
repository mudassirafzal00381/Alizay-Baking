'use client';
// The custom cake form while it is being filled in, so that a refresh loses nothing. The cake from
// the first page starts here too. It ends with this tab, and never stands in an address: it can
// hold a child's name, a mobile number and an address.
import { createStore } from './store';

export const cakeDraft = createStore('alizay_cake_draft', null, 'sessionStorage');
// On their own: when pictures do not fit into the browser's space, the words are still kept
export const cakePhotos = createStore('alizay_cake_photos', null, 'sessionStorage');

export const EMPTY = {
  step: 0, reached: 0, kind: 'cake', occasion: '', date: '', time: '', guests: '',
  pounds: null, tiers: null, // null: as suggested for the guests
  layers: '', flavour: '', filling: '', finish: '', colours: '', topping: '', message: '', allergies: '', budget: '', notes: '', answers: {},
  way: '', area: '', venue: '', address: '', landmark: '', name: '', phone: '', confirmBy: 'whatsapp',
};
export const updateDraft = (change) => cakeDraft.write({ ...EMPTY, ...cakeDraft.read(), ...change });
// A new cake from the first page: its choices win, what is known about the customer stays
export const startFrom = (cake) => updateDraft({ ...cake, kind: 'cake', step: 0, reached: 0, sent: undefined });
