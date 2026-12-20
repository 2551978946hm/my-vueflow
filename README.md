# my-vueflow

用 Vue 3 和 TypeScript 编写的流程图组件。父组件通过 `v-model:nodes` 和 `v-model:edges` 保存流程数据，画布负责拖动、连线、选择和缩放。你可以用 Vue 组件定义节点外观，用前置钩子控制哪些操作可以执行。

[官网与指南](https://2551978946hm.github.io/my-vueflow/) · [在线体验](https://2551978946hm.github.io/my-vueflow/playground/) · [组件与 API](docs/api.md) · [审批流程源码](playground/approval/App.vue) · [类型定义](src/types.ts)

## 运行示例

建议使用 Node.js 22.18+ 或 24+ 和 pnpm。在仓库根目录执行以下命令。

```sh
pnpm install
pnpm run dev
```

在 [本地 Playground](http://localhost:5173/my-vueflow/playground/index.html) 的目录中选择「实战案例 → 审批流程」。如果端口已被占用，以终端显示的地址为准。

示例展示了「开始 → 审核 → 结束」流程。试着从审核节点底部的实心端口拖到其他节点的空心端口，创建一条新的分支。双击节点可以改名。点击左侧的「节点」按钮展开节点列表，查看[自定义面板](docs/api/panel.md)的用法。

| 操作 | 手势 |
| --- | --- |
| 平移和缩放 | 拖动画布空白处，滚动滚轮 |
| 多选 | 按住 Ctrl 或 ⌘ 点选，或按住 Shift 在空白处拖动框选 |
| 删除 | 画布聚焦后按 Delete 或 Backspace，删除节点时会一并移除关联连线 |

## 最小示例

在 Playground 中选择「基础流程图」，将 `App.vue` 替换为以下代码。它使用两个内置节点和一条带标签的连线。背景、小地图和视图按钮都可按需移除。

```vue
<script setup lang="ts">
import { ref } from 'vue'
import {
  MyVueFlow, Background, MiniMap, Controls,
  type FlowNode, type FlowEdge,
} from 'my-vueflow'

const nodes = ref<FlowNode[]>([
  { id: 'start', type: 'start', x: 40, y: 80 },
  { id: 'end', type: 'end', x: 300, y: 80 },
])
const edges = ref<FlowEdge[]>([
  { source: 'start', target: 'end', label: '完成' },
])
</script>

<template>
  <MyVueFlow v-model:nodes="nodes" v-model:edges="edges" fit-view>
    <Background />
    <MiniMap />
    <Controls />
  </MyVueFlow>
</template>
```

节点的 `id` 必须唯一，`x` 和 `y` 表示节点左上角的画布坐标。连线的 `source` 和 `target` 引用节点 ID。用户连线成功后，画布会自动更新 `edges`，无需在 `@connect` 中再次添加。

## 定制画布

- **自定义节点**。通过 `node-types` 注册组件，用 `Handle` 声明输入和输出端口。参考[审核节点](playground/approval/ReviewNode.vue)和[多端口连线示例](docs/api/handle.md#自定义连接点-handle)。
- **自定义连线**。通过 `edge-types` 注册 SVG 组件，按连线的 `type` 选择渲染方式。参考[连线指南](docs/guide/edges.md#自定义连线)和 [BaseEdge](docs/api/base-edge.md)。
- **控制编辑权限**。用 `read-only` 展示只读流程，或通过[操作前置钩子](docs/api/events.md#操作前置钩子)在删除前弹窗确认、在连线前校验业务规则。
- **从外部操作画布**。通过[组件实例](docs/api/methods.md#编程式-api)增删节点、更新连线或调用 `fitView()`，通过[交互事件](docs/api/events.md#交互事件)获取选中项和视图变化。
- **调整主题**。在画布容器内覆盖[样式变量](src/styles/variables.css)，可分别设置节点、连线和端口的颜色。

## 本地文档站

运行 `pnpm docs:dev` 启动文档站。运行 `pnpm docs:build` 构建文档和 Playground，再用 `pnpm docs:preview` 预览合并后的站点。`pnpm docs:typecheck` 检查文档组件、交互示例与配置。

## 构建与测试

| 命令 | 用途 |
| --- | --- |
| `pnpm run build` | 构建组件库，输出到 `dist/`，包含 ES 模块、样式和类型声明 |
| `pnpm run typecheck` | 检查源码、示例、测试以及构建后的公共类型 |
| `pnpm test` | 构建组件库并运行自动化测试 |

项目尚未发布到 npm。其他项目接入本地构建包时，需要 Vue 3.5 或更高的 3.x 版本，并在应用入口引入一次 `my-vueflow/style.css`。Element Plus 仅用于示例，使用构建产物无需配置 Tailwind CSS。

## 本地 Playground

运行 `pnpm run docs:dev`，在文档首页点击「在线体验」。组件库、Vue 运行时和示例随站点一起构建。修改组件库或示例后，重新运行该命令更新预览。

组件示例复用 `docs/examples/demos/`，名称来自 `docs/examples/catalog.ts`。手写教程通过 `pnpm run docs:steps` 生成各步的 `App.vue` 和 `types.ts`。审批流程的源码和样式位于 `playground/approval/`。

Playground 使用 Vue Router 的 Hash 路由。切换示例时保留目录和搜索内容，浏览器前进、后退可以返回访问过的示例。复制地址栏中的链接可定位到示例，例如 `#/examples/basic`、`#/learn/01/2` 和 `#/cases/approval`。要同时分享修改后的代码，请点击「分享」。

编辑会按示例保存在当前浏览器。分享链接包含压缩后的源码，请勿放入密钥等敏感信息。打开分享链接时请先检查代码，确认可信后再运行。分享副本不会覆盖本地草稿。
