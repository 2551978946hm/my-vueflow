import type { InjectionKey } from 'vue'

// * Playground 加载的是构建后的组件库，两份模块使用同一个键。计数器只属于提供它的画布。
export const routeProbeKey: InjectionKey<() => void> = Symbol.for('my-vueflow:route-probe')
