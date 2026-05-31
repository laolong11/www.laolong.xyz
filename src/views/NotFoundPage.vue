<template>
  <div class="not-found-page">
    <section class="profile-shell fade-up">
      <div class="panel profile-card not-found-card">
        <el-empty image="img/404.png" image-size="300" description="页面不存在或访问参数无效">
          <el-button type="primary" native-type="button" @click="goHome">返回首页</el-button>
        </el-empty>
      </div>
    </section>
  </div>
</template>

<script>
export default {
  name: 'NotFoundPage',
  methods: {
    goHome() {
      this.$router.push('/');
    }
  }
};
</script>
