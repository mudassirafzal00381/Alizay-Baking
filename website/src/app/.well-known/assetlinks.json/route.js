import { androidLinks, jsonOrNothing } from '../../../lib/appLinks';

export const dynamic = 'force-dynamic';
export const GET = () => jsonOrNothing(androidLinks(process.env.ANDROID_CERT_SHA256));
