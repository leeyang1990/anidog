<template>
  <div class="desktop-shell flex h-[100dvh] w-full overflow-hidden bg-background ac-grass-pattern">
    <!-- Mobile overlay -->
    <div
      v-if="isMobile && !collapsed"
      class="fixed inset-0 bg-ac-night/40 backdrop-blur-sm z-40 transition-opacity"
      @click="collapsed = true"
    />

    <!-- Sidebar -->
    <aside
      class="desktop-sidebar flex flex-col bg-sidebar shrink-0 z-50 transition-all duration-300 border-r-2 border-ac-sand"
      :data-collapsed="isMobile ? false : collapsed"
      :class="[
        isMobile
          ? 'fixed inset-y-0 left-0 w-64 max-w-[82vw] shadow-xl pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]'
          : (collapsed ? 'w-16' : 'w-64'),
        isMobile && collapsed ? '-translate-x-full pointer-events-none' : 'translate-x-0'
      ]"
    >
      <!-- Logo -->
      <div class="h-14 md:h-16 flex items-center justify-between px-4 border-b-2 border-dashed border-ac-sand shrink-0">
        <div class="flex items-center min-w-0">
          <div class="size-9 md:size-10 rounded-2xl bg-ac-grass-light/50 border-2 border-ac-grass flex items-center justify-center shrink-0 shadow-sm">
            <img src="@/assets/logo.svg" alt="Anidog" class="size-6 md:size-7" />
          </div>
          <span v-if="!collapsed || isMobile" class="ml-3 text-lg font-bold text-sidebar-foreground whitespace-nowrap tracking-tight">Anidog</span>
        </div>
        <button
          v-if="isMobile"
          type="button"
          class="size-8 rounded-xl hover:bg-ac-sand/60 text-muted-foreground flex items-center justify-center shrink-0"
          @click="collapsed = true"
          aria-label="Close navigation"
        >
          <CloseOutline class="size-5" />
        </button>
      </div>

      <!-- Navigation -->
      <nav ref="navEl" class="relative flex-1 py-3 overflow-y-auto px-2 space-y-1">
        <!-- 激活项的背景块在条目之间滑动，而不是硬切（动森里选中框也是滑过去的） -->
        <span class="ac-nav-marker" :style="markerStyle" aria-hidden="true" />
        <a
          v-for="item in menuItems"
          :key="item.key"
          :ref="(el) => setNavItemRef(item.key, el)"
          class="relative z-10 flex items-center gap-3 h-11 px-3 rounded-2xl text-sm cursor-pointer transition-colors duration-150 group"
          :class="activeKey === item.key
            ? 'text-white font-bold'
            : 'text-sidebar-foreground/80 hover:text-ac-grass-dark hover:bg-ac-grass-light/30'"
          @click="navigateTo(item.route)"
        >
          <component :is="item.icon" class="size-5 shrink-0 transition-transform group-hover:scale-110" />
          <span v-if="!collapsed || isMobile" class="truncate">{{ item.label }}</span>
        </a>
      </nav>

      <!-- Mobile locale switcher inside drawer -->
      <div v-if="isMobile" class="px-3 pb-2 shrink-0 sm:hidden">
        <LocaleSwitcher class="w-full" />
      </div>

      <!-- User section -->
      <div class="border-t-2 border-dashed border-ac-sand p-3 shrink-0">
        <AcDropdown :options="userOptions" placement="top-start" @select="handleUserSelect">
          <template #trigger>
            <div class="flex items-center cursor-pointer rounded-2xl p-1.5 hover:bg-ac-sand/60 transition-colors">
              <div class="size-9 rounded-full bg-ac-sun/40 border-2 border-ac-sun flex items-center justify-center text-ac-night text-sm font-bold shrink-0">
                {{ authStore.user?.username?.charAt(0)?.toUpperCase() || 'U' }}
              </div>
              <div v-if="!collapsed || isMobile" class="ml-2.5 flex-1 min-w-0">
                <p class="text-sm font-bold text-sidebar-foreground truncate leading-tight">{{ authStore.user?.username || t('account.user') }}</p>
                <span class="text-xs text-sidebar-muted-foreground">{{ authStore.user?.is_admin ? t('account.admin') : t('account.resident') }}</span>
              </div>
            </div>
          </template>
        </AcDropdown>
      </div>
    </aside>

    <!-- Main area -->
    <div class="flex-1 flex flex-col min-w-0 overflow-hidden">
      <!-- Top bar -->
      <header class="desktop-toolbar min-h-14 md:h-16 pt-[env(safe-area-inset-top)] border-b-2 border-ac-sand bg-card/85 backdrop-blur-sm flex items-center gap-2 sm:gap-3 px-3 sm:px-4 md:px-6 shrink-0">
        <button
          type="button"
          class="size-9 rounded-2xl hover:bg-ac-sand/60 text-muted-foreground transition-colors flex items-center justify-center shrink-0"
          @click="collapsed = !collapsed"
          aria-label="Toggle menu"
        >
          <MenuOutline class="size-5" />
        </button>

        <h2 class="text-sm sm:text-base font-bold text-foreground tracking-tight truncate min-w-0">{{ pageTitle }}</h2>

        <div class="flex-1" />

        <!-- Search -->
        <div class="hidden md:block w-72">
          <AcInput
            v-model="searchQuery"
            :placeholder="t('nav.searchPlaceholder')"
            size="md"
            @keyup-enter="handleSearch"
          >
            <template #prefix><SearchOutline class="size-4" /></template>
          </AcInput>
        </div>

        <!-- Mobile Search shortcut -->
        <button
          type="button"
          class="md:hidden size-9 rounded-2xl hover:bg-ac-sand/60 text-muted-foreground transition-colors flex items-center justify-center shrink-0"
          @click="router.push('/search')"
          :title="t('nav.search')"
        >
          <SearchOutline class="size-5" />
        </button>

        <LocaleSwitcher class="hidden sm:inline-flex" />

        <button
          type="button"
          class="size-9 rounded-2xl hover:bg-ac-sand/60 text-muted-foreground transition-colors flex items-center justify-center shrink-0"
          @click="toggleTheme"
          :title="isDark ? t('nav.switchLight') : t('nav.switchDark')"
        >
          <SunnyOutline v-if="isDark" class="size-5 text-ac-sun" />
          <MoonOutline v-else class="size-5" />
        </button>
      </header>

      <!-- Content -->
      <main
        ref="mainContentEl"
        class="desktop-content flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-4 md:p-6 pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-6"
        @touchstart.passive="cancelPendingScrollRestore"
        @wheel.passive="cancelPendingScrollRestore"
      >
        <router-view v-slot="{ Component, route }">
          <transition
            :name="routeTransitionName(route)"
            mode="out-in"
            @before-leave="handleRouteBeforeLeave"
            @enter="handleRouteEnter"
            @after-enter="handleRouteAfterEnter"
          >
            <keep-alive :include="cachedViews">
              <component :is="Component" :key="routeComponentKey(route)" />
            </keep-alive>
          </transition>
        </router-view>
      </main>

      <!-- Mobile bottom navigation bar -->
      <nav
        aria-label="Mobile navigation"
        class="mobile-bottom-nav md:hidden fixed bottom-0 inset-x-0 z-30 bg-card/95 backdrop-blur-md border-t-2 border-ac-sand px-1.5 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] grid grid-cols-5 gap-1 shadow-[0_-4px_16px_rgba(0,0,0,0.06)]"
      >
        <button
          v-for="tab in mobileBottomTabs"
          :key="tab.key"
          type="button"
          class="flex flex-col items-center justify-center gap-0.5 py-1 rounded-xl transition-colors min-w-0"
          :class="activeKey === tab.key
            ? 'text-ac-grass-dark bg-ac-grass-light/25 font-bold'
            : 'text-muted-foreground active:bg-ac-sand/50'"
          @click="navigateTo(tab.route)"
        >
          <component :is="tab.icon" class="size-5 shrink-0" />
          <span class="text-[10px] leading-tight truncate max-w-full px-0.5">{{ tab.label }}</span>
        </button>
      </nav>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuthStore } from '../../stores/auth'
import { useResponsive } from '../../composables/useResponsive'
import {
  MenuOutline, CloseOutline, SearchOutline, SunnyOutline, MoonOutline,
  HomeOutline, FilmOutline, DownloadOutline, SettingsOutline,
  CalendarOutline, LogoRss, NotificationsOutline,
  LibraryOutline, CodeSlashOutline,
} from '@vicons/ionicons5'
import { AcInput, AcDropdown } from '../../components/ac'
import LocaleSwitcher from '../../components/Common/LocaleSwitcher.vue'
import { useI18n } from 'vue-i18n'
import { installRouteTransitionOrigin, routeTransitionName } from '@/composables/useRouteTransition'
import { layoutScrollMemory, registerScrollContainer } from '@/utils/scrollPosition'

const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()
const { isMobile } = useResponsive()
const { t } = useI18n({ useScope: 'global' })

const collapsed = ref(isMobile.value)
const searchQuery = ref('')
const mainContentEl = ref(null)
const cachedViews = ['AnimeLibrary', 'Calendar', 'AnimeList']

function routeComponentKey(r) {
  return cachedViews.includes(r.name) ? r.name : r.fullPath
}

function cancelPendingScrollRestore() {
  layoutScrollMemory.cancelPending()
}

let isRouteLeaving = false

function handleRouteBeforeLeave() {
  isRouteLeaving = true
}

function applyScrollTop(top) {
  if (mainContentEl.value && top !== null) {
    mainContentEl.value.scrollTop = top
  }
}

function restorePendingScroll(key, consume = false) {
  const top = consume
    ? layoutScrollMemory.consumeRestore(key)
    : layoutScrollMemory.peekRestore(key)
  if (top === null) return
  applyScrollTop(top)
  if (!consume && typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(() => {
      const stillPending = layoutScrollMemory.peekRestore(key)
      if (stillPending !== null) applyScrollTop(stillPending)
    })
  }
}

function handleRouteEnter() {
  isRouteLeaving = false
  restorePendingScroll(route.fullPath, false)
}

function handleRouteAfterEnter() {
  isRouteLeaving = false
  restorePendingScroll(route.fullPath, true)
}

const isDark = ref(localStorage.getItem('theme') === 'dark')

watch(isMobile, (mobile) => {
  if (mobile) collapsed.value = true
})

watch(() => route.fullPath, () => {
  if (isMobile.value) collapsed.value = true
})

const menuItems = computed(() => [
  { label: t('nav.dashboard'),     key: 'dashboard',      icon: HomeOutline,          route: '/' },
  { label: t('nav.anime'),         key: 'anime-list',     icon: FilmOutline,          route: '/anime' },
  { label: t('nav.downloads'),     key: 'downloads',      icon: DownloadOutline,      route: '/downloads' },
  { label: t('nav.rss'),           key: 'rss',            icon: LogoRss,              route: '/rss' },
  { label: t('nav.calendar'),      key: 'calendar',       icon: CalendarOutline,      route: '/calendar' },
  { label: t('nav.library'),       key: 'anime-library',  icon: LibraryOutline,       route: '/anime-library' },
  { label: t('nav.rules'),         key: 'stream-rules',   icon: CodeSlashOutline,     route: '/stream-rules' },
  { label: t('nav.search'),        key: 'search',         icon: SearchOutline,        route: '/search' },
  { label: t('nav.notifications'), key: 'notifications',  icon: NotificationsOutline, route: '/notifications' },
  { label: t('nav.settings'),      key: 'settings',       icon: SettingsOutline,      route: '/settings' },
])

const mobileBottomTabs = computed(() => [
  { label: t('nav.anime'),     key: 'anime-list',    icon: FilmOutline,     route: '/anime' },
  { label: t('nav.library'),   key: 'anime-library', icon: LibraryOutline,  route: '/anime-library' },
  { label: t('nav.calendar'),  key: 'calendar',      icon: CalendarOutline, route: '/calendar' },
  { label: t('nav.downloads'), key: 'downloads',     icon: DownloadOutline, route: '/downloads' },
  { label: t('nav.search'),    key: 'search',        icon: SearchOutline,   route: '/search' },
])

const userOptions = computed(() => [
  { label: t('nav.settings'), key: 'settings' },
  { type: 'divider', key: 'd1' },
  { label: t('account.logout'), key: 'logout', danger: true },
])

const activeKey = computed(() => {
  const path = route.path
  if (path.startsWith('/anime-library')) return 'anime-library'
  if (path.startsWith('/anime')) return 'anime-list'
  if (path.startsWith('/downloads')) return 'downloads'
  if (path.startsWith('/rss')) return 'rss'
  if (path.startsWith('/calendar')) return 'calendar'
  if (path.startsWith('/stream-rules')) return 'stream-rules'
  if (path.startsWith('/search')) return 'search'
  if (path.startsWith('/notifications')) return 'notifications'
  if (path.startsWith('/settings')) return 'settings'
  return 'dashboard'
})

const pageTitle = computed(() => {
  const item = menuItems.value.find(m => m.key === activeKey.value)
  return item?.label || 'AniDog'
})

function navigateTo(route_path) {
  router.push(route_path)
  if (isMobile.value) collapsed.value = true
}

function handleSearch() {
  if (searchQuery.value.trim()) {
    router.push({ path: '/search', query: { q: searchQuery.value.trim() } })
    searchQuery.value = ''
  }
}

function toggleTheme() {
  isDark.value = !isDark.value
  document.documentElement.classList.toggle('dark', isDark.value)
  localStorage.setItem('theme', isDark.value ? 'dark' : 'light')
}

function handleUserSelect(key) {
  if (key === 'logout') {
    authStore.logout()
    router.push('/auth/login')
  } else if (key === 'settings') {
    router.push('/settings')
  }
}

const markerStyle = computed(() => ({
  transform: `translateY(${marker.value.top}px)`,
  height: `${marker.value.height}px`,
  opacity: marker.value.visible ? 1 : 0,
}))

const navEl = ref(null)
const navItemEls = new Map()
const marker = ref({ top: 0, height: 0, visible: false })

function setNavItemRef(key, el) {
  if (el) navItemEls.set(key, el)
  else navItemEls.delete(key)
}

// 指示器直接读条目的 offsetTop/offsetHeight（相对滚动容器），
// 折叠展开展开、窗口缩放、导航滚动都只需重算一次位置，不参与布局动画。
function syncMarker() {
  const el = navItemEls.get(activeKey.value)
  if (!el) {
    marker.value = { ...marker.value, visible: false }
    return
  }
  marker.value = { top: el.offsetTop, height: el.offsetHeight, visible: true }
}

watch([activeKey, collapsed], async () => {
  await nextTick()
  syncMarker()
})

let navResizeObserver = null
let disposeScrollContainer = null
let disposeScrollListener = null
let disposeTransitionOrigin = null
onMounted(async () => {
  disposeScrollContainer = registerScrollContainer(() => mainContentEl.value)
  disposeScrollListener = layoutScrollMemory.onPrepareRestore((key) => {
    if (isRouteLeaving) return
    nextTick(() => {
      if (!isRouteLeaving && route.fullPath === key) {
        restorePendingScroll(key, true)
      }
    })
  })
  disposeTransitionOrigin = installRouteTransitionOrigin()
  await nextTick()
  syncMarker()
  if (typeof ResizeObserver !== 'undefined' && navEl.value) {
    navResizeObserver = new ResizeObserver(() => syncMarker())
    navResizeObserver.observe(navEl.value)
  }
  document.documentElement.classList.toggle('dark', isDark.value)
  if (isMobile.value) collapsed.value = true
})

onBeforeUnmount(() => {
  disposeScrollContainer?.()
  disposeScrollListener?.()
  disposeTransitionOrigin?.()
  navResizeObserver?.disconnect()
})
</script>
