<template>
  <div class="user-profile-page">
    <section class="profile-shell fade-up">
      <div class="profile-layout">
        <aside class="panel profile-card profile-sidebar">
          <div class="profile-user" v-if="targetUser">
            <span class="profile-avatar-wrap">
              <img class="profile-avatar" :src="targetUser.avatarUrl" alt="头像" />
              <span v-if="targetUser.online" class="thread-author__status" aria-label="在线"></span>
            </span>
            <div class="profile-user__name">
              <span v-if="targetUser.prefix" class="user-prefix" :style="prefixStyle(targetUser.prefix)">{{
                targetUser.prefix.label }}</span>
              {{ targetUser.nickname }}
            </div>
            <div class="profile-follow-stats">
              <span>关注 {{ formatCount(targetUser.followingCount) }}</span>
              <span>粉丝 {{ formatCount(targetUser.followerCount) }}</span>
            </div>
            <div class="profile-user__meta">
              <span v-if="targetUser.gender"><i
                  :class="targetUser && targetUser.gender === '男' ? 'fa-solid fa-mars' : 'fa-solid fa-venus'"></i> {{
                    targetUser ? targetUser.region : '请先登录' }}</span>
              <!-- <span></span> -->
              <span v-if="targetUser.birthDate"><i class="fa-solid fa-cake-candles"></i>&nbsp;{{ birthDateText
                }}</span>
              <span v-if="educationInlineText"><i class="fa-solid fa-graduation-cap"></i>&nbsp;{{ educationInlineText }}</span>
              <span v-if="targetUser.education?.enrollDate">入学时间 {{ formatDateOnly(targetUser.education.enrollDate)
              }}</span>
            </div>
            <p class="profile-user__bio">{{ targetUser.bio || '暂无个人简介' }}</p>
            <div v-if="!isSelfUser(targetUser.id)" class="profile-user-actions">
              <el-button round plain class="profile-follow-btn" :class="followBtnFxClass(targetUser.id)" native-type="button"
                @click="toggleFollowUser(targetUser)">
                <i :class="profileFollowIcon(targetUser)" aria-hidden="true"></i>
                {{ followLabel(targetUser.followState) }}
              </el-button>
              <el-button round plain class="profile-chat-btn" native-type="button"
                @click.stop.prevent="goChatWithUser(targetUser.id)">
                <i class="fa-regular fa-comments" aria-hidden="true"></i>
                聊天
              </el-button>
            </div>
          </div>
        </aside>

        <div class="profile-content">
          <div class="panel profile-card profile-card--fixed-posts" :class="{ 'loading-placeholder--lg': loading }" v-loading="loading">
            <div class="section-title">
              <h3>全部帖子</h3>
              <el-button round plain native-type="button" @click="goBack">返回</el-button>
            </div>
            <div class="search-bar user-profile-search-bar" style="margin-bottom: 12px;">
              <span>🔎</span>
              <el-autocomplete v-model="searchInput" :fetch-suggestions="emptySuggestions" :trigger-on-focus="false"
                placeholder="搜索该用户发布的帖子" @input="handleSearchInput" @keydown.enter.prevent="applySearch" />
              <el-button v-if="searchInput.trim()" plain class="search-clear" native-type="button" aria-label="清空搜索"
                @click="clearSearchInput">
                <i class="fa-solid fa-xmark" aria-hidden="true"></i>
              </el-button>
              <el-button round plain native-type="button" @click="applySearch">搜索</el-button>
            </div>

            <el-empty
              v-if="posts.length === 0 && !loading"
              class="empty-state-card search-result-animate"
              :key="`empty-${searchAnimKey}`"
              description="暂无帖子"
              :image-size="86"
            />
            <div v-else-if="!loading" class="thread-list search-result-animate" :key="`list-${searchAnimKey}`">
              <div v-for="thread in posts" :key="thread.id"
                class="thread-item profile-thread-item profile-thread-item--clickable" @click="openThread(thread)">
                <h4>{{ thread.title }}</h4>
                <p class="text-muted">{{ thread.summary }}</p>
                <div class="thread-board-tags-line" v-if="thread.boardName || (thread.tags && thread.tags.length)">
                  <span v-if="thread.boardName">{{ boardPathText(thread) }}</span>
                  <span v-if="thread.boardName && thread.tags && thread.tags.length">·</span>
                  <span v-if="thread.tags && thread.tags.length">{{ thread.tags.join(' / ') }}</span>
                </div>
                <div class="thread-meta">
                  <span>{{ formatThreadTime(thread.publishedAt || thread.createdAt) }}</span>
                  <span>浏览：{{ thread.viewCount || 0 }}</span>
                  <span>点赞：{{ thread.likeCount || 0 }}</span>
                  <span>评论：{{ thread.commentCount || 0 }}</span>
                </div>
              </div>
            </div>

            <el-pagination v-if="total >= pageSize" class="profile-pagination" background
              layout="prev, pager, next, jumper" :pager-count="5" :total="total" :page-size="pageSize" :current-page="page"
              @current-change="goPostPage" />
          </div>
        </div>
      </div>
    </section>

    <teleport to="body">
      <el-dialog v-model="dialogVisible" :title="dialogTitle || '提示'" width="420px" :close-on-click-modal="false"
        @close="cancelDialog">
        <div>{{ dialogMessage }}</div>
        <template #footer>
          <el-button v-if="dialogShowCancel" plain native-type="button" @click="cancelDialog">{{ dialogCancelLabel
          }}</el-button>
          <el-button type="primary" native-type="button" @click="confirmDialog">{{ dialogConfirmLabel }}</el-button>
        </template>
      </el-dialog>
    </teleport>
  </div>
</template>

<script>
import { baseLogout, createBaseData, sharedComputed, sharedMethods } from '../../js/app_spa.js';

export default {
  name: 'UserProfilePage',
  data() {
    return {
      ...createBaseData(),
      targetUserId: '',
      targetUser: null,
      posts: [],
      loading: false,
      page: 1,
      pageSize: 5,
      totalPages: 1,
      total: 0,
      postJump: '',
      searchInput: '',
      searchKeyword: '',
      searchAnimKey: 0,
      followBtnFxByUser: {}
    };
  },
  computed: {
    ...sharedComputed,
    visiblePostPages() {
      const total = this.totalPages;
      const current = this.page;
      const windowSize = 5;
      let start = Math.max(1, current - Math.floor(windowSize / 2));
      let end = Math.min(total, start + windowSize - 1);
      if (end - start + 1 < windowSize) {
        start = Math.max(1, end - windowSize + 1);
      }
      const pages = [];
      for (let i = start; i <= end; i += 1) {
        pages.push(i);
      }
      return pages;
    },
    birthDateText() {
      if (!this.targetUser || !this.targetUser.birthDate) {
        return '未填写';
      }
      const date = new Date(this.targetUser.birthDate);
      if (Number.isNaN(date.getTime())) {
        return '未填写';
      }
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    },
    educationInlineText() {
      const school = String(this.targetUser?.education?.school || '').trim();
      const major = String(this.targetUser?.education?.major || '').trim();
      const level = String(this.targetUser?.education?.level || '').trim();
      return [school, major, level].filter(Boolean).join(' · ');
    }
  },
  methods: {
    ...sharedMethods,
    isSelfUser(userId) {
      return Boolean(this.currentUser && String(this.currentUser.id) === String(userId || ''));
    },
    followLabel(state) {
      if (state === 'mutual') {
        return '互相关注';
      }
      if (state === 'following') {
        return '已关注';
      }
      if (state === 'followedBy') {
        return '回关';
      }
      return '关注';
    },
    formatCount(value) {
      const number = Number(value || 0);
      if (!Number.isFinite(number) || number <= 0) {
        return '0';
      }
      if (number >= 10000) {
        const inWan = (number / 10000).toFixed(1).replace(/\.0$/, '');
        return `${inWan}w`;
      }
      return String(Math.floor(number));
    },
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
    formatDateOnly(value) {
      if (!value) {
        return '';
      }
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) {
        return '';
      }
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    },
    followBtnFxClass(userId) {
      const key = String(userId || '');
      return this.followBtnFxByUser[key] || '';
    },
    triggerFollowBtnFx(userId, fxType) {
      const key = String(userId || '');
      if (!key) {
        return;
      }
      this.followBtnFxByUser = {
        ...this.followBtnFxByUser,
        [key]: `follow-btn--${fxType}`
      };
      window.setTimeout(() => {
        const next = { ...this.followBtnFxByUser };
        delete next[key];
        this.followBtnFxByUser = next;
      }, 420);
    },
    profileFollowIcon(user) {
      const userId = String(user?.id || '');
      const fxClass = this.followBtnFxByUser[userId] || '';
      if (fxClass === 'follow-btn--follow' || fxClass === 'follow-btn--refollow') {
        return 'fa-solid fa-check follow-icon-check-animate';
      }
      const state = user?.followState || 'none';
      if (state === 'mutual') {
        return 'fa-solid fa-arrow-right-arrow-left';
      }
      if (state === 'following' || state === 'mutual') {
        return 'fa-solid fa-check';
      }
      return 'fa-solid fa-plus';
    },
    requireLoginOrRedirect() {
      if (this.token) {
        return true;
      }
      this.loadAuthFromStorage();
      if (!this.token) {
        this.$router.push({ path: '/login', query: { redirect: this.$route.fullPath } });
        return false;
      }
      return true;
    },
    async fetchViewerProfile() {
      if (!this.token) {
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
        this.logout();
      }
    },
    async fetchTargetProfile() {
      if (!this.targetUserId) {
        this.targetUser = null;
        return;
      }
      const headers = {};
      if (this.token) {
        headers.Authorization = `Bearer ${this.token}`;
      }
      const response = await this.fetchJson(`${this.apiBase}/api/users/${this.targetUserId}/profile`, {
        headers
      });
      this.targetUser = response.user;
    },
    async fetchPosts(page = 1, options = {}) {
      if (!this.targetUserId) {
        return;
      }
      this.loading = true;
      try {
        const params = new URLSearchParams({
          page: String(page),
          pageSize: String(this.pageSize)
        });
        if (this.searchKeyword) {
          params.set('q', this.searchKeyword);
        }
        const response = await this.fetchJson(
          `${this.apiBase}/api/users/${this.targetUserId}/threads?${params.toString()}`
        );
        this.posts = response.data || [];
        this.page = response.pagination?.page || page;
        this.totalPages = response.pagination?.totalPages || 1;
        this.total = response.pagination?.total || 0;
        if (options.animate) {
          this.triggerSearchResultAnimation();
        }
      } finally {
        this.loading = false;
      }
    },
    openThread(thread) {
      if (!thread || !thread.id) {
        return;
      }
      this.$router.push({ path: '/post', query: { id: thread.id, from: this.$route.fullPath } });
    },
    async goPostPage(page) {
      const nextPage = Math.min(this.totalPages, Math.max(1, Number(page || 1)));
      if (nextPage === this.page) {
        return;
      }
      await this.preservePageScroll(() => this.fetchPosts(nextPage));
    },
    jumpPostPage() {
      if (!this.postJump) {
        return;
      }
      const nextPage = Number(this.postJump);
      this.postJump = '';
      if (!Number.isFinite(nextPage)) {
        return;
      }
      this.goPostPage(nextPage);
    },
    handleSearchInput() {
      if (!this.searchInput.trim() && this.searchKeyword) {
        this.searchKeyword = '';
        this.fetchPosts(1, { animate: true });
      }
    },
    clearSearchInput() {
      this.searchInput = '';
      this.searchKeyword = '';
      this.fetchPosts(1, { animate: true });
    },
    triggerSearchResultAnimation() {
      this.searchAnimKey += 1;
    },
    goBack() {
      const from = String(this.$route.query.from || '').trim();
      if (from) {
        this.$router.push(from);
        return;
      }
      if (window.history.length > 1) {
        this.$router.back();
        return;
      }
      this.$router.push('/');
    },
    applySearch() {
      this.searchKeyword = String(this.searchInput || '').trim();
      this.fetchPosts(1, { animate: true });
    },
    async goChatWithUser(userId) {
      const peerId = String(userId || '').trim();
      if (!peerId || this.isSelfUser(peerId)) {
        return;
      }
      if (!this.token) {
        this.loadAuthFromStorage();
      }
      if (!this.token) {
        const redirect = this.$route.fullPath || '/user';
        this.$router.push({ path: '/login', query: { redirect } });
        return;
      }
      window.dispatchEvent(new CustomEvent('open-chat-center', {
        detail: {
          peerId,
          from: this.$route.fullPath || '/user'
        }
      }));
    },
    clearSearch() {
      this.searchInput = '';
      this.searchKeyword = '';
      this.fetchPosts(1, { animate: true });
    },
    async toggleFollowUser(user) {
      if (!user || !user.id || this.isSelfUser(user.id)) {
        return;
      }
      if (!this.requireLoginOrRedirect()) {
        return;
      }
      const prevState = user.followState || 'none';
      const alreadyFollowing = prevState === 'following' || prevState === 'mutual';
      const method = alreadyFollowing ? 'DELETE' : 'POST';
      if (method === 'DELETE') {
        const confirmed = await this.showConfirm({
          title: '确认取消关注',
          message: '确定取消关注该用户吗？',
          confirmLabel: '取消关注',
          cancelLabel: '再想想'
        });
        if (!confirmed) {
          return;
        }
      }
      const response = await this.fetchJson(`${this.apiBase}/api/users/${user.id}/follow`, {
        method,
        headers: {
          Authorization: `Bearer ${this.token}`
        }
      });
      user.followState = response.data.followState;
      user.following = response.data.following;
      user.followedBy = response.data.followedBy;
      if (method === 'POST') {
        const fxType = prevState === 'followedBy' ? 'refollow' : 'follow';
        this.triggerFollowBtnFx(user.id, fxType);
      }
      await this.fetchTargetProfile();
    },
    logout() {
      baseLogout.call(this);
      this.$router.push({ path: '/login' });
    },
    async refreshPageData() {
      this.targetUserId = String(this.$route.query.id || '').trim();
      if (!this.targetUserId) {
        this.$router.push('/');
        return;
      }
      await this.fetchTargetProfile();
      if (this.isSelfUser(this.targetUserId)) {
        this.$router.replace({ path: '/profile' });
        return;
      }
      this.searchInput = '';
      this.searchKeyword = '';
      this.postJump = '';
      await this.fetchPosts(1);
    }
  },
  async mounted() {
    this.initTheme();
    this.loadAuthFromStorage();
    if (this.token) {
      await this.fetchViewerProfile();
    }
    await this.refreshPageData();
  },
  watch: {
    '$route.query.id': {
      immediate: false,
      async handler() {
        await this.refreshPageData();
      }
    }
  }
};
</script>
