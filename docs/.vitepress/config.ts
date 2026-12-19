import { defineConfig, type DefaultTheme } from 'vitepress'
import { fileURLToPath } from 'node:url'

const base = '/my-vueflow/'
const repo = 'https://github.com/2551978946hm/my-vueflow'

interface Section {
  text: string
  link: string
  title: string
  index: string
  pages: Record<string, string>
}

const sections: Section[] = [
  {
    text: '指南', link: '/guide/', title: '使用指南', index: '项目介绍',
    pages: {
      'quick-start': '快速开始',
      concepts: '核心概念',
      nodes: '节点与连接点',
      edges: '连线与标签',
      canvas: '画布与视图',
      interaction: '交互与权限',
      advanced: '进阶用法',
    },
  },
  {
    text: '示例', link: '/examples/', title: '交互示例', index: '全部示例',
    pages: {
      basic: '基础流程图',
      'custom-node': '自定义节点',
      handles: '自定义连接点',
      'custom-edge': '自定义连线',
      labels: '连线标签',
      bounds: '节点边界',
      viewport: '视图控制',
      panels: '画布组件',
      selection: '选择与框选',
      readonly: '只读模式',
      hooks: '前置钩子',
      methods: '编程式 API',
      theme: '主题定制',
    },
  },
  {
    text: 'API', link: '/api', title: 'API 参考', index: '接口索引',
    pages: {
      flow: 'MyVueFlow',
      handle: 'Handle',
      'base-edge': 'BaseEdge',
      background: 'Background',
      minimap: 'MiniMap',
      controls: 'Controls',
      panel: 'Panel',
      events: '事件与钩子',
      methods: '实例方法',
      types: 'TypeScript',
      styles: 'CSS 变量',
    },
  },
]

const nav: DefaultTheme.NavItem[] = []
const sidebar: DefaultTheme.SidebarMulti = {}

for (const { text, link, title, index, pages } of sections) {
  const root = link.replace(/\/$/, '')
  const directory = root + '/'
  nav.push({ text, link, activeMatch: `^${root}(?:/|$)` })

  const items = [
    { text: index, link },
    ...Object.entries(pages).map(([slug, text]) => ({ text, link: directory + slug })),
  ]
  // * VitePress 按源文件路径匹配侧栏，独立索引（如 api.md）与同名目录共用章节。
  sidebar[directory] = [{ text: title, items }]
  if (link !== directory) sidebar[link + '.md'] = sidebar[directory]
}

nav.splice(2, 0, { text: '手写教程', link: '/learn/' })
sidebar['/learn/'] = [{
  text: '从零手写',
  items: [
    { text: '教程目录', link: '/learn/' },
    { text: '01 节点的定义、渲染、选中与拖拽', link: '/learn/01' },
    { text: '02 连接点的定义与渲染', link: '/learn/02' },
    { text: '03 边的定义、渲染与贝塞尔曲线', link: '/learn/03' },
    { text: '04 拖拽创建连线', link: '/learn/04' },
    { text: '05 画布平移与缩放', link: '/learn/05' },
    { text: '06 交互中断与状态清理', link: '/learn/06' },
    { text: '07 节点与连线的选中和删除', link: '/learn/07' },
    { text: '08 多选与批量操作', link: '/learn/08' },
    { text: '09 框选节点', link: '/learn/09' },
    { text: '10 连线规则与校验', link: '/learn/10' },
  ],
}]

export default defineConfig({
  markdown: {
    // * Vue 标签内无法用行尾注释标注差异，改从代码围栏读取行号。
    codeTransformers: [{
      name: 'lesson-code-diff',
      line(node, line) {
        const meta = this.options.meta?.__raw ?? ''
        for (const [, kind, lines] of meta.matchAll(/(?:^|\s)(add|remove)=(all|[\d,]+)/g)) {
          if (lines === 'all' || lines.split(',').includes(String(line))) {
            this.addClassToHast(node, ['diff', kind])
          }
        }
      },
    }],
  },
  lang: 'zh-CN',
  title: 'my-vueflow',
  description: '用 Vue 3 和 TypeScript 构建可交互的流程图',
  base,
  head: [['link', { rel: 'icon', href: base + 'flow.svg' }]],
  vite: {
    resolve: {
      alias: [
        { find: /^my-vueflow$/, replacement: fileURLToPath(new URL('../../dist/my-vueflow.js', import.meta.url)) },
        { find: 'my-vueflow/style.css', replacement: fileURLToPath(new URL('../../dist/style.css', import.meta.url)) },
      ],
    },
  },
  themeConfig: {
    logo: '/flow.svg',
    nav: [
      ...nav,
      { text: '在线体验', link: '/demo/index.html', target: '_blank' },
    ],
    sidebar,
    socialLinks: [{ icon: 'github', link: repo }],
    search: { provider: 'local', options: { locales: { root: { translations: {
      button: { buttonText: '搜索文档', buttonAriaLabel: '搜索文档' },
      modal: { noResultsText: '没有找到相关内容', resetButtonTitle: '清空搜索', footer: { selectText: '选择', navigateText: '切换', closeText: '关闭' } },
    } } } } },
    outline: { label: '本页目录' },
    docFooter: { prev: '上一页', next: '下一页' },
    sidebarMenuLabel: '目录', returnToTopLabel: '回到顶部', darkModeSwitchLabel: '外观',
  },
})
