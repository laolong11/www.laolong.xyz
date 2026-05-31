<template>
  <section class="panel profile-card console-block">
    <div class="section-title section-title--profile">
      <h3>控制台总览</h3>
    </div>

    <div class="overview-actions">
      <el-button plain native-type="button" :loading="loading" @click="fetchOverview">刷新数据</el-button>
      <span class="text-muted">更新时间：{{ formatDateTime(lastUpdatedAt) }}</span>
    </div>

    <div class="console-section">
      <h4 class="console-section__title">站点状态</h4>
      <div class="console-grid console-grid--status">
        <article class="side-card metric-card">
          <p class="metric-card__label">在线用户数量</p>
          <strong class="metric-card__value">{{ formatCount(siteStats.onlineUsers) }}</strong>
        </article>
        <article class="side-card metric-card">
          <p class="metric-card__label">全部帖子数量</p>
          <strong class="metric-card__value">{{ formatCount(siteStats.totalThreads) }}</strong>
        </article>
        <article class="side-card metric-card">
          <p class="metric-card__label">回复数量</p>
          <strong class="metric-card__value">{{ formatCount(siteStats.totalReplies) }}</strong>
        </article>
      </div>
    </div>

    <div class="console-section">
      <h4 class="console-section__title">待处理事项</h4>
      <div class="console-grid console-grid--todo">
        <button class="side-card metric-card metric-card--clickable" type="button" @click="goToAppeals">
          <p class="metric-card__label">待处罚申述数量</p>
          <strong class="metric-card__value">{{ formatCount(pendingStats.pendingAppeals) }}</strong>
          <p class="metric-card__hint">点击进入处罚申述</p>
        </button>
        <button class="side-card metric-card metric-card--clickable" type="button" @click="goToContentReview">
          <p class="metric-card__label">待审核内容数量</p>
          <strong class="metric-card__value">{{ formatCount(pendingStats.pendingContentReviews) }}</strong>
          <p class="metric-card__hint">点击进入内容审核</p>
        </button>
      </div>
    </div>
  </section>
</template>

<script>
import { createBaseData, sharedMethods } from '../../../js/app_spa.js';
import { ElMessage } from 'element-plus';

export default {
  name: 'ConsoleOverviewPage',
  data() {
    return {
      ...createBaseData(),
      loading: false,
      lastUpdatedAt: '',
      siteStats: {
        onlineUsers: null,
        totalThreads: null,
        totalReplies: null
      },
      pendingStats: {
        pendingAppeals: null,
        pendingContentReviews: null
      }
    };
  },
  methods: {
    ...sharedMethods,
    formatCount(value) {
      const num = Number(value);
      if (!Number.isFinite(num) || num < 0) {
        return '--';
      }
      return num.toLocaleString('zh-CN');
    },
    formatDateTime(value) {
      if (!value) {
        return '--';
      }
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) {
        return '--';
      }
      const yy = String(date.getFullYear()).slice(-2);
      const mm = String(date.getMonth() + 1).padStart(2, '0');
      const dd = String(date.getDate()).padStart(2, '0');
      const hh = String(date.getHours()).padStart(2, '0');
      const mi = String(date.getMinutes()).padStart(2, '0');
      const ss = String(date.getSeconds()).padStart(2, '0');
      return `${yy}/${mm}/${dd} ${hh}:${mi}:${ss}`;
    },
    async fetchOverview() {
      this.loading = true;
      try {
        const [siteRes, appealsRes, reviewsRes] = await Promise.all([
          this.fetchJson(`${this.apiBase}/api/stats`),
          this.fetchJson(`${this.apiBase}/api/admin/punishments/appeals?page=1&pageSize=1`, {
            headers: { Authorization: `Bearer ${this.token}` }
          }),
          this.fetchJson(`${this.apiBase}/api/admin/threads/reviews?page=1&pageSize=1&status=pending`, {
            headers: { Authorization: `Bearer ${this.token}` }
          })
        ]);

        this.siteStats.onlineUsers = Number(siteRes?.data?.online || 0);
        this.siteStats.totalThreads = Number(siteRes?.data?.threads || 0);
        this.siteStats.totalReplies = Number(siteRes?.data?.replies || 0);

        this.pendingStats.pendingAppeals = Number(appealsRes?.data?.pagination?.total || 0);
        this.pendingStats.pendingContentReviews = Number(reviewsRes?.data?.pagination?.total || 0);
        this.lastUpdatedAt = new Date().toISOString();
      } catch (error) {
        ElMessage.error(String(error?.message || '加载总览数据失败'));
      } finally {
        this.loading = false;
      }
    },
    goToAppeals() {
      this.$router.push('/console/appeals');
    },
    goToContentReview() {
      this.$router.push('/console/content');
    }
  },
  mounted() {
    this.loadAuthFromStorage();
    this.fetchOverview();
  }
};
</script>

<style scoped>
.console-block {
  min-height: 360px;
}

.overview-actions {
  margin-bottom: 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.console-section + .console-section {
  margin-top: 14px;
}

.console-section__title {
  margin: 0 0 8px;
  font-size: 15px;
}

.console-grid {
  display: grid;
  gap: 12px;
}

.console-grid--status {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.console-grid--todo {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.metric-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.metric-card__label {
  margin: 0;
  color: var(--profile-text-muted, #667085);
  font-size: 13px;
}

.metric-card__value {
  font-size: 26px;
  line-height: 1.2;
  color: var(--profile-text-main, #0f172a);
}

.metric-card__hint {
  margin: 0;
  font-size: 13px;
  color: var(--el-color-primary);
}

.metric-card--clickable {
  text-align: left;
  cursor: pointer;
  border: 1px solid var(--el-border-color-light);
  background: var(--profile-card-bg, #fff);
  border-radius: 12px;
  padding: 14px;
  transition: border-color .2s ease, transform .2s ease, box-shadow .2s ease;
}

.metric-card--clickable:hover,
.metric-card--clickable:focus-visible {
  border-color: var(--el-color-primary-light-5);
  box-shadow: 0 6px 18px rgba(0, 0, 0, .08);
  transform: translateY(-1px);
  outline: none;
}

@media (max-width: 980px) {
  .console-grid--status,
  .console-grid--todo {
    grid-template-columns: 1fr;
  }
}
</style>
