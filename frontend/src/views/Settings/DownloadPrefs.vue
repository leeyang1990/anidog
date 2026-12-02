<template>
  <div class="space-y-4 sm:space-y-6">
    <!-- 主动下载源（orchestrator 按优先级填坑） -->
    <AcCard padding="lg" rounded="2xl">
      <div class="flex flex-col sm:flex-row gap-3 sm:gap-5">
        <div class="size-10 sm:size-11 shrink-0 rounded-2xl bg-ac-grass-light/40 flex items-center justify-center">
          <LayersOutline class="size-5 text-ac-grass-dark" />
        </div>
        <div class="flex-1 min-w-0 space-y-3 sm:space-y-4">
          <div>
            <h3 class="text-base sm:text-lg font-bold tracking-tight text-foreground">{{ t('downloadPrefs.activeSources') }}</h3>
            <p class="text-xs sm:text-sm text-muted-foreground">{{ t('downloadPrefs.activeSourcesDesc') }}</p>
          </div>

          <div class="space-y-2.5 sm:space-y-3">
            <label class="flex items-center justify-between gap-3 p-3 rounded-2xl border-2 border-ac-sand">
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="text-sm font-bold">{{ t('downloadPrefs.stream') }}</span>
                  <span v-if="form.source_enabled_stream" class="text-xs text-ac-leaf-dark font-bold">{{ t('common.enabled') }}</span>
                  <span v-else class="text-xs text-muted-foreground font-bold">{{ t('common.disabled') }}</span>
                </div>
                <p class="text-xs text-muted-foreground mt-0.5 break-words">
                  {{ t('downloadPrefs.streamDesc') }} ·
                  <router-link to="/stream-rules" class="text-ac-grass-dark hover:underline font-bold">{{ t('downloadPrefs.manageRules') }}</router-link>
                </p>
              </div>
              <AcSwitch v-model="form.source_enabled_stream" class="shrink-0" />
            </label>

            <label class="flex items-center justify-between gap-3 p-3 rounded-2xl border-2 border-ac-sand">
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="text-sm font-bold">{{ t('downloadPrefs.bt') }}</span>
                  <span v-if="form.source_enabled_bt" class="text-xs text-ac-leaf-dark font-bold">{{ t('common.enabled') }}</span>
                  <span v-else class="text-xs text-muted-foreground font-bold">{{ t('common.disabled') }}</span>
                </div>
                <p class="text-xs text-muted-foreground mt-0.5 break-words">
                  {{ t('downloadPrefs.btDesc') }}
                </p>
              </div>
              <AcSwitch v-model="form.source_enabled_bt" class="shrink-0" />
            </label>
          </div>

          <div v-if="form.source_enabled_bt" class="pt-2">
            <div class="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border-2 border-ac-sand bg-ac-cream/40 px-3 py-2 text-xs">
              <span class="inline-block size-2 rounded-full shrink-0" :class="engineInfo.online ? 'bg-ac-leaf' : 'bg-ac-heart'"></span>
              <span class="font-bold text-foreground">{{ engineInfo.name || t('downloadPrefs.engineName') }}</span>
              <span class="text-muted-foreground">
                {{ engineInfo.online ? t('settings.details.online') : t('settings.details.offline') }}
                <template v-if="engineInfo.listen_port"> · {{ t('downloadPrefs.enginePort', { port: engineInfo.listen_port }) }}</template>
                · {{ t('downloadPrefs.engineTasks', { count: engineInfo.torrent_count || 0 }) }}
              </span>
            </div>
            <label class="text-xs font-bold text-muted-foreground mb-2 block">{{ t('downloadPrefs.enabledIndexers') }}</label>
            <div class="flex flex-wrap gap-1.5 sm:gap-2">
              <button v-for="ix in indexerOptions" :key="ix.value"
                type="button"
                class="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-bold border-2 transition-colors"
                :class="isIndexerEnabled(ix.value)
                  ? 'bg-ac-grass text-white border-ac-grass-dark'
                  : 'bg-card border-ac-sand text-muted-foreground hover:border-ac-grass'"
                @click="toggleIndexer(ix.value)">
                <CheckmarkOutline v-if="isIndexerEnabled(ix.value)" class="size-3" />
                {{ ix.label }}
              </button>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4 mt-4">
              <div class="space-y-1.5 sm:space-y-2">
                <label class="text-sm font-bold text-foreground">{{ t('downloadPrefs.downloadLimit') }}</label>
                <AcInput v-model="form.bt_download_limit_kib" type="number" min="0" />
                <p class="text-xs text-muted-foreground">{{ t('downloadPrefs.downloadLimitDesc') }}</p>
              </div>
              <div class="space-y-1.5 sm:space-y-2">
                <label class="text-sm font-bold text-foreground">{{ t('downloadPrefs.uploadLimit') }}</label>
                <AcInput v-model="form.bt_upload_limit_kib" type="number" min="0" />
                <p class="text-xs text-muted-foreground">{{ t('downloadPrefs.uploadLimitDesc') }}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AcCard>

    <!-- RSS 订阅（被动通道） -->
    <AcCard padding="lg" rounded="2xl">
      <div class="flex flex-col sm:flex-row gap-3 sm:gap-5">
        <div class="size-10 sm:size-11 shrink-0 rounded-2xl bg-ac-sun/40 flex items-center justify-center">
          <span class="text-lg sm:text-xl">📡</span>
        </div>
        <div class="flex-1 min-w-0 space-y-3 sm:space-y-4">
          <div>
            <h3 class="text-base sm:text-lg font-bold tracking-tight text-foreground">{{ t('downloadPrefs.rss') }}</h3>
            <p class="text-xs sm:text-sm text-muted-foreground">{{ t('downloadPrefs.rssDesc') }}</p>
          </div>

          <label class="flex items-center justify-between gap-3 p-3 rounded-2xl border-2 border-ac-sand">
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-2 flex-wrap">
                <span class="text-sm font-bold">{{ t('downloadPrefs.rssEnable') }}</span>
                <span v-if="form.source_enabled_rss" class="text-xs text-ac-leaf-dark font-bold">{{ t('common.enabled') }}</span>
                <span v-else class="text-xs text-muted-foreground font-bold">{{ t('common.disabled') }}</span>
              </div>
              <p class="text-xs text-muted-foreground mt-0.5 break-words">
                {{ t('downloadPrefs.rssEnableDesc') }} ·
                <router-link to="/rss" class="text-ac-grass-dark hover:underline font-bold">{{ t('downloadPrefs.manageFeeds') }}</router-link>
              </p>
            </div>
            <AcSwitch v-model="form.source_enabled_rss" class="shrink-0" />
          </label>
        </div>
      </div>
    </AcCard>

    <!-- 质量偏好 -->
    <AcCard padding="lg" rounded="2xl">
      <div class="flex flex-col sm:flex-row gap-3 sm:gap-5">
        <div class="size-10 sm:size-11 shrink-0 rounded-2xl bg-ac-sun/40 flex items-center justify-center">
          <DiamondOutline class="size-5 text-ac-sun-dark" />
        </div>
        <div class="flex-1 min-w-0 space-y-3 sm:space-y-4">
          <div>
            <h3 class="text-base sm:text-lg font-bold tracking-tight text-foreground">{{ t('downloadPrefs.quality') }}</h3>
            <p class="text-xs sm:text-sm text-muted-foreground">{{ t('downloadPrefs.qualityDesc') }}</p>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
            <div class="space-y-1.5 sm:space-y-2">
              <label class="text-sm font-bold text-foreground">{{ t('downloadPrefs.resolution') }}</label>
              <AcSelect v-model="form.quality" :options="qualityOptions" />
            </div>

            <div class="space-y-1.5 sm:space-y-2">
              <label class="text-sm font-bold text-foreground">{{ t('downloadPrefs.preferredLanguages') }}</label>
              <div class="flex flex-wrap gap-x-3 gap-y-2 min-h-9 py-1 items-center">
                <label v-for="opt in langOptions" :key="opt.value" class="inline-flex items-center gap-1.5 text-sm cursor-pointer">
                  <AcCheckbox :model-value="form.languages.includes(opt.value)" @update:model-value="toggleLang(opt.value)" />
                  {{ opt.label }}
                </label>
              </div>
            </div>

            <div class="space-y-1.5 sm:space-y-2">
              <label class="text-sm font-bold text-foreground">{{ t('downloadPrefs.minSize') }}</label>
              <AcInput v-model="form.min_size_mb" type="number" />
            </div>
            <div class="space-y-1.5 sm:space-y-2">
              <label class="text-sm font-bold text-foreground">{{ t('downloadPrefs.maxSize') }}</label>
              <AcInput v-model="form.max_size_mb" type="number" />
            </div>
          </div>

          <label class="flex items-center justify-between gap-3 p-3 rounded-2xl border-2 border-ac-sand">
            <div class="min-w-0 flex-1">
              <span class="text-sm font-bold">{{ t('downloadPrefs.allowFallback') }}</span>
              <p class="text-xs text-muted-foreground mt-1 break-words">{{ t('downloadPrefs.allowFallbackDesc') }}</p>
            </div>
            <AcSwitch v-model="form.allow_preference_fallback" class="shrink-0" />
          </label>

          <div class="space-y-2">
            <label class="text-sm font-bold text-foreground">{{ t('downloadPrefs.groupWhitelist') }}</label>
            <div class="flex flex-wrap gap-1.5 p-2 rounded-2xl border-2 border-ac-sand bg-card min-h-11">
              <span v-for="(g, idx) in form.groups" :key="g"
                class="inline-flex items-center gap-1 rounded-full bg-ac-sand px-2.5 py-1 text-xs font-bold text-ac-wood-dark">
                {{ g }}
                <button type="button" @click="form.groups.splice(idx, 1)" class="hover:text-ac-heart-dark">×</button>
              </span>
              <input v-model="newGroup" :placeholder="t('downloadPrefs.groupPlaceholder')"
                @keydown.enter.prevent="addGroup"
                class="flex-1 min-w-[120px] outline-none bg-transparent text-xs px-2 py-1" />
            </div>
            <p class="text-xs text-muted-foreground">{{ t('downloadPrefs.groupScore') }}</p>
          </div>
        </div>
      </div>
    </AcCard>

    <!-- 调度策略 -->
    <AcCard padding="lg" rounded="2xl">
      <div class="flex flex-col sm:flex-row gap-3 sm:gap-5">
        <div class="size-10 sm:size-11 shrink-0 rounded-2xl bg-ac-sky/40 flex items-center justify-center">
          <TimerOutline class="size-5 text-ac-sky-dark" />
        </div>
        <div class="flex-1 min-w-0 space-y-3 sm:space-y-4">
          <div>
            <h3 class="text-base sm:text-lg font-bold tracking-tight text-foreground">{{ t('downloadPrefs.scheduler') }}</h3>
            <p class="text-xs sm:text-sm text-muted-foreground">{{ t('downloadPrefs.schedulerDesc') }}</p>
          </div>

          <div class="space-y-2">
            <label class="text-sm font-bold text-foreground">{{ t('downloadPrefs.sourcePriority') }}</label>
            <div class="space-y-1.5">
              <div v-for="(src, idx) in form.priority" :key="src"
                class="flex items-center gap-2 p-2.5 rounded-2xl border-2 border-ac-sand bg-card">
                <span class="text-sm font-num text-muted-foreground w-6 font-bold shrink-0">{{ idx + 1 }}.</span>
                <span class="text-xs sm:text-sm flex-1 min-w-0 break-words">{{ sourceLabel(src) }}</span>
                <button type="button"
                  class="size-7 rounded-xl hover:bg-ac-sand inline-flex items-center justify-center disabled:opacity-30 shrink-0"
                  :disabled="idx === 0" @click="movePriority(idx, -1)">↑</button>
                <button type="button"
                  class="size-7 rounded-xl hover:bg-ac-sand inline-flex items-center justify-center disabled:opacity-30 shrink-0"
                  :disabled="idx === form.priority.length - 1" @click="movePriority(idx, 1)">↓</button>
              </div>
            </div>
            <p class="text-xs text-muted-foreground">{{ t('downloadPrefs.sourcePriorityDesc') }}</p>
          </div>

          <div class="space-y-1.5 sm:space-y-2 sm:max-w-xs">
            <label class="text-sm font-bold text-foreground">{{ t('downloadPrefs.checkInterval') }}</label>
            <AcInput v-model="form.check_interval" type="number" />
            <p class="text-xs text-muted-foreground">{{ t('downloadPrefs.checkIntervalDesc') }}</p>
          </div>
        </div>
      </div>
    </AcCard>

    <!-- 下载与归档（原"下载管理 → 设置"弹窗迁移至此） -->
    <AcCard padding="lg" rounded="2xl">
      <div class="flex flex-col sm:flex-row gap-3 sm:gap-5">
        <div class="size-10 sm:size-11 shrink-0 rounded-2xl bg-ac-leaf/30 flex items-center justify-center">
          <FolderOpenOutline class="size-5 text-ac-leaf-dark" />
        </div>
        <div class="flex-1 min-w-0 space-y-3 sm:space-y-4">
          <div>
            <h3 class="text-base sm:text-lg font-bold tracking-tight text-foreground">{{ t('downloadPrefs.archive') }}</h3>
            <p class="text-xs sm:text-sm text-muted-foreground">{{ t('downloadPrefs.archiveDesc') }}</p>
          </div>

          <div class="space-y-1.5 sm:space-y-2">
            <label class="text-sm font-bold text-foreground">{{ t('downloadPrefs.downloadDir') }}</label>
            <DirectoryPicker v-model="form.download_dir" />
            <p class="text-xs text-muted-foreground">{{ t('downloadPrefs.downloadDirDesc') }}</p>
          </div>

          <div class="space-y-1.5 sm:space-y-2 md:max-w-sm">
            <label class="text-sm font-bold text-foreground">{{ t('downloadPrefs.concurrency') }}</label>
            <AcInput v-model="form.max_concurrent" type="number" min="1" max="100" />
            <p class="text-xs text-muted-foreground">{{ t('downloadPrefs.concurrencyDesc') }}</p>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
            <div class="space-y-1.5 sm:space-y-2">
              <label class="text-sm font-bold text-foreground">{{ t('downloadPrefs.minFree') }}</label>
              <AcInput v-model="form.media_min_free_gb" type="number" />
              <p class="text-xs text-muted-foreground">{{ t('downloadPrefs.minFreeDesc') }}</p>
            </div>
            <div class="space-y-1.5 sm:space-y-2">
              <label class="text-sm font-bold text-foreground">{{ t('downloadPrefs.maxUsage') }}</label>
              <AcInput v-model="form.media_max_used_percent" type="number" />
              <p class="text-xs text-muted-foreground">{{ t('downloadPrefs.maxUsageDesc') }}</p>
            </div>
          </div>

          <div class="rounded-2xl border-2 border-ac-sand bg-ac-cream/40 p-3.5 sm:p-4 text-xs sm:text-sm">
            <div class="font-bold text-foreground">{{ t('downloadPrefs.archiveImmediate') }}</div>
            <p class="mt-1 text-xs text-muted-foreground">{{ t('downloadPrefs.archiveImmediateDesc') }}</p>
          </div>
        </div>
      </div>
    </AcCard>

    <div class="flex items-center justify-end gap-2.5 sm:gap-3 pt-2 flex-wrap">
      <AcButton variant="ghost" @click="load">{{ t('common.reset') }}</AcButton>
      <AcButton variant="primary" :loading="saving" @click="save">{{ saving ? t('downloadPrefs.saving') : t('common.saveSettings') }}</AcButton>
    </div>
  </div>
</template>

<script setup>
import { nonNegativeSetting } from '../../utils/numericSetting.js'
import { ref, reactive, computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { LayersOutline, DiamondOutline, TimerOutline, CheckmarkOutline, FolderOpenOutline } from '@vicons/ionicons5'
import { get, put } from '@/utils/api'
import { useToast } from '@/composables/useToast'
import DirectoryPicker from '@/components/Common/DirectoryPicker.vue'
import { AcCard, AcButton, AcInput, AcSelect, AcSwitch, AcCheckbox } from '@/components/ac'

const toast = useToast()
const { t } = useI18n({ useScope: 'global' })

const defaults = {
  quality: '1080p',
  allow_preference_fallback: false,
  groups: ['LoliHouse', '桜都字幕组', 'ANi', '喵萌奶茶屋', '北宇治字幕组'],
  languages: ['simplified'],
  min_size_mb: 100,
  max_size_mb: 0,
  source_enabled_stream: true,
  source_enabled_bt: true,
  source_enabled_rss: true,
  indexer_enabled: { mikan: true, dmhy: true, bangumimoe: true, nyaa: false },
  priority: ['bt', 'mikan', 'stream'],
  bt_download_limit_kib: 0,
  bt_upload_limit_kib: 0,
  check_interval: 30,
  // 下载与归档（原"下载管理 → 设置"弹窗）
  download_dir: '/downloads',
  max_concurrent: 3,
  media_min_free_gb: 100,
  media_max_used_percent: 95,
}

const form = reactive({ ...JSON.parse(JSON.stringify(defaults)) })
const newGroup = ref('')
const saving = ref(false)
const engineInfo = ref({ online: false, name: '', listen_port: 0, torrent_count: 0 })

const qualityOptions = computed(() => [
  { label: '720p', value: '720p' },
  { label: `1080p（${t('downloadPrefs.recommended')}）`, value: '1080p' },
  { label: '2160p / 4K', value: '2160p' },
])

const indexerOptions = [
  { label: 'Mikan（蜜柑）', value: 'mikan' },
  { label: 'Dmhy（动漫花园）', value: 'dmhy' },
  { label: 'BangumiMoe（萌番组）', value: 'bangumimoe' },
  { label: 'Nyaa（英语圈）', value: 'nyaa' },
]

const langOptions = computed(() => [
  { label: t('downloadPrefs.languages.simplified'), value: 'simplified' },
  { label: t('downloadPrefs.languages.traditional'), value: 'traditional' },
  { label: t('downloadPrefs.languages.japanese'), value: 'japanese' },
  { label: t('downloadPrefs.languages.english'), value: 'english' },
])

function sourceLabel(src) {
  return t(`downloadPrefs.sources.${src}`, src)
}

function isIndexerEnabled(name) { return !!form.indexer_enabled[name] }
function toggleIndexer(name) { form.indexer_enabled[name] = !form.indexer_enabled[name] }

function toggleLang(lang) {
  const idx = form.languages.indexOf(lang)
  if (idx >= 0) form.languages.splice(idx, 1)
  else form.languages.push(lang)
}

function addGroup() {
  const g = newGroup.value.trim()
  if (g && !form.groups.includes(g)) form.groups.push(g)
  newGroup.value = ''
}

function movePriority(idx, dir) {
  const newIdx = idx + dir
  if (newIdx < 0 || newIdx >= form.priority.length) return
  const arr = form.priority
  ;[arr[idx], arr[newIdx]] = [arr[newIdx], arr[idx]]
}

async function load() {
  try {
    const data = await get('/settings')
    const map = Array.isArray(data) ? Object.fromEntries(data.map(s => [s.key, s.value])) : (data || {})
    form.quality = map['download.quality'] || defaults.quality
    form.allow_preference_fallback = boolVal(map['download.allow_preference_fallback'], false)
    try { form.groups = JSON.parse(map['download.groups'] || '[]') } catch { form.groups = [...defaults.groups] }
    if (form.groups.length === 0) form.groups = [...defaults.groups]
    try { form.languages = JSON.parse(map['download.languages'] || '[]') } catch { form.languages = [...defaults.languages] }
    if (form.languages.length === 0) form.languages = [...defaults.languages]
    form.min_size_mb = parseInt(map['download.min_size_mb']) || defaults.min_size_mb
    form.max_size_mb = parseInt(map['download.max_size_mb']) || defaults.max_size_mb
    form.source_enabled_stream = boolVal(map['download.source_enabled.stream'], true)
    form.source_enabled_bt = boolVal(map['download.source_enabled.bt'], true)
    form.source_enabled_rss = boolVal(map['download.source_enabled.rss'], true)
    for (const n of Object.keys(defaults.indexer_enabled)) {
      const v = map['download.indexer_enabled.' + n]
      form.indexer_enabled[n] = boolVal(v, defaults.indexer_enabled[n])
    }
    try { form.priority = JSON.parse(map['download.priority'] || '[]') } catch { form.priority = [...defaults.priority] }
    if (!Array.isArray(form.priority) || form.priority.length === 0) form.priority = [...defaults.priority]
    // 兼容旧数据：过滤掉 'rss'（已不再作为主动源）
    form.priority = form.priority.filter(s => s !== 'rss')
    // 旧版本的 Mikan 混在 bt 中；升级后作为普通 BT 与流媒体之间的独立层。
    if (!form.priority.includes('mikan')) {
      const btIndex = form.priority.indexOf('bt')
      if (btIndex >= 0) form.priority.splice(btIndex + 1, 0, 'mikan')
    }
    if (form.priority.length === 0) form.priority = [...defaults.priority]
    form.check_interval = parseInt(map['download.check_interval']) || defaults.check_interval
    form.bt_download_limit_kib = Math.max(0, parseInt(map['download.bt_download_limit_kib']) || 0)
    form.bt_upload_limit_kib = Math.max(0, parseInt(map['download.bt_upload_limit_kib']) || 0)

    // 下载与归档
    form.download_dir = map['download_dir'] || map['media_root'] || defaults.download_dir
    form.max_concurrent = Math.min(100, Math.max(1, parseInt(map['max_concurrent']) || parseInt(map['stream_max_concurrent']) || defaults.max_concurrent))
    form.media_min_free_gb = nonNegativeSetting(map['media.min_free_gb'], defaults.media_min_free_gb)
    form.media_max_used_percent = nonNegativeSetting(map['media.max_used_percent'], defaults.media_max_used_percent)
    try {
      const system = await get('/system/info')
      engineInfo.value = system.torrent_engine || system.qbittorrent || engineInfo.value
    } catch (e) { console.error('加载 BT 引擎状态失败', e) }
  } catch (e) { console.error('加载偏好失败', e) }
}

function boolVal(v, fallback) {
  if (v === undefined || v === null || v === '') return fallback
  return v === 'true' || v === '1' || v === true
}

async function save() {
  saving.value = true
  const payload = {
    'download.quality': form.quality,
    'download.allow_preference_fallback': String(form.allow_preference_fallback),
    'download.groups': JSON.stringify(form.groups),
    'download.languages': JSON.stringify(form.languages),
    'download.min_size_mb': String(form.min_size_mb),
    'download.max_size_mb': String(form.max_size_mb),
    'download.source_enabled.stream': String(form.source_enabled_stream),
    'download.source_enabled.bt': String(form.source_enabled_bt),
    'download.source_enabled.rss': String(form.source_enabled_rss),
    'download.priority': JSON.stringify(form.priority),
    'download.check_interval': String(form.check_interval),
    'download.bt_download_limit_kib': String(Math.max(0, parseInt(form.bt_download_limit_kib) || 0)),
    'download.bt_upload_limit_kib': String(Math.max(0, parseInt(form.bt_upload_limit_kib) || 0)),
    // 下载与归档（扁平 key，与后端白名单一致）
    'download_dir': form.download_dir,
    'max_concurrent': String(Math.min(100, Math.max(1, parseInt(form.max_concurrent) || defaults.max_concurrent))),
    'media.min_free_gb': String(Math.max(0, parseFloat(form.media_min_free_gb) || 0)),
    'media.max_used_percent': String(Math.max(0, parseFloat(form.media_max_used_percent) || 0)),
  }
  for (const [n, on] of Object.entries(form.indexer_enabled)) {
    payload['download.indexer_enabled.' + n] = String(on)
  }
  try {
    await put('/settings', payload)
    toast.success(t('downloadPrefs.saved'))
  } catch (e) { toast.error(e.message || t('downloadPrefs.saveFailed')) }
  finally { saving.value = false }
}

onMounted(load)
</script>
