import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { applyPatch, parsePatch } from 'diff'

// * 中间步骤沿用上一章的最终代码，逐步应用补丁。
const root = 'docs/learn'
const output = root + '/generated'
let files = new Map()
const projectFiles = ['types.ts', 'App.vue', 'index.html', 'main.ts', 'package.json', 'tsconfig.json', 'vite.config.ts']
const chapters = readdirSync(root).filter(name => /^\d\d\.md$/.test(name)).sort()
rmSync(output, { recursive: true, force: true })
let count = 0
const lessons = []
for (const name of chapters) {
  const markdown = readFileSync(root + '/' + name, 'utf8')
  const chapter = name.slice(0, 2)
  const title = markdown.match(/^# (.+)$/m)?.[1]
  const sections = markdown.match(/^## \d+\.\d+.+$/gm) ?? []
  const items = {}
  const project = new Map(projectFiles.map(file => [file, readFileSync('learn/' + chapter + '/' + file, 'utf8')]))
  for (const [file, code] of project) {
    if (file !== 'types.ts' && file !== 'App.vue') files.set(file, code)
  }
  const patches = readFileSync('scripts/learn/' + chapter + '.patch', 'utf8')
  const steps = patches.split(/^## \d+\.\d+\r?\n/m).slice(1)
  const previews = markdown.match(/^<Lesson /gm) ?? []
  const headings = markdown.match(/^## \d+\.\d+/gm) ?? []
  const labels = patches.match(/^## \d+\.\d+/gm) ?? []
  if (!headings.length || steps.length + 1 !== headings.length || labels.some((label, i) => label !== headings[i])) {
    throw Error(name + ' 的步骤、代码和演示数量不一致')
  }
  let examples = 0
  for (const index of headings.keys()) {
    const id = chapter + '-' + (index + 1)
    if (index === steps.length) {
      // * 最后一节直接使用仓库中的完整项目，作为下一章的起点。
      files = project
    } else {
      // * 补丁中省略了空行的前导空格，解析前还原统一差异格式的上下文标记。
      const patchesForStep = parsePatch(steps[index].replace(/^$(?=\n)/gm, ' '))
      for (const patch of patchesForStep) {
        const file = patch.newFileName
        if (!/^[\w.-]+\.\w+$/.test(file)) throw Error(id + ': ' + file)
        const next = applyPatch(files.get(file) ?? '', patch)
        if (next === false) throw Error(id + ': 无法应用 ' + file)
        files.set(file, next)
      }
      // * 只修改类型的步骤沿用上一节画面，无需重复展示。
      if (!files.has('App.vue') || patchesForStep.every(patch => patch.newFileName === 'types.ts')) continue
    }
    if (!title || !sections[index]) throw Error(id + ' 缺少教程标题')
    items['learn-' + id] = sections[index].slice(3).replace(/\s+/, ' ')
    examples++
    const dir = output + '/' + id
    mkdirSync(dir, { recursive: true })
    const imports = []
    for (const file of projectFiles) {
      writeFileSync(dir + '/' + file, files.get(file))
      imports.push("import f" + imports.length + " from './" + file + "?raw'")
    }
    // * 完整项目源码只在读者展开或复制时下载。
    writeFileSync(dir + '/snapshot.ts', [
      "import example from './App.vue'",
      `export default { id: '${id}', example, source: () => import('./source') }`,
    ].join('\n'))
    writeFileSync(dir + '/source.ts', [
      ...imports, 'export default {',
      ...Array.from(projectFiles, (file, i) => JSON.stringify(file) + ': f' + i + ','),
      '}',
    ].join('\n'))
  }
  if (!examples || previews.length !== examples) throw Error(name + ' 的示例数量不一致')
  lessons.push({ title, items })
  count += examples
}
if (!chapters.length) throw Error('缺少教程章节')
writeFileSync(output + '/lessons.json', JSON.stringify(lessons))
console.log('已生成 ' + count + ' 个分步示例')
