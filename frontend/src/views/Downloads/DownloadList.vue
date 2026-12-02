<template>
  <div class="space-y-4">
    <!-- 顶部状态栏 -->
    <div class="flex items-center justify-between gap-2.5 sm:gap-4 flex-wrap">
      <div class="flex items-center gap-2 text-xs sm:text-sm flex-wrap">
        <span class="text-muted-foreground">{{ t('pages.downloads.total', { count: serverTotal }) }}</span>
        <span class="text-muted-foreground">·</span>
        <span class="text-ac-grass-dark inline-flex items-center gap-1 font-num font-bold">
          <ArrowDownOutline class="size-3.5" /><AcCountUp :value="globalDownloadSpeed" :format="formatSpeed" />
        </span>
        <span v-if="globalUploadSpeed > 0" class="text-muted-foreground">·</span>
        <span v-if="globalUploadSpeed > 0" class="text-ac-leaf-dark inline-flex items-center gap-1 font-num font-bold">
          <ArrowUpOutline class="size-3.5" /><AcCountUp :value="globalUploadSpeed" :format="formatSpeed" />
        </span>
      </div>
      <div class="flex items-center gap-2 flex-wrap">
        <AcButton variant="outline" size="sm" :loading="checkingAllUpdates" @click="runWithIris(handleCheckAllUpdates)">
          <template #icon><RefreshOutline class="size-3.5" /></template>
          {{ checkingAllUpdates ? t('pages.downloads.checking') : t('pages.downloads.checkUpdates') }}
        </AcButton>
        <AcButton variant="primary" size="sm" burst @click="showAddModal = true">
          <template #icon><AddOutline class="size-3.5" /></template>
          {{ t('pages.downloads.add') }}
        </AcButton>
      </div>
    </div>

    <!-- 过滤器 + 搜索 + 批量操作 -->
    <div class="flex items-center gap-2.5 sm:gap-3 text-xs text-muted-foreground flex-wrap">
      <span class="font-bold text-foreground">{{ t('pages.downloads.currentEpisodes') }}</span>
      <span>{{ t('pages.downloads.attemptTotal', { count: attemptTotal }) }}</span>
    </div>
    <div class="flex flex-col md:flex-row md:items-center gap-2">
      <div class="flex gap-1 bg-ac-sand p-1 rounded-2xl overflow-x-auto no-scrollbar max-w-full shrink-0">
        <button v-for="f in filters" :key="f.key"
          class="h-7 px-2.5 sm:px-3 rounded-xl text-xs font-bold transition-all whitespace-nowrap shrink-0"
          :class="activeFilter === f.key ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'"
          @click="setFilter(f.key)">
          {{ f.label }}
          <span v-if="f.count > 0" class="ml-1 opacity-70 font-num">{{ f.count }}</span>
        </button>
      </div>

      <div class="flex items-center gap-2 flex-wrap flex-1 min-w-0">
        <div class="flex-1 min-w-[160px] md:max-w-xs">
          <AcInput v-model="searchKeyword" :placeholder="t('pages.downloads.search')" size="sm">
            <template #prefix><SearchOutline class="size-3.5" /></template>
          </AcInput>
        </div>

        <Transition name="ac-batch" mode="out-in">
        <div v-if="selectedIds.size > 0" key="batch" class="flex items-center gap-1 sm:gap-2 flex-wrap md:ml-auto">
          <span class="text-xs text-muted-foreground">{{ t('pages.downloads.selected', { count: selectedIds.size }) }}</span>
          <AcButton variant="ghost" size="sm" :disabled="!canBatchPause" @click="batchAction('pause')">
            <template #icon><PauseOutline class="size-3" /></template>{{ t('pages.downloads.pause') }}
          </AcButton>
          <AcButton variant="ghost" size="sm" :disabled="!canBatchResume" @click="batchAction('resume')">
            <template #icon><PlayOutline class="size-3" /></template>{{ t('pages.downloads.resume') }}
          </AcButton>
          <AcButton variant="ghost" size="sm" class="!text-ac-heart-dark hover:!bg-ac-heart/10" @click="batchDelete">
            <template #icon><TrashOutline class="size-3" /></template>{{ t('pages.downloads.delete') }}
          </AcButton>
        </div>

        <div v-else key="all" class="flex items-center gap-1 sm:gap-2 flex-wrap md:ml-auto">
          <AcButton variant="ghost" size="sm" :disabled="!hasActive" @click="pauseAll">
            <template #icon><PauseOutline class="size-3" /></template>{{ t('pages.downloads.pauseAll') }}
          </AcButton>
          <AcButton variant="ghost" size="sm" :disabled="!hasPaused" @click="resumeAll">
            <template #icon><PlayOutline class="size-3" /></template>{{ t('pages.downloads.resumeAll') }}
          </AcButton>
        </div>
        </Transition>
      </div>
    </div>

    <!-- 任务列表 -->
    <AcCard padding="none" rounded="2xl">
      <AcEmpty v-if="!filteredTasks.length" :title="searchKeyword ? t('pages.downloads.noMatch') : t('pages.downloads.empty')" class="py-12" />
      <template v-else>
        <!-- Mobile / Tablet card list -->
        <div class="lg:hidden divide-y-2 divide-dashed divide-ac-sand">
          <div class="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-ac-sand/40 text-xs text-muted-foreground font-bold rounded-t-3xl">
            <label class="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" class="accent-ac-grass cursor-pointer size-4" :checked="allSelected" :indeterminate.prop="someSelected" @change="toggleSelectAll" />
              <span>{{ t('pages.downloads.name') }}</span>
            </label>
            <span class="font-num">{{ filteredTasks.length }}</span>
          </div>

          <div
            v-for="(task, index) in filteredTasks"
            :key="`m-${task.id}`"
            class="ac-list-row relative px-3.5 py-3 space-y-2 transition-colors"
            :class="selectedIds.has(task.id) ? 'ac-list-row--selected bg-ac-grass-light/20' : ''"
            :style="{ '--ac-row-index': Math.min(index, 10) }"
          >
            <div class="flex items-start gap-2.5">
              <input
                type="checkbox"
                class="accent-ac-grass cursor-pointer size-4 mt-0.5 shrink-0"
                :checked="selectedIds.has(task.id)"
                @change="toggleSelect(task.id)"
              />
              <component :is="statusIcon(task.status)" class="size-4 mt-0.5 shrink-0" :class="task.status === 'failed' && downloadOutcome(task) !== 'error' ? 'text-ac-sun-dark' : statusIconClass(task.status)" />
              <div class="flex-1 min-w-0">
                <div class="text-sm font-bold leading-snug line-clamp-2 break-words" :title="task.name">{{ task.name }}</div>
                <DownloadTaskDescription :task="task" :t="t" />
                <button v-if="task.attempt_count > 1" class="text-xs text-ac-sky-dark mt-1 font-bold" @click="showHistory(task)">
                  {{ t('pages.downloads.historyCount', { count: task.attempt_count }) }}
                </button>
              </div>
            </div>

            <!-- 进度 -->
            <div class="pl-6">
              <DownloadTaskProgress :task="task" :t="t" />
            </div>

            <!-- 底部信息 + 操作 -->
            <div class="pl-6 flex items-center justify-between gap-2 flex-wrap">
              <div class="flex items-center gap-2 flex-wrap text-xs text-muted-foreground font-num">
                <AcTag :variant="sourceTagVariant(task.source)" size="sm">{{ sourceLabel(task.source) }}</AcTag>
                <span>{{ formatTaskSize(task) }}</span>
                <span v-if="task.status === 'downloading'" class="text-ac-grass-dark font-bold">{{ formatSpeed(task.download_speed || 0) }}</span>
                <span v-if="task.status === 'completed' && task.completed_at">✓ {{ formatRelativeTime(task.completed_at) }}</span>
                <span v-else-if="task.created_at">{{ formatRelativeTime(task.created_at) }}</span>
              </div>
              <div class="flex items-center gap-1 shrink-0">
                <button v-if="task.status === 'downloading'" class="p-1.5 rounded-lg bg-ac-sand/40 hover:bg-ac-sand transition-colors" @click="togglePause(task)" :title="t('pages.downloads.pause')">
                  <PauseOutline class="size-4" />
                </button>
                <button v-else-if="task.status === 'paused'" class="p-1.5 rounded-lg bg-ac-sand/40 hover:bg-ac-sand transition-colors" @click="togglePause(task)" :title="t('pages.downloads.resume')">
                  <PlayOutline class="size-4" />
                </button>
                <button v-else-if="task.status === 'failed' && downloadOutcome(task) === 'review' && task.file_path" class="p-1.5 rounded-lg bg-ac-sand/40 hover:bg-ac-sand transition-colors" :disabled="inspecting.has(task.id) || task.inspection_active" @click="inspectTask(task)" :title="t('pages.downloads.inspectRetained')">
                  <SearchOutline class="size-4" />
                </button>
                <button v-else-if="task.status === 'failed'" class="p-1.5 rounded-lg bg-ac-sand/40 hover:bg-ac-sand transition-colors" @click="retryTask(task)" :title="t('pages.downloads.retry')">
                  <ReloadOutline class="size-4" />
                </button>
                <button v-else-if="task.status === 'completed'" class="p-1.5 rounded-lg bg-ac-sand/40 hover:bg-ac-sand transition-colors" @click="openFolder(task)" :title="t('pages.downloads.openLocation')">
                  <FolderOpenOutline class="size-4" />
                </button>
                <button class="p-1.5 rounded-lg bg-ac-heart/10 text-ac-heart-dark transition-colors" @click="deleteTask(task)" :title="t('pages.downloads.delete')">
                  <TrashOutline class="size-4" />
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- Desktop table -->
        <div class="hidden lg:block divide-y-2 divide-dashed divide-ac-sand">
          <div class="flex items-center gap-3 px-4 py-2 bg-ac-sand/40 text-xs text-muted-foreground font-bold rounded-t-3xl">
            <div class="w-4 shrink-0">
              <input type="checkbox" class="accent-ac-grass cursor-pointer size-4" :checked="allSelected" :indeterminate.prop="someSelected" @change="toggleSelectAll" />
            </div>
            <div class="w-5 shrink-0" />
            <div class="flex-1">{{ t('pages.downloads.name') }}</div>
            <div class="w-16 shrink-0 text-center">{{ t('pages.downloads.source') }}</div>
            <div class="w-28 shrink-0 text-right">{{ t('pages.downloads.size') }}</div>
            <div class="w-24 shrink-0 text-right">{{ t('pages.downloads.speed') }}</div>
            <div class="w-40 shrink-0">{{ t('pages.downloads.progress') }}</div>
            <div class="w-32 shrink-0 text-right">{{ t('pages.downloads.time') }}</div>
            <div class="w-20 shrink-0 text-right">{{ t('pages.downloads.actions') }}</div>
          </div>

          <div v-for="(task, index) in filteredTasks" :key="task.id"
            class="ac-list-row relative flex items-center gap-3 px-4 py-2.5 hover:bg-ac-cream/60 transition-colors"
            :class="selectedIds.has(task.id) ? 'ac-list-row--selected bg-ac-grass-light/20' : ''"
            :style="{ '--ac-row-index': Math.min(index, 10) }"
            @contextmenu.prevent="openRadial($event, task)">
            <div class="w-4 shrink-0">
              <input type="checkbox" class="accent-ac-grass cursor-pointer size-4" :checked="selectedIds.has(task.id)" @change="toggleSelect(task.id)" />
            </div>

            <div class="w-5 shrink-0 flex items-center justify-center">
              <component :is="statusIcon(task.status)" class="size-4" :class="task.status === 'failed' && downloadOutcome(task) !== 'error' ? 'text-ac-sun-dark' : statusIconClass(task.status)" />
            </div>

            <div class="flex-1 min-w-0">
              <div class="text-sm truncate font-bold" :title="task.name">{{ task.name }}</div>
              <DownloadTaskDescription :task="task" :t="t" />
              <button v-if="task.attempt_count > 1" class="text-xs text-ac-sky-dark mt-1" @click="showHistory(task)">{{ t('pages.downloads.historyCount', { count: task.attempt_count }) }}</button>
            </div>

            <div class="w-16 shrink-0 flex items-center justify-center">
              <AcTag :variant="sourceTagVariant(task.source)">{{ sourceLabel(task.source) }}</AcTag>
            </div>

            <div class="w-28 shrink-0 text-right text-xs text-muted-foreground font-num">{{ formatTaskSize(task) }}</div>

            <div class="w-24 shrink-0 text-right text-xs font-num">
              <span v-if="task.status === 'downloading'" class="text-ac-grass-dark font-bold">{{ formatSpeed(task.download_speed || 0) }}</span>
              <span v-else class="text-muted-foreground">—</span>
            </div>

            <div class="w-40 shrink-0">
              <DownloadTaskProgress :task="task" :t="t" />
            </div>

            <div class="w-32 shrink-0 text-right text-xs text-muted-foreground font-num">
              <div v-if="task.status === 'completed' && task.completed_at">
                <AcStamp :key="task.completed_at">
                  <span :title="t('pages.downloads.completedAt', { time: formatAbsoluteTime(task.completed_at) })">✓ {{ formatRelativeTime(task.completed_at) }}</span>
                </AcStamp>
              </div>
              <div v-else-if="task.created_at">
                <span :title="t('pages.downloads.createdAt', { time: formatAbsoluteTime(task.created_at) })">{{ formatRelativeTime(task.created_at) }}</span>
              </div>
              <span v-else>—</span>
            </div>

            <div class="w-20 shrink-0 flex items-center justify-end gap-1">
              <button v-if="task.status === 'downloading'" class="p-1.5 rounded-lg hover:bg-ac-sand transition-colors" @click="togglePause(task)" :title="t('pages.downloads.pause')">
                <PauseOutline class="size-3.5" />
              </button>
              <button v-else-if="task.status === 'paused'" class="p-1.5 rounded-lg hover:bg-ac-sand transition-colors" @click="togglePause(task)" :title="t('pages.downloads.resume')">
                <PlayOutline class="size-3.5" />
              </button>
              <button v-else-if="task.status === 'failed' && downloadOutcome(task) === 'review' && task.file_path" class="p-1.5 rounded-lg hover:bg-ac-sand transition-colors" :disabled="inspecting.has(task.id) || task.inspection_active" @click="inspectTask(task)" :title="t('pages.downloads.inspectRetained')"><SearchOutline class="size-3.5" /></button>
              <button v-else-if="task.status === 'failed'" class="p-1.5 rounded-lg hover:bg-ac-sand transition-colors" @click="retryTask(task)" :title="t('pages.downloads.retry')">
                <ReloadOutline class="size-3.5" />
              </button>
              <button v-else-if="task.status === 'completed'" class="p-1.5 rounded-lg hover:bg-ac-sand transition-colors" @click="openFolder(task)" :title="t('pages.downloads.openLocation')">
                <FolderOpenOutline class="size-3.5" />
              </button>
              <button class="p-1.5 rounded-lg hover:bg-ac-heart/10 text-ac-heart-dark transition-colors" @click="deleteTask(task)" :title="t('pages.downloads.delete')">
                <TrashOutline class="size-3.5" />
              </button>
            </div>
          </div>
        </div>
      </template>
    </AcCard>
    <div v-if="serverTotal > 100" class="flex justify-center sm:justify-end gap-3 items-center text-xs">
      <AcButton size="sm" variant="outline" :disabled="page <= 1" @click="changePage(-1)">{{ t('pages.library.previous') }}</AcButton>
      <span class="font-num font-bold text-muted-foreground">{{ page }} / {{ Math.max(1, Math.ceil(serverTotal / 100)) }}</span>
      <AcButton size="sm" variant="outline" :disabled="page * 100 >= serverTotal" @click="changePage(1)">{{ t('pages.library.next') }}</AcButton>
    </div>
    <AcModal v-model:show="historyOpen" :title="t('pages.downloads.attemptHistory')">
      <div v-for="attempt in historyTasks" :key="attempt.id" class="py-3 border-b border-ac-sand">
        <div class="text-sm font-bold">#{{ attempt.id }} · {{ attempt.source_title || attempt.name }}</div>
        <div class="text-xs text-muted-foreground">{{ formatAbsoluteTime(attempt.created_at) }} · {{ attempt.stream_road_name || attempt.source }}</div>
        <DownloadTaskDescription :task="attempt" :t="t" />
      </div>
      <div class="flex justify-between text-xs mt-3">
        <button :disabled="historyPage <= 1" @click="showHistory(historyTarget, historyPage - 1)">{{ t('pages.library.previous') }}</button>
        <span>{{ historyPage }} / {{ Math.max(1, Math.ceil(historyTotal / 100)) }}</span>
        <button :disabled="historyPage * 100 >= historyTotal" @click="showHistory(historyTarget, historyPage + 1)">{{ t('pages.library.next') }}</button>
      </div>
    </AcModal>

    <!-- 添加下载弹窗 -->
    <AcModal v-model:show="showAddModal" :title="t('pages.downloads.addTitle')">
      <div class="space-y-4">
        <div class="space-y-1.5">
          <label class="text-sm font-bold">{{ t('pages.downloads.url') }}</label>
          <AcTextarea v-model="addForm.url" rows="3" placeholder="magnet:?xt=... 或 https://..." />
          <p v-if="addForm.url && !/^(magnet:|https?:\/\/)/.test(addForm.url)" class="text-xs text-ac-heart-dark">
            {{ t('pages.downloads.invalidUrl') }}
          </p>
        </div>
        <div class="space-y-1.5">
          <label class="text-sm font-bold">{{ t('pages.downloads.savePath') }}</label>
          <DirectoryPicker v-model="addForm.save_path" />
          <p class="text-xs text-muted-foreground">{{ t('pages.downloads.defaultPath') }}</p>
        </div>
      </div>
      <template #footer>
        <div class="flex justify-end gap-2">
          <AcButton variant="ghost" @click="showAddModal = false">{{ t('common.cancel') }}</AcButton>
          <AcButton variant="primary" :disabled="!canSubmitAdd" @click="submitAddDownload">{{ t('common.confirm') }}</AcButton>
        </div>
      </template>
    </AcModal>
    <AcRadialMenu
      v-model:open="radial.open"
      :x="radial.x"
      :y="radial.y"
      :items="radialItems"
      :label="t('pages.downloads.actions')"
      @select="onRadialSelect"
    />

    <AcSettleBurst
      v-model:show="settle.show"
      :title="settle.title"
      :items="settle.items"
    />

    <AcIrisWipe ref="irisRef" />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, shallowRef, watch } from 'vue'
import { useToast } from '../../composables/useToast'
import { useConfirm } from '../../composables/useConfirm'
import {
  PauseOutline, PlayOutline, TrashOutline,
  CheckmarkCircleOutline, CloseCircleOutline, TimeOutline,
  CloudDownloadOutline, ArrowDownOutline, ArrowUpOutline,
  AddOutline, SearchOutline,
  ReloadOutline, RefreshOutline, FolderOpenOutline,
} from '@vicons/ionicons5'
import { get, post, del } from '@/utils/api'
import { isDesktopRuntime, openDesktopPath } from '@/utils/desktop'
import { downloadOutcome } from '@/utils/downloadOutcome'
import { useSound } from '@/composables/useSound'
import DownloadTaskDescription from '@/components/Downloads/DownloadTaskDescription.vue'
import DownloadTaskProgress from '@/components/Downloads/DownloadTaskProgress.vue'
import DirectoryPicker from '@/components/Common/DirectoryPicker.vue'
import {
  AcButton, AcInput, AcCard, AcEmpty, AcTag, AcModal, AcTextarea,
  AcCountUp, AcStamp, AcRadialMenu, AcSettleBurst, AcIrisWipe,
} from '../../components/ac'
import { useI18n } from 'vue-i18n'

const toast = useToast()
const { confirm } = useConfirm()
const { t, locale } = useI18n({ useScope: 'global' })

const tasks = ref([])
const counts = ref({})
const page = ref(1)
const serverTotal = ref(0)
const attemptTotal = ref(0)
const historyOpen = ref(false)
const historyTasks = ref([])
const inspecting = ref(new Set())
async function inspectTask(task) {
  inspecting.value = new Set([...inspecting.value, task.id])
  try {
    await post(`/downloads/${task.id}/inspect`)
    await fetchTasks()
  } catch {
    toast.error(t('pages.downloads.operationFailed'))
  } finally {
    const next = new Set(inspecting.value)
    next.delete(task.id)
    inspecting.value = next
  }
}
const historyTarget = ref(null)
const historyPage = ref(1)
const historyTotal = ref(0)
let fetchGeneration = 0
function setFilter(key) { activeFilter.value = key; page.value = 1; selectedIds.value = new Set(); fetchTasks() }
function changePage(delta) { page.value += delta; selectedIds.value = new Set(); fetchTasks() }
async function showHistory(task, pageNumber = 1) {
  try {
    const data = await get(`/downloads/${task.id}/attempts`, { params: { page: pageNumber, page_size: 100 } })
    historyTarget.value = task
    historyPage.value = pageNumber
    historyTotal.value = data.total || 0
    historyTasks.value = data.tasks || []
    historyOpen.value = true
  } catch {
    toast.error(t('pages.downloads.operationFailed'))
  }
}
const globalDownloadSpeed = ref(0)
const globalUploadSpeed = ref(0)
const searchKeyword = ref('')
const activeFilter = ref('all')
const selectedIds = ref(new Set())
const { play } = useSound()
const irisRef = ref(null)
const radial = ref({ open: false, x: 0, y: 0, task: null })
const settle = ref({ show: false, title: '', items: [] })

// 环形菜单：把行上的高频动作摊在指针周围，不用去点那一列小图标
const radialItems = computed(() => {
  const task = radial.value.task
  if (!task) return []
  const active = task.status === 'downloading'
  const finished = task.status === 'completed'
  return [
    { key: 'pause', label: t('pages.downloads.pause'), icon: PauseOutline, disabled: !active,
      class: '' },
    { key: 'resume', label: t('pages.downloads.resume'), icon: PlayOutline,
      disabled: !(task.status === 'paused' || task.status === 'failed'), class: '' },
    { key: 'retry', label: t('pages.downloads.retry'), icon: RefreshOutline,
      disabled: finished, class: '' },
    { key: 'open', label: t('pages.downloads.openLocation'), icon: FolderOpenOutline,
      disabled: false, class: '' },
    { key: 'delete', label: t('pages.downloads.delete'), icon: TrashOutline,
      disabled: false, class: 'text-ac-heart-dark' },
  ]
})

function openRadial(event, task) {
  radial.value = { open: true, x: event.clientX, y: event.clientY, task }
}

async function onRadialSelect(key) {
  const task = radial.value.task
  if (!task) return
  if (key === 'open') return openFolder(task)
  if (key === 'delete') return deleteTask(task)
  if (key === 'pause' || key === 'resume') return togglePause(task)
  if (key === 'retry') return retryTask(task)
}

// 重操作走 iris 转场：深色圆合上 → 干活 → 收回，给一次"确实在做事"的交代
async function runWithIris(task) {
  if (irisRef.value?.run) return irisRef.value.run(task)
  return task()
}

function showSettle(title, items) {
  if (!items.length) return
  settle.value = { show: true, title, items }
}

// 批量操作的结果交代：全部失败就直接报错，别弹一个"处理了 0 个"的空结算
function reportBatch(actionLabel, ok, failed, items, isDelete = false) {
  if (!ok) {
    play('error')
    toast.error(t('pages.downloads.operationFailed'))
    return
  }
  play('done')
  const title = isDelete
    ? t('pages.downloads.settleDelete', { count: ok })
    : t('pages.downloads.settleAction', { action: actionLabel, count: ok })
  showSettle(failed ? `${title} · ${t('pages.downloads.settleFailed', { count: failed })}` : title, items)
}
const showAddModal = ref(false)
const checkingAllUpdates = ref(false)
const updateTimer = ref(null)

const addForm = ref({ url: '', save_path: '' })

let ws = null
let wsReconnectTimer = null

function connectWs() {
  // Wails AssetServer 不是 WebSocket 服务器；桌面版由下面的 5 秒轮询同步进度。
  if (isDesktopRuntime()) return
  if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  const clientId = 'downloads-' + Math.random().toString(36).slice(2, 10)
  const url = `${proto}//${window.location.host}/ws/${clientId}`
  try { ws = new WebSocket(url) } catch (e) { return }
  ws.onmessage = (ev) => {
    try {
      const msg = JSON.parse(ev.data)
      if (msg.type === 'download_progress') {
        const { id, progress } = msg.data || {}
        if (!id) return
        const t = tasks.value.find(x => x.torrent_id === id || x.id === id)
        if (t) t.progress = progress
      } else if (msg.type === 'download_complete') {
        const { id } = msg.data || {}
        const t = tasks.value.find(x => x.torrent_id === id || x.id === id)
        if (t) { t.progress = 100; t.status = 'completed' }
        fetchTasks()
      }
    } catch {}
  }
  ws.onclose = () => {
    ws = null
    if (!wsReconnectTimer) wsReconnectTimer = setTimeout(() => { wsReconnectTimer = null; connectWs() }, 3000)
  }
  ws.onerror = () => { try { ws && ws.close() } catch {} }
}

const filters = computed(() => [
  { key: 'all', label: t('pages.downloads.all'), count: Object.values(counts.value).reduce((a, b) => a + b, 0) },
  { key: 'downloading', label: t('pages.downloads.downloading'), count: statusCount(['downloading', 'queued']) },
  { key: 'paused', label: t('pages.downloads.paused'), count: statusCount(['paused']) },
  { key: 'completed', label: t('pages.downloads.completed'), count: statusCount(['completed']) },
  ...['rejected', 'review', 'reused', 'error'].map(key => ({ key, label: t(`pages.downloads.outcome_${key}`), count: counts.value[key] || 0 })),
])
function statusCount(statuses) { return statuses.reduce((n, key) => n + (counts.value[key] || 0), 0) }

const filteredTasks = computed(() => tasks.value)

const hasActive = computed(() => tasks.value.some(t => t.status === 'downloading'))
const hasPaused = computed(() => tasks.value.some(t => t.status === 'paused'))
const allSelected = computed(() => filteredTasks.value.length > 0 && filteredTasks.value.every(t => selectedIds.value.has(t.id)))
const someSelected = computed(() => !allSelected.value && filteredTasks.value.some(t => selectedIds.value.has(t.id)))
const canSubmitAdd = computed(() => addForm.value.url && /^(magnet:|https?:\/\/)/.test(addForm.value.url))
const canBatchPause = computed(() => {
  for (const id of selectedIds.value) { const t = tasks.value.find(x => x.id === id); if (t && t.status === 'downloading') return true }
  return false
})
const canBatchResume = computed(() => {
  for (const id of selectedIds.value) { const t = tasks.value.find(x => x.id === id); if (t && t.status === 'paused') return true }
  return false
})

const STATUS_ICONS = {
  downloading: shallowRef(CloudDownloadOutline),
  queued: shallowRef(TimeOutline),
  paused: shallowRef(PauseOutline),
  completed: shallowRef(CheckmarkCircleOutline),
  failed: shallowRef(CloseCircleOutline),
}
function statusIcon(status) { return STATUS_ICONS[status]?.value || CloudDownloadOutline }
function statusIconClass(status) {
  return { downloading: 'text-ac-grass-dark', queued: 'text-muted-foreground', paused: 'text-ac-sun-dark', completed: 'text-ac-leaf-dark', failed: 'text-ac-heart-dark' }[status] || 'text-muted-foreground'
}

function toggleSelect(id) {
  const next = new Set(selectedIds.value)
  if (next.has(id)) next.delete(id); else next.add(id)
  selectedIds.value = next
}
function toggleSelectAll() {
  const next = new Set(selectedIds.value)
  if (allSelected.value) filteredTasks.value.forEach(t => next.delete(t.id))
  else filteredTasks.value.forEach(t => next.add(t.id))
  selectedIds.value = next
}
function clearSelection() { selectedIds.value = new Set() }

async function fetchTasks() {
  const generation = ++fetchGeneration
  try {
    const data = await get('/downloads/current', { params: { page_size: 100, page: page.value, result_class: activeFilter.value, search: searchKeyword.value } })
    if (generation !== fetchGeneration) return
    tasks.value = data.tasks || []
    serverTotal.value = data.total || 0
    attemptTotal.value = data.attempt_total || data.total || 0
    counts.value = data.counts || {}
    globalDownloadSpeed.value = data.download_speed || 0
    globalUploadSpeed.value = data.upload_speed || 0
  } catch (e) {
    if (e && e.status === 401) {
      if (updateTimer.value) { clearInterval(updateTimer.value); updateTimer.value = null }
      return
    }
  }
}
watch(searchKeyword, () => { page.value = 1; fetchTasks() })

async function togglePause(task) {
  try {
    const action = task.status === 'downloading' ? 'pause' : 'resume'
    await post(`/downloads/${task.id}/${action}`)
    await fetchTasks()
  } catch (e) { toast.error(e.message || t('pages.downloads.operationFailed')) }
}
async function deleteTask(task) {
  const ok = await confirm({ title: t('pages.downloads.deleteTitle'), content: t('pages.downloads.deleteConfirm', { name: task.name }), variant: 'danger', confirmText: t('common.delete') })
  if (!ok) return
  try { await del(`/downloads/${task.id}`); await fetchTasks() }
  catch (e) { toast.error(e.message || t('pages.downloads.deleteFailed')) }
}
async function retryTask(task) {
  try { await post(`/downloads/${task.id}/retry`); toast.success(t('pages.downloads.queued')); await fetchTasks() }
  catch (e) { toast.error(e.message || t('pages.downloads.retryFailed')) }
}
async function pauseAll() {
  try { await post('/downloads/pause-all'); await fetchTasks() }
  catch (e) { toast.error(e.message || t('pages.downloads.operationFailed')) }
}
async function resumeAll() {
  try { await post('/downloads/resume-all'); await fetchTasks() }
  catch (e) { toast.error(e.message || t('pages.downloads.operationFailed')) }
}
async function batchAction(action) {
  const ids = [...selectedIds.value]
  const names = tasks.value.filter(t => ids.includes(t.id)).map(t => t.name)
  const results = await Promise.all(ids.map(id => post(`/downloads/${id}/${action}`).then(() => true).catch(() => false)))
  const succeeded = results.filter(Boolean).length
  const failed = results.length - succeeded
  clearSelection(); await fetchTasks()
  reportBatch(
    action === 'pause' ? t('pages.downloads.pause') : t('pages.downloads.resume'),
    succeeded,
    failed,
    names.filter((_, i) => results[i]).slice(0, 8),
  )
}
async function batchDelete() {
  const ok = await confirm({ title: t('pages.downloads.batchDelete'), content: t('pages.downloads.batchDeleteConfirm', { count: selectedIds.value.size }), variant: 'danger', confirmText: t('common.delete') })
  if (!ok) return
  const ids = [...selectedIds.value]
  const names = tasks.value.filter(t => ids.includes(t.id)).map(t => t.name)
  const results = await Promise.all(ids.map(id => del(`/downloads/${id}`).then(() => true).catch(() => false)))
  const succeeded = results.filter(Boolean).length
  clearSelection(); await fetchTasks()
  reportBatch(t('pages.downloads.delete'), succeeded, results.length - succeeded, names.filter((_, i) => results[i]).slice(0, 8), true)
}
async function submitAddDownload() {
  if (!canSubmitAdd.value) return
  try {
    await post('/downloads', addForm.value)
    showAddModal.value = false
    addForm.value = { url: '', save_path: '' }
    await fetchTasks()
  } catch (e) { toast.error(e.message || t('pages.downloads.addFailed')) }
}
async function openFolder(task) {
  if (!isDesktopRuntime()) {
    toast.info(t('pages.downloads.desktopOnly'))
    return
  }
  try {
    const path = task?.content_path || task?.save_path || ''
    await openDesktopPath(path)
  } catch (e) {
    toast.error(e.message || t('pages.downloads.operationFailed'))
  }
}

async function handleCheckAllUpdates() {
  checkingAllUpdates.value = true
  try { await post('/anime/check-all-updates'); toast.success(t('pages.downloads.updateTriggered')) }
  catch (e) { toast.error(e.message || t('pages.downloads.updateFailed')) }
  finally { setTimeout(() => { checkingAllUpdates.value = false }, 2000) }
}

function formatSize(bytes) {
  if (!bytes || bytes < 0) return '—'
  const u = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), u.length - 1)
  return (bytes / Math.pow(1024, i)).toFixed(bytes < 1024 * 1024 ? 0 : 1) + ' ' + u[i]
}
function formatTaskSize(task) {
  const total = task.total_bytes || 0
  const done = task.downloaded_bytes || 0
  // rejected 表示这个候选已经被淘汰；其容量可能来自错误季度合集，
  // 不是当前剧集的有效大小。后端也会清理，这里再做一层兼容保护。
  if (task.failure_kind === 'rejected') return '—'
  if (task.status === 'completed') return formatSize(done || total)
  if (task.status === 'downloading' || task.status === 'paused') {
    if (total > 0) return `${formatSize(done)} / ${formatSize(total)}`
    if (done > 0) return formatSize(done)
  }
  if (total > 0) return formatSize(total)
  return '—'
}
function formatSpeed(bps) { return !bps || bps <= 0 ? '0 B/s' : formatSize(bps) + '/s' }
function formatRelativeTime(s) {
  if (!s) return ''
  const d = new Date(s); const diff = (Date.now() - d.getTime()) / 1000
  if (diff < 60) return t('pages.downloads.justNow')
  if (diff < 3600) return t('pages.downloads.minutesAgo', { count: Math.floor(diff / 60) })
  if (diff < 86400) return t('pages.downloads.hoursAgo', { count: Math.floor(diff / 3600) })
  if (diff < 86400 * 30) return t('pages.downloads.daysAgo', { count: Math.floor(diff / 86400) })
  return d.toLocaleDateString(locale.value)
}
function formatAbsoluteTime(s) {
  if (!s) return ''
  const d = new Date(s)
  return isNaN(d.getTime()) ? s : d.toLocaleString(locale.value, { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
}
function sourceLabel(src) { return { bt: 'BT', mikan: 'Mikan', stream: t('pages.downloads.stream'), bangumi: t('pages.downloads.stream'), rss: 'RSS', manual: t('pages.downloads.manual') }[src] || src || '—' }
function sourceTagVariant(src) {
  return { bt: 'sun', mikan: 'heart', stream: 'grass', bangumi: 'grass', rss: 'sky', manual: 'wood' }[src] || 'default'
}

onMounted(() => {
  fetchTasks(); connectWs()
  updateTimer.value = setInterval(fetchTasks, 5000)
})
onUnmounted(() => {
  if (updateTimer.value) clearInterval(updateTimer.value)
  if (wsReconnectTimer) { clearTimeout(wsReconnectTimer); wsReconnectTimer = null }
  if (ws) { try { ws.close() } catch {}; ws = null }
})
</script>
