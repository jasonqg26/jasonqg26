import sharp from 'sharp';

export async function buildEmbeddedAvatarDataUri(avatarPath, size = 360) {
  const buf = await sharp(avatarPath)
    .resize(size, size, {
      fit: 'contain',
      background: { r: 8, g: 10, b: 14, alpha: 1 }
    })
    .jpeg({ quality: 90 })
    .toBuffer();

  return `data:image/jpeg;base64,${buf.toString('base64')}`;
}
