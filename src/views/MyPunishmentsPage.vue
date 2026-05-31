<template>
  <div class="profile-page">
    <section class="profile-shell fade-up">
      <div class="panel profile-card" :class="{ 'profile-card--loading-placeholder': loading }" v-loading="loading">
        <div class="section-title section-title--profile">
          <h3>我的处罚</h3>
          <div>
            <el-button round plain native-type="button" @click="goBack">
              <i class="fa-solid fa-arrow-left" aria-hidden="true"></i>&nbsp;返回
            </el-button>
          </div>
        </div>

        <div class="profile-tabs">
          <el-button
            v-for="tab in tabs"
            :key="tab.key"
            class="profile-tab"
            :class="{ active: activeTab === tab.key }"
            native-type="button"
            @click="setTab(tab.key)"
          >
            <i :class="tab.icon" aria-hidden="true"></i>
            {{ tab.label }}
            <span class="profile-tab__count">{{ tabCounts[tab.key] || 0 }}</span>
          </el-button>
        </div>

        <el-empty
          v-if="!loading && punishments.length === 0"
          class="empty-state-card"
          description="暂无记录"
          :image-size="86"
        />

        <div v-else-if="!loading" class="thread-list">
          <article v-for="item in punishments" :key="item.id" class="thread-item profile-thread-item profile-thread-item--static">
            <h4>{{ item.typeLabel }}处罚</h4>
            <p class="text-muted">原因：{{ item.reason }}</p>
            <div class="thread-meta">
              <span>开始：{{ formatDateTime(item.startsAt) }}</span>
              <span>结束：{{ item.endsAt ? formatDateTime(item.endsAt) : '永久' }}</span>
              <span>剩余：{{ item.status === 'active' ? item.remainingText : '已结束' }}</span>
            </div>
            <div class="profile-thread-actions">
              <el-button
                v-if="item.canAppeal"
                round
                plain
                native-type="button"
                @click="goAppeal(item.id)"
              >
                <i class="fa-regular fa-flag" aria-hidden="true"></i>&nbsp;申述
              </el-button>
              <el-tag v-else-if="item.appealStatus === 'pending'" type="warning" effect="plain">申述中</el-tag>
              <el-tag v-else-if="item.status === 'ended'" type="info" effect="plain">处罚结束</el-tag>
              <el-tag v-else type="success" effect="plain">不可重复申述</el-tag>
            </div>
          </article>
        </div>

        <el-pagination
          v-if="pagination.total > pagination.pageSize"
          class="profile-pagination"
          background
          layout="prev, pager, next, jumper"
          :pager-count="5"
          :total="pagination.total"
          :page-size="pagination.pageSize"
          :current-page="pagination.page"
          @current-change="goPage"
        />
      </div>
    </section>
  </div>
</template>

<script>
import { createBaseData, sharedComputed, sharedMethods } from '../../js/app_spa.js';
import { ElMessage } from 'element-plus';

export default {
  name: 'MyPunishmentsPage',
  data() {
    return {
      ...createBaseData(),
      loading: false,
      activeTab: 'active',
      punishments: [],
      pagination: {
        page: 1,
        pageSize: 10,
        total: 0
      },
      tabCounts: {
        active: 0,
        appealing: 0,
        ended: 0
      }
    };
  },
  computed: {
    ...sharedComputed,
    tabs() {
      return [
        { key: 'active', label: '正在处罚', icon: 'fa-solid fa-lock' },
        { key: 'appealing', label: '申述中', icon: 'fa-regular fa-clock' },
        { key: 'ended', label: '处罚结束', icon: 'fa-solid fa-circle-check' }
      ];
    }
  },
  methods: {
    ...sharedMethods,
    formatDateTime(value) {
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
    goBack() {
      this.$router.push('/profile');
    },
    setTab(tab) {
      if (this.activeTab === tab) {
        return;
      }
      this.activeTab = tab;
      this.pagination.page = 1;
      this.fetchPunishments();
    },
    goPage(page) {
      this.pagination.page = Number(page || 1);
      this.fetchPunishments();
    },
    goAppeal(punishmentId) {
      this.$router.push({ path: '/punishments/appeal', query: { punishmentId } });
    },
    async fetchPunishments() {
      if (!this.token) {
        this.loadAuthFromStorage();
      }
      if (!this.token) {
        this.$router.push({ path: '/login', query: { redirect: this.$route.fullPath || '/punishments' } });
        return;
      }
      this.loading = true;
      try {
        const response = await this.fetchJson(
          `${this.apiBase}/api/punishments?status=${encodeURIComponent(this.activeTab)}&page=${this.pagination.page}&pageSize=${this.pagination.pageSize}`,
          {
            headers: {
              Authorization: `Bearer ${this.token}`
            }
          }
        );
        const data = response?.data || {};
        this.punishments = Array.isArray(data.items) ? data.items : [];
        this.pagination.total = Number(data?.pagination?.total || 0);
      } catch (error) {
        ElMessage.error(String(error?.message || '加载处罚记录失败'));
      } finally {
        this.loading = false;
      }
    },
    async fetchCounts() {
      if (!this.token) {
        return;
      }
      const keys = ['active', 'appealing', 'ended'];
      const next = { active: 0, appealing: 0, ended: 0 };
      await Promise.all(keys.map(async (key) => {
        try {
          const response = await this.fetchJson(
            `${this.apiBase}/api/punishments?status=${encodeURIComponent(key)}&page=1&pageSize=1`,
            {
              headers: {
                Authorization: `Bearer ${this.token}`
              }
            }
          );
          next[key] = Number(response?.data?.pagination?.total || 0);
        } catch (error) {
          next[key] = 0;
        }
      }));
      this.tabCounts = next;
    }
  },
  async mounted() {
    this.initTheme();
    this.loadAuthFromStorage();
    await this.fetchPunishments();
    await this.fetchCounts();
  }
};
</script>
