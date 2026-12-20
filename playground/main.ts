import { createApp } from 'vue'
import App from './App.vue'
import 'element-plus/es/components/select/style/css'
import 'element-plus/es/components/switch/style/css'
import 'element-plus/es/components/button/style/css'
import 'element-plus/es/components/message/style/css'
import 'element-plus/es/components/message-box/style/css'
import 'element-plus/es/components/collapse/style/css'
import 'element-plus/es/components/link/style/css'
import 'element-plus/theme-chalk/dark/css-vars.css'
import './style.css'

createApp(App).mount('#app')

window.addEventListener('hashchange', () => location.reload())
