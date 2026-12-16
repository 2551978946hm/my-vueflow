import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { applyPatch, parsePatch } from 'diff'
import { strToU8, zipSync } from 'fflate'

// * 正文只摘录关键代码，完整示例按章节补丁依次生成。
const root = 'docs/learn'
const output = root + '/generated'
const downloads = 'docs/public/learn'
const files = new Map()
const chapters = readdirSync(root).filter(name => /^\d\d\.md$/.test(name)).sort()
rmSync(output, { recursive: true, force: true })
rmSync(downloads, { recursive: true, force: true })
mkdirSync(downloads, { recursive: true })
let count = 0
for (const name of chapters) {
  const markdown = readFileSync(root + '/' + name, 'utf8')
  const chapter = name.slice(0, 2)
  const patches = readFileSync('scripts/learn/' + chapter + '.patch', 'utf8')
  const steps = patches.split(/^## \d+\.\d+\r?\n/m).slice(1)
  const previews = markdown.match(/^<Lesson /gm) ?? []
  const headings = markdown.match(/^## \d+\.\d+/gm) ?? []
  const labels = patches.match(/^## \d+\.\d+/gm) ?? []
  if (!steps.length || steps.length !== headings.length || labels.some((label, i) => label !== headings[i])) {
    throw Error(name + ' 的步骤、代码和演示数量不一致')
  }
  let examples = 0
  for (const [index, patchText] of steps.entries()) {
    const id = chapter + '-' + (index + 1)
    // * 补丁中省略了空行的前导空格，解析前还原统一差异格式的上下文标记。
    const patchesForStep = parsePatch(patchText.replace(/^$(?=\n)/gm, ' '))
    for (const patch of patchesForStep) {
      const file = patch.newFileName
      if (!/^[\w.-]+\.\w+$/.test(file)) throw Error(id + ': ' + file)
      const next = applyPatch(files.get(file) ?? '', patch)
      if (next === false) throw Error(id + ': 无法应用 ' + file)
      files.set(file, next)
    }
    // * 只修改类型的步骤沿用上一节画面，无需重复展示。
    if (!files.has('App.vue') || patchesForStep.every(patch => patch.newFileName === 'types.ts')) continue
    examples++
    const dir = output + '/' + id
    mkdirSync(dir, { recursive: true })
    const imports = []
    for (const [file, code] of files) {
      writeFileSync(dir + '/' + file, code)
      imports.push("import f" + imports.length + " from './" + file + "?raw'")
    }
    // * 完整项目源码只在读者展开或复制时下载。
    writeFileSync(dir + '/snapshot.ts', [
      "import example from './App.vue'",
      "export default { example, source: () => import('./source') }",
    ].join('\n'))
    writeFileSync(dir + '/source.ts', [
      ...imports, 'export default {',
      ...Array.from(files.keys(), (file, i) => JSON.stringify(file) + ': f' + i + ','),
      '}',
    ].join('\n'))
  }
  if (!examples || previews.length !== examples) throw Error(name + ' 的示例数量不一致')
  count += examples
  const entries = Array.from(files, ([file, code]) => [file, strToU8(code)])
  writeFileSync(downloads + '/' + chapter + '.zip', zipSync(Object.fromEntries(entries)))
}
if (!chapters.length) throw Error('缺少教程章节')
console.log('已生成 ' + count + ' 个分步示例和 ' + chapters.length + ' 份完整项目')
