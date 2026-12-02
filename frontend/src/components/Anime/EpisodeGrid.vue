<template>
  <div class="space-y-3">
    <!-- 头部：进度 + 操作 -->
    <div class="flex items-center justify-between flex-wrap gap-2">
      <div class="text-sm">
        <span class="font-bold">📺 剧集进度</span>
        <span class="text-muted-foreground ml-2 font-num">
          {{ completedCount }} / {{ effectiveCount }} 集可播放
          <span v-if="completedCount > 0">· 符合偏好 {{ meetsTargetCount }} 集</span>
          <span v-if="upgradeNeededCount > 0" class="text-ac-sun-dark">· 待升级 {{ upgradeNeededCount }} 集</span>
          <span v-if="qualityUnknownCount > 0" class="text-muted-foreground">· 待核验 {{ qualityUnknownCount }} 集</span>
          <span v-if="!episodeCount && effectiveCount > 0" class="text-ac-sun-dark text-xs">（集数未知，按已下载动态显示）</span>
          <span v-if="downloadingCount > 0" class="text-ac-sky-dark">· 下载中 {{ downloadingCount }}</span>
          <span v-if="upcomingCount > 0" class="text-ac-sky-dark">· 待发布 {{ upcomingCount }}</span>
          <span v-if="noResourceCount > 0" class="text-ac-sun-dark">· 未命中 {{ noResourceCount }}</span>
        </span>
      </div>
      <div class="flex items-center gap-1.5 sm:gap-2 flex-wrap">
        <span class="text-xs text-muted-foreground font-bold">自动模式 <span class="text-ac-grass-dark">ON</span></span>
        <AcButton size="sm" variant="outline" @click="openManualSearch(0)">
          🔍 手动选种
        </AcButton>
        <AcButton size="sm" variant="outline" :loading="triggering" @click="triggerSearch">
          {{ triggering ? '搜索中...' : '立即全量搜索' }}
        </AcButton>
      </div>
    </div>

    <div v-if="seasonUpgrade" class="rounded-xl border border-ac-sky/40 bg-ac-sky/10 px-3 py-2 text-sm">
      <div class="font-bold">{{ seasonUpgrade.status === 'paused' ? '整季升级已暂停' : '完结整季升级' }} · {{ seasonUpgrade.status === 'pending' ? '排队中' : seasonUpgrade.status === 'downloading' ? '下载中' : '保留当前版本' }}</div>
      <p class="text-xs text-muted-foreground mt-1">{{ seasonUpgrade.upgrade_reason }}</p>
      <router-link to="/downloads" class="text-xs text-ac-sky-dark underline">查看升级任务 #{{ seasonUpgrade.id }} →</router-link>
    </div>
    <p v-else-if="upgradeNeededCount > 0" class="text-xs text-muted-foreground">{{ seasonFinished ? '已完结，正在寻找符合偏好的完整合集；现有版本仍可播放。' : '追更中，已记录待升级项；确认完结后统一评估整季升级。' }}</p>

    <!-- 格子 -->
    <div v-if="effectiveCount > 0" class="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-1.5 sm:gap-2">
      <button v-for="ep in episodeStatusList" :key="ep.episode_number"
        class="aspect-square rounded-xl border-2 flex flex-col items-center justify-center text-xs transition-all relative hover:-translate-y-0.5"
        :class="cellClass(ep)"
        :title="tooltipText(ep)"
        @click="openDetail(ep.episode_number)">
        <span class="font-num font-bold">{{ String(ep.episode_number).padStart(2, '0') }}</span>
        <!-- 状态图标 -->
        <CheckmarkCircleOutline v-if="ep.status === 'completed'" class="size-3 absolute top-0.5 right-0.5 text-ac-leaf-dark" />
        <CloudDownloadOutline v-else-if="ep.status === 'downloading' || ep.status === 'pending'" class="size-3 absolute top-0.5 right-0.5 text-ac-sky-dark animate-pulse" />
        <AlertCircleOutline v-else-if="ep.status === 'no_resource'" class="size-3 absolute top-0.5 right-0.5 text-ac-sun-dark" />
        <TimeOutline v-else-if="ep.status === 'upcoming'" class="size-3 absolute top-0.5 right-0.5 text-ac-sky-dark" />
        <!-- 来源 badge -->
        <span v-if="ep.status === 'completed'" class="absolute bottom-0.5 right-0.5 text-[9px] font-bold opacity-70">
          {{ sourceBadge(ep) }}
        </span>
        <!-- 待发布日期 -->
        <span v-else-if="ep.status === 'upcoming' && ep.air_date"
          class="absolute bottom-0.5 left-1/2 -translate-x-1/2 text-[9px] text-ac-sky-dark whitespace-nowrap font-num">
          {{ shortDate(ep.air_date) }}
        </span>
      </button>
    </div>

    <div v-else class="text-sm text-muted-foreground py-6 text-center">
      还没有集数信息
    </div>

    <!-- 详情抽屉 -->
    <EpisodeDetailDrawer
      v-model:show="showDrawer"
      :anime-id="animeId"
      :anime-title="animeTitle"
      :episode="selectedEp"
      :downloads="downloadsByEp[selectedEp] || []"
      :diagnosis="diagnosisByEp[selectedEp]"
      :ep-meta="epMetaByEp[selectedEp]"
      @refresh="refresh"
      @manual-search="openManualSearch"
    />

    <!-- 手动选种对话框 -->
    <ManualSearchDialog
      v-model:show="showManualSearch"
      :anime-id="animeId"
      :anime-title="animeTitle"
      :episode="manualSearchEp"
      @downloaded="refresh"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import {
  CheckmarkCircleOutline, CloudDownloadOutline, AlertCircleOutline, TimeOutline,
} from '@vicons/ionicons5'
import { get, post } from '@/utils/api'
import { useToast } from '@/composables/useToast'
import { groupEpisodeDownloads } from '@/utils/episodeDownloads'
import { AcButton } from '@/components/ac'
import EpisodeDetailDrawer from './EpisodeDetailDrawer.vue'
import ManualSearchDialog from './ManualSearchDialog.vue'

const props = defineProps({
  animeId: { type: Number, required: true },
  animeTitle: { type: String, default: '' },
  episodeCount: { type: Number, default: 0 },
})

const toast = useToast()

const downloads = ref([])
const diagnosis = ref([])
const episodeStatus = ref([])
const seasonUpgrade = ref(null)
const seasonFinished = ref(false)
const triggering = ref(false)

const showDrawer = ref(false)
const selectedEp = ref(0)

const showManualSearch = ref(false)
const manualSearchEp = ref(0)

let pollTimer = null

const downloadsByEp = computed(() => groupEpisodeDownloads(downloads.value, episodeStatus.value))

const diagnosisByEp = computed(() => {
  const map = {}
  for (const e of diagnosis.value) {
    map[e.episode_number] = e
  }
  return map
})

const epMetaByEp = computed(() => {
  const map = {}
  for (const e of episodeStatus.value) {
    map[e.episode_number] = e
  }
  return map
})

const episodeStatusList = computed(() => episodeStatus.value)

const effectiveCount = computed(() => episodeStatus.value.length)

const meetsTargetCount = computed(() => episodeStatus.value.filter(e => e.status === 'completed' && e.quality_status === 'meets_target').length)
const upgradeNeededCount = computed(() => episodeStatus.value.filter(e => e.status === 'completed' && e.quality_status === 'upgrade_needed').length)
const qualityUnknownCount = computed(() => episodeStatus.value.filter(e => e.status === 'completed' && (!e.quality_status || e.quality_status === 'unknown')).length)
const completedCount = computed(() => episodeStatus.value.filter(e => e.status === 'completed').length)
const downloadingCount = computed(() => episodeStatus.value.filter(e => e.status === 'downloading' || e.status === 'pending').length)
const upcomingCount = computed(() => episodeStatus.value.filter(e => e.status === 'upcoming').length)
const noResourceCount = computed(() => episodeStatus.value.filter(e => e.status === 'no_resource').length)

function cellClass(ep) {
  switch (ep.status) {
    case 'completed':
      return 'bg-ac-leaf/15 border-ac-leaf/40 text-ac-leaf-dark hover:bg-ac-leaf/25 cursor-pointer'
    case 'downloading':
    case 'pending':
      return 'bg-ac-sky/15 border-ac-sky/40 text-ac-sky-dark hover:bg-ac-sky/25 cursor-pointer'
    case 'no_resource':
      return 'bg-ac-sun/15 border-ac-sun/40 text-ac-sun-dark hover:bg-ac-sun/25 cursor-pointer'
    case 'upcoming':
      return 'bg-ac-sky/5 border-ac-sky/30 text-ac-sky-dark hover:bg-ac-sky/15 cursor-pointer'
    default:
      return 'bg-card border-ac-sand text-muted-foreground hover:border-ac-grass hover:bg-ac-sand/30 cursor-pointer'
  }
}

function sourceBadge(ep) {
  if (ep.upgrade_download_id) return '升级中'
  if (ep.quality_status === 'upgrade_needed') return '待升级'
  if (!ep.quality_status || ep.quality_status === 'unknown') return '待核验'
  const map = { bt: 'BT', mikan: 'BT', stream: 'Str', rss: 'RSS', bangumi: 'Str', manual: '手' }
  return map[ep.source] || ''
}

function shortDate(d) {
  if (!d || d.length < 10) return d
  return `${d.slice(5, 7)}/${d.slice(8, 10)}`
}

function tooltipText(ep) {
  const titleHint = ep.name_cn || ep.title ? `\n${ep.name_cn || ep.title}` : ''
  switch (ep.status) {
    case 'completed':
      return `第 ${ep.episode_number} 集 · 可播放${ep.quality_status === "upgrade_needed" ? " · 待升级" : ""}${titleHint}\n${ep.quality_reason || ""}\n来源：${sourceName(ep.source)}\n点击查看详情`
    case 'downloading':
    case 'pending':
      return `第 ${ep.episode_number} 集 · 下载中${titleHint}`
    case 'no_resource':
      return `第 ${ep.episode_number} 集 · 暂未命中${titleHint}\n点击查看原因`
    case 'upcoming':
      return `第 ${ep.episode_number} 集 · 待发布（${ep.air_date || '日期未定'}）${titleHint}`
    default:
      return `第 ${ep.episode_number} 集 · 未下载${titleHint}`
  }
}

function sourceName(src) {
  return { bt: 'BT 种子', mikan: '蜜柑 BT', stream: '流媒体', rss: 'RSS', bangumi: '流媒体', manual: '手动' }[src] || src || '—'
}

function openDetail(n) {
  selectedEp.value = n
  showDrawer.value = true
}

function openManualSearch(n) {
  manualSearchEp.value = n || 0
  showManualSearch.value = true
}

async function triggerSearch() {
  triggering.value = true
  try {
    await post(`/anime/${props.animeId}/orchestrate`)
    toast.success('已触发搜索，10-30 秒后刷新')
    setTimeout(refresh, 15000)
  } catch (e) {
    toast.error(e.message || '触发失败')
  } finally {
    triggering.value = false
  }
}

async function refresh() {
  await Promise.all([fetchDownloads(), fetchDiagnosis(), fetchEpisodeStatus()])
}

async function fetchDownloads() {
  try {
    const resp = await get('/downloads', {
      params: { anime_id: props.animeId, page_size: 500 }
    })
    downloads.value = resp.tasks || resp.items || []
  } catch {
    downloads.value = []
  }
}

async function fetchDiagnosis() {
  try {
    const resp = await get(`/anime/${props.animeId}/diagnosis`)
    diagnosis.value = resp.episodes || []
  } catch {
    diagnosis.value = []
  }
}

async function fetchEpisodeStatus() {
  try {
    const resp = await get(`/anime/${props.animeId}/episode-status`)
    episodeStatus.value = resp.episodes || []
    seasonUpgrade.value = resp.season_upgrade || null
    seasonFinished.value = Boolean(resp.season_finished)
  } catch {
    episodeStatus.value = []
  }
}

watch(() => props.animeId, () => {
  if (props.animeId) refresh()
}, { immediate: true })

onMounted(() => {
  pollTimer = setInterval(() => {
    fetchDownloads()
    fetchEpisodeStatus()
  }, 5000)
})
onUnmounted(() => {
  if (pollTimer) clearInterval(pollTimer)
})

defineExpose({ refresh })
</script>
