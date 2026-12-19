import assert from 'node:assert/strict'
import test from 'node:test'
import { parseFiles, readHash, shareHash } from '../playground/share.ts'

test('分享链接保留多文件示例中的中文、空文件和 URL 特殊字符', async () => {
  const files = {
    'App.vue': '<template>审核 #1 🚀 & + = %</template>',
    'types.ts': 'export type State = "完成"',
    'style.css': '',
  }
  const url = new URL('https://example.org/playground/?example=custom-node')
  url.hash = await shareHash(files)
  assert.deepEqual(await readHash(url.hash), files)
  assert.equal(url.searchParams.get('example'), 'custom-node')
})

test('损坏的链接、缺少入口或试图替换预览配置的文件不可载入', async () => {
  await assert.rejects(readHash('#code=broken'))
  for (const files of [
    {}, { 'App.vue': 5 }, { 'App.vue': '', 'import-map.json': '{}' },
    { 'App.vue': '', 'tsconfig.json': '{}' }, { 'App.vue': '', 'src/App.vue': '' },
  ]) assert.throws(() => parseFiles(JSON.stringify(files)))
})

test('拒绝生成超出读取上限的分享链接', async () => {
  await assert.rejects(shareHash({ 'App.vue': '大'.repeat(400000) }), /源码过大/)
})
