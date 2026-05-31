<template>
  <el-drawer
    v-model="drawerVisible"
    direction="rtl"
    size="50%"
    title="消息中心"
    append-to-body
    class="profile-drawer message-drawer"
    :close-on-click-modal="true"
    :lock-scroll="true"
    modal-class="drawer-overlay-lock"
  >
    <section class="panel profile-card message-center-page message-drawer-content fade-up delay-1">
    <!-- <div class="section-title">
      <h3>消息中心</h3>
      <div>
        <el-button round plain native-type="button" @click="goBack">
        <i class="fa-solid fa-arrow-left" aria-hidden="true"></i>
        &nbsp;返回</el-button>
      </div>
    </div> -->

    <div class="message-center-layout">
      <aside class="message-center-sidebar">
        <el-button
          v-for="tab in tabs"
          :key="tab.key"
          native-type="button"
          class="message-tab"
          :class="{ 'is-active': activeFilter === tab.key }"
          @click="switchFilter(tab.key)"
        >
          <span>{{ tab.label }}</span>
          <span class="message-tab__count">{{ getCounter(tab.key) }}</span>
        </el-button>
      </aside>

      <div class="message-center-content">
        <div class="message-center-toolbar">
          <span>{{ currentFilterLabel }}</span>
          <div class="message-center-toolbar__actions">
            <el-button round plain native-type="button" @click="markCurrentAsRead">
            <i class="fa-solid fa-broom"></i>
             &nbsp;
            一键已读</el-button>
            <el-button round plain native-type="button" @click="clearCurrent">
            <i class="fa-solid fa-trash"></i>
             &nbsp;
            清空</el-button>
          </div>
        </div>
        <transition name="message-pane" mode="out-in">
          <div class="message-center-body" :key="activeFilter">
            <div v-if="loading" class="message-list message-list--loading">
              <div class="message-item message-item--skeleton" v-for="n in 4" :key="n"></div>
            </div>

            <div v-else-if="messages.length === 0" class="message-empty">
              <el-empty class="empty-state-card" description="暂无消息" :image-size="86" />
            </div>

            <div v-else>
              <div class="message-list message-list--scroll custom-scrollbar">
                <article
                  v-for="item in messages"
                  :key="item.id"
                  class="message-item"
                  :class="{ 'is-unread': !item.isRead, 'message-item--new': isNewMessage(item.id), 'message-item--system': isSystemMessage(item) }"
                  @click="openMessage(item)"
                >
                  <div class="message-item__head">
                    <span class="message-item__type">
                      <i :class="messageTypeIconClass(item.type)" aria-hidden="true"></i>
                      {{ mapTypeLabel(item.type) }}
                    </span>
                    <span class="message-item__time">{{ formatRelativeMessageTime(item.createdAt) }}</span>
                  </div>
                  <h4 class="message-item__title">
                    {{ item.title }}
                    <span v-if="!item.isRead" class="message-item__dot" aria-label="未读"></span>
                  </h4>
                  <p class="message-item__content" style="white-space: pre-line;">{{ formatMessageContent(item) }}</p>
                  <p v-if="messageSnippet(item)" class="message-item__subcontent">“{{ messageSnippet(item) }}”</p>
          
                  <div class="message-item__footer">
                    <span class="message-item__footer-meta">
                      <span v-if="showActor(item)" class="message-item__actor">
                        <span class="avatar-wrap avatar-wrap--comment message-item__actor-avatar-wrap">
                          <img class="message-item__actor-avatar" :src="item.actor.avatarUrl || 'img/head/default_head.png'" :alt="item.actor.nickname" />
                        </span>
                        <span v-if="item.actor.prefix" class="user-prefix" :style="prefixStyle(item.actor.prefix)">{{ item.actor.prefix.label }}</span>
                        <span>{{ item.actor.nickname }}</span>
                      </span>
                      <span v-else-if="isSystemMessage(item)" class="message-item__system-source">
                        <i class="fa-solid fa-shield-halved" aria-hidden="true"></i>
                        系统通知
                      </span>
                      <span class="message-item__footer-time">{{ formatExactMessageTime(item.createdAt) }}</span>
                    </span>
                    <el-button
                    round
                      v-if="!item.isRead"
                      plain
                      native-type="button"
                      class="message-item__read-btn"
                      @click.stop="markOneAsRead(item)"
                    >
                    <i class="fa-solid fa-check"></i>&nbsp;
                      
                    </el-button>
                  </div>
                </article>
              </div>
            </div>
          </div>
        </transition>
      </div>
    </div>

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
    </section>
  </el-drawer>
</template>

<script>
import { createBaseData, sharedMethods } from '../../js/app_spa.js';

export default {
  name: 'MessageCenterDrawer',
  data() {
    return {
      ...createBaseData(),
      drawerVisible: false,
      loading: false,
      activeFilter: 'all',
      baseTabs: [
        { key: 'all', label: '全部消息' },
        { key: 'unread', label: '未读消息' },
        { key: 'read', label: '已读消息' },
        { key: 'comment', label: '评论消息' },
        { key: 'follow', label: '关注消息' },
        { key: 'like', label: '点赞消息' },
        { key: 'appeal', label: '申述消息', adminOnly: true },
        { key: 'system', label: '系统消息' }
      ],
      messages: [],
      counters: {
        all: 0,
        unread: 0,
        read: 0,
        comment: 0,
        follow: 0,
        like: 0,
        system: 0,
        unreadTotal: 0
      },
      pagination: {
        page: 1,
        pageSize: 100,
        total: 0,
        totalPages: 1
      },
      realtimeRefreshPending: false,
      newMessageFxById: {},
      newMessageFxTimers: {}
    };
  },
  computed: {
    isAdminUser() {
      return String(this.currentUser?.role || '').trim() === 'admin';
    },
    tabs() {
      return this.baseTabs.filter((tab) => !tab.adminOnly || this.isAdminUser);
    },
    currentFilterLabel() {
      const current = this.tabs.find((tab) => tab.key === this.activeFilter);
      return current ? current.label : '全部消息';
    }
  },
  methods: {
    ...sharedMethods,
    emitBackTopVisibility(visible) {
      window.dispatchEvent(new CustomEvent('laolong:drawer-visibility', {
        detail: {
          source: 'message-center-drawer',
          visible: Boolean(visible)
        }
      }));
    },
    ensureTokenOrRedirect() {
      if (this.token) {
        return true;
      }
      this.loadAuthFromStorage();
      if (!this.token) {
        this.$router.push({ path: '/login', query: { redirect: this.$route.fullPath || '/profile' } });
        return false;
      }
      return true;
    },
    async openDrawer() {
      this.initTheme();
      this.loadAuthFromStorage();
      if (!this.ensureTokenOrRedirect()) {
        return;
      }
      if (!this.tabs.some((tab) => tab.key === this.activeFilter)) {
        this.activeFilter = 'all';
      }
      this.drawerVisible = true;
      this.pagination.page = 1;
      await this.fetchMessages();
    },
    closeDrawer() {
      this.drawerVisible = false;
    },
    handleOpenMessageCenter() {
      this.openDrawer();
    },
    goBack() {
      this.closeDrawer();
    },
    isSystemMessage(item) {
      return String(item?.category || '').trim() === 'system';
    },
    showActor(item) {
      return Boolean(item?.actor && !this.isSystemMessage(item));
    },
    messageTypeIconClass(type) {
      const map = {
        thread_commented: 'fa-regular fa-comment-dots',
        comment_replied: 'fa-solid fa-reply',
        thread_liked: 'fa-regular fa-thumbs-up',
        comment_liked: 'fa-solid fa-heart',
        reply_liked: 'fa-solid fa-heart-circle-check',
        followed: 'fa-solid fa-user-plus',
        follow_back: 'fa-solid fa-user-check',
        appeal_submitted_admin: 'fa-solid fa-scale-balanced',
        announcement_published: 'fa-solid fa-bullhorn',
        post_review_submitted: 'fa-solid fa-hourglass-half',
        thread_review_approved: 'fa-solid fa-circle-check',
        thread_review_rejected: 'fa-solid fa-circle-xmark',
        profile_updated: 'fa-regular fa-id-card',
        post_published: 'fa-regular fa-pen-to-square',
        register_success: 'fa-solid fa-circle-info'
      };
      return map[type] || 'fa-solid fa-circle-info';
    },
    getCounter(key) {
      if (key === 'all') {
        return this.counters.all || 0;
      }
      if (key === 'unread') {
        return this.counters.unread || 0;
      }
      if (key === 'read') {
        return this.counters.read || 0;
      }
      if (key === 'comment') {
        return this.counters.comment || 0;
      }
      if (key === 'follow') {
        return this.counters.follow || 0;
      }
      if (key === 'like') {
        return this.counters.like || 0;
      }
      if (key === 'system') {
        return this.counters.system || 0;
      }
      if (key === 'appeal') {
        return this.counters.appeal || 0;
      }
      return 0;
    },
    mapTypeLabel(type) {
      const map = {
        thread_commented: '评论了你的帖子',
        comment_replied: '回复了你的评论',
        thread_liked: '点赞了你的帖子',
        comment_liked: '点赞了你的评论',
        reply_liked: '点赞了你的回复',
        followed: '关注了你',
        follow_back: '回关了你',
        appeal_submitted_admin: '提交了申述',
        announcement_published: '公告通知',
        post_review_submitted: '审核通知',
        thread_review_approved: '审核通过',
        thread_review_rejected: '审核驳回',
        profile_updated: '资料消息',
        post_published: '发帖消息',
        register_success: '系统通知'
      };
      return map[type] || '系统通知';
    },
    formatRelativeMessageTime(value) {
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) {
        return '';
      }
      const now = Date.now();
      const diffMs = Math.max(0, now - date.getTime());
      const seconds = Math.floor(diffMs / 1000);
      if (seconds < 60) {
        return `${seconds}秒前`;
      }
      const minutes = Math.floor(seconds / 60);
      if (minutes < 60) {
        return `${minutes}分钟前`;
      }
      const hours = Math.floor(minutes / 60);
      if (hours < 24) {
        return `${hours}小时前`;
      }
      const days = Math.floor(hours / 24);
      if (days < 30) {
        return `${days}天前`;
      }
      const months = Math.floor(days / 30);
      if (months < 12) {
        return `${months}月前`;
      }
      const years = Math.floor(months / 12);
      return `${years}年前`;
    },
    formatExactMessageTime(value) {
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) {
        return '';
      }
      const yy = String(date.getFullYear());
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      const hour = String(date.getHours()).padStart(2, '0');
      const minute = String(date.getMinutes()).padStart(2, '0');
      const second = String(date.getSeconds()).padStart(2, '0');
      return `${yy}.${month}.${day} ${hour}:${minute}:${second}`;
    },
    messageSnippet(item) {
      return String(item?.extra?.contentSnippet || '').trim();
    },
    formatMessageContent(item) {
      const type = String(item?.type || '').trim();
      const content = String(item?.content || '').trim();
      if (!content) {
        return '';
      }
      if (type === 'punishment_created') {
        return content
          .replace(/\s+原因：/g, '\n原因：')
          .replace(/\s+结束时间：/g, '\n结束时间：')
          .replace(/\s+时长：/g, '\n时长：');
      }
      if (type === 'appeal_rejected' || type === 'appeal_approved') {
        return content
          .replace(/[，,]\s*原因：/g, '\n原因：')
          .replace(/\s+原因：/g, '\n原因：');
      }
      return content;
    },
    isNewMessage(messageId) {
      return Boolean(this.newMessageFxById[String(messageId || '')]);
    },
    markIncomingAsNew(incomingItems, previousIds) {
      const newIds = (incomingItems || [])
        .map((item) => String(item?.id || '').trim())
        .filter((id) => id && !previousIds.has(id));
      newIds.forEach((id) => {
        if (this.newMessageFxTimers[id]) {
          clearTimeout(this.newMessageFxTimers[id]);
        }
        this.newMessageFxById = {
          ...this.newMessageFxById,
          [id]: true
        };
        this.newMessageFxTimers[id] = setTimeout(() => {
          const next = { ...this.newMessageFxById };
          delete next[id];
          this.newMessageFxById = next;
          if (this.newMessageFxTimers[id]) {
            clearTimeout(this.newMessageFxTimers[id]);
            delete this.newMessageFxTimers[id];
          }
        }, 2000);
      });
    },
    handleNotificationsChanged() {
      if (!this.token) {
        return;
      }
      this.realtimeRefreshPending = true;
      this.pagination.page = 1;
      this.fetchMessages();
    },
    async fetchMessages() {
      if (!this.token) {
        this.messages = [];
        return;
      }
      this.loading = true;
      const previousIds = new Set((this.messages || []).map((item) => String(item?.id || '').trim()));
      try {
        const params = new URLSearchParams({
          filter: this.activeFilter,
          page: String(this.pagination.page),
          pageSize: String(this.pagination.pageSize)
        });
        const response = await this.fetchJson(`${this.apiBase}/api/notifications?${params.toString()}`, {
          headers: {
            Authorization: `Bearer ${this.token}`
          }
        });
        const payload = response.data || {};
        const incomingItems = Array.isArray(payload.items) ? payload.items : [];
        this.messages = incomingItems;
        if (this.realtimeRefreshPending) {
          this.markIncomingAsNew(incomingItems, previousIds);
        }
        this.counters = {
          ...this.counters,
          ...(payload.counters || {})
        };
        this.pagination = {
          ...this.pagination,
          ...(payload.pagination || {})
        };
        window.dispatchEvent(new CustomEvent('notifications-changed'));
      } catch (error) {
        this.messages = [];
      } finally {
        this.loading = false;
        this.realtimeRefreshPending = false;
      }
    },
    switchFilter(filterKey) {
      if (!this.tabs.some((tab) => tab.key === filterKey)) {
        return;
      }
      this.activeFilter = filterKey;
      this.pagination.page = 1;
      this.fetchMessages();
    },
    async markOneAsRead(item) {
      if (!item || item.isRead || !this.token) {
        return;
      }
      try {
        const response = await this.fetchJson(`${this.apiBase}/api/notifications/${item.id}/read`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${this.token}`
          }
        });
        item.isRead = true;
        if (response?.data?.counters) {
          this.counters = {
            ...this.counters,
            ...response.data.counters
          };
        }
        window.dispatchEvent(new CustomEvent('notifications-changed'));
      } catch (error) {
        // ignore
      }
    },
    async markCurrentAsRead() {
      if (!this.token) {
        return;
      }
      try {
        const response = await this.fetchJson(`${this.apiBase}/api/notifications/read-all`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.token}`
          },
          body: JSON.stringify({ filter: this.activeFilter })
        });
        if (response?.data?.counters) {
          this.counters = {
            ...this.counters,
            ...response.data.counters
          };
        }
        this.pagination.page = 1;
        await this.fetchMessages();
      } catch (error) {
        // ignore
      }
    },
    async clearCurrent() {
      if (!this.token) {
        return;
      }
      const ok = await this.showConfirm({
        title: '确认清空',
        message: '将清空全部消息，是否继续？',
        confirmLabel: '清空',
        cancelLabel: '取消'
      });
      if (!ok) {
        return;
      }

      try {
        const response = await this.fetchJson(`${this.apiBase}/api/notifications/clear`, {
          method: 'DELETE',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.token}`
          },
          body: JSON.stringify({ filter: this.activeFilter })
        });
        if (response?.data?.counters) {
          this.counters = {
            ...this.counters,
            ...response.data.counters
          };
        }
        this.pagination.page = 1;
        await this.fetchMessages();
      } catch (error) {
        // ignore
      }
    },
    async openMessage(item) {
      await this.markOneAsRead(item);
      if (String(item?.type || '').trim() === 'thread_review_rejected') {
        const reason = String(item?.extra?.rejectReason || '').trim();
        await this.showDialog({
          title: '审核驳回原因',
          message: reason || '管理员未填写驳回原因',
          confirmLabel: '我知道了'
        });
        return;
      }
      if (item && item.jumpPath) {
        if (item.jumpPath.startsWith('/post')) {
          this.closeDrawer();
          const [path, queryText = ''] = item.jumpPath.split('?');
          const params = new URLSearchParams(queryText);
          params.set('from', this.$route.fullPath || '/profile');
          this.$router.push({
            path,
            query: Object.fromEntries(params.entries())
          });
          return;
        }
        if (item.jumpPath.startsWith('/chat')) {
          const [, queryText = ''] = item.jumpPath.split('?');
          const params = new URLSearchParams(queryText);
          const peerId = String(params.get('peerId') || '').trim();
          this.closeDrawer();
          window.dispatchEvent(new CustomEvent('open-chat-center', {
            detail: {
              peerId,
              from: this.$route.fullPath || '/profile'
            }
          }));
          return;
        }
        this.closeDrawer();
        this.$router.push(item.jumpPath);
      }
    }
  },
  watch: {
    drawerVisible(nextValue) {
      this.emitBackTopVisibility(nextValue);
    }
  },
  mounted() {
    this.initTheme();
    this.loadAuthFromStorage();
    if (!this.tabs.some((tab) => tab.key === this.activeFilter)) {
      this.activeFilter = 'all';
    }
    window.addEventListener('open-message-center', this.handleOpenMessageCenter);
    window.addEventListener('notifications-changed', this.handleNotificationsChanged);
  },
  beforeUnmount() {
    this.emitBackTopVisibility(false);
    window.removeEventListener('open-message-center', this.handleOpenMessageCenter);
    window.removeEventListener('notifications-changed', this.handleNotificationsChanged);
    Object.keys(this.newMessageFxTimers).forEach((id) => {
      clearTimeout(this.newMessageFxTimers[id]);
      delete this.newMessageFxTimers[id];
    });
  }
};
</script>
