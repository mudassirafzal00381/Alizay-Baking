import { ACCOUNT_WORDS, CANCEL_WORDS, cancelRows, CHANGE_WORDS, DEPOSIT_BACK, depositWords, POLICY_DATE, PROBLEM_WORDS } from '../../../../customer-app/src/utils/shopFacts.js';
import Table from '../../components/Table';
import Words from '../../components/Words';
import { getShop } from '../../lib/shop';
import { pageInfo } from '../../lib/site';

export const metadata = pageInfo({ title: 'Refund and cancellation', path: '/refunds', description: 'Until when you can cancel or change an order, what happens with an advance, and what to do when something is wrong.' });

const Refunds = async () => {
  const deposit = depositWords((await getShop()).settings);
  return (
    <Words title="Refund and cancellation" from={POLICY_DATE} orders parts={[
      ['Cancelling', CANCEL_WORDS, 'With an account: open "My orders", choose the order and press "Cancel order". Without an account: write to us on WhatsApp with your order number.'],
      ['Changes after we have confirmed it', CHANGE_WORDS],
      ...(deposit ? [['Advance', deposit, DEPOSIT_BACK, ACCOUNT_WORDS]] : []),
      ['When something is wrong', PROBLEM_WORDS],
    ]}>
      <Table label="Until when you can cancel or change" head={['What', 'Cancel', 'Change']} rows={cancelRows()} />
    </Words>
  );
};
export default Refunds;
