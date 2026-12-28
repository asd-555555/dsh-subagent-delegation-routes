/**
 * Headless probe for the delegation-routes browser module.
 *
 * Loads client.js with a stubbed module loader, React, and slot context, then
 * renders the registered section against fixture projection states and checks
 * the registration options and the derived route text. Verifies the data path
 * without a browser.
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const source = readFileSync(fileURLToPath(new URL('../client.js', import.meta.url)), 'utf8')

let loaded
const windowStub = { __ModuleLoader__: { load: (mod) => { loaded = mod } } }
new Function('window', source)(windowStub)
const appendedStyles = []
globalThis.document = {
  head: { appendChild: (element) => { appendedStyles.push(element) } },
  createElement: (tag) => ({
    tagName: String(tag).toUpperCase(),
    textContent: '',
    setAttribute() {},
    remove() {},
  }),
}

let mockExpandedState
const reactStub = {
  createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
  useMemo: (factory) => factory(),
  useState: (initial) => {
    if (mockExpandedState === undefined) mockExpandedState = typeof initial === 'function' ? initial() : initial
    const value = mockExpandedState
    const set = (next) => { mockExpandedState = typeof next === 'function' ? next(mockExpandedState) : next }
    return [value, set]
  },
  Fragment: 'Fragment',
}

const plugin = loaded.factory((name) => {
  if (name === 'react') return reactStub
  throw new Error(`unexpected require: ${name}`)
})

const dictionaries = {}
const registrations = []
const factoryCalls = []
plugin.apply({
  effect: (fn) => fn(),
  locale: {
    register: (ns, dicts) => { dictionaries[ns] = dicts; return () => {} },
    bind: (ns) => (key) => {
      const dict = dictionaries[ns]
      return dict === undefined ? key : (dict.zh[key] ?? dict.en[key] ?? key)
    },
  },
  slots: {
    inject: (name, cb) => cb(),
    register: (options, component) => { registrations.push({ options, component }); return () => {} },
  },
})

function translate(key) {
  return {
    'title': '委派路由',
    'pending': '尚无请求',
    'legend': 'legend',
    'fold.more': '展开',
    'fold.less': '收起',
    'fold.name': '{label}（{section}）',
    'count.aria': '{count} 个直属子代理',
  }[key] ?? key
}

const sectionReg = registrations.find(entry => entry.options.name === 'conversation.session.panel.section')
const actionsReg = registrations.find(entry => entry.options.name === 'conversation.session.panel.section.actions')

function renderRegistration(registration, state, statuses = new Map(), withFactory = true) {
  const { component, options } = registration
  const injected = typeof options.inject === 'function' ? options.inject() : {}
  const renderFactorySlot = (name, props, renderOptions) => {
    factoryCalls.push({ name, props, options: renderOptions })
    return {
      type: 'factory',
      props: { 'data-factory': name },
      children: [{
        type: 'button',
        props: {
          'data-delegation-routes-fold': '',
          'data-factory-toggle': '',
          'aria-expanded': props.expanded,
          'aria-label': props.name,
          onClick: props.onToggle,
        },
        children: [props.label],
      }],
    }
  }
  return component({
    sessionId: 'S1',
    useSessions: (selector) => selector(state),
    useSessionStatus: (selector) => selector(statuses),
    t: translate,
    ...(withFactory ? { renderFactorySlot } : {}),
    ...injected,
  })
}

/** Render the section the way the slot machinery would: options plus injected face. */
function render(state, statuses, withFactory = true) {
  return renderRegistration(sectionReg, state, statuses, withFactory)
}

function findNode(node, predicate) {
  if (node === null || node === undefined || typeof node !== 'object') return undefined
  if (Array.isArray(node)) {
    for (const child of node) {
      const hit = findNode(child, predicate)
      if (hit !== undefined) return hit
    }
    return undefined
  }
  if (predicate(node)) return node
  for (const child of node.children ?? []) {
    const hit = findNode(child, predicate)
    if (hit !== undefined) return hit
  }
  return undefined
}

/** Depth-first collect of every text child in the stubbed tree. */
function texts(node, out = []) {
  if (node === null || node === undefined) return out
  if (typeof node === 'string' || typeof node === 'number') { out.push(String(node)); return out }
  if (Array.isArray(node)) { for (const child of node) texts(child, out); return out }
  texts(node.children, out)
  return out
}

const failures = []
function check(label, actual, expected) {
  if (actual !== expected) failures.push(`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`)
}

// --- registration shape ---
check('two registrations', registrations.length, 2)
const options = sectionReg.options
check('slot name', options.name, 'conversation.session.panel.section')
check('section id', options.id, 'delegation-routes')
check('section order', options.order, 210)
check('label is a thunk', typeof options.label, 'function')
check('label text', options.label(), '委派路由')
check('locale namespace', options.locale, 'subagent-delegation-routes')
check('count slot name', actionsReg.options.name, 'conversation.session.panel.section.actions')
check('count key', actionsReg.options.key, 'delegation-routes')
check('badge placement style injected', appendedStyles.length, 1)
check('style moves the action beside the title', appendedStyles[0].textContent.includes('order: 1;'), true)
check('badge stays visible while the header is hovered', appendedStyles[0].textContent.includes('visibility: visible !important;'), true)

// --- data path ---
const state = {
  projectionsBySession: {
    S1: {
      state: 'ready',
      values: {
        subagentCatalog: [
          { id: 'C1', mode: 'continuable', label: '扫描数值' },
          { id: 'C2', mode: 'one-shot', label: 'MCP 探针' },
          { id: 'C3', mode: 'continuable', label: '慢启动' },
          { id: 'E1', mode: 'external', label: '外部任务' },
        ],
        modelSelection: {
          lastUsed: { provider: 'kimi-code', model: 'k3-256k' },
          next: { provider: 'kimi-code', model: 'k3-256k' },
        },
      },
    },
    C1: {
      state: 'ready',
      values: {
        modelSelection: {
          lastUsed: { provider: 'deepseek-account', model: 'deepseek-flash', reasoningEffort: 'low' },
          next: { provider: 'deepseek-account', model: 'deepseek-flash', reasoningEffort: 'low' },
        },
      },
    },
    C2: {
      state: 'ready',
      values: {
        modelSelection: { lastUsed: null, next: { provider: 'xiaomi', model: 'mimo-v2.6-flash' } },
      },
    },
    C3: { state: 'loading', values: {} },
  },
}

const dataStatuses = new Map([
  ['C1', { running: true }],
  ['C2', { running: true }],
  ['C3', { running: true }],
])
const tree = render(state, dataStatuses)
const flat = texts(tree)
check('renders a list root', tree.children[0].type, 'ul')
check('row-1 route carries provider + effort', flat.includes('deepseek-account/deepseek-flash \u00b7 low'), true)
check('row-2 route from pending selection', flat.includes('xiaomi/mimo-v2.6-flash'), true)
check('row-3 pending copy', flat.includes('尚无请求'), true)
check('external task hidden', flat.includes('外部任务'), false)
check('no own title (the panel draws it)', flat.includes('委派路由'), false)

const parentRouteState = {
  projectionsBySession: {
    S1: {
      state: 'ready',
      values: {
        subagentCatalog: [{ id: 'C1', mode: 'continuable', label: '同路由' }],
        modelSelection: { lastUsed: { provider: 'deepseek-account', model: 'deepseek-flash' }, next: null },
      },
    },
    C1: {
      state: 'ready',
      values: { modelSelection: { lastUsed: { provider: 'deepseek-account', model: 'deepseek-flash' }, next: null } },
    },
  },
}
const sameFlat = texts(render(parentRouteState))
check('shared provider hides provider prefix', sameFlat.includes('deepseek-flash'), true)

const countTree = renderRegistration(actionsReg, state)
check('count badge renders', texts(countTree).includes('3'), true)
check('count badge has aria label', countTree.children[0].props['aria-label'], '3 个直属子代理')
check('count badge hidden without rows', renderRegistration(actionsReg, { projectionsBySession: {} }), null)

check('no catalog renders nothing', render({ projectionsBySession: {} }), null)

// --- regression: the Session panel never opens a child's full projection cut,
// so the route must come from the summary projection values the list row carries.
const summaryOnlyState = {
  byId: {
    C1: {
      projectionValues: {
        modelSelection: {
          lastUsed: { provider: 'xiaomi', model: 'mimo-v2.6-pro', reasoningEffort: 'high' },
          next: null,
        },
      },
    },
  },
  projectionsBySession: {
    S1: {
      state: 'ready',
      values: {
        subagentCatalog: [{ id: 'C1', mode: 'continuable', label: '走摘要值' }],
        modelSelection: { lastUsed: { provider: 'deepseek-account', model: 'deepseek-flash' }, next: null },
      },
    },
  },
}
const summaryFlat = texts(render(summaryOnlyState))
check('summary fallback reads child route', summaryFlat.includes('xiaomi/mimo-v2.6-pro \u00b7 high'), true)
check('summary fallback is not pending copy', summaryFlat.includes('尚无请求'), false)

// --- the parent snapshot may carry only summary-hint values while idle ---
const idleParentState = {
  projectionsBySession: {
    S1: {
      state: 'idle',
      values: {
        subagentCatalog: [{ id: 'C1', mode: 'continuable', label: '摘要态父会话' }],
      },
    },
  },
  byId: {
    C1: {
      projectionValues: {
        modelSelection: { lastUsed: { provider: 'deepseek-account', model: 'deepseek-flash' }, next: null },
      },
    },
  },
}
const idleFlat = texts(render(idleParentState))
check('idle parent with hint values still renders', idleFlat.includes('deepseek-account/deepseek-flash'), true)

// --- running first, newest-first within each group, and fold behavior ---
const manyChildren = Array.from({ length: 6 }, (_, index) => ({
  id: `C${index + 1}`,
  mode: 'continuable',
  label: `子代理 ${index + 1}`,
  createdAt: 100 + index,
}))
const foldState = {
  projectionsBySession: {
    S1: { state: 'idle', values: { subagentCatalog: manyChildren } },
  },
}
const foldTree = render(foldState)
const foldFlat = texts(foldTree)
check('fold toggle present with many rows', foldFlat.includes('展开'), true)
check('no-running collapsed hides rows behind fold', foldFlat.includes('子代理 1'), false)

const runningStatuses = new Map([['C1', { running: true }]])
const runningTree = render(foldState, runningStatuses)
const runningFlat = texts(runningTree)
check('running child shown collapsed', runningFlat.includes('子代理 1'), true)
check('inactive newer child stays folded', runningFlat.includes('子代理 6'), false)
check('running marker reaches rendered row', JSON.stringify(runningTree).includes('"data-subagent-running":""'), true)
const migratedRow = findNode(runningTree, node => node.props && node.props['data-session-panel-row'] === '')
check('rows use shared panel row markup', migratedRow !== undefined, true)
const migratedRowJson = JSON.stringify(migratedRow)
check('row has shared body, icon, content and trailing parts', [
  '"data-row-part":"body"',
  '"data-row-part":"icon"',
  '"data-row-part":"content"',
  '"data-row-part":"trailing"',
].every(part => migratedRowJson.includes(part)), true)
check('running row icon uses accent color', migratedRowJson.includes('state-business-primary'), true)

const orderedState = {
  projectionsBySession: {
    S1: {
      state: 'idle',
      values: {
        subagentCatalog: [
          { id: 'C1', mode: 'continuable', label: '最旧', createdAt: 100 },
          { id: 'C2', mode: 'continuable', label: '中间', createdAt: 200 },
          { id: 'C3', mode: 'continuable', label: '最新', createdAt: 300 },
        ],
      },
    },
  },
}
const allRunning = new Map([
  ['C1', { running: true }],
  ['C2', { running: true }],
  ['C3', { running: true }],
])
const orderedFlat = texts(render(orderedState, allRunning))
check(
  'running rows are newest first',
  orderedFlat.indexOf('最新') >= 0
    && orderedFlat.indexOf('最新') < orderedFlat.indexOf('中间')
    && orderedFlat.indexOf('中间') < orderedFlat.indexOf('最旧'),
  true,
)

const pinnedState = {
  projectionsBySession: {
    S1: {
      state: 'idle',
      values: {
        subagentCatalog: [
          { id: 'C1', mode: 'continuable', label: '旧响应', createdAt: 100 },
          { id: 'C2', mode: 'continuable', label: '新未响应', createdAt: 200 },
        ],
      },
    },
  },
}
const pinnedFlat = texts(render(pinnedState, new Map([['C1', { running: true }]])))
check(
  'running pinned above newer inactive',
  pinnedFlat.indexOf('旧响应') >= 0 && pinnedFlat.indexOf('旧响应') < pinnedFlat.indexOf('新未响应'),
  true,
)

mockExpandedState = false
const callsBeforeFold = factoryCalls.length
const collapsedWithToggle = render(foldState, runningStatuses)
const foldCall = factoryCalls[callsBeforeFold]
check('uses the panel fold factory', foldCall.name, 'conversation.session.panel.fold')
check('fold factory gets collapsed state', foldCall.props.expanded, false)
check('fold factory gets visible label', foldCall.props.label, '展开')
check('fold factory gets accessible name', foldCall.props.name, '展开（委派路由）')
check('fold factory gets local fallback', foldCall.options.fallback !== undefined, true)
const toggle = findNode(collapsedWithToggle, node => node.props && 'data-delegation-routes-fold' in node.props)
check('fold button exists', toggle !== undefined, true)
toggle.props.onClick()
const expandedFlat = texts(render(foldState, runningStatuses))
check('expanded shows collapse label', expandedFlat.includes('收起'), true)
check('expanded shows all rows', expandedFlat.includes('子代理 6'), true)
check(
  'expanded keeps running first then newest-first inactive',
  expandedFlat.indexOf('子代理 1') < expandedFlat.indexOf('子代理 6')
    && expandedFlat.indexOf('子代理 6') < expandedFlat.indexOf('子代理 2'),
  true,
)
mockExpandedState = false

const fallbackTree = render(foldState, runningStatuses, false)
const fallbackFlat = texts(fallbackTree)
check('own fold control remains without factory', fallbackFlat.includes('展开'), true)

const smallFlat = texts(render(parentRouteState))
check('no fold toggle for short list', smallFlat.includes('展开'), false)

// --- locale fallback when the slot supplies no t ---
const withoutT = registrations[0].component({
  sessionId: 'S1',
  useSessions: (selector) => selector(state),
  useSessionStatus: (selector) => selector(dataStatuses),
  ...registrations[0].options.inject(),
})
check('fallbackT keeps the active locale', texts(withoutT).includes('尚无请求'), true)

if (failures.length > 0) {
  console.error('FAIL')
  for (const failure of failures) console.error(' - ' + failure)
  process.exit(1)
}
console.log('PASS 48 checks')
