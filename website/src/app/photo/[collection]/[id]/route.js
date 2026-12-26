import { loadPhoto } from '../../../../lib/photo.js';

export const GET = async (request, { params }) => {
  const { collection, id } = await params;
  const photo = await loadPhoto(collection, id);
  if (!photo) return new Response('No photo', { status: 404, headers: { 'Cache-Control': 'public, max-age=60' } });
  return new Response(photo.body, {
    headers: { 'Content-Type': photo.type, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' },
  });
};
