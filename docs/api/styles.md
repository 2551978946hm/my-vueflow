# CSS 变量

## 库样式

使用构建后的库时，在应用入口引入一次 `import 'my-vueflow/style.css'` 即可，无需安装或配置 Tailwind CSS。

库采用全局 BEM 样式。画布使用 `.mvf`，元素使用 `.mvf__node`、`.mvf__edge`、`.mvf__handle`，选中状态使用 `.mvf__node--selected` 等修饰符。可选组件独立使用 `.mvf-background`、`.mvf-minimap` 和 `.mvf-controls`。自定义节点请避开这些命名空间。

在应用的全局样式中，通过外层容器限定主题范围。以下设置只影响 `.review-editor` 内的画布。

```css
.review-editor .mvf {
  --mvf-color-primary: #7c3aed;
  --mvf-background: #faf9ff;
  --mvf-edge-color: #645c85;
  --mvf-node-radius: 10px;
}
```

查看[全部主题变量](https://github.com/2551978946hm/my-vueflow/blob/main/src/styles/variables.css)。默认情况下端口跟随主色，也可单独覆盖 `--mvf-handle-color`。网格颜色可通过 `--mvf-grid-color` 设置，显式传入的 Background `color` 优先。自定义节点可直接引用画布内的 CSS 变量。

从旧版本迁移时，使用了内部选择器的样式或测试需同步更新，例如 `.canvas` → `.mvf`、`.scene` → `.mvf__viewport`、`.node.selected` → `.mvf__node--selected`、`.port.source` → `.mvf__handle--source`。

## 默认值

<<< @/../src/styles/variables.css

[在线修改强调色](../examples/theme.md)

<PlaygroundLink example="theme" />
