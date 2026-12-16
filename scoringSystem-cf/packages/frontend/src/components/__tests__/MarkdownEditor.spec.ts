import { describe, it, expect } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import MarkdownEditor from '../MarkdownEditor.vue'

// 公告、專案、階段三個管理畫面用的是這一層；忘了轉送事件，那三個畫面就不會擋
describe('MarkdownEditor', () => {
  it('把本機連結檢查結果轉送出去', async () => {
    const wrapper = mount(MarkdownEditor, { props: { modelValue: '看 localhost:3000' } })
    await flushPromises()
    expect(wrapper.emitted('local-links-change')?.[0]).toEqual([['localhost:3000']])
    wrapper.unmount()
  })
})
