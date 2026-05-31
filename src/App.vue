<template>

  <div id="xuna"></div>
  <div class="pc_bg"></div>
  <div id="aplayer" class="aplayer" data-autoplay="false" data-id="2109920986" data-server="netease"
    data-type="playlist" data-fixed="true" data-listfolded="true" data-order="random" data-theme="#2b7bff"></div>
  <AppHeader />
  <div class="app-shell">

    <LegacyRootComponent />
  </div>
  <SettingsCenterDrawer />
  <MessageCenterDrawer />
  <ChatCenterDrawer />
  <AppFooter />
</template>

<script setup>
import { onBeforeUnmount, onMounted } from 'vue';
import LegacyRootComponent from './components/LegacyRootComponent.vue';
import AppHeader from './components/AppHeader.vue';
import AppFooter from './components/AppFooter.vue';
import SettingsCenterDrawer from './components/SettingsCenterDrawer.vue';
import MessageCenterDrawer from './components/MessageCenterDrawer.vue';
import ChatCenterDrawer from './components/ChatCenterDrawer.vue';
import {
  MODEL_OPTIONS,
  ALL_MODEL_META,
  DEFAULT_MASCOT_META,
  DEFAULT_MASCOT_MODEL
} from './config/mascotModels';

const DEFAULT_PLAYER_SETTINGS = {
  type: 'playlist',
  server: 'netease',
  id: '2109920986',
  autoplay: false
};

const REQUIRED_PIO_MODELS = [MODEL_OPTIONS.histoire.model, MODEL_OPTIONS.blanc.model];
let isMascotPreviewMode = false;
let latestAppSettings = {
  player: { ...DEFAULT_PLAYER_SETTINGS },
  mascot: {
    model: DEFAULT_MASCOT_META.model,
    width: DEFAULT_MASCOT_META.width,
    height: DEFAULT_MASCOT_META.height
  }
};
const LEGACY_SCRIPTS = [
  'js/jquery-3.7.1.min.js',
  'js/APlayer.min.js',
  'js/Meting.min.js',
  'js/aplayer_persist.js',
  'js/laolong_bg.js',
  'js/swiper-bundle.min.js',
  'banniang/js/pio.js',
  'banniang/js/l2d.js',
  'js/curText.js'
];

const loadScript = (src) => {
  if (document.querySelector(`script[data-legacy-src="${src}"]`)) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.async = false;
    script.setAttribute('data-legacy-src', src);
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Failed to load script: ${src}`));
    document.body.appendChild(script);
  });
};

const resolveToken = () => String(localStorage.getItem('token') || '').trim();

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

const normalizePlayerSettings = (input = {}) => {
  const typeRaw = String(input?.type || '').trim();
  const serverRaw = String(input?.server || '').trim();
  const idRaw = String(input?.id || '').replace(/\D+/g, '').slice(0, 20);
  const safeType = ['song', 'playlist', 'album', 'artist'].includes(typeRaw)
    ? typeRaw
    : DEFAULT_PLAYER_SETTINGS.type;
  const safeServer = ['netease', 'tencent'].includes(serverRaw)
    ? serverRaw
    : DEFAULT_PLAYER_SETTINGS.server;
  return {
    type: safeType,
    server: safeServer,
    id: idRaw || DEFAULT_PLAYER_SETTINGS.id,
    autoplay: Boolean(input?.autoplay)
  };
};

const normalizeMascotSettings = (input = {}) => {
  const model = String(input?.model || '').trim();
  const match = ALL_MODEL_META.find((item) => item.model === model) || DEFAULT_MASCOT_META;
  const width = Number(match?.width);
  const height = Number(match?.height);
  return {
    model: match.model,
    width: Number.isFinite(width) && width > 0 ? Math.floor(width) : DEFAULT_MASCOT_META.width,
    height: Number.isFinite(height) && height > 0 ? Math.floor(height) : DEFAULT_MASCOT_META.height
  };
};

const normalizeAppSettingsPayload = (input = {}) => ({
  player: normalizePlayerSettings(input?.player || {}),
  mascot: normalizeMascotSettings(input?.mascot || {})
});

const fetchUserAppSettingsFromServer = async () => {
  const token = resolveToken();
  if (!token) {
    return normalizeAppSettingsPayload({
      player: DEFAULT_PLAYER_SETTINGS,
      mascot: {
        model: DEFAULT_MASCOT_META.model,
        width: DEFAULT_MASCOT_META.width,
        height: DEFAULT_MASCOT_META.height
      }
    });
  }
  try {
    const response = await fetch(`${resolveApiBase()}/api/profile`, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });
    if (!response.ok) {
      return normalizeAppSettingsPayload({
        player: DEFAULT_PLAYER_SETTINGS,
        mascot: {
          model: DEFAULT_MASCOT_META.model,
          width: DEFAULT_MASCOT_META.width,
          height: DEFAULT_MASCOT_META.height
        }
      });
    }
    const json = await response.json();
    return normalizeAppSettingsPayload(json?.user?.appSettings || {});
  } catch (error) {
    return normalizeAppSettingsPayload({
      player: DEFAULT_PLAYER_SETTINGS,
      mascot: {
        model: DEFAULT_MASCOT_META.model,
        width: DEFAULT_MASCOT_META.width,
        height: DEFAULT_MASCOT_META.height
      }
    });
  }
};

const applyPlayerSettings = (playerSettings = {}) => {
  const player = document.getElementById('aplayer');
  if (!player) {
    return;
  }
  const normalized = normalizePlayerSettings(playerSettings);
  player.setAttribute('data-type', normalized.type);
  player.setAttribute('data-server', normalized.server);
  player.setAttribute('data-id', normalized.id);
  player.setAttribute('data-autoplay', normalized.autoplay ? 'true' : 'false');
};

const tryAutoplayPlayer = (settings = {}) => {
  const normalized = normalizePlayerSettings(settings);
  if (!normalized.autoplay) {
    return;
  }
  window.setTimeout(() => {
    try {
      const players = Array.isArray(window.aplayers) ? window.aplayers : [];
      const first = players[0];
      if (first && typeof first.play === 'function') {
        first.play();
      }
    } catch (error) {
      // ignore autoplay rejection caused by browser policy
    }
  }, 80);
};

const buildPioModelList = (selectedModelPath) => {
  const first = String(selectedModelPath || '').trim() || DEFAULT_MASCOT_MODEL;
  return Array.from(new Set([first, ...REQUIRED_PIO_MODELS]));
};

const applyMascotSettings = (mascotSettings = {}) => {
  const normalized = normalizeMascotSettings(mascotSettings);
  window.__legacyPioModelList = buildPioModelList(normalized.model);
  window.__legacyPioCanvasSize = {
    width: normalized.width,
    height: normalized.height
  };
};

const applyMainMascotCanvasSize = (mascotSettings = {}) => {
  const normalized = normalizeMascotSettings(mascotSettings);
  const container = document.querySelector('.pio-container');
  const canvas = container?.querySelector('#pio');
  if (!canvas) {
    return;
  }
  canvas.width = normalized.width;
  canvas.height = normalized.height;
  canvas.style.width = `${normalized.width}px`;
  canvas.style.height = `${normalized.height}px`;
};

const applyAppSettings = (settings = {}) => {
  const hasPlayerSettings = Object.prototype.hasOwnProperty.call(settings || {}, 'player');
  const hasMascotSettings = Object.prototype.hasOwnProperty.call(settings || {}, 'mascot');
  if (hasPlayerSettings) {
    latestAppSettings.player = normalizePlayerSettings(settings?.player || {});
    applyPlayerSettings(latestAppSettings.player);
  }
  if (hasMascotSettings) {
    latestAppSettings.mascot = normalizeMascotSettings(settings?.mascot || {});
    applyMascotSettings(latestAppSettings.mascot);
  }
};

const initPio = () => {
  if (!window.Paul_Pio || window.__legacyPioInited) {
    return;
  }
  applyMainMascotCanvasSize(latestAppSettings?.mascot || {});
  const modelList = Array.isArray(window.__legacyPioModelList) && window.__legacyPioModelList.length
    ? window.__legacyPioModelList
    : buildPioModelList(DEFAULT_MASCOT_MODEL);
  window.__legacyPioInited = true;
  window.pio = new window.Paul_Pio({
    mode: 'fixed',
    tips: true,
    hidden: true,
    content: {
      welcome: ['欢迎来到江大师工作小屋', '博主每天都有些折腾记录，欢迎前往他的小屋阅读~']
    },
    model: modelList
  });
};

const reloadPio = (mascotSettings = {}) => {
  applyMascotSettings(mascotSettings);
  applyMainMascotCanvasSize(mascotSettings);
  if (!window.Paul_Pio) {
    return;
  }
  const container = document.querySelector('.pio-container');
  if (!container) {
    return;
  }
  const menu = container.querySelector('.pio-action');
  if (menu) {
    menu.innerHTML = '';
  }
  container.querySelectorAll('.pio-dialog, .pio-show').forEach((node) => node.remove());
  window.__legacyPioInited = false;
  initPio();
  const reapplyCanvasSize = () => applyMainMascotCanvasSize(mascotSettings);
  if (typeof window.requestAnimationFrame === 'function') {
    window.requestAnimationFrame(reapplyCanvasSize);
  } else {
    reapplyCanvasSize();
  }
};

const destroyMainPio = () => {
  const container = document.querySelector('.pio-container');
  if (!container) {
    return;
  }
  const menu = container.querySelector('.pio-action');
  if (menu) {
    menu.innerHTML = '';
  }
  container.querySelectorAll('.pio-dialog, .pio-show').forEach((node) => node.remove());
  const canvas = container.querySelector('#pio');
  if (canvas && typeof canvas.getContext === 'function') {
    const context = canvas.getContext('2d');
    if (context) {
      context.clearRect(0, 0, canvas.width, canvas.height);
    }
  }
  window.__legacyPioInited = false;
  window.pio = null;
  container.classList.add('hidden');
};

const restoreMainPio = () => {
  const container = document.querySelector('.pio-container');
  if (container) {
    container.classList.remove('hidden');
  }
  reloadPio(latestAppSettings?.mascot || {});
};

const handleMascotPreviewModeEvent = (event) => {
  const active = Boolean(event?.detail?.active);
  if (active === isMascotPreviewMode) {
    return;
  }
  isMascotPreviewMode = active;
  if (active) {
    destroyMainPio();
    return;
  }
  restoreMainPio();
};

const handleAppSettingsUpdated = (event) => {
  const detail = event?.detail || {};
  const settings = detail?.settings || {};
  const hasPlayerSettings = Object.prototype.hasOwnProperty.call(settings, 'player');
  const hasMascotSettings = Object.prototype.hasOwnProperty.call(settings, 'mascot');
  applyAppSettings(settings);
  if (hasMascotSettings && !isMascotPreviewMode) {
    reloadPio(settings?.mascot || {});
  }
  if (hasPlayerSettings && typeof window.loadMeting === 'function') {
    window.loadMeting();
    tryAutoplayPlayer(settings?.player || {});
  }
};

onMounted(() => {
  window.addEventListener('laolong:app-settings-updated', handleAppSettingsUpdated);
  window.addEventListener('laolong:mascot-preview-mode', handleMascotPreviewModeEvent);
  const bootstrap = async () => {
    for (const script of LEGACY_SCRIPTS) {
      await loadScript(script);
    }
    const currentSettings = await fetchUserAppSettingsFromServer();
    latestAppSettings = {
      player: { ...currentSettings.player },
      mascot: { ...currentSettings.mascot }
    };
    applyAppSettings(currentSettings);
    if (typeof window.loadMeting === 'function') {
      window.loadMeting();
      tryAutoplayPlayer(currentSettings?.player || {});
    }
    initPio();
  };

  bootstrap().catch((error) => {
    console.error(error);
  });
});

onBeforeUnmount(() => {
  window.removeEventListener('laolong:app-settings-updated', handleAppSettingsUpdated);
  window.removeEventListener('laolong:mascot-preview-mode', handleMascotPreviewModeEvent);
});
</script>
