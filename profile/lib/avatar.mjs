import sharp from 'sharp';

export async function buildPortraitGrid(avatarPath, size = 40) {
  const image = sharp(avatarPath);
  const meta = await image.metadata();
  const w = meta.width || size;
  const h = meta.height || size;
  const cropSide = Math.max(size, Math.floor(Math.min(w, h) * 0.6));
  const left = Math.max(0, Math.floor((w - cropSide) / 2));
  const top = Math.max(0, Math.min(h - cropSide, Math.floor(h * 0.01)));

  const { data } = await image
    .extract({ left, top, width: cropSide, height: cropSide })
    .resize(size, size, { fit: 'cover' })
    .grayscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Sample top-row & side-border pixels to detect background tone
  const borderSamples = [];
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (x === 0 || x === size - 1 || y === 0) {
        borderSamples.push(data[y * size + x]);
      }
    }
  }
  borderSamples.sort((a, b) => a - b);
  const bgTone = borderSamples[Math.floor(borderSamples.length / 2)] ?? 0;

  // 4-edge BFS flood-fill to remove connected background cleanly
  const isBg = new Uint8Array(size * size);
  const queue = [];
  const tryEnqueue = (x, y) => {
    if (x < 0 || x >= size || y < 0 || y >= size) return;
    const idx = y * size + x;
    if (isBg[idx]) return;
    if (Math.abs(data[idx] - bgTone) < 16) {
      isBg[idx] = 1;
      queue.push(idx);
    }
  };

  for (let x = 0; x < size; x += 1) {
    tryEnqueue(x, 0);
    tryEnqueue(x, size - 1);
  }
  for (let y = 0; y < size; y += 1) {
    tryEnqueue(0, y);
    tryEnqueue(size - 1, y);
  }

  let head = 0;
  while (head < queue.length) {
    const idx = queue[head++];
    const x = idx % size;
    const y = (idx - x) / size;
    tryEnqueue(x + 1, y);
    tryEnqueue(x - 1, y);
    tryEnqueue(x, y + 1);
    tryEnqueue(x, y - 1);
  }

  const fgValues = [];
  for (let i = 0; i < size * size; i += 1) {
    if (!isBg[i]) {
      fgValues.push(data[i]);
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
      const norm = Math.max(0, Math.min(1, (data[idx] - low) / span));
      const level = Math.max(1, Math.min(7, Math.round((1 - norm) * 6) + 1));
      row.push(level);
    }
    grid.push(row);
  }

  return grid;
}
