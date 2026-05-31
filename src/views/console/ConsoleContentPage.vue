<template>
  <section class="panel profile-card console-block">
    <div class="section-title section-title--profile">
      <h3>审核管理</h3>
    </div>

    <div class="console-toolbar">
      <el-input v-model="keyword" placeholder="搜索标题/摘要/作者/帖子ID" clearable @keyup.enter="fetchReviews(1)">
        <template #append>
          <el-button native-type="button" @click="fetchReviews(1)">搜索</el-button>
        </template>
      </el-input>
      <el-select v-model="statusFilter" style="width: 160px;" @change="fetchReviews(1)">
        <el-option label="待审核" value="pending" />
        <el-option label="已驳回" value="rejected" />
        <el-option label="全部" value="all" />
      </el-select>
    </div>

    <el-table :data="threads" border stripe class="console-review-table" v-loading="loading">
      <el-table-column prop="id" label="帖子ID" min-width="220" />
      <el-table-column prop="title" label="标题" min-width="220" />
      <el-table-column prop="authorName" label="作者" min-width="120" />
      <el-table-column label="版块" min-width="140">
        <template #default="scope">
          {{ boardPathText(scope.row) || '-' }}
        </template>
      </el-table-column>
      <el-table-column label="状态" width="110">
        <template #default="scope">
          <el-tag :type="scope.row.status === 'pending' ? 'warning' : 'danger'" effect="plain">
            {{ scope.row.status === 'pending' ? '待审核' : '已驳回' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="提交时间" width="160">
        <template #default="scope">
          {{ formatDateTime(scope.row.createdAt) }}
        </template>
      </el-table-column>
      <el-table-column label="操作" width="250" fixed="right">
        <template #default="scope">
          <div class="review-actions">
            <el-button size="small" plain native-type="button" @click="openDetail(scope.row)">查看</el-button>
            <el-button
              v-if="scope.row.status === 'pending'"
              size="small"
              type="primary"
              plain
              native-type="button"
              :loading="reviewingId === scope.row.id && reviewingAction === 'approve'"
              @click="reviewThread(scope.row, 'approve')"
            >
              通过
            </el-button>
            <el-button
              v-if="scope.row.status === 'pending'"
              size="small"
              type="danger"
              plain
              native-type="button"
              :loading="reviewingId === scope.row.id && reviewingAction === 'reject'"
              @click="openRejectDialog(scope.row)"
            >
              驳回
            </el-button>
          </div>
        </template>
      </el-table-column>
    </el-table>

    <el-pagination
      v-if="pagination.total > pagination.pageSize"
      class="profile-pagination"
      background
      layout="prev, pager, next, jumper"
      :total="pagination.total"
      :page-size="pagination.pageSize"
      :current-page="pagination.page"
      @current-change="fetchReviews"
    />

    <el-drawer
      v-model="detailVisible"
      title="帖子审核详情"
      direction="rtl"
      size="460px"
      append-to-body
      destroy-on-close
      @closed="currentThread = null"
    >
      <div v-if="currentThread" class="review-detail-main">
        <section class="review-section">
          <h4>{{ currentThread.title }}</h4>
          <p class="text-muted">作者：{{ currentThread.authorName }}（{{ currentThread.authorId }}）</p>
          <p class="text-muted">版块：{{ boardPathText(currentThread) || '-' }}</p>
          <p class="text-muted">状态：{{ currentThread.status === 'pending' ? '待审核' : '已驳回' }}</p>
          <p class="text-muted">提交时间：{{ formatDateTime(currentThread.createdAt) }}</p>
        </section>

        <section class="review-section">
          <h4>摘要</h4>
          <p class="text-muted">{{ currentThread.summary || '暂无摘要' }}</p>
        </section>

        <section class="review-section" v-if="currentThread.status === 'rejected'">
          <h4>驳回原因</h4>
          <p class="text-muted">{{ currentThread.reviewRejectReason || '未填写' }}</p>
        </section>
      </div>
    </el-drawer>

    <el-dialog
      v-model="rejectDialogVisible"
      title="驳回帖子"
      width="520px"
      :close-on-click-modal="false"
      append-to-body
      align-center
      destroy-on-close
      @closed="onRejectDialogClosed"
    >
      <div class="profile-form profile-form--vertical">
        <p class="text-muted">帖子：{{ rejectTarget?.title || '-' }}</p>
        <label>
          驳回原因（200字内）
          <el-input v-model="rejectReason" maxlength="200" type="textarea" :rows="4" show-word-limit />
        </label>
      </div>
      <template #footer>
        <el-button plain native-type="button" @click="rejectDialogVisible = false">取消</el-button>
        <el-button type="danger" native-type="button" :loading="rejectSubmitting" @click="submitReject">确认驳回</el-button>
      </template>
    </el-dialog>
  </section>
</template>

<script>
import { createBaseData, sharedMethods } from '../../../js/app_spa.js';
import { ElMessage, ElMessageBox } from 'element-plus';

export default {
  name: 'ConsoleContentPage',
  data() {
    return {
      ...createBaseData(),
      loading: false,
      keyword: '',
      statusFilter: 'pending',
      threads: [],
      pagination: {
        page: 1,
        pageSize: 10,
        total: 0
      },
      detailVisible: false,
      currentThread: null,
      reviewingId: '',
      reviewingAction: '',
      rejectDialogVisible: false,
      rejectTarget: null,
      rejectReason: '',
      rejectSubmitting: false
    };
  },
  methods: {
    ...sharedMethods,
    boardPathText(thread) {
      if (!thread) {
        return '';
      }
      const moduleName = String(thread.moduleName || '').trim();
      const boardName = String(thread.boardName || '').trim();
      if (moduleName && boardName) {
        return `${moduleName}-${boardName}`;
      }
      return boardName || moduleName;
    },
    formatDateTime(value) {
      if (!value) {
        return '-';
      }
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) {
        return '-';
      }
      const yy = String(date.getFullYear()).slice(-2);
      const mm = String(date.getMonth() + 1).padStart(2, '0');
      const dd = String(date.getDate()).padStart(2, '0');
      const hh = String(date.getHours()).padStart(2, '0');
      const mi = String(date.getMinutes()).padStart(2, '0');
      return `${yy}/${mm}/${dd} ${hh}:${mi}`;
    },
    async fetchReviews(page = 1) {
      this.pagination.page = Number(page || 1);
      this.loading = true;
      try {
        const params = new URLSearchParams({
          page: String(this.pagination.page),
          pageSize: String(this.pagination.pageSize),
          keyword: this.keyword,
          status: this.statusFilter
        });
        const response = await this.fetchJson(`${this.apiBase}/api/admin/threads/reviews?${params.toString()}`, {
          headers: { Authorization: `Bearer ${this.token}` }
        });
        const data = response?.data || {};
        this.threads = Array.isArray(data.items) ? data.items : [];
        this.pagination.total = Number(data?.pagination?.total || 0);
        await this.tryOpenThreadFromRoute();
      } catch (error) {
        ElMessage.error(String(error?.message || '加载审核列表失败'));
      } finally {
        this.loading = false;
      }
    },
    async tryOpenThreadFromRoute() {
      const threadId = String(this.$route?.query?.threadId || '').trim();
      if (!threadId) {
        return;
      }
      const target = this.threads.find((item) => String(item?.id || '') === threadId) || null;
      if (!target) {
        return;
      }
      this.openDetail(target);
      this.$router.replace({ path: '/console/content', query: {} });
    },
    openDetail(row) {
      this.currentThread = row || null;
      this.detailVisible = Boolean(this.currentThread);
    },
    async reviewThread(row, action, rejectReason = '') {
      const threadId = String(row?.id || '');
      if (!threadId) {
        return;
      }

      if (action === 'approve') {
        const ok = await ElMessageBox.confirm('确认通过该帖子审核？', '审核通过', {
          confirmButtonText: '通过',
          cancelButtonText: '取消',
          type: 'warning'
        }).then(() => true).catch(() => false);
        if (!ok) {
          return;
        }
      }

      this.reviewingId = threadId;
      this.reviewingAction = action;
      try {
        await this.fetchJson(`${this.apiBase}/api/admin/threads/${encodeURIComponent(threadId)}/review`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.token}`
          },
          body: JSON.stringify({
            action,
            rejectReason
          })
        });
        ElMessage.success(action === 'approve' ? '审核已通过' : '已驳回帖子');
        this.detailVisible = false;
        await this.fetchReviews(this.pagination.page);
      } catch (error) {
        ElMessage.error(String(error?.message || '审核操作失败'));
      } finally {
        this.reviewingId = '';
        this.reviewingAction = '';
      }
    },
    openRejectDialog(row) {
      this.rejectTarget = row || null;
      this.rejectReason = '';
      this.rejectDialogVisible = Boolean(this.rejectTarget);
    },
    onRejectDialogClosed() {
      this.rejectTarget = null;
      this.rejectReason = '';
      this.rejectSubmitting = false;
    },
    async submitReject() {
      const reason = String(this.rejectReason || '').trim();
      if (!reason) {
        ElMessage.warning('请填写驳回原因');
        return;
      }
      this.rejectSubmitting = true;
      try {
        await this.reviewThread(this.rejectTarget, 'reject', reason);
        this.rejectDialogVisible = false;
      } finally {
        this.rejectSubmitting = false;
      }
    }
  },
  mounted() {
    this.loadAuthFromStorage();
    const routeThreadId = String(this.$route?.query?.threadId || '').trim();
    if (routeThreadId) {
      this.keyword = routeThreadId;
      this.statusFilter = 'all';
    }
    this.fetchReviews(1);
  },
  watch: {
    '$route.fullPath'() {
      const routeThreadId = String(this.$route?.query?.threadId || '').trim();
      if (!routeThreadId) {
        return;
      }
      this.keyword = routeThreadId;
      this.statusFilter = 'all';
      this.fetchReviews(1);
    }
  }
};
</script>

<style scoped>
.console-block {
  min-height: 360px;
}

.console-toolbar {
  margin-bottom: 12px;
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: nowrap;
}

.console-toolbar :deep(.el-input) {
  flex: 1 1 auto;
  min-width: 0;
}

.console-toolbar :deep(.el-select) {
  flex: 0 0 160px;
}

.review-actions {
  display: flex;
  gap: 8px;
}

.review-detail-main {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.review-section h4 {
  margin: 0 0 8px;
}

@media (max-width: 980px) {
  .console-toolbar {
    flex-wrap: wrap;
  }
}
</style>
