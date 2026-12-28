/**
 * Browser half of the delegation-routes bundle.
 *
 * Registers one custom section of the Session panel that lists, for each direct
 * local child of the current Session, the LLM route that child's own most recent
 * request used. The route comes from the child Session's `modelSelection`
 * projection — no host API is added.
 *
 * DSH 0.3.0 removed `conversation.session.header.actions.subagent.footer` and
 * moved the subagent catalog into the Session panel; this registers the
 * documented replacement, `conversation.session.panel.section`, with its own
 * id, order, and label. The panel draws the section title and hides a section
 * that renders nothing.
 *
 * DSH 0.4.0 offers the Session panel's shared row markup
 * (`data-session-panel-row` / `data-row-part`) and its own fold row as the
 * `conversation.session.panel.fold` Component Factory; this uses both and
 * keeps the local fold control only as a fallback for a composition without
 * that factory.
 */

window.__ModuleLoader__.load({
  id: 'dsh-subagent-delegation-routes',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const NS = 'subagent-delegation-routes'
    const SECTION_ID = 'delegation-routes'
    const FOLD_FACTORY = 'conversation.session.panel.fold'
    const FOLD_LIMIT = 4
    const MIN_FOLD_HIDDEN = 2

    const zh = {
      'title': '委派路由',
      'pending': '尚无请求',
      'legend': '每个子代理实际发起的请求所用模型；展开工具卡的参数可核对调用时声明值。',
      'fold.more': '展开',
      'fold.less': '收起',
      'fold.name': '{label}（{section}）',
      'count.aria': '{count} 个直属子代理',
    }

    const en = {
      'title': 'Delegation routes',
      'pending': 'No request yet',
      'legend': 'The model each subagent actually called; expand the tool card to compare it with the declared route.',
      'fold.more': 'Expand',
      'fold.less': 'Collapse',
      'fold.name': '{label} ({section})',
      'count.aria': '{count} direct subagents',
    }

    /** Render one locale dictionary key with `{name}` substitution. */
    function translator(t) {
      return function tr(key, subs) {
        const raw = typeof t === 'function' ? t(key, subs) : (en[key] || key)
        if (subs === undefined) return raw
        return raw.replace(/\{(\w+)\}/g, (match, name) => (
          subs[name] === undefined ? match : String(subs[name])
        ))
      }
    }

    /**
     * Read one Session's effective route. Prefer its loaded projection cut, then
     * fall back to the summary projection values every Session list row carries:
     * the Session panel never opens a child's full projections, but the list
     * summary keeps every summary key, which includes `modelSelection`.
     * `lastUsed` is what the latest request really used; `next` covers a
     * selection recorded before that child's first request.
     */
    function routeOf(state, sessionId) {
      let selection = null
      const projection = state.projectionsBySession === undefined
        ? undefined
        : state.projectionsBySession[sessionId]
      if (projection !== undefined && projection.values !== undefined) {
        selection = projection.values.modelSelection
      }
      if (selection === undefined || selection === null) {
        const summary = state.byId === undefined || state.byId === null ? undefined : state.byId[sessionId]
        selection = summary === undefined || summary.projectionValues === undefined
          ? undefined
          : summary.projectionValues.modelSelection
      }
      if (selection === undefined || selection === null) return null
      return selection.lastUsed || selection.next || null
    }

    /** Whether one child Session is running right now, preferring live status over the summary flag. */
    function isRunningChild(statuses, summary, sessionId) {
      const live = statuses === undefined ? undefined : statuses.get(sessionId)?.running
      return (live ?? (summary === undefined ? false : summary.running === true)) === true
    }

    /** Flatten the parent catalog plus each child route into comparable rows. */
    function collectRows(state, sessionId, statuses) {
      if (state === undefined || state.projectionsBySession === undefined) return []
      const parent = state.projectionsBySession[sessionId]
      const catalog = parent === undefined || parent.values === undefined ? undefined : parent.values.subagentCatalog
      if (!Array.isArray(catalog) || catalog.length === 0) return []

      const parentRoute = routeOf(state, sessionId)
      const parentProvider = parentRoute === null ? '' : parentRoute.provider

      const rows = []
      for (let index = 0; index < catalog.length; index += 1) {
        const entry = catalog[index]
        if (entry === undefined || entry === null || entry.mode === 'external') continue
        const route = routeOf(state, entry.id)
        const summary = state.byId === undefined || state.byId === null ? undefined : state.byId[entry.id]
        const label = entry.label || (summary === undefined ? undefined : summary.title) || entry.name || String(entry.id)
        rows.push({
          id: String(entry.id),
          label: String(label),
          mode: entry.mode === undefined ? 'unknown' : entry.mode,
          createdAt: typeof entry.createdAt === 'number' ? entry.createdAt : 0,
          order: index,
          running: isRunningChild(statuses, summary, entry.id),
          provider: route === null ? '' : route.provider,
          model: route === null ? '' : route.model,
          effort: route === null || route.reasoningEffort === undefined ? '' : route.reasoningEffort,
          sharedProvider: route === null ? true : route.provider === parentProvider,
        })
      }
      return rows
    }

    /** Short route text: bare model when the provider matches the parent's. */
    function routeText(row, tr) {
      if (row.model === '') return tr('pending')
      const base = row.sharedProvider ? row.model : row.provider + '/' + row.model
      return row.effort === '' ? base : base + ' \u00b7 ' + row.effort
    }

    const S = {
      list: {
        display: 'flex',
        flexDirection: 'column',
        margin: 0,
        padding: 0,
        minWidth: 0,
        listStyle: 'none',
      },
      iconIdle: {
        color: 'var(--dsw-alias-label-tertiary)',
      },
      iconRunning: {
        color: 'var(--dsw-alias-state-business-primary)',
      },
      trailing: {
        maxWidth: '60%',
        minWidth: 0,
        fontVariantNumeric: 'tabular-nums',
      },
      trailingText: {
        display: 'block',
        minWidth: 0,
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
      },
      badges: {
        display: 'inline-flex',
        flex: 'none',
        alignItems: 'center',
        gap: 4,
      },
      badge: {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxSizing: 'border-box',
        minWidth: 16,
        height: 16,
        padding: '0 5px',
        borderRadius: 999,
        fontSize: 11,
        fontWeight: 500,
        fontVariantNumeric: 'tabular-nums',
        lineHeight: '16px',
        background: 'var(--dsw-alias-interactive-bg-hover)',
        color: 'var(--dsw-alias-label-secondary)',
      },
      foldRow: {
        display: 'flex',
        alignItems: 'center',
        padding: '2px 6px 0',
      },
      foldButton: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: 8,
        margin: 0,
        padding: '2px 0',
        border: 0,
        borderRadius: 'var(--dsw-radius-xs)',
        background: 'transparent',
        color: 'var(--dsw-alias-label-tertiary)',
        font: 'var(--dsw-font-xxs-12)',
        cursor: 'pointer',
      },
      foldIcon: {
        display: 'inline-flex',
        flex: 'none',
        alignItems: 'center',
        justifyContent: 'center',
        width: 16,
        height: 16,
      },
    }

    // Custom sections have no dedicated badge slot: `section.actions` renders
    // trailing after the fold icon. Move that action beside the title so the
    // count badge sits where activity sections show theirs.
    const SECTION_CSS = [
      '[data-session-panel-section="delegation-routes"] > div:first-child > div:has([data-delegation-routes-count]) {',
      '  flex: 0 1 auto;',
      '  justify-content: flex-start;',
      '  order: 1;',
      '  overflow: visible;',
      '  visibility: visible !important;',
      '}',
      '[data-session-panel-section="delegation-routes"] > div:first-child > [data-section-fold-icon] {',
      '  order: 2;',
      '}',
    ].join('\n')

    /** Count badge in the section title row, keyed to this section's id. */
    function RouteCount(props) {
      const sessionId = props.sessionId
      const useSessions = props.useSessions
      const tr = translator(typeof props.t === 'function' ? props.t : props.fallbackT)
      const count = useSessions(state => collectRows(state, sessionId).length)
      if (count === 0) return null
      return h(
        'span',
        { style: S.badges, 'data-delegation-routes-count': '' },
        h(
          'span',
          { style: S.badge, 'aria-label': tr('count.aria', { count }) },
          String(count),
        ),
      )
    }

    /** One row per direct local child, read-only. */
    function DelegationRoutes(props) {
      const sessionId = props.sessionId
      const useSessions = props.useSessions
      const tr = translator(typeof props.t === 'function' ? props.t : props.fallbackT)
      const [expanded, setExpanded] = React.useState(false)
      const statuses = typeof props.useSessionStatus === 'function'
        ? props.useSessionStatus(snapshot => snapshot)
        : undefined

      // A string snapshot keeps the selector's identity stable across renders.
      const signature = useSessions(state => JSON.stringify(collectRows(state, sessionId, statuses)))
      const rows = React.useMemo(() => {
        try {
          return JSON.parse(signature)
        } catch {
          return []
        }
      }, [signature])

      if (rows.length === 0) return null

      // Running subagents first, newest first inside each group.
      const ordered = rows.slice().sort((left, right) => {
        if (left.running !== right.running) return left.running ? -1 : 1
        if (right.createdAt !== left.createdAt) return right.createdAt - left.createdAt
        return right.order - left.order
      })
      const runningCount = ordered.reduce((count, row) => count + (row.running ? 1 : 0), 0)
      const defaultShown = Math.min(runningCount, FOLD_LIMIT)
      const hiddenCount = ordered.length - defaultShown
      const foldable = hiddenCount >= MIN_FOLD_HIDDEN
      const shown = foldable && !expanded ? ordered.slice(0, defaultShown) : ordered
      const foldLabel = expanded ? tr('fold.less') : tr('fold.more')
      const foldName = tr('fold.name', { label: foldLabel, section: tr('title') })
      const toggleFold = () => { setExpanded(value => !value) }
      const fallbackFold = h(
        'div',
        { style: S.foldRow },
        h(
          'button',
          {
            type: 'button',
            style: S.foldButton,
            'data-delegation-routes-fold': '',
            'aria-expanded': expanded,
            'aria-label': foldName,
            onClick: toggleFold,
          },
          h(
            'span',
            { style: S.foldIcon, 'aria-hidden': true },
            h(
              'svg',
              {
                viewBox: '0 0 16 16',
                width: 14,
                height: 14,
                fill: 'none',
                stroke: 'currentColor',
                strokeWidth: 1.5,
                strokeLinecap: 'round',
                strokeLinejoin: 'round',
                style: { transform: expanded ? 'rotate(180deg)' : undefined },
              },
              h('path', { d: 'M3.5 6l4.5 4.5L12.5 6' }),
            ),
          ),
          h('span', null, foldLabel),
        ),
      )
      const renderFactorySlot = typeof props.renderFactorySlot === 'function'
        ? props.renderFactorySlot
        : undefined
      const foldControl = foldable
        ? (renderFactorySlot === undefined
          ? fallbackFold
          : renderFactorySlot(FOLD_FACTORY, {
            expanded,
            label: foldLabel,
            name: foldName,
            onToggle: toggleFold,
          }, { fallback: fallbackFold }))
        : null

      return h(
        React.Fragment,
        null,
        h(
          'ul',
          {
            'data-delegation-routes': '',
            style: S.list,
            'aria-label': tr('title'),
            title: tr('legend'),
          },
          shown.map(row => h(
            'li',
            {
              key: row.id,
              'data-session-panel-row': '',
              'data-subagent-running': row.running ? '' : undefined,
              'data-subagent-route': row.model === '' ? 'pending' : row.provider + '/' + row.model,
            },
            h(
              'span',
              { 'data-row-part': 'body' },
              h(
                'span',
                {
                  'data-row-part': 'icon',
                  'aria-hidden': true,
                  style: row.running ? S.iconRunning : S.iconIdle,
                },
                h(
                  'svg',
                  {
                    viewBox: '0 0 16 16',
                    width: 16,
                    height: 16,
                    fill: 'none',
                    stroke: 'currentColor',
                    strokeWidth: 1.25,
                    strokeLinecap: 'round',
                    strokeLinejoin: 'round',
                  },
                  h('path', { d: 'M4.5 3.5v9M4.5 6.5h3.6a1.4 1.4 0 0 0 1.4-1.4V3.5M4.5 9.5h3.6a1.4 1.4 0 0 1 1.4 1.4v1.6' }),
                  h('circle', { cx: 4.5, cy: 3.5, r: 1.25, fill: 'currentColor', stroke: 'none' }),
                  h('circle', { cx: 9.5, cy: 3.5, r: 1.25, fill: 'currentColor', stroke: 'none' }),
                  h('circle', { cx: 9.5, cy: 12.5, r: 1.25, fill: 'currentColor', stroke: 'none' }),
                ),
              ),
              h('span', { 'data-row-part': 'content', title: row.label }, row.label),
            ),
            h(
              'span',
              { 'data-row-part': 'trailing', style: S.trailing },
              h('span', { style: S.trailingText, title: routeText(row, tr) }, routeText(row, tr)),
            ),
          )),
        ),
        foldControl,
      )
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(
          () => ctx.locale.register(NS, { zh, en }),
          'ui-subagent-delegation-routes: dictionaries',
        )
        ctx.effect(() => {
          if (typeof document === 'undefined' || document.head === undefined) return undefined
          const style = document.createElement('style')
          style.setAttribute('data-delegation-routes-style', '')
          style.textContent = SECTION_CSS
          document.head.appendChild(style)
          return () => { style.remove() }
        }, 'ui-subagent-delegation-routes: section badge placement')
        const t = ctx.locale.bind(NS)
        ctx.slots.inject('conversation.session.panel.section', () => ctx.slots.register({
          name: 'conversation.session.panel.section',
          id: SECTION_ID,
          // Right after the Subagents section (200), before sidechat (220).
          order: 210,
          // A thunk is re-read per projection, so the title follows the locale.
          label: () => t('title'),
          locale: NS,
          inject: () => ({ fallbackT: t }),
        }, DelegationRoutes))
        ctx.slots.inject('conversation.session.panel.section.actions', () => ctx.slots.register({
          name: 'conversation.session.panel.section.actions',
          key: SECTION_ID,
          locale: NS,
          inject: () => ({ fallbackT: t }),
        }, RouteCount))
      },
    }
  },
})
