const MAX_SIDE = 800
const QUALITY = 0.7
const MAX_UPLOAD = 5_000_000 // the server refuses uploads over 5 MB

// Phone photos are often 4 MB or more. Resize to a small JPEG so uploads are
// quick and pages load fast on mobile data. If that fails, use the original.
export async function shrinkImage(file) {
  if (file.type && !file.type.startsWith('image/')) {
    throw new Error("That file isn't a photo. Choose a JPG or PNG.")
  }
  try {
    return await resize(file)
  } catch {
    if (file.size > MAX_UPLOAD) {
      throw new Error('That photo is too big. Choose one smaller than 5 MB.')
    }
    return file
  }
}

async function resize(file) {
  const url = URL.createObjectURL(file)
  try {
    // An <img> instead of createImageBitmap, which Safari 14 doesn't have
    const img = await loadImage(url)
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))

    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#fff' // JPEG has no transparency
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', QUALITY))
    if (!blob) throw new Error('Could not make a JPEG')
    return new File([blob], 'product.jpg', { type: 'image/jpeg' })
  } finally {
    URL.revokeObjectURL(url)
  }
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Could not open the image'))
    img.src = url
  })
}
