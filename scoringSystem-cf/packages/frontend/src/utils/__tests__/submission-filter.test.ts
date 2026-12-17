import { describe, it, expect } from 'vitest'
import type { UserGroupRecord } from '@repo/shared'
import {
  createEmptyCriteria,
  countActiveCriteria,
  getParticipantEmails,
  filterSubmissionGroups,
  type FilterableGroup
} from '../submission-filter'

const userGroups: UserGroupRecord[] = [
  { groupId: 'g1', userEmail: 'a@x', isActive: 1 },
  { groupId: 'g1', userEmail: 'b@x', isActive: 1 },
  { groupId: 'g1', userEmail: 'old@x', isActive: 0 },
  { groupId: 'g2', userEmail: 'c@x', isActive: 1 },
  { groupId: 'g2', userEmail: 'd@x', isActive: 1 },
  { groupId: 'g2', userEmail: 'e@x', isActive: 1 }
]

const groups: FilterableGroup[] = [
  // g1：2 人都有參與、已核准、內容有 GitHub Pages
  { groupId: 'g1', submissionId: 's1', status: 'approved', reportContent: 'https://a.github.io/', participationProposal: { 'a@x': 50, 'b@x': 50 } },
  // g2：3 人組只有 2 人參與（e 是 0%）、未核准、內容是 127.0.0.1
  { groupId: 'g2', submissionId: 's2', reportContent: 'http://127.0.0.1:8000/map.html', participationProposal: JSON.stringify({ 'c@x': 70, 'd@x': 30, 'e@x': 0 }) },
  // g3：沒交
  { groupId: 'g3' }
]

const ids = (list: FilterableGroup[]) => list.map((g) => g.groupId)

describe('submission-filter', () => {
  it('沒有條件時原樣回傳（包括沒交的組）', () => {
    expect(filterSubmissionGroups(groups, createEmptyCriteria(), userGroups)).toBe(groups)
    expect(countActiveCriteria(createEmptyCriteria())).toBe(0)
  })

  it('參與者：比例 > 0 才算，字串 JSON 也能解析', () => {
    expect(getParticipantEmails(groups[1])).toEqual(['c@x', 'd@x'])
  })

  it('參與者：比例全被遮成 0 時（學生看別組）改算全部列出的人', () => {
    expect(getParticipantEmails({ groupId: 'g', participationProposal: { 'a@x': 0, 'b@x': 0 } })).toEqual(['a@x', 'b@x'])
  })

  it('依參與者過濾，選多人時任一人符合即可', () => {
    const c = { ...createEmptyCriteria(), participants: ['e@x'] }
    expect(ids(filterSubmissionGroups(groups, c, userGroups))).toEqual([])
    c.participants = ['b@x', 'd@x']
    expect(ids(filterSubmissionGroups(groups, c, userGroups))).toEqual(['g1', 'g2'])
  })

  it('只看無共識', () => {
    const c = { ...createEmptyCriteria(), noConsensusOnly: true }
    expect(ids(filterSubmissionGroups(groups, c, userGroups))).toEqual(['g2'])
  })

  it('參與者 ≠ 組員數：不算已離組（isActive=0）的人', () => {
    const c = { ...createEmptyCriteria(), memberMismatchOnly: true }
    expect(ids(filterSubmissionGroups(groups, c, userGroups))).toEqual(['g2'])
  })

  it('內容關鍵字不分大小寫，可搜網址', () => {
    const c = { ...createEmptyCriteria(), keyword: '  127.0.0.1 ' }
    expect(ids(filterSubmissionGroups(groups, c, userGroups))).toEqual(['g2'])
    c.keyword = 'GITHUB.IO'
    expect(ids(filterSubmissionGroups(groups, c, userGroups))).toEqual(['g1'])
  })

  it('多個條件同時成立才顯示', () => {
    const c = { ...createEmptyCriteria(), noConsensusOnly: true, keyword: 'github' }
    expect(filterSubmissionGroups(groups, c, userGroups)).toEqual([])
    expect(countActiveCriteria(c)).toBe(2)
  })
})
