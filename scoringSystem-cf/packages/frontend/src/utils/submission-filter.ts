/**
 * 專案詳情頁「查看報告」的成果過濾器：純函式，不碰畫面。
 *
 * 判斷全在前端做：每個階段的成果（參與者、共識狀態、內容）在載入時已經整包拿到了，
 * 見 composables/useStageContentManagement.ts 的 processSubmissionsToGroups。
 */
import type { Group, ParticipationProposal, UserGroupRecord } from '@repo/shared'

/** 過濾條件。全部留空 = 不過濾 */
export interface SubmissionFilterCriteria {
  /** 參與者 email；選多個時，任一人有參與就符合 */
  participants: string[]
  /** 只看還沒達成共識（狀態不是 approved）的成果 */
  noConsensusOnly: boolean
  /** 只看「參與者人數 ≠ 該組目前組員數」的成果 */
  memberMismatchOnly: boolean
  /** 成果內容關鍵字（搜原始 markdown，所以網址也搜得到），不分大小寫 */
  keyword: string
}

/** 過濾器實際用到的成果欄位 */
export type FilterableGroup = Pick<Group, 'groupId' | 'submissionId' | 'status' | 'reportContent'> & {
  participationProposal?: ParticipationProposal | string
}

/**
 * 建立空的過濾條件
 *
 * @returns 全部留空的條件
 * @example
 * const criteria = reactive(createEmptyCriteria())
 */
export function createEmptyCriteria(): SubmissionFilterCriteria {
  return { participants: [], noConsensusOnly: false, memberMismatchOnly: false, keyword: '' }
}

/**
 * 目前啟用了幾個過濾條件（給「清除過濾條件」的 badge 用）
 *
 * @param criteria - 過濾條件
 * @returns 啟用的條件數，0 = 沒有過濾
 * @example
 * countActiveCriteria({ participants: ['a@x'], noConsensusOnly: true, memberMismatchOnly: false, keyword: '' }) // 2
 */
export function countActiveCriteria(criteria: SubmissionFilterCriteria): number {
  let n = 0
  if (criteria.participants.length > 0) n++
  if (criteria.noConsensusOnly) n++
  if (criteria.memberMismatchOnly) n++
  if (criteria.keyword.trim() !== '') n++
  return n
}

/**
 * 從成果的 participationProposal 取出參與者 email
 *
 * 有人比例 > 0 時，只算比例 > 0 的人；全部是 0 或 null 時（學生看別組，
 * 後端會把比例遮成 0，見 backend/src/handlers/projects/list.ts）改算全部列出的人。
 * 這跟成果卡頭像的判斷一致（components/StageGroupSubmissions.vue getGroupMembersForAvatar）。
 *
 * @param group - 成果
 * @returns 參與者 email 陣列
 * @example
 * getParticipantEmails({ groupId: 'g', participationProposal: { 'a@x': 60, 'b@x': 40, 'c@x': 0 } }) // ['a@x', 'b@x']
 */
export function getParticipantEmails(group: FilterableGroup): string[] {
  let proposal: ParticipationProposal = {}
  const raw = group.participationProposal
  if (typeof raw === 'string') {
    try {
      proposal = JSON.parse(raw) as ParticipationProposal
    } catch {
      return []
    }
  } else if (raw) {
    proposal = raw
  }
  const emails = Object.keys(proposal)
  const positive = emails.filter((e) => Number(proposal[e]) > 0)
  return positive.length > 0 ? positive : emails
}

/**
 * 該組目前的組員數（isActive 的 usergroups 筆數）
 *
 * 注意：這是「現在」的組員數。學生中途換組的話，舊階段的成果會跟現在的人數對不起來。
 *
 * @param groupId - 組別 ID
 * @param userGroups - 專案的 usergroups
 * @returns 組員數
 * @example
 * countGroupMembers('grp_1', projectData.userGroups)
 */
export function countGroupMembers(groupId: string, userGroups: UserGroupRecord[]): number {
  return userGroups.filter((ug) => ug.groupId === groupId && ug.isActive).length
}

/**
 * 依條件過濾成果
 *
 * 沒有啟用任何條件時原樣回傳；有啟用時，還沒繳交（沒有 submissionId）的組一律排除。
 *
 * @param groups - 階段的成果列表（stage.groups）
 * @param criteria - 過濾條件
 * @param userGroups - 專案的 usergroups，用來算組員數
 * @returns 符合條件的成果
 * @example
 * const visible = filterSubmissionGroups(stage.groups, criteria, projectData.userGroups)
 */
export function filterSubmissionGroups<T extends FilterableGroup>(
  groups: T[],
  criteria: SubmissionFilterCriteria,
  userGroups: UserGroupRecord[]
): T[] {
  if (countActiveCriteria(criteria) === 0) return groups

  const keyword = criteria.keyword.trim().toLowerCase()
  const wanted = new Set(criteria.participants)

  return groups.filter((group) => {
    if (!group.submissionId) return false

    if (criteria.noConsensusOnly && group.status === 'approved') return false

    const participants = getParticipantEmails(group)

    if (wanted.size > 0 && !participants.some((e) => wanted.has(e))) return false

    if (criteria.memberMismatchOnly &&
        participants.length === countGroupMembers(group.groupId, userGroups)) return false

    if (keyword && !(group.reportContent || '').toLowerCase().includes(keyword)) return false

    return true
  })
}
