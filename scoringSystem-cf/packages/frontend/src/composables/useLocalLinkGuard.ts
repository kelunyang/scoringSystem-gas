/**
 * useLocalLinkGuard - 擋住「只有自己電腦打得開」的連結
 *
 * 搭配 MdEditorWrapper / MarkdownEditor 的 `local-links-change` 事件使用：
 * 編輯器內容出現 C:\...、/storage/emulated/0/...、localhost 這類連結時，
 * 在 DrawerAlertZone 顯示警告，並提供 hasLocalLinks 讓 drawer 關掉送出按鈕。
 * 偵測規則見 @repo/shared 的 findLocalLinks。
 *
 * @example
 * ```vue
 * <MdEditorWrapper v-model="content" @local-links-change="onLocalLinksChange" />
 * <el-button :disabled="!canSubmit || hasLocalLinks">送出</el-button>
 *
 * const { hasLocalLinks, onLocalLinksChange } = useLocalLinkGuard(() => props.visible)
 * ```
 */

import { ref, computed, watch, onBeforeUnmount } from 'vue'
import { useDrawerAlerts } from './useDrawerAlerts'

/** 警告裡最多列出幾個連結，其餘用「等 N 個」帶過 */
const MAX_LISTED = 3

/**
 * 組出警告內文。
 * @param links - 找到的本機連結
 * @returns 警告訊息
 * @example buildLocalLinkMessage(['C:\\a.docx']) // '...有問題的連結：C:\\a.docx'
 */
export function buildLocalLinkMessage(links: string[]): string {
  const listed = links.slice(0, MAX_LISTED).join('、')
  const more = links.length > MAX_LISTED ? ` 等 ${links.length} 個` : ''
  return (
    '別人點了會打不開。請改成大家都能開的網址，例如雲端硬碟的「分享連結」。' +
    '如果只是要說明路徑，請用 ` 把它包起來。' +
    `有問題的連結：${listed}${more}`
  )
}

/**
 * @param isActive - drawer 是否開著。關著時不顯示警告（DrawerAlertZone 是全域共用的，
 *   不收起來會跑到別的 drawer 去）。省略則視為一直開著。
 * @returns localLinks 目前找到的連結、hasLocalLinks 是否該擋送出、onLocalLinksChange 事件處理器
 */
export function useLocalLinkGuard(isActive?: () => boolean) {
  const { alerts, addAlert, removeAlert } = useDrawerAlerts()
  const localLinks = ref<string[]>([])
  const hasLocalLinks = computed(() => localLinks.value.length > 0)
  let alertId: string | null = null

  const currentAlert = () =>
    alertId ? alerts.value.find(a => a.id === alertId) : undefined

  function hideAlert() {
    if (currentAlert()) removeAlert(alertId!)
    alertId = null
  }

  function syncAlert() {
    const active = isActive ? isActive() : true
    if (!hasLocalLinks.value || !active) {
      hideAlert()
      return
    }
    const message = buildLocalLinkMessage(localLinks.value)
    if (currentAlert()?.message === message) return
    hideAlert()
    alertId = addAlert({
      type: 'warning',
      title: '這個連結只有你自己的電腦打得開',
      message,
      closable: false
    })
  }

  // 監看 alerts 數量：drawer 開關時常會 clearAlerts()，連結還沒改掉的話要把警告補回來
  watch(
    [localLinks, () => alerts.value.length, () => (isActive ? isActive() : true)],
    syncAlert
  )

  onBeforeUnmount(hideAlert)

  return {
    /** 目前內容裡找到的本機連結 */
    localLinks,
    /** 有本機連結時為 true，用來關掉送出按鈕 */
    hasLocalLinks,
    /** 綁到編輯器的 @local-links-change */
    onLocalLinksChange: (links: string[]) => {
      localLinks.value = links
    }
  }
}
