'use client';
import { useEffect, useState } from 'react';
import { askServer } from '../lib/client/server';
import { useReady } from '../lib/client/useReady';
import { orderBy } from '../lib/slots';

// "Order by 8:00 PM today for Thursday, 31 December." Counted in the browser: a saved page would show an old time.
const OrderBy = ({ rules, hours }) => {
  const ready = useReady();
  const [full, setFull] = useState([]);
  useEffect(() => {
    if (!rules.limitDays) return undefined;
    let current = true;
    askServer('fullSlots', {}).then(({ days }) => { if (current) setFull(days || []); }).catch(() => {});
    return () => { current = false; };
  }, [rules.limitDays]);
  const found = ready ? orderBy(rules, hours, full) : null;
  return <p className="order-by">{found && <>Order by <b>{found.time}</b> for <b>{found.day}</b>.</>}</p>;
};
export default OrderBy;
