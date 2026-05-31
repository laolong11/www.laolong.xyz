<template>
  <div class="message-center-page-compat" />
</template>

<script>
export default {
  name: 'MessageCenterPageCompat',
  mounted() {
    window.dispatchEvent(new CustomEvent('open-message-center'));
    this.$router.replace('/profile');
  }
};
</script>
