import { defineComponent, inject, onBeforeUnmount, type InjectionKey, type PropType } from 'vue'
import type { HandleProps, HandleType, HandlePosition } from '../types.js'

export const handleKey: InjectionKey<Set<HandleProps>> = Symbol('nodeHandles')

// * The canvas draws registered ports outside the custom content so clipping cannot hide them.
export default defineComponent({
  name: 'Handle',
  inheritAttrs: false,
  props: {
    isConnectable: { type: Boolean, default: true },
    isConnectableStart: { type: Boolean, default: true },
    isConnectableEnd: { type: Boolean, default: true },
    isValidConnection: Function as PropType<HandleProps['isValidConnection']>,
    offset: Object as PropType<HandleProps['offset']>,
    size: Number,
    style: [String, Object, Array] as PropType<HandleProps['style']>,
    id: { type: String, required: true, validator: (value: string) => !!value },
    type: { type: String as PropType<HandleType>, required: true, validator: (value: string) => ['source', 'target'].includes(value) },
    position: { type: String as PropType<HandlePosition>, required: true, validator: (value: string) => ['top', 'right', 'bottom', 'left'].includes(value) },
  },
  setup(props) {
    const handles = inject(handleKey)
    if (!handles) throw new Error('Handle 必须放在节点组件中')
    handles.add(props)
    onBeforeUnmount(() => handles.delete(props))
    return () => null
  },
})
