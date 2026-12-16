/**
 * Unit tests for findLocalLinks
 */

import { describe, test, expect } from 'vitest';
import { findLocalLinks } from '../local-link';

describe('findLocalLinks 抓得到別人打不開的連結', () => {
  test.each([
    ['Windows 反斜線（Markdown 連結）', '[報告](C:\\Users\\me\\a.docx)', ['C:\\Users\\me\\a.docx']],
    ['Windows 斜線＋中文檔名＋全形逗號', '看 D:/作業/報告.pdf，謝謝', ['D:/作業/報告.pdf']],
    ['file:// 只算一個，不重複算成磁碟路徑', '[a](file:///C:/Users/me/a.html)', ['file:///C:/Users/me/a.html']],
    ['網路芳鄰', '檔案在 \\\\SERVER\\share\\a.docx', ['\\\\SERVER\\share\\a.docx']],
    ['Mac 家目錄', '/Users/amy/Desktop/a.key', ['/Users/amy/Desktop/a.key']],
    ['Linux 家目錄', '路徑是/home/u/a.txt。', ['/home/u/a.txt']],
    ['波浪號家目錄', '放在 ~/Documents/a.md', ['~/Documents/a.md']],
    ['Android 下載資料夾', '/storage/emulated/0/Download/報告.pdf', ['/storage/emulated/0/Download/報告.pdf']],
    ['Android content://', 'content://com.android.providers.downloads.documents/document/1', ['content://com.android.providers.downloads.documents/document/1']],
    ['iPhone 檔案 App', 'file:///private/var/mobile/Containers/a.pdf', ['file:///private/var/mobile/Containers/a.pdf']],
    ['iPhone 無 file://', '/var/mobile/Containers/a.pdf', ['/var/mobile/Containers/a.pdf']],
    ['瀏覽器暫存 blob', '<blob:https://drive.google.com/abc-123>', ['blob:https://drive.google.com/abc-123']],
    ['localhost 有協定', '[demo](http://localhost:5173/x)', ['http://localhost:5173/x']],
    ['localhost 有埠號', '開 localhost:3000 看', ['localhost:3000']],
    ['127.0.0.1', 'http://127.0.0.1/a', ['http://127.0.0.1/a']],
    ['https://localhost 結尾', 'https://localhost', ['https://localhost']],
    ['句尾英文句點不算進去', 'see C:\\a\\b.txt.', ['C:\\a\\b.txt']],
    ['多個、重複的只列一次', 'C:\\a.txt 和 C:\\a.txt 還有 /Users/b', ['C:\\a.txt', '/Users/b']],
  ])('%s', (_name, input, expected) => {
    expect(findLocalLinks(input)).toEqual(expected);
  });
});

describe('findLocalLinks 不誤判', () => {
  test.each([
    ['一般網址', '[作業](https://example.com/home/user/a.pdf)'],
    ['雲端分享連結', 'https://drive.google.com/file/d/abc/view?usp=sharing'],
    ['網址裡的 ~/', 'https://example.com/~/a'],
    ['只是提到 localhost', '在 localhost 上測試'],
    ['網域名稱開頭是 localhost', 'http://localhost.example.com/a'],
    ['網域名稱包含 localhost', 'mylocalhost:3000'],
    ['校內 IP 刻意不擋', 'http://192.168.1.10/a'],
    ['時間', '10:30/11:00 上課'],
    ['行內程式碼', '安裝在 `C:\\Python312` 底下'],
    ['程式碼區塊', '```\ncd /home/user\nC:\\a.txt\n```\n'],
    ['波浪號程式碼區塊', '~~~bash\nls ~/Documents\n~~~'],
    ['空字串', ''],
  ])('%s', (_name, input) => {
    expect(findLocalLinks(input)).toEqual([]);
  });

  test('程式碼區塊外面的路徑還是會抓', () => {
    expect(findLocalLinks('```\nC:\\ok\n```\n請看 D:\\bad.txt')).toEqual(['D:\\bad.txt']);
  });
});
