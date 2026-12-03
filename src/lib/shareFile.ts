export type ShareResult = 'shared' | 'downloaded' | 'cancelled'

/**
 * Nasdílí soubor přes Web Share API (na iPhonu nabídka Sdílet → Mail).
 * Kde sdílení souborů nejde, soubor se stáhne.
 * Volat přímo z ťuknutí (Safari vyžaduje čerstvou akci uživatele).
 */
export async function shareOrDownload(file: File, title: string): Promise<ShareResult> {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title })
      return 'shared'
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled'
      // Jiná chyba (např. NotAllowedError): záložně stáhnout.
    }
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return 'downloaded'
}
