import { appleLinks, jsonOrNothing } from '../../../lib/appLinks';

export const dynamic = 'force-dynamic';
export const GET = () => jsonOrNothing(appleLinks(process.env.APPLE_TEAM_ID));
