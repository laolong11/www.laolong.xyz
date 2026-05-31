<template>
  <el-drawer v-model="drawerVisible" direction="rtl" size="45%" title="设置中心" append-to-body
    class="profile-drawer settings-drawer" :close-on-click-modal="true" :lock-scroll="true"
    modal-class="drawer-overlay-lock">
    <div class="panel profile-card settings-drawer-content">
      <el-tabs v-model="activeTab" tab-position="left" class="settings-tabs">
        <el-tab-pane label="播放器设置" name="player">
          <div class="side-card profile-visibility-settings">
            <div class="profile-visibility-settings__title-row">
              <div class="profile-visibility-settings__title-wrap">
                <div class="profile-visibility-settings__title">播放器设置</div>

              </div>
              <el-tag v-if="appSettingsSaving" type="info" size="small" effect="plain">保存中...</el-tag>
            </div>

            <div class="profile-visibility-settings__item">
              <div class="profile-visibility-settings__meta">
                <div class="profile-visibility-settings__label-row">
                  <span class="profile-visibility-settings__label">播放器样式</span>
                </div>
                <span class="profile-visibility-settings__item-desc">单曲 歌单 专辑 歌手四种样式可选</span>
              </div>
              <el-select v-model="appSettings.player.type" placeholder="请选择播放器样式" style="width: 220px;">
                <el-option label="单曲" value="song" />
                <el-option label="歌单" value="playlist" />
                <el-option label="专辑" value="album" />
                <el-option label="歌手" value="artist" />
              </el-select>
            </div>

            <div class="profile-visibility-settings__item">
              <div class="profile-visibility-settings__meta">
                <div class="profile-visibility-settings__label-row">
                  <span class="profile-visibility-settings__label">音乐服务器</span>
                </div>
                <span class="profile-visibility-settings__item-desc">网易云音乐 和 QQ 音乐</span>
              </div>
              <el-select v-model="appSettings.player.server" placeholder="请选择音乐服务器" style="width: 220px;">
                <el-option label="网易云音乐" value="netease" />
                <el-option label="QQ音乐" value="tencent" />
              </el-select>
            </div>

            <div class="profile-visibility-settings__item">
              <div class="profile-visibility-settings__meta">
                <div class="profile-visibility-settings__label-row">
                  <span class="profile-visibility-settings__label">音乐 ID</span>
                </div>
                <span class="profile-visibility-settings__item-desc">音乐id是指在单曲 歌单 专辑 歌手页面地址栏中的数字id</span>
              </div>
              <el-input v-model="appSettings.player.id" maxlength="20" clearable placeholder="请输入对应的id"
                style="width: 220px;" @input="handlePlayerIdInput" />
            </div>

            <div class="profile-visibility-settings__item">
              <div class="profile-visibility-settings__meta">
                <div class="profile-visibility-settings__label-row">
                  <span class="profile-visibility-settings__label">自动播放</span>
                </div>
              </div>
              <el-switch v-model="appSettings.player.autoplay" />
            </div>

            <div class="profile-visibility-settings__preset">
              <el-button type="primary" :loading="appSettingsSaving" @click="saveAppSettings">保存播放器设置</el-button>
            </div>
          </div>
        </el-tab-pane>

        <el-tab-pane label="看板娘设置" name="mascot">
          <div class="side-card profile-visibility-settings">
            <div class="profile-visibility-settings__title-row">
              <div class="profile-visibility-settings__title-wrap">
                <div class="profile-visibility-settings__title">看板娘设置</div>

              </div>

              <el-tag v-if="appSettingsSaving" type="info" size="small" effect="plain">保存中...</el-tag>
            </div>

            <div class="profile-visibility-settings__item">
              <div class="profile-visibility-settings__meta">
                <div class="profile-visibility-settings__label-row">
                  <span class="profile-visibility-settings__label">看板娘样式</span>
                </div>
                <span class="profile-visibility-settings__item-desc">定义主页看板娘的样式</span>
              </div>
              <el-select v-model="appSettings.mascot.model" placeholder="请选择看板娘样式" style="width: 320px;"
                @change="handleMascotModelChange">
                <el-option v-for="option in mascotOptions" :key="option.label" :label="option.label"
                  :value="option.value" />
              </el-select>
            </div>

            <div class="profile-visibility-settings__item mascot-preview-item">
              <div class="profile-visibility-settings__meta">
                <div class="profile-visibility-settings__label-row">
                  <span class="profile-visibility-settings__label">看板娘预览</span>
                </div>

              </div>
              <div class="mascot-preview-panel" aria-hidden="true">
                <canvas :id="mascotPreviewCanvasId" width="200" height="380"></canvas>
              </div>
            </div>

            <div class="profile-visibility-settings__preset">
              <el-button type="primary" :loading="appSettingsSaving" @click="saveAppSettings">保存看板娘设置</el-button>
            </div>
          </div>
        </el-tab-pane>

        <el-tab-pane label="个人信息展示设置" name="profileVisibility">
          <div class="side-card profile-visibility-settings">
            <div class="profile-visibility-settings__title-row">
              <div class="profile-visibility-settings__title-wrap">
                <div class="profile-visibility-settings__title">个人信息展示设置</div>
                <div class="profile-visibility-settings__desc">控制他人查看你主页时可见的资料字段，修改后即时生效。</div>
              </div>
              <el-tag v-if="visibilitySaving" type="info" size="small" effect="plain">保存中...</el-tag>
            </div>

            <div class="profile-visibility-settings__preset">
              <el-button text size="small" :disabled="visibilitySaving"
                @click="setVisibilityPreset('all')">全部公开</el-button>
              <el-button text size="small" :disabled="visibilitySaving"
                @click="setVisibilityPreset('basic')">仅公开基础信息</el-button>
              <el-button text size="small" :disabled="visibilitySaving"
                @click="setVisibilityPreset('none')">全部隐藏</el-button>
            </div>

            <div v-for="item in profileVisibilityItems" :key="item.key" class="profile-visibility-settings__item">
              <div class="profile-visibility-settings__meta">
                <div class="profile-visibility-settings__label-row">
                  <span class="profile-visibility-settings__label">{{ item.label }}</span>
                  <span v-if="item.dependOnSchool" class="profile-visibility-settings__tag">依赖学校</span>
                </div>
                <span class="profile-visibility-settings__item-desc">{{ item.desc }}</span>
              </div>
              <el-switch v-model="form.profileVisibility[item.key]" :disabled="visibilitySaving"
                @change="handleProfileVisibilityChange(item.key, $event)" />
            </div>
          </div>
        </el-tab-pane>
      </el-tabs>
    </div>
  </el-drawer>
</template>

<script>
import { ElMessage } from 'element-plus';
import { createBaseData, sharedMethods } from '../../js/app_spa.js';
import {
  MODEL_OPTIONS,
  ALL_MODEL_META,
  DEFAULT_MASCOT_META,
  DEFAULT_MASCOT_MODEL
} from '../config/mascotModels';

const DEFAULT_PLAYER_SETTINGS = {
  type: 'playlist',
  server: 'netease',
  id: '2109920986',
  autoplay: false
};

export default {
  name: 'SettingsCenterDrawer',
  computed: {
    mascotOptions() {
      return [
        { label: '默认样式-女', value: MODEL_OPTIONS.koharu.model },
        { label: '默认样式-男', value: MODEL_OPTIONS.haruto.model },
        { label: '初音未来', value: MODEL_OPTIONS.miku.model },
        { label: '樱井雫', value: MODEL_OPTIONS.shizuku.model },
        { label: '小春-样式一', value: MODEL_OPTIONS.haru01.model },
        { label: '小春-样式二', value: MODEL_OPTIONS.haru02.model },

        { label: '碗中小狗', value: MODEL_OPTIONS.wanko.model },
        { label: '海王星-贝露', value: MODEL_OPTIONS.vert.model },
        { label: '海王星-涅普缇努', value: MODEL_OPTIONS.nepgear.model },

        { label: '哔哩哔哩-22', value: MODEL_OPTIONS.blibli22.model }
      ];
    },
    currentMascotMeta() {
      return this.getMascotMetaByModel(this.appSettings?.mascot?.model);
    },
    profileVisibilityItems() {
      return [
        { key: 'gender', label: '性别', desc: '是否向其他用户展示性别信息' },
        { key: 'region', label: '地区', desc: '是否展示当前地区信息' },
        { key: 'birthDate', label: '出生日期', desc: '是否展示出生日期' },
        { key: 'school', label: '学校', desc: '是否展示学校信息' },
        { key: 'major', label: '专业', desc: '是否展示专业信息', dependOnSchool: true },
        { key: 'level', label: '学历', desc: '是否展示学历信息', dependOnSchool: true },
        { key: 'enrollDate', label: '入学时间', desc: '是否展示入学时间', dependOnSchool: true }
      ];
    }
  },
  data() {
    return {
      ...createBaseData(),
      drawerVisible: false,
      activeTab: 'player',
      visibilitySaving: false,
      appSettingsSaving: false,
      appSettings: {
        player: {
          type: DEFAULT_PLAYER_SETTINGS.type,
          server: DEFAULT_PLAYER_SETTINGS.server,
          id: DEFAULT_PLAYER_SETTINGS.id,
          autoplay: DEFAULT_PLAYER_SETTINGS.autoplay
        },
        mascot: {
          model: DEFAULT_MASCOT_MODEL,
          width: DEFAULT_MASCOT_META.width,
          height: DEFAULT_MASCOT_META.height
        }
      },
      form: {
        avatarUrl: '',
        nickname: '',
        gender: '',
        region: '',
        bio: '',
        birthDate: '',
        education: {
          school: '',
          major: '',
          level: '',
          enrollDate: ''
        },
        profileVisibility: {
          gender: true,
          region: true,
          birthDate: true,
          school: true,
          major: true,
          level: true,
          enrollDate: true
        }
      },
      mascotPreviewCanvasId: 'settings-mascot-preview-canvas'
      ,
      mascotPreviewRetryTimer: null
    };
  },
  methods: {
    emitBackTopVisibility(visible) {
      window.dispatchEvent(new CustomEvent('laolong:drawer-visibility', {
        detail: {
          source: 'settings-center-drawer',
          visible: Boolean(visible)
        }
      }));
    },
    ...sharedMethods,
    getCurrentUserId() {
      const id = String(this.currentUser?.id || '').trim();
      if (id) {
        return id;
      }
      try {
        const raw = localStorage.getItem('currentUser');
        const parsed = raw ? JSON.parse(raw) : null;
        return String(parsed?.id || '').trim();
      } catch (error) {
        return '';
      }
    },
    getAppSettingsStorageKey() {
      const userId = this.getCurrentUserId();
      if (!userId) {
        return '';
      }
      return `laolong:user-settings:${userId}`;
    },
    normalizeAppSettingsPayload(input = {}) {
      return {
        player: this.normalizePlayerSettings(input?.player || this.appSettings.player),
        mascot: this.normalizeMascotSettings(input?.mascot || this.appSettings.mascot)
      };
    },
    normalizePlayerSettings(input = {}) {
      const typeRaw = String(input?.type || '').trim();
      const serverRaw = String(input?.server || '').trim();
      const idRaw = String(input?.id || '').replace(/\D+/g, '').slice(0, 20);
      return {
        type: ['song', 'playlist', 'album', 'artist'].includes(typeRaw) ? typeRaw : DEFAULT_PLAYER_SETTINGS.type,
        server: ['netease', 'tencent'].includes(serverRaw) ? serverRaw : DEFAULT_PLAYER_SETTINGS.server,
        id: idRaw || DEFAULT_PLAYER_SETTINGS.id,
        autoplay: Boolean(input?.autoplay)
      };
    },
    normalizeMascotSettings(input = {}) {
      const model = String(input?.model || '').trim();
      const match = ALL_MODEL_META.find((item) => item.model === model) || DEFAULT_MASCOT_META;
      const width = Number(match?.width);
      const height = Number(match?.height);
      return {
        model: match.model,
        width: 200,
        height:380
      };
    },
    getMascotMetaByModel(modelPath) {
      return this.normalizeMascotSettings({ model: modelPath });
    },
    loadAppSettings() {
      this.appSettings.player = this.normalizePlayerSettings(DEFAULT_PLAYER_SETTINGS);
      this.appSettings.mascot = this.normalizeMascotSettings({ model: DEFAULT_MASCOT_MODEL });
    },
    applyAppSettings() {
      window.dispatchEvent(new CustomEvent('laolong:app-settings-updated', {
        detail: {
          settings: {
            player: this.normalizePlayerSettings(this.appSettings.player),
            mascot: this.normalizeMascotSettings(this.appSettings.mascot)
          }
        }
      }));
    },
    clearMascotPreviewTimers() {
      if (this.mascotPreviewRetryTimer) {
        window.clearTimeout(this.mascotPreviewRetryTimer);
        this.mascotPreviewRetryTimer = null;
      }
    },
    setMascotPreviewMode(active) {
      window.dispatchEvent(new CustomEvent('laolong:mascot-preview-mode', {
        detail: {
          active: Boolean(active)
        }
      }));
    },
    renderMascotPreview(mascotSettings) {
      const safeMascot = this.normalizeMascotSettings(mascotSettings);
      const safeModel = safeMascot.model;
      this.clearMascotPreviewTimers();
      this.$nextTick(() => {
        const canvas = document.getElementById(this.mascotPreviewCanvasId);
        if (!canvas) {
          return;
        }
        canvas.width = safeMascot.width;
        canvas.height = safeMascot.height;
        if (typeof window.loadlive2d !== 'function') {
          this.mascotPreviewRetryTimer = window.setTimeout(() => {
            this.mascotPreviewRetryTimer = null;
            if (typeof window.loadlive2d === 'function') {
              try {
                window.loadlive2d(this.mascotPreviewCanvasId, safeModel);
              } catch (error) {
                // ignore preview load failures to avoid blocking settings interactions
              }
            }
          }, 180);
          return;
        }
        try {
          window.loadlive2d(this.mascotPreviewCanvasId, safeModel);
        } catch (error) {
          // ignore preview load failures to avoid blocking settings interactions
        }
      });
    },
    resolveFallbackMascotModel() {
      const modelList = Array.isArray(window.__legacyPioModelList) ? window.__legacyPioModelList : [];
      const activeModel = String(modelList[0] || '').trim();
      if (activeModel) {
        return this.normalizeMascotSettings({ model: activeModel });
      }
      return this.normalizeMascotSettings(this.appSettings.mascot);
    },
    handleMascotModelChange() {
      this.appSettings.mascot = this.normalizeMascotSettings(this.appSettings.mascot);
      window.dispatchEvent(new CustomEvent('laolong:app-settings-updated', {
        detail: {
          settings: {
            mascot: this.normalizeMascotSettings(this.appSettings.mascot)
          }
        }
      }));
      this.renderMascotPreview(this.appSettings.mascot);
    },
    handlePlayerIdInput(value) {
      const normalized = String(value || '').replace(/\D+/g, '').slice(0, 20);
      this.appSettings.player.id = normalized;
    },
    async saveAppSettings() {
      if (!this.ensureTokenOrRedirect()) {
        return;
      }
      this.appSettingsSaving = true;
      try {
        const nextSettings = this.normalizeAppSettingsPayload(this.appSettings);
        const appSettingsPayload = this.activeTab === 'mascot'
          ? { mascot: nextSettings.mascot }
          : this.activeTab === 'player'
            ? { player: nextSettings.player }
            : nextSettings;
        const response = await this.fetchJson(`${this.apiBase}/api/profile`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.token}`
          },
          body: JSON.stringify({
            appSettings: appSettingsPayload
          })
        });
        const persisted = this.normalizeAppSettingsPayload(response?.user?.appSettings || nextSettings);
        this.appSettings.player = { ...persisted.player };
        this.appSettings.mascot = { ...persisted.mascot };
        window.dispatchEvent(new CustomEvent('laolong:app-settings-updated', {
          detail: {
            settings: appSettingsPayload
          }
        }));
        ElMessage.success('设置已保存并生效');
      } catch (error) {
        ElMessage.error('设置保存失败，请稍后重试');
      } finally {
        this.appSettingsSaving = false;
      }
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
    async openDrawer() {
      this.initTheme();
      this.loadAuthFromStorage();
      if (!this.ensureTokenOrRedirect()) {
        return;
      }
      this.loadAppSettings();
      const profileLoaded = await this.fetchProfile();
      this.drawerVisible = true;
      if (this.activeTab === 'mascot') {
        const previewModel = profileLoaded
          ? this.appSettings.mascot
          : this.resolveFallbackMascotModel();
        this.renderMascotPreview(previewModel);
      }
    },
    async fetchProfile() {
      try {
        const response = await this.fetchJson(`${this.apiBase}/api/profile`, {
          headers: {
            Authorization: `Bearer ${this.token}`
          }
        });
        const user = response?.user || {};
        this.form.avatarUrl = user.avatarUrl || '';
        this.form.nickname = user.nickname || '';
        this.form.gender = user.gender || '';
        this.form.region = user.region || '';
        this.form.bio = user.bio || '';
        this.form.birthDate = user.birthDate || '';
        this.form.education.school = user.education?.school || '';
        this.form.education.major = user.education?.major || '';
        this.form.education.level = user.education?.level || '';
        this.form.education.enrollDate = user.education?.enrollDate || '';
        const appSettings = this.normalizeAppSettingsPayload(user.appSettings || {});
        this.appSettings.player = { ...appSettings.player };
        this.appSettings.mascot = { ...appSettings.mascot };
        this.form.profileVisibility = this.normalizeProfileVisibility({
          gender: user.profileVisibility?.gender !== false,
          region: user.profileVisibility?.region !== false,
          birthDate: user.profileVisibility?.birthDate !== false,
          school: user.profileVisibility?.school !== false,
          major: user.profileVisibility?.major !== false,
          level: user.profileVisibility?.level !== false,
          enrollDate: user.profileVisibility?.enrollDate !== false
        });
        return true;
      } catch (error) {
        return false;
      }
    },
    normalizeProfileVisibility(visibility = {}) {
      const normalizedVisibility = {
        gender: visibility.gender !== false,
        region: visibility.region !== false,
        birthDate: visibility.birthDate !== false,
        school: visibility.school !== false,
        major: visibility.major !== false,
        level: visibility.level !== false,
        enrollDate: visibility.enrollDate !== false
      };
      if (normalizedVisibility.major || normalizedVisibility.level || normalizedVisibility.enrollDate) {
        normalizedVisibility.school = true;
      }
      return normalizedVisibility;
    },
    buildProfilePayload() {
      return {
        nickname: String(this.form.nickname || '').trim(),
        avatarUrl: this.form.avatarUrl,
        gender: this.form.gender,
        region: this.form.region,
        bio: this.form.bio,
        birthDate: this.form.birthDate,
        education: {
          school: this.form.education.school,
          major: this.form.education.major,
          level: this.form.education.level,
          enrollDate: this.form.education.enrollDate
        },
        profileVisibility: {
          gender: this.form.profileVisibility.gender,
          region: this.form.profileVisibility.region,
          birthDate: this.form.profileVisibility.birthDate,
          school: this.form.profileVisibility.school,
          major: this.form.profileVisibility.major,
          level: this.form.profileVisibility.level,
          enrollDate: this.form.profileVisibility.enrollDate
        }
      };
    },
    async handleProfileVisibilityChange(field, value) {
      const key = String(field || '').trim();
      if (!key) {
        return;
      }
      if (!this.ensureTokenOrRedirect()) {
        return;
      }
      const nextVisibility = {
        ...this.form.profileVisibility,
        [key]: Boolean(value)
      };
      await this.saveProfileVisibility(nextVisibility);
    },
    async setVisibilityPreset(preset) {
      if (!this.ensureTokenOrRedirect()) {
        return;
      }
      const presets = {
        all: {
          gender: true,
          region: true,
          birthDate: true,
          school: true,
          major: true,
          level: true,
          enrollDate: true
        },
        basic: {
          gender: true,
          region: true,
          birthDate: true,
          school: false,
          major: false,
          level: false,
          enrollDate: false
        },
        none: {
          gender: false,
          region: false,
          birthDate: false,
          school: false,
          major: false,
          level: false,
          enrollDate: false
        }
      };
      const targetVisibility = presets[preset];
      if (!targetVisibility) {
        return;
      }
      await this.saveProfileVisibility(targetVisibility);
    },
    async saveProfileVisibility(nextVisibility) {
      const previousVisibility = {
        ...this.form.profileVisibility
      };
      this.form.profileVisibility = this.normalizeProfileVisibility(nextVisibility);
      this.visibilitySaving = true;
      try {
        await this.fetchJson(`${this.apiBase}/api/profile`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.token}`
          },
          body: JSON.stringify(this.buildProfilePayload())
        });
        ElMessage.success('设置已生效');
      } catch (error) {
        this.form.profileVisibility = previousVisibility;
        ElMessage.error('设置保存失败，请稍后重试');
      } finally {
        this.visibilitySaving = false;
      }
    },
    handleOpenSettingsCenter() {
      this.openDrawer();

    }
  },
  watch: {
    drawerVisible(nextValue) {
      this.emitBackTopVisibility(nextValue);
      if (!nextValue) {
        this.setMascotPreviewMode(false);
      } else {
        this.setMascotPreviewMode(this.activeTab === 'mascot');
      }
    },
    activeTab(nextValue) {
      if (!this.drawerVisible) {
        return;
      }
      const isMascotTab = nextValue === 'mascot';
      this.setMascotPreviewMode(isMascotTab);
      if (isMascotTab) {
        this.renderMascotPreview(this.appSettings.mascot);
      }
    }
  },
  mounted() {
    window.addEventListener('open-settings-center', this.handleOpenSettingsCenter);
  },
  beforeUnmount() {
    this.setMascotPreviewMode(false);
    this.clearMascotPreviewTimers();
    this.emitBackTopVisibility(false);
    window.removeEventListener('open-settings-center', this.handleOpenSettingsCenter);
  }
};
</script>

<style scoped>
.mascot-preview-panel {
  /* width: 200px;
  min-height: 120px; */
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(255, 255, 255, 0.04);
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  overflow: hidden;
  margin: 10px auto 0;
}

.mascot-preview-item {
  display: block;
}

.mascot-preview-panel canvas {
  pointer-events: none;
  width: auto;
  height: auto;
  max-width: 100%;
  max-height: 320px;
}
</style>
