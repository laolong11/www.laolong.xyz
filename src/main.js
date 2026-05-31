import { createApp } from 'vue';
import App from './App.vue';
import router from './router';
import pinia from './store';
import ElementPlus from 'element-plus';
import zhCn from 'element-plus/es/locale/lang/zh-cn';
import 'element-plus/dist/index.css';

import '../css/APlayer.min.css';
import '../css/swiper-bundle.min.css';
import '../css/laolong_bg.css';
import '../css/index.css';
import '../fontawesome-free-7.2.0-web/css/all.min.css';
import '../banniang/css/pio.css';

createApp(App)
	.use(pinia)
	.use(router)
	.use(ElementPlus, { locale: zhCn })
	.mount('#app');
