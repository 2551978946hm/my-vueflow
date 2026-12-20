# 快速开始

本项目以源码形式提供。建议使用 Node.js 24 和 pnpm 11。在终端运行以下命令。

```sh
git clone https://github.com/2551978946hm/my-vueflow.git
cd my-vueflow
pnpm install
pnpm dev
```

打开终端显示的地址，默认是 `http://localhost:5175/`。拖动「审核」，观察连线是否跟随。双击节点可以打开 Demo 的改名弹窗。

## 运行一个独立示例

执行 `pnpm run build` 构建本地包。仓库内可以通过包名 `my-vueflow` 引用它。在 `demo/main.ts` 引入一次 `import 'my-vueflow/style.css'`，然后把示例放入 `demo/`，将入口的 App 导入路径改为示例文件的相对路径。例如，直接引用下方示例时使用以下写法。

```ts
import App from '../docs/examples/demos/basic/App.vue'
```

<script setup>
import DemoBlock from '../components/DemoBlock.vue'
import Basic from '../examples/demos/basic/App.vue'
</script>

<DemoBlock :example="Basic" playground="basic">

::: code-group

<<< @/examples/demos/basic/App.vue

:::

</DemoBlock>

多文件示例要保留同目录下的组件。直接开发组件库时也可以和原 Demo 一样从 `../src` 导入，样式会随源码加载。构建产物在源码变化后需要重新构建。

## 运行文档站

`pnpm docs:dev` 会先构建组件库并启动文档。需要预览部署效果时，依次运行 `pnpm docs:build` 和 `pnpm docs:preview`。
