# 快速开始

本项目以源码形式提供。建议使用 Node.js 24 和 pnpm 11。在终端运行以下命令。

```sh
git clone https://github.com/2551978946hm/my-vueflow.git
cd my-vueflow
pnpm install
pnpm dev
```

在本地 Playground 的目录中选择「实战案例 → 审批流程」。拖动「审核」，观察连线是否跟随。双击节点可以打开改名弹窗。

## 运行基础示例

点击下方示例的「在 Playground 中打开」，在 Playground 中修改 `App.vue` 并查看预览。

<script setup>
import DemoBlock from '../components/DemoBlock.vue'
import Basic from '../examples/demos/basic/App.vue'
</script>

<DemoBlock :example="Basic" playground="basic">

::: code-group

<<< @/examples/demos/basic/App.vue

:::

</DemoBlock>

在自己的 Vue 项目中使用本地构建包时，在应用入口引入一次 `import 'my-vueflow/style.css'`。多文件示例要保留同目录下的组件。

## 运行文档站

`pnpm docs:dev` 会先构建组件库并启动文档。需要预览部署效果时，依次运行 `pnpm docs:build` 和 `pnpm docs:preview`。
