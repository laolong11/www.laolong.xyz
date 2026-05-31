<template>
  <section class="board-shell">
    <div class="board-major-tabs-wrap" ref="majorTabsWrap">
      <el-button
        plain
        class="board-major-tabs__arrow"
        native-type="button"
        :disabled="!canMajorPrev"
        @click="goMajorTabs('prev')"
        aria-label="上一个模块分页"
      >
        <i class="fa-solid fa-angle-left" aria-hidden="true"></i>
      </el-button>

      <div class="board-major-tabs nav nav-tabs" role="tablist" aria-label="模块导航">
        <el-button
          class="nav-link board-major-tabs__all"
          :class="{ active: activeMajor === 'all' }"
          native-type="button"
          role="tab"
          @click="setMajorTab('all')"
        >全部模块 {{ allMajorThreadCount }}</el-button>

        <div class="board-major-tabs__viewport" ref="majorTabsViewport">
          <div class="board-major-tabs__track" :class="majorTrackAnimClass">
            <el-button
              v-for="tab in visibleExtraMajorTabs"
              :key="tab.key"
              class="nav-link"
              :class="{ active: activeMajor === tab.key }"
              native-type="button"
              role="tab"
              @click="setMajorTab(tab.key)"
            >{{ tab.label }} {{ tab.threadCount || 0 }}</el-button>
          </div>
        </div>

        <el-input
          v-model="majorKeywordInput"
          clearable
          placeholder="搜索模块"
          class="board-major-search-input board-major-search-input--inline"
          @input="onMajorKeywordInput"
        >
          <template #prefix>
            <i class="fa-solid fa-compass" aria-hidden="true"></i>
          </template>
        </el-input>
      </div>

      <el-button
        plain
        class="board-major-tabs__arrow"
        native-type="button"
        :disabled="!canMajorNext"
        @click="goMajorTabs('next')"
        aria-label="下一个模块分页"
      >
        <i class="fa-solid fa-angle-right" aria-hidden="true"></i>
      </el-button>
    </div>

    <div class="board-hero">
      <div class="board-hero__info">
        <h2 class="board-hero__title">{{ activeMajorMeta.label }}</h2>
        <p class="board-hero__desc">{{ activeMajorMeta.intro }}</p>
      </div>
      <div v-if="activeMajorModerator" class="board-hero__mod">
        <div class="board-moderator board-moderator--hero">
          <span class="avatar-wrap avatar-wrap--comment board-moderator__avatar">
            <img class="board-moderator__img" :src="activeMajorModerator.avatarUrl || 'img/head/default_head.png'" :alt="activeMajorModerator.nickname || '暂无'" />
            <span v-if="activeMajorModerator.online" class="thread-author__status" aria-label="在线"></span>
          </span>
          <div>
            <div class="board-moderator__name">
              <span v-if="activeMajorModerator.prefix" class="user-prefix user-prefix--major" :style="prefixStyle(activeMajorModerator.prefix)">{{ activeMajorModerator.prefix.label }}</span>
              {{ activeMajorModerator.nickname || '暂无' }}
            </div>
            <div class="board-moderator__desc">{{ activeMajorModerator.signature || '暂无' }}</div>
          </div>
        </div>
        <div class="board-hero__actions">
          <el-button plain native-type="button" @click="goUserProfile(activeMajorModerator)">查看版块主信息</el-button>
          <el-button type="primary" native-type="button">申请成为版块主</el-button>
        </div>
      </div>
      <div v-else class="board-hero__actions">
        <el-button type="primary" native-type="button">申请成为版块主</el-button>
      </div>
    </div>

    <div class="board-main" :class="{ 'board-main--full': viewAllBoards }">
      <aside v-if="!viewAllBoards" class="board-sidebar loading-mask--transparent" :class="{ 'loading-placeholder--md': boardLoading }" v-loading="boardLoading">
        <div v-if="!boardLoading" class="board-minor-search">
          <el-input
            v-model="boardKeywordInput"
            clearable
            placeholder="搜索版块"
            class="board-filter-input"
            @input="onBoardKeywordInput"
          >
            <template #prefix>
              <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
            </template>
          </el-input>
        </div>
        <el-empty
          v-if="!filteredBoards.length && !boardLoading"
          class="empty-state-card"
          description="暂无模块"
          :image-size="82"
        />
        <div v-else-if="boardLoading" class="board-minor-skeleton-list" aria-hidden="true">
          <div
            v-for="index in boardNavPageSize"
            :key="`board-nav-skeleton-${index}`"
            class="board-minor-skeleton-item"
          ></div>
        </div>
        <div v-else-if="!boardLoading" class="nav flex-column nav-pills board-minor-tabs" :class="boardSlideClass" role="tablist">
          <el-button
            v-for="board in boardNavItems"
            :key="board.id"
          class="nav-link"
            :class="{ active: activeBoardId === board.id }"
          native-type="button"
          role="tab"
            @click="setBoard(board)"
          >{{ board.name }} {{ board.threadCount || 0 }}</el-button>
          <el-pagination
            v-if="boardNavTotalPages > 1"
            class="board-nav-pagination"
            small
            background
            layout="prev, pager, next"
            :pager-count="5"
            :total="boardTotal"
            :page-size="boardNavPageSize"
            :current-page="boardNavPage"
            @current-change="goBoardNavPage"
          />
        </div>
      </aside>

      <div class="board-content loading-mask--transparent" :class="[boardSwitchClass, { 'loading-placeholder--lg': boardLoading }]" v-loading="boardLoading">
        <div v-if="viewAllBoards">
          <el-empty
            v-if="!filteredBoards.length && !boardLoading"
            class="empty-state-card"
            description="暂无"
            :image-size="82"
          />
          <div v-else-if="boardLoading" class="board-all-skeleton" aria-hidden="true">
            <div
              v-for="index in allBoardPageSize"
              :key="`board-all-skeleton-${index}`"
              class="board-all-skeleton-item"
            ></div>
          </div>
          <div v-else-if="!boardLoading" class="board-all-list">
            <el-button
              round
              v-for="board in allBoardPageItems"
              :key="board.id"
              plain
              class="board-tag-btn"
              native-type="button"
              @click="goBoardFromAll(board)"
            >
              <span>{{ board.name }}</span>
              <span class="board-tag-count" :title="String(board.threadCount || 0)">{{ formatBoardCount(board.threadCount) }}</span>
            </el-button>
          </div>
          <el-pagination
            v-if="allBoardTotalPages > 1"
            class="board-nav-pagination"
            style="margin-top: 10px;"
            small
            background
            layout="prev, pager, next"
            :pager-count="5"
            :total="boardTotal"
            :page-size="allBoardPageSize"
            :current-page="allBoardPage"
            @current-change="goAllBoardPage"
          />
        </div>
        <div v-else class="panel board-panel">
          <div v-if="threadLoading" class="board-panel-head-skeleton" aria-hidden="true">
            <div class="board-panel-head-skeleton__line board-panel-head-skeleton__line--title"></div>
            <div class="board-panel-head-skeleton__line board-panel-head-skeleton__line--desc"></div>
            <div class="board-panel-head-skeleton__line board-panel-head-skeleton__line--mod"></div>
          </div>
          <template v-else>
          <div class="board-tag-header">{{ activeBoard?.name || ' ' }}</div>
          <div class="board-tag-description">{{ activeBoard?.description || ' ' }}</div>
          <div v-if="activeBoardMinorModerator" class="board-moderator" style="margin-top: 12px;">
            <span class="avatar-wrap avatar-wrap--comment board-moderator__avatar">
              <img class="board-moderator__img" :src="activeBoardMinorModerator.avatarUrl || 'img/head/default_head.png'" :alt="activeBoardMinorModerator.nickname || '暂无'" />
              <span v-if="activeBoardMinorModerator.online" class="thread-author__status" aria-label="在线"></span>
            </span>
            <div style="min-width: 0;">
              <div class="board-moderator__name">
                <span v-if="activeBoardMinorModerator.prefix" class="user-prefix user-prefix--minor" :style="prefixStyle(activeBoardMinorModerator.prefix)">{{ activeBoardMinorModerator.prefix.label }}</span>
                {{ activeBoardMinorModerator.nickname || '暂无' }}
              </div>
              <div class="board-moderator__desc">{{ activeBoardMinorModerator.signature || '暂无' }}</div>
            </div>
            <div class="board-hero__actions" style="margin-left: auto; margin-top: 0; align-self: center;">
              <el-button plain native-type="button" @click="goUserProfile(activeBoardMinorModerator)">查看该用户信息</el-button>
              <el-button
                :type="isFollowingUser(activeBoardMinorModerator) ? undefined : 'primary'"
                :plain="isFollowingUser(activeBoardMinorModerator)"
                native-type="button"
                :disabled="isSelfUser(activeBoardMinorModerator?.id) || isFollowPending(activeBoardMinorModerator?.id)"
                @click="toggleFollowUser(activeBoardMinorModerator)"
              >
                <i :class="followIconClass(activeBoardMinorModerator)" aria-hidden="true"></i>
                {{ followButtonText(activeBoardMinorModerator) }}
              </el-button>
            </div>
          </div>
          </template>

          <div class="loading-mask--transparent board-thread-body" v-loading="threadLoading" :class="{ 'loading-placeholder--md': threadLoading }" style="margin-top: 16px;">
          <div v-if="threadLoading" class="board-thread-skeleton-list" aria-hidden="true">
            <div
              class="board-thread-skeleton-item"
              v-for="index in threadLoadingSkeletonCount"
              :key="`board-thread-loading-skeleton-${index}`"
            >
              <div class="board-thread-skeleton-item__line board-thread-skeleton-item__line--title"></div>
              <div class="board-thread-skeleton-item__line board-thread-skeleton-item__line--meta"></div>
              <div class="board-thread-skeleton-item__line board-thread-skeleton-item__line--summary"></div>
              <div class="board-thread-skeleton-item__line board-thread-skeleton-item__line--footer"></div>
            </div>
          </div>
          <el-empty
            v-else-if="!threads.length && !threadLoading"
            class="empty-state-card board-thread-empty"
            style="margin-top: 16px;"
            description="暂无帖子"
            :image-size="84"
          />
          <div v-else class="thread-list" style="margin-top: 16px;">
            <div class="thread-item board-thread-item" v-for="thread in visibleThreads" :key="thread.id" @click="selectThread(thread)">
              <h4>{{ thread.title }}</h4>
              <div class="thread-tags">
                <span v-if="thread.boardName">{{ boardPathText(thread) }}</span>
                <span v-if="thread.boardName && getThreadTags(thread).length"> · </span>
                <span v-if="getThreadTags(thread).length">{{ getThreadTags(thread).join(' / ') }}</span>
              </div>
              <p class="text-muted">{{ thread.summary }}</p>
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
            <div
              v-if="hasPendingThreadChunks"
              class="thread-item board-thread-item board-thread-item--skeleton"
              v-for="index in threadChunkSkeletonCount"
              :key="`thread-skeleton-${index}`"
              aria-hidden="true"
            >
              <div class="board-thread-item__skeleton-line board-thread-item__skeleton-line--title"></div>
              <div class="board-thread-item__skeleton-line board-thread-item__skeleton-line--meta"></div>
              <div class="board-thread-item__skeleton-line board-thread-item__skeleton-line--summary"></div>
              <div class="board-thread-item__skeleton-line board-thread-item__skeleton-line--footer"></div>
            </div>
          </div>
          </div>

          <el-pagination
            v-if="threadTotal > 0 && !threadLoading"
            class="search-pagination"
            style="margin-top: 16px;"
            background
            layout="prev, pager, next, jumper"
            :pager-count="5"
            :total="threadTotal"
            :page-size="threadPageSize"
            :current-page="threadPage"
            @current-change="goThreadPage"
          />
        </div>
      </div>
    </div>
  </section>
</template>

<script>
import { createBaseData, sharedComputed, sharedMethods } from '../../js/app_spa.js';

export default {
  name: 'BoardCenterPage',
  data() {
    return {
      ...createBaseData(),
      modules: [],
      pendingMajorKey: '',
      pendingBoardId: '',
      lastBoardIdByMajor: {},
      followPendingByUserId: {},
      majorTabStart: 0,
      majorTabVisibleCount: 8,
      majorTabStep: 3,
      majorTabsOverflow: false,
      majorTrackAnimClass: '',
      majorKeywordInput: '',
      majorKeywordDebounceId: null,
      activeMajor: 'all',
      boards: [],
      boardTotal: 0,
      allBoardTotalCount: 0,
      activeBoardSnapshot: null,
      boardRouteLookupPending: false,
      boardKeywordInput: '',
      boardKeyword: '',
      boardKeywordDebounceId: null,
      boardLoading: false,
      boardNavPage: 1,
      boardNavPageSize: 10,
      boardSlideClass: '',
      boardSwitchClass: '',
      activeBoardId: '',
      viewAllBoards: true,
      allBoardPage: 1,
      allBoardPageSize: 20,
      threadLoading: false,
      threads: [],
      visibleThreadCount: 0,
      threadChunkSize: 4,
      threadChunkDelay: 70,
      threadChunkTimerId: null,
      threadPage: 1,
      threadPageSize: 5,
      threadTotal: 0,
      threadJump: '',
      offlineMode: false
    };
  },
  computed: {
    ...sharedComputed,
    majorTabs() {
      return [
        {
          key: 'all',
          label: '全部模块',
          intro: '聚合全站讨论模块，覆盖前沿技术、开源协作与生活分享',
          moderator: null
        },
        ...this.modules.map((item) => ({
          key: item.id,
          label: item.title,
          intro: item.desc || '',
          threadCount: Number(item.threadCount || 0),
          moderator: item.moderator || null
        }))
      ];
    },
    extraMajorTabs() {
      return this.majorTabs.slice(1);
    },
    shouldPageMajorTabs() {
      return this.extraMajorTabs.length > this.majorTabVisibleCount || this.majorTabsOverflow;
    },
    majorTabMaxStart() {
      return Math.max(0, this.extraMajorTabs.length - this.majorTabVisibleCount);
    },
    canMajorPrev() {
      if (!this.shouldPageMajorTabs) {
        return false;
      }
      return this.majorTabStart > 0;
    },
    canMajorNext() {
      if (!this.shouldPageMajorTabs) {
        return false;
      }
      return this.majorTabStart < this.majorTabMaxStart;
    },
    visibleExtraMajorTabs() {
      if (!this.shouldPageMajorTabs) {
        return this.extraMajorTabs;
      }
      return this.extraMajorTabs.slice(this.majorTabStart, this.majorTabStart + this.majorTabVisibleCount);
    },
    activeMajorMeta() {
      return this.majorTabs.find((tab) => tab.key === this.activeMajor) || this.majorTabs[0];
    },
    activeMajorModerator() {
      return this.activeMajorMeta?.moderator || null;
    },
    activeBoardMinorModerator() {
      if (!this.activeBoard?.moderator) {
        return null;
      }
      const role = String(this.activeBoard.moderator.role || '').trim();
      return role === 'sub_moderator' ? this.activeBoard.moderator : null;
    },
    activeBoard() {
      if (!this.activeBoardId) {
        return null;
      }
      const hit = this.boards.find((board) => String(board?.id || '') === String(this.activeBoardId));
      if (hit) {
        return hit;
      }
      if (this.activeBoardSnapshot && String(this.activeBoardSnapshot.id || '') === String(this.activeBoardId)) {
        return this.activeBoardSnapshot;
      }
      return null;
    },
    boardNavTotalPages() {
      if (!this.boardTotal) {
        return 1;
      }
      return Math.ceil(this.boardTotal / this.boardNavPageSize);
    },
    boardNavItems() {
      return this.boards;
    },
    filteredBoards() {
      return this.boards;
    },
    allBoardTotalPages() {
      if (!this.boardTotal) {
        return 1;
      }
      return Math.ceil(this.boardTotal / this.allBoardPageSize);
    },
    allBoardPageItems() {
      return this.boards;
    },
    threadTotalPages() {
      if (!this.threadTotal) {
        return 1;
      }
      return Math.ceil(this.threadTotal / this.threadPageSize);
    },
    visibleThreads() {
      if (!this.threads.length) {
        return [];
      }
      return this.threads.slice(0, this.visibleThreadCount);
    },
    hasPendingThreadChunks() {
      return !this.threadLoading && this.visibleThreadCount < this.threads.length;
    },
    threadChunkSkeletonCount() {
      if (!this.hasPendingThreadChunks) {
        return 0;
      }
      const remaining = this.threads.length - this.visibleThreadCount;
      return Math.min(Math.max(remaining, 0), this.threadChunkSize);
    },
    threadLoadingSkeletonCount() {
      return Math.max(3, Number(this.threadPageSize || 0));
    },
    allMajorThreadCount() {
      return Number(this.allBoardTotalCount || 0);
    }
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
    formatBoardCount(count) {
      const numeric = Number(count || 0);
      if (!Number.isFinite(numeric) || numeric <= 0) {
        return '0';
      }
      if (numeric < 1000) {
        return String(Math.floor(numeric));
      }
      if (numeric < 10000) {
        const value = (numeric / 1000).toFixed(1).replace(/\.0$/, '');
        return `${value}k`;
      }
      if (numeric < 100000000) {
        const value = (numeric / 10000).toFixed(1).replace(/\.0$/, '');
        return `${value}w`;
      }
      const value = (numeric / 100000000).toFixed(1).replace(/\.0$/, '');
      return `${value}亿`;
    },
    isSelfUser(userId) {
      const currentId = String(this.currentUser?.id || '').trim();
      return Boolean(currentId) && String(userId || '').trim() === currentId;
    },
    isFollowPending(userId) {
      const key = String(userId || '').trim();
      return Boolean(key) && Boolean(this.followPendingByUserId[key]);
    },
    isFollowingUser(user) {
      const state = String(user?.followState || 'none');
      return state === 'following' || state === 'mutual';
    },
    followButtonText(user) {
      if (this.isSelfUser(user?.id)) {
        return '我自己';
      }
      const state = String(user?.followState || 'none');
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
    followIconClass(user) {
      const state = String(user?.followState || 'none');
      if (state === 'mutual') {
        return 'fa-solid fa-arrow-right-arrow-left';
      }
      if (state === 'following') {
        return 'fa-solid fa-check';
      }
      return 'fa-solid fa-plus';
    },
    ensureTokenOrRedirect() {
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
    goUserProfile(user) {
      const userId = String(user?.id || '').trim();
      if (!userId) {
        return;
      }
      this.$router.push({
        path: '/user',
        query: {
          id: userId,
          from: this.$route.fullPath
        }
      });
    },
    async fetchBoardById(boardId) {
      const safeBoardId = String(boardId || '').trim();
      if (!safeBoardId) {
        return null;
      }
      const params = new URLSearchParams({
        paged: '1',
        page: '1',
        pageSize: '1',
        boardId: safeBoardId
      });
      const response = await this.fetchJson(`${this.apiBase}/api/boards?${params.toString()}`);
      const data = Array.isArray(response?.data) ? response.data : [];
      return data[0] || null;
    },
    async tryApplyPendingBoardFromApi() {
      const safeBoardId = String(this.pendingBoardId || '').trim();
      if (!safeBoardId || this.boardRouteLookupPending) {
        return false;
      }
      this.boardRouteLookupPending = true;
      try {
        const board = await this.fetchBoardById(safeBoardId);
        if (!board) {
          return false;
        }
        this.pendingBoardId = '';
        this.activeBoardSnapshot = board;
        this.setMajorTab(String(board.moduleId || 'all').trim() || 'all', {
          preferredBoardId: board.id,
          skipRouteSync: true,
          force: true
        });
        return true;
      } catch (error) {
        return false;
      } finally {
        this.boardRouteLookupPending = false;
      }
    },
    updateModeratorFollowState(userId, followState) {
      const safeUserId = String(userId || '').trim();
      if (!safeUserId) {
        return;
      }
      const nextState = String(followState || 'none');
      this.modules.forEach((module) => {
        const moderator = module?.moderator;
        if (!moderator || String(moderator.id || '').trim() !== safeUserId) {
          return;
        }
        moderator.followState = nextState;
      });
      this.boards.forEach((board) => {
        const moderator = board?.moderator;
        if (!moderator || String(moderator.id || '').trim() !== safeUserId) {
          return;
        }
        moderator.followState = nextState;
      });
    },
    async toggleFollowUser(user) {
      const userId = String(user?.id || '').trim();
      if (!userId || this.isSelfUser(userId)) {
        return;
      }
      if (!this.ensureTokenOrRedirect()) {
        return;
      }
      if (this.isFollowPending(userId)) {
        return;
      }
      this.followPendingByUserId = {
        ...this.followPendingByUserId,
        [userId]: true
      };
      try {
        const method = this.isFollowingUser(user) ? 'DELETE' : 'POST';
        const response = await this.fetchJson(`${this.apiBase}/api/users/${encodeURIComponent(userId)}/follow`, {
          method,
          headers: {
            Authorization: `Bearer ${this.token}`
          }
        });
        const nextState = String(response?.data?.followState || 'none');
        this.updateModeratorFollowState(userId, nextState);
      } catch (error) {
        // ignore
      } finally {
        const nextPending = { ...this.followPendingByUserId };
        delete nextPending[userId];
        this.followPendingByUserId = nextPending;
      }
    },
    async syncModeratorFollowStates() {
      if (!this.token) {
        this.loadAuthFromStorage();
      }
      if (!this.token) {
        return;
      }
      try {
        const [followingRes, followerRes] = await Promise.all([
          this.fetchJson(`${this.apiBase}/api/profile/follows?type=following`, {
            headers: { Authorization: `Bearer ${this.token}` }
          }),
          this.fetchJson(`${this.apiBase}/api/profile/follows?type=followers`, {
            headers: { Authorization: `Bearer ${this.token}` }
          })
        ]);
        const followingIds = new Set((followingRes?.data || []).map((item) => String(item?.id || '')));
        const followerIds = new Set((followerRes?.data || []).map((item) => String(item?.id || '')));
        const moderatorIds = new Set();
        this.modules.forEach((item) => {
          if (item?.moderator?.id) {
            moderatorIds.add(String(item.moderator.id));
          }
        });
        this.boards.forEach((item) => {
          if (item?.moderator?.id) {
            moderatorIds.add(String(item.moderator.id));
          }
        });
        moderatorIds.forEach((id) => {
          if (this.isSelfUser(id)) {
            this.updateModeratorFollowState(id, 'self');
            return;
          }
          const isFollowing = followingIds.has(id);
          const isFollowedBy = followerIds.has(id);
          let followState = 'none';
          if (isFollowing && isFollowedBy) {
            followState = 'mutual';
          } else if (isFollowing) {
            followState = 'following';
          } else if (isFollowedBy) {
            followState = 'followedBy';
          }
          this.updateModeratorFollowState(id, followState);
        });
      } catch (error) {
        // ignore
      }
    },
    syncBoardRoute() {
      const currentMajor = String(this.$route?.query?.major || '').trim();
      const currentBoardId = String(this.$route?.query?.boardId || '').trim();
      const nextMajor = this.activeMajor === 'all' ? '' : String(this.activeMajor || '').trim();
      const nextBoardId = this.viewAllBoards ? '' : String(this.activeBoardId || '').trim();
      if (currentMajor === nextMajor && currentBoardId === nextBoardId) {
        return;
      }
      const nextQuery = { ...(this.$route?.query || {}) };
      if (nextMajor) {
        nextQuery.major = nextMajor;
        const hit = this.modules.find((item) => String(item?.id || '') === nextMajor);
        if (hit?.title) {
          nextQuery.majorTitle = hit.title;
        }
      } else {
        delete nextQuery.major;
        delete nextQuery.majorTitle;
      }
      if (nextBoardId) {
        nextQuery.boardId = nextBoardId;
      } else {
        delete nextQuery.boardId;
      }
      this.$router.replace({ path: '/board-center', query: nextQuery }).catch(() => {});
    },
    resolveMajorKey(majorId, majorTitle) {
      const direct = String(majorId || '').trim();
      if (direct && this.modules.some((item) => item.id === direct)) {
        return direct;
      }
      const title = String(majorTitle || '').trim();
      if (title) {
        const hit = this.modules.find((item) => String(item.title || '') === title);
        if (hit) {
          return hit.id;
        }
      }
      return '';
    },
    applyMajorFromRoute(majorId, majorTitle) {
      const majorRaw = String(majorId || '').trim() || String(majorTitle || '').trim();
      if (!majorRaw) {
        this.pendingMajorKey = '';
        if (this.activeMajor !== 'all') {
          this.setMajorTab('all', { skipRouteSync: true });
        }
        return;
      }
      const majorKey = this.resolveMajorKey(majorId, majorTitle);
      if (!majorKey) {
        this.pendingMajorKey = String(majorId || '').trim() || String(majorTitle || '').trim();
        return;
      }
      this.pendingMajorKey = '';
      if (this.activeMajor !== majorKey) {
        this.setMajorTab(majorKey, { skipRouteSync: true });
      }
    },
    applyBoardFromRoute(boardId) {
      const safeBoardId = String(boardId || '').trim();
      if (!safeBoardId) {
        this.pendingBoardId = '';
        return false;
      }
      const board = this.boards.find((item) => String(item?.id || '') === safeBoardId);
      if (!board) {
        this.pendingBoardId = safeBoardId;
        this.tryApplyPendingBoardFromApi();
        return false;
      }
      this.pendingBoardId = '';
      this.activeBoardSnapshot = null;
      const targetMajor = String(board.moduleId || '').trim() || 'all';
      if (targetMajor === this.activeMajor && !this.viewAllBoards) {
        if (String(this.activeBoardId || '') !== safeBoardId) {
          this.activeBoardId = safeBoardId;
          this.fetchThreads(1);
        }
        return true;
      }
      this.setMajorTab(targetMajor, {
        preferredBoardId: safeBoardId,
        skipRouteSync: true,
        force: true
      });
      return true;
    },
    async fetchModules() {
      try {
        const response = await this.fetchJson(`${this.apiBase}/api/modules`);
        const data = Array.isArray(response.data) ? response.data : [];
        const otherModules = data.filter((item) => String(item.title || '') === '其它');
        const normalModules = data.filter((item) => String(item.title || '') !== '其它');
        this.modules = [...normalModules, ...otherModules];
        this.applyMajorFromRoute(this.$route.query.major, this.$route.query.majorTitle);
        this.$nextTick(() => this.refreshMajorTabsOverflow());
      } catch (error) {
        this.modules = [];
        this.$nextTick(() => this.refreshMajorTabsOverflow());
        return;
      }
    },
    refreshMajorTabsOverflow() {
      const viewport = this.$refs.majorTabsViewport;
      if (!viewport) {
        this.majorTabsOverflow = false;
        return;
      }
      const width = viewport.clientWidth || 0;
      if (!width) {
        this.majorTabsOverflow = false;
        return;
      }
      const estimatedTotal = this.extraMajorTabs.reduce((sum, item) => {
        const labelLen = String(item.label || '').length;
        return sum + Math.max(92, labelLen * 18) + 10;
      }, 0);
      const overflow = estimatedTotal > width;
      this.majorTabsOverflow = overflow;
      if (!this.shouldPageMajorTabs) {
        this.majorTabStart = 0;
      } else {
        this.majorTabStart = Math.min(this.majorTabStart, this.majorTabMaxStart);
      }
    },
    triggerBoardSwitchAnim() {
      this.boardSwitchClass = 'fade-up';
      window.setTimeout(() => {
        this.boardSwitchClass = '';
      }, 260);
    },
    handleResize() {
      this.refreshMajorTabsOverflow();
    },
    jumpToTop() {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      const scrollingElement = document.scrollingElement || document.documentElement || document.body;
      if (scrollingElement) {
        scrollingElement.scrollTop = 0;
      }
      if (document.documentElement) {
        document.documentElement.scrollTop = 0;
      }
      if (document.body) {
        document.body.scrollTop = 0;
      }
    },
    clearThreadChunkTimer() {
      if (this.threadChunkTimerId !== null) {
        window.clearTimeout(this.threadChunkTimerId);
        this.threadChunkTimerId = null;
      }
    },
    clearThreadListState() {
      this.clearThreadChunkTimer();
      this.threads = [];
      this.threadTotal = 0;
      this.visibleThreadCount = 0;
    },
    startThreadChunkRender() {
      this.clearThreadChunkTimer();
      if (!this.threads.length) {
        this.visibleThreadCount = 0;
        return;
      }
      this.visibleThreadCount = Math.min(this.threadChunkSize, this.threads.length);
      this.queueThreadChunkRender();
    },
    queueThreadChunkRender() {
      this.clearThreadChunkTimer();
      if (this.visibleThreadCount >= this.threads.length) {
        return;
      }
      this.threadChunkTimerId = window.setTimeout(() => {
        this.visibleThreadCount = Math.min(this.visibleThreadCount + this.threadChunkSize, this.threads.length);
        this.queueThreadChunkRender();
      }, this.threadChunkDelay);
    },
    clearBoardKeywordDebounce() {
      if (this.boardKeywordDebounceId !== null) {
        window.clearTimeout(this.boardKeywordDebounceId);
        this.boardKeywordDebounceId = null;
      }
    },
    clearMajorKeywordDebounce() {
      if (this.majorKeywordDebounceId !== null) {
        window.clearTimeout(this.majorKeywordDebounceId);
        this.majorKeywordDebounceId = null;
      }
    },
    ensureMajorTabVisible(majorKey) {
      const safeKey = String(majorKey || '').trim();
      if (!safeKey || safeKey === 'all') {
        this.majorTabStart = 0;
        return;
      }
      const index = this.extraMajorTabs.findIndex((tab) => String(tab?.key || '') === safeKey);
      if (index < 0) {
        return;
      }
      if (!this.shouldPageMajorTabs) {
        this.majorTabStart = 0;
        return;
      }
      const currentStart = this.majorTabStart;
      const currentEnd = currentStart + this.majorTabVisibleCount - 1;
      let nextStart = currentStart;
      if (index < currentStart) {
        nextStart = index;
      } else if (index > currentEnd) {
        nextStart = index - this.majorTabVisibleCount + 1;
      }
      this.majorTabStart = Math.min(Math.max(nextStart, 0), this.majorTabMaxStart);
    },
    onMajorKeywordInput() {
      this.clearMajorKeywordDebounce();
      this.majorKeywordDebounceId = window.setTimeout(() => {
        const keyword = String(this.majorKeywordInput || '').trim().toLowerCase();
        if (!keyword) {
          return;
        }
        const hit = this.majorTabs.find((tab) => String(tab?.label || '').toLowerCase().includes(keyword));
        if (!hit) {
          return;
        }
        this.ensureMajorTabVisible(hit.key);
        if (this.activeMajor !== hit.key) {
          this.setMajorTab(hit.key);
        }
      }, 220);
    },
    onBoardKeywordInput() {
      this.clearBoardKeywordDebounce();
      this.boardKeywordDebounceId = window.setTimeout(() => {
        const nextKeyword = String(this.boardKeywordInput || '').trim();
        if (nextKeyword === this.boardKeyword) {
          return;
        }
        this.boardKeyword = nextKeyword;
        this.boardNavPage = 1;
        this.allBoardPage = 1;
        this.fetchBoards({
          majorKey: this.activeMajor,
          page: 1,
          skipThreadFetch: this.viewAllBoards
        });
      }, 280);
    },
    async fetchBoards(options = {}) {
      const majorKey = String(options.majorKey || this.activeMajor || 'all').trim() || 'all';
      const isAll = majorKey === 'all';
      const silent = Boolean(options.silent);
      const preferredBoardId = String(options.preferredBoardId || '').trim();
      const keyword = String(options.keyword ?? this.boardKeyword ?? '').trim();
      const shouldApplyKeyword = Boolean(keyword) && !preferredBoardId;
      const pageSize = isAll ? this.allBoardPageSize : this.boardNavPageSize;
      const requestedPageRaw = Number(options.page);
      const requestedPage = Number.isFinite(requestedPageRaw) && requestedPageRaw > 0
        ? requestedPageRaw
        : (isAll ? this.allBoardPage : this.boardNavPage);

      if (!silent) {
        this.boardLoading = true;
      }
      try {
        const params = new URLSearchParams({
          paged: '1',
          page: String(requestedPage),
          pageSize: String(pageSize)
        });
        if (!isAll) {
          params.set('moduleId', majorKey);
        }
        if (shouldApplyKeyword) {
          params.set('keyword', keyword);
        }
        const response = await this.fetchJson(`${this.apiBase}/api/boards?${params.toString()}`);
        const data = Array.isArray(response?.data) ? response.data : [];
        const total = Number(response?.total || 0);
        const page = Number(response?.page || requestedPage);

        this.boards = data;
        this.boardTotal = total;
        this.offlineMode = false;

        if (isAll) {
          this.allBoardPage = page;
          this.allBoardTotalCount = total;
          this.activeBoardSnapshot = null;
          this.activeBoardId = '';
          this.clearThreadListState();
        } else {
          this.boardNavPage = page;
          if (options.preserveActiveBoard) {
            const currentBoard = data.find((board) => String(board?.id || '') === String(this.activeBoardId || ''));
            if (currentBoard) {
              this.activeBoardSnapshot = null;
            }
            this.$nextTick(() => this.refreshMajorTabsOverflow());
            return;
          }
          const preferredBoard = preferredBoardId
            ? data.find((board) => String(board?.id || '') === preferredBoardId)
            : null;
          const currentBoard = data.find((board) => String(board?.id || '') === String(this.activeBoardId || ''));
          const rememberedBoardId = String(this.lastBoardIdByMajor[majorKey] || '').trim();
          const rememberedBoard = rememberedBoardId
            ? data.find((board) => String(board?.id || '') === rememberedBoardId)
            : null;

          if (preferredBoard) {
            this.activeBoardId = preferredBoard.id;
            this.activeBoardSnapshot = null;
          } else if (currentBoard) {
            this.activeBoardSnapshot = null;
          } else if (rememberedBoard) {
            this.activeBoardId = rememberedBoard.id;
            this.activeBoardSnapshot = null;
          } else if (data.length) {
            this.activeBoardId = data[0].id;
            this.activeBoardSnapshot = null;
          } else {
            this.activeBoardId = '';
          }

          if (!this.activeBoardId) {
            this.clearThreadListState();
          }
        }

        if (!isAll && this.activeBoardId && !options.skipThreadFetch) {
          await this.fetchThreads(1);
        }

        if (!isAll && this.activeBoardId) {
          this.lastBoardIdByMajor = {
            ...this.lastBoardIdByMajor,
            [majorKey]: this.activeBoardId
          };
        }

        if (options.syncRoute) {
          this.syncBoardRoute();
        }

        this.$nextTick(() => this.refreshMajorTabsOverflow());
      } catch (error) {
        this.offlineMode = true;
        this.boards = [];
        this.boardTotal = 0;
      } finally {
        if (!silent) {
          this.boardLoading = false;
        }
      }
    },
    goMajorTabs(direction) {
      if (!this.shouldPageMajorTabs) {
        return;
      }
      const delta = direction === 'next' ? this.majorTabStep : -this.majorTabStep;
      const nextStart = Math.min(Math.max(this.majorTabStart + delta, 0), this.majorTabMaxStart);
      if (nextStart === this.majorTabStart) {
        return;
      }
      this.majorTrackAnimClass = direction === 'next' ? 'board-major-tabs__track--slide-next' : 'board-major-tabs__track--slide-prev';
      this.majorTabStart = nextStart;
      window.setTimeout(() => {
        this.majorTrackAnimClass = '';
      }, 260);
    },
    setMajorTab(key, options = {}) {
      const force = Boolean(options?.force);
      const alreadyInTargetView = key === 'all' ? this.viewAllBoards : !this.viewAllBoards;
      if (this.activeMajor === key && !force && alreadyInTargetView) {
        return;
      }
      this.jumpToTop();
      if (this.activeMajor !== 'all' && this.activeBoardId) {
        this.lastBoardIdByMajor = {
          ...this.lastBoardIdByMajor,
          [this.activeMajor]: this.activeBoardId
        };
      }
      this.activeMajor = key;
      this.ensureMajorTabVisible(key);
      this.triggerBoardSwitchAnim();
      this.boardNavPage = 1;
      this.allBoardPage = 1;
      this.viewAllBoards = key === 'all';
      if (this.viewAllBoards) {
        this.activeBoardId = '';
        this.activeBoardSnapshot = null;
        this.clearThreadListState();
        this.fetchBoards({ majorKey: 'all', page: 1, skipThreadFetch: true });
        if (!options?.skipRouteSync) {
          this.syncBoardRoute();
        }
        return;
      }
      const preferredBoardId = String(options?.preferredBoardId || '').trim();
      if (!preferredBoardId) {
        this.activeBoardId = '';
        this.activeBoardSnapshot = null;
        this.clearThreadListState();
      }
      this.fetchBoards({
        majorKey: key,
        page: 1,
        preferredBoardId,
        syncRoute: !options?.skipRouteSync
      });
    },
    setBoard(board) {
      if (!board || this.activeBoardId === board.id) {
        return;
      }
      this.activeBoardId = board.id;
      this.activeBoardSnapshot = null;
      if (this.activeMajor !== 'all') {
        this.lastBoardIdByMajor = {
          ...this.lastBoardIdByMajor,
          [this.activeMajor]: board.id
        };
      }
      this.triggerBoardSwitchAnim();
      if (this.activeMajor === 'all') {
        this.viewAllBoards = false;
      }
      this.fetchThreads(1);
      this.syncBoardRoute();
    },
    goBoardNavPage(page) {
      const safePage = Math.min(Math.max(page, 1), this.boardNavTotalPages);
      if (safePage === this.boardNavPage) {
        return;
      }
      this.boardSlideClass = safePage > this.boardNavPage ? 'board-minor-tabs--slide-next' : 'board-minor-tabs--slide-prev';
      this.fetchBoards({
        majorKey: this.activeMajor,
        page: safePage,
        silent: true,
        preserveActiveBoard: true,
        skipThreadFetch: true
      });
      window.setTimeout(() => {
        this.boardSlideClass = '';
      }, 260);
    },
    goAllBoardPage(page) {
      const safePage = Math.min(Math.max(page, 1), this.allBoardTotalPages);
      this.fetchBoards({ majorKey: 'all', page: safePage, skipThreadFetch: true });
    },
    goBoardFromAll(board) {
      if (!board) {
        return;
      }
      this.setMajorTab(board.moduleId || 'all', {
        preferredBoardId: board.id,
        force: true
      });
    },
    async fetchThreads(page = 1) {
      if (!this.activeBoardId) {
        this.clearThreadListState();
        return;
      }
      this.clearThreadChunkTimer();
      this.visibleThreadCount = 0;
      this.threadLoading = true;
      try {
        const params = new URLSearchParams({
          boardId: this.activeBoardId,
          page: String(page),
          pageSize: String(this.threadPageSize)
        });
        const response = await this.fetchJson(`${this.apiBase}/api/threads?${params.toString()}`);
        this.threadPage = response.page || page;
        this.threadTotal = response.total || 0;
        this.threads = response.data || [];
        this.startThreadChunkRender();
      } catch (error) {
        this.clearThreadListState();
      } finally {
        this.threadLoading = false;
      }
    },
    async goThreadPage(page) {
      const safePage = Math.min(Math.max(page, 1), this.threadTotalPages);
      await this.preservePageScroll(() => this.fetchThreads(safePage));
    },
    jumpThreadPage() {
      const target = Number.parseInt(this.threadJump, 10);
      if (Number.isNaN(target)) {
        return;
      }
      this.threadJump = '';
      this.goThreadPage(target);
    },
    selectThread(thread) {
      this.$router.push({
        path: '/post',
        query: {
          id: thread.id,
          from: this.$route.fullPath
        }
      });
    }
  },
  async mounted() {
    this.initTheme();
    this.loadAuthFromStorage();
    window.addEventListener('resize', this.handleResize);
    await this.fetchModules();
    await this.fetchBoards();
    await this.syncModeratorFollowStates();
    this.$nextTick(() => this.refreshMajorTabsOverflow());
  },
  beforeUnmount() {
    this.clearThreadChunkTimer();
    this.clearBoardKeywordDebounce();
    this.clearMajorKeywordDebounce();
    window.removeEventListener('resize', this.handleResize);
  },
  watch: {
    '$route.query': {
      immediate: true,
      handler(nextQuery) {
        this.applyMajorFromRoute(nextQuery?.major, nextQuery?.majorTitle);
        this.applyBoardFromRoute(nextQuery?.boardId);
      }
    }
  }
};
</script>
