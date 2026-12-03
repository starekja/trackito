/**
 * Jednoduché unikátní ID. `crypto.randomUUID` není dostupné na http přes IP
 * (iPhone ve stejné Wi-Fi při vývoji), proto vlastní varianta.
 */
export function newId(): string {
  const rand = new Uint8Array(8)
  crypto.getRandomValues(rand)
  const hex = Array.from(rand, (b) => b.toString(16).padStart(2, '0')).join('')
  return Date.now().toString(36) + '-' + hex
}
