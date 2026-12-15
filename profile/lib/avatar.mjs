import sharp from 'sharp';

export async function buildPortraitGrid(avatarPath, size = 40) {
  const image = sharp(avatarPath);
  const meta = await image.metadata();
  const w = meta.width || size;
  const h = meta.height || size;
  const cropSide = Math.min(w, h);
  const left = Math.max(0, Math.floor((w - cropSide) / 2));
  const top = Math.max(0, Math.floor((h - cropSide) * 0.25));

  const { data } = await image
    .extract({ left, top, width: cropSide, height: cropSide })
    .resize(size, size, { fit: 'cover' })
    .grayscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Sample border pixels to detect plain background tone
  const borderSamples = [];
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (x === 0 || x === size - 1 || y === 0) {
        borderSamples.push(data[y * size + x]);
      }
    }
  }
  borderSamples.sort((a, b) => a - b);
  const bgTone = borderSamples[Math.floor(borderSamples.length / 2)] ?? 245;

  // Determine foreground pixels (different enough from border or within central face oval)
  const fgValues = [];
  const isBg = new Uint8Array(size * size);
  const cx = (size - 1) / 2;
  const cy = (size - 1) / 2;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const idx = y * size + x;
      const val = data[idx];
      const dx = (x - cx) / (size * 0.48);
      const dy = (y - cy) / (size * 0.52);
      const dist = dx * dx + dy * dy;

      if (Math.abs(val - bgTone) < 14 && dist > 0.55) {
        isBg[idx] = 1;
      } else {
        fgValues.push(val);
      }
    }
  }

  fgValues.sort((a, b) => a - b);
  const low = fgValues[Math.floor(fgValues.length * 0.04)] ?? 20;
  const high = fgValues[Math.floor(fgValues.length * 0.96)] ?? 230;
  const span = Math.max(1, high - low);

  const grid = [];
  for (let y = 0; y < size; y += 1) {
    const row = [];
    for (let x = 0; x < size; x += 1) {
      const idx = y * size + x;
      if (isBg[idx]) {
        row.push(0);
        continue;
      }
      // Normalize 0 (darkest) -> 1 (brightest)
      const norm = Math.max(0, Math.min(1, (data[idx] - low) / span));
      // Darkness 1..7 (darkest = 7, brightest = 1)
      const level = Math.max(1, Math.min(7, Math.round((1 - norm) * 6) + 1));
      row.push(level);
    }
    grid.push(row);
  }

  return grid;
}
