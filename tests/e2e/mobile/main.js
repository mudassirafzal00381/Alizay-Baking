import { createRoot } from 'react-dom/client';
import { cakeLine, start } from '../seed.js';
import App from '../../../customer-app/App.js';

localStorage.clear(); // nothing may be left from an earlier click
start();
localStorage.setItem('@bakery_cart:customer', JSON.stringify([cakeLine]));
createRoot(document.getElementById('root')).render(<App />);
