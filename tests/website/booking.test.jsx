// @vitest-environment jsdom
// Phase 2 of the website: days that cannot be chosen, "Order by", guests, summary and WhatsApp
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CheckoutForm from '../../website/src/components/CheckoutForm.js';
import Confirmation from '../../website/src/components/Confirmation.js';
import Advance from '../../website/src/components/Advance.js';
import { clearCart, addToCart, setWay } from '../../website/src/lib/client/cart.js';
import { lastOrder } from '../../website/src/lib/client/lastOrder.js';
import { orderQuestion } from '../../website/src/lib/format.js';
import { toMenu, toProduct, toRules } from '../../website/src/lib/shop.js';
import { dayChoices, dayOptions, orderBy } from '../../website/src/lib/slots.js';

const { submit, ask, session } = vi.hoisted(() => ({ submit: vi.fn(), ask: vi.fn(async () => ({ days: [], full: [] })), session: { current: {} } }));
vi.mock('../../website/node_modules/next/link.js', () => ({ default: ({ prefetch: _, ...rest }) => <a {...rest} /> }));
vi.mock('../../website/node_modules/next/image.js', () => ({ default: ({ src, alt }) => <img src={src} alt={alt} /> }));
vi.mock('../../website/node_modules/next/navigation.js', () => ({ useRouter: () => ({ push: () => {}, refresh: () => {} }) }));
vi.mock('../../website/src/lib/client/server', () => ({ submitOnce: submit, askServer: ask }));
vi.mock('../../website/src/lib/client/session', () => ({ useSession: () => session.current }));
vi.mock('../../website/src/lib/client/account', () => ({ addAddress: async () => {}, updateAddress: async () => {}, watchAddresses: () => () => {} }));

const SETTINGS = { openTime: '09:00', closeTime: '21:00' };
const now = new Date('2026-12-30T07:00:00Z'); // 12 o'clock in Pakistan
const line = (extra = {}, custom = false) => ({ product: { category: 'Cakes', ...extra }, custom });
const wedding = line({ category: 'wedding cakes' });
const noteOf = (days, value) => days.find((day) => day.value === value)?.note;

describe('days', () => {
  it('are 7 for normal items and 90 for event cakes, and say why one cannot be chosen', () => {
    const settings = { ...SETTINGS, closedDates: [{ date: '2027-01-02', reason: 'Family wedding' }, { date: '2027-01-03' }] };
    const normal = dayOptions(settings, [line()], ['2027-01-04'], now);
    expect([normal[0].value, normal.at(-1).value]).toEqual(['2026-12-30', '2027-01-06']);
    expect(normal.map(({ note }) => note)).toEqual(['too soon', '', '', 'closed: Family wedding', 'closed', 'fully booked', '', '']);
    expect(dayOptions(settings, [line(), wedding], [], now).at(-1).value).toBe('2027-03-30');
  });
  it('use the longest time in a mixed cart', () => {
    const days = dayOptions(SETTINGS, [line(), wedding], [], now);
    expect([noteOf(days, '2027-01-01'), noteOf(days, '2027-01-02')]).toEqual(['too soon', '']);
  });
  it('use the calendar of Pakistan', () => {
    expect(dayOptions(SETTINGS, [line()], [], new Date('2026-12-30T19:30:00Z'))[0].value).toBe('2026-12-31');
  });
});

describe('Order by', () => {
  it('says until when for the next day, and goes on to the day after', () => {
    expect(orderBy(SETTINGS, 24, [], now)).toEqual({ time: '8:00 PM today', day: 'Thursday 31 December' });
    expect(orderBy(SETTINGS, 24, [], new Date('2026-12-30T16:00:00Z'))).toEqual({ time: '8:00 PM tomorrow', day: 'Friday 1 January' });
    expect(orderBy(SETTINGS, 72, [], now)).toEqual({ time: '8:00 PM today', day: 'Saturday 2 January' });
  });
  it('skips closed and full days, and uses the last slot', () => {
    expect(orderBy({ ...SETTINGS, closedDates: [{ date: '2026-12-31' }] }, 24, ['2027-01-01'], now).day).toBe('Saturday 2 January');
    expect(orderBy({ deliverySlots: [{ from: '10:00', to: '13:00' }, { from: '16:00', to: '19:00' }] }, 24, [], now).time).toBe('4:00 PM today');
  });
});

it('gives the browser what it needs, but not how many orders a day has', () => {
  const settings = { ...SETTINGS, maxOrdersPerDay: 25, orderDays: 14 };
  expect(toRules(settings)).toMatchObject({ limitDays: true, orderDays: 14 });
  expect(JSON.stringify(toRules(settings))).not.toContain('25');
  expect(toProduct({ id: 'a', name: 'Royal', category: 'wedding cakes', price: 1 }, settings)).toMatchObject({ leadHours: 72, facts: { lead: expect.stringContaining('3 days') } });
});

describe('checkout', () => {
  const product = toProduct({ id: 'cake', name: 'Truffle', category: 'Cakes', price: 1000, priceUnit: 'lb', image: 'https://example.test/a.png' }, SETTINGS);
  const weddingCake = toProduct({ id: 'royal', name: 'Royal', category: 'Wedding Cakes', price: 2000, priceUnit: 'lb' }, SETTINGS);
  const menu = toMenu([product, weddingCake]);
  const open = (settings = SETTINGS) => render(<CheckoutForm menu={menu} rules={toRules(settings)} areas={[]} address="Shop 1" whatsapp="https://wa.me/923000000000" advance={{}} />);
  const put = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
  const fill = (day = 2) => {
    put('Name', 'Nida'); put('Mobile number', '0300-1234567'); put('Address', 'House 1'); put('City', 'Rawalpindi');
    put('Day', dayChoices(1, day)[0].value);
    put('Time', screen.getByLabelText('Time').querySelectorAll('option:not([disabled])')[1].value);
  };
  beforeEach(() => {
    process.env.SHOP_DATABASE = 'local';
    vi.stubGlobal('fetch', async () => new Response('{}')); // the count of visits
    cleanup(); clearCart(); lastOrder.write(null); submit.mockReset(); ask.mockClear();
    submit.mockResolvedValue({ orderNumber: 'AB-1001', status: 'awaiting_confirmation', totalAmount: 2300, advanceRequired: 0 });
    session.current = { status: 'out', user: null, profile: null };
    setWay('delivery');
    addToCart({ productId: 'cake', name: 'Truffle', quantity: 1, customization: { size: '2lb', message: 'Happy Birthday' } });
  });

  it('lets a guest order without a code, and shows photo, weight, message, date and time before and after', async () => {
    const view = open();
    expect(screen.queryByText(/code/i)).toBeNull();
    fill();
    const summary = view.container.querySelector('.summary');
    expect(summary.querySelector('img').src).toContain('cake');
    expect(summary.textContent).toMatch(/2 lb.*Happy Birthday/);
    expect(view.container.querySelector('.bill').textContent).toContain(screen.getByLabelText('Time').value.slice(0, 5));
    fireEvent.click(screen.getByLabelText('WhatsApp'));
    fireEvent.click(screen.getByRole('button', { name: /Place order/ }));
    await waitFor(() => expect(lastOrder.read()?.orderNumber).toBe('AB-1001'));
    expect(submit).toHaveBeenCalledTimes(1);
    expect(submit.mock.calls[0].slice(0, 2)).toEqual(['placeOrder', 'guest']);
    expect(submit.mock.calls[0][2]).toMatchObject({ confirmBy: 'whatsapp', userPhone: '03001234567', expectedTotal: 2300 });
    expect(submit.mock.calls[0][2]).not.toHaveProperty('trap');
    cleanup();
    const after = render(<Confirmation whatsapp="https://wa.me/923000000000" />);
    expect(after.container.textContent).toMatch(/AB-1001.*Awaiting confirmation/s);
    const text = new URL(screen.getByRole('link', { name: 'Confirm on WhatsApp' }).href).searchParams.get('text');
    expect(text).toMatch(/confirm my order AB-1001.*1 x Truffle.*Happy Birthday.*Delivery: .*Total: PKR 2,300/s);
  });

  it('sends no confirmBy for a customer with a login', async () => {
    session.current = { status: 'in', user: { uid: 'u1' }, profile: { name: 'Sara', phone: '03001234567' } };
    open(); fill();
    expect(screen.queryByLabelText('Phone call')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Place order/ }));
    await waitFor(() => expect(submit).toHaveBeenCalled());
    expect(submit.mock.calls[0][1]).toBe('u1');
    expect(submit.mock.calls[0][2]).not.toHaveProperty('confirmBy');
  });

  it('has a hidden field for robots', async () => {
    const view = open(); fill();
    const trap = view.container.querySelector('.trap input');
    expect(trap.tabIndex).toBe(-1);
    fireEvent.change(trap, { target: { value: 'x' } });
    fireEvent.click(screen.getByRole('button', { name: /Place order/ }));
    await waitFor(() => expect(submit.mock.calls[0][2].trap).toBe('x'));
  });

  it('disables days that are too soon, closed or full, and names the slowest item', async () => {
    addToCart({ productId: 'royal', name: 'Royal', quantity: 1, customization: { size: '5lb' } });
    const day = (n) => dayChoices(1, n)[0].value;
    ask.mockResolvedValue({ days: [day(6)], full: [] });
    open({ ...SETTINGS, maxOrdersPerDay: 5, closedDates: [{ date: day(5), reason: 'Eid' }] });
    const box = () => screen.getByLabelText('Day'); // 90 days: a calendar and not a long list
    expect([box().type, box().max]).toEqual(['date', day(90)]);
    expect([day(3), day(4)]).toContain(box().min); // late in the evening it is the day after
    const answer = async (n, words) => { put('Day', day(n)); await waitFor(() => expect(screen.queryByText(/is not possible/)?.textContent || '').toMatch(words)); };
    await answer(1, /is not possible \(too soon\)\. Please choose another day/);
    await answer(5, /\(closed: Eid\)/);
    await answer(6, /\(fully booked\)/);
    expect(screen.getByLabelText('Time').disabled).toBe(true);
    await answer(60, /^$/);
    expect(screen.getByLabelText('Time').disabled).toBe(false);
    expect(screen.getByText(/Royal needs the longest: 3 days/)).toBeTruthy();
  });

  it('takes the day away when the server says that it is closed', async () => {
    submit.mockRejectedValue(Object.assign(new Error('We are closed on this day (Eid).'), { details: { reason: 'closed' } }));
    open(); fill();
    fireEvent.click(screen.getByRole('button', { name: /Place order/ }));
    await screen.findByText(/closed on this day/);
    expect(screen.getByLabelText('Day').value).toBe('');
  });

  it('adds no delivery fee and asks for no address until delivery or pickup is chosen', async () => {
    setWay('');
    const view = open();
    const bill = () => view.container.querySelector('.bill').textContent;
    expect(bill()).toMatch(/Not chosen yet/);
    expect(bill()).not.toContain('300');
    expect(screen.queryByLabelText('Address')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Place order' }));
    expect(await screen.findByText('Please choose delivery or pickup.')).toBeTruthy();
    expect(submit).not.toHaveBeenCalled();
    fireEvent.click(screen.getByLabelText('Home delivery'));
    expect(bill()).toMatch(/PKR 300.*PKR 2,300/);
    fireEvent.click(screen.getByLabelText('I collect it'));
    expect(bill()).toMatch(/Pickup from the bakery.*PKR 2,000$|Free.*PKR 2,000/);
    expect(bill()).not.toContain('300');
  });

  it('shows the advance and the balance of a custom cake', () => {
    clearCart();
    addToCart({ productId: 'cake', name: 'Truffle', quantity: 1, customization: { size: '2lb', designImageUrl: 'data:image/png;base64,AAAA' } });
    const view = open();
    fireEvent.click(screen.getByLabelText('I collect it'));
    expect(view.container.querySelector('.bill').textContent).toMatch(/Advance to pay now \(50%\).*1,000.*Balance in cash.*1,000/);
  });
});

it('shows if the advance is pending, received or confirmed, and never an invented account', () => {
  const text = (order) => { cleanup(); return render(<Advance order={{ status: 'confirmed', totalAmount: 5000, advanceRequired: 2500, ...order }} />).container.textContent; };
  expect(text({})).toMatch(/Pending.*2,500.*We send you our payment account/);
  expect(text({ depositReported: true })).toContain('Received, we are checking it');
  expect(text({ advancePaid: 2500 })).toMatch(/has arrived.*Confirmed/);
  expect(text({ advanceRequired: 0 })).toBe('');
});

it('writes no address into the WhatsApp message', () => {
  const text = orderQuestion('AB-1', [{ quantity: 1, name: 'Cake', details: '2 lb' }], { type: 'pickup', date: '2027-01-02', time: '5:00 PM', totalAmount: 4000, advanceRequired: 2000, deliveryAddress: 'House 9' });
  expect(text).toMatch(/Pickup: Saturday 2 January, 5:00 PM\nTotal: PKR 4,000\nAdvance: PKR 2,000, balance: PKR 2,000/);
  expect(text).not.toContain('House 9');
});
