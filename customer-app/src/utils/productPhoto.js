// The photo of a product, or null for the "Photo coming soon" tile. Demo products name a picture
// inside the app ("royal_wedding_cake"): those were made by a computer and one shows another
// bakery's sign, so they are never shown as if they were our own cakes.
export const photoSource = (image) => (/^(https?:|data:image\/|file:|blob:)/.test(String(image || '')) ? { uri: image } : null);
