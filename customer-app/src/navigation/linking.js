// Links that open the app: from the website, shared products and alizaybaking://
// The website part starts working when the domain is known, see docs/MOBILE_APP.md.
import { Platform } from 'react-native';
import { SITE_URL, idInPath } from '../utils/links';

// The website has short addresses without the id: the page then looks for the name
const productInLink = (part) => idInPath(part) || (part && !part.includes('--') ? `name:${part}` : '');

export const linking = {
  enabled: Platform.OS !== 'web',
  prefixes: ['alizaybaking://', ...(SITE_URL ? [SITE_URL] : [])],
  config: {
    initialRouteName: 'MainTabs', // so that "back" has somewhere to go
    screens: {
      MainTabs: { screens: { HomeTab: '', CartTab: 'cart', AccountTab: 'account' } },
      ProductList: 'menu',
      ProductDetail: { path: 'product/:productId', parse: { productId: productInLink } },
      OrderHistoryScreen: 'account/orders',
      OrderTrackingScreen: { path: 'account/orders/:kind/:orderId', parse: { orderId: decodeURIComponent } },
    },
  },
};
