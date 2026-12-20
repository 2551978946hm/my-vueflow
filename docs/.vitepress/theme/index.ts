import { useRoute, type Theme } from 'vitepress'
import DefaultTheme from 'vitepress/theme'
import { h, watch } from 'vue'
import PlaygroundLink from '../../components/PlaygroundLink.vue'
import RouteProgress from './RouteProgress.vue'
import 'my-vueflow/style.css'
import './style.css'

export default {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    app.component('PlaygroundLink', PlaygroundLink)
  },
  Layout: {
    setup() {
      const route = useRoute()
      watch(
        () => route.path,
        (_, __, onCleanup) => {
          if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

          const content = document.querySelector('#VPContent .VPDoc .content-container, #VPContent .VPPage')
          const animation = content?.animate(
            [
              { opacity: 0.35, transform: 'translateY(8px)' },
              { opacity: 1, transform: 'translateY(0)' },
            ],
            { duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
          )
          onCleanup(() => {
            if (animation?.playState === 'running') animation.cancel()
          })
        },
        { flush: 'post' },
      )
      return () => h(DefaultTheme.Layout, null, { 'layout-top': () => h(RouteProgress) })
    },
  },
} satisfies Theme
