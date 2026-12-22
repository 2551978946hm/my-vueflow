import { createRouter, createWebHashHistory } from 'vue-router'
import Workbench from './Workbench.vue'
import { catalog } from './examples'
import { examplePath, migrateLink } from './paths'

const migrated = migrateLink(new URL(location.href))
if (migrated) history.replaceState(history.state, '', migrated.href)

export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    ...Object.keys(catalog).map(id => ({
      path: examplePath(id),
      name: id,
      component: id === 'performance' ? () => import('./performance/Benchmark.vue') : Workbench,
      props: { id },
    })),
    { path: '/:pathMatch(.*)*', redirect: examplePath('basic') },
  ],
})
