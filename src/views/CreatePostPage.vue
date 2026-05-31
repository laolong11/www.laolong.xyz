<template>
  <div class="editor-page">
    <section class="profile-shell fade-up">
      <div class="panel profile-card">
        <div class="section-title">
          <h3>{{ editId ? '编辑帖子' : '发布帖子' }}</h3>
          <div class="profile-thread-actions">
            <el-button plain native-type="button" @click="openBackConfirm" round>返回</el-button>
            <el-button v-if="isPublishedEdit" type="primary" native-type="button" @click="submitPost('published')"
              :disabled="saving" round>{{ savePostLabel }}</el-button>
            <template v-else>
              <el-button plain native-type="button" @click="submitPost('draft')" :disabled="saving" round>{{
                saveDraftLabel }}</el-button>
              <el-button v-if="isDraftEdit || isNewPost" type="primary" native-type="button"
                @click="submitPost('published')" :disabled="saving" round>提交审核</el-button>
            </template>
          </div>
        </div>

        <div class="create-post-form">
          <label>
            <div class="editor-field__label">标题</div>
            <el-autocomplete v-model="title" :class="['form-control', { 'field-required-error': titleRequiredError }]" :fetch-suggestions="emptySuggestions"
              :trigger-on-focus="false" placeholder="请输入标题" :maxlength="titleLimit" @input="handleTitleInput"
              clearable />
            <div class="limit-hint" :class="{ 'limit-hint--danger': titleLimitReached }">
              {{ titleCount }}/{{ titleLimit }}
              <span v-if="titleLimitReached">已达上限</span>
            </div>
          </label>
          <label>
            <div class="editor-field__label">摘要</div>
            <el-input v-model="summary" type="textarea" class="form-control" :rows="3" placeholder="请输入摘要"
              :maxlength="summaryLimit" @input="handleSummaryInput" />
            <div class="limit-hint" :class="{ 'limit-hint--danger': summaryLimitReached }">
              {{ summaryCount }}/{{ summaryLimit }}
              <span v-if="summaryLimitReached">已达上限</span>
            </div>
          </label>
          <div class="create-post-form__row">
            <label>
              <div class="editor-field__label">版块</div>
              <div class="tag-picker">
                  <el-tag v-if="selectedBoard" closable :disable-transitions="false"
                    @close="removeBoardSelection()" size="medium">{{
                      selectedBoard.moduleTitle ?
                        selectedBoard.moduleTitle + ' · ' + selectedBoard.name : selectedBoard.name }}</el-tag>
                <div ref="boardSearchWrap" class="tag-picker__search-wrap">
                  <div class="tag-picker__input-row">
                    <el-input v-model="boardInput" :class="['form-control', 'tag-picker__input', { 'field-required-error': boardRequiredError }]" placeholder="搜索并选择一个 版块"
                      :disabled="boardLoading || !boards.length || Boolean(selectedBoard)" @focus="handleBoardFocus"
                      @blur="handleBoardBlur" @input="handleBoardInput" clearable
                      @keydown.enter.prevent="addBoardFromInput" />
                  </div>
                  <transition name="picker-fold">
                    <div v-if="showBoardSuggestions" class="tag-suggestions-panel" @mousedown.stop.prevent @click.stop>
                      <button v-for="board in filteredBoardSuggestions" :key="board.id" type="button"
                        class="tag-suggestion-item" @click.stop.prevent="selectBoardSuggestion(board)">{{
                          board.moduleTitle ?
                            board.moduleTitle + ' · ' + board.name : board.name }}</button>
                    </div>
                  </transition>
                </div>
                <div class="tag-picker__meta">
                  <span v-if="selectedBoard">已选 1/1</span>
                  <span v-else>已选 0/1</span>
                  <span v-if="boardNotice">{{ boardNotice }}</span>
                </div>
              </div>
              <div v-if="boardLoading" class="limit-hint">正在加载 版块...</div>
              <el-empty v-else-if="!boards.length" class="empty-state-card" description="暂无可选版块" :image-size="86" />
            </label>
            <label>
              <div class="editor-field__label">标签</div>
              <div class="tag-picker">

           
                  <el-tag v-for="tag in tags" :key="tag" closable :disable-transitions="false"
                    @close="removeTag(tag, $event)" size="medium">{{
                      tag }}</el-tag>
       


                <div ref="tagSearchWrap" class="tag-picker__search-wrap">
                  <div class="tag-picker__input-row">
                    <el-input clearable v-model="tagInput" class="form-control tag-picker__input" placeholder="搜索标签"
                      :disabled="tagLimitReached" @focus="handleTagFocus" @blur="handleTagBlur" @input="handleTagInput"
                      @keydown.enter.prevent="addTagFromInput" />
                  </div>
                  <transition name="picker-fold">
                    <div v-if="showSuggestions" class="tag-suggestions-panel" @mousedown.stop.prevent @click.stop>
                      <button v-for="tag in filteredSuggestions" :key="tag" type="button" class="tag-suggestion-item"
                        @click.stop.prevent="selectTagSuggestion(tag)">{{ tag }}</button>
                    </div>
                  </transition>
                </div>
                <div class="tag-picker__meta">
                  <span>{{ tagMetaText }}</span>
                  <span v-if="tagLimitReached">已达上限</span>
                  <span v-else-if="tagNotice">{{ tagNotice }}</span>
                </div>
              </div>
            </label>
          </div>

          <div class="editor-field">
            <div class="editor-field__label editor-field__label--with-count">
              <span>正文</span>
              <span class="limit-hint editor-field__count" :class="{ 'limit-hint--danger': contentLimitReached }">
                {{ contentTextCount }}/{{ contentLimit }}
                <span v-if="contentLimitReached">已达上限</span>
              </span>
            </div>
            <div class="editor-container">
              <div class="tiptap-toolbar" v-if="isEditorReady">
                <div class="tiptap-toolbar__group">
                  <el-select v-model="selectedBlockType" class="tiptap-block-select" @change="changeBlockType">
                    <el-option label="正文" value="paragraph" />
                    <el-option label="标题1" value="h1" />
                    <el-option label="标题2" value="h2" />
                    <el-option label="标题3" value="h3" />
                  </el-select>
                </div>
                <span class="tiptap-toolbar__divider" aria-hidden="true"></span>
                <div class="tiptap-toolbar__group">
                  <el-button plain native-type="button" :class="{ active: isEditorActive('bold') }"
                    @click="toggleBold"><i class="fa-solid fa-bold" aria-hidden="true"></i></el-button>
                  <el-button plain native-type="button" :class="{ active: isEditorActive('italic') }"
                    @click="toggleItalic"><i class="fa-solid fa-italic" aria-hidden="true"></i></el-button>
                  <el-button plain native-type="button" :class="{ active: isEditorActive('underline') }"
                    @click="toggleUnderline"><i class="fa-solid fa-underline" aria-hidden="true"></i></el-button>
                  <el-button plain native-type="button" :class="{ active: isEditorActive('strike') }"
                    @click="toggleStrike"><i class="fa-solid fa-strikethrough" aria-hidden="true"></i></el-button>
                </div>
                <span class="tiptap-toolbar__divider" aria-hidden="true"></span>
                <div class="tiptap-toolbar__group">
                  <el-button plain native-type="button" :class="{ active: isEditorActive('bulletList') }"
                    @click="toggleBulletList"><i class="fa-solid fa-list-ul" aria-hidden="true"></i></el-button>
                  <el-button plain native-type="button" :class="{ active: isEditorActive('orderedList') }"
                    @click="toggleOrderedList"><i class="fa-solid fa-list-ol" aria-hidden="true"></i></el-button>
                  <el-button plain native-type="button" :class="{ active: isEditorActive('blockquote') }"
                    @click="toggleBlockquote"><i class="fa-solid fa-quote-right" aria-hidden="true"></i></el-button>
                  <el-button plain native-type="button" :class="{ active: isEditorActive('codeBlock') }"
                    @click="toggleCodeBlock"><i class="fa-solid fa-code" aria-hidden="true"></i></el-button>
                  <el-button plain native-type="button" :class="{ active: isEditorActive('link') }"
                    @click="openLinkDialog"><i class="fa-solid fa-link" aria-hidden="true"></i></el-button>
                  <el-button plain native-type="button" @click="openImageUpload"><i class="fa-regular fa-image"
                      aria-hidden="true"></i></el-button>
                  <el-dropdown trigger="click" @command="handleTableCommand">
                    <el-button plain native-type="button" :class="{ active: isEditorActive('table') }">
                      <i class="fa-solid fa-table" aria-hidden="true"></i>
                      <i class="fa-solid fa-angle-down" aria-hidden="true"></i>
                    </el-button>
                    <template #dropdown>
                      <el-dropdown-menu>
                        <el-dropdown-item command="insert-default">插入3×3表格</el-dropdown-item>
                        <el-dropdown-item command="insert-custom">自定义行列</el-dropdown-item>
                        <el-dropdown-item command="toggle-header-row">切换表头行</el-dropdown-item>
                        <el-dropdown-item command="toggle-header-column">切换表头列</el-dropdown-item>
                        <el-dropdown-item command="add-row-before">上方加行</el-dropdown-item>
                        <el-dropdown-item command="add-row-after">下方加行</el-dropdown-item>
                        <el-dropdown-item command="delete-row">删除当前行</el-dropdown-item>
                        <el-dropdown-item command="add-column-before">左侧加列</el-dropdown-item>
                        <el-dropdown-item command="add-column-after">右侧加列</el-dropdown-item>
                        <el-dropdown-item command="delete-column">删除当前列</el-dropdown-item>
                        <el-dropdown-item command="merge-cells">合并选中单元格</el-dropdown-item>
                        <el-dropdown-item command="split-cell">拆分当前单元格</el-dropdown-item>
                        <el-dropdown-item command="cell-bg">设置单元格背景色</el-dropdown-item>
                        <el-dropdown-item command="clear-cell-bg">清除单元格背景色</el-dropdown-item>
                        <el-dropdown-item command="delete-table" divided>删除表格</el-dropdown-item>
                      </el-dropdown-menu>
                    </template>
                  </el-dropdown>
                </div>
                <span class="tiptap-toolbar__divider" aria-hidden="true"></span>
                <div class="tiptap-toolbar__group">
                  <el-button plain native-type="button" :class="{ active: isEditorActive('image', { align: 'left' }) }"
                    @click="setImageAlign('left')"><i class="fa-solid fa-align-left" aria-hidden="true"></i></el-button>
                  <el-button plain native-type="button" :class="{ active: isEditorActive('image', { align: 'center' }) }"
                    @click="setImageAlign('center')"><i class="fa-solid fa-align-center" aria-hidden="true"></i></el-button>
                  <el-button plain native-type="button" :class="{ active: isEditorActive('image', { align: 'right' }) }"
                    @click="setImageAlign('right')"><i class="fa-solid fa-align-right" aria-hidden="true"></i></el-button>
                </div>
                <span class="tiptap-toolbar__divider" aria-hidden="true"></span>
                <div class="tiptap-toolbar__group">
                  <el-button plain native-type="button" @click="undoEditor"><i class="fa-solid fa-rotate-left"
                      aria-hidden="true"></i></el-button>
                  <el-button plain native-type="button" @click="redoEditor"><i class="fa-solid fa-rotate-right"
                      aria-hidden="true"></i></el-button>
                </div>
              </div>
              <EditorContent v-if="editor" :editor="editor" class="editor-content-container" />
              <input ref="editorImageInput" type="file" accept="image/*" style="display: none;"
                @change="handleImagePicked" />
            </div>
          </div>
          <div class="preview-actions">
            <el-button plain native-type="button" @click="togglePreview" round>
              {{ showPreview ? '关闭预览' : '预览' }}

            </el-button>
          </div>
          <div v-if="showPreview" class="preview-box">
            <h4>{{ title || '未命名标题' }}</h4>
            <p class="text-muted">{{ summary || '暂无摘要' }}</p>
            <div class="thread-content" v-html="previewContentHtml"></div>
          </div>
        </div>
      </div>

      <teleport to="body">
        <el-dialog v-model="showBackConfirmDialog" title="提示" width="420px" :close-on-click-modal="false"
          @close="clearPendingLeave">
          <div>{{ backConfirmText }}</div>
          <template #footer>
            <el-button plain native-type="button" @click="confirmLeaveWithoutSave">不保存</el-button>
            <el-button type="primary" native-type="button" @click="confirmLeaveWithSave">保存并返回</el-button>
          </template>
        </el-dialog>
      </teleport>

      <teleport to="body">
        <el-dialog v-model="showLinkDialog" title="插入链接" width="460px" :close-on-click-modal="false"
          @close="cancelLinkDialog">
          <label class="profile-bio" style="margin-bottom: 0;">
            链接地址
            <el-autocomplete v-model="linkDialogUrl" class="form-control" :fetch-suggestions="emptySuggestions"
              :trigger-on-focus="false" placeholder="https://example.com" @keydown.enter.prevent="confirmLinkDialog" />
          </label>
          <template #footer>
            <el-button plain native-type="button" @click="removeCurrentLink">移除链接</el-button>
            <el-button plain native-type="button" @click="cancelLinkDialog">取消</el-button>
            <el-button type="primary" native-type="button" @click="confirmLinkDialog">确定</el-button>
          </template>
        </el-dialog>
      </teleport>

      <teleport to="body">
        <el-dialog v-model="showCreateTableDialog" title="创建表格" width="420px" :close-on-click-modal="false"
          @close="resetCreateTableDialog">
          <div class="create-table-dialog__body">
            <label class="create-table-dialog__item">
              行数
              <el-input-number v-model="tableCreateRows" :min="1" :max="20" :step="1" />
            </label>
            <label class="create-table-dialog__item">
              列数
              <el-input-number v-model="tableCreateCols" :min="1" :max="20" :step="1" />
            </label>
          </div>
          <template #footer>
            <el-button plain native-type="button" @click="resetCreateTableDialog">取消</el-button>
            <el-button type="primary" native-type="button" @click="confirmCreateTableDialog">创建</el-button>
          </template>
        </el-dialog>
      </teleport>

      <teleport to="body">
        <el-dialog v-model="showCellBgDialog" title="单元格背景色" width="420px" :close-on-click-modal="false"
          @close="resetCellBgDialog">
          <div class="create-table-dialog__body">
            <label class="create-table-dialog__item">
              颜色
              <el-color-picker v-model="cellBackgroundColor" />
            </label>
          </div>
          <template #footer>
            <el-button plain native-type="button" @click="clearCellBackground">清除</el-button>
            <el-button plain native-type="button" @click="resetCellBgDialog">取消</el-button>
            <el-button type="primary" native-type="button" @click="applyCellBackground">应用</el-button>
          </template>
        </el-dialog>
      </teleport>
    </section>
  </div>
</template>

<script>
import { baseLogout, createBaseData, sharedComputed, sharedMethods } from '../../js/app_spa.js';
import { Editor, EditorContent } from '@tiptap/vue-3';
import { ElAlert, ElMessage } from 'element-plus';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Link from '@tiptap/extension-link';
import ResizableImage from '../extensions/ResizableImage.js';
import { Table, TableRow, TableHeader } from '@tiptap/extension-table';
import ColorTableCell from '../extensions/ColorTableCell.js';

export default {
  name: 'CreatePostPage',
  components: {
    EditorContent
  },
  data() {
    return {
      ...createBaseData(),
      editId: '',
      editStatus: '',
      title: '',
      boardId: '',
      boardInput: '',
      boardFocus: false,
      boardNotice: '',
      summary: '',
      tags: [],
      tagInput: '',
      tagSuggestions: [],
      tagFocus: false,
      tagNotice: '',
      titleLimit: 50,
      summaryLimit: 100,
      contentLimit: 5000,
      tagLimit: 5,
      selectedBlockType: 'paragraph',
      contentHtml: '',
      ossBucket: '',
      ossFolder: '',
      pendingEditorUploads: [],
      localEditorImages: [],
      keepUploadedAssets: false,
      uploadingImage: false,
      showLinkDialog: false,
      linkDialogUrl: '',
      showCreateTableDialog: false,
      tableCreateRows: 3,
      tableCreateCols: 3,
      showCellBgDialog: false,
      cellBackgroundColor: '#eef4ff',
      editor: null,
      showPreview: false,
      saving: false,
      showBackConfirmDialog: false,
      initialSnapshot: null,
      boards: [],
      boardLoading: false,
      pendingLeaveAction: '',
      pendingRoute: null,
      allowLeaveOnce: false,
      draftDb: null,
      draftSaveTimer: 0,
      suppressDraftPersist: false,
      tableResizeState: null,
      tableResizeHoverTable: null,
      titleRequiredError: false,
      boardRequiredError: false,
      skipDraftPersistOnUnmount: false
    };
  },
  computed: {
    ...sharedComputed,
    isEditMode() {
      return Boolean(this.editId);
    },
    isDraftEdit() {
      return this.isEditMode && ['draft', 'pending', 'rejected'].includes(this.editStatus);
    },
    isPublishedEdit() {
      return this.isEditMode && this.editStatus === 'published';
    },
    isNewPost() {
      return !this.editId;
    },
    saveDraftLabel() {
      return this.isDraftEdit || this.isNewPost ? '保存草稿' : '保存草稿';
    },
    savePostLabel() {
      return this.isPublishedEdit ? '提交修改审核' : '保存';
    },
    backConfirmText() {
      if (this.isPublishedEdit) {
        return '是否保存帖子后返回？';
      }
      return '是否保存草稿后返回？';
    },
    titleCount() {
      return this.title.trim().length;
    },
    summaryCount() {
      return this.summary.trim().length;
    },
    titleLimitReached() {
      return this.titleCount >= this.titleLimit;
    },
    summaryLimitReached() {
      return this.summaryCount >= this.summaryLimit;
    },
    contentTextCount() {
      return this.getContentTextLength(this.contentHtml);
    },
    contentLimitReached() {
      return this.contentTextCount >= this.contentLimit;
    },
    tagLimitReached() {
      return this.tags.length >= this.tagLimit;
    },
    tagMetaText() {
      return `已选 ${this.tags.length}/${this.tagLimit}`;
    },
    selectedBoard() {
      return this.boards.find((board) => board.id === this.boardId) || null;
    },
    filteredBoardSuggestions() {
      const keyword = this.boardInput.trim().toLowerCase();
      if (!keyword) {
        return [];
      }
      return this.boards
        .filter((board) => {
          const boardName = String(board.name || '').toLowerCase();
          const moduleName = String(board.moduleTitle || '').toLowerCase();
          return boardName.includes(keyword) || moduleName.includes(keyword);
        })
        .slice(0, 8);
    },
    showBoardSuggestions() {
      return this.boardFocus && this.boardInput.trim().length > 0 && !this.selectedBoard && this.filteredBoardSuggestions.length > 0;
    },
    showSuggestions() {
      return this.tagFocus && this.tagInput.trim().length > 0 && this.filteredSuggestions.length > 0;
    },
    isEditorReady() {
      return Boolean(this.editor);
    },
    filteredSuggestions() {
      const keyword = this.tagInput.trim().toLowerCase();
      const source = this.tagSuggestions.filter((tag) => !this.tags.includes(tag));
      if (!keyword) {
        return [];
      }
      return source.filter((tag) => tag.toLowerCase().includes(keyword)).slice(0, 8);
    },
    previewContentHtml() {
      return this.normalizeContentImageLayout(this.contentHtml);
    },
    hasChanges() {
      return this.computeHasChanges();
    }
  },
  methods: {
    ...sharedMethods,
    normalizeSnapshotContent(content) {
      const raw = String(content || '').trim();
      if (!raw) {
        return '';
      }
      const doc = new DOMParser().parseFromString(raw, 'text/html');
      const mediaNode = doc.body.querySelector('img,video,audio,iframe,table,pre,code,blockquote,ul,ol,li');
      const plainText = String(doc.body.textContent || '')
        .replace(/\u00a0/g, '')
        .trim();
      if (!mediaNode && !plainText) {
        return '';
      }
      return raw;
    },
    getSnapshot() {
      return {
        title: this.title.trim(),
        boardId: this.boardId,
        summary: this.summary.trim(),
        tags: [...this.tags],
        content: this.normalizeSnapshotContent(this.contentHtml)
      };
    },
    setInitialSnapshot() {
      this.initialSnapshot = this.getSnapshot();
    },
    computeHasChanges() {
      if (!this.initialSnapshot) {
        return false;
      }
      const current = this.getSnapshot();
      if (current.title !== this.initialSnapshot.title) {
        return true;
      }
      if (current.boardId !== this.initialSnapshot.boardId) {
        return true;
      }
      if (current.summary !== this.initialSnapshot.summary) {
        return true;
      }
      if (current.content !== this.initialSnapshot.content) {
        return true;
      }
      if (current.tags.length !== this.initialSnapshot.tags.length) {
        return true;
      }
      return current.tags.some((tag, index) => tag !== this.initialSnapshot.tags[index]);
    },
    getDraftStorageKey() {
      const id = String(this.editId || '').trim();
      return id ? `thread-edit-${id}` : 'thread-create-new';
    },
    isDraftPayloadEmpty(payload) {
      if (!payload) {
        return true;
      }
      const hasText = Boolean(String(payload.title || '').trim())
        || Boolean(String(payload.summary || '').trim())
        || Boolean(String(payload.contentHtml || '').replace(/<[^>]+>/g, '').trim());
      const hasMeta = Boolean(String(payload.boardId || '').trim()) || (Array.isArray(payload.tags) && payload.tags.length > 0);
      const hasLocalImages = Array.isArray(payload.localImageIds) && payload.localImageIds.length > 0;
      return !(hasText || hasMeta || hasLocalImages);
    },
    openDraftDb() {
      if (this.draftDb) {
        return Promise.resolve(this.draftDb);
      }
      return new Promise((resolve, reject) => {
        const request = window.indexedDB.open('laolong_editor_drafts', 1);
        request.onerror = () => reject(request.error || new Error('open draft db failed'));
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains('drafts')) {
            db.createObjectStore('drafts', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('draftFiles')) {
            db.createObjectStore('draftFiles', { keyPath: 'id' });
          }
        };
        request.onsuccess = () => {
          this.draftDb = request.result;
          resolve(this.draftDb);
        };
      });
    },
    idbRequest(request) {
      return new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error || new Error('indexeddb request failed'));
      });
    },
    async getDraftRecord(draftId) {
      const db = await this.openDraftDb();
      const tx = db.transaction('drafts', 'readonly');
      const store = tx.objectStore('drafts');
      return this.idbRequest(store.get(draftId));
    },
    async putDraftRecord(record) {
      const db = await this.openDraftDb();
      const tx = db.transaction('drafts', 'readwrite');
      const store = tx.objectStore('drafts');
      await this.idbRequest(store.put(record));
    },
    async deleteDraftRecord(draftId) {
      const db = await this.openDraftDb();
      const tx = db.transaction('drafts', 'readwrite');
      const store = tx.objectStore('drafts');
      await this.idbRequest(store.delete(draftId));
    },
    async clearDraftFilesByPrefix(draftId) {
      const db = await this.openDraftDb();
      const tx = db.transaction('draftFiles', 'readwrite');
      const store = tx.objectStore('draftFiles');
      const allKeys = await this.idbRequest(store.getAllKeys());
      const prefix = `${draftId}:`;
      const deleting = allKeys
        .map((key) => String(key || ''))
        .filter((key) => key.startsWith(prefix))
        .map((key) => this.idbRequest(store.delete(key)));
      await Promise.all(deleting);
    },
    async putDraftFiles(draftId, localImages = []) {
      const db = await this.openDraftDb();
      const tx = db.transaction('draftFiles', 'readwrite');
      const store = tx.objectStore('draftFiles');
      for (const item of localImages) {
        if (!item?.id || !item?.file) {
          continue;
        }
        await this.idbRequest(store.put({
          id: `${draftId}:${item.id}`,
          draftId,
          localId: item.id,
          file: item.file,
          name: item.file.name || 'image',
          type: item.file.type || 'image/jpeg',
          updatedAt: Date.now()
        }));
      }
    },
    async getDraftFiles(draftId, localIds = []) {
      if (!Array.isArray(localIds) || !localIds.length) {
        return [];
      }
      const db = await this.openDraftDb();
      const tx = db.transaction('draftFiles', 'readonly');
      const store = tx.objectStore('draftFiles');
      const results = [];
      for (const localId of localIds) {
        const row = await this.idbRequest(store.get(`${draftId}:${localId}`));
        if (!row?.file) {
          continue;
        }
        const file = row.file instanceof File
          ? row.file
          : new File([row.file], row.name || `${localId}.jpg`, { type: row.type || row.file.type || 'image/jpeg' });
        const url = URL.createObjectURL(file);
        results.push({
          id: localId,
          file,
          url
        });
      }
      return results;
    },
    schedulePersistDraft() {
      if (this.suppressDraftPersist) {
        return;
      }
      if (this.draftSaveTimer) {
        window.clearTimeout(this.draftSaveTimer);
      }
      this.draftSaveTimer = window.setTimeout(() => {
        this.draftSaveTimer = 0;
        this.persistDraftState();
      }, 350);
    },
    async persistDraftState() {
      if (this.suppressDraftPersist) {
        return;
      }
      const draftId = this.getDraftStorageKey();
      const payload = {
        id: draftId,
        title: this.title,
        summary: this.summary,
        boardId: this.boardId,
        tags: Array.isArray(this.tags) ? [...this.tags] : [],
        contentHtml: this.contentHtml,
        localImageIds: this.localEditorImages.map((item) => item.id),
        updatedAt: Date.now()
      };
      if (this.isDraftPayloadEmpty(payload)) {
        await this.clearDraftStateForCurrentRoute();
        return;
      }
      await this.putDraftRecord(payload);
      await this.clearDraftFilesByPrefix(draftId);
      await this.putDraftFiles(draftId, this.localEditorImages);
    },
    async restoreDraftStateForCurrentRoute() {
      const draftId = this.getDraftStorageKey();
      const draft = await this.getDraftRecord(draftId);
      if (!draft) {
        return;
      }
      this.suppressDraftPersist = true;
      try {
        this.title = String(draft.title || '');
        this.summary = String(draft.summary || '');
        this.boardId = String(draft.boardId || '');
        this.tags = Array.isArray(draft.tags) ? draft.tags.slice(0, this.tagLimit) : [];
        this.contentHtml = String(draft.contentHtml || '');
        this.clearLocalEditorImages();
        const localIds = Array.isArray(draft.localImageIds) ? draft.localImageIds : [];
        this.localEditorImages = await this.getDraftFiles(draftId, localIds);
        if (this.contentHtml) {
          const doc = new DOMParser().parseFromString(this.contentHtml, 'text/html');
          const images = Array.from(doc.querySelectorAll('img[data-local-id]'));
          images.forEach((img) => {
            const localId = String(img.getAttribute('data-local-id') || '').trim();
            const localImage = this.findLocalEditorImage(localId);
            if (localImage?.url) {
              img.setAttribute('src', localImage.url);
            }
          });
          this.contentHtml = doc.body.innerHTML;
        }
        if (this.editor) {
          this.editor.commands.setContent(this.contentHtml || '', false);
        }
      } finally {
        this.suppressDraftPersist = false;
      }
    },
    async clearDraftStateForCurrentRoute() {
      const draftId = this.getDraftStorageKey();
      await this.deleteDraftRecord(draftId);
      await this.clearDraftFilesByPrefix(draftId);
    },
    clearPendingLeave() {
      this.pendingLeaveAction = '';
      this.pendingRoute = null;
    },
    handleTitleInput() {
      if (this.title.length > this.titleLimit) {
        this.title = this.title.slice(0, this.titleLimit);
      }
      if (this.titleRequiredError && this.title.trim()) {
        this.titleRequiredError = false;
      }
    },
    handleSummaryInput() {
      if (this.summary.length > this.summaryLimit) {
        this.summary = this.summary.slice(0, this.summaryLimit);
      }
    },
    getContentTextLength(html) {
      const raw = String(html || '');
      if (!raw) {
        return 0;
      }
      const doc = new DOMParser().parseFromString(raw, 'text/html');
      const text = String(doc.body.textContent || '').replace(/\u00a0/g, ' ').trim();
      return Array.from(text).length;
    },
    normalizeContentImageLayout(html) {
      const raw = String(html || '');
      if (!raw) {
        return '';
      }
      const doc = new DOMParser().parseFromString(raw, 'text/html');
      const images = Array.from(doc.querySelectorAll('img'));
      images.forEach((img) => {
        const align = String(img.getAttribute('data-align') || '').trim().toLowerCase();
        const widthAttr = Number(img.getAttribute('data-width') || img.getAttribute('width') || 0);
        const styleWidthMatch = String(img.getAttribute('style') || '').match(/width\s*:\s*(\d+(?:\.\d+)?)px/i);
        const styleWidth = styleWidthMatch ? Number(styleWidthMatch[1]) : 0;
        const width = Number.isFinite(widthAttr) && widthAttr > 0
          ? widthAttr
          : (Number.isFinite(styleWidth) && styleWidth > 0 ? styleWidth : 0);
        const margin = align === 'left'
          ? '10px auto 10px 0'
          : (align === 'right' ? '10px 0 10px auto' : '10px auto');
        const styleParts = [];
        if (width > 0) {
          styleParts.push(`width:${Math.round(width)}px`);
          styleParts.push('max-width:100%');
        }
        styleParts.push('height:auto');
        styleParts.push('display:block');
        styleParts.push(`margin:${margin}`);
        img.setAttribute('style', styleParts.join(';'));
      });
      return doc.body.innerHTML;
    },
    handleTagFocus() {
      this.tagFocus = true;
    },
    handleTagBlur() {
      return;
    },
    clearTagNotice() {
      this.tagNotice = '';
    },
    handleTagInput() {
      this.tagFocus = true;
      this.clearTagNotice();
    },
    clearTagInput() {
      this.tagInput = '';
      this.clearTagNotice();
    },
    ensureTagLimit() {
      if (this.tagLimitReached) {
        this.tagNotice = `最多选择${this.tagLimit}个标签`;
        return false;
      }
      return true;
    },
    async fetchProfile() {
      if (!this.token) {
        this.redirectToLogin();
        return;
      }
      try {
        const response = await this.fetchJson(`${this.apiBase}/api/profile`, {
          headers: {
            Authorization: `Bearer ${this.token}`
          }
        });
        this.currentUser = response.user;
        localStorage.setItem('currentUser', JSON.stringify(this.currentUser));
      } catch (error) {
        this.redirectToLogin();
      }
    },
    async fetchEditThread() {
      if (!this.token || !this.editId) {
        return;
      }
      try {
        const response = await this.fetchJson(`${this.apiBase}/api/threads/${this.editId}/edit`, {
          headers: {
            Authorization: `Bearer ${this.token}`
          }
        });
        const thread = response.data;
        this.title = thread.title || '';
        this.summary = thread.summary || '';
        this.boardId = thread.boardId || '';
        this.boardInput = '';
        const incomingTags = Array.isArray(thread.tags) ? thread.tags : [];
        const uniqueIncomingTags = [];
        incomingTags.forEach((tag) => {
          if (!uniqueIncomingTags.includes(tag)) {
            uniqueIncomingTags.push(tag);
          }
        });
        this.tags = uniqueIncomingTags.slice(0, this.tagLimit);
        if (incomingTags.length > this.tagLimit) {
          this.tagNotice = `最多选择${this.tagLimit}个标签，已自动保留前${this.tagLimit}个`;
        }
        this.contentHtml = thread.content || '';
        this.editStatus = thread.status || '';
        if (this.editor) {
          this.editor.commands.setContent(this.contentHtml || '', false);
        }
        this.setInitialSnapshot();
      } catch (error) {
        ElMessage.error('加载帖子失败');
      }
    },
    async fetchTagSuggestions() {
      try {
        const response = await this.fetchJson(`${this.apiBase}/api/tags`);
        this.tagSuggestions = Array.isArray(response.data) ? response.data : [];
      } catch (error) {
        this.tagSuggestions = [];
      }
    },
    async fetchBoards() {
      this.boardLoading = true;
      try {
        const response = await this.fetchJson(`${this.apiBase}/api/boards`);
        const data = Array.isArray(response.data) ? response.data : [];
        this.boards = data;
        if (this.boardId) {
          this.boardInput = '';
        }
        if (!this.editId && !this.initialSnapshot) {
          this.setInitialSnapshot();
        }
      } catch (error) {
        this.boards = [];
      } finally {
        this.boardLoading = false;
      }
    },
    openEdit(threadId) {
      if (!threadId) {
        return;
      }
      this.$router.push({ path: '/editor', query: { id: threadId, from: this.$route.fullPath } });
    },
    handleBoardFocus() {
      this.boardFocus = true;
    },
    handleBoardInput() {
      this.boardFocus = true;
      this.boardNotice = '';
      if (this.boardRequiredError) {
        this.boardRequiredError = false;
      }
    },
    handleBoardBlur() {
      return;
    },
    handleBoardSuggestionsLeave() {
      this.boardFocus = false;
    },
    handleTagSuggestionsLeave() {
      this.tagFocus = false;
    },
    handleGlobalPointerDown(event) {
      const target = event?.target;
      const boardWrap = this.$refs.boardSearchWrap;
      const tagWrap = this.$refs.tagSearchWrap;
      if (this.boardFocus && boardWrap && target && !boardWrap.contains(target)) {
        this.boardFocus = false;
      }
      if (this.tagFocus && tagWrap && target && !tagWrap.contains(target)) {
        this.tagFocus = false;
      }
    },
    clearBoardInput() {
      this.boardInput = '';
      this.boardNotice = '';
    },
    pickBoardSuggestion(board) {
      if (!board) {
        return;
      }
      if (String(this.boardId || '') === String(board.id || '')) {
        this.boardNotice = '该版块已选择';
        return;
      }
      this.boardId = board.id;
      this.boardInput = '';
      this.boardNotice = '';
      this.boardRequiredError = false;
    },
    selectBoardSuggestion(board) {
      this.pickBoardSuggestion(board);
      this.boardFocus = false;
    },
    addBoardFromInput() {
      const value = this.boardInput.trim();
      if (!value) {
        return;
      }
      const exact = this.boards.find((board) => String(board.name || '').toLowerCase() === value.toLowerCase());
      if (exact) {
        if (String(this.boardId || '') === String(exact.id || '')) {
          this.boardNotice = '该版块已选择';
          this.boardInput = '';
          return;
        }
        this.pickBoardSuggestion(exact);
        return;
      }
      if (this.filteredBoardSuggestions.length) {
        this.pickBoardSuggestion(this.filteredBoardSuggestions[0]);
        return;
      }
      this.boardNotice = '请选择已有 版块';
    },
    removeBoardSelection(event) {
      event?.stopPropagation?.();
      event?.preventDefault?.();
      this.boardId = '';
      this.boardInput = '';
    },
    openLeaveConfirm(action) {
      if (!this.hasChanges) {
        this.executeLeaveAction(action);
        return;
      }
      this.pendingLeaveAction = action;
      this.showBackConfirmDialog = true;
    },
    openBackConfirm() {
      this.openLeaveConfirm('back');
    },
    hideBackConfirm() {
      this.showBackConfirmDialog = false;
    },
    goBack() {
      const from = String(this.$route.query.from || '').trim();
      if (from) {
        if (from.includes('section=create')) {
          this.$router.push({ path: '/profile', query: { section: 'posts', postTab: 'published' } });
          return;
        }
        this.$router.push(from);
        return;
      }
      this.$router.push({ path: '/profile', query: { section: 'posts', postTab: 'published' } });
    },
    async saveAndGoBack() {
      const status = this.isPublishedEdit ? 'published' : 'draft';
      const success = await this.submitPost(status, { redirectAfterSave: false, silent: true });
      if (success) {
        this.hideBackConfirm();
        this.goBack();
      }
    },
    executeLeaveAction(action, targetOverride = null) {
      if (action === 'logout') {
        this.allowLeaveOnce = true;
        baseLogout.call(this);
        this.redirectToLogin();
        return;
      }
      if (action === 'route') {
        const target = targetOverride || this.pendingRoute;
        this.clearPendingLeave();
        if (target) {
          this.allowLeaveOnce = true;
          this.$router.push(target);
        }
        return;
      }
      if (action === 'back') {
        this.allowLeaveOnce = true;
        this.goBack();
      }
    },
    confirmLeaveWithoutSave() {
      const action = this.pendingLeaveAction;
      const target = this.pendingRoute;
      this.hideBackConfirm();
      this.executeLeaveAction(action, target);
    },
    async confirmLeaveWithSave() {
      const action = this.pendingLeaveAction;
      const target = this.pendingRoute;
      const status = this.isPublishedEdit ? 'published' : 'draft';
      const success = await this.submitPost(status, { redirectAfterSave: false, silent: true });
      if (success) {
        this.hideBackConfirm();
        this.executeLeaveAction(action, target);
      }
    },
    togglePreview() {
      this.showPreview = !this.showPreview;
    },
    async initEditor() {
      this.destroyEditor();
      this.$nextTick(() => {
        this.editor = new Editor({
          content: this.contentHtml || '',
          extensions: [
            StarterKit.configure({
              heading: {
                levels: [1, 2, 3]
              }
            }),
            Underline,
            Link.configure({
              autolink: true,
              linkOnPaste: true,
              openOnClick: false
            }),
            ResizableImage,
            Table.configure({
              resizable: false
            }),
            TableRow,
            TableHeader,
            ColorTableCell
          ],
          onUpdate: ({ editor }) => {
            this.contentHtml = editor.getHTML();
            this.selectedBlockType = this.detectBlockType(editor);
            this.schedulePersistDraft();
          },
          onSelectionUpdate: ({ editor }) => {
            this.selectedBlockType = this.detectBlockType(editor);
          }
        });

        this.contentHtml = this.editor.getHTML();
        this.selectedBlockType = this.detectBlockType(this.editor);
        this.bindEditorTableResize();
      });
    },
    bindEditorTableResize() {
      const root = this.editor?.view?.dom;
      if (!root || root.__tableResizeBound) {
        return;
      }
      root.__tableResizeBound = true;
      root.addEventListener('mousemove', this.handleEditorTableHover);
      root.addEventListener('mouseleave', this.handleEditorTableLeave);
      root.addEventListener('mousedown', this.startEditorTableResize);
      document.addEventListener('mousemove', this.onEditorTableResizing);
      document.addEventListener('mouseup', this.stopEditorTableResize);
    },
    unbindEditorTableResize() {
      const root = this.editor?.view?.dom;
      if (root && root.__tableResizeBound) {
        root.removeEventListener('mousemove', this.handleEditorTableHover);
        root.removeEventListener('mouseleave', this.handleEditorTableLeave);
        root.removeEventListener('mousedown', this.startEditorTableResize);
        root.__tableResizeBound = false;
      }
      document.removeEventListener('mousemove', this.onEditorTableResizing);
      document.removeEventListener('mouseup', this.stopEditorTableResize);
      this.tableResizeState = null;
      this.clearEditorTableResizeVisual();
      document.body.classList.remove('editor-table-resizing');
      this.resetEditorTableCursor();
    },
    clearEditorTableResizeVisual() {
      if (this.tableResizeHoverTable) {
        this.tableResizeHoverTable.classList.remove('table-resize-hover-x', 'table-resize-hover-y', 'table-resize-hover-both', 'table-resizing-active');
      }
      this.tableResizeHoverTable = null;
    },
    applyEditorTableResizeVisual(table, mode, isActive = false) {
      if (!table) {
        this.clearEditorTableResizeVisual();
        return;
      }
      if (this.tableResizeHoverTable && this.tableResizeHoverTable !== table) {
        this.tableResizeHoverTable.classList.remove('table-resize-hover-x', 'table-resize-hover-y', 'table-resize-hover-both', 'table-resizing-active');
      }
      this.tableResizeHoverTable = table;
      table.classList.remove('table-resize-hover-x', 'table-resize-hover-y', 'table-resize-hover-both', 'table-resizing-active');
      if (mode === 'both') {
        table.classList.add('table-resize-hover-both');
      } else if (mode === 'x') {
        table.classList.add('table-resize-hover-x');
      } else if (mode === 'y') {
        table.classList.add('table-resize-hover-y');
      }
      if (isActive) {
        table.classList.add('table-resizing-active');
      }
    },
    getEditorTableResizeMode(event) {
      const table = event?.target?.closest?.('.editor-content-container .tiptap table');
      if (!table) {
        return null;
      }
      const rect = table.getBoundingClientRect();
      const nearRight = Math.abs(rect.right - event.clientX) <= 8;
      const nearBottom = Math.abs(rect.bottom - event.clientY) <= 8;
      if (!nearRight && !nearBottom) {
        return null;
      }
      return {
        table,
        mode: nearRight && nearBottom ? 'both' : (nearRight ? 'x' : 'y')
      };
    },
    resetEditorTableCursor() {
      const root = this.editor?.view?.dom;
      if (root) {
        root.style.cursor = '';
      }
    },
    handleEditorTableLeave() {
      if (!this.tableResizeState?.active) {
        this.clearEditorTableResizeVisual();
      }
      this.resetEditorTableCursor();
    },
    handleEditorTableHover(event) {
      if (this.tableResizeState?.active) {
        return;
      }
      const result = this.getEditorTableResizeMode(event);
      const root = this.editor?.view?.dom;
      if (!root) {
        return;
      }
      if (!result) {
        root.style.cursor = '';
        this.clearEditorTableResizeVisual();
        return;
      }
      this.applyEditorTableResizeVisual(result.table, result.mode, false);
      root.style.cursor = result.mode === 'both' ? 'nwse-resize' : (result.mode === 'x' ? 'ew-resize' : 'ns-resize');
    },
    startEditorTableResize(event) {
      if (event.button !== 0) {
        return;
      }
      const result = this.getEditorTableResizeMode(event);
      if (!result) {
        return;
      }
      event.preventDefault();
      const rect = result.table.getBoundingClientRect();
      this.tableResizeState = {
        active: true,
        table: result.table,
        mode: result.mode,
        startX: event.clientX,
        startY: event.clientY,
        startWidth: rect.width,
        startHeight: rect.height
      };
      this.applyEditorTableResizeVisual(result.table, result.mode, true);
      document.body.classList.add('editor-table-resizing');
    },
    onEditorTableResizing(event) {
      const state = this.tableResizeState;
      if (!state?.active || !state.table) {
        return;
      }
      event.preventDefault();
      const editorWidth = Math.max(280, this.editor?.view?.dom?.clientWidth || 0);
      if (state.mode === 'x' || state.mode === 'both') {
        const nextWidth = Math.min(editorWidth - 16, Math.max(180, state.startWidth + (event.clientX - state.startX)));
        state.table.style.width = `${Math.round(nextWidth)}px`;
      }
      if (state.mode === 'y' || state.mode === 'both') {
        const nextHeight = Math.max(80, state.startHeight + (event.clientY - state.startY));
        state.table.style.height = `${Math.round(nextHeight)}px`;
      }
      this.contentHtml = this.editor.getHTML();
      this.schedulePersistDraft();
    },
    stopEditorTableResize() {
      if (!this.tableResizeState?.active) {
        return;
      }
      this.tableResizeState = null;
      this.clearEditorTableResizeVisual();
      document.body.classList.remove('editor-table-resizing');
      this.resetEditorTableCursor();
      if (this.editor) {
        this.contentHtml = this.editor.getHTML();
      }
    },
    runEditorCommand(executor) {
      if (!this.editor) {
        return;
      }
      executor(this.editor.chain().focus());
      this.contentHtml = this.editor.getHTML();
      this.selectedBlockType = this.detectBlockType(this.editor);
    },
    detectBlockType(editorInstance) {
      const instance = editorInstance || this.editor;
      if (!instance) {
        return 'paragraph';
      }
      if (instance.isActive('heading', { level: 1 })) {
        return 'h1';
      }
      if (instance.isActive('heading', { level: 2 })) {
        return 'h2';
      }
      if (instance.isActive('heading', { level: 3 })) {
        return 'h3';
      }
      return 'paragraph';
    },
    applyBlockType(type) {
      const next = String(type || 'paragraph');
      if (next === 'paragraph') {
        this.runEditorCommand((chain) => chain.setParagraph().run());
        return;
      }
      const level = Number(next.replace('h', ''));
      if (![1, 2, 3].includes(level)) {
        this.runEditorCommand((chain) => chain.setParagraph().run());
        return;
      }
      this.runEditorCommand((chain) => chain.setHeading({ level }).run());
    },
    changeBlockType() {
      this.applyBlockType(this.selectedBlockType);
    },
    toggleHeading(level) {
      this.applyBlockType(`h${level}`);
    },
    setParagraph() {
      this.applyBlockType('paragraph');
    },
    toggleBold() {
      this.runEditorCommand((chain) => chain.toggleBold().run());
    },
    toggleItalic() {
      this.runEditorCommand((chain) => chain.toggleItalic().run());
    },
    toggleUnderline() {
      this.runEditorCommand((chain) => chain.toggleUnderline().run());
    },
    toggleStrike() {
      this.runEditorCommand((chain) => chain.toggleStrike().run());
    },
    toggleBulletList() {
      this.runEditorCommand((chain) => chain.toggleBulletList().run());
    },
    toggleOrderedList() {
      this.runEditorCommand((chain) => chain.toggleOrderedList().run());
    },
    toggleBlockquote() {
      this.runEditorCommand((chain) => chain.toggleBlockquote().run());
    },
    toggleCodeBlock() {
      this.runEditorCommand((chain) => chain.toggleCodeBlock().run());
    },
    openLinkDialog() {
      if (!this.editor) {
        return;
      }
      this.linkDialogUrl = String(this.editor.getAttributes('link')?.href || '').trim();
      this.showLinkDialog = true;
    },
    confirmLinkByPrompt() {
      const current = this.linkDialogUrl || String(this.editor?.getAttributes('link')?.href || '').trim();
      const input = window.prompt('请输入链接地址', current);
      if (input === null) {
        return;
      }
      this.linkDialogUrl = input;
      this.confirmLinkDialog();
    },
    confirmLinkDialog() {
      const normalized = String(this.linkDialogUrl || '').trim();
      if (!normalized) {
        this.runEditorCommand((chain) => chain.extendMarkRange('link').unsetLink().run());
      } else {
        this.runEditorCommand((chain) => chain.extendMarkRange('link').setLink({ href: normalized }).run());
      }
      this.cancelLinkDialog();
    },
    removeCurrentLink() {
      this.runEditorCommand((chain) => chain.extendMarkRange('link').unsetLink().run());
      this.cancelLinkDialog();
    },
    cancelLinkDialog() {
      this.linkDialogUrl = '';
      this.showLinkDialog = false;
    },
    openImageUpload() {
      if (this.uploadingImage) {
        return;
      }
      const input = this.$refs.editorImageInput;
      if (!input) {
        return;
      }
      input.value = '';
      input.click();
    },
    async handleImagePicked(event) {
      const file = event?.target?.files?.[0];
      if (!file) {
        return;
      }
      if (Number(file.size || 0) > 10 * 1024 * 1024) {
        ElMessage.error('图片大小不能超过10MB');
        return;
      }
      if (!String(file.type || '').toLowerCase().startsWith('image/')) {
        ElMessage.error('仅支持图片文件');
        return;
      }
      const localId = `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const localUrl = URL.createObjectURL(file);
      this.localEditorImages.push({
        id: localId,
        file,
        url: localUrl
      });
      this.runEditorCommand((chain) => chain.setImage({
        src: localUrl,
        alt: file.name || 'image',
        localId
      }).run());
      this.schedulePersistDraft();
    },
    extractImageUrlsFromHtml(html) {
      const content = String(html || '');
      const doc = new DOMParser().parseFromString(content, 'text/html');
      return Array.from(doc.querySelectorAll('img'))
        .map((img) => String(img.getAttribute('src') || '').trim())
        .filter(Boolean);
    },
    async deleteOssObject(item) {
      if (!item || !item.key || !item.bucket || !this.token) {
        return;
      }
      try {
        await this.fetchJson(`${this.apiBase}/api/oss/object`, {
          method: 'DELETE',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.token}`
          },
          body: JSON.stringify({
            key: item.key,
            bucket: item.bucket
          })
        });
      } catch (error) {
        // ignore cleanup errors
      }
    },
    async cleanupPendingEditorUploads(usedUrls = []) {
      if (!this.pendingEditorUploads.length) {
        return;
      }
      const keepSet = new Set((usedUrls || []).map((url) => String(url || '').trim()));
      const deleting = this.pendingEditorUploads.filter((item) => !keepSet.has(String(item.url || '').trim()));
      await Promise.all(deleting.map((item) => this.deleteOssObject(item)));
      this.pendingEditorUploads = this.pendingEditorUploads.filter((item) => keepSet.has(String(item.url || '').trim()));
    },
    findLocalEditorImage(localId) {
      const id = String(localId || '').trim();
      if (!id) {
        return null;
      }
      return this.localEditorImages.find((item) => item.id === id) || null;
    },
    revokeLocalEditorImage(item) {
      const url = String(item?.url || '').trim();
      if (url && url.startsWith('blob:')) {
        URL.revokeObjectURL(url);
      }
    },
    clearLocalEditorImages(ids = []) {
      const shouldSchedule = !this.suppressDraftPersist;
      if (!this.localEditorImages.length) {
        return;
      }
      if (!Array.isArray(ids) || !ids.length) {
        this.localEditorImages.forEach((item) => this.revokeLocalEditorImage(item));
        this.localEditorImages = [];
        if (shouldSchedule) {
          this.schedulePersistDraft();
        }
        return;
      }
      const idSet = new Set(ids.map((id) => String(id || '').trim()).filter(Boolean));
      const remaining = [];
      this.localEditorImages.forEach((item) => {
        if (idSet.has(item.id)) {
          this.revokeLocalEditorImage(item);
          return;
        }
        remaining.push(item);
      });
      this.localEditorImages = remaining;
      if (shouldSchedule) {
        this.schedulePersistDraft();
      }
    },
    async uploadSingleEditorImage(file) {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('folder', this.ossFolder || `temp/${this.currentUser?.id || 'anonymous'}/editor`);
      if (this.ossBucket) {
        formData.append('bucket', this.ossBucket);
      }
      const response = await this.fetchJson(`${this.apiBase}/api/oss/upload`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.token}`
        },
        body: formData
      });
      const data = response?.data || {};
      if (!data.url) {
        throw new Error('missing image url');
      }
      return {
        url: data.url,
        key: data.key,
        bucket: data.bucket
      };
    },
    async buildSubmitContentWithUploadedImages() {
      const doc = new DOMParser().parseFromString(String(this.contentHtml || ''), 'text/html');
      const localImages = Array.from(doc.querySelectorAll('img[data-local-id]'));
      if (!localImages.length) {
        return {
          html: this.contentHtml,
          uploadedItems: [],
          uploadedLocalIds: []
        };
      }

      const uploadedItems = [];
      const uploadedLocalIds = [];

      for (const imageNode of localImages) {
        const localId = String(imageNode.getAttribute('data-local-id') || '').trim();
        const localImage = this.findLocalEditorImage(localId);
        if (!localImage || !localImage.file) {
          continue;
        }
        const uploaded = await this.uploadSingleEditorImage(localImage.file);
        uploadedItems.push(uploaded);
        uploadedLocalIds.push(localId);
        imageNode.setAttribute('src', uploaded.url);
        imageNode.removeAttribute('data-local-id');
      }

      return {
        html: doc.body.innerHTML,
        uploadedItems,
        uploadedLocalIds
      };
    },
    insertTable() {
      this.runEditorCommand((chain) => chain.insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run());
    },
    insertCustomTable() {
      const rows = Number(this.tableCreateRows || 0);
      const cols = Number(this.tableCreateCols || 0);
      if (!rows || !cols) {
        ElMessage.error('行数和列数必须大于0');
        return;
      }
      this.runEditorCommand((chain) => chain.insertTable({ rows, cols, withHeaderRow: true }).run());
      this.resetCreateTableDialog();
    },
    handleTableCommand(command) {
      if (!command) {
        return;
      }
      if (command === 'insert-default') {
        this.insertTable();
        return;
      }
      if (command === 'insert-custom') {
        this.showCreateTableDialog = true;
        return;
      }
      if (command === 'toggle-header-row') {
        this.runEditorCommand((chain) => chain.toggleHeaderRow().run());
        return;
      }
      if (command === 'toggle-header-column') {
        this.runEditorCommand((chain) => chain.toggleHeaderColumn().run());
        return;
      }
      if (command === 'add-row-before') {
        this.addRowBefore();
        return;
      }
      if (command === 'add-row-after') {
        this.addRowAfter();
        return;
      }
      if (command === 'delete-row') {
        this.deleteRow();
        return;
      }
      if (command === 'add-column-before') {
        this.addColumnBefore();
        return;
      }
      if (command === 'add-column-after') {
        this.addColumnAfter();
        return;
      }
      if (command === 'delete-column') {
        this.deleteColumn();
        return;
      }
      if (command === 'merge-cells') {
        this.mergeSelectedCells();
        return;
      }
      if (command === 'split-cell') {
        this.splitCurrentCell();
        return;
      }
      if (command === 'cell-bg') {
        this.showCellBgDialog = true;
        return;
      }
      if (command === 'clear-cell-bg') {
        this.clearCellBackground();
        return;
      }
      if (command === 'delete-table') {
        this.deleteTable();
      }
    },
    resetCreateTableDialog() {
      this.showCreateTableDialog = false;
      this.tableCreateRows = 3;
      this.tableCreateCols = 3;
    },
    confirmCreateTableDialog() {
      this.insertCustomTable();
    },
    applyCellBackground() {
      this.runEditorCommand((chain) => chain.setCellAttribute('backgroundColor', this.cellBackgroundColor || null).run());
      this.resetCellBgDialog();
    },
    clearCellBackground() {
      this.runEditorCommand((chain) => chain.setCellAttribute('backgroundColor', null).run());
      this.resetCellBgDialog();
    },
    resetCellBgDialog() {
      this.showCellBgDialog = false;
    },
    setImageAlign(align) {
      this.runEditorCommand((chain) => chain.updateAttributes('image', { align }).run());
    },
    addColumnBefore() {
      this.runEditorCommand((chain) => chain.addColumnBefore().run());
    },
    addColumnAfter() {
      this.runEditorCommand((chain) => chain.addColumnAfter().run());
    },
    deleteColumn() {
      this.runEditorCommand((chain) => chain.deleteColumn().run());
    },
    addRowBefore() {
      this.runEditorCommand((chain) => chain.addRowBefore().run());
    },
    addRowAfter() {
      this.runEditorCommand((chain) => chain.addRowAfter().run());
    },
    deleteRow() {
      this.runEditorCommand((chain) => chain.deleteRow().run());
    },
    mergeSelectedCells() {
      this.runEditorCommand((chain) => chain.mergeCells().run());
    },
    splitCurrentCell() {
      this.runEditorCommand((chain) => chain.splitCell().run());
    },
    deleteTable() {
      this.runEditorCommand((chain) => chain.deleteTable().run());
    },
    undoEditor() {
      this.runEditorCommand((chain) => chain.undo().run());
    },
    redoEditor() {
      this.runEditorCommand((chain) => chain.redo().run());
    },
    isEditorActive(name, attrs = null) {
      if (!this.editor) {
        return false;
      }
      return attrs ? this.editor.isActive(name, attrs) : this.editor.isActive(name);
    },
    destroyEditor() {
      this.unbindEditorTableResize();
      this.cancelLinkDialog();
      if (this.editor) {
        this.editor.destroy();
        this.editor = null;
      }
    },
    addTag() {
      const value = this.tagInput.trim();
      if (!value) {
        return;
      }
      const match = this.tagSuggestions.find((tag) => tag.toLowerCase() === value.toLowerCase());
      if (!match || match === '全部') {
        this.tagNotice = '请选择已有标签';
        return;
      }
      this.pickSuggestion(match);
    },
    addTagFromInput() {
      if (!this.tagInput.trim()) {
        return;
      }
      const exactMatch = this.tagSuggestions.find((tag) => tag.toLowerCase() === this.tagInput.trim().toLowerCase());
      if (exactMatch) {
        this.pickSuggestion(exactMatch);
        return;
      }
      if (this.filteredSuggestions.length) {
        this.pickSuggestion(this.filteredSuggestions[0]);
        return;
      }
      this.tagNotice = '请选择已有标签';
    },
    pickSuggestion(tag) {
      if (tag === '全部') {
        return;
      }
      if (this.tags.includes(tag)) {
        this.tagNotice = '该标签已选择';
        this.tagInput = '';
        this.tagFocus = false;
        return;
      }
      if (!this.ensureTagLimit()) {
        return;
      }
      this.tags.push(tag);
      this.tagInput = '';
      this.tagFocus = false;
      this.clearTagNotice();
    },
    selectTagSuggestion(tag) {
      this.pickSuggestion(tag);
      this.tagFocus = false;
    },
    formatPostDate(dateValue) {
      if (!dateValue) {
        return '';
      }
      const date = new Date(dateValue);
      if (Number.isNaN(date.getTime())) {
        return '';
      }
      const now = new Date();
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      if (year === now.getFullYear()) {
        return `${month}月${day}日`;
      }
      return `${year}年${month}月`;
    },
    removeTag(tag, event) {
      event?.stopPropagation?.();
      event?.preventDefault?.();
      this.tags = this.tags.filter((item) => item !== tag);
      if (!this.tagLimitReached) {
        this.clearTagNotice();
      }
    },
    async submitPost(status, options = {}) {
      if (!this.token) {
        this.redirectToLogin();
        return false;
      }
      const isPublishing = status === 'published';
      const missingTitle = isPublishing && !this.title.trim();
      const missingBoard = isPublishing && !this.boardId;
      this.titleRequiredError = missingTitle;
      this.boardRequiredError = missingBoard;
      if (missingTitle || missingBoard) {
        ElMessage.error('请填写标题并选择版块');
        return false;
      }
      if (this.title.trim().length > this.titleLimit) {
        ElMessage.error(`标题不可超过${this.titleLimit}字`);
        return false;
      }
      if (this.summary.trim().length > this.summaryLimit) {
        ElMessage.error(`摘要不可超过${this.summaryLimit}字`);
        return false;
      }
      if (this.tags.length > this.tagLimit) {
        ElMessage.error(`标签最多选择${this.tagLimit}个`);
        return false;
      }
      if (this.getContentTextLength(this.contentHtml) > this.contentLimit) {
        ElMessage.error(`正文不可超过${this.contentLimit}字`);
        return false;
      }
      if (!this.token) {
        this.redirectToLogin();
        return false;
      }
      this.saving = true;
      const redirectAfterSave = options.redirectAfterSave !== false;
      this.uploadingImage = true;
      let uploadedItems = [];
      let uploadedLocalIds = [];
      let savedThreadId = String(this.editId || '').trim();
      try {
        const submittedContent = await this.buildSubmitContentWithUploadedImages();
        uploadedItems = submittedContent.uploadedItems;
        uploadedLocalIds = submittedContent.uploadedLocalIds;
        const submitContentHtml = this.normalizeContentImageLayout(submittedContent.html);
        const submitBoardId = this.boardId;
        if (!submitBoardId) {
          ElMessage.error('请选择 版块');
          return false;
        }
        const url = this.editId ? `${this.apiBase}/api/threads/${this.editId}` : `${this.apiBase}/api/threads`;
        const method = this.editId ? 'PUT' : 'POST';
        const response = await this.fetchJson(url, {
          method,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.token}`
          },
          body: JSON.stringify({
            title: this.title,
            boardId: submitBoardId,
            summary: this.summary,
            content: submitContentHtml,
            tags: this.tags,
            status
          })
        });
        savedThreadId = String(response?.data?.id || savedThreadId || '').trim();
        this.contentHtml = submitContentHtml;
        if (this.editor) {
          this.editor.commands.setContent(this.contentHtml || '', false);
        }
        this.clearLocalEditorImages(uploadedLocalIds);
        if (this.draftSaveTimer) {
          window.clearTimeout(this.draftSaveTimer);
          this.draftSaveTimer = 0;
        }
        this.suppressDraftPersist = true;
        await this.clearDraftStateForCurrentRoute();
        this.suppressDraftPersist = false;
        this.skipDraftPersistOnUnmount = true;
        ElMessage.success(status === 'draft' ? '草稿已保存' : '已提交审核');
        this.keepUploadedAssets = true;
        if (redirectAfterSave) {
          const postTab = status === 'draft' ? 'draft' : 'pending';
          setTimeout(() => {
            this.allowLeaveOnce = true;
            this.$router.push({ path: '/profile', query: { section: 'posts', postTab } });
          }, 600);
        }
        return true;
      } catch (error) {
        ElMessage.error(String(error?.message || '提交失败，请稍后重试'));
        return false;
      } finally {
        this.uploadingImage = false;
        this.saving = false;
      }
    },
    logout() {
      this.openLeaveConfirm('logout');
    },
    redirectToLogin() {
      this.$router.push({ path: '/login', query: { redirect: this.$route.fullPath } });
    }
  },
  beforeRouteLeave(to, from, next) {
    if (this.allowLeaveOnce) {
      this.allowLeaveOnce = false;
      next();
      return;
    }
    if (!this.hasChanges) {
      next();
      return;
    }
    this.pendingRoute = to;
    this.openLeaveConfirm('route');
    next(false);
  },
  watch: {
    '$route.fullPath': {
      immediate: true,
      async handler() {
        const nextId = this.$route.query.id;
        if (!this.keepUploadedAssets) {
          this.cleanupPendingEditorUploads();
        }
        this.editId = nextId || '';
        this.editStatus = '';
        this.title = '';
        this.boardId = '';
        this.boardInput = '';
        this.boardFocus = false;
        this.boardNotice = '';
        this.summary = '';
        this.tags = [];
        this.tagInput = '';
        this.tagNotice = '';
        this.tagFocus = false;
        this.contentHtml = '';
        this.keepUploadedAssets = false;
        this.pendingEditorUploads = [];
        this.titleRequiredError = false;
        this.boardRequiredError = false;
        this.skipDraftPersistOnUnmount = false;
        this.clearLocalEditorImages();
        this.initialSnapshot = null;
        if (this.editor) {
          this.editor.commands.setContent('', false);
        }
        if (this.editId) {
          await this.fetchEditThread();
          await this.restoreDraftStateForCurrentRoute();
        } else {
          await this.restoreDraftStateForCurrentRoute();
        }
        this.setInitialSnapshot();
      }
    },
    title() {
      this.schedulePersistDraft();
    },
    summary() {
      this.schedulePersistDraft();
    },
    boardId() {
      this.schedulePersistDraft();
    },
    tags: {
      deep: true,
      handler() {
        this.schedulePersistDraft();
      }
    }
  },
  mounted() {
    this.initTheme();
    this.loadAuthFromStorage();
    this.fetchProfile();
    this.fetchBoards();
    this.fetchTagSuggestions();
    this.initEditor();
    document.addEventListener('mousedown', this.handleGlobalPointerDown, true);
    if (this.editId) {
      this.fetchEditThread();
    } else {
      this.setInitialSnapshot();
    }
  },
  beforeUnmount() {
    document.removeEventListener('mousedown', this.handleGlobalPointerDown, true);
    if (this.draftSaveTimer) {
      window.clearTimeout(this.draftSaveTimer);
      this.draftSaveTimer = 0;
    }
    if (!this.skipDraftPersistOnUnmount) {
      this.persistDraftState();
    }
    if (!this.keepUploadedAssets) {
      this.cleanupPendingEditorUploads();
    }
    this.clearLocalEditorImages();
    this.destroyEditor();
  }
};
</script>
