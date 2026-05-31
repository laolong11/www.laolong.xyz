<template>
  <section class="panel profile-card console-block">
    <div class="section-title section-title--profile">
      <h3>用户管理</h3>
    </div>

    <div v-if="!isAdmin" class="side-card">
      <p class="text-muted">仅管理员可使用该页面</p>
    </div>

    <div v-else>
      <div class="console-toolbar">
        <el-input v-model="keyword" placeholder="搜索昵称或用户ID" clearable @keyup.enter="fetchUsers(1)">
          <template #append>
            <el-button native-type="button" @click="fetchUsers(1)">搜索</el-button>
          </template>
        </el-input>
        <el-select v-model="punishStatusFilter" style="width: 180px;" @change="fetchUsers(1)">
          <el-option label="全部状态" value="all" />
          <el-option label="禁言中" value="chat" />
          <el-option label="禁止发帖中" value="post" />
        </el-select>
      </div>

      <el-table :data="users" border stripe class="console-user-table" v-loading="loading">
        <el-table-column prop="id" label="用户ID" min-width="220" />
        <el-table-column prop="nickname" label="昵称" min-width="160" />
        <el-table-column prop="role" label="角色" width="140" />
        <el-table-column label="处罚状态" width="260" fixed="right">
          <template #default="scope">
            <div class="punish-split">
              <div class="punish-split__header">聊天</div>
              <div class="punish-split__header">帖子</div>

              <div class="punish-split__cell">
                <el-tag :type="scope.row.chatPunished ? 'danger' : 'info'" effect="plain">
                  {{ scope.row.chatPunished ? '禁言中' : '正常' }}
                </el-tag>
                <p class="text-muted punish-time">{{ punishRemainingText(scope.row.chatEndsAt, scope.row.chatPunished) }}</p>
              </div>
              <div class="punish-split__cell">
                <el-tag :type="scope.row.postPunished ? 'danger' : 'info'" effect="plain">
                  {{ scope.row.postPunished ? '禁止发帖中' : '正常' }}
                </el-tag>
                <p class="text-muted punish-time">{{ punishRemainingText(scope.row.postEndsAt, scope.row.postPunished) }}</p>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="110" fixed="right">
          <template #default="scope">
            <el-button size="small" plain native-type="button" @click="openActionDrawer(scope.row)">管理</el-button>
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
        @current-change="fetchUsers"
      />

      <el-dialog
        v-model="punishDialogVisible"
        title="用户处罚"
        width="460px"
        :close-on-click-modal="false"
        append-to-body
        align-center
        destroy-on-close
        @closed="onPunishDialogClosed"
      >
        <div class="profile-form profile-form--vertical">
          <p class="text-muted punish-target-text">
            用户：{{ punishTarget?.nickname || '-' }}（{{ punishTarget?.id || '-' }}）
          </p>
          <label>
            处罚类型
            <el-input :model-value="punishType === 'chat' ? '禁止聊天' : '禁止发帖'" disabled />
          </label>
          <label>
            处罚时长
            <el-select v-model="punishPreset" class="form-control">
              <el-option label="1天" value="1d" />
              <el-option label="5天" value="5d" />
              <el-option label="10天" value="10d" />
              <el-option label="1个月" value="1m" />
              <el-option label="自定义" value="custom" />
              <el-option label="永久" value="permanent" />
            </el-select>
          </label>
          <div v-if="punishPreset === 'custom'" class="action-row">
            <el-input-number v-model="customValue" :min="1" :step="1" />
            <el-select v-model="customUnit" style="width: 120px;">
              <el-option label="小时" value="hour" />
              <el-option label="天" value="day" />
              <el-option label="年" value="year" />
            </el-select>
          </div>
          <label>
            处罚原因（200字内）
            <el-input v-model="punishReason" maxlength="200" type="textarea" :rows="4" />
          </label>
        </div>
        <template #footer>
          <el-button plain native-type="button" @click="punishDialogVisible = false">取消</el-button>
          <el-button type="primary" native-type="button" :loading="punishSubmitting" @click="submitPunishment">确认处罚</el-button>
        </template>
      </el-dialog>

      <el-dialog
        v-model="moderatorDialogVisible"
        title="版主操作确认"
        width="520px"
        :close-on-click-modal="false"
        append-to-body
        align-center
        destroy-on-close
        @closed="onModeratorDialogClosed"
      >
        <div class="moderator-confirm-main">
          <h3>{{ moderatorAction === 'remove' ? '确认取消版主' : '确认任命版主' }}</h3>
          <p class="text-muted">用户：{{ moderatorTargetUser?.nickname || '-' }}（{{ moderatorTargetUser?.id || '-' }}）</p>
          <p class="text-muted">版块：{{ moderatorTargetModule?.title || '-' }}</p>
          <p class="text-muted">
            {{ moderatorAction === 'remove' ? '该操作将取消该用户对应版块版主权限' : '该操作将任命该用户为该版块版主' }}
          </p>
          <div class="moderator-confirm-actions">
            <el-button plain native-type="button" @click="moderatorDialogVisible = false">取消</el-button>
            <el-button type="primary" native-type="button" :loading="moderatorSubmitting" @click="confirmModeratorAction">
              确认
            </el-button>
          </div>
        </div>
      </el-dialog>

      <el-drawer
        v-model="actionDrawerVisible"
        title="用户管理操作"
        direction="rtl"
        size="420px"
        append-to-body
        :with-header="true"
        destroy-on-close
        @closed="onActionDrawerClosed"
      >
        <div class="action-drawer-main">
          <section class="action-section">
            <h4 class="action-section__title">用户信息</h4>
            <p class="text-muted">用户：{{ actionTargetUser?.nickname || '-' }}（{{ actionTargetUser?.id || '-' }}）</p>
            <p class="text-muted">当前版块：{{ actionTargetUser?.moduleTitle || '未任命' }}</p>
          </section>

          <section class="action-section">
            <h4 class="action-section__title">版主操作</h4>
            <div class="profile-form profile-form--vertical">
              <label>
                任命版块
                <el-select
                  v-model="actionTargetUser._moduleId"
                  placeholder="未选择"
                  :disabled="Boolean(actionTargetUser?.moduleId)"
                >
                  <el-option
                    v-for="module in availableModules(actionTargetUser || {})"
                    :key="module.id"
                    :label="module.title"
                    :value="module.id"
                  />
                </el-select>
              </label>
            </div>

            <div class="action-row">
              <el-button
                plain
                native-type="button"
                :disabled="Boolean(actionTargetUser?.moduleId)"
                @click="appointModerator(actionTargetUser)"
              >
                {{ actionTargetUser?.moduleId ? '已任命' : '任命版主' }}
              </el-button>
              <el-button
                v-if="actionTargetUser?.moduleId"
                plain
                native-type="button"
                @click="removeModerator(actionTargetUser)"
              >
                取消版主
              </el-button>
            </div>
          </section>

          <section class="action-section">
            <h4 class="action-section__title">处罚操作</h4>
            <div class="punish-split punish-split--actions">
              <div class="punish-split__header">聊天</div>
              <div class="punish-split__header">帖子</div>

              <div class="punish-split__cell">
                <p class="text-muted punish-time">状态：{{ punishRemainingText(actionTargetUser?.chatEndsAt, actionTargetUser?.chatPunished) }}</p>
                <el-button
                  plain
                  native-type="button"
                  :disabled="Boolean(actionTargetUser?.chatPunished)"
                  @click="openPunishDialog(actionTargetUser, 'chat')"
                >
                  禁止聊天
                </el-button>
                <el-button
                  v-if="actionTargetUser?.chatPunished"
                  plain
                  native-type="button"
                  :loading="endingPunishmentType === 'chat'"
                  @click="endPunishment(actionTargetUser, 'chat')"
                >
                  结束禁言
                </el-button>
              </div>

              <div class="punish-split__cell">
                <p class="text-muted punish-time">状态：{{ punishRemainingText(actionTargetUser?.postEndsAt, actionTargetUser?.postPunished) }}</p>
                <el-button
                  plain
                  native-type="button"
                  :disabled="Boolean(actionTargetUser?.postPunished)"
                  @click="openPunishDialog(actionTargetUser, 'post')"
                >
                  禁止发帖
                </el-button>
                <el-button
                  v-if="actionTargetUser?.postPunished"
                  plain
                  native-type="button"
                  :loading="endingPunishmentType === 'post'"
                  @click="endPunishment(actionTargetUser, 'post')"
                >
                  结束发帖
                </el-button>
              </div>
            </div>
          </section>
        </div>
      </el-drawer>
    </div>
  </section>
</template>

<script>
import { createBaseData, sharedMethods } from '../../../js/app_spa.js';
import { ElMessage, ElMessageBox } from 'element-plus';

export default {
  name: 'ConsoleUsersPage',
  data() {
    return {
      ...createBaseData(),
      loading: false,
      keyword: '',
      punishStatusFilter: 'all',
      users: [],
      modules: [],
      pagination: {
        page: 1,
        pageSize: 10,
        total: 0
      },
      punishDialogVisible: false,
      punishTarget: null,
      punishType: 'post',
      punishPreset: '1d',
      customValue: 1,
      customUnit: 'day',
      punishReason: '',
      punishSubmitting: false,
      moderatorDialogVisible: false,
      moderatorAction: 'appoint',
      moderatorTargetUser: null,
      moderatorTargetModule: null,
      moderatorSubmitting: false,
      actionDrawerVisible: false,
      actionTargetUser: null,
      endingPunishmentType: ''
    };
  },
  computed: {
    isAdmin() {
      return String(this.currentUser?.role || '') === 'admin';
    }
  },
  methods: {
    ...sharedMethods,
    async fetchModules() {
      const response = await this.fetchJson(`${this.apiBase}/api/admin/modules`, {
        headers: { Authorization: `Bearer ${this.token}` }
      });
      this.modules = Array.isArray(response?.data) ? response.data : [];
    },
    availableModules(user) {
      const currentUserId = String(user?.id || '').trim();
      return this.modules.filter((module) => {
        const moderatorId = String(module?.moderator?.id || '');
        return !moderatorId || (currentUserId && moderatorId === currentUserId);
      });
    },
    openActionDrawer(user) {
      if (!user) {
        return;
      }
      this.actionTargetUser = user;
      this.actionDrawerVisible = true;
    },
    onActionDrawerClosed() {
      this.actionTargetUser = null;
    },
    punishRemainingText(endsAt, punished) {
      if (!punished) {
        return '状态：正常';
      }
      if (!endsAt) {
        return '剩余：永久';
      }
      const ends = new Date(endsAt).getTime();
      if (!Number.isFinite(ends)) {
        return '剩余：处理中';
      }
      const diff = ends - Date.now();
      if (diff <= 0) {
        return '剩余：即将结束';
      }
      const totalMinutes = Math.ceil(diff / 60000);
      const days = Math.floor(totalMinutes / (24 * 60));
      const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
      const minutes = totalMinutes % 60;
      if (days > 0) {
        return `剩余：${days}天${hours}小时`;
      }
      if (hours > 0) {
        return `剩余：${hours}小时${minutes}分钟`;
      }
      return `剩余：${Math.max(1, minutes)}分钟`;
    },
    async fetchUsers(page = 1) {
      if (!this.isAdmin) {
        return;
      }
      this.pagination.page = Number(page || 1);
      this.loading = true;
      try {
        const response = await this.fetchJson(
          `${this.apiBase}/api/admin/users?keyword=${encodeURIComponent(this.keyword)}&punishStatus=${encodeURIComponent(this.punishStatusFilter)}&page=${this.pagination.page}&pageSize=${this.pagination.pageSize}`,
          {
            headers: { Authorization: `Bearer ${this.token}` }
          }
        );
        const data = response?.data || {};
        const items = Array.isArray(data.items) ? data.items : [];
        this.users = items.map((row) => ({
          ...row,
          _moduleId: row.moduleId || ''
        }));
        if (this.actionTargetUser?.id) {
          const found = this.users.find((item) => String(item.id) === String(this.actionTargetUser.id));
          this.actionTargetUser = found || null;
          if (!this.actionTargetUser) {
            this.actionDrawerVisible = false;
          }
        }
        this.pagination.total = Number(data?.pagination?.total || 0);
      } catch (error) {
        ElMessage.error(String(error?.message || '加载用户失败'));
      } finally {
        this.loading = false;
      }
    },
    async appointModerator(user) {
      this.punishDialogVisible = false;
      const moduleId = String(user?._moduleId || '').trim();
      if (!moduleId) {
        ElMessage.warning('请先选择版块');
        return;
      }
      const module = this.modules.find((item) => String(item.id || '') === moduleId) || null;
      this.moderatorAction = 'appoint';
      this.moderatorTargetUser = user;
      this.moderatorTargetModule = module;
      this.actionDrawerVisible = false;
      this.moderatorDialogVisible = true;
    },
    async removeModerator(user) {
      this.punishDialogVisible = false;
      const moduleId = String(user?.moduleId || '').trim();
      if (!moduleId) {
        ElMessage.warning('该用户当前不是版块版主');
        return;
      }
      const module = this.modules.find((item) => String(item.id || '') === moduleId) || {
        id: moduleId,
        title: user.moduleTitle || '未知版块'
      };
      this.moderatorAction = 'remove';
      this.moderatorTargetUser = user;
      this.moderatorTargetModule = module;
      this.actionDrawerVisible = false;
      this.moderatorDialogVisible = true;
    },
    async confirmModeratorAction() {
      if (!this.moderatorTargetModule?.id || !this.moderatorTargetUser?.id || this.moderatorSubmitting) {
        return;
      }
      this.moderatorSubmitting = true;
      try {
        await this.fetchJson(`${this.apiBase}/api/admin/modules/${encodeURIComponent(this.moderatorTargetModule.id)}/moderator`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.token}`
          },
          body: JSON.stringify({ userId: this.moderatorAction === 'remove' ? '' : this.moderatorTargetUser.id })
        });
        ElMessage.success(this.moderatorAction === 'remove' ? '已取消任命' : '任命成功');
        this.moderatorDialogVisible = false;
        await this.fetchModules();
        await this.fetchUsers(this.pagination.page);
      } catch (error) {
        ElMessage.error(String(error?.message || (this.moderatorAction === 'remove' ? '取消任命失败' : '任命失败')));
      } finally {
        this.moderatorSubmitting = false;
      }
    },
    openPunishDialog(user, type) {
      if (!user) {
        return;
      }
      if (type === 'chat' && user.chatPunished) {
        ElMessage.warning('该用户当前已在禁言中');
        return;
      }
      if (type === 'post' && user.postPunished) {
        ElMessage.warning('该用户当前已被禁止发帖');
        return;
      }
      this.moderatorDialogVisible = false;
      this.actionDrawerVisible = false;
      this.punishTarget = user;
      this.punishType = type;
      this.punishPreset = '1d';
      this.customValue = 1;
      this.customUnit = 'day';
      this.punishReason = '';
      this.punishDialogVisible = true;
    },
    async submitPunishment() {
      if (!this.punishTarget || this.punishSubmitting) {
        return;
      }
      if (!String(this.punishReason || '').trim()) {
        ElMessage.warning('请填写处罚原因');
        return;
      }
      this.punishSubmitting = true;
      try {
        await this.fetchJson(`${this.apiBase}/api/admin/users/${encodeURIComponent(this.punishTarget.id)}/punishments`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.token}`
          },
          body: JSON.stringify({
            type: this.punishType,
            reason: this.punishReason,
            preset: this.punishPreset,
            customValue: this.customValue,
            customUnit: this.customUnit
          })
        });
        ElMessage.success('处罚成功');
        this.punishDialogVisible = false;
        await this.fetchUsers(this.pagination.page);
      } catch (error) {
        ElMessage.error(String(error?.message || '处罚失败'));
      } finally {
        this.punishSubmitting = false;
      }
    },
    async endPunishment(user, type) {
      if (!user?.id || !['post', 'chat'].includes(String(type || ''))) {
        return;
      }
      if (this.endingPunishmentType) {
        return;
      }
      const targetLabel = type === 'chat' ? '禁言' : '发帖处罚';
      try {
        await ElMessageBox.confirm(
          `确认结束该用户当前${targetLabel}吗？`,
          '结束处罚确认',
          {
            confirmButtonText: '确认结束',
            cancelButtonText: '取消',
            type: 'warning'
          }
        );
      } catch (error) {
        return;
      }
      this.endingPunishmentType = type;
      try {
        await this.fetchJson(`${this.apiBase}/api/admin/users/${encodeURIComponent(user.id)}/punishments/end`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.token}`
          },
          body: JSON.stringify({ type })
        });
        ElMessage.success(type === 'chat' ? '已结束禁言' : '已结束发帖处罚');
        await this.fetchUsers(this.pagination.page);
      } catch (error) {
        ElMessage.error(String(error?.message || '结束处罚失败'));
      } finally {
        this.endingPunishmentType = '';
      }
    },
    onPunishDialogClosed() {
      this.punishTarget = null;
      this.punishType = 'post';
      this.punishPreset = '1d';
      this.customValue = 1;
      this.customUnit = 'day';
      this.punishReason = '';
      this.punishSubmitting = false;
    },
    onModeratorDialogClosed() {
      this.moderatorSubmitting = false;
      this.moderatorAction = 'appoint';
      this.moderatorTargetUser = null;
      this.moderatorTargetModule = null;
    }
  },
  async mounted() {
    this.initTheme();
    this.loadAuthFromStorage();
    if (!this.token) {
      this.$router.push({ path: '/login', query: { redirect: this.$route.fullPath || '/console/users' } });
      return;
    }
    if (!this.isAdmin) {
      return;
    }
    await this.fetchModules();
    await this.fetchUsers(1);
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
}

.console-user-table {
  margin-top: 10px;
  width: 100%;
}

.action-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

.action-row--stack {
  margin-top: 8px;
}

.punish-split {
  display: grid;
  grid-template-columns: 1fr 1fr;
}

.punish-split__header {
  padding: 0 8px 6px;
  font-size: 12px;
  font-weight: 600;
  color: var(--el-text-color-secondary);
}

.punish-split__header:nth-child(2) {
  border-left: 1px solid var(--el-border-color-light);
}

.punish-split__cell {
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.punish-split__cell:nth-child(4),
.punish-split__cell:nth-child(3) {
  border-top: 1px solid var(--el-border-color-light);
}

.punish-split__cell:nth-child(4) {
  border-left: 1px solid var(--el-border-color-light);
}

.punish-split--actions .punish-split__cell {
  gap: 10px;
}

.punish-time {
  margin: 0 0 4px;
  font-size: 12px;
  line-height: 1.35;
}

.action-drawer-main {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.action-section {
  border: 1px solid var(--el-border-color-light);
  border-radius: 12px;
  padding: 12px;
  background: var(--el-fill-color-blank);
}

.action-section__title {
  margin: 0 0 8px;
  font-size: 15px;
  font-weight: 600;
}

.punish-target-text {
  margin: 0 0 8px;
}

.moderator-confirm-main {
  padding: 4px 2px;
}

.moderator-confirm-actions {
  margin-top: 18px;
  display: flex;
  gap: 10px;
}

@media (max-width: 980px) {
  .console-toolbar {
    flex-wrap: wrap;
  }

  .action-row {
    gap: 8px;
  }
}
</style>
