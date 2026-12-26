'use client';
const Problem = ({ reset }) => <div className="band narrow"><h1>This page could not be opened</h1><p>Please check your internet and try again. Your cart is safe.</p><button className="main" type="button" onClick={() => reset()}>Try again</button></div>;
export default Problem;
