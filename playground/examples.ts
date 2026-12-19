import { examples } from '../docs/examples/catalog'
import type { Files } from './share'

const sources = import.meta.glob<string>([
  '../docs/examples/demos/*/*.vue',
  '../docs/learn/generated/*/App.vue',
  '../docs/learn/generated/*/types.ts',
  '../demo/*.vue',
], { query: '?raw', import: 'default' })

export const catalog: Record<string, string> = { ...examples, approval: '审批流程 · 完整 Demo' }
export const lessons: Record<string, string> = {}
for (const path of Object.keys(sources).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))) {
  const id = path.match(/generated\/(\d+)-(\d+)\/App.vue$/)
  if (id) lessons[`learn-${id[1]}-${id[2]}`] = `手写教程 · ${Number(id[1])}.${id[2]}`
}

export async function loadExample(id: string): Promise<Files> {
  const dir = id === 'approval' ? '../demo/'
    : id.startsWith('learn-') ? `../docs/learn/generated/${id.slice(6)}/`
    : `../docs/examples/demos/${id}/`
  const files = Object.entries(sources).filter(([path]) => path.startsWith(dir))
  const entries = await Promise.all(files.map(async ([path, read]) => {
    const code = await read()
    return [path.slice(dir.length), id === 'approval' ? code.replaceAll("from '../src'", "from 'my-vueflow'") : code] as const
  }))
  const result: Files = Object.fromEntries(entries)
  if (!result['App.vue']) throw new Error('缺少 App.vue')
  // * 浏览器里的 SFC 编译器只能从虚拟项目的相对路径解析 defineProps 泛型。
  if (id === 'custom-edge' || id === 'approval') {
    for (const name of Object.keys(result)) {
      result[name] = result[name]
        .replace(/, type (EdgeProps|NodeProps) } from 'my-vueflow'/g,
          " } from 'my-vueflow'\nimport type { $1 } from './flow-types'")
        .replace("import type { NodeProps } from 'my-vueflow'", "import type { NodeProps } from './flow-types'")
    }
    result['flow-types.ts'] = (await import('../src/types.ts?raw')).default
  }
  return result
}
