<template>
  <section class="panel profile-card console-block">
    <div class="section-title section-title--profile">
      <h3>处罚申述</h3>
    </div>

    <div class="console-toolbar">
      <el-input v-model="keyword" placeholder="搜索昵称/用户ID/申述内容" clearable @keyup.enter="fetchAppeals(1)">
        <template #append>
          <el-button native-type="button" @click="fetchAppeals(1)">搜索</el-button>
        </template>
      </el-input>
    </div>

    <el-table :data="appeals" border stripe class="console-appeal-table" v-loading="loading" :row-class-name="appealRowClassName" @row-click="openDrawer">
      <el-table-column prop="userId" label="用户ID" min-width="220" />
      <el-table-column prop="nickname" label="昵称" min-width="140" />
      <el-table-column prop="typeLabel" label="处罚类型" width="110" />
      <el-table-column label="申述时间" width="160">
        <template #default="scope">
          {{ formatDateTime(scope.row.appealCreatedAt) }}
        </template>
      </el-table-column>
      <el-table-column label="处罚剩余" width="130">
        <template #default="scope">
          {{ scope.row.remainingText || '-' }}
        </template>
      </el-table-column>
      <el-table-column label="操作" width="100" fixed="right">
        <template #default="scope">
          <el-button size="small" plain native-type="button" @click.stop="openDrawer(scope.row)">查看</el-button>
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
      @current-change="fetchAppeals"
    />

    <el-drawer
      v-model="drawerVisible"
      title="申述详情"
      direction="rtl"
      size="460px"
      append-to-body
      destroy-on-close
      @closed="onDrawerClosed"
    >
      <div class="appeal-drawer-main">
        <section class="appeal-section">
          <h4>用户信息</h4>
          <p class="text-muted">用户：{{ selectedAppeal?.nickname || '-' }}（{{ selectedAppeal?.userId || '-' }}）</p>
          <p class="text-muted">处罚：{{ selectedAppeal?.typeLabel || '-' }}</p>
          <p class="text-muted">申述时间：{{ formatDateTime(selectedAppeal?.appealCreatedAt) }}</p>
        </section>

        <section class="appeal-section">
          <h4>处罚信息</h4>
          <p class="text-muted">处罚原因：{{ selectedAppeal?.reason || '-' }}</p>
          <p class="text-muted">处罚剩余：{{ selectedAppeal?.remainingText || '-' }}</p>
          <p class="text-muted">处罚结束：{{ selectedAppeal?.endsAt ? formatDateTime(selectedAppeal?.endsAt) : '永久' }}</p>
        </section>

        <section class="appeal-section">
          <h4>申述信息</h4>
          <p class="text-muted" style="white-space: pre-wrap;">{{ selectedAppeal?.appealReason || '-' }}</p>
          <div class="appeal-evidence-grid" v-if="selectedAppeal?.appealEvidence?.length">
            <a v-for="(url, index) in selectedAppeal.appealEvidence" :key="`${url}-${index}`" target="_blank" rel="noopener noreferrer" class="appeal-evidence-item">
        
              <el-image lazy :src="url" :max-scale="7" :scale="0.5"
                  :min-scale="0.5" :preview-src-list="selectedAppeal?.appealEvidence || []" show-progress :initial-index="index" fit="contain" />
            </a>
          </div>
          <p v-else class="text-muted">无证据图片</p>
        </section>

        <div class="appeal-actions">
          <el-button
            type="primary"
            plain
            native-type="button"
            :loading="submittingAction === 'approve'"
            @click="reviewAppeal('approve')"
          >
            结束处罚
          </el-button>
          <el-button
            type="danger"
            plain
            native-type="button"
            :loading="submittingAction === 'reject'"
            @click="reviewAppeal('reject')"
          >
            驳回申述
          </el-button>
        </div>
      </div>
    </el-drawer>
  </section>
</template>

<script>
import { createBaseData, sharedMethods } from '../../../js/app_spa.js';
import { ElMessage, ElMessageBox } from 'element-plus';

export default {
  name: 'ConsoleAppealsPage',
  data() {
    return {
      ...createBaseData(),
      loading: false,
      keyword: '',
      appeals: [],
      pagination: {
        page: 1,
        pageSize: 10,
        total: 0
      },
      drawerVisible: false,
      selectedAppeal: null,
      submittingAction: '',
      highlightedAppealId: '',
      highlightTimer: null
    };
  },
  methods: {
    ...sharedMethods,
    appealRowClassName({ row }) {
      if (!row || !this.highlightedAppealId) {
        return '';
      }
      return String(row.id || '') === String(this.highlightedAppealId) ? 'console-appeal-row--highlight' : '';
    },
    highlightAppealRow(appealId) {
      const safeId = String(appealId || '').trim();
      if (!safeId) {
        return;
      }
      this.highlightedAppealId = safeId;
      if (this.highlightTimer) {
        clearTimeout(this.highlightTimer);
      }
      this.highlightTimer = window.setTimeout(() => {
        this.highlightedAppealId = '';
        this.highlightTimer = null;
      }, 2200);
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
    async fetchAppeals(page = 1) {
      this.pagination.page = Number(page || 1);
      this.loading = true;
      try {
        const response = await this.fetchJson(
          `${this.apiBase}/api/admin/punishments/appeals?keyword=${encodeURIComponent(this.keyword)}&page=${this.pagination.page}&pageSize=${this.pagination.pageSize}`,
          {
            headers: { Authorization: `Bearer ${this.token}` }
          }
        );
        const data = response?.data || {};
        this.appeals = Array.isArray(data.items) ? data.items : [];
        this.pagination.total = Number(data?.pagination?.total || 0);
        if (this.selectedAppeal?.id) {
          const found = this.appeals.find((item) => String(item.id) === String(this.selectedAppeal.id));
          this.selectedAppeal = found || null;
          if (!this.selectedAppeal) {
            this.drawerVisible = false;
          }
        }
      } catch (error) {
        ElMessage.error(String(error?.message || '加载申述失败'));
      } finally {
        this.loading = false;
      }
    },
    async tryOpenAppealFromRoute() {
      const openReview = String(this.$route?.query?.openReview || '').trim() === '1';
      const appealId = String(this.$route?.query?.appealId || '').trim();
      if (!openReview || !appealId) {
        return;
      }

      let target = this.appeals.find((item) => String(item?.id || '') === appealId) || null;
      if (!target) {
        this.keyword = appealId;
        await this.fetchAppeals(1);
        target = this.appeals.find((item) => String(item?.id || '') === appealId) || null;
      }
      if (!target) {
        ElMessage.warning('未找到对应申述，可能已被处理');
        this.$router.replace({ path: '/console/appeals' });
        return;
      }
      this.openDrawer(target);
      this.$router.replace({
        path: '/console/appeals',
        query: { appealId }
      });
    },
    openDrawer(row) {
      if (!row) {
        return;
      }
      this.selectedAppeal = row;
      this.drawerVisible = true;
    },
    onDrawerClosed() {
      this.selectedAppeal = null;
      this.submittingAction = '';
    },
    async reviewAppeal(action) {
      if (!this.selectedAppeal?.id || !['approve', 'reject'].includes(action) || this.submittingAction) {
        return;
      }
      const isApprove = action === 'approve';
      let rejectReason = '';
      if (isApprove) {
        const confirmed = await ElMessageBox.confirm(
          '确认通过该申述并结束对应处罚吗？',
          '结束处罚确认',
          {
            confirmButtonText: '确认',
            cancelButtonText: '取消',
            type: 'warning'
          }
        ).then(() => true).catch(() => false);
        if (!confirmed) {
          return;
        }
      } else {
        const promptResult = await ElMessageBox.prompt(
          '请输入驳回原因（最多200字）',
          '驳回申述',
          {
            confirmButtonText: '确认驳回',
            cancelButtonText: '取消',
            inputType: 'textarea',
            inputPlaceholder: '请填写具体驳回原因',
            inputValidator: (value) => {
              const text = String(value || '').trim();
              if (!text) {
                return '驳回原因不能为空';
              }
              if (Array.from(text).length > 200) {
                return '驳回原因不能超过200字';
              }
              return true;
            }
          }
        ).catch(() => null);
        if (!promptResult) {
          return;
        }
        rejectReason = String(promptResult.value || '').trim();
      }

      this.submittingAction = action;
      const reviewedAppealId = String(this.selectedAppeal.id || '').trim();
      try {
        await this.fetchJson(`${this.apiBase}/api/admin/punishments/${encodeURIComponent(this.selectedAppeal.id)}/appeal/review`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.token}`
          },
          body: JSON.stringify({ action, rejectReason })
        });
        ElMessage.success(isApprove ? '已结束处罚' : '已驳回申述');
        this.drawerVisible = false;
        await this.fetchAppeals(this.pagination.page);
        if (reviewedAppealId && this.appeals.some((item) => String(item?.id || '') === reviewedAppealId)) {
          this.highlightAppealRow(reviewedAppealId);
        }
        if (String(this.$route?.query?.appealId || '').trim() === reviewedAppealId) {
          this.$router.replace({ path: '/console/appeals' });
        }
      } catch (error) {
        ElMessage.error(String(error?.message || '操作失败'));
      } finally {
        this.submittingAction = '';
      }
    }
  },
  async mounted() {
    this.initTheme();
    this.loadAuthFromStorage();
    if (!this.token) {
      this.$router.push({ path: '/login', query: { redirect: this.$route.fullPath || '/console/appeals' } });
      return;
    }
    await this.fetchAppeals(1);
    await this.tryOpenAppealFromRoute();
  },
  beforeUnmount() {
    if (this.highlightTimer) {
      clearTimeout(this.highlightTimer);
      this.highlightTimer = null;
    }
  },
  watch: {
    '$route.query': {
      deep: false,
      handler() {
        this.tryOpenAppealFromRoute();
      }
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
}

.appeal-drawer-main {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.appeal-section {
  border: 1px solid var(--el-border-color-light);
  border-radius: 12px;
  padding: 12px;
}

.appeal-section h4 {
  margin: 0 0 8px;
  font-size: 15px;
}

.appeal-evidence-grid {
  margin-top: 8px;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.appeal-evidence-item {
  display: block;
  width: 100%;
  aspect-ratio: 1 / 1;
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid var(--el-border-color-light);
}

.appeal-evidence-item img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.appeal-actions {
  display: flex;
  gap: 10px;
}

:deep(.console-appeal-row--highlight) {
  --el-table-tr-bg-color: rgba(99, 164, 255, 0.14);
}
</style>
