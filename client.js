window.__ModuleLoader__.load({
  id: 'dsh-tieba-moderation',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const title = '欧鲸鲸-吧务管理'
    const endpoint = '/api/companion/v3/tieba/moderation'
    const statusLabels = { submitting: '待核对', accepted: '贴吧已受理', rejected: '贴吧拒绝', unknown: '结果待核对' }
    const css = `
.oj-bawu{--border:var(--dsw-alias-border-l2,color-mix(in srgb,currentColor 20%,transparent));--muted:var(--dsw-alias-label-tertiary,inherit);--brand:var(--dsw-alias-brand-primary,#3975df);--bg:var(--dsw-alias-background-l1,transparent);container:oj-bawu / inline-size;box-sizing:border-box;width:100%;max-width:1060px;min-width:0;padding:8px 4px 28px;font:13px/1.6 system-ui,sans-serif;color:var(--dsw-alias-label-primary,inherit);overflow-wrap:anywhere}
.oj-bawu h2{margin:0 0 18px;font-size:22px}
.oj-bawu .card{border:1px solid var(--border);border-radius:12px;padding:18px;background:var(--bg)}
.oj-bawu .row{display:grid;grid-template-columns:minmax(0,.9fr) minmax(0,1.1fr);align-items:center;gap:12px;margin:12px 0}
.oj-bawu .field{display:block;box-sizing:border-box;width:100%;min-height:38px;border:1px solid var(--border);border-radius:7px;padding:8px 10px;background:var(--bg);color:inherit;font:inherit}
.oj-bawu textarea.field{margin-top:6px;resize:vertical}
.oj-bawu .actions{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}
.oj-bawu button{border:1px solid var(--border);border-radius:7px;padding:7px 12px;min-height:36px;background:transparent;color:inherit;cursor:pointer;font:inherit}
.oj-bawu button.primary{border-color:var(--brand);background:color-mix(in srgb,var(--brand) 12%,transparent)}
.oj-bawu button:disabled{cursor:default;opacity:.5}
.oj-bawu .hint{color:var(--muted);font-size:12px}
.oj-bawu .notice{border-radius:8px;background:color-mix(in srgb,currentColor 7%,transparent);padding:10px 12px;margin:10px 0;white-space:pre-wrap}
.oj-bawu .notice[role=alert]{color:var(--dsw-alias-error-primary,#b94646)}
.oj-bawu details,.oj-bawu .result{border:1px solid var(--border);border-radius:8px;padding:10px 12px;margin-top:12px}
.oj-bawu summary{cursor:pointer;font-weight:500}
.oj-bawu blockquote{margin:8px 0;padding:4px 10px;border-inline-start:2px solid var(--brand);white-space:pre-wrap}
.oj-bawu a{color:var(--brand);text-decoration:underline}
@container oj-bawu (max-width:440px){.oj-bawu .row{grid-template-columns:minmax(0,1fr);gap:6px}.oj-bawu .card{padding:14px}}
`

    async function request(path = '', body, signal) {
      const response = await window.fetch(endpoint + path, {
        method: body === undefined ? 'GET' : 'POST', credentials: 'same-origin', signal,
        headers: { accept: 'application/json', ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
        body: body === undefined ? undefined : JSON.stringify(body),
      })
      if (response.status === 404) throw new Error('请先启用支持吧务管理的欧鲸鲸主插件。')
      let data
      try { data = await response.json() }
      catch { throw new Error('吧务接口未返回有效结果。') }
      if (!response.ok || data?.ok !== true) throw new Error(data?.error || data?.message || '吧务操作未完成。')
      return data
    }

    const button = (label, onClick, disabled, primary = false, key) =>
      h('button', { key, type: 'button', onClick, disabled, className: primary ? 'primary' : undefined }, label)
    const hint = text => h('div', { className: 'hint' }, text)
    const notice = feedback => feedback?.text
      ? h('p', { className: 'notice', role: feedback.error ? 'alert' : 'status' }, feedback.text) : null
    const row = (label, control, key) => h('label', { key, className: 'row' }, h('span', null, label), control)
    const input = (value, onChange, props) => h('input', {
      className: 'field', value, onChange: event => onChange(event.target.value), ...props,
    })
    const blankRules = () => ({ text: '', threadId: '', revision: 0 })

    function TiebaRules({ bar, onChanged }) {
      const [value, setValue] = React.useState(blankRules)
      const [busy, setBusy] = React.useState(true)
      const [feedback, setFeedback] = React.useState(null)
      const [candidates, setCandidates] = React.useState([])
      async function read(signal) {
        const { document } = await request('/rules?bar=' + encodeURIComponent(bar), undefined, signal)
        if (!document) return blankRules()
        const { rules, thread_id } = document.value
        return { revision: document.revision, text: rules.join('\n'), threadId: thread_id }
      }
      React.useEffect(() => {
        const controller = new AbortController()
        read(controller.signal).then(setValue).catch(error => {
          if (!controller.signal.aborted) setFeedback({ text: error.message, error: true })
        }).finally(() => { if (!controller.signal.aborted) setBusy(false) })
        return () => controller.abort()
      }, [bar])

      const edit = (key, next) => setValue(old => ({ ...old, [key]: next }))
      async function fetchRules(threadId = value.threadId) {
        setBusy(true)
        setFeedback(null)
        try {
          const result = await request('/rules', { operation: 'fetch', bar, ...(threadId ? { thread_id: threadId } : {}) })
          setCandidates(result.candidates ?? [])
          if (result.rules) {
            setValue(old => ({ ...old, text: result.rules, threadId: result.thread_id }))
            setFeedback({ text: `已读取「${result.title}」，核对后保存。` })
          } else setFeedback({ text: result.message })
        } catch (error) { setFeedback({ text: error.message, error: true }) }
        finally { setBusy(false) }
      }
      async function saveRules() {
        setBusy(true)
        setFeedback(null)
        try {
          await request('/rules', {
            operation: 'save', bar, text: value.text,
            thread_id: value.threadId, expected_revision: value.revision,
          })
          setValue(await read())
          setFeedback({ text: '吧规已保存' })
          onChanged()
        } catch (error) { setFeedback({ text: error.message, error: true }) }
        finally { setBusy(false) }
      }

      return h('details', null, h('summary', null, bar + '吧的吧规'),
        row('吧规帖号（可选）', input(value.threadId, next => edit('threadId', next), { disabled: busy })),
        h('div', { className: 'actions' }, button('从贴吧读取吧规', () => fetchRules(), busy),
          ...candidates.map(item => button(item.title, () => fetchRules(item.thread_id), busy, false, item.thread_id))),
        h('label', null, '吧规（每行一条，可手改）', h('textarea', {
          className: 'field', rows: 7, value: value.text, disabled: busy,
          onChange: event => edit('text', event.target.value),
        })),
        h('div', { className: 'actions' }, button('保存吧规', saveRules, busy, true)), notice(feedback))
    }

    function Panel() {
      const [state, setState] = React.useState(null)
      const [form, setForm] = React.useState({})
      const [preview, setPreview] = React.useState(null)
      const [busy, setBusy] = React.useState(false)
      const [feedback, setFeedback] = React.useState(null)

      async function load(signal) {
        try { setState(await request('', undefined, signal)) }
        catch (error) { if (!signal?.aborted) setFeedback({ text: error.message, error: true }) }
      }
      React.useEffect(() => {
        const controller = new AbortController()
        load(controller.signal)
        return () => controller.abort()
      }, [])

      async function discover(refresh, signal) {
        const result = await request('/forums', { refresh }, signal)
        if (!signal?.aborted) setState(current => current ? { ...current, ...result } : current)
      }
      React.useEffect(() => {
        if (!state?.available || state.discovery_status !== 'idle') return
        const controller = new AbortController()
        discover(false, controller.signal).catch(error => {
          if (!controller.signal.aborted) setFeedback({ text: error.message, error: true })
        })
        return () => controller.abort()
      }, [state?.available, state?.discovery_status])
      React.useEffect(() => {
        if (state?.discovery_status !== 'scanning') return
        const controller = new AbortController()
        let timer
        const refresh = async () => {
          await load(controller.signal)
          if (!controller.signal.aborted) timer = setTimeout(refresh, 1500)
        }
        timer = setTimeout(refresh, 1500)
        return () => { controller.abort(); clearTimeout(timer) }
      }, [state?.discovery_status])

      const selected = state?.operations.find(item => item.operation === form.operation)
      const kind = selected?.target_kind
      const target = preview?.value.target
      const forums = state?.forums ?? []
      const bar = forums.some(item => item.bar === form.bar) ? form.bar : forums[0]?.bar
      const discoveryHint = ({
        login_required: '请先登录贴吧。', scanning: `正在核验吧务身份，已检查 ${state?.discovery_checked ?? 0} 个吧。`,
        partial: '部分贴吧暂未核验，可重新检测。', unavailable: '暂时无法读取贴吧身份，可重新检测。',
      })[state?.discovery_status] ?? (!forums.length && state?.discovery_status === 'ready' ? '没有检测到担任吧务的贴吧。' : '')
      function field(key, label, placeholder) {
        return row(label, input(form[key] ?? '', value => {
          setPreview(null)
          setForm(old => ({ ...old, [key]: value }))
        }, { placeholder, disabled: busy }), key)
      }
      async function submit(path, body, onResult) {
        setBusy(true)
        setFeedback(null)
        try { await onResult(await request(path, body)) }
        catch (error) { setFeedback({ text: error.message, error: true }) }
        finally { setBusy(false) }
      }
      function checkTarget() {
        const numericFields = new Set(['days', 'page'])
        const body = Object.fromEntries(Object.entries({ ...form, bar }).filter(([, value]) => value !== '')
          .map(([key, value]) => [key, numericFields.has(key) ? Number(value) : value]))
        return submit('/preview', body, response => setPreview(response.action))
      }
      function review(item, approved) {
        const body = { id: item.id, expected_revision: item.revision, ...(approved ? { confirmed: true } : {}) }
        return submit(approved ? '/execute' : '/reject', body, async ({ action }) => {
          setPreview(null)
          setFeedback({ text: action.value.detail ?? '已记录请求，请查看操作状态。', error: approved && action.value.status !== 'accepted' })
          await load()
        })
      }

      const pending = state?.actions.filter(item => item.status === 'prepared' && item.assessment) ?? []
      const recent = state?.actions.filter(item => item.status !== 'prepared') ?? []
      return h('div', { className: 'oj-bawu' }, h('h2', null, title), h('section', { className: 'card' },
        notice(feedback),
        !state && !feedback ? hint('正在读取吧务设置…') : null,
        state && !state.available ? hint('吧务服务尚未就绪，请确认已启用欧鲸鲸主插件。') : null,
        state?.available ? h(React.Fragment, null,
          row('处罚模式', h('select', {
            className: 'field', value: state.mode ?? 'confirm', disabled: busy || state.discovery_status === 'login_required',
            onChange: event => submit('/mode', { mode: event.target.value }, result => setState(current => ({ ...current, mode: result.mode }))),
          }, h('option', { value: 'confirm' }, '需要确认'), h('option', { value: 'auto' }, '自动处罚'))),
          hint('适用于所有已配置吧规的贴吧。'),
          row('管理的贴吧', h('select', {
            className: 'field', value: bar ?? '', disabled: busy || !forums.length,
            onChange: event => { setPreview(null); setForm(old => ({ ...old, bar: event.target.value })) },
          }, !forums.length ? h('option', { value: '' }, '暂无已核验贴吧') : null,
          ...forums.map(item => h('option', { key: item.bar, value: item.bar }, item.bar + '吧')))),
          discoveryHint ? hint(discoveryHint) : null,
          h('div', { className: 'actions' }, button('重新检测吧务身份', () => submit('/forums', { refresh: true }, result => {
            setPreview(null)
            setState(current => ({ ...current, ...result }))
          }), busy || ['scanning', 'login_required'].includes(state.discovery_status))),
          bar ? h(TiebaRules, { key: bar, bar, onChanged: () => load() }) : null,
          row('操作', h('select', {
            className: 'field', value: form.operation ?? '', disabled: busy,
            onChange: event => { setPreview(null); setForm({ operation: event.target.value, bar: form.bar ?? '' }) },
          }, h('option', { value: '' }, '请选择'),
          ...state.operations.map(op => h('option', { key: op.operation, value: op.operation }, op.label)))),
          ['portrait', 'user'].includes(kind) ? field('portrait', '目标用户主页标识', 'tb.1.…') : null,
          kind && !['portrait', 'user'].includes(kind) ? field('thread_id', '主题帖 ID', '原帖地址 /p/ 后的数字') : null,
          kind === 'portrait' ? [field('days', '封禁天数', '1、3 或 10'), field('reason', '封禁原因')] : null,
          kind === 'user' ? field('user_uid', '目标用户 UID') : null,
          ['reply', 'deleted_reply'].includes(kind) ? field('post_id', kind === 'reply' ? '父楼或普通回复 ID' : '待恢复回复 ID') : null,
          kind === 'reply' ? field('sub_reply_id', '楼中楼 ID（如有）') : null,
          ['deleted_reply', 'deleted_thread', 'hidden_thread'].includes(kind) ? field('page', '官方恢复列表页码', '默认第 1 页') : null,
          kind === 'section' ? [field('to_tab_id', '目标分区 ID'), field('from_tab_id', '原分区 ID（如有）')] : null,
          h('div', { className: 'actions' }, button('核对目标', checkTarget, busy || !selected || !bar)),
          target && target.bar === bar ? h('div', { className: 'result' }, h('strong', null, target.label + ' · ' + target.bar + '吧'),
            h('p', null, target.target_label + ' · ' + [target.thread_id, target.post_id, target.sub_reply_id, target.user_uid].filter(Boolean).join(' / ')),
            target.days ? hint(target.days + ' 天 · ' + target.reason) : null,
            h('div', { className: 'actions' }, button('确认' + target.label, () => review(preview, true), busy, true),
              button('取消', () => setPreview(null), busy))) : null,
          bar ? h('a', { href: 'https://tieba.baidu.com/bawu2/platform/index?word=' + encodeURIComponent(bar), target: '_blank', rel: 'noreferrer' }, '打开官方吧务后台') : null,
          ...pending.map(item => h('details', { key: item.id, open: true },
            h('summary', null, `待确认处罚 · ${item.target.bar}吧 · ${item.target.label}`),
            h('p', null, item.assessment.reason), hint(`吧规第 ${item.assessment.rule_number} 条 · ${item.assessment.rule}`),
            h('blockquote', null, item.assessment.quote),
            h('a', { href: `https://tieba.baidu.com/p/${item.assessment.thread_id}?pid=${item.assessment.source_message_id}#${item.assessment.source_message_id}`, target: '_blank', rel: 'noreferrer' }, '查看原话'),
            hint(item.target.target_label + (item.target.days ? ` · ${item.target.days} 天` : '')),
            h('div', { className: 'actions' }, button('确认' + item.target.label, () => review(item, true), busy, true),
              button('驳回', () => review(item, false), busy)))),
          recent.length ? h('details', null, h('summary', null, '最近操作'), ...recent.map(item =>
            h('p', { key: item.id }, `${item.target.bar}吧 · ${item.target.label} · ${statusLabels[item.status] ?? '待核对'}`))) : null,
        ) : null))
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        const slots = ctx.get?.('slots') ?? ctx.slots
        const style = document.createElement('style')
        style.setAttribute('data-plugin-css', 'dsh-tieba-moderation')
        style.textContent = css
        document.head.appendChild(style)
        const removeSection = slots.inject('settings.section', () => slots.register({
          name: 'settings.section', id: 'tieba-moderation', order: 7, label: title,
        }, () => h(Panel)))
        const removeConfig = slots.inject('plugins.bundle.config', () => slots.register({
          name: 'plugins.bundle.config', key: 'dsh-tieba-moderation',
        }, () => h(Panel)))
        const dispose = () => { removeConfig?.(); removeSection?.(); style.remove() }
        ctx.effect(() => dispose, 'tieba-moderation:client')
        return dispose
      },
    }
  },
})
