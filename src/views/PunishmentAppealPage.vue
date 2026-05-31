<template>
  <div class="profile-page">
    <section class="profile-shell fade-up">
      <div class="panel profile-card" :class="{ 'profile-card--loading-placeholder': loading }" v-loading="loading">
        <div class="section-title section-title--profile">
          <h3>处罚申述</h3>
          <div>
            <el-button round plain native-type="button" @click="goBack">
              <i class="fa-solid fa-arrow-left" aria-hidden="true"></i>&nbsp;返回
            </el-button>
          </div>
        </div>

        <div class="side-card" v-if="punishment">
          <p class="text-muted">处罚类型：{{ punishment.typeLabel }}</p>
          <p class="text-muted">处罚原因：{{ punishment.reason }}</p>
          <p class="text-muted">处罚剩余：{{ punishment.remainingText }}</p>
        </div>

        <div class="profile-form profile-form--vertical">
          <label>
            <span class="profile-label-row">
              <span>申述原因</span>
              <span class="profile-label-count">{{ reasonLength }}/200</span>
            </span>
            <el-input v-model="appealReason" type="textarea" :rows="5" maxlength="200" placeholder="请说明申述原因（最多200字）" />
          </label>

          <label>
            <span class="profile-label-row">
              <span>证据图片（1-5张）</span>
            </span>
            <el-upload
              class="appeal-upload"
              list-type="picture-card"
              :http-request="uploadEvidence"
              :limit="5"
              :on-exceed="handleUploadExceed"
              :on-remove="handleUploadRemove"
              :file-list="uploadFileList"
            >
              <i class="fa-solid fa-plus" aria-hidden="true"></i>
              <template #file="{ file }">
                <div class="appeal-upload-thumb">
                  <img :src="file.url" :alt="file.name" />
                  <span class="appeal-upload-actions">
                    <i class="fa-solid fa-trash" @click.stop="removeByUid(file.uid)"></i>
                  </span>
                </div>
              </template>
            </el-upload>
          </label>

          <div class="profile-thread-actions">
            <el-button round type="primary" native-type="button" :disabled="submitting || !canSubmit" @click="submitAppeal">
              {{ submitting ? '提交中...' : '提交申述' }}
            </el-button>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script>
import { createBaseData, sharedComputed, sharedMethods } from '../../js/app_spa.js';
import { ElMessage } from 'element-plus';

export default {
  name: 'PunishmentAppealPage',
  data() {
    return {
      ...createBaseData(),
      loading: false,
      submitting: false,
      punishment: null,
      appealReason: '',
      uploadFileList: [],
      evidenceUrls: []
    };
  },
  computed: {
    ...sharedComputed,
    punishmentId() {
      return String(this.$route?.query?.punishmentId || '').trim();
    },
    reasonLength() {
      return Array.from(String(this.appealReason || '')).length;
    },
    canSubmit() {
      return this.reasonLength > 0 && this.reasonLength <= 200 && this.evidenceUrls.length >= 1 && this.evidenceUrls.length <= 5;
    }
  },
  methods: {
    ...sharedMethods,
    goBack() {
      this.$router.push('/punishments');
    },
    handleUploadExceed() {
      ElMessage.warning('最多上传5张证据图片');
    },
    handleUploadRemove(file) {
      const uid = String(file?.uid || '');
      this.removeByUid(uid);
    },
    removeByUid(uid) {
      const safeUid = String(uid || '');
      this.uploadFileList = this.uploadFileList.filter((item) => String(item.uid || '') !== safeUid);
      this.evidenceUrls = this.uploadFileList.map((item) => String(item.url || '')).filter(Boolean);
    },
    async uploadEvidence(option) {
      const file = option?.file;
      if (!file) {
        option?.onError?.(new Error('缺少文件'));
        return;
      }
      if (!this.token) {
        this.loadAuthFromStorage();
      }
      const formData = new FormData();
      formData.append('file', file);
      formData.append('folder', `temp/${this.currentUser?.id || 'anonymous'}/appeal`);
      try {
        const response = await fetch(`${this.apiBase}/api/oss/upload`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${this.token}`
          },
          body: formData
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(String(payload?.message || '上传失败'));
        }
        const url = String(payload?.data?.url || '').trim();
        if (!url) {
          throw new Error('上传失败');
        }
        const uid = String(option?.file?.uid || Date.now());
        const item = {
          uid,
          name: file.name || `evidence-${uid}`,
          status: 'success',
          url
        };
        this.uploadFileList = [...this.uploadFileList.filter((row) => String(row.uid || '') !== uid), item].slice(0, 5);
        this.evidenceUrls = this.uploadFileList.map((row) => String(row.url || '')).filter(Boolean);
        option?.onSuccess?.({ url }, file);
      } catch (error) {
        option?.onError?.(error);
        ElMessage.error(String(error?.message || '上传失败'));
      }
    },
    async fetchPunishment() {
      if (!this.punishmentId) {
        ElMessage.error('处罚参数无效');
        this.goBack();
        return;
      }
      this.loading = true;
      try {
        const response = await this.fetchJson(`${this.apiBase}/api/punishments/${encodeURIComponent(this.punishmentId)}`, {
          headers: {
            Authorization: `Bearer ${this.token}`
          }
        });
        this.punishment = response?.data || null;
        if (!this.punishment || !this.punishment.canAppeal) {
          ElMessage.warning('该处罚当前不可申述');
          this.goBack();
        }
      } catch (error) {
        ElMessage.error(String(error?.message || '加载处罚信息失败'));
        this.goBack();
      } finally {
        this.loading = false;
      }
    },
    async submitAppeal() {
      if (!this.canSubmit || this.submitting) {
        return;
      }
      this.submitting = true;
      try {
        await this.fetchJson(`${this.apiBase}/api/punishments/${encodeURIComponent(this.punishmentId)}/appeal`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.token}`
          },
          body: JSON.stringify({
            reason: this.appealReason,
            evidence: this.evidenceUrls
          })
        });
        ElMessage.success('申述已提交');
        this.$router.push('/punishments');
      } catch (error) {
        ElMessage.error(String(error?.message || '提交申述失败'));
      } finally {
        this.submitting = false;
      }
    }
  },
  async mounted() {
    this.initTheme();
    this.loadAuthFromStorage();
    if (!this.token) {
      this.$router.push({ path: '/login', query: { redirect: this.$route.fullPath || '/punishments' } });
      return;
    }
    await this.fetchPunishment();
  }
};
</script>

<style scoped>
.appeal-upload :deep(.el-upload--picture-card) {
  width: 120px;
  height: 120px;
}

.appeal-upload-thumb {
  position: relative;
  width: 100%;
  height: 100%;
}

.appeal-upload-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 8px;
}

.appeal-upload-actions {
  position: absolute;
  right: 8px;
  bottom: 8px;
  display: inline-flex;
  width: 28px;
  height: 28px;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.52);
  color: #fff;
  cursor: pointer;
}
</style>
