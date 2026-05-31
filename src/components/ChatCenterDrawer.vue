<template>
  <el-drawer
    v-model="drawerVisible"
    direction="rtl"
    size="70%"
    title="聊天中心"
    append-to-body
    class="profile-drawer chat-drawer"
    :close-on-click-modal="true"
    :lock-scroll="true"
    modal-class="drawer-overlay-lock"
  >
    <section class="panel profile-card chat-center-page chat-drawer-content fade-up delay-1">
    <div class="section-title">
      <h3></h3>
      <div class="chat-toolbar-actions">
        <!-- <el-button round plain native-type="button" @click="goBack">返回</el-button> -->
        <el-button round plain native-type="button" :disabled="!hasUnreadSessions" @click="markAllAsRead">
        <i class="fa-solid fa-broom"></i>一键已读
        </el-button>
      </div>
    </div>

    <div class="chat-center-layout">
      <aside class="chat-sidebar" :class="{ 'loading-placeholder--md': loadingSessions }" v-loading="loadingSessions">
        <div v-if="!loadingSessions && !sessions.length" class="chat-empty">
          <el-empty class="empty-state-card" description="暂无聊天会话" :image-size="86" />
        </div>
        <div v-else-if="!loadingSessions" class="chat-session-list custom-scrollbar">
          <article
            v-for="session in sessions"
            :key="session.peer.id"
            class="chat-session-item"
            :class="{ active: activePeerId === session.peer.id, 'chat-session-item--pinned': session.pinned }"
            @click="openSession(session.peer.id)"
          >
            <div class="chat-session-item__head">
              <span class="avatar-wrap avatar-wrap--comment chat-session-item__avatar-wrap">
                <img class="chat-session-item__avatar" :src="session.peer.avatarUrl" :alt="session.peer.nickname" />
                <span v-if="session.peer.online" class="thread-author__status" aria-label="在线"></span>
                <el-badge
                  v-if="session.unreadCount > 0"
                  class="chat-session-item__badge chat-session-item__badge--avatar"
                  :value="session.unreadCount > 2 ? session.unreadCount : ''"
                  :max="99"
                  :is-dot="session.unreadCount <= 2"
                />
              </span>
              <div class="chat-session-item__main">
                <div class="chat-session-item__name-row">
                  <span class="chat-session-item__name">
                   
                    {{ session.peer.nickname }}
                  </span>
                  <span v-if="relationTagLabel(session.peer)" class="chat-relation-tag" :class="`chat-relation-tag--${relationTagType(session.peer)}`">
                    {{ relationTagLabel(session.peer) }}
                  </span>
                  <span class="chat-session-item__time">{{ formatSessionTime(session.lastMessage?.createdAt) }}</span>
                </div>
                <p class="chat-session-item__snippet">{{ session.lastMessage?.content || '暂无消息' }}</p>
              </div>
              <div class="chat-session-item__actions">
                <el-button plain class="chat-action-btn" native-type="button" :title="session.pinned ? '取消置顶' : '置顶'" :disabled="pinningPeerId === session.peer.id" @click.stop="togglePin(session)">
                  <i :class="session.pinned ? 'fa-solid fa-thumbtack-slash' : 'fa-solid fa-thumbtack'" aria-hidden="true"></i>
                </el-button>
                <el-button plain class="chat-action-btn" native-type="button" title="删除聊天" @click.stop="removeConversation(session)">
                  <i class="fa-regular fa-trash-can" aria-hidden="true"></i>
                </el-button>
              </div>
            </div>
          </article>
        </div>
      </aside>

      <div class="chat-main">
        <div v-if="!activePeer" class="chat-empty chat-empty--main">
          <el-empty class="empty-state-card" description="请选择一个聊天对象开始聊天" :image-size="86" />
        </div>
        <template v-else>
          <div class="chat-main__head">
            <el-button class="chat-main__peer-link" native-type="button" @click="goActivePeerProfile">
              <span class="avatar-wrap avatar-wrap--comment chat-main__peer-avatar-wrap">
                <img class="chat-main__peer-avatar" :src="activePeer.avatarUrl" :alt="activePeer.nickname" />
                <span v-if="activePeer.online" class="thread-author__status" aria-label="在线"></span>
              </span>
              <span class="chat-main__peer-meta">
                <span>
                  <span v-if="activePeer.prefix" class="user-prefix" :style="prefixStyle(activePeer.prefix)">{{ activePeer.prefix.label }}</span>
                  {{ activePeer.nickname }}
                </span>
                <span v-if="relationTagLabel(activePeer)" class="chat-relation-tag" :class="`chat-relation-tag--${relationTagType(activePeer)}`">
                  {{ relationTagLabel(activePeer) }}
                </span>
              </span>
            </el-button>
            <el-button
              class="chat-follow-btn"
              plain
              native-type="button"
              :loading="followSubmitting"
              :disabled="!activePeer || activePeer.id === currentUser?.id"
              @click="toggleFollowActivePeer"
            >
              {{ followButtonLabel }}
            </el-button>
          </div>
          <div class="chat-message-wrap">
            <el-button
              v-if="showScrollToBottom"
              class="chat-scroll-bottom-btn"
              native-type="button"
              @click="scrollToBottom()"
            >
              <i class="fa-solid fa-angles-down" aria-hidden="true"></i>
              <span v-if="showNewMessageHint" class="chat-scroll-bottom-btn__text" @click.stop="scrollToBottom()">您有{{ newMessageCount }}条新的未读消息</span>
            </el-button>
            <div
              ref="messageContainer"
              :class="[
                'chat-message-list',
                'custom-scrollbar',
                { 'chat-message-list--empty': !hasRealMessages }
              ]"
              @scroll="handleMessageScroll"
            >
            <div v-if="loadingMessages && !hasRealMessages" class="chat-empty">加载消息中...</div>
            <div v-else-if="!loadingMessages && !hasRealMessages" class="chat-empty">
              <el-empty class="empty-state-card" description="暂无聊天记录" :image-size="86" />
            </div>
            <article
              v-for="msg in messages"
              :key="msg.id"
              class="chat-message-item"
              :class="{ 'chat-message-item--mine': msg.isMine, 'chat-message-item--system': msg.system }"
            >
              <template v-if="msg.system">
                <div class="chat-message-item__system">{{ msg.content }}</div>
              </template>
              <template v-else>
              <span class="avatar-wrap avatar-wrap--comment chat-message-item__avatar-wrap">
                <img class="chat-message-item__avatar" :src="messageAvatar(msg)" :alt="messageNickname(msg)" />
                <span v-if="messageAvatarOnline(msg)" class="thread-author__status" aria-label="在线"></span>
              </span>
              <div class="chat-message-item__content">
                <div class="chat-message-item__bubble">{{ msg.content }}</div>
                <div class="chat-message-item__meta">
                  <span class="chat-message-item__time">{{ formatExactMessageTime(msg.createdAt) }}</span>
                  <span v-if="messageReadStatus(msg)" class="chat-message-item__status">{{ messageReadStatus(msg) }}</span>
                </div>
              </div>
              </template>
            </article>
            </div>
          </div>
          <div class="chat-editor">
            <el-input
              
              v-model="draftText"
              type="textarea"
              :rows="3"
              maxlength="500"
              placeholder="输入消息，按回车发送（Shift+Enter换行）"
              @keydown.enter.exact.prevent="sendMessage"
            />
            <div class="chat-editor__foot">
              <span class="text-muted">{{ draftText.length }}/500</span>
              <el-button round type="primary" native-type="button" :disabled="!canSend" @click="sendMessage">发送</el-button>
            </div>
          </div>
        </template>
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
import { createBaseData, sharedComputed, sharedMethods } from '../../js/app_spa.js';
import { ElMessage } from 'element-plus';

export default {
  name: 'ChatCenterDrawer',
  data() {
    return {
      ...createBaseData(),
      drawerVisible: false,
      loadingSessions: false,
      loadingMessages: false,
      sessions: [],
      activePeerId: '',
      activePeer: null,
      messages: [],
      draftText: '',
      sessionScrollTopByPeer: {},
      isMessageListAtBottom: true,
      showNewMessageHint: false,
      pinningPeerId: '',
      followSubmitting: false,
      pendingRelationHintByPeer: {},
      markReadPendingByPeer: {},
      markReadDebounceTimerByPeer: {},
      chatSocket: null,
      reconnectTimer: null,
      pendingOpenPeerId: ''
    };
  },
  computed: {
    ...sharedComputed,
    hasRealMessages() {
      return this.messages.some((item) => !item?.system);
    },
    canSend() {
      const text = String(this.draftText || '').trim();
      return Boolean(text) && text.length <= 500;
    },
    hasUnreadSessions() {
      return this.sessions.some((session) => Number(session?.unreadCount || 0) > 0);
    },
    showScrollToBottom() {
      return Boolean(this.activePeer) && !this.isMessageListAtBottom;
    },
    followButtonLabel() {
      if (!this.activePeer || this.activePeer.id === this.currentUser?.id) {
        return '关注';
      }
      if (this.activePeer.following && this.activePeer.followedBy) {
        return '互相关注';
      }
      if (this.activePeer.following) {
        return '已关注';
      }
      if (this.activePeer.followedBy) {
        return '回关';
      }
      return '关注';
    }
  },
  methods: {
    ...sharedMethods,
    async fetchChatJson(url, options = {}) {
      const response = await fetch(url, options);
      if (!response.ok) {
        let responseMessage = '';
        try {
          const payload = await response.json();
          responseMessage = String(payload?.message || '').trim();
        } catch (error) {
          responseMessage = '';
        }
        throw new Error(responseMessage || `Request failed: ${response.status}`);
      }
      return response.json();
    },
    emitBackTopVisibility(visible) {
      window.dispatchEvent(new CustomEvent('laolong:drawer-visibility', {
        detail: {
          source: 'chat-center-drawer',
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
    async openDrawer(detail = {}) {
      this.initTheme();
      this.loadAuthFromStorage();
      if (!this.ensureTokenOrRedirect()) {
        return;
      }
      this.drawerVisible = true;
      this.pendingOpenPeerId = String(detail?.peerId || '').trim();
      this.connectChatSocket();
      await this.fetchSessions(!this.pendingOpenPeerId);
      if (this.pendingOpenPeerId) {
        await this.openSession(this.pendingOpenPeerId);
      }
    },
    handleOpenChatCenter(event) {
      this.openDrawer(event?.detail || {});
    },
    closeDrawer() {
      this.drawerVisible = false;
    },
    goBack() {
      this.closeDrawer();
    },
    formatSessionTime(value) {
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) {
        return '';
      }
      const now = new Date();
      const sameDay =
        now.getFullYear() === date.getFullYear() &&
        now.getMonth() === date.getMonth() &&
        now.getDate() === date.getDate();
      if (sameDay) {
        const hh = String(date.getHours()).padStart(2, '0');
        const mm = String(date.getMinutes()).padStart(2, '0');
        return `${hh}:${mm}`;
      }
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return `${month}-${day}`;
    },
    formatExactMessageTime(value) {
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) {
        return '';
      }
      const hh = String(date.getHours()).padStart(2, '0');
      const mm = String(date.getMinutes()).padStart(2, '0');
      const ss = String(date.getSeconds()).padStart(2, '0');
      return `${hh}:${mm}:${ss}`;
    },
    messageAvatar(message) {
      if (message?.isMine) {
        return this.currentUser?.avatarUrl || 'img/head/default_head.png';
      }
      return this.activePeer?.avatarUrl || 'img/head/default_head.png';
    },
    messageNickname(message) {
      if (message?.isMine) {
        return this.currentUser?.nickname || '我';
      }
      return this.activePeer?.nickname || '用户';
    },
    messageAvatarOnline(message) {
      if (message?.isMine) {
        return Boolean(this.currentUser);
      }
      return Boolean(this.activePeer?.online);
    },
    messageReadStatus(message) {
      if (!message?.isMine) {
        return '';
      }
      return message.isRead ? '已读' : '未读';
    },
    normalizePayloadPeerInfo(peer) {
      if (!peer || !peer.id) {
        return null;
      }
      const id = String(peer.id || '').trim();
      if (!id) {
        return null;
      }
      const nickname = String(peer.nickname || '用户').trim() || '用户';
      const avatarUrl = String(peer.avatarUrl || 'img/head/default_head.png').trim() || 'img/head/default_head.png';
      const following = Boolean(peer.following);
      const followedBy = Boolean(peer.followedBy);
      const relationTag = String(peer.relationTag || (following && followedBy ? 'friend' : followedBy ? 'fan' : 'stranger')).trim();
      return {
        id,
        nickname,
        avatarUrl,
        prefix: peer.prefix || null,
        online: Boolean(peer.online),
        following,
        followedBy,
        relationTag
      };
    },
    getPeerInfoFromMessagePayload(payload, peerId) {
      const safePeerId = String(peerId || '').trim();
      if (!safePeerId || !payload) {
        return null;
      }
      const tryExtract = (source) => {
        if (!source || !source.id) {
          return null;
        }
        if (String(source.id || '').trim() !== safePeerId) {
          return null;
        }
        return this.normalizePayloadPeerInfo(source);
      };
      return tryExtract(payload.sender) || tryExtract(payload.receiver);
    },
    relationTagType(peer) {
      return String(peer?.relationTag || 'stranger').trim() || 'stranger';
    },
    relationTagLabel(peer) {
      const type = this.relationTagType(peer);
      if (type === 'friend') {
        return '朋友';
      }
      if (type === 'fan') {
        return '粉丝';
      }
      return '陌生人';
    },
    applyFollowStateToPeer(peer, followState = {}) {
      const following = Boolean(followState?.following);
      const followedBy = Boolean(followState?.followedBy);
      const relationTag = following && followedBy ? 'friend' : (!following && followedBy ? 'fan' : 'stranger');
      return {
        ...(peer || {}),
        following,
        followedBy,
        relationTag
      };
    },
    syncPeerFollowState(peerId, followState) {
      const safePeerId = String(peerId || '').trim();
      if (!safePeerId) {
        return;
      }
      this.sessions = this.sessions.map((session) => {
        if (String(session?.peer?.id || '') !== safePeerId) {
          return session;
        }
        return {
          ...session,
          peer: this.applyFollowStateToPeer(session.peer, followState)
        };
      });
      if (String(this.activePeer?.id || '') === safePeerId) {
        this.activePeer = this.applyFollowStateToPeer(this.activePeer, followState);
      }
    },
    async toggleFollowActivePeer() {
      const peerId = String(this.activePeer?.id || '').trim();
      if (!peerId || peerId === String(this.currentUser?.id || '') || this.followSubmitting) {
        return;
      }
      this.followSubmitting = true;
      try {
        const following = Boolean(this.activePeer?.following);
        if (following) {
          const ok = await this.showConfirm({
            title: '确认取消关注',
            message: '确认取消关注该用户吗？',
            confirmLabel: '确认',
            cancelLabel: '取消'
          });
          if (!ok) {
            return;
          }
        }
        const method = following ? 'DELETE' : 'POST';
        const response = await this.fetchJson(`${this.apiBase}/api/users/${encodeURIComponent(peerId)}/follow`, {
          method,
          headers: {
            Authorization: `Bearer ${this.token}`
          }
        });
        const data = response?.data || {};
        this.syncPeerFollowState(peerId, {
          following: Boolean(data.following),
          followedBy: Boolean(data.followedBy)
        });
      } catch (error) {
        ElMessage.error('关注操作失败，请稍后重试');
      } finally {
        this.followSubmitting = false;
      }
    },
    appendSystemHint(content) {
      const text = String(content || '').trim();
      if (!text) {
        return;
      }
      const exists = this.messages.some((item) => item?.system && String(item?.content || '') === text);
      if (exists) {
        return;
      }
      this.messages.push({
        id: `system-hint-${Date.now()}`,
        system: true,
        content: text,
        createdAt: new Date().toISOString(),
        isMine: false
      });
      this.$nextTick(() => {
        this.scrollToBottom('auto');
      });
    },
    appendSendLimitHint() {
      this.appendSystemHint('在对方回关或回复你之前，你只能发送一条信息');
    },
    relationChangeHintText(action) {
      const type = String(action || '').trim();
      if (type === 'follow_back') {
        return '该用户回关了你';
      }
      if (type === 'follow') {
        return '该用户关注了你';
      }
      if (type === 'unfollow') {
        return '该用户取消关注了你';
      }
      return '';
    },
    setPendingRelationHint(peerId, action) {
      const safePeerId = String(peerId || '').trim();
      const hintText = this.relationChangeHintText(action);
      if (!safePeerId || !hintText) {
        return;
      }
      this.pendingRelationHintByPeer = {
        ...this.pendingRelationHintByPeer,
        [safePeerId]: hintText
      };
    },
    clearPendingRelationHint(peerId) {
      const safePeerId = String(peerId || '').trim();
      if (!safePeerId) {
        return;
      }
      if (!this.pendingRelationHintByPeer[safePeerId]) {
        return;
      }
      const next = { ...this.pendingRelationHintByPeer };
      delete next[safePeerId];
      this.pendingRelationHintByPeer = next;
    },
    consumePendingRelationHint(peerId) {
      const safePeerId = String(peerId || '').trim();
      if (!safePeerId) {
        return '';
      }
      const hintText = String(this.pendingRelationHintByPeer?.[safePeerId] || '').trim();
      if (!hintText) {
        return '';
      }
      const next = { ...this.pendingRelationHintByPeer };
      delete next[safePeerId];
      this.pendingRelationHintByPeer = next;
      return hintText;
    },
    getMessageContainer() {
      return this.$refs.messageContainer || null;
    },
    isAtBottom(threshold = 24) {
      const el = this.getMessageContainer();
      if (!el) {
        return true;
      }
      const remain = el.scrollHeight - el.scrollTop - el.clientHeight;
      return remain <= threshold;
    },
    cacheActiveSessionScrollTop() {
      const peerId = String(this.activePeerId || '').trim();
      const el = this.getMessageContainer();
      if (!peerId || !el) {
        return;
      }
      this.sessionScrollTopByPeer[peerId] = el.scrollTop;
    },
    restoreSessionScrollTop(peerId) {
      const key = String(peerId || '').trim();
      const el = this.getMessageContainer();
      if (!key || !el) {
        return false;
      }
      const cachedTop = this.sessionScrollTopByPeer[key];
      if (!Number.isFinite(cachedTop)) {
        return false;
      }
      el.scrollTop = cachedTop;
      return true;
    },
    handleMessageScroll() {
      const wasAtBottom = this.isMessageListAtBottom;
      this.cacheActiveSessionScrollTop();
      this.isMessageListAtBottom = this.isAtBottom();
      if (this.isMessageListAtBottom) {
        this.showNewMessageHint = false;
        if (!wasAtBottom) {
          this.markActiveSessionAsReadIfNeeded();
        }
      }
    },
    clearSessionUnread(peerId) {
      const safePeerId = String(peerId || '').trim();
      if (!safePeerId) {
        return;
      }
      this.sessions = this.sessions.map((session) => {
        if (String(session?.peer?.id || '') !== safePeerId) {
          return session;
        }
        return {
          ...session,
          unreadCount: 0
        };
      });
    },
    scheduleMarkSessionAsRead(peerId, delay = 160) {
      const safePeerId = String(peerId || '').trim();
      if (!safePeerId || !this.token) {
        return;
      }
      const existedTimer = this.markReadDebounceTimerByPeer[safePeerId];
      if (existedTimer) {
        clearTimeout(existedTimer);
      }
      const timerId = setTimeout(() => {
        const nextTimers = { ...this.markReadDebounceTimerByPeer };
        delete nextTimers[safePeerId];
        this.markReadDebounceTimerByPeer = nextTimers;
        this.markSessionAsRead(safePeerId);
      }, delay);
      this.markReadDebounceTimerByPeer = {
        ...this.markReadDebounceTimerByPeer,
        [safePeerId]: timerId
      };
    },
    clearMarkReadDebounceTimers() {
      Object.values(this.markReadDebounceTimerByPeer).forEach((timerId) => {
        if (timerId) {
          clearTimeout(timerId);
        }
      });
      this.markReadDebounceTimerByPeer = {};
    },
    markActiveSessionAsReadIfNeeded() {
      const activePeerId = String(this.activePeerId || '').trim();
      if (!activePeerId) {
        return;
      }
      this.scheduleMarkSessionAsRead(activePeerId);
      this.clearSessionUnread(activePeerId);
    },
    scrollToBottom(behavior = 'smooth') {
      const el = this.getMessageContainer();
      if (!el) {
        return;
      }
      el.scrollTo({
        top: el.scrollHeight,
        behavior
      });
      if (behavior === 'auto') {
        this.handleMessageScroll();
        if (this.isAtBottom()) {
          this.markActiveSessionAsReadIfNeeded();
        }
        return;
      }
      window.setTimeout(() => {
        this.handleMessageScroll();
        if (this.isAtBottom()) {
          this.markActiveSessionAsReadIfNeeded();
        }
      }, 360);
    },
    normalizeSessionOrder() {
      this.sessions = [...this.sessions].sort((a, b) => {
        if (Boolean(a?.pinned) !== Boolean(b?.pinned)) {
          return a?.pinned ? -1 : 1;
        }
        const aTime = new Date(a?.lastMessage?.createdAt || 0).getTime();
        const bTime = new Date(b?.lastMessage?.createdAt || 0).getTime();
        return bTime - aTime;
      }).slice(0, 10);
    },
    upsertSessionFromMessagePayload(payload, myId, options = {}) {
      const senderId = String(payload?.senderId || '');
      const receiverId = String(payload?.receiverId || '');
      if (!senderId || !receiverId) {
        return;
      }
      const peerId = senderId === myId ? receiverId : senderId;
      if (!peerId) {
        return;
      }
      const payloadPeerInfo = this.getPeerInfoFromMessagePayload(payload, peerId);
      const list = Array.isArray(this.sessions) ? [...this.sessions] : [];
      const index = list.findIndex((item) => String(item?.peer?.id || '') === peerId);
      const isIncoming = senderId !== myId;
      const isActivePeer = String(this.activePeerId || '') === peerId;
      const treatActiveAsUnread = Boolean(options?.treatActiveAsUnread);
      const fallbackPeer = payloadPeerInfo || {
        id: peerId,
        nickname: payload?.senderName || '用户',
        avatarUrl: 'img/head/default_head.png',
        online: false,
        following: false,
        followedBy: false,
        relationTag: 'stranger'
      };
      const base = index >= 0 ? list[index] : {
        peer: isActivePeer ? this.activePeer : fallbackPeer,
        unreadCount: 0,
        pinned: false,
        lastMessage: null
      };
      let unreadCount = Number(base.unreadCount || 0);
      if (isIncoming) {
        unreadCount = isActivePeer
          ? (treatActiveAsUnread ? unreadCount + 1 : 0)
          : unreadCount + 1;
      } else if (isActivePeer) {
        unreadCount = 0;
      }
      const next = {
        ...base,
        peer: {
          ...(base.peer || {}),
          ...(payloadPeerInfo || {}),
          ...(isActivePeer && this.activePeer ? this.activePeer : {})
        },
        lastMessage: {
          id: payload.id,
          content: payload.content,
          createdAt: payload.createdAt,
          senderId,
          receiverId
        },
        unreadCount
      };
      if (index >= 0) {
        list.splice(index, 1, next);
      } else {
        list.push(next);
      }
      this.sessions = list;
      this.normalizeSessionOrder();
    },
    async markSessionAsRead(peerId) {
      const safePeerId = String(peerId || '').trim();
      if (!safePeerId || !this.token) {
        return;
      }
      if (this.markReadPendingByPeer[safePeerId]) {
        return;
      }
      this.markReadPendingByPeer = {
        ...this.markReadPendingByPeer,
        [safePeerId]: true
      };
      try {
        await this.fetchChatJson(`${this.apiBase}/api/chats/sessions/${encodeURIComponent(safePeerId)}/read`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${this.token}`
          }
        });
      } catch (error) {
        // ignore
      } finally {
        const nextPending = { ...this.markReadPendingByPeer };
        delete nextPending[safePeerId];
        this.markReadPendingByPeer = nextPending;
      }
    },
    goActivePeerProfile() {
        
      const peerId = String(this.activePeer?.id || '').trim();
      if (!peerId) {
        return;
      }
      const from = this.$route.fullPath;
      this.closeDrawer();
      this.$router.push({ path: '/user', query: { id: peerId, from } });
    },
    scrollMessagesToBottom() {
      this.$nextTick(() => {
        const el = this.$refs.messageContainer;
        if (!el) {
          return;
        }
        el.scrollTop = el.scrollHeight;
      });
    },
    async fetchSessions(selectFirst = false) {
      if (!this.token) {
        this.sessions = [];
        return;
      }
      this.loadingSessions = true;
      try {
        const response = await this.fetchChatJson(`${this.apiBase}/api/chats/sessions?limit=10`, {
          headers: {
            Authorization: `Bearer ${this.token}`
          }
        });
        this.sessions = Array.isArray(response?.data?.items) ? response.data.items : [];
        if (!this.activePeerId || selectFirst) {
          const first = this.sessions[0];
          if (first && first.peer && first.peer.id) {
            this.openSession(first.peer.id);
          } else {
            this.activePeerId = '';
            this.activePeer = null;
            this.messages = [];
          }
          return;
        }
        const matched = this.sessions.find((item) => String(item.peer?.id || '') === String(this.activePeerId));
        if (!matched) {
          const hasActivePeer =
            Boolean(this.activePeer) &&
            String(this.activePeer?.id || '') === String(this.activePeerId || '');
          if (hasActivePeer) {
            const latest = Array.isArray(this.messages) && this.messages.length
              ? this.messages[this.messages.length - 1]
              : null;
            const placeholder = {
              peer: this.activePeer,
              lastMessage: latest
                ? {
                  id: latest.id,
                  content: latest.content,
                  createdAt: latest.createdAt,
                  senderId: latest.senderId,
                  receiverId: latest.receiverId
                }
                : null,
              unreadCount: 0,
              pinned: false
            };
            this.sessions = [placeholder, ...this.sessions].slice(0, 10);
            return;
          }
          const first = this.sessions[0];
          if (first && first.peer?.id) {
            this.openSession(first.peer.id);
          } else {
            this.activePeerId = '';
            this.activePeer = null;
            this.messages = [];
          }
          return;
        }
        this.activePeer = matched.peer;
      } catch (error) {
        ElMessage.error('加载会话失败，请稍后重试');
      } finally {
        this.loadingSessions = false;
      }
    },
    async openSession(peerId) {
      const safePeerId = String(peerId || '').trim();
      if (!safePeerId || !this.token) {
        return;
      }
      if (String(this.activePeerId || '') !== safePeerId) {
        this.cacheActiveSessionScrollTop();
      }
      this.activePeerId = safePeerId;
      this.showNewMessageHint = false;
      this.loadingMessages = true;
      try {
        const response = await this.fetchChatJson(`${this.apiBase}/api/chats/messages/${encodeURIComponent(safePeerId)}?page=1&pageSize=100`, {
          headers: {
            Authorization: `Bearer ${this.token}`
          }
        });
        const data = response?.data || {};
        this.activePeer = data.peer || this.activePeer;
        this.messages = Array.isArray(data.items) ? data.items : [];
        const pendingRelationHint = this.consumePendingRelationHint(safePeerId);
        if (pendingRelationHint) {
          this.appendSystemHint(pendingRelationHint);
        }
        if (data.sendLimitHint) {
          this.appendSendLimitHint();
        }
        this.sessions = this.sessions.map((item) => {
          if (String(item?.peer?.id || '') === safePeerId) {
            return {
              ...item,
              peer: data.peer || item.peer,
              unreadCount: 0
            };
          }
          return item;
        });
        const exists = this.sessions.some((item) => String(item?.peer?.id || '') === safePeerId);
        if (!exists && this.activePeer) {
          const latest = Array.isArray(this.messages) && this.messages.length
            ? this.messages[this.messages.length - 1]
            : null;
          this.sessions = [
            {
              peer: this.activePeer,
              lastMessage: latest
                ? {
                  id: latest.id,
                  content: latest.content,
                  createdAt: latest.createdAt,
                  senderId: latest.senderId,
                  receiverId: latest.receiverId
                }
                : null,
              unreadCount: 0,
              pinned: false
            },
            ...this.sessions
          ].slice(0, 10);
        }
        this.normalizeSessionOrder();
        this.$nextTick(() => {
          window.requestAnimationFrame(() => {
            this.scrollToBottom('auto');
          });
        });
      } catch (error) {
        this.activePeer = null;
        this.messages = [];
        ElMessage.error(String(error?.message || '打开聊天失败，请稍后重试'));
      } finally {
        this.loadingMessages = false;
      }
    },
    upsertMessage(message) {
      if (!message || !message.id) {
        return;
      }
      const id = String(message.id);
      const index = this.messages.findIndex((item) => String(item.id || '') === id);
      if (index >= 0) {
        this.messages.splice(index, 1, {
          ...this.messages[index],
          ...message
        });
      } else {
        this.messages.push(message);
      }
    },
    async sendMessage() {
      if (!this.canSend || !this.activePeerId) {
        return;
      }
      const content = String(this.draftText || '').trim();
      if (!content) {
        return;
      }
      try {
        const response = await fetch(`${this.apiBase}/api/chats/messages/${encodeURIComponent(this.activePeerId)}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.token}`
          },
          body: JSON.stringify({ content })
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          if (response.status === 403) {
            const responseMessage = String(payload?.message || '').trim();
            if (responseMessage.includes('回关') || responseMessage.includes('发送一条信息')) {
              this.appendSendLimitHint();
              ElMessage.warning(responseMessage || '在对方回关或回复你之前，你只能发送一条信息');
              return;
            }
            ElMessage.warning(responseMessage || '发送失败，请稍后再试');
            return;
          }
          throw new Error(String(payload?.message || `Request failed: ${response.status}`));
        }
        const message = payload?.data || null;
        if (message) {
          this.upsertMessage(message);
          this.upsertSessionFromMessagePayload(message, String(this.currentUser?.id || ''));
          if (message.limitHint) {
            this.appendSendLimitHint();
          }
          this.$nextTick(() => {
            this.showNewMessageHint = false;
            this.scrollToBottom('auto');
          });
        }
        this.draftText = '';
      } catch (error) {
        ElMessage.error(String(error?.message || '发送失败，请稍后再试'));
      }
    },
    async togglePin(session) {
      if (!session?.peer?.id) {
        return;
      }
      const peerId = String(session.peer.id || '').trim();
      if (!peerId || this.pinningPeerId === peerId) {
        return;
      }
      const nextPinned = !session.pinned;
      this.pinningPeerId = peerId;
      try {
        await this.fetchChatJson(`${this.apiBase}/api/chats/sessions/${encodeURIComponent(peerId)}/pin`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.token}`
          },
          body: JSON.stringify({ pinned: nextPinned })
        });
        this.sessions = this.sessions.map((item) => {
          if (String(item?.peer?.id || '') !== peerId) {
            return item;
          }
          return {
            ...item,
            pinned: nextPinned
          };
        });
        this.normalizeSessionOrder();
      } catch (error) {
        ElMessage.error('置顶操作失败，请稍后重试');
      } finally {
        if (this.pinningPeerId === peerId) {
          this.pinningPeerId = '';
        }
      }
    },
    async removeConversation(session) {
      if (!session?.peer?.id) {
        return;
      }
      const removedPeerId = String(session.peer.id || '').trim();
      const ok = await this.showConfirm({
        title: '确认删除聊天',
        message: '确定删除该聊天吗？聊天记录不可回收',
        confirmLabel: '删除',
        cancelLabel: '取消'
      });
      if (!ok) {
        return;
      }
      try {
        await this.fetchChatJson(`${this.apiBase}/api/chats/messages/${encodeURIComponent(removedPeerId)}`, {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${this.token}`
          }
        });

        this.sessions = this.sessions.filter((item) => String(item?.peer?.id || '') !== removedPeerId);
        this.normalizeSessionOrder();

        if (String(this.activePeerId || '') === removedPeerId) {
          const nextSession = this.sessions[0] || null;
          this.activePeerId = '';
          this.activePeer = null;
          this.messages = [];
          this.draftText = '';
          if (nextSession?.peer?.id) {
            this.openSession(nextSession.peer.id);
          }
        }

        this.fetchSessions(false);
      } catch (error) {
        ElMessage.error('删除失败，请稍后重试');
      }
    },
    async markAllAsRead() {
      if (!this.hasUnreadSessions) {
        return;
      }
      try {
        await this.fetchChatJson(`${this.apiBase}/api/chats/read-all`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${this.token}`
          }
        });
        this.sessions = this.sessions.map((session) => ({
          ...session,
          unreadCount: 0
        }));
        window.dispatchEvent(new CustomEvent('chat-unread-changed'));
      } catch (error) {
        ElMessage.error('一键已读失败，请稍后重试');
      }
    },
    handleChatMessage(payload) {
      if (!payload || !this.currentUser) {
        return;
      }
      const myId = String(this.currentUser.id || '');
      const senderId = String(payload.senderId || '');
      const receiverId = String(payload.receiverId || '');
      if (senderId !== myId && receiverId !== myId) {
        return;
      }
      const peerId = senderId === myId ? receiverId : senderId;
      if (!peerId) {
        return;
      }
      const wasAtBottom = this.isAtBottom();
      const treatActiveAsUnread = senderId !== myId && String(this.activePeerId || '') === peerId && !wasAtBottom;
      this.upsertSessionFromMessagePayload(payload, myId, { treatActiveAsUnread });
      if (String(this.activePeerId) === peerId) {
        const relationHint = senderId !== myId ? this.consumePendingRelationHint(peerId) : '';
        const message = {
          id: payload.id,
          senderId,
          receiverId,
          content: payload.content,
          createdAt: payload.createdAt,
          isRead: Boolean(payload.isRead),
          isMine: senderId === myId
        };
        this.upsertMessage(message);
        if (relationHint) {
          this.appendSystemHint(relationHint);
        }
        this.$nextTick(() => {
          if (wasAtBottom) {
            this.scrollToBottom('auto');
          } else {
            this.handleMessageScroll();
            if (senderId !== myId) {
              this.showNewMessageHint = true;
            }
          }
        });
        if (senderId !== myId) {
          if (wasAtBottom) {
            this.markSessionAsRead(peerId);
            this.clearSessionUnread(peerId);
          }
        }
      }
    },
    handleUserFollowChanged(payload) {
      if (!payload || !this.currentUser) {
        return;
      }
      const myId = String(this.currentUser.id || '');
      const actorId = String(payload.actorId || '').trim();
      const targetUserId = String(payload.targetUserId || '').trim();
      if (!actorId || !targetUserId) {
        return;
      }
      if (myId === actorId) {
        const followState = payload.actorView || {};
        this.syncPeerFollowState(targetUserId, {
          following: Boolean(followState.following),
          followedBy: Boolean(followState.followedBy)
        });
        return;
      }
      if (myId === targetUserId) {
        const followState = payload.targetView || {};
        this.syncPeerFollowState(actorId, {
          following: Boolean(followState.following),
          followedBy: Boolean(followState.followedBy)
        });
        this.setPendingRelationHint(actorId, payload.action);
        if (this.drawerVisible && String(this.activePeerId || '') === actorId) {
          const immediateHint = this.consumePendingRelationHint(actorId);
          if (immediateHint) {
            this.appendSystemHint(immediateHint);
          }
        }
      }
    },
    handleChatConversationDeleted(payload) {
      if (!payload || !this.currentUser) {
        return;
      }
      const myId = String(this.currentUser.id || '');
      const ownerId = String(payload.userId || '');
      if (myId !== ownerId) {
        return;
      }
      const peerId = String(payload.peerId || '');
      if (!peerId) {
        return;
      }
      if (String(this.activePeerId) === peerId) {
        this.messages = [];
        this.showNewMessageHint = false;
      }
      this.fetchSessions();
    },
    handleChatReadUpdated(payload) {
      if (!payload || !this.currentUser) {
        return;
      }
      const myId = String(this.currentUser.id || '');
      const senderId = String(payload.senderId || '');
      const receiverId = String(payload.receiverId || '');
      if (!senderId || !receiverId || senderId !== myId) {
        return;
      }
      if (String(this.activePeerId || '') !== receiverId) {
        return;
      }
      this.messages = this.messages.map((item) => {
        if (item.isMine && String(item.receiverId || '') === receiverId) {
          return { ...item, isRead: true };
        }
        return item;
      });
    },
    handleChatReadAllUpdated(payload) {
      if (!payload || !this.currentUser) {
        return;
      }
      const myId = String(this.currentUser.id || '');
      const readerId = String(payload.readerId || '');
      if (!readerId || myId !== readerId) {
        return;
      }
      this.sessions = this.sessions.map((session) => ({
        ...session,
        unreadCount: 0
      }));
      window.dispatchEvent(new CustomEvent('chat-unread-changed'));
    },
    connectChatSocket() {
      if (!this.token) {
        return;
      }
      if (this.chatSocket && this.chatSocket.readyState <= 1) {
        return;
      }
      try {
        this.chatSocket = new WebSocket(`${this.wsUrl}?token=${encodeURIComponent(this.token)}`);
        this.chatSocket.onmessage = (event) => {
          try {
            const message = JSON.parse(event.data || '{}');
            if (message.type === 'chat-message-created') {
              this.handleChatMessage(message.payload || {});
            }
            if (message.type === 'chat-conversation-deleted') {
              this.handleChatConversationDeleted(message.payload || {});
            }
            if (message.type === 'chat-read-updated') {
              this.handleChatReadUpdated(message.payload || {});
            }
            if (message.type === 'chat-read-all-updated') {
              this.handleChatReadAllUpdated(message.payload || {});
            }
            if (message.type === 'chat-unread-updated') {
              const recipientId = String(message.payload?.recipientId || '');
              if (this.currentUser && recipientId && recipientId === String(this.currentUser.id || '')) {
                window.dispatchEvent(new CustomEvent('chat-unread-changed'));
              }
            }
            if (message.type === 'user-follow-changed') {
              this.handleUserFollowChanged(message.payload || {});
            }
          } catch (error) {
            // ignore
          }
        };
        this.chatSocket.onclose = () => {
          this.chatSocket = null;
          if (!this.token) {
            return;
          }
          if (this.reconnectTimer) {
            clearTimeout(this.reconnectTimer);
          }
          this.reconnectTimer = setTimeout(() => {
            this.connectChatSocket();
          }, 2000);
        };
        this.chatSocket.onerror = () => {
          if (this.chatSocket) {
            this.chatSocket.close();
          }
        };
      } catch (error) {
        // ignore
      }
    }
  },
  mounted() {
    this.initTheme();
    this.loadAuthFromStorage();
    window.addEventListener('open-chat-center', this.handleOpenChatCenter);
  },
  watch: {
    drawerVisible(nextValue) {
      this.emitBackTopVisibility(nextValue);
      if (!nextValue) {
        this.pendingOpenPeerId = '';
      }
    },
    activePeerId() {
      this.$nextTick(() => {
        this.handleMessageScroll();
      });
    }
  },
  beforeUnmount() {
    this.emitBackTopVisibility(false);
    window.removeEventListener('open-chat-center', this.handleOpenChatCenter);
    this.clearMarkReadDebounceTimers();
    if (this.chatSocket) {
      this.chatSocket.close();
      this.chatSocket = null;
    }
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }
};
</script>

<style scoped>
.chat-relation-tag {
  display: inline-flex;
  align-items: center;
  padding: 0 8px;
  height: 20px;
  border-radius: 10px;
  font-size: 12px;
  line-height: 20px;
  margin-left: 6px;
}

.chat-relation-tag--friend {
  background: rgba(29, 131, 72, 0.14);
  color: #1d8348;
}

.chat-relation-tag--fan {
  background: rgba(214, 137, 16, 0.14);
  color: #c27806;
}

.chat-relation-tag--stranger {
  background: rgba(128, 128, 128, 0.14);
  color: #666;
}

.chat-follow-btn {
  margin-left: 12px;
}

.chat-message-item--system {
  justify-content: center;
}

.chat-message-item__system {
  max-width: 78%;
  margin: 8px auto;
  padding: 8px 12px;
  border-radius: 12px;
  background: rgba(245, 166, 35, 0.12);
  color: #7a5200;
  font-size: 13px;
  text-align: center;
}

.chat-message-list--empty {
  max-height: 260px;
}

.chat-message-list--empty .chat-empty {
  min-height: 0;
  height: 100%;
  flex: 1;
}

.chat-empty .el-empty {
  width: 100%;
  height: 100%;
}

.chat-empty .el-empty :deep(.el-empty__image) {
  margin-top: 0;
}

.chat-empty .el-empty :deep(.el-empty__description) {
  margin-top: 8px;
}
</style>
