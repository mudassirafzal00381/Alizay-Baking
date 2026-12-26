import { loadPhoto } from '../../../../lib/photo.js';

export const GET = async (request, { params }) => {
  const { collection, id } = await params;
  let photo = null;
  try {
    photo = await loadPhoto(collection, id);
  } catch (error) {
    console.error(error);
    return new Response('The photo could not be loaded', { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }
  if (!photo) return new Response('No photo', { status: 404, headers: { 'Cache-Control': 'public, max-age=60' } });
  return new Response(photo.body, {
    headers: { 'Content-Type': photo.type, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' },
  });
};
