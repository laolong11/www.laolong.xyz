<template>
  <section class="hero fade-up delay-1">
    <h2>搜索</h2>
    <p>输入关键词查找你感兴趣的内容</p>
    <div class="search-bar">
      <span>🔎</span>
      <el-autocomplete
        ref="searchInput"
        v-model="searchQuery"
        :fetch-suggestions="emptySuggestions"
        :trigger-on-focus="false"
        placeholder="输入你要搜索的内容"
        @input="handleSearchInput"
        @keyup.enter="applySearch"
      />
      <el-button v-if="searchQuery.trim()" plain class="search-clear" native-type="button" aria-label="清空搜索" @click="clearSearch">
        <i class="fa-solid fa-xmark" aria-hidden="true"></i>
      </el-button>
      <el-button type="primary" native-type="button" @click="applySearch" round>搜索</el-button>
    </div>
  </section>

  <section class="content-grid fade-up delay-1 search-content-grid" style="grid-template-columns: 1fr;">
    <div class="panel fade-up delay-2" :class="{ 'loading-placeholder--lg': searchLoading }" v-loading="searchLoading">
      <div class="section-title">
        <h3>搜索结果</h3>
        <div class="search-tabs">
          <el-button
            class="search-tab"
            :class="{ active: searchTab === 'threads' }"
            native-type="button"
            @click="setSearchTab('threads')"
          >帖子</el-button>
          <el-button
            class="search-tab"
            :class="{ active: searchTab === 'users' }"
            native-type="button"
            @click="setSearchTab('users')"
          >用户</el-button>
        </div>
      </div>
      <div class="search-tools">
        <div class="search-quick">
          <span class="search-tools__label">快捷搜索：</span>
          <el-button
            v-for="keyword in quickSearches"
            :key="keyword"
            class="search-quick__item"
            native-type="button"
            @click="applyQuickSearch(keyword)"
          >{{ keyword }}</el-button>
        </div>
        <div class="search-history" v-if="searchHistory.length">
          <div class="search-history__head">
            <span class="search-tools__label">历史搜索：</span>
            <div class="search-history__actions">
              <el-button v-if="historyCanToggle" class="search-history__toggle" native-type="button" @click="toggleHistoryExpand">
                {{ historyToggleText }}
              </el-button>
              <el-button class="search-history__clear" native-type="button" aria-label="清空历史搜索" @click="clearSearchHistory">
                <i class="fa-regular fa-trash-can" aria-hidden="true"></i>
              </el-button>
            </div>
          </div>
          <transition-group name="history-item" tag="div" class="search-history__list">
            <el-button
              v-for="keyword in visibleSearchHistory"
              :key="keyword"
              class="search-history__item"
              native-type="button"
              @click="applyHistorySearch(keyword)"
            >
              <span class="search-history__text">{{ keyword }}</span>
              <span class="search-history__remove" @click.stop="removeSearchHistory(keyword)">
                <i class="fa-solid fa-x fa-2xs" aria-hidden="true"></i>
              </span>
            </el-button>
          </transition-group>
        </div>
      </div>
      <div v-if="!hasSearched">
        <el-empty class="empty-state-card" description="请输入关键词进行搜索" :image-size="86" />
      </div>
      <div v-else-if="activeTotal === 0 && !searchLoading">
        <el-empty class="empty-state-card" description="暂无匹配结果" :image-size="86" />
      </div>
      <div v-else-if="activeResults.length === 0 && !searchLoading">
        <el-empty class="empty-state-card" description="暂无更多内容" :image-size="86" />
      </div>
      <div v-else-if="searchTab === 'threads'" class="thread-list">
        <div class="thread-item" v-for="thread in threadResults" :key="thread.id" @click="selectThread(thread)">
          <h4 v-html="thread.titleHtml"></h4>
          <div class="thread-tags">
            <span v-if="thread.boardName">{{ boardPathText(thread) }}</span>
            <span v-if="thread.boardName && getThreadTags(thread).length"> · </span>
            <span v-if="getThreadTags(thread).length">{{ getThreadTags(thread).join(' / ') }}</span>
          </div>
          <p class="text-muted" v-html="thread.summaryHtml"></p>
          <div class="thread-meta">
            <span>
              <span class="thread-author__avatar-wrap">
                <img class="thread-author__avatar" :src="thread.authorAvatar || 'img/head/default_head.png'" :alt="thread.author" />
                <span v-if="thread.authorOnline" class="thread-author__status" aria-label="在线"></span>
              </span>
              <span v-if="thread.authorPrefix" class="user-prefix" :style="prefixStyle(thread.authorPrefix)">{{ thread.authorPrefix.label }}</span>
              {{ thread.author }}
            </span>
            <span>{{ formatThreadTime(thread.time) }}</span>
            <span>浏览：{{ thread.viewCount || 0 }}</span>
            <span>点赞：{{ thread.likeCount || 0 }}</span>
            <span>评论：{{ thread.commentCount || 0 }}</span>
          </div>
        </div>
        <el-tag v-if="activePage >= activeTotalPages" class="search-end search-end--block" type="info" effect="plain">到底了</el-tag>
      </div>
      <div v-else class="user-list">
        <div class="user-card" v-for="user in userResults" :key="user.id">
          <div class="user-card__main" @click="goUserProfile(user.id)">
            <span class="avatar-wrap avatar-wrap--comment user-card__avatar-wrap">
              <img class="user-card__avatar" :src="user.avatarUrl" :alt="user.nickname" />
              <span v-if="user.online" class="thread-author__status" aria-label="在线"></span>
            </span>
            <div class="user-card__body">
              <div class="user-card__meta">
                <span v-if="user.prefix" class="user-prefix" :style="prefixStyle(user.prefix)">{{ user.prefix.label }}</span>
                <span v-else class="text-muted"></span>
                 <div class="user-card__name" v-html="user.nicknameHtml"></div>
              </div>
             
            
              <p class="user-card__bio" v-html="user.bioHtml"></p>
            </div>
          </div>
          <el-button
            v-if="!isSelfUser(user.id)"
            plain
            class="user-card__follow-btn"
            native-type="button"
            @click="toggleFollowUser(user)"
          >
            <i :class="followIcon(user.followState)" aria-hidden="true"></i>
            {{ followLabel(user.followState) }}
          </el-button>
        </div>
      </div>
      <el-pagination
        v-if="activeTotal > 0"
        class="search-pagination"
        background
        layout="prev, pager, next, jumper"
        :pager-count="5"
        :total="activeTotal"
        :page-size="searchPageSize"
        :current-page="activePage"
        @current-change="goSearchPage"
      />
    </div>
  </section>

  <teleport to="body">
    <el-dialog
      v-model="dialogVisible"
      :title="dialogTitle || '提示'"
      width="420px"
      :close-on-click-modal="false"
      @close="cancelDialog"
    >
      <div>{{ dialogMessage }}</div>
      <template #footer>
        <el-button v-if="dialogShowCancel" plain native-type="button" @click="cancelDialog">{{ dialogCancelLabel }}</el-button>
        <el-button type="primary" native-type="button" @click="confirmDialog">{{ dialogConfirmLabel }}</el-button>
      </template>
    </el-dialog>
  </teleport>
</template>

<script>
import { createBaseData, sharedComputed, sharedMethods } from '../../js/app_spa.js';
import { ElMessage } from 'element-plus';

export default {
  name: 'SearchPage',
  data() {
    return {
      ...createBaseData(),
      searchQuery: '',
      searchTab: 'threads',
      threadResults: [],
      userResults: [],
      threadTotal: 0,
      userTotal: 0,
      threadPage: 1,
      userPage: 1,
      searchPageSize: 10,
      searchJump: '',
      searchLoading: false,
      hasSearched: false,
      suppressRouteSearchOnce: false,
      searchInputTimer: null,
      quickSearches: ['前端', '后端', '算法', '数据库', 'AI', '面试', 'Vue', 'Java'],
      searchHistory: [],
      historyVisibleCount: 10
    };
  },
  computed: {
    ...sharedComputed,
    hasQuery() {
      return Boolean(this.searchQuery.trim());
    },
    activeResults() {
      return this.searchTab === 'users' ? this.userResults : this.threadResults;
    },
    activeTotal() {
      return this.searchTab === 'users' ? this.userTotal : this.threadTotal;
    },
    activePage() {
      return this.searchTab === 'users' ? this.userPage : this.threadPage;
    },
    activeTotalPages() {
      if (!this.activeTotal) {
        return 1;
      }
      return Math.ceil(this.activeTotal / this.searchPageSize);
    },
    historyCanToggle() {
      return this.searchHistory.length > 10;
    },
    historyToggleText() {
      return this.historyVisibleCount >= this.searchHistory.length ? '收起' : '展开';
    },
    visibleSearchHistory() {
      return this.searchHistory.slice(0, this.historyVisibleCount);
    }
  },
  methods: {
    ...sharedMethods,
    getSearchHistoryStorageKey() {
      return 'searchHistory';
    },
    loadSearchHistory() {
      const raw = localStorage.getItem(this.getSearchHistoryStorageKey());
      if (!raw) {
        this.searchHistory = [];
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) {
          this.searchHistory = [];
          return;
        }
        this.searchHistory = parsed
          .map((item) => String(item || '').trim())
          .filter(Boolean)
          .slice(0, 200);
        this.historyVisibleCount = 10;
      } catch (error) {
        this.searchHistory = [];
        this.historyVisibleCount = 10;
      }
    },
    persistSearchHistory() {
      localStorage.setItem(this.getSearchHistoryStorageKey(), JSON.stringify(this.searchHistory));
    },
    pushSearchHistory(keyword) {
      const normalized = String(keyword || '').trim();
      if (!normalized) {
        return;
      }
      this.searchHistory = [
        normalized,
        ...this.searchHistory.filter((item) => item !== normalized)
      ].slice(0, 200);
      this.persistSearchHistory();
    },
    applyQuickSearch(keyword) {
      const normalized = String(keyword || '').trim();
      if (!normalized) {
        return;
      }
      this.searchQuery = normalized;
      this.applySearch();
      this.focusSearchInput();
    },
    applyHistorySearch(keyword) {
      this.applyQuickSearch(keyword);
    },
    removeSearchHistory(keyword) {
      this.searchHistory = this.searchHistory.filter((item) => item !== keyword);
      this.persistSearchHistory();
      if (this.searchHistory.length <= 10) {
        this.historyVisibleCount = 10;
        return;
      }
      this.historyVisibleCount = Math.min(this.historyVisibleCount, this.searchHistory.length);
    },
    async clearSearchHistory() {
      const confirmed = await this.showConfirm({
        title: '清空历史搜索',
        message: '确定清空所有历史搜索记录吗？',
        confirmLabel: '清空',
        cancelLabel: '取消'
      });
      if (!confirmed) {
        return;
      }
      this.searchHistory = [];
      this.historyVisibleCount = 10;
      this.persistSearchHistory();
    },
    toggleHistoryExpand() {
      if (this.historyVisibleCount >= this.searchHistory.length) {
        this.historyVisibleCount = 10;
        return;
      }
      this.historyVisibleCount = Math.min(this.historyVisibleCount + 10, this.searchHistory.length);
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
    getThreadTags(thread) {
      if (!thread) {
        return [];
      }
      if (Array.isArray(thread.tags)) {
        return thread.tags.filter((item) => String(item || '').trim());
      }
      const raw = String(thread.tags || '').trim();
      if (!raw) {
        return [];
      }
      return raw
        .split(/[、,，/]/)
        .map((item) => String(item || '').trim())
        .filter(Boolean);
    },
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
    followIcon(state) {
      if (state === 'mutual') {
        return 'fa-solid fa-arrow-right-arrow-left';
      }
      if (state === 'following') {
        return 'fa-solid fa-check';
      }
      return 'fa-solid fa-plus';
    },
    goUserProfile(userId) {
      if (!userId) {
        return;
      }
      if (this.isSelfUser(userId)) {
        this.$router.push('/profile');
        return;
      }
      const keyword = this.searchQuery.trim();
      const fromQuery = {};
      if (keyword) {
        fromQuery.q = keyword;
      }
      fromQuery.tab = 'users';
      fromQuery.page = String(this.userPage || 1);
      const from = this.$router.resolve({ path: '/search', query: fromQuery }).fullPath;
      this.$router.push({ path: '/user', query: { id: userId, from } });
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
    async toggleFollowUser(user) {
      if (!user || !user.id || this.isSelfUser(user.id)) {
        return;
      }
      if (!this.requireLoginOrRedirect()) {
        return;
      }
      const state = user.followState || 'none';
      const method = state === 'following' || state === 'mutual' ? 'DELETE' : 'POST';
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
      try {
        const response = await this.fetchJson(`${this.apiBase}/api/users/${user.id}/follow`, {
          method,
          headers: {
            Authorization: `Bearer ${this.token}`
          }
        });
        user.followState = response.data.followState;
        user.following = response.data.following;
        user.followedBy = response.data.followedBy;
      } catch (error) {
        ElMessage.error('关注操作失败，请稍后重试');
      }
    },
    async fetchThreadResults(page = 1) {
      const keyword = this.searchQuery.trim();
      if (!keyword) {
        this.threadResults = [];
        this.threadTotal = 0;
        return;
      }
      this.searchLoading = true;
      try {
        const params = new URLSearchParams({
          q: keyword,
          page: String(page),
          pageSize: String(this.searchPageSize)
        });
        const response = await this.fetchJson(`${this.apiBase}/api/threads?${params.toString()}`);
        this.threadPage = response.page || page;
        this.threadTotal = response.total || 0;
        this.threadResults = (response.data || []).map((item) => ({
          ...item,
          titleHtml: this.highlightText(item.title || '', keyword),
          summaryHtml: this.highlightText(item.summary || '', keyword)
        }));
      } catch (error) {
        this.threadResults = [];
        this.threadTotal = 0;
      } finally {
        this.searchLoading = false;
      }
    },
    async fetchUserResults(page = 1) {
      const keyword = this.searchQuery.trim();
      if (!keyword) {
        this.userResults = [];
        this.userTotal = 0;
        return;
      }
      this.searchLoading = true;
      try {
        const params = new URLSearchParams({
          q: keyword,
          page: String(page),
          pageSize: String(this.searchPageSize)
        });
        const headers = {};
        if (this.token) {
          headers.Authorization = `Bearer ${this.token}`;
        }
        const response = await this.fetchJson(`${this.apiBase}/api/users/search?${params.toString()}`, { headers });
        this.userPage = response.page || page;
        this.userTotal = response.total || 0;
        this.userResults = (response.data || []).map((item) => ({
          ...item,
          nicknameHtml: this.highlightText(item.nickname || '', keyword),
          bioHtml: this.highlightText(item.bio || '', keyword)
        }));
      } catch (error) {
        this.userResults = [];
        this.userTotal = 0;
      } finally {
        this.searchLoading = false;
      }
    },
    escapeHtml(value) {
      return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\"/g, '&quot;')
        .replace(/'/g, '&#39;');
    },
    highlightText(text, keyword) {
      if (!keyword) {
        return this.escapeHtml(text);
      }
      const source = String(text);
      const lowerSource = source.toLowerCase();
      const lowerKey = keyword.toLowerCase();
      let result = '';
      let start = 0;
      let index = lowerSource.indexOf(lowerKey, start);
      while (index !== -1) {
        result += this.escapeHtml(source.slice(start, index));
        result += `<span class="search-hit">${this.escapeHtml(source.slice(index, index + lowerKey.length))}</span>`;
        start = index + lowerKey.length;
        index = lowerSource.indexOf(lowerKey, start);
      }
      result += this.escapeHtml(source.slice(start));
      return result;
    },
    fetchActiveResults(page = 1) {
      if (this.searchTab === 'users') {
        this.fetchUserResults(page);
        return;
      }
      this.fetchThreadResults(page);
    },
    setSearchTab(tab) {
      if (this.searchTab === tab) {
        return;
      }
      this.searchTab = tab;
      this.searchJump = '';
      if (this.hasSearched && this.hasQuery) {
        this.fetchActiveResults(1);
      }
    },
    async goSearchPage(page) {
      if (!this.hasSearched || !this.hasQuery) {
        return;
      }
      const safePage = Math.min(Math.max(page, 1), this.activeTotalPages);
      await this.preservePageScroll(() => this.fetchActiveResults(safePage));
    },
    jumpSearchPage() {
      const target = Number.parseInt(this.searchJump, 10);
      if (Number.isNaN(target)) {
        return;
      }
      this.searchJump = '';
      this.goSearchPage(target);
    },
    handleSearchInput() {
      if (this.searchInputTimer) {
        clearTimeout(this.searchInputTimer);
        this.searchInputTimer = null;
      }
      const keyword = this.searchQuery.trim();
      if (!keyword) {
        this.hasSearched = false;
        this.threadResults = [];
        this.userResults = [];
        this.threadTotal = 0;
        this.userTotal = 0;
        this.threadPage = 1;
        this.userPage = 1;
        this.searchLoading = false;
        return;
      }
      this.searchInputTimer = setTimeout(() => {
        this.hasSearched = true;
        this.threadPage = 1;
        this.userPage = 1;
        this.searchJump = '';
        this.fetchActiveResults(1);
      }, 220);
    },
    async applySearch() {
      const keyword = this.searchQuery.trim();
      const query = keyword ? { q: keyword } : {};
      if (!keyword) {
        this.hasSearched = false;
        this.threadResults = [];
        this.userResults = [];
        this.threadTotal = 0;
        this.userTotal = 0;
        this.threadPage = 1;
        this.userPage = 1;
        this.searchJump = '';
        this.suppressRouteSearchOnce = true;
        await this.$router.replace({ path: '/search', query });
        return;
      }

      this.hasSearched = true;
      this.threadPage = 1;
      this.userPage = 1;
      this.searchJump = '';
      this.suppressRouteSearchOnce = true;
      await this.$router.replace({ path: '/search', query });
      this.pushSearchHistory(keyword);
      this.fetchActiveResults(1);
    },
    clearSearch() {
      if (this.searchInputTimer) {
        clearTimeout(this.searchInputTimer);
        this.searchInputTimer = null;
      }
      this.searchQuery = '';
      this.applySearch();
    },
    selectThread(thread) {
      this.$router.push({
        path: '/post',
        query: {
          id: thread.id,
          from: this.$route.fullPath
        }
      });
    },
    focusSearchInput() {
      this.$nextTick(() => {
        const input = this.$refs.searchInput;
        if (!input || typeof input.focus !== 'function') {
          return;
        }
        input.focus();
        if (typeof input.select === 'function') {
          input.select();
        }
      });
    }
  },
  watch: {
    '$route.query.q': {
      immediate: true,
      handler(nextValue) {
        this.searchQuery = nextValue || '';
        const routeTab = this.$route.query.tab === 'users' ? 'users' : 'threads';
        const routePage = Math.max(1, Number.parseInt(this.$route.query.page || '1', 10) || 1);
        this.searchTab = routeTab;
        this.threadPage = routeTab === 'threads' ? routePage : 1;
        this.userPage = routeTab === 'users' ? routePage : 1;
        this.threadResults = [];
        this.userResults = [];
        this.threadTotal = 0;
        this.userTotal = 0;
        const keyword = this.searchQuery.trim();
        if (!keyword) {
          this.hasSearched = false;
          this.suppressRouteSearchOnce = false;
          return;
        }

        if (this.suppressRouteSearchOnce) {
          this.suppressRouteSearchOnce = false;
          return;
        }

        this.hasSearched = true;
        if (keyword) {
          this.fetchActiveResults(routePage);
        }
      }
    }
  },
  mounted() {
    this.initTheme();
    this.loadAuthFromStorage();
    this.loadSearchHistory();
    if (String(this.$route.query.autofocus || '') === '1') {
      this.focusSearchInput();
    }
  },
  beforeUnmount() {
    if (this.searchInputTimer) {
      clearTimeout(this.searchInputTimer);
      this.searchInputTimer = null;
    }
  }
};
</script>
