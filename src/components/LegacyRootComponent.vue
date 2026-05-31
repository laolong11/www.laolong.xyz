<template>

  <router-view />
  <div v-if="shouldShowBackTop" class="back-top" :class="{ 'back-top--hide': backTopLeaving }"
    aria-label="滚动控制">
    <el-button class="back-top__btn" :disabled="!canScrollUp" native-type="button" @click="goBackToTop" aria-label="回到顶部"
      title="回到顶部">
      <i class="fa-solid fa-angles-up back-top__icon" aria-hidden="true"></i>
    </el-button>
    <div class="back-top__group">
      <el-button class="back-top__btn" :disabled="!canScrollUp" native-type="button" @click="scrollUp" aria-label="向上滚动"
        title="向上滚动">
        <i class="fa-solid fa-angle-up back-top__icon" aria-hidden="true"></i>
      </el-button>
      <el-button class="back-top__btn" :disabled="!canScrollDown" native-type="button" @click="scrollDown" aria-label="向下滚动"
        title="向下滚动">
        <i class="fa-solid fa-angle-down back-top__icon" aria-hidden="true"></i>
      </el-button>
    </div>
  </div>

</template>

<script>
export default {
  name: 'LegacyRootComponent',
  data() {
    return {
      showBackToTop: false,
      backTopLeaving: false,
      scrollCheckTimer: null,
      scrollAnimationFrameId: 0,
      canScrollUp: false,
      canScrollDown: false,
      drawerVisibilityMap: {}
    };
  },
  computed: {
    shouldHideBackTop() {
      return Object.values(this.drawerVisibilityMap).some(Boolean);
    },
    shouldShowBackTop() {
      if (this.shouldHideBackTop) {
        return false;
      }
      return this.showBackToTop || this.backTopLeaving;
    }
  },
  methods: {
    updateProfileStickyTop() {
      const header = document.querySelector('.site-header');
      if (!header) {
        return;
      }
      const rect = header.getBoundingClientRect();
      const top = Math.max(0, Number(rect.top) || 0);
      const height = Math.max(0, Number(rect.height) || 0);
      const nextTop = Math.round(top + height + 12);
      document.documentElement.style.setProperty('--profile-sticky-top-dynamic', `${nextTop}px`);
    },
    handleDrawerVisibility(event) {
      const detail = event?.detail || {};
      const source = String(detail.source || '').trim();
      if (!source) {
        return;
      }
      this.drawerVisibilityMap = {
        ...this.drawerVisibilityMap,
        [source]: Boolean(detail.visible)
      };
    },
    getScrollTop() {
      const scrollingElement = document.scrollingElement || document.documentElement || document.body;
      const winTop = Number(window.pageYOffset || window.scrollY || 0);
      const docTop = Number(document.documentElement?.scrollTop || 0);
      const bodyTop = Number(document.body?.scrollTop || 0);
      const elTop = Number(scrollingElement?.scrollTop || 0);
      return Math.max(0, winTop, docTop, bodyTop, elTop);
    },
    getScrollMetrics() {
      const scrollingElement = document.scrollingElement || document.documentElement || document.body;
      const top = this.getScrollTop();
      const viewportHeight = Number(
        window.innerHeight ||
        (scrollingElement ? scrollingElement.clientHeight : 0) ||
        document.documentElement.clientHeight ||
        document.body.clientHeight ||
        0
      );
      const scrollHeight = Math.max(
        Number(scrollingElement?.scrollHeight || 0),
        Number(document.documentElement?.scrollHeight || 0),
        Number(document.body?.scrollHeight || 0),
        viewportHeight
      );
      const maxTop = Math.max(0, scrollHeight - viewportHeight);
      return {
        scrollingElement,
        top,
        viewportHeight,
        scrollHeight,
        maxTop
      };
    },
    setPageScrollTop(top) {
      const { maxTop, scrollingElement } = this.getScrollMetrics();
      const safeTop = Math.max(0, Math.min(maxTop, Number(top) || 0));
      window.scrollTo({ top: safeTop, left: 0, behavior: 'auto' });
      if (scrollingElement) {
        scrollingElement.scrollTop = safeTop;
      }
      document.documentElement.scrollTop = safeTop;
      document.body.scrollTop = safeTop;
    },
    smoothScrollTo(targetTop, duration = 360) {
      if (this.scrollAnimationFrameId) {
        window.cancelAnimationFrame(this.scrollAnimationFrameId);
        this.scrollAnimationFrameId = 0;
      }
      const { maxTop } = this.getScrollMetrics();
      const clampedTargetTop = Math.max(0, Math.min(maxTop, Number(targetTop) || 0));
      const startTop = this.getScrollTop();
      const distance = clampedTargetTop - startTop;
      if (Math.abs(distance) < 1) {
        return;
      }
      const startTime = performance.now();
      const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
      const step = (now) => {
        const elapsed = now - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const eased = easeOutCubic(progress);
        const nextTop = startTop + distance * eased;
        this.setPageScrollTop(nextTop);
        if (progress < 1) {
          this.scrollAnimationFrameId = window.requestAnimationFrame(step);
        } else {
          this.scrollAnimationFrameId = 0;
          this.handleScroll();
        }
      };
      this.scrollAnimationFrameId = window.requestAnimationFrame(step);
    },
    handleScroll() {
      const { top, maxTop } = this.getScrollMetrics();
      this.canScrollUp = top > 2;
      this.canScrollDown = top < maxTop - 2;
      const shouldShow = maxTop > 8 && top > 24;
      if (!shouldShow && this.showBackToTop) {
        this.backTopLeaving = true;
        window.setTimeout(() => {
          this.showBackToTop = false;
          this.backTopLeaving = false;
        }, 320);
        return;
      }
      if (shouldShow && !this.showBackToTop) {
        this.showBackToTop = true;
        this.backTopLeaving = false;
      }
    },
    goBackToTop() {
      if (!this.canScrollUp) {
        return;
      }
      this.smoothScrollTo(0, 420);
    },
    scrollViewport(direction) {
      const { viewportHeight, maxTop } = this.getScrollMetrics();
      const wheelLikeStep = Math.max(120, Math.round(viewportHeight * 0.24));
      const delta = direction === 'up' ? -wheelLikeStep : wheelLikeStep;
      const targetTop = Math.max(0, Math.min(maxTop, this.getScrollTop() + delta));
      this.smoothScrollTo(targetTop, 300);
    },
    scrollUp() {
      if (!this.canScrollUp) {
        return;
      }
      this.scrollViewport('up');
    },
    scrollDown() {
      if (!this.canScrollDown) {
        return;
      }
      this.scrollViewport('down');
    }
  },
  mounted() {
    window.addEventListener('laolong:drawer-visibility', this.handleDrawerVisibility);
    window.addEventListener('resize', this.updateProfileStickyTop, { passive: true });
    window.addEventListener('scroll', this.handleScroll, { passive: true });
    document.addEventListener('scroll', this.handleScroll, { passive: true });
    window.addEventListener('resize', this.handleScroll, { passive: true });
    this.updateProfileStickyTop();
    window.requestAnimationFrame(() => {
      this.updateProfileStickyTop();
    });
    window.setTimeout(() => {
      this.updateProfileStickyTop();
    }, 220);
    this.scrollCheckTimer = window.setInterval(() => {
      this.handleScroll();
    }, 180);
    this.handleScroll();
  },
  beforeUnmount() {
    window.removeEventListener('laolong:drawer-visibility', this.handleDrawerVisibility);
    window.removeEventListener('resize', this.updateProfileStickyTop);
    window.removeEventListener('scroll', this.handleScroll);
    document.removeEventListener('scroll', this.handleScroll);
    window.removeEventListener('resize', this.handleScroll);
    if (this.scrollCheckTimer) {
      window.clearInterval(this.scrollCheckTimer);
      this.scrollCheckTimer = null;
    }
    if (this.scrollAnimationFrameId) {
      window.cancelAnimationFrame(this.scrollAnimationFrameId);
      this.scrollAnimationFrameId = 0;
    }
  }
};
</script>
