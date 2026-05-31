const resolveApiBase = () => {
  if (typeof window === 'undefined' || !window.location) {
    return 'http://localhost:3000';
  }
  const { hostname, origin } = window.location;
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    return 'http://localhost:3000';
  }
  return origin;
};

const resolveWsUrl = () => {
  if (typeof window === 'undefined' || !window.location) {
    return 'ws://localhost:3000/ws';
  }
  const { hostname, protocol, host } = window.location;
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    return 'ws://localhost:3000/ws';
  }
  const wsProtocol = protocol === 'https:' ? 'wss:' : 'ws:';
  return `${wsProtocol}//${host}/ws`;
};

const APP_CONFIG = {
  apiBase: resolveApiBase(),
  wsUrl: resolveWsUrl()
};

const DEFAULT_PLAYER_SETTINGS = {
  type: 'playlist',
  server: 'netease',
  id: '2109920986',
  autoplay: false
};

const DEFAULT_MASCOT_SETTINGS = {
  model: 'banniang/live2d-widget-models/live2d-widget-model-koharu/assets/koharu.model.json'
};

export const createBaseData = () => ({
  apiBase: APP_CONFIG.apiBase,
  wsUrl: APP_CONFIG.wsUrl,
  token: '',
  currentUser: null,
  themeMode: 'day',
  dialogTitle: '',
  dialogMessage: '',
  dialogConfirmLabel: '确定',
  dialogCancelLabel: '取消',
  dialogShowCancel: false,
  dialogVisible: false,
  dialogResolve: null
});

export const sharedComputed = {
  isLoggedIn() {
    return Boolean(this.token && this.currentUser);
  },
  userAvatar() {
    if (this.currentUser && this.currentUser.avatarUrl) {
      return this.currentUser.avatarUrl;
    }
    return 'img/head/default_head.png';
  }
};

export const baseLogout = function () {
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
  this.token = '';
  this.currentUser = null;

  window.dispatchEvent(new CustomEvent('laolong:app-settings-updated', {
    detail: {
      settings: {
        player: { ...DEFAULT_PLAYER_SETTINGS },
        mascot: { ...DEFAULT_MASCOT_SETTINGS }
      }
    }
  }));
};

export const sharedMethods = {
  getPageScrollPosition() {
    const scrollingElement = document.scrollingElement || document.documentElement || document.body;
    return {
      top: Number(window.pageYOffset || (scrollingElement ? scrollingElement.scrollTop : 0) || 0),
      left: Number(window.pageXOffset || (scrollingElement ? scrollingElement.scrollLeft : 0) || 0)
    };
  },
  setPageScrollPosition(position = {}) {
    const safeTop = Math.max(0, Number(position.top || 0));
    const safeLeft = Math.max(0, Number(position.left || 0));
    window.scrollTo({ top: safeTop, left: safeLeft, behavior: 'auto' });
    const scrollingElement = document.scrollingElement || document.documentElement || document.body;
    if (scrollingElement) {
      scrollingElement.scrollTop = safeTop;
      scrollingElement.scrollLeft = safeLeft;
    }
    if (document.documentElement) {
      document.documentElement.scrollTop = safeTop;
      document.documentElement.scrollLeft = safeLeft;
    }
    if (document.body) {
      document.body.scrollTop = safeTop;
      document.body.scrollLeft = safeLeft;
    }
  },
  async preservePageScroll(task) {
    const snapshot = this.getPageScrollPosition();
    try {
      if (typeof task === 'function') {
        return await task();
      }
      return undefined;
    } finally {
      await Promise.resolve();
      if (typeof this.$nextTick === 'function') {
        await this.$nextTick();
      }
      window.requestAnimationFrame(() => {
        this.setPageScrollPosition(snapshot);
      });
    }
  },
  loadAuthFromStorage() {
    const savedToken = localStorage.getItem('token') || '';
    const savedUser = localStorage.getItem('currentUser');
    this.token = savedToken;
    if (savedUser) {
      try {
        this.currentUser = JSON.parse(savedUser);
      } catch (error) {
        this.currentUser = null;
      }
    }
  },
  logout() {
    baseLogout.call(this);
  },
  toggleTheme() {
    const nextMode = this.themeMode === 'day' ? 'night' : 'day';
    this.applyTheme(nextMode);
    localStorage.setItem('themeMode', this.themeMode);
  },
  applyTheme(mode) {
    this.themeMode = mode;
    document.body.classList.toggle('theme-night', mode === 'night');
  },
  initTheme() {
    const savedTheme = localStorage.getItem('themeMode');
    if (savedTheme === 'day' || savedTheme === 'night') {
      this.applyTheme(savedTheme);
    } else {
      this.applyTheme(this.themeMode);
    }
  },
  async fetchJson(url, options = {}) {
    const response = await fetch(url, options);
    if (!response.ok) {
      let responseMessage = '';
      try {
        const payload = await response.json();
        responseMessage = String(payload?.message || '').trim();
      } catch (error) {
        responseMessage = '';
      }
      if (response.status === 404 && this && this.$router) {
        const currentPath = String(this.$route?.path || '').trim();
        if (currentPath !== '/404') {
          await this.$router.replace('/404').catch(() => {});
        }
      }
      const err = new Error(responseMessage || `Request failed: ${response.status}`);
      err.status = response.status;
      throw err;
    }
    return response.json();
  },
  formatThreadTime(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return '';
    }
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const minute = String(date.getMinutes()).padStart(2, '0');
    return `${year}年${month}月${day}日${minute}分`;
  },
  prefixStyle(prefix) {
    if (!prefix) {
      return {};
    }
    return {
      backgroundColor: prefix.bgColor || '#d6dbe6',
      color: prefix.textColor || '#1b2a3a'
    };
  },
  emptySuggestions(_queryString, callback) {
    if (typeof callback === 'function') {
      callback([]);
    }
  },
  showDialog({ title, message, confirmLabel = '确定', cancelLabel = '取消', showCancel = false } = {}) {
    if (this.dialogResolve) {
      this.dialogResolve(false);
      this.dialogResolve = null;
    }
    this.dialogTitle = title || '提示';
    this.dialogMessage = message || '';
    this.dialogConfirmLabel = confirmLabel;
    this.dialogCancelLabel = cancelLabel;
    this.dialogShowCancel = Boolean(showCancel);
    this.dialogVisible = true;
    return new Promise((resolve) => {
      this.dialogResolve = resolve;
    });
  },
  showConfirm({ title, message, confirmLabel = '确定', cancelLabel = '取消' } = {}) {
    return this.showDialog({
      title,
      message,
      confirmLabel,
      cancelLabel,
      showCancel: true
    });
  },
  confirmDialog() {
    this.dialogVisible = false;
    if (this.dialogResolve) {
      this.dialogResolve(true);
      this.dialogResolve = null;
    }
  },
  cancelDialog() {
    this.dialogVisible = false;
    if (this.dialogResolve) {
      this.dialogResolve(false);
      this.dialogResolve = null;
    }
  }
};
