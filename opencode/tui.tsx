import { Plugin } from '@opencode/plugin/tui'
import { For, Show, createMemo, createSignal, onCleanup } from 'solid-js'
import { DEFAULT_SESSION, OFF, TICK_MS, activeSession, frameAt, sessionList } from '../claude/lib/sessions.mjs'
import { loadLocalSessions } from '../lib/local-sessions.mjs'

export default Plugin.define({
  id: 'om-code',
  setup(context) {
    const [settings, save] = context.storage.store('settings', { initial: { session: DEFAULT_SESSION } })

    context.keymap.layer(() => ({
      mode: 'global',
      commands: [{
        id: 'om-code.session',
        title: 'Choose an om-code meditation',
        palette: true,
        slash: { name: 'om', arguments: true },
        async run(input) {
          const { found, issues } = await loadLocalSessions()
          const active = activeSession(settings.session, found)
          const arg = (input ?? '').trim().toLowerCase()
          if (!arg || (arg !== OFF && !found.has(arg))) {
            const list = sessionList(active, found, issues, '/om')
            await context.ui.dialog.alert({
              title: arg ? `No session named "${arg}"` : 'om-code',
              message: list,
            })
            return
          }
          await save((draft) => { draft.session = arg })
          context.ui.toast.show({
            message: arg === OFF ? 'om-code: meditations are off.' : `om-code: now showing ${found.get(arg).title}.`,
          })
        },
      }],
    }))

    function Meditation(props: { sessionID: string }) {
      const start = performance.now()
      const [elapsed, setElapsed] = createSignal(0)
      const [sessions, setSessions] = createSignal(new Map())
      let disposed = false
      void loadLocalSessions().then(({ found }) => {
        if (!disposed) setSessions(found)
      })
      const timer = setInterval(() => setElapsed((performance.now() - start) / 1000), TICK_MS)
      onCleanup(() => {
        disposed = true
        clearInterval(timer)
      })

      const frame = createMemo(() => {
        if (context.data.session.permission.list(props.sessionID)?.length) return
        if (context.data.session.form.list(props.sessionID, context.location)?.length) return
        const found = sessions()
        const session = found.get(activeSession(settings.session, found))
        if (session) return frameAt(session, elapsed())
      })
      return (
        <Show when={frame()}>
          {(current) => (
            <box flexDirection="column" paddingLeft={1} flexShrink={0}>
              <text fg={context.theme.text.weak} wrapMode="none" truncate>
                {'om-code · ' + current().title + ' · /om to switch'}
              </text>
              <Show when={current().breath}>
                {(breath) => (
                  <text fg={context.theme.text.base} wrapMode="none">
                    {breath().label + ' ' + breath().filled + breath().empty}
                  </text>
                )}
              </Show>
              <For each={current().art}>
                {(line) => <text fg={context.theme.text.base} wrapMode="none">{line}</text>}
              </For>
              <Show when={current().word}>
                <text fg={context.theme.text.weak} maxHeight={2}>{current().word}</text>
              </Show>
            </box>
          )}
        </Show>
      )
    }

    return context.ui.slot({
      append: 'session.composer.top',
      render: (props) => (
        <Show keyed when={context.data.session.status(props.sessionID) === 'running' && props.sessionID}>
          {(sessionID) => <Meditation sessionID={sessionID} />}
        </Show>
      ),
    })
  },
})
