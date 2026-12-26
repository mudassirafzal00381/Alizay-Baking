import Link from 'next/link';
import Search from '../components/Search';

export const metadata = { title: 'Page not found', robots: { index: false } };

const NotFound = () => <div className="band narrow"><h1>This page does not exist</h1><p>Perhaps the cake is no longer on the menu. Look for something else:</p><Search /><p><Link href="/menu">See the whole menu</Link></p></div>;
export default NotFound;
