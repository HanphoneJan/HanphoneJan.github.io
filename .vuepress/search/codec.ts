/**
 * 索引编解码：JSON → zlib → base64。
 *
 * 构建期（Node 24）和浏览器 worker 都自带 btoa/atob，用 fflate 的同步 zlib
 * 实现，避免依赖 Node 的 zlib。分块转 binary string，防止大索引触发
 * String.fromCharCode 参数过多栈溢出。
 */
import { strFromU8, strToU8, unzlibSync, zlibSync } from 'fflate'

const CHUNK_SIZE = 0x8000

export const encodeSearchIndex = (json: string): string => {
  const compressed = zlibSync(strToU8(json), {level: 6})
  let binary = ''
  for (let offset = 0; offset < compressed.length; offset += CHUNK_SIZE) {
    binary += String.fromCharCode(
      ...compressed.subarray(offset, offset + CHUNK_SIZE),
    )
  }
  return btoa(binary)
}

export const decodeSearchIndex = (encoded: string): string => {
  const binary = atob(encoded)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }
  return strFromU8(unzlibSync(bytes))
}
