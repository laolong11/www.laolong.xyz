<template>
  <section class="hero hero--with-aside fade-up delay-1">
    <div class="hero-main">
      <h2>构建高质量学术交流空间</h2>
      <p>面向程序员的内容共创社区，提供帖子分类、深度讨论、实时互动与资源沉淀，确保高效而有序的学术交流体验</p>
      <div class="search-bar">
        <span>🔎</span>
        <el-autocomplete
          v-model="searchQuery"
          :fetch-suggestions="emptySuggestions"
          :trigger-on-focus="false"
          placeholder="搜索帖子 用户或话题"
          readonly
          @focus="goSearchPage"
          @click="goSearchPage"
        />
      </div>
      <div class="hero-actions">
        <el-button size="large" type="primary" native-type="button" @click="goCreatePost" round>发布新帖子</el-button>
        <el-button size="large" plain native-type="button" round>加入学术群组</el-button>
      </div>
    </div>
    <aside class="hero-notice" :class="{ 'loading-placeholder--sm': metaLoading }" v-loading="metaLoading">
      <div class="section-title hero-notice__title">
        <h3>公告与动态</h3>
      </div>
      <div v-if="!metaLoading" class="hero-notice__list">
        <template v-if="pagedAnnouncements.length">
          <div
            class="side-card hero-notice__item hero-notice__item--clickable"
            v-for="(note, index) in pagedAnnouncements"
            :key="note.id || `hero-note-${announcementPage}-${index}`"
            @click="openAnnouncementDialog(note)"
          >
            <p class="hero-notice__item-text">{{ note.content }}</p>
            <div class="hero-notice__item-time">{{ formatAnnouncementTime(note.createdAt) }}</div>
            <div class="hero-notice__item-hint">查看全文</div>
          </div>
        </template>
        <el-empty v-else class="empty-state-card" description="暂无公告动态" :image-size="86" />
      </div>
      <el-pagination
        v-if="announcementPageCount > 1"
        class="hero-notice__pagination"
        background
        small
        layout="prev, pager, next"
        :total="announcementTotal"
        :page-size="announcementPageSize"
        :current-page="announcementPage"
        :pager-count="5"
        @current-change="onAnnouncementPageChange"
      />
    </aside>
  </section>

  <!-- <section class="hero-swiper fade-up delay-1">
    <div class="hero-swiper__grid">
      <div class="hero-swiper__media">
        <div class="swiper hero-swiper__container" ref="heroSwiper">
          <div class="swiper-wrapper">
            <div class="swiper-slide" v-for="(slide, index) in heroSlides" :key="slide">
              <img :src="slide" :alt="'banner-' + (index + 1)" />
            </div>
          </div>
          <div class="swiper-pagination" ref="heroSwiperPagination"></div>
          <div class="swiper-button-prev" ref="heroSwiperPrev" aria-label="上一张"></div>
          <div class="swiper-button-next" ref="heroSwiperNext" aria-label="下一张"></div>
        </div>
      </div>
      <div class="hero-swiper__aside" aria-hidden="true"></div>
    </div>
  </section> -->

  <section class="module-grid fade-up delay-2">
    <div class="module-card" v-for="item in modules" :key="item.id || item.title" role="button" tabindex="0" @click="goModuleBoardCenter(item)">
      <h4>{{ item.title }}</h4>
      <p>{{ item.desc }}</p>
      <p>帖子数量：{{ item.threadCount || 0 }}</p>
    </div>
  </section>

  <section class="content-grid">
    <div class="panel fade-up delay-2 home-hot-panel">
      <div class="section-title">
        <h3>热门</h3>
        <span v-if="offlineMode" class="text-danger">离线演示模式</span>
      </div>
      <div class="tag-list">
        <span
          class="tag"
          :class="{ active: hotRange === tab.key && !hotTag }"
          v-for="tab in hotRangeTabs"
          :key="tab.key"
          @click="setHotRange(tab.key)"
        >{{ tab.label }}</span>
        <span
          class="tag"
          :class="{ active: hotTag === tag }"
          v-for="tag in hotTags"
          :key="tag"
          @click="setHotTag(tag)"
        >{{ tag }}</span>
      </div>
      <div class="thread-list home-hot-list loading-mask--transparent" :class="[hotSwitchClass, { 'loading-placeholder--lg': hotLoading }]" style="margin-top: 18px;" v-loading="hotLoading">
        <div v-if="!hotLoading && hotThreads.length">
          <div class="thread-item" v-for="thread in hotThreads" :key="thread.id" @click="selectThread(thread)">
            <h4>
              <i v-if="!searchQuery" class="fa-solid fa-fire" aria-hidden="true"></i>
              {{ thread.title }}
            </h4>
            <div class="thread-tags">
              <span v-if="thread.boardName">{{ boardPathText(thread) }}</span>
              <span v-if="thread.boardName && thread.tags && thread.tags.length"> · </span>
              <span v-if="thread.tags && thread.tags.length">{{ thread.tags.join(' / ') }}</span>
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
        </div>
        <el-empty
          v-else-if="!hotLoading"
          class="empty-state-card"
          description="暂无热门帖子"
          :image-size="86"
        />
      </div>

    </div>

    <div>
      <div class="panel fade-up delay-3" :class="{ 'loading-placeholder--sm': metaLoading }" v-loading="metaLoading">
        <div class="section-title">
          <h3>平台数据</h3>
        </div>
        <div v-if="!metaLoading" class="stat-grid">
          <div class="stat">
            <div style="font-size: 20px; font-weight: 700;">{{ stats.members }}</div>
            <div class="text-muted">注册成员</div>
          </div>
          <div class="stat">
            <div style="font-size: 20px; font-weight: 700;">{{ stats.online }}</div>
            <div class="text-muted">在线</div>
          </div>
          <div class="stat">
            <div style="font-size: 20px; font-weight: 700;">{{ stats.threads }}</div>
            <div class="text-muted">帖子</div>
          </div>
          <div class="stat">
            <div style="font-size: 20px; font-weight: 700;">{{ stats.replies }}</div>
            <div class="text-muted">回复</div>
          </div>
        </div>
      </div>

    </div>
  </section>

  <section class="cta fade-up delay-3">
    <div>
      <h3>哈哈哈</h3>
      <p class="text-muted" style="margin: 6px 0 0;">在这里发布帖子、组织讨论、沉淀知识</p>
    </div>
    <el-button type="primary" native-type="button" disabled>申请成为版主</el-button>
  </section>

  <el-dialog v-model="announcementDialogVisible" width="560px" title="公告详情" append-to-body>
    <div v-if="announcementDialogCreatedAt" class="announcement-detail-dialog__time">
      发布时间：{{ formatAnnouncementTime(announcementDialogCreatedAt) }}
    </div>
    <div class="announcement-detail-dialog__content">{{ announcementDialogContent }}</div>
  </el-dialog>
</template>

<script>
import { baseLogout, createBaseData, sharedComputed, sharedMethods } from '../../js/app_spa.js';

export default {
  name: 'HomePage',
  data() {
    return {
      ...createBaseData(),
      threads: [],
      selectedThread: null,
      searchQuery: '',
      hotRangeTabs: [
        { key: 'all', label: '全部' },
        { key: 'day', label: '一天内' },
        { key: 'week', label: '一周内' },
        { key: 'month', label: '一月内' },
        { key: 'year', label: '一年内' }
      ],
      hotRange: 'all',
      hotTag: '',
      hotTags: [],
      commentText: '',
      latestComment: null,
      offlineMode: false,
      wsClient: null,
      modules: [],
      stats: {
        members: 0,
        online: 0,
        threads: 0,
        replies: 0
      },
      announcements: [],
      announcementPageSize: 3,
      announcementPage: 1,
      announcementDialogVisible: false,
      announcementDialogContent: '',
      announcementDialogCreatedAt: '',
      hotLoading: false,
      metaLoading: false,
      metaLoadingCount: 0,
      heroSwiper: null,
      heroSlides: ['img/test-1.jpg', 'img/test-2.jpg'],
      hotSwitchClass: ''
    };
  },
  computed: {
    ...sharedComputed,
    hotThreads() {
      return this.threads;
    },
    announcementTotal() {
      return this.announcements.length;
    },
    announcementPageCount() {
      return Math.ceil(this.announcementTotal / this.announcementPageSize);
    },
    pagedAnnouncements() {
      const start = (this.announcementPage - 1) * this.announcementPageSize;
      return this.announcements.slice(start, start + this.announcementPageSize);
    }
  },
  methods: {
    ...sharedMethods,
    onAnnouncementPageChange(page) {
      this.announcementPage = page;
    },
    openAnnouncementDialog(note) {
      const content = typeof note === 'string' ? note : String(note?.content || '');
      this.announcementDialogContent = content;
      this.announcementDialogCreatedAt = typeof note === 'string' ? '' : String(note?.createdAt || '');
      this.announcementDialogVisible = true;
    },
    formatAnnouncementTime(value) {
      if (!value) {
        return '发布时间未知';
      }
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) {
        return '发布时间未知';
      }
      const yy = String(date.getFullYear()).slice(-2);
      const mm = String(date.getMonth() + 1).padStart(2, '0');
      const dd = String(date.getDate()).padStart(2, '0');
      const hh = String(date.getHours()).padStart(2, '0');
      const mi = String(date.getMinutes()).padStart(2, '0');
      return `${yy}/${mm}/${dd} ${hh}:${mi}`;
    },
    resetAnnouncementPage() {
      this.announcementPage = 1;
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
    getFallbackModules() {
      return [
        { id: 'm-1', title: '算法竞赛', desc: '算法、数据结构与竞赛经验分享', threadCount: 128 },
        { id: 'm-2', title: '前端工程', desc: 'Vue/React/构建工具与工程实践', threadCount: 96 },
        { id: 'm-3', title: '后端架构', desc: '服务设计、性能优化与可用性', threadCount: 84 },
        { id: 'm-4', title: '数据库', desc: 'MySQL/Redis/查询优化与建模', threadCount: 73 },
        { id: 'm-5', title: '其它', desc: '其他技术讨论与社区话题', threadCount: 55 }
      ];
    },
    getFallbackAnnouncements() {
      return [
        {
          id: 'fallback-announcement-1',
          content: '欢迎来到江大师工作小屋，开始你的技术分享之旅',
          createdAt: ''
        },
        {
          id: 'fallback-announcement-2',
          content: '社区倡导高质量交流，发布内容请遵守版规',
          createdAt: ''
        }
      ];
    },
    getFallbackStats() {
      return { members: 1024, online: 128, threads: 4096, replies: 12034 };
    },
    logout() {
      baseLogout.call(this);
      if (this.wsClient) {
        this.wsClient.close();
        this.wsClient = null;
      }
    },
    async fetchThreads() {
      this.hotLoading = true;
      try {
        const params = new URLSearchParams({ range: this.hotRange });
        if (this.hotTag) {
          params.set('tag', this.hotTag);
        }
        const response = await this.fetchJson(`${this.apiBase}/api/threads/hot?${params.toString()}`);
        this.threads = response.data || [];
        this.hotTags = Array.isArray(response.tags) ? response.tags : [];
        this.offlineMode = false;
      } catch (error) {
        this.offlineMode = true;
        this.hotTags = ['算法', '前端', '后端', '数据库', 'AI'];
        this.threads = [];
      } finally {
        this.hotLoading = false;
        this.selectedThread = this.threads[0] || null;
      }
    },
    async fetchProfile() {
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
    async fetchMetaData() {
      this.metaLoadingCount += 1;
      this.metaLoading = true;
      try {
        const [modulesRes, announcementsRes] = await Promise.all([
          this.fetchJson(`${this.apiBase}/api/modules`),
          this.fetchJson(`${this.apiBase}/api/announcements`)
        ]);

        const allModules = (modulesRes.data || []).map((item) => ({
          id: item.id,
          title: item.title,
          desc: item.desc,
          threadCount: Number(item.threadCount || 0)
        }));
        const otherModule = allModules.find((item) => item.title === '其它') || null;
        const normalModules = allModules.filter((item) => item.title !== '其它');
        this.modules = otherModule ? [...normalModules.slice(0, 4), otherModule] : normalModules.slice(0, 5);

        this.announcements = (announcementsRes.data || [])
          .map((item) => ({
            id: item.id,
            content: String(item.content || '').trim(),
            createdAt: item.createdAt || ''
          }))
          .filter((item) => item.content);
      } catch (error) {
        this.offlineMode = true;
        this.modules = this.getFallbackModules().slice(0, 5);
        this.announcements = this.getFallbackAnnouncements();
      } finally {
        this.resetAnnouncementPage();
        this.metaLoadingCount = Math.max(0, this.metaLoadingCount - 1);
        this.metaLoading = this.metaLoadingCount > 0;
      }
    },
    goModuleBoardCenter(moduleItem) {
      if (!moduleItem) {
        return;
      }
      const query = {};
      if (moduleItem.id) {
        query.major = moduleItem.id;
      }
      if (moduleItem.title) {
        query.majorTitle = moduleItem.title;
      }
      this.$router.push({ path: '/board-center', query });
    },
    setHotRange(rangeKey) {
      if (this.hotRange === rangeKey && !this.hotTag) {
        return;
      }
      this.hotRange = rangeKey;
      this.hotTag = '';
      this.triggerHotSwitchAnim();
      this.fetchThreads();
    },
    setHotTag(tag) {
      if (this.hotTag === tag) {
        return;
      }
      this.hotTag = tag;
      this.triggerHotSwitchAnim();
      this.fetchThreads();
    },
    triggerHotSwitchAnim() {
      this.hotSwitchClass = '';
      window.setTimeout(() => {
        this.hotSwitchClass = 'fade-up';
        window.setTimeout(() => {
          this.hotSwitchClass = '';
        }, 260);
      }, 0);
    },
    async fetchStats() {
      this.metaLoadingCount += 1;
      this.metaLoading = true;
      try {
        const response = await this.fetchJson(`${this.apiBase}/api/stats`);
        this.stats = response.data || this.getFallbackStats();
      } catch (error) {
        this.stats = this.getFallbackStats();
      } finally {
        this.metaLoadingCount = Math.max(0, this.metaLoadingCount - 1);
        this.metaLoading = this.metaLoadingCount > 0;
      }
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
    async ensureLogin() {
      if (this.token) {
        return;
      }
      this.loadAuthFromStorage();
      if (!this.token) {
        this.offlineMode = true;
      }
    },
    async postComment() {
      if (!this.commentText.trim() || !this.selectedThread) {
        return;
      }
      const payload = {
        content: this.commentText.trim(),
        threadId: this.selectedThread.id
      };
      this.commentText = '';
      if (this.offlineMode) {
        this.pushLocalComment(payload.content);
        return;
      }
      await this.ensureLogin();
      try {
        const response = await this.fetchJson(`${this.apiBase}/api/threads/${this.selectedThread.id}/comments`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.token}`
          },
          body: JSON.stringify(payload)
        });
        const comment = response.data;
        this.selectedThread.comments.unshift(comment);
      } catch (error) {
        this.offlineMode = true;
        this.pushLocalComment(payload.content);
      }
    },
    pushLocalComment(content) {
      if (!this.selectedThread) {
        return;
      }
      const localComment = {
        id: `local-${Date.now()}`,
        author: this.currentUser?.nickname || '访客',
        authorPrefix: this.currentUser?.prefix || null,
        content,
        time: new Date().toLocaleString()
      };
      this.selectedThread.comments.unshift(localComment);
      this.latestComment = localComment;
    },
    connectWebSocket() {
      try {
        if (!this.token) {
          return;
        }
        if (this.wsClient) {
          this.wsClient.close();
        }
        const ws = new WebSocket(`${this.wsUrl}?token=${encodeURIComponent(this.token)}`);
        this.wsClient = ws;
        ws.onmessage = (event) => {
          const message = JSON.parse(event.data);
          if (message.type === 'new-comment' && this.selectedThread) {
            this.latestComment = message.payload;
            if (message.payload.threadId === this.selectedThread.id) {
              this.selectedThread.comments.unshift(message.payload);
            }
          }
        };
        ws.onopen = () => {
          this.offlineMode = false;
          this.fetchStats();
        };
        ws.onclose = () => {
          this.fetchStats();
        };
        ws.onerror = () => {
          this.offlineMode = true;
        };
      } catch (error) {
        this.offlineMode = true;
      }
    },
    goSearchPage() {
      this.$router.push({ path: '/search', query: { autofocus: '1' } });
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
    goCreatePost() {
      if (!this.requireLoginOrRedirect()) {
        return;
      }
      this.$router.push({ path: '/editor', query: { from: this.$route.fullPath } });
    },
    initHeroSwiper() {
      if (!window.Swiper || !this.$refs.heroSwiper) {
        return;
      }
      if (this.heroSwiper) {
        this.heroSwiper.destroy(true, true);
        this.heroSwiper = null;
      }
      this.heroSwiper = new window.Swiper(this.$refs.heroSwiper, {
        loop: true,
        autoplay: {
          delay: 3000,
          disableOnInteraction: false
        },
        navigation: {
          nextEl: this.$refs.heroSwiperNext,
          prevEl: this.$refs.heroSwiperPrev
        },
        pagination: {
          el: this.$refs.heroSwiperPagination,
          clickable: true
        },
        observer: true,
        observeParents: true,
        resizeObserver: true
      });
    },
    handleHeroResize() {
      if (!this.heroSwiper) {
        return;
      }
      this.heroSwiper.update();
      if (typeof this.heroSwiper.updateSize === 'function') {
        this.heroSwiper.updateSize();
      }
      if (typeof this.heroSwiper.updateSlides === 'function') {
        this.heroSwiper.updateSlides();
      }
      if (typeof this.heroSwiper.updateProgress === 'function') {
        this.heroSwiper.updateProgress();
      }
      if (typeof this.heroSwiper.updateSlidesClasses === 'function') {
        this.heroSwiper.updateSlidesClasses();
      }
    }
  },
  mounted() {
    this.initTheme();
    this.loadAuthFromStorage();
    this.fetchMetaData();
    this.fetchStats();
    this.fetchThreads();
    if (this.token) {
      this.fetchProfile().then(() => this.connectWebSocket());
    }
    this.$nextTick(() => {
      this.initHeroSwiper();
    });
    window.addEventListener('resize', this.handleHeroResize);
  },
  beforeUnmount() {
    window.removeEventListener('resize', this.handleHeroResize);
    if (this.heroSwiper) {
      this.heroSwiper.destroy(true, true);
      this.heroSwiper = null;
    }
  }
};
</script>
