export type Files = Record<string, string>

const maxBytes = 1024 * 1024

export function parseFiles(json: string): Files {
  const files = JSON.parse(json)
  if (typeof files?.['App.vue'] !== 'string' || !Object.entries(files).every(([name, code]) =>
    !['import-map.json', 'tsconfig.json'].includes(name) && !name.startsWith('src/') &&
    /\.(vue|[jt]sx?|css|json)$/.test(name) && typeof code === 'string',
  )) throw new Error('无效的示例源码')
  return files
}

export async function shareHash(files: Files) {
  const blob = new Blob([JSON.stringify(files)])
  if (blob.size > maxBytes) throw new Error('源码过大')
  const body = blob.stream().pipeThrough(new CompressionStream('gzip'))
  const bytes = new Uint8Array(await new Response(body).arrayBuffer())
  return '#code=' + btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(''))
}

export async function readHash(hash: string) {
  const bytes = Uint8Array.from(atob(hash.slice('#code='.length)), char => char.charCodeAt(0))
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader()
  const chunks: Uint8Array<ArrayBuffer>[] = []
  let size = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > maxBytes) {
      await reader.cancel()
      throw new Error('源码过大')
    }
    chunks.push(value)
  }
  return parseFiles(await new Blob(chunks).text())
}
