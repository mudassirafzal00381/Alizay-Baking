import { redirect } from 'next/navigation';

// Until the owner has chosen a design
const Home = () => redirect('/design');
export default Home;
