import { computed, ref, onMounted, onBeforeUnmount, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

export function useAppShell() {
  const router = useRouter();
  const route = useRoute();
  const apiBase = (() => {
    if (typeof window === 'undefined' || !window.location) {
      return 'http://localhost:3000';
    }
    const { hostname, origin } = window.location;
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return 'http://localhost:3000';
    }
    return origin;
  })();
  const defaultPlayerSettings = {
    type: 'playlist',
    server: 'netease',
    id: '2109920986',
    autoplay: false
  };
  const defaultMascotSettings = {
    model: 'banniang/live2d-widget-models/live2d-widget-model-koharu/assets/koharu.model.json'
  };

  const token = ref('');
  const currentUser = ref(null);
  const themeMode = ref('day');
  const unreadMessageCount = ref(0);
  const unreadChatCount = ref(0);
  let unreadTimer = null;
  let notificationSocket = null;
  let wsReconnectTimer = null;

  const isLoggedIn = computed(() => Boolean(token.value && currentUser.value));
  const isConsoleAllowed = computed(() => {
    const role = String(currentUser.value?.role || '').trim();
    return role === 'admin';
  });
  const userAvatar = computed(() => {
    if (currentUser.value && currentUser.value.avatarUrl) {
      return currentUser.value.avatarUrl;
    }
    return 'img/head/default_head.png';
  });

  const prefixStyle = (prefix) => {
    if (!prefix) {
      return {};
    }
    return {
      backgroundColor: prefix.bgColor || '#d6dbe6',
      color: prefix.textColor || '#1b2a3a'
    };
  };

  const applyTheme = (mode) => {
    themeMode.value = mode;
    document.body.classList.toggle('theme-night', mode === 'night');
  };

  const loadTheme = () => {
    const savedTheme = localStorage.getItem('themeMode');
    if (savedTheme === 'day' || savedTheme === 'night') {
      applyTheme(savedTheme);
    } else {
      applyTheme(themeMode.value);
    }
  };

  const loadAuthFromStorage = () => {
    const savedToken = localStorage.getItem('token') || '';
    const savedUser = localStorage.getItem('currentUser');
    token.value = savedToken;
    if (savedUser) {
      try {
        currentUser.value = JSON.parse(savedUser);
      } catch (error) {
        currentUser.value = null;
      }
    } else {
      currentUser.value = null;
    }
  };

  const toggleTheme = () => {
    const nextMode = themeMode.value === 'day' ? 'night' : 'day';
    applyTheme(nextMode);
    localStorage.setItem('themeMode', themeMode.value);
  };

  const logout = () => {
    try {
      const players = Array.isArray(window.aplayers) ? window.aplayers : [];
      players.forEach((player) => {
        if (player && typeof player.pause === 'function') {
          player.pause();
        }
      });
    } catch (error) {
      // ignore
    }

    localStorage.removeItem('token');
    localStorage.removeItem('currentUser');
    token.value = '';
    currentUser.value = null;

    window.dispatchEvent(new CustomEvent('laolong:app-settings-updated', {
      detail: {
        settings: {
          player: { ...defaultPlayerSettings },
          mascot: { ...defaultMascotSettings }
        }
      }
    }));

    unreadMessageCount.value = 0;
    unreadChatCount.value = 0;
    if (notificationSocket) {
      notificationSocket.close();
      notificationSocket = null;
    }
    if (wsReconnectTimer) {
      clearTimeout(wsReconnectTimer);
      wsReconnectTimer = null;
    }
    if (route.path !== '/login') {
      router.push({ path: '/login', query: { redirect: route.fullPath } });
    }
  };

  const goMessageCenter = () => {
    window.dispatchEvent(new CustomEvent('open-message-center'));
  };

  const goChatCenter = () => {
    window.dispatchEvent(new CustomEvent('open-chat-center', {
      detail: {
        from: route.fullPath || '/'
      }
    }));
  };

  const goSettingsCenter = () => {
    window.dispatchEvent(new CustomEvent('open-settings-center'));
  };

  const goConsoleCenter = () => {
    router.push({ path: '/console' });
  };


  const fetchUnreadMessageCount = async () => {
    if (!token.value) {
      unreadMessageCount.value = 0;
      return;
    }
    try {
      const response = await fetch(`${apiBase}/api/notifications/stats`, {
        headers: {
          Authorization: `Bearer ${token.value}`
        }
      });
      if (!response.ok) {
        unreadMessageCount.value = 0;
        return;
      }
      const json = await response.json();
      unreadMessageCount.value = Number(json?.data?.unreadTotal || 0);
    } catch (error) {
      unreadMessageCount.value = 0;
    }
  };

  const fetchUnreadChatCount = async () => {
    if (!token.value) {
      unreadChatCount.value = 0;
      return;
    }
    try {
      const response = await fetch(`${apiBase}/api/chats/stats`, {
        headers: {
          Authorization: `Bearer ${token.value}`
        }
      });
      if (!response.ok) {
        unreadChatCount.value = 0;
        return;
      }
      const json = await response.json();
      unreadChatCount.value = Number(json?.data?.unreadTotal || 0);
    } catch (error) {
      unreadChatCount.value = 0;
    }
  };

  const fetchUnreadCounters = async () => {
    await Promise.all([fetchUnreadMessageCount(), fetchUnreadChatCount()]);
  };

  const refreshCurrentUserProfile = async () => {
    if (!token.value || !currentUser.value?.id) {
      return;
    }
    try {
      const response = await fetch(`${apiBase}/api/profile`, {
        headers: {
          Authorization: `Bearer ${token.value}`
        }
      });
      if (!response.ok) {
        return;
      }
      const json = await response.json();
      const user = json?.user || null;
      if (!user) {
        return;
      }
      currentUser.value = user;
      localStorage.setItem('currentUser', JSON.stringify(user));
      window.dispatchEvent(new CustomEvent('current-user-updated', { detail: { user } }));
    } catch (error) {
      // ignore profile refresh failure
    }
  };

  const startUnreadPolling = () => {
    if (unreadTimer) {
      clearInterval(unreadTimer);
      unreadTimer = null;
    }
    if (!token.value) {
      unreadMessageCount.value = 0;
      unreadChatCount.value = 0;
      return;
    }
    fetchUnreadCounters();
    unreadTimer = setInterval(fetchUnreadCounters, 30000);
  };

  const createWsUrl = () => {
    const apiUrl = new URL(apiBase);
    const protocol = apiUrl.protocol === 'https:' ? 'wss' : 'ws';
    return `${protocol}://${apiUrl.host}/ws?token=${encodeURIComponent(token.value)}`;
  };

  const connectNotificationSocket = () => {
    if (!token.value) {
      return;
    }
    if (notificationSocket && notificationSocket.readyState <= 1) {
      return;
    }
    try {
      const socket = new WebSocket(createWsUrl());
      notificationSocket = socket;

      socket.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data || '{}');
          if (!data || typeof data !== 'object') {
            return;
          }
          if (data.type === 'notification-created') {
            const recipientId = data.payload?.recipientId;
            if (recipientId && currentUser.value && String(recipientId) === String(currentUser.value.id)) {
              fetchUnreadMessageCount();
              refreshCurrentUserProfile();
              window.dispatchEvent(new CustomEvent('notifications-changed'));
            }
            return;
          }
          if (data.type === 'notification-counter-updated') {
            const recipientId = data.payload?.recipientId;
            if (recipientId && currentUser.value && String(recipientId) === String(currentUser.value.id)) {
              unreadMessageCount.value = Number(data.payload?.unreadTotal || 0);
              window.dispatchEvent(new CustomEvent('notifications-changed'));
            }
            return;
          }
          if (['new-comment', 'new-reply', 'thread-like-updated', 'comment-like-updated', 'reply-like-updated'].includes(data.type)) {
            fetchUnreadMessageCount();
            return;
          }
          if (data.type === 'chat-unread-updated') {
            const recipientId = data.payload?.recipientId;
            if (recipientId && currentUser.value && String(recipientId) === String(currentUser.value.id)) {
              unreadChatCount.value = Number(data.payload?.unreadTotal || 0);
              window.dispatchEvent(new CustomEvent('chat-unread-changed'));
            }
            return;
          }
          if (data.type === 'chat-message-created') {
            fetchUnreadChatCount();
            return;
          }
          if (['chat-message-created', 'chat-conversation-deleted', 'chat-read-updated', 'chat-read-all-updated'].includes(data.type)) {
            fetchUnreadChatCount();
          }
        } catch (error) {
          // ignore websocket payload parse errors
        }
      };

      socket.onclose = () => {
        if (notificationSocket === socket) {
          notificationSocket = null;
        }
        if (!token.value) {
          return;
        }
        if (wsReconnectTimer) {
          clearTimeout(wsReconnectTimer);
        }
        wsReconnectTimer = setTimeout(() => {
          connectNotificationSocket();
        }, 2000);
      };

      socket.onerror = () => {
        socket.close();
      };
    } catch (error) {
      // ignore websocket init errors
    }
  };

  const resetRealtimeChannel = () => {
    if (notificationSocket) {
      notificationSocket.close();
      notificationSocket = null;
    }
    if (wsReconnectTimer) {
      clearTimeout(wsReconnectTimer);
      wsReconnectTimer = null;
    }
    if (token.value) {
      connectNotificationSocket();
    }
  };

  const handleStorage = () => {
    loadAuthFromStorage();
    loadTheme();
    startUnreadPolling();
    resetRealtimeChannel();
  };

  const handleNotificationsChanged = () => {
    fetchUnreadMessageCount();
  };

  const handleChatUnreadChanged = () => {
    fetchUnreadChatCount();
  };

  const handleCurrentUserUpdated = () => {
    loadAuthFromStorage();
  };

  watch(
    () => route.fullPath,
    () => {
      loadAuthFromStorage();
      loadTheme();
      fetchUnreadCounters();
      resetRealtimeChannel();
    }
  );

  onMounted(() => {
    loadAuthFromStorage();
    loadTheme();
    startUnreadPolling();
    connectNotificationSocket();
    window.addEventListener('storage', handleStorage);
    window.addEventListener('notifications-changed', handleNotificationsChanged);
    window.addEventListener('chat-unread-changed', handleChatUnreadChanged);
    window.addEventListener('current-user-updated', handleCurrentUserUpdated);
  });

  onBeforeUnmount(() => {
    if (unreadTimer) {
      clearInterval(unreadTimer);
      unreadTimer = null;
    }
    if (notificationSocket) {
      notificationSocket.close();
      notificationSocket = null;
    }
    if (wsReconnectTimer) {
      clearTimeout(wsReconnectTimer);
      wsReconnectTimer = null;
    }
    window.removeEventListener('storage', handleStorage);
    window.removeEventListener('notifications-changed', handleNotificationsChanged);
    window.removeEventListener('chat-unread-changed', handleChatUnreadChanged);
    window.removeEventListener('current-user-updated', handleCurrentUserUpdated);
  });

  return {
    token,
    currentUser,
    themeMode,
    unreadMessageCount,
    unreadChatCount,
    isLoggedIn,
    isConsoleAllowed,
    userAvatar,
    prefixStyle,
    loadAuthFromStorage,
    loadTheme,
    fetchUnreadMessageCount,
    toggleTheme,
    logout,
    goMessageCenter,
    goChatCenter,
    goSettingsCenter,
    goConsoleCenter
  };
}
