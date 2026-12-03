import { createRouter, createWebHashHistory, createWebHistory } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { isDesktopRuntime } from '../utils/desktop'
import { getScrollContainer, layoutScrollMemory } from '../utils/scrollPosition'

const routes = [
  {
    path: '/',
    component: () => import('../views/Layout/NaiveLayout.vue'),
    meta: { requiresAuth: true },
    children: [
      {
        path: '',
        name: 'Dashboard',
        component: () => import('../views/Dashboard.vue'),
      },
      {
        path: 'anime',
        name: 'AnimeList',
        component: () => import('../views/Anime/NaiveAnimeList.vue'),
      },
      {
        path: 'anime/:id',
        name: 'AnimeDetail',
        component: () => import('../views/Anime/AnimeDetail.vue'),
        props: true,
        // 从卡片长出来的页面用扩大式转场（见 useRouteTransition）
        meta: { transition: 'expand' },
      },
      {
        path: 'rss',
        name: 'RSSList',
        component: () => import('../views/RSS/RSSManagement.vue'),
        meta: { transition: 'wave' },
      },
      {
        path: 'downloads',
        name: 'Downloads',
        component: () => import('../views/Downloads/DownloadList.vue'),
      },
      {
        path: 'calendar',
        name: 'Calendar',
        component: () => import('../views/Calendar/index.vue'),
      },
      {
        path: 'search',
        name: 'Search',
        component: () => import('../views/Search/index.vue'),
      },
      {
        path: 'anime-library',
        name: 'AnimeLibrary',
        component: () => import('../views/Anime/AnimeLibrary.vue'),
        meta: { transition: 'wave' },
      },
      {
        path: 'anime-library/:id',
        name: 'BangumiDetail',
        meta: { transition: 'expand' },
        component: () => import('../views/Anime/AnimeDetail.vue'),
        props: true,
      },
      {
        path: 'stream-rules',
        name: 'StreamRules',
        component: () => import('../views/StreamRules/index.vue'),
        meta: { transition: 'wave' },
      },
      {
        path: 'notifications',
        name: 'Notifications',
        component: () => import('../views/Notification/index.vue'),
      },
      {
        path: 'settings',
        name: 'Settings',
        component: () => import('../views/Settings/index.vue'),
      },
    ],
  },
  {
    path: '/auth',
    component: () => import('../views/Layout/AuthLayout.vue'),
    children: [
      {
        path: 'login',
        name: 'Login',
        component: () => import('../views/Auth/NaiveLogin.vue'),
      },
      {
        path: 'register',
        name: 'Register',
        component: () => import('../views/Auth/Register.vue'),
      },
    ],
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'NotFound',
    component: () => import('../views/NotFound.vue'),
  },
]

const router = createRouter({
  // Wails 的自定义协议不具备传统 Web 服务器的 history fallback，桌面版用 hash
  // 路由；浏览器与 Docker 部署继续保持原有的干净 URL。
  history: isDesktopRuntime() ? createWebHashHistory() : createWebHistory(),
  routes,
  scrollBehavior(to, from, savedPosition) {
    // 同页面仅变更 query（如筛选条件同步）不重置滚动位置
    if (to.path === from.path && !savedPosition) {
      return false
    }
    layoutScrollMemory.prepareRestore(to.fullPath, Boolean(savedPosition))
    // 布局内真正滚动的是 <main> 容器，由 NaiveLayout 在转场入场时恢复其 scrollTop
    if (getScrollContainer()) {
      return false
    }
    if (savedPosition) return savedPosition
    return { top: 0 }
  },
})

router.beforeEach(async (to, from, next) => {
  if (from.matched.length > 0 && from.fullPath !== to.fullPath) {
    const container = getScrollContainer()
    if (container) {
      layoutScrollMemory.save(from.fullPath, container.scrollTop)
    }
  }

  const authStore = useAuthStore()
  const requiresAuth = to.matched.some(record => record.meta.requiresAuth)

  if (requiresAuth) {
    if (!authStore.isLoggedIn) {
      next({ name: 'Login', query: { redirect: to.fullPath } })
    } else if (!authStore.user) {
      try {
        await authStore.fetchUserInfo()
        next()
      } catch (error) {
        authStore.logout()
        next({ name: 'Login', query: { redirect: to.fullPath } })
      }
    } else {
      next()
    }
  } else {
    next()
  }
})

export default router
