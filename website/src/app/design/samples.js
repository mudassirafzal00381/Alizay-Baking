// Example menu for choosing a design. The finished website uses getShop() in src/lib/shop.js.
import truffle from '../../../../customer-app/assets/products/chocolate_truffle.png';
import donut from '../../../../customer-app/assets/products/pink_donut.png';
import velvet from '../../../../customer-app/assets/products/rose_velvet_cupcake.png';
import wedding from '../../../../customer-app/assets/products/royal_wedding_cake.png';
import anniversarySticker from '../../../../customer-app/assets/categories/anniversary_cake.png';
import babySticker from '../../../../customer-app/assets/categories/baby_cake.png';
import cookieSticker from '../../../../customer-app/assets/categories/cookies.png';
import brownieSticker from '../../../../customer-app/assets/categories/tasty_brownie.png';
import weddingSticker from '../../../../customer-app/assets/categories/pink_wedding_cake.png';
import chocolateSticker from '../../../../customer-app/assets/categories/chocolate_cake.png';
import { DELIVERY_CHARGES } from '../../../../customer-app/src/constants/orderConstants.js';
import { toProduct } from '../../lib/shop.js';

export { default as logo } from '../../../../customer-app/assets/logo.png';
export { default as branch } from '../../../../customer-app/assets/branch.png';
export { truffle, wedding };

export const rupees = (amount) => `PKR ${amount.toLocaleString('en-US')}`;
export const delivery = DELIVERY_CHARGES;

const product = (doc, image) => ({ ...toProduct({ stock: 9, ...doc }), image });
export const products = [
  product({ id: 'truffle', name: 'Chocolate Truffle Cake', category: 'Chocolate Cake', price: 1800, discount: 10, description: 'Dark chocolate cake with buttercream roses' }, truffle),
  product({ id: 'wedding', name: 'Royal Wedding Cake', category: 'Wedding Cakes', price: 2500, description: 'Tiered cake, made for your guest list' }, wedding),
  product({ id: 'velvet', name: 'Rose Velvet Cupcake', category: 'Cup cake', price: 250, description: 'Red velvet with rose frosting' }, velvet),
  product({ id: 'donut', name: 'Pink Glazed Donut', category: 'Donuts', price: 180, description: 'Soft donut with pink glaze', stock: 0 }, donut),
];
export const categories = [['Wedding', weddingSticker], ['Chocolate', chocolateSticker], ['Anniversary', anniversarySticker], ['Baby', babySticker], ['Brownies', brownieSticker], ['Cookies', cookieSticker]]
  .map(([name, image]) => ({ name, image }));
export const tiers = [['Standard sponge and cream', 1200], ['Premium flavours, like Lotus', 1500], ['Fondant art', 2000], ['3D and sculpted', 2500]];
export const steps = [['Choose', 'Pick a cake from the menu, or describe your own.'], ['Date and time', 'Home delivery, or collect it from us.'], ['We call you', 'We confirm the order before baking starts.'], ['Pay in cash', 'When you receive your order.']];
