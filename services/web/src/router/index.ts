import { createRouter, createWebHistory } from 'vue-router'
import DreamHome from '@/views/DreamHome.vue'

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      name: 'dream-home',
      component: DreamHome,
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/',
    },
  ],
})
