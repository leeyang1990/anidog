<template>
  <div>
    <AcPageHeader :title="t('pages.dashboard.title')" :subtitle="t('pages.dashboard.subtitle')">
      <template #actions>
        <AcButton variant="outline" size="md" :loading="loading" @click="fetchDashboardData">
          <template #icon><RefreshOutline class="size-4" /></template>
          {{ t('pages.dashboard.refresh') }}
        </AcButton>
      </template>
    </AcPageHeader>

    <!-- Loading -->
    <div v-if="loading && !stats.animeCount" class="flex items-center justify-center py-20">
      <AcSpinner :size="48" />
    </div>

    <!-- Error -->
    <div v-else-if="error" class="flex flex-col items-center justify-center py-20 text-center">
      <p class="text-base text-muted-foreground mb-4">{{ error }}</p>
      <AcButton variant="primary" @click="fetchDashboardData">{{ t('pages.dashboard.retry') }}</AcButton>
    </div>

    <template v-else>
      <!-- Stats: 4 cards -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4 mb-4 sm:mb-6">
        <AcCard v-for="stat in statCards" :key="stat.label" hoverable padding="md" rounded="2xl">
          <div class="flex items-center gap-2 mb-2 sm:mb-3 min-w-0">
            <div class="size-8 sm:size-9 rounded-xl sm:rounded-2xl flex items-center justify-center shrink-0" :class="stat.iconBg">
              <component :is="stat.icon" class="size-4 sm:size-5" :class="stat.iconColor" />
            </div>
            <span class="text-xs sm:text-sm font-bold text-muted-foreground truncate">{{ stat.label }}</span>
          </div>
          <div class="text-2xl sm:text-3xl font-bold tracking-tight font-num text-foreground"><AcCountUp :value="stat.value" from-zero /></div>
          <div v-if="stat.sub" class="text-[11px] sm:text-xs text-muted-foreground mt-1 truncate">{{ stat.sub }}</div>
        </AcCard>
      </div>

      <!-- Charts -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-3 sm:gap-4 mb-4 sm:mb-6">
        <AcCard padding="lg" rounded="2xl" class="lg:col-span-2">
          <h3 class="text-sm sm:text-base font-bold tracking-tight mb-3 sm:mb-4 text-foreground">{{ t('pages.dashboard.recent7') }}</h3>
          <div class="h-52 sm:h-64">
            <Line v-if="chartData" :data="chartData" :options="chartOptions" />
          </div>
        </AcCard>
        <AcCard padding="lg" rounded="2xl">
          <h3 class="text-sm sm:text-base font-bold tracking-tight mb-3 sm:mb-4 text-foreground">{{ t('pages.dashboard.statusDistribution') }}</h3>
          <div class="h-52 sm:h-64 flex items-center justify-center">
            <Doughnut v-if="doughnutData && hasAnyDownload" :data="doughnutData" :options="doughnutOptions" />
            <AcEmpty v-else :title="t('pages.dashboard.noDownloads')" :description="t('pages.dashboard.noDownloadsDesc')" />
          </div>
        </AcCard>
      </div>

      <!-- Recent downloads -->
      <AcCard padding="none" rounded="2xl">
        <div class="px-4 sm:px-6 pt-4 sm:pt-5 pb-3 flex items-center justify-between gap-2">
          <h3 class="text-sm sm:text-base font-bold tracking-tight text-foreground">{{ t('pages.dashboard.recent') }}</h3>
          <router-link to="/downloads" class="text-xs text-ac-grass-dark hover:underline font-bold shrink-0">
            {{ t('pages.dashboard.viewAll') }}
          </router-link>
        </div>

        <!-- Mobile card list -->
        <div v-if="recentDownloads.length" class="md:hidden divide-y-2 divide-dashed divide-ac-sand border-t-2 border-dashed border-ac-sand">
          <div v-for="dl in recentDownloads" :key="`m-${dl.id}`" class="px-4 py-3 space-y-2">
            <div class="text-sm font-bold text-foreground line-clamp-2 break-words leading-snug" :title="dl.name">
              {{ dl.name }}
            </div>
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <div class="flex items-center gap-1.5 flex-wrap">
                <AcTag :variant="dl.status === 'failed' && downloadOutcome(dl) !== 'error' ? 'sun' : statusVariant(dl.status)" size="sm">
                  {{ dl.status === 'failed' ? t(`pages.downloads.outcome_${downloadOutcome(dl)}`) : statusText(dl.status) }}
                </AcTag>
                <AcTag variant="wood" size="sm">{{ sourceShort(dl) }}</AcTag>
              </div>
              <div class="flex items-center gap-2 text-xs text-muted-foreground font-num">
                <span>{{ formatSize(dl.total_bytes || dl.downloaded_bytes) }}</span>
                <span>·</span>
                <span>{{ formatTime(dl.updated_at) }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Desktop table -->
        <div class="hidden md:block overflow-x-auto">
          <table class="w-full">
            <thead>
              <tr class="border-y-2 border-dashed border-ac-sand text-left text-xs text-muted-foreground bg-ac-sand/30">
                <th class="py-3 pl-6 font-bold">{{ t('pages.dashboard.name') }}</th>
                <th class="py-3 font-bold">{{ t('pages.dashboard.source') }}</th>
                <th class="py-3 font-bold">{{ t('pages.dashboard.size') }}</th>
                <th class="py-3 font-bold">{{ t('pages.dashboard.status') }}</th>
                <th class="py-3 pr-6 font-bold">{{ t('pages.dashboard.updated') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="dl in recentDownloads" :key="dl.id" class="border-b-2 border-dashed border-ac-sand last:border-0 hover:bg-ac-cream/50 transition-colors">
                <td class="py-3 pl-6 text-sm max-w-[360px]">
                  <div class="truncate" :title="dl.name">{{ dl.name }}</div>
                </td>
                <td class="py-3 text-sm">
                  <AcTag variant="wood">{{ sourceShort(dl) }}</AcTag>
                </td>
                <td class="py-3 text-sm text-muted-foreground whitespace-nowrap font-num">{{ formatSize(dl.total_bytes || dl.downloaded_bytes) }}</td>
                <td class="py-3 text-sm">
                  <AcTag :variant="dl.status === 'failed' && downloadOutcome(dl) !== 'error' ? 'sun' : statusVariant(dl.status)">{{ dl.status === 'failed' ? t(`pages.downloads.outcome_${downloadOutcome(dl)}`) : statusText(dl.status) }}</AcTag>
                </td>
                <td class="py-3 pr-6 text-xs text-muted-foreground whitespace-nowrap font-num">{{ formatTime(dl.updated_at) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <AcEmpty v-if="!recentDownloads.length" :title="t('pages.dashboard.emptyTitle')" :description="t('pages.dashboard.emptyDesc')" class="py-8" />
      </AcCard>
    </template>
  </div>
</template>

<script setup>
import { downloadOutcome } from '../utils/downloadOutcome'
import { ref, computed, onMounted, watch } from 'vue'
import { useToast } from '../composables/useToast'
import {
  FilmOutline, LogoRss, DownloadOutline, CheckmarkCircleOutline, RefreshOutline,
} from '@vicons/ionicons5'
import { Line, Doughnut } from 'vue-chartjs'
import {
  Chart as ChartJS, CategoryScale, LinearScale, PointElement,
  LineElement, Title, Tooltip, Legend, ArcElement,
} from 'chart.js'
import dayjs from 'dayjs'
import { get } from '@/utils/api'
import { AcPageHeader, AcCard, AcButton, AcSpinner, AcTag, AcEmpty, AcCountUp } from '../components/ac'
import { useI18n } from 'vue-i18n'
import { useSkin } from '@/composables/useSkin'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend, ArcElement)

const CHART_PALETTES = {
  'ac-grove': { primary: '#7CB342', pending: '#FFB74D', downloading: '#81D4FA', completed: '#66BB6A', paused: '#8D6E63', failed: '#E57373' },
  classic: { primary: '#6366F1', pending: '#F59E0B', downloading: '#0EA5E9', completed: '#10B981', paused: '#64748B', failed: '#F43F5E' },
}

const loading = ref(false)
const error = ref(null)
const stats = ref({ animeCount: 0, rssFeedCount: 0, downloading: 0, completed: 0, pending: 0, failed: 0, paused: 0, total: 0 })
const recentDownloads = ref([])
const toast = useToast()
const { t, locale } = useI18n({ useScope: 'global' })
const { skin } = useSkin()

const chartData = ref(null)
const doughnutData = ref(null)
const chartPoints = ref([])
const chartPalette = computed(() => CHART_PALETTES[skin.value] || CHART_PALETTES.classic)

const hasAnyDownload = computed(() => stats.value.total > 0)

const chartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: { legend: { display: false } },
  scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } },
}
const doughnutOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: { legend: { position: 'bottom' } },
}

const statCards = computed(() => [
  { label: t('pages.dashboard.animeCount'), value: stats.value.animeCount, icon: FilmOutline, iconBg: 'bg-ac-grass-light/40', iconColor: 'text-ac-grass-dark', sub: '' },
  { label: t('pages.dashboard.rssCount'), value: stats.value.rssFeedCount, icon: LogoRss, iconBg: 'bg-ac-sun/30', iconColor: 'text-ac-sun-dark', sub: '' },
  { label: t('pages.dashboard.downloading'), value: stats.value.downloading, icon: DownloadOutline, iconBg: 'bg-ac-sky/40', iconColor: 'text-ac-sky-dark', sub: stats.value.pending ? t('pages.dashboard.waitingCount', { count: stats.value.pending }) : '' },
  { label: t('pages.dashboard.completed'), value: stats.value.completed, icon: CheckmarkCircleOutline, iconBg: 'bg-ac-leaf/30', iconColor: 'text-ac-leaf-dark', sub: stats.value.failed ? t('pages.dashboard.failedCount', { count: stats.value.failed }) : '' },
])

function statusVariant(status) {
  return { completed: 'leaf', downloading: 'sky', pending: 'sun', paused: 'wood', failed: 'heart' }[status] || 'default'
}
function statusText(status) {
  return t(`status.${status}`, status)
}
function sourceShort(dl) {
  if (dl.download_type === 'stream') return 'Stream'
  if (dl.download_type === 'torrent') return 'BT'
  return dl.source || '—'
}
function formatTime(t) { return t ? dayjs(t).format('MM-DD HH:mm') : '—' }
function formatSize(b) {
  if (!b || b <= 0) return '—'
  const u = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.min(Math.floor(Math.log(b) / Math.log(1024)), u.length - 1)
  return (b / Math.pow(1024, i)).toFixed(1) + ' ' + u[i]
}

function rebuildCharts() {
  const points = chartPoints.value
  const palette = chartPalette.value
  chartData.value = {
    labels: points.map(p => dayjs(p.date).format('MM-DD')),
    datasets: [{
      label: t('pages.dashboard.downloadCount'),
      data: points.map(p => p.count || 0),
      fill: true,
      borderColor: palette.primary,
      backgroundColor: palette.primary + '33',
      tension: 0.4,
      pointRadius: 4,
      pointBackgroundColor: palette.primary,
      pointBorderColor: '#fff',
      pointBorderWidth: 2,
    }],
  }
  doughnutData.value = {
    labels: [...['pending', 'downloading', 'completed', 'paused'].map(statusText), ...['error', 'rejected', 'review', 'reused'].map(key => t(`pages.downloads.outcome_${key}`))],
    datasets: [{
      data: [stats.value.pending, stats.value.downloading, stats.value.completed, stats.value.paused, stats.value.failed, stats.value.rejected, stats.value.review, stats.value.reused],
      backgroundColor: [palette.pending, palette.downloading, palette.completed, palette.paused, palette.failed, '#D1A34A', '#A9A2E8', '#81B6CC'],
      borderWidth: skin.value === 'classic' ? 2 : 4,
      borderColor: 'hsl(var(--card))',
    }],
  }
}

async function fetchDashboardData() {
  loading.value = true
  error.value = null
  try {
    const data = await get('/dashboard')
    const rawStats = data.stats || {}
    const ds = rawStats.download_stats || {}
    stats.value = {
      animeCount: rawStats.anime_count || 0,
      rssFeedCount: rawStats.rss_feed_count || 0,
      total: ds.total || 0,
      pending: ds.pending || 0,
      downloading: ds.downloading || 0,
      completed: ds.completed || 0,
      failed: ds.failed || 0,
      rejected: ds.rejected || 0,
      review: ds.review || 0,
      reused: ds.reused || 0,
      paused: ds.paused || 0,
    }
    chartPoints.value = Array.isArray(data.downloadStats) ? data.downloadStats : []
    rebuildCharts()
    recentDownloads.value = Array.isArray(data.recentDownloads) ? data.recentDownloads : []
  } catch (err) {
    const msg = err.message || t('pages.dashboard.loadFailed')
    error.value = msg
    toast.error(msg)
  } finally {
    loading.value = false
  }
}

onMounted(fetchDashboardData)
watch([skin, locale], rebuildCharts)
</script>
