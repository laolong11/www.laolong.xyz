export const MODEL_OPTIONS = {
  miku: {
    model: 'banniang/live2d-widget-models/live2d-widget-model-miku/assets/miku.model.json',
    width: 200,
    height: 270
  },
  shizuku: {
    model: 'banniang/live2d-widget-models/live2d-widget-model-shizuku/assets/shizuku.model.json',
    width: 200,
    height: 350
  },
  haru01: {
    model: 'banniang/live2d-widget-models/live2d-widget-model-haru/01/assets/haru01.model.json',
    width: 200,
    height: 350
  },
  haru02: {
    model: 'banniang/live2d-widget-models/live2d-widget-model-haru/02/assets/haru02.model.json',
    width: 200,
    height: 350
  },
  blanc: {
    model: 'banniang/live2d-widget-models/live2d-widget-model-blanc_normal/blanc_normal.model.json',
    width: 200,
    height: 350
  },
  histoire: {
    model: 'banniang/live2d-widget-models/live2d-widget-model-histoire/histoire/histoire.model.json',
    width: 200,
    height: 350
  },
  koharu: {
    model: 'banniang/live2d-widget-models/live2d-widget-model-koharu/assets/koharu.model.json',
    width: 200,
    height: 350
  },
  haruto: {
    model: 'banniang/live2d-widget-models/live2d-widget-model-haruto/assets/haruto.model.json',
    width: 200,
    height:  250
  },
  wanko: {
    model: 'banniang/live2d-widget-models/live2d-widget-model-wanko/assets/wanko.model.json',
    width: 200,
    height: 250
  },
  vert: {
    model: 'banniang/live2d-widget-models/live2d-widget-model-vert/vert_classic/vert_classic.model.json',
    width: 200,
    height: 350
  },
  nepgear: {
    model: 'banniang/live2d-widget-models/live2d-widget-model-nepgear_extra/nepgear_extra/nepgear_extra.model.json',
    width: 200,
    height: 350
  },
  blibli22: {
    model: 'banniang/live2d-widget-models/live2d-widget-model-bilibili-22/model.json',
    width: 200,
    height: 380
  }
};

export const ALL_MODEL_META = Object.values(MODEL_OPTIONS);
export const DEFAULT_MASCOT_META = MODEL_OPTIONS.koharu;
export const DEFAULT_MASCOT_MODEL = DEFAULT_MASCOT_META.model;
