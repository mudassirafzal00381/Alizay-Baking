import { ABOUT_FIELDS, REVIEW_SOURCES } from '../../customer-app/src/utils/ourWork.js';

const text = (value) => String(value ?? '').trim();
const isLink = (value) => { try { return new URL(value).protocol === 'https:'; } catch { return false; } };

// Empty means "not known", and then the website does not mention it
const NUMBERS = [['pounds', 'weight', 200, false], ['serves', 'number of people', 2000, true], ['price', 'price', 10000000, true], ['tiers', 'number of tiers', 10, true]];

// { problem } or { data } for one cake of the portfolio
export const prepareWork = (form, hasPhoto) => {
  if (!text(form.title)) return { problem: 'Please enter a name for the cake.' };
  const data = { title: text(form.title), occasion: text(form.occasion), flavour: text(form.flavour), atEvent: form.atEvent === true, ownWork: form.ownWork === true, shown: form.shown === true };
  for (const [key, name, most, whole] of NUMBERS) {
    const value = text(form[key]) === '' ? 0 : Number(form[key]);
    if (!(value >= 0) || value > most || (whole && !Number.isInteger(value))) return { problem: `Please check the ${name}, or leave it empty.` };
    data[key] = value;
  }
  if (data.shown && !hasPhoto) return { problem: 'Please choose a photo before you show this cake on the website.' };
  if (data.shown && !data.ownWork) return { problem: 'Only cakes that you made yourself may be shown. Please tick that this cake and photo are yours.' };
  return { data };
};

// { problem } or { data } for a review that was written somewhere else. It always waits for approval.
export const prepareReview = (form, uid) => {
  if (!text(form.userName)) return { problem: 'Please enter the name of the customer.' };
  if (!text(form.comment)) return { problem: 'Please enter what the customer wrote.' };
  if (!REVIEW_SOURCES.includes(form.source)) return { problem: 'Please choose where the customer wrote this.' };
  if (text(form.sourceLink) && !isLink(text(form.sourceLink))) return { problem: 'The link to the review must start with https://' };
  if (form.customerAgreed !== true) return { problem: 'Please ask the customer first if you may show the review, and then tick the box.' };
  return {
    data: {
      userName: text(form.userName), comment: text(form.comment), occasion: text(form.occasion), source: form.source, sourceLink: text(form.sourceLink),
      ...(form.rating ? { rating: Number(form.rating) } : {}),
      customerAgreed: true, addedBy: uid, isApproved: false, status: 'Pending',
    },
  };
};

export const prepareAbout = (form) => ({ name: text(form.name), ...Object.fromEntries(ABOUT_FIELDS.map(([key]) => [key, text(form[key])])) });
