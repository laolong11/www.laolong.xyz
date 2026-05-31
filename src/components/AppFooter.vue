<template>
  <footer class="pc_footer footer-shell">
    <div class="pio-container right">
      <div class="pio-action"></div>
      <canvas id="pio" width="200" height="350"></canvas>
    </div>

    <aside class="footer-qr" aria-label="微信公众号二维码">
      <div class="footer-qr__frame">
        <img class="footer-qr__image footer-qr__image--day" :src="assetPath('img/qr/wx-qr-code-day.png')" alt="微信二维码（日间）" />
        <img class="footer-qr__image footer-qr__image--night" :src="assetPath('img/qr/wx-qr-code-night.png')" alt="微信二维码（夜间）" />
      </div>
    </aside>

    <div class="container-fluid footer-links footer-links--primary">
      <a class="footer-link a_t_d a_12px" href="https://beian.miit.gov.cn" target="_blank">
        <img class="img-fluid" :src="assetPath('img/foot_icon_2.png')" alt="" width="20" height="20" />
        蜀ICP备2022030290号-1
      </a>
      &nbsp;&nbsp;|&nbsp;&nbsp;
      <a class="footer-link a_t_d a_12px" href="https://beian.mps.gov.cn/#/query/webSearch?code=51012102000358" target="_blank">
        <img class="img-fluid" :src="assetPath('img/foot_icon_2.png')" alt="" width="20" height="20" />
        川公网安备51012102000358号
      </a>
      <a class="footer-link a_t_d a_12px">&nbsp;&nbsp;|&nbsp;&nbsp; © 2023-2026 All Copyright Reserved</a>
    </div>

    <div class="container-fluid footer-links" style="margin-top: 5px;">
      <a class="footer-link a_t_d a_12px" href="" target="_blank">关于我们</a>
      <a class="footer-link a_t_d a_12px" href="" target="_blank">举报中心</a>
      <a class="footer-link a_t_d a_12px" href="" target="_blank">使用条款</a>
      <a class="footer-link a_t_d a_12px" href="" target="_blank">隐私条款</a>
      <a class="footer-link a_t_d a_12px" href="https://www.baidu.com" target="_blank">百度搜索</a>
      <a class="footer-link a_t_d a_12px" href="https://www.csdn.net" target="_blank">CSDN</a>
      <a class="footer-link a_t_d a_12px" href="https://www.bilibili.com" target="_blank">哔哩哔哩</a>
      <a class="footer-link a_t_d a_12px" href="https://www.12377.cn" target="_blank">中国互联网举报中心</a>
      <a class="footer-link a_t_d a_12px" href="https://cyberpolice.mps.gov.cn/#/" target="_blank">网络违法犯罪举报</a>
    </div>
    <div class="container-fluid">
      <br />
    </div>
  </footer>
</template>

<script setup>

const assetPath = (relativePath) => `${import.meta.env.BASE_URL}${String(relativePath || '').replace(/^\/+/, '')}`;
</script>
