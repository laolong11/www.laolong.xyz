<template>
  <div></div>
</template>

<script setup>
import { onMounted } from 'vue';

const LEGACY_SCRIPTS = [
  '/js/jquery-3.7.1.min.js',
  '/js/APlayer.min.js',
  '/js/Meting.min.js',
  '/js/aplayer_persist.js',
  '/js/laolong_bg.js',
  '/js/swiper-bundle.min.js',
  '/banniang/js/pio.js',
  '/banniang/js/l2d.js',
  '/js/curText.js'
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

const initPio = () => {
  if (!window.Paul_Pio) {
    return;
  }
  if (window.__legacyPioInited) {
    return;
  }
  window.__legacyPioInited = true;
  window.pio = new window.Paul_Pio({
    mode: 'fixed',
    tips: true,
    hidden: true,
    content: {
      welcome: ['欢迎来到江大师的工作小屋', '博主每天都有些折腾记录，欢迎前往他的小屋阅读~']
    },
    model: [
      'banniang/live2d-widget-models/live2d-widget-model-miku/assets/miku.model.json',
      'banniang/live2d-widget-models/live2d-widget-model-shizuku/assets/shizuku.model.json',
      'banniang/live2d-widget-models/live2d-widget-model-koharu/assets/koharu.model.json',
      'banniang/live2d-widget-models/live2d-widget-model-haru/01/assets/haru01.model.json',
      'banniang/live2d-widget-models/live2d-widget-model-wanko/assets/wanko.model.json',
      'banniang/live2d-widget-models/live2d-widget-model-vert/vert_classic/vert_classic.model.json',
      'banniang/live2d-widget-models/live2d-widget-model-nepgear_extra/nepgear_extra/nepgear_extra.model.json',
      'banniang/live2d-widget-models/live2d-widget-model-haruto/assets/haruto.model.json',
      'banniang/live2d-widget-models/live2d-widget-model-haru/02/assets/haru02.model.json',
      'banniang/live2d-widget-models/live2d-widget-model-histoire/histoire/histoire.model.json',
      'banniang/live2d-widget-models/live2d-widget-model-blanc_normal/blanc_normal.model.json'
    ]
  });
};

onMounted(() => {
  const bootstrap = async () => {
    for (const script of LEGACY_SCRIPTS) {
      await loadScript(script);
    }
    initPio();
  };

  bootstrap().catch((error) => {
    console.error(error);
  });
});
</script>
