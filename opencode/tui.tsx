import { Plugin } from '@opencode/plugin/tui'
import { For, Show, createMemo, createSignal, onCleanup } from 'solid-js'
import { DEFAULT_SESSION, RANDOM, TICK_MS, activeSession, frameAt, randomSessionName, resolveSelection, selectionMessage, sessionList } from '../claude/lib/sessions.mjs'
import { loadLocalSessions } from '../lib/local-sessions.mjs'

export default Plugin.define({
  id: 'om-code',
  setup(context) {
    const [settings, save] = context.storage.store('settings', { initial: { session: DEFAULT_SESSION } })
    // The composer can remount while an execution is still running.
    const randomNames = new Map<string, string | undefined>()
    const stopListening = context.data.listen(({ details }) => {
      switch (details.type) {
        case 'session.execution.succeeded':
        case 'session.execution.failed':
        case 'session.execution.interrupted':
          randomNames.delete(details.data.sessionID)
      }
    })

    const scope = () => ({ agent: 'opencode', projectDir: context.location?.directory ?? process.cwd() })

    context.keymap.layer(() => ({
      mode: 'global',
      commands: [{
        id: 'om-code.session',
        title: 'Choose an om-code meditation',
        palette: true,
        slash: { name: 'om', arguments: true },
        async run(input) {
          const { found, issues } = await loadLocalSessions(scope())
          const active = activeSession(settings.session, found)
          const { name, error } = resolveSelection((input ?? '').trim().toLowerCase(), found)
          if (!name) {
            const list = sessionList(active, found, issues, '/om')
            await context.ui.dialog.alert({
              title: error ?? 'om-code',
              message: list,
            })
            return
          }
          await save((draft) => { draft.session = name })
          context.ui.toast.show({
            message: selectionMessage(name, found),
          })
        },
      }],
    }))

    function Meditation(props: { sessionID: string }) {
      const sessionID = props.sessionID
      const start = performance.now()
      const [elapsed, setElapsed] = createSignal(0)
      const [sessions, setSessions] = createSignal(new Map())
      let randomName: string | undefined
      let disposed = false
      void loadLocalSessions(scope()).then(({ found }) => {
        if (disposed) return
        if (!randomNames.has(sessionID)) randomNames.set(sessionID, randomSessionName(found))
        randomName = randomNames.get(sessionID)
        setSessions(found)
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
        const active = activeSession(settings.session, found)
        const session = found.get(active === RANDOM ? randomName : active)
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

    const removeSlot = context.ui.slot({
      append: 'session.composer.top',
      render: (props) => (
        <Show keyed when={context.data.session.status(props.sessionID) === 'running' && props.sessionID}>
          {(sessionID) => <Meditation sessionID={sessionID} />}
        </Show>
      ),
    })
    return () => {
      stopListening()
      removeSlot()
    }
  },
})
