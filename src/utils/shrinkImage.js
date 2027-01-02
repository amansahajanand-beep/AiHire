/*
 * Makes a picture ready for the web before it is uploaded: at most 1600 px wide, WebP (JPEG where the browser cannot write WebP) and
 * under 900 KB, so posts load fast and the upload also passes a web server's usual 1 MB limit.
 */
const MAX_WIDTH = 1600;
const MAX_HEIGHT = 4000;
const MAX_BYTES = 900 * 1024;
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const toBlob = (canvas, type, quality) => new Promise((resolve) => { canvas.toBlob(resolve, type, quality); });

export async function shrinkImage(file) {
  if (!IMAGE_TYPES.includes(file.type)) throw new Error('Please use a JPG, PNG or WebP image.');
  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }); // phone photos: the right way up
  } catch {
    throw new Error(`"${file.name}" could not be opened. Please try another image.`);
  }
  try {
    let scale = Math.min(1, MAX_WIDTH / bitmap.width, MAX_HEIGHT / bitmap.height);
    for (let attempt = 0; attempt < 6; attempt += 1, scale *= 0.8) {
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.86, 0.72]) {
        let blob = await toBlob(canvas, 'image/webp', quality);
        if (blob?.type !== 'image/webp') {
          // JPEG has no transparency: put white behind the picture, or see-through parts turn black.
          ctx.globalCompositeOperation = 'destination-over';
          ctx.fillStyle = '#fff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          blob = await toBlob(canvas, 'image/jpeg', quality);
        }
        if (blob && blob.size <= MAX_BYTES) return { blob, width: canvas.width, height: canvas.height };
      }
    }
  } finally {
    bitmap.close();
  }
  throw new Error(`"${file.name}" is too large. Please use a smaller image.`);
}
