import { describe, it, expect } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import MdEditorWrapper from '../MdEditorWrapper.vue'

async function mountEditor(modelValue = '') {
  const wrapper = mount(MdEditorWrapper, { props: { modelValue }, attachTo: document.body })
  await flushPromises()
  // CodeMirror 由 md-editor-v3 非同步建立，等它出現
  for (let i = 0; i < 50 && !wrapper.find('.cm-content').exists(); i++) {
    await new Promise(r => setTimeout(r, 20))
  }
  const view = (wrapper.vm as any).$?.setupState?.mdEditorRef?.getEditorView?.()
  return { wrapper, view }
}

const selectedText = (view: any) => {
  const { from, to } = view.state.selection.main
  return view.state.sliceDoc(from, to)
}

describe('MdEditorWrapper 插入連結', () => {
  it('沒選字時插入 [連結文字](連結網址)，並選取「連結文字」', async () => {
    const { wrapper, view } = await mountEditor('看這裡：')
    expect(view).toBeTruthy()
    view.dispatch({ selection: { anchor: 4 } })

    await wrapper.find('button[title="插入連結"]').trigger('click')

    expect(view.state.doc.toString()).toBe('看這裡：[連結文字](連結網址)')
    expect(selectedText(view)).toBe('連結文字')
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual(['看這裡：[連結文字](連結網址)'])
    wrapper.unmount()
  })

  it('有選字時把選的字當連結文字，並選取「連結網址」', async () => {
    const { wrapper, view } = await mountEditor('參考資料')
    view.dispatch({ selection: { anchor: 0, head: 4 } })

    await wrapper.find('button[title="插入連結"]').trigger('click')

    expect(view.state.doc.toString()).toBe('[參考資料](連結網址)')
    expect(selectedText(view)).toBe('連結網址')
    wrapper.unmount()
  })

  it('Ctrl+L 也插入提示版，而不是空的 []()', async () => {
    const { wrapper, view } = await mountEditor('')
    await wrapper.find('.cm-content').trigger('keydown', { key: 'l', ctrlKey: true })

    expect(view.state.doc.toString()).toBe('[連結文字](連結網址)')
    wrapper.unmount()
  })
})
