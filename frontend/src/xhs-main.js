import "./utils/settingsStore";
import { createApp } from 'vue';
import { createRouter, createWebHashHistory } from 'vue-router';
import App from './App.vue';
import XhsStandalone from './views/XhsStandalone.vue';
import './style.css';
import './styles/native-liquid-glass.css';
import './styles/liquid-glass.css';
import { initViewportAdaptation } from './utils/viewport';
import { probeFastestEndpoint } from './utils/endpoint';

initViewportAdaptation();
probeFastestEndpoint();

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', component: XhsStandalone },
    { path: '/xhs', component: XhsStandalone },
    { path: '/xhs/:momentId', component: XhsStandalone },
    { path: '/:pathMatch(.*)*', redirect: '/' }
  ]
});

createApp(App).use(router).mount('#app');
