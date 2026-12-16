import { describe, it, expect, beforeEach } from 'vitest'
import { defineComponent, ref, nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import { useLocalLinkGuard, buildLocalLinkMessage } from '../useLocalLinkGuard'
import { useDrawerAlerts } from '../useDrawerAlerts'

function setup(initialVisible = true) {
  const visible = ref(initialVisible)
  let api!: ReturnType<typeof useLocalLinkGuard>
  const wrapper = mount(defineComponent({
    setup() {
      api = useLocalLinkGuard(() => visible.value)
      return () => null
    }
  }))
  return { wrapper, visible, api }
}

describe('useLocalLinkGuard', () => {
  const { alerts, clearAlerts } = useDrawerAlerts()
  beforeEach(() => clearAlerts())

  it('有本機連結：擋送出並顯示警告；改掉後解除', async () => {
    const { api, wrapper } = setup()
    api.onLocalLinksChange(['C:\\a.docx'])
    await nextTick()
    expect(api.hasLocalLinks.value).toBe(true)
    expect(alerts.value).toHaveLength(1)
    expect(alerts.value[0].type).toBe('warning')
    expect(alerts.value[0].closable).toBe(false)
    expect(alerts.value[0].message).toContain('C:\\a.docx')

    api.onLocalLinksChange([])
    await nextTick()
    expect(api.hasLocalLinks.value).toBe(false)
    expect(alerts.value).toHaveLength(0)
    wrapper.unmount()
  })

  it('drawer 呼叫 clearAlerts() 後，連結還在就把警告補回來', async () => {
    const { api, wrapper } = setup()
    api.onLocalLinksChange(['localhost:3000'])
    await nextTick()
    clearAlerts()
    await nextTick()
    expect(alerts.value).toHaveLength(1)
    expect(alerts.value[0].message).toContain('localhost:3000')
    wrapper.unmount()
  })

  it('drawer 關著時不顯示（警告區是全域共用的），打開再出現', async () => {
    const { api, visible, wrapper } = setup(false)
    api.onLocalLinksChange(['C:\\a.docx'])
    await nextTick()
    expect(alerts.value).toHaveLength(0)
    expect(api.hasLocalLinks.value).toBe(true)

    visible.value = true
    await nextTick()
    expect(alerts.value).toHaveLength(1)
    wrapper.unmount()
  })

  it('卸載時收掉警告', async () => {
    const { api, wrapper } = setup()
    api.onLocalLinksChange(['C:\\a.docx'])
    await nextTick()
    wrapper.unmount()
    expect(alerts.value).toHaveLength(0)
  })

  it('超過 3 個連結只列前 3 個', () => {
    expect(buildLocalLinkMessage(['a', 'b', 'c', 'd'])).toContain('a、b、c 等 4 個')
  })
})
