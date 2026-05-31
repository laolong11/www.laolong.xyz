<template>
  <div class="chat-center-page-compat" />
</template>

<script>
export default {
  name: 'ChatCenterPageCompat',
  mounted() {
    const peerId = String(this.$route?.query?.peerId || '').trim();
    const fromQuery = String(this.$route?.query?.from || '').trim();
    const fromStorage = String(sessionStorage.getItem('laolong:back:/chat') || '').trim();
    const fallbackFrom = fromQuery || fromStorage || '/profile';
    const safeFrom = fallbackFrom.startsWith('/') ? fallbackFrom : '/profile';
    window.dispatchEvent(new CustomEvent('open-chat-center', {
      detail: {
        peerId,
        from: safeFrom
      }
    }));
    this.$router.replace(safeFrom).catch(() => {
      this.$router.replace('/profile').catch(() => {});
    });
  }
};
</script>
