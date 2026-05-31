<template>
  <div class="login-page">
    <div class="login-shell">
      <div class="card">
        <div class="brand-panel">
          <div>
            <div class="brand-logo">
              <img src="/img/laolong.icon.ico" alt="logo" />
            </div>
            <h1>江大师工作小屋</h1>
            <p>学术交流 · 计算机 · 程序员社区</p>
          </div>
          <p>在这里登录或注册，开启你的社区旅程</p>
        </div>
        <div class="form-panel">
          <div class="tabs">
            <el-button class="tab-btn" :class="{ active: activeTab === 'login' }" native-type="button" @click="setActiveTab('login')">登录</el-button>
            <el-button class="tab-btn" :class="{ active: activeTab === 'register' }" native-type="button" @click="setActiveTab('register')">注册</el-button>
          </div>

          <transition name="auth-form" mode="out-in">
            <form v-if="activeTab === 'login'" key="login" class="form active" autocomplete="off" @submit.prevent="submitLogin">
              <div class="login-field" :class="{ 'is-error': fieldErrors.loginAccount }">
                <label>用户名或邮箱</label>
                <el-autocomplete
                  name="username"
                  v-model="loginAccount"
                  :fetch-suggestions="emptySuggestions"
                  :trigger-on-focus="false"
                  placeholder="昵称或邮箱"
                  required
                />
              </div>
              <div class="login-field" :class="{ 'is-error': fieldErrors.loginPassword }">
                <label>密码</label>
                <el-input name="password" v-model="loginPassword" type="password" placeholder="8-12 位数字或字母" required show-password />
              </div>
              <el-button type="primary" native-type="submit">登录</el-button>
              <div class="note">没有账号？点击上方“注册”</div>
            </form>

            <form v-else key="register" class="form active" autocomplete="off" @submit.prevent="submitRegister">
              <div class="login-field" :class="{ 'is-error': fieldErrors.nickname }">
                <label>用户昵称</label>
                <el-autocomplete
                  v-model="nickname"
                  :fetch-suggestions="emptySuggestions"
                  :trigger-on-focus="false"
                  placeholder="未填写将自动生成"
                  :maxlength="10"
                />
              </div>
              <div class="login-field" :class="{ 'is-error': fieldErrors.email }">
                <label>邮箱（必填）</label>
                <el-autocomplete
                  v-model="email"
                  :fetch-suggestions="emptySuggestions"
                  :trigger-on-focus="false"
                  placeholder="name@example.com"
                  required
                />
              </div>
              <div class="row">
                <div class="login-field" :class="{ 'is-error': fieldErrors.emailCode }">
                  <label>邮箱验证码</label>
                  <el-autocomplete
                    v-model="emailCode"
                    :fetch-suggestions="emptySuggestions"
                    :trigger-on-focus="false"
                    placeholder="6 位验证码"
                    required
                  />
                </div>
                <el-button plain native-type="button" :disabled="!canSendCode" @click="sendEmailCode">{{ sendCodeLabel }}</el-button>
              </div>
              <div class="login-field" :class="{ 'is-error': fieldErrors.password }">
                <label>密码（8-12 位数字字母）</label>
                <el-input v-model="password" type="password" placeholder="8-12 位数字或字母" required show-password />
              </div>
              <div class="login-field" :class="{ 'is-error': fieldErrors.confirmPassword }">
                <label>确认密码</label>
                <el-input v-model="confirmPassword" type="password" placeholder="再次输入密码" required show-password />
              </div>
              <div class="captcha-row">
                <div class="login-field" :class="{ 'is-error': fieldErrors.captcha }">
                  <label>图片验证码</label>
                  <el-autocomplete
                    v-model="captcha"
                    :fetch-suggestions="emptySuggestions"
                    :trigger-on-focus="false"
                    placeholder="4 位数字"
                    required
                  />
                </div>
                <img class="captcha-img" :src="captchaImg" alt="验证码" />
                <el-button id="refreshCaptcha" plain native-type="button" title="刷新验证码" @click="refreshCaptchaImage">
                  <i class="fa-solid fa-rotate-right"></i>
                </el-button>
              </div>
              <el-button type="primary" native-type="submit">注册账号</el-button>
              <div class="note"></div>
            </form>
          </transition>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { createBaseData, sharedComputed, sharedMethods } from '../../js/app_spa.js';
import { ElMessage } from 'element-plus';

const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const PASSWORD_REGEX = /^[A-Za-z0-9]{8,12}$/;

export default {
  name: 'LoginPage',
  data() {
    return {
      ...createBaseData(),
      activeTab: 'login',
      loginAccount: '',
      loginPassword: '',
      nickname: '',
      email: '',
      emailCode: '',
      password: '',
      confirmPassword: '',
      captcha: '',
      captchaImg: '',
      captchaId: '',
      countdown: 0,
      codeTimer: null,
      fieldErrors: {
        loginAccount: false,
        loginPassword: false,
        nickname: false,
        email: false,
        emailCode: false,
        password: false,
        confirmPassword: false,
        captcha: false
      }
    };
  },
  computed: {
    ...sharedComputed,
    canSendCode() {
      if (this.countdown !== 0) {
        return false;
      }
      const email = String(this.email || '').trim();
      if (!email) {
        return false;
      }
      return EMAIL_REGEX.test(email) || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email);
    },
    sendCodeLabel() {
      return this.countdown > 0 ? `${this.countdown}s` : '发送验证码';
    }
  },
  methods: {
    ...sharedMethods,
    setMessage(text, type = '') {
      const content = String(text || '').trim();
      if (!content) {
        return;
      }
      const safeType = ['success', 'warning', 'info', 'error'].includes(type) ? type : 'info';
      ElMessage({
        type: safeType,
        message: content
      });
    },
    setActiveTab(tab) {
      this.activeTab = tab;
      this.clearFieldErrors();
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    clearFieldErrors() {
      Object.keys(this.fieldErrors).forEach((key) => {
        this.fieldErrors[key] = false;
      });
    },
    markFieldError(...keys) {
      keys.forEach((key) => {
        if (Object.prototype.hasOwnProperty.call(this.fieldErrors, key)) {
          this.fieldErrors[key] = true;
        }
      });
    },
    startCountdown(seconds) {
      this.countdown = seconds;
      if (this.codeTimer) {
        clearInterval(this.codeTimer);
      }
      this.codeTimer = setInterval(() => {
        this.countdown -= 1;
        if (this.countdown <= 0) {
          clearInterval(this.codeTimer);
          this.codeTimer = null;
          this.countdown = 0;
        }
      }, 1000);
    },
    async refreshCaptchaImage() {
      try {
        const response = await fetch(`${this.apiBase}/api/captcha`);
        const data = await response.json();
        this.captchaId = data.id;
        this.captchaImg = data.image;
      } catch (error) {
        this.setMessage('验证码获取失败，请稍后重试', 'error');
      }
    },
    async sendEmailCode() {
      this.fieldErrors.email = false;
      const email = this.email.trim();
      if (!EMAIL_REGEX.test(email)) {
        this.markFieldError('email');
        this.setMessage('邮箱格式不正确', 'error');
        return;
      }
      try {
        const response = await fetch(`${this.apiBase}/api/auth/send-code`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email })
        });
        const data = await response.json();
        if (!response.ok) {
          this.markFieldError('email');
          this.setMessage(data.message || '验证码发送失败', 'error');
          return;
        }
        this.startCountdown(60);
        if (data.devCode) {
          this.setMessage(`验证码已发送（开发码：${data.devCode}）`, 'success');
        } else {
          this.setMessage('验证码已发送，请查看邮箱', 'success');
        }
      } catch (error) {
        this.setMessage('验证码发送失败，请稍后重试', 'error');
      }
    },
    async submitLogin() {
      this.clearFieldErrors();
      const account = this.loginAccount.trim();
      const password = this.loginPassword.trim();
      if (!account || !password) {
        if (!account) {
          this.markFieldError('loginAccount');
        }
        if (!password) {
          this.markFieldError('loginPassword');
        }
        this.setMessage('账号和密码必填', 'error');
        return;
      }
      try {
        const response = await fetch(`${this.apiBase}/api/auth/login-user`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ account, password })
        });
        const data = await response.json();
        if (!response.ok) {
          const messageText = String(data.message || '');
          if (messageText.includes('账号不存在') || messageText.includes('邮箱不存在')) {
            this.markFieldError('loginAccount');
          } else if (messageText.includes('密码错误')) {
            this.markFieldError('loginPassword');
          } else if (messageText.includes('账号') && messageText.includes('密码')) {
            this.markFieldError('loginAccount', 'loginPassword');
          }
          this.setMessage(data.message || '登录失败', 'error');
          return;
        }
        if (data.token) {
          localStorage.setItem('token', data.token);
        }
        localStorage.setItem('currentUser', JSON.stringify(data.user));
        this.loadAuthFromStorage();
        await this.handlePostLoginRefresh();
        this.setMessage(`欢迎回来，${data.user.nickname}！`, 'success');
        const redirect = this.$route.query.redirect;
        setTimeout(() => {
          const targetLocation = redirect
            ? this.$router.resolve(String(redirect))
            : this.$router.resolve({ path: '/' });
          window.location.assign(targetLocation.href);
        }, 800);
      } catch (error) {
        this.setMessage('登录失败，请稍后重试', 'error');
      }
    },
    pauseAllPlayers() {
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
    },
    async handlePostLoginRefresh() {
      this.pauseAllPlayers();
      const token = String(localStorage.getItem('token') || '').trim();
      if (!token) {
        return;
      }
      let appSettings = null;
      try {
        const response = await fetch(`${this.apiBase}/api/profile`, {
          headers: {
            Authorization: `Bearer ${token}`
          }
        });
        if (response.ok) {
          const payload = await response.json();
          appSettings = payload?.user?.appSettings || null;
        }
      } catch (error) {
        // ignore
      }

      const settings = {
        player: appSettings?.player || {},
        mascot: appSettings?.mascot || {}
      };

      window.dispatchEvent(new CustomEvent('laolong:app-settings-updated', {
        detail: {
          settings
        }
      }));
    },
    async submitRegister() {
      this.clearFieldErrors();
      const payload = {
        nickname: this.nickname.trim(),
        email: this.email.trim(),
        emailCode: this.emailCode.trim(),
        password: this.password.trim(),
        confirmPassword: this.confirmPassword.trim(),
        captchaId: this.captchaId,
        captchaCode: this.captcha.trim()
      };

      if (!EMAIL_REGEX.test(payload.email)) {
        this.markFieldError('email');
        this.setMessage('邮箱格式不正确', 'error');
        return;
      }
      if (!PASSWORD_REGEX.test(payload.password)) {
        this.markFieldError('password');
        this.setMessage('密码需为 8-12 位数字或字母', 'error');
        return;
      }
      if (payload.password !== payload.confirmPassword) {
        this.markFieldError('confirmPassword');
        this.setMessage('两次密码不一致', 'error');
        return;
      }
      if (!payload.captchaId || !payload.captchaCode) {
        this.markFieldError('captcha');
        this.setMessage('请填写图片验证码', 'error');
        return;
      }
      if (payload.nickname && Array.from(payload.nickname).length > 10) {
        this.markFieldError('nickname');
        this.setMessage('昵称不能超过10个字符', 'error');
        return;
      }

      try {
        const response = await fetch(`${this.apiBase}/api/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await response.json();
        if (!response.ok) {
          const messageText = String(data.message || '');
          if (messageText.includes('邮箱')) {
            this.markFieldError('email');
          }
          if (messageText.includes('验证码')) {
            this.markFieldError('emailCode', 'captcha');
          }
          if (messageText.includes('密码')) {
            this.markFieldError('password', 'confirmPassword');
          }
          if (messageText.includes('昵称')) {
            this.markFieldError('nickname');
          }
          this.setMessage(data.message || '注册失败', 'error');
          await this.refreshCaptchaImage();
          return;
        }
        this.setMessage(`注册成功，欢迎 ${data.user.nickname}！`, 'success');
        this.loginAccount = data.user.email;
        this.loginPassword = '';
        this.setActiveTab('login');
      } catch (error) {
        this.setMessage('注册失败，请稍后重试', 'error');
      }
    }
  },
  mounted() {
    this.initTheme();
    this.loadAuthFromStorage();
    this.refreshCaptchaImage();
    window.scrollTo({ top: 0, behavior: 'auto' });
  },
  beforeUnmount() {
    if (this.codeTimer) {
      clearInterval(this.codeTimer);
      this.codeTimer = null;
    }
  }
  ,
  watch: {
    loginAccount() {
      this.fieldErrors.loginAccount = false;
    },
    loginPassword() {
      this.fieldErrors.loginPassword = false;
    },
    nickname() {
      this.fieldErrors.nickname = false;
    },
    email() {
      this.fieldErrors.email = false;
    },
    emailCode() {
      this.fieldErrors.emailCode = false;
    },
    password() {
      this.fieldErrors.password = false;
    },
    confirmPassword() {
      this.fieldErrors.confirmPassword = false;
    },
    captcha() {
      this.fieldErrors.captcha = false;
    }
  }
};
</script>
