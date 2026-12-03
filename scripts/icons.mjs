// Vyrobí PNG ikony z public/icon.svg (spustit: npm run icons).
import sharp from 'sharp'

const sizes = [
  ['pwa-192x192.png', 192],
  ['pwa-512x512.png', 512],
  ['apple-touch-icon.png', 180],
]

for (const [name, size] of sizes) {
  await sharp('public/icon.svg', { density: 300 }).resize(size, size).png().toFile(`public/${name}`)
  console.log('public/' + name)
}
