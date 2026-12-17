<template>
  <AdminFilterToolbar
    class="stage-submission-filter"
    :active-filter-count="activeCount"
    :show-export="false"
    :collapsible="false"
    :show-stats="true"
    filters-layout="row"
    @reset-filters="reset"
  >
    <template #filters-core>
      <div class="filter-item">
        <span class="filter-label">參與者：</span>
        <el-select
          v-model="criteria.participants"
          multiple
          filterable
          clearable
          collapse-tags
          collapse-tags-tooltip
          placeholder="輸入姓名或 email"
          style="width: 260px;"
        >
          <el-option
            v-for="opt in participantOptions"
            :key="opt.value"
            :label="opt.label"
            :value="opt.value"
          />
        </el-select>
      </div>

      <div class="filter-item">
        <span class="filter-label">成果內容：</span>
        <el-input
          v-model="criteria.keyword"
          placeholder="關鍵字或網址，例如 127.0.0.1"
          clearable
          style="width: 260px;"
        >
          <template #prefix>
            <i class="fas fa-search"></i>
          </template>
        </el-input>
      </div>

      <div class="filter-item">
        <el-checkbox v-model="criteria.noConsensusOnly">只看無共識成果</el-checkbox>
      </div>

      <div class="filter-item">
        <el-tooltip
          content="組員數是「現在」的分組人數；學生中途換組的話，舊階段的成果也會被列出來"
          placement="top"
        >
          <el-checkbox v-model="criteria.memberMismatchOnly">只看參與者 ≠ 組員數</el-checkbox>
        </el-tooltip>
      </div>
    </template>

    <template #stats>
      <span class="filter-result">
        <i class="fas fa-filter"></i>
        <template v-if="activeCount > 0">符合 {{ matchedCount }} / 共 {{ submittedCount }} 份成果</template>
        <template v-else>共 {{ submittedCount }} 份成果，尚未設定條件</template>
      </span>
    </template>
  </AdminFilterToolbar>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import AdminFilterToolbar from '@/components/admin/shared/AdminFilterToolbar.vue'
import {
  countActiveCriteria,
  createEmptyCriteria,
  type SubmissionFilterCriteria
} from '@/utils/submission-filter'

/**
 * StageSubmissionFilter - 專案詳情頁單一階段的成果過濾面板
 *
 * 只負責顯示與編輯條件；實際過濾在 utils/submission-filter.ts，
 * 由 ProjectDetail 算好結果數再傳進來。
 */
export interface Props {
  /** 參與者下拉選項（value = email） */
  participantOptions: Array<{ value: string; label: string }>
  /** 這個階段已繳交的成果數 */
  submittedCount: number
  /** 符合條件的成果數 */
  matchedCount: number
}

defineProps<Props>()

const criteria = defineModel<SubmissionFilterCriteria>({ required: true })

const activeCount = computed(() => countActiveCriteria(criteria.value))

function reset() {
  Object.assign(criteria.value, createEmptyCriteria())
}
</script>

<style scoped lang="scss">
.stage-submission-filter {
  margin: 8px 0 12px;
}

.filter-result {
  font-size: 13px;
  color: var(--el-text-color-regular);

  i {
    margin-right: 4px;
  }
}
</style>
