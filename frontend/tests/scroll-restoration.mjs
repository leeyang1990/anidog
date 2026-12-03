import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createScrollMemory } from '../src/utils/scrollPosition.js'

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8')

// 1. 纯逻辑：列表页 -> 详情页 -> 返回，应精准恢复离开时的滚动位置
const mem = createScrollMemory(3)
mem.save('/anime-library', 1240.6)
assert.equal(mem.get('/anime-library'), 1241)

// 正向进入详情页（savedPosition=false）应准备滚到顶部 0
assert.equal(mem.prepareRestore('/anime-library/501963', false), 0)
assert.equal(mem.peekRestore('/anime-library/501963'), 0)
assert.equal(mem.consumeRestore('/anime-library/501963'), 0)
assert.equal(mem.peekRestore('/anime-library/501963'), null)

// 返回热门页（savedPosition=true）应恢复 1241
let notified = null
const stop = mem.onPrepareRestore((key, top) => { notified = { key, top } })
assert.equal(mem.prepareRestore('/anime-library', true), 1241)
assert.deepEqual(notified, { key: '/anime-library', top: 1241 })
stop()
assert.equal(mem.peekRestore('/anime-library'), 1241)
// 不同路径不会误消费
assert.equal(mem.consumeRestore('/other'), null)
assert.equal(mem.consumeRestore('/anime-library'), 1241)

// 用户在恢复期间主动触屏/滚轮应立即取消待恢复任务，不抢用户滚动条
mem.prepareRestore('/anime-library', true)
mem.cancelPending()
assert.equal(mem.peekRestore('/anime-library'), null)

// 容量上限淘汰最旧键，避免长时间使用内存无限增长
mem.save('/p1', 100)
mem.save('/p2', 200)
mem.save('/p3', 300)
mem.save('/p4', 400)
assert.equal(mem.get('/p1'), 0)
assert.equal(mem.get('/p4'), 400)

// 2. 接线护栏：布局必须缓存列表页并按 <main> 恢复滚动位置
const layout = await read('../src/views/Layout/NaiveLayout.vue')
assert.match(layout, /<keep-alive :include="cachedViews">/, 'NaiveLayout 必须使用 keep-alive 缓存列表页')
assert.match(layout, /const cachedViews = \['AnimeLibrary', 'Calendar', 'AnimeList'\]/)
assert.match(layout, /ref="mainContentEl"/)
assert.match(layout, /@before-leave="handleRouteBeforeLeave"/)
assert.match(layout, /@enter="handleRouteEnter"/)
assert.match(layout, /@after-enter="handleRouteAfterEnter"/)
assert.match(layout, /registerScrollContainer\(\(\) => mainContentEl\.value\)/)

const router = await read('../src/router/index.js')
assert.match(router, /layoutScrollMemory\.save\(from\.fullPath, container\.scrollTop\)/)
assert.match(router, /layoutScrollMemory\.prepareRestore\(to\.fullPath, Boolean\(savedPosition\)\)/)

// 3. 被缓存组件必须声明匹配的 name，且 AnimeLibrary 不再误调用 window.scrollTo
const library = await read('../src/views/Anime/AnimeLibrary.vue')
assert.match(library, /defineOptions\(\{ name: 'AnimeLibrary' \}\)/)
assert.match(library, /onActivated\(/)
assert.match(library, /scrollContainerToTop\('smooth'\)/)
assert.doesNotMatch(library, /window\.scrollTo\(/)

const animeList = await read('../src/views/Anime/NaiveAnimeList.vue')
assert.match(animeList, /defineOptions\(\{ name: 'AnimeList' \}\)/)
assert.match(animeList, /onActivated\(/)

const calendar = await read('../src/views/Calendar/index.vue')
assert.match(calendar, /defineOptions\(\{ name: 'Calendar' \}\)/)
assert.match(calendar, /onActivated\(/)

console.log('scroll restoration tests passed')
