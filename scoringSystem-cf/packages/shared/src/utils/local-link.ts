/**
 * @fileoverview 偵測「只有自己電腦打得開」的連結
 *
 * 學生常把本機檔案路徑（C:\Users\...、手機的 /storage/emulated/0/...）
 * 或 localhost 網址貼進成果、評論，自己點得開，老師和同學點了都失敗。
 * 這裡只抓「一定錯」的類型，校內 IP（192.168.x.x 等）刻意不抓：
 * 在學校可能真的打得開，硬擋會誤傷。
 *
 * 不使用 regex lookbehind：iOS Safari 16.4 以前不支援，
 * 寫了會讓整個模組載入失敗、編輯器直接壞掉。
 */

/** 路徑在這些字元處結束：空白、Markdown 括號、引號、全形標點 */
const STOP = `\\s()<>\\[\\]"'\`，。、；！？「」『』（）【】`
const BODY = `[^${STOP}]*`

/**
 * 每條規則的第 1 個 group 是前置邊界（不算進結果），第 2 個 group 是連結本身。
 * 前置邊界用來避免把正常網址的一部分誤判成本機路徑，
 * 例如 https://x.com/home/a 裡的 /home/ 前面是字母，不會被當成 Linux 家目錄。
 */
const LOCAL_LINK_PATTERNS: RegExp[] = [
  // file:///C:/...、content://（Android 分享）、blob:https://...（瀏覽器暫存）
  new RegExp(`(^|[^A-Za-z0-9+.\\-])((?:file|content|blob):${BODY})`, 'gi'),
  // http://localhost:5173、localhost:3000/x、127.0.0.1、0.0.0.0
  // 單獨的 "localhost" 一字不算，避免文章在討論 localhost 時被擋
  new RegExp(
    `(^|[^A-Za-z0-9.\\-])((?:https?:\\/\\/(?:localhost|127(?:\\.\\d{1,3}){3}|0\\.0\\.0\\.0)(?![A-Za-z0-9.\\-])` +
      `|(?:localhost|127(?:\\.\\d{1,3}){3}|0\\.0\\.0\\.0)(?=[:/]))${BODY})`,
    'gi'
  ),
  // Windows 磁碟路徑：C:\...、D:/...
  new RegExp(`(^|[^A-Za-z0-9])([A-Za-z]:[\\\\/]${BODY})`, 'g'),
  // 網路芳鄰：\\電腦\分享資料夾
  new RegExp(`(^|[^\\\\])(\\\\\\\\[^${STOP}\\\\]+\\\\${BODY})`, 'g'),
  // Mac / Linux / 手機本機路徑
  new RegExp(
    `(^|[^A-Za-z0-9_.\\-/:~])((?:\\/(?:Users|home|storage|sdcard|private\\/var|var\\/mobile|data\\/user)\\/|~\\/)${BODY})`,
    'g'
  ),
]

/**
 * 把程式碼區塊和行內程式碼換成空白：寫在程式碼裡的路徑是在「說明」，不是給人點的連結。
 * 用空白而不是直接刪掉，避免前後文字黏在一起湊出假的路徑。
 */
function stripCode(markdown: string): string {
  const blank = (s: string) => s.replace(/[^\n]/g, ' ')
  return markdown
    // 區塊沒關閉就遮到全文結尾。注意 m 旗標下 $ 是「行尾」，全文結尾要用 (?![\s\S])
    .replace(/^[ \t]*(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:\n[ \t]*\1[ \t]*(?=\n|$)|(?![\s\S]))/gm, blank)
    .replace(/(`+)[^`\n][\s\S]*?\1/g, blank)
}

/**
 * 找出 Markdown 內容裡別人打不開的本機連結或路徑。
 *
 * @param markdown - 編輯器內容
 * @returns 找到的連結，依出現順序、去重；沒有就是空陣列
 * @example
 * findLocalLinks('[報告](C:\\Users\\me\\a.docx)') // ['C:\\Users\\me\\a.docx']
 * findLocalLinks('`C:\\Python` 是安裝位置')       // []（在程式碼裡）
 */
export function findLocalLinks(markdown: string): string[] {
  if (!markdown) return []
  const text = stripCode(markdown)
  const hits: { index: number; link: string }[] = []

  for (const pattern of LOCAL_LINK_PATTERNS) {
    pattern.lastIndex = 0
    let m: RegExpExecArray | null
    while ((m = pattern.exec(text)) !== null) {
      const link = m[2].replace(/[.,;:!?]+$/, '')
      if (link) hits.push({ index: m.index + m[1].length, link })
    }
  }

  hits.sort((a, b) => a.index - b.index || b.link.length - a.link.length)
  const taken: { start: number; end: number }[] = []
  const result: string[] = []
  for (const { index, link } of hits) {
    // 同一段文字被兩條規則抓到時（例如 file:///C:/x 也符合磁碟路徑），只留最先開始、最長的那個
    if (taken.some(r => index >= r.start && index < r.end)) continue
    taken.push({ start: index, end: index + link.length })
    if (!result.includes(link)) result.push(link)
  }
  return result
}
