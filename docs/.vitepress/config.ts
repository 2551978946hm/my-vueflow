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

const chapters = [
  '搭建第一个能运行的项目',
  '创建画布与图层',
  '让数据变成节点',
  '从直线到贝塞尔曲线',
  '拖动节点，连线跟随',
  '平移画布',
  '以指针为中心缩放',
  '从连接点拖出新边',
  '选中、框选与删除',
  '自定义节点与动态尺寸',
  '自定义边、标签与点击范围',
  '小地图与可见区域',
  '事件与异步钩子',
  '把交互逻辑拆成组合函数',
  '封装组件库并从外部使用',
].map((title, index) => {
  const id = String(index + 1).padStart(2, '0')
  return { text: id + ' ' + title, link: '/learn/' + id }
})
nav.splice(2, 0, { text: '手写教程', link: '/learn/' })
sidebar['/learn/'] = [
  { text: '从零手写', items: [{ text: '学习路线', link: '/learn/' }] },
  { text: '基础篇', items: chapters.slice(0, 4) },
  { text: '交互篇', items: chapters.slice(4, 9) },
  { text: '进阶篇', items: chapters.slice(9, 13) },
  { text: '架构篇', items: chapters.slice(13) },
]

export default defineConfig({
  lang: 'zh-CN',
  markdown: {
    codeTransformers: [{
      // * 仅给差异标记留出视觉间距，保留原始补丁文本和代码缩进。
      span(node, _line, _column, line, token) {
        if (this.options.lang !== 'diff' || line.children.length) return
        const text = token.content
        if (!/^[+ -]/.test(text) || /^(?:\+\+\+|---) /.test(text)) return
        node.children = [
          { type: 'element', tagName: 'span', properties: { className: ['patch-marker'] },
            children: [{ type: 'text', value: text[0] }] },
          { type: 'text', value: text.slice(1) },
        ]
      },
    }],
  },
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
