// Pictures are stored inside Firestore documents, which may not exceed 1 MiB,
// so every upload is made smaller first.
export const MAX_IMAGE_CHARS = 400000;

const readFile = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(new Error('This picture could not be read.'));
  reader.readAsDataURL(file);
});

const loadImage = (source) => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = () => reject(new Error('This file is not a picture that the browser can open.'));
  img.src = source;
});

export const isImageFile = (file) => Boolean(file?.type?.startsWith('image/'));

export const compressImage = async (file) => {
  if (!isImageFile(file)) throw new Error('Please select a valid image file.');
  const img = await loadImage(await readFile(file));

  for (const [maxSize, quality] of [[800, 0.6], [600, 0.5], [400, 0.4]]) {
    const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d');
    // JPEG has no transparency: without this, see-through areas turn black
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const result = canvas.toDataURL('image/jpeg', quality);
    if (result.length <= MAX_IMAGE_CHARS) return result;
  }
  throw new Error('This picture is too large. Please choose a smaller one.');
};

// Browsers block opening `data:` addresses in a new tab, so convert them first
export const openImage = (source) => {
  if (!source) return;
  let url = source;
  const match = /^data:([^;,]+);base64,(.*)$/s.exec(source);
  if (match) {
    const bytes = Uint8Array.from(atob(match[2]), (char) => char.charCodeAt(0));
    url = URL.createObjectURL(new Blob([bytes], { type: match[1] }));
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  window.open(url, '_blank', 'noopener');
};
