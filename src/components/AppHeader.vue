<template>
  <header class="site-header">
    <div class="brand">
      <div class="brand-mark"></div>
      <div>
        <h1>江大师工作小屋</h1>
        <span>这里还没想好写什么</span>
      </div>
    </div>
    <nav class="nav-links">
      <router-link to="/"><i class="fa-regular fa-house"></i> 首页</router-link>
      <router-link to="/board-center"><i class="fa-regular fa-message"></i> 帖子</router-link>
      <!-- <a href="#"><i class="fa-regular fa-star"></i> 精华</a> -->
      <router-link to="/profile"><i class="fa-regular fa-user"></i> 个人中心</router-link>
      <router-link v-if="isLoggedIn && isConsoleAllowed" to="/console"><i class="fa-solid fa-sliders"></i> 控制台</router-link>
    </nav>
    <div class="nav-actions">
      <router-link v-if="!isLoggedIn" to="/login" class="nav-login-btn">登录</router-link>
      <div v-else class="nav-user">
        <span class="avatar-wrap avatar-wrap--nav">
          <img class="nav-user__avatar" :src="userAvatar" :alt="currentUser ? currentUser.nickname : '用户'" />
          <span class="thread-author__status" aria-label="在线"></span>
        </span>
        <span class="nav-user__name">
          <span v-if="currentUser && currentUser.prefix" class="user-prefix" :style="prefixStyle(currentUser.prefix)">{{ currentUser.prefix.label }}</span>
          {{ currentUser ? currentUser.nickname : '用户' }}
        </span>
        <span class="nav-user__icon-group">
          <el-button class="nav-user__message" native-type="button" aria-label="聊天中心" @click="goChatCenter">
            <el-badge :offset="[-5, 0]" class="nav-user__message-badge" :value="unreadChatCount" :max="99" :hidden="unreadChatCount <= 0">
              <i class="fa-regular fa-comments" aria-hidden="true"></i>
            </el-badge>
          </el-button>
          <span class="nav-user__message-label">聊天</span>
        </span>
        <span class="nav-user__icon-group">
          <el-button class="nav-user__message" native-type="button" aria-label="消息中心" @click="goMessageCenter">
            <el-badge :offset="[-5, 0]" class="nav-user__message-badge" :value="unreadMessageCount" :max="99" :hidden="unreadMessageCount <= 0">
              <i class="fa-solid fa-bell" aria-hidden="true"></i>
            </el-badge>
          </el-button>
          <span class="nav-user__message-label">消息</span>
        </span>
        <span class="nav-user__icon-group">
          <el-button class="nav-user__message" native-type="button" aria-label="设置中心" @click="goSettingsCenter">
            <i class="fa-solid fa-gear" aria-hidden="true"></i>
          </el-button>
          <span class="nav-user__message-label">设置</span>
        </span>
        <span class="nav-user__icon-group">
          <el-button class="nav-user__logout" native-type="button" aria-label="退出登录" @click="logout">
            <i class="fa-solid fa-right-from-bracket" aria-hidden="true"></i>
          </el-button>
          <span class="nav-user__logout-label">退出</span>
        </span>
      </div>
      <el-button class="theme-toggle" native-type="button" @click="toggleTheme" aria-label="切换日夜模式">
        <!-- <span class="theme-toggle__label">{{ themeMode === 'day' ? '白天' : '夜间' }}</span> -->
        <span class="theme-toggle__track">
          <span class="theme-toggle__thumb">
            <i class="fa-solid fa-sun theme-toggle__icon theme-toggle__icon--sun" aria-hidden="true"></i>
            <i class="fa-solid fa-moon theme-toggle__icon theme-toggle__icon--moon" aria-hidden="true"></i>
          </span>
        </span>
      </el-button>
    </div>
  </header>
</template>

<script setup>
import { useAppShell } from '../composables/useAppShell';

const { currentUser, themeMode, isLoggedIn, isConso1leAllowed, userAvatar, unreadMessageCount, unreadChatCount, prefixStyle, toggleTheme, logout, goMessageCenter, goChatCenter, goSettingsCenter } = useAppShell();
</script>
