import { examples } from '../docs/examples/catalog'
import type { Files } from './share'

const sources = import.meta.glob<string>([
  '../docs/examples/demos/*/*.vue',
  '../docs/learn/generated/*/App.vue',
  '../docs/learn/generated/*/types.ts',
  '../demo/*.vue',
], { query: '?raw', import: 'default' })

export type Group = { title: string, items: Record<string, string> }

// * 类型检查可能先于教程生成，使用 glob 允许此时目录为空。
const generated = import.meta.glob<Group[]>('../docs/learn/generated/lessons.json', { eager: true, import: 'default' })
export const chapters = Object.values(generated).flat()
export const components: Group = { title: '组件示例', items: examples }
export const cases: Group = { title: '实战案例', items: { approval: '审批流程 · 完整 Demo' } }
export const catalog = Object.fromEntries(
  [components, ...chapters, cases].flatMap(group => Object.entries(group.items)),
)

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
