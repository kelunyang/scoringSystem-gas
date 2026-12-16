<template>
  <div v-if="visible" class="reply-comment-drawer" @click="handleClose">
    <div class="drawer-content" @click.stop>
      <!-- 標題欄 -->
      <div class="drawer-header">
        <div class="breadcrumb-section">
          <el-breadcrumb separator=">">
            <el-breadcrumb-item>
              <i :class="currentPageIcon"></i>
              {{ currentPageName }}
            </el-breadcrumb-item>
            <el-breadcrumb-item>
              <i class="fas fa-comment"></i>
              回覆評論
            </el-breadcrumb-item>
          </el-breadcrumb>
        </div>
        <button class="close-btn" @click="handleClose">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <path d="M18 6L6 18M6 6L18 18" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </button>
      </div>

      <!-- DrawerAlertZone - 統一的 Alert 區域 -->
      <DrawerAlertZone />

      <!-- 原評論顯示 -->
      <div v-if="originalComment" class="original-comment-section">
        <div class="section-label">回覆給：</div>
        <div class="original-comment-card">
          <div class="comment-author">{{ originalComment.authorName }}</div>
          <MdPreviewWrapper :content="originalComment.content || ''" class="comment-content" />
          <div class="comment-meta">
            <span v-for="group in originalComment.mentionedGroups" :key="group" class="mentioned-tag">
              @{{ group }}
            </span>
          </div>
        </div>
      </div>

      <!-- Markdown 編輯區 -->
      <div class="editor-section">
        <div class="section-label">您的回覆</div>
        <MdEditorWrapper
          v-model="content"
          placeholder="輸入您的回覆..."
          @local-links-change="onLocalLinksChange"
        />
      </div>

      <!-- 操作按鈕 -->
      <div class="drawer-actions">
        <el-button type="primary" :disabled="!canSubmit" :loading="submitting" @click="submitReply">
          <i v-if="!submitting" class="fas fa-paper-plane"></i>
          {{ submitting ? '送出中...' : '送出' }}
        </el-button>
        <el-button type="warning" @click="clearContent">
          <i class="fas fa-eraser"></i> 清除重填
        </el-button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { ElMessage } from 'element-plus'
import DrawerAlertZone from './common/DrawerAlertZone.vue'
import MdEditorWrapper from './MdEditorWrapper.vue'
import { useDrawerAlerts } from '@/composables/useDrawerAlerts'
import { useLocalLinkGuard } from '@/composables/useLocalLinkGuard'
import { rpcClient } from '@/utils/rpc-client'
import { apiErrorMessage, errorOf } from '@/utils/api-types'
import { useDrawerBreadcrumb } from '@/composables/useDrawerBreadcrumb'
import type { ReplyCommentTarget } from '@/composables/useModalManager'
import MdPreviewWrapper from '@/components/MdPreviewWrapper.vue'

import { getErrorMessage } from '@/utils/errorHandler'
// Drawer Breadcrumb
const { currentPageName, currentPageIcon } = useDrawerBreadcrumb()

// Props
export interface Props {
  visible: boolean
  originalComment: ReplyCommentTarget | null
  projectId: string
  stageId: string
}

const props = withDefaults(defineProps<Props>(), {
  originalComment: null
})

// Emits
const emit = defineEmits<{
  'update:visible': [value: boolean]
  'reply-submitted': [data: { success: boolean }]
}>()

// DrawerAlerts composable
const { warning, clearAlerts } = useDrawerAlerts()

// 內容有本機連結（C:\...、localhost 等）時顯示警告並擋住送出
const { hasLocalLinks, onLocalLinksChange } = useLocalLinkGuard(() => props.visible)

// Refs
const content = ref('')
const submitting = ref(false)

// Computed
const canSubmit = computed(() => {
  return content.value.trim().length > 0 && !submitting.value && !hasLocalLinks.value
})

// Watch - visible
watch(() => props.visible, (newVal) => {
  if (newVal) {
    // Drawer opened
    content.value = ''
    submitting.value = false
    clearAlerts()
  } else {
    // Drawer closed
    clearAlerts()
  }
})

// Methods
function handleClose() {
  if (!submitting.value) {
    emit('update:visible', false)
  }
}

function clearContent() {
  content.value = ''
  clearAlerts()
}

async function submitReply() {
  if (!canSubmit.value) return

  // Validate content
  if (content.value.trim().length === 0) {
    warning('請輸入回覆內容', '驗證提示')
    return
  }

  try {
    submitting.value = true

    const httpResponse = await rpcClient.api.comments.create.$post({
      json: {
        projectId: props.projectId,
        commentData: {
          stageId: props.stageId,
          content: content.value.trim(),
          parentCommentId: props.originalComment?.commentId ?? ''
        }
      }
    })
    const response = await httpResponse.json()

    if (response.success) {
      emit('reply-submitted', { success: true })
      ElMessage.success('回覆提交成功')

      // 延遲關閉drawer，確保父組件有時間處理
      setTimeout(() => {
        handleClose()
      }, 100)
    } else {
      emit('reply-submitted', { success: false })
      throw new Error(apiErrorMessage(errorOf(response)) || '回覆失敗')
    }
  } catch (error) {
    console.error('提交回覆失敗:', error)
    ElMessage.error(`回覆失敗: ${getErrorMessage(error)}`)
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.reply-comment-drawer {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  z-index: 1000;
  animation: fadeIn 0.3s ease-out;
}

.drawer-content {
  background: white;
  width: 100%;
  height: 100%;
  border-radius: 0;
  overflow-y: auto;
  animation: slideUp 0.4s ease-out;
  display: flex;
  flex-direction: column;
}

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes slideUp {
  from {
    transform: translateY(100%);
    opacity: 0;
  }
  to {
    transform: translateY(0);
    opacity: 1;
  }
}

.drawer-header {
  background: #2c3e50;
  color: white;
  padding: 20px 25px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-shrink: 0;
}

.breadcrumb-section {
  flex: 1;
}

.breadcrumb-section :deep(.el-breadcrumb__inner) {
  color: white;
}

.breadcrumb-section :deep(.el-breadcrumb__separator) {
  color: rgba(255, 255, 255, 0.7);
}

.close-btn {
  background: none;
  border: none;
  color: white;
  cursor: pointer;
  padding: 4px;
  border-radius: 4px;
  transition: background-color 0.2s;
}

.close-btn:hover {
  background: rgba(255, 255, 255, 0.1);
}

/* 原評論區域 */
.original-comment-section {
  padding: 20px 25px;
  background: #f8f9fa;
  border-bottom: 1px solid #e1e8ed;
}

.section-label {
  font-size: 14px;
  font-weight: 600;
  color: #666;
  margin-bottom: 12px;
}

.original-comment-card {
  background: white;
  padding: 15px;
  border-radius: 8px;
  border: 1px solid #e1e8ed;
}

.comment-author {
  font-weight: 600;
  color: #2c3e50;
  margin-bottom: 8px;
}

.comment-content {
  color: #333;
  line-height: 1.5;
  margin-bottom: 10px;
}

/* Markdown 渲染樣式 */
.comment-content :deep(h1),
.comment-content :deep(h2),
.comment-content :deep(h3) {
  margin: 12px 0 8px 0;
  color: #2c3e50;
}

.comment-content :deep(h1) {
  font-size: 18px;
  border-bottom: 2px solid #e1e8ed;
  padding-bottom: 4px;
}

.comment-content :deep(h2) {
  font-size: 16px;
  border-bottom: 1px solid #e1e8ed;
  padding-bottom: 3px;
}

.comment-content :deep(h3) {
  font-size: 15px;
}

.comment-content :deep(strong) {
  font-weight: 600;
}

.comment-content :deep(em) {
  font-style: italic;
}

.comment-content :deep(a) {
  color: #007bff;
  text-decoration: none;
}

.comment-content :deep(a:hover) {
  text-decoration: underline;
}

.comment-meta {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.mentioned-tag {
  background: #e3f2fd;
  color: #1976d2;
  padding: 2px 8px;
  border-radius: 12px;
  font-size: 12px;
  font-weight: 500;
}

/* 編輯器區域 */
.editor-section {
  flex: 1;
  padding: 20px 25px;
  display: flex;
  flex-direction: column;
}

.editor-toolbar {
  display: flex;
  gap: 4px;
  padding: 10px;
  background: #f5f5f5;
  border: 1px solid #e1e8ed;
  border-bottom: none;
  border-radius: 4px 4px 0 0;
  flex-wrap: wrap;
}

.tool-btn {
  padding: 6px 12px;
  background: white;
  border: 1px solid #ddd;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
  color: #333;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 36px;
  height: 32px;
}

.tool-btn:hover {
  background: #e8e8e8;
  border-color: #999;
}

.tool-btn b, .tool-btn i {
  font-size: 14px;
}

.toolbar-divider {
  width: 1px;
  height: 24px;
  background: #ddd;
  margin: 0 8px;
}

.preview-btn.active {
  background: #007bff !important;
  color: white !important;
}

.editor-content {
  position: relative;
  flex: 1;
}

.editor-container {
  position: relative;
  flex: 1;
}

.markdown-editor {
  width: 100%;
  height: 100%;
  min-height: 300px;
  padding: 15px;
  border: 1px solid #e1e8ed;
  border-radius: 0 0 4px 4px;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, monospace;
  font-size: 14px;
  line-height: 1.6;
  resize: none;
  outline: none;
}

.markdown-editor:focus {
  border-color: #409EFF;
}

.markdown-preview {
  min-height: 300px;
  border: 1px solid #e1e8ed;
  border-radius: 0 0 4px 4px;
  background: white;
}

.preview-content {
  padding: 15px;
  line-height: 1.6;
  color: #2c3e50;
}

.preview-content h1,
.preview-content h2,
.preview-content h3 {
  margin: 16px 0 8px 0;
  color: #2c3e50;
}

.preview-content h1 {
  font-size: 24px;
  border-bottom: 2px solid #e1e8ed;
  padding-bottom: 8px;
}

.preview-content h2 {
  font-size: 20px;
  border-bottom: 1px solid #e1e8ed;
  padding-bottom: 6px;
}

.preview-content h3 {
  font-size: 16px;
}

.preview-content strong {
  font-weight: 600;
}

.preview-content a {
  color: #007bff;
  text-decoration: none;
}

.preview-content a:hover {
  text-decoration: underline;
}


/* drawer-actions 樣式由 drawer-unified.scss 統一管理 */

.btn {
  padding: 12px 24px;
  border: none;
  border-radius: 6px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s;
  min-width: 100px;
}

.btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-primary {
  background: #409EFF;
  color: white;
}

.btn-primary:hover:not(:disabled) {
  background: #66b1ff;
}

.btn-secondary {
  background: #909399;
  color: white;
}

.btn-secondary:hover:not(:disabled) {
  background: #a6a9ad;
}

@media (max-width: 768px) {
  .editor-section {
    padding: 15px;
  }

  .drawer-actions {
    flex-direction: column;
    padding: 15px;
  }

  .btn {
    width: 100%;
  }
}
</style>
