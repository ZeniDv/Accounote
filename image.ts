export function fitWithin(width: number, height: number, max = 1000) {
  const s = Math.min(1, max / width)
  return { width: Math.round(width * s), height: Math.round(height * s) }
}
export async function compressImage(file: Blob) {
  const img = await createImageBitmap(file)
  const size = fitWithin(img.width, img.height, 1600)
  if (size.width === img.width && /webp|jpeg/.test(file.type) && file.size < 300_000) { img.close(); return { blob: file, ...size } }
  const canvas = Object.assign(document.createElement('canvas'), size)
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, size.width, size.height) // JPEG has no transparency
  ctx.drawImage(img, 0, 0, size.width, size.height); img.close()
  const make = (type: string) => new Promise<Blob | null>(r => canvas.toBlob(r, type, 0.75))
  let blob = await make('image/webp')
  if (blob?.type !== 'image/webp') blob = await make('image/jpeg')
  if (!blob) throw new Error('This image could not be processed.')
  return { blob, ...size }
}
