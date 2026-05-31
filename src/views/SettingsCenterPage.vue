<template>
  <div class="settings-center-page-compat" />
</template>

<script>
export default {
  name: 'SettingsCenterPageCompat',
  mounted() {
    window.dispatchEvent(new CustomEvent('open-settings-center'));
    this.$router.replace('/profile');
  }
};
</script>
