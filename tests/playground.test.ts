import assert from 'node:assert/strict'
import test from 'node:test'
import { examplePath, migrateLink } from '../playground/paths.ts'
import { parseFiles, readCode, shareCode } from '../playground/share.ts'

test('分享链接保留多文件示例中的中文、空文件和 URL 特殊字符', async () => {
  const files = {
    'App.vue': '<template>审核 #1 🚀 & + = %</template>',
    'types.ts': 'export type State = "完成"',
    'style.css': '',
  }
  const url = new URL('https://example.org/playground/?example=custom-node')
  url.hash = '#code=' + await shareCode(files)
  const migrated = migrateLink(url)!
  const route = new URL(migrated.hash.slice(1), migrated)
  assert.equal(route.pathname, '/examples/custom-node')
  assert.equal(migrated.search, '')
  assert.deepEqual(await readCode(route.searchParams.get('code')!), files)
})

test('损坏的链接、缺少入口或试图替换预览配置的文件不可载入', async () => {
  await assert.rejects(readCode('broken'))
  for (const files of [
    {}, { 'App.vue': 5 }, { 'App.vue': '', 'import-map.json': '{}' },
    { 'App.vue': '', 'tsconfig.json': '{}' }, { 'App.vue': '', 'src/App.vue': '' },
  ]) assert.throws(() => parseFiles(JSON.stringify(files)))
})

test('拒绝生成超出读取上限的分享链接', async () => {
  await assert.rejects(shareCode({ 'App.vue': '大'.repeat(400000) }), /源码过大/)
})

test('组件、教学步骤和实战案例使用独立的路由路径', () => {
  assert.equal(examplePath('custom-node'), '/examples/custom-node')
  assert.equal(examplePath('learn-01-2'), '/learn/01/2')
  assert.equal(examplePath('learn-10-5'), '/learn/10/5')
  assert.equal(examplePath('performance'), '/cases/performance')
  assert.equal(examplePath('approval'), '/cases/approval')
})

test('旧分享内容留在片段中，保留 Base64 特殊字符和已有路由', () => {
  const root = 'https://example.org/playground/index.html'
  const migrate = (suffix: string) => migrateLink(new URL(root + suffix))?.href
  assert.equal(migrate('#code=a+/b='), root + '#/examples/basic?code=a%2B%2Fb%3D')
  assert.equal(migrate('?example=approval'), root + '#/cases/approval')
  assert.equal(migrate('?example=basic#/learn/01/2'), root + '#/learn/01/2')
  assert.equal(migrate('#/cases/approval'), undefined)
})
