import disableDevtool from "disable-devtool";

const env = process.env;
const isProd = env.NODE_ENV === "production";
const enableConfigJS = env.VUE_APP_CONFIGJS == "true";
const enableAntiDebugging = env.VUE_APP_DEBUGGING == "true";

(async () => {
  try {
    if (!isProd || !enableConfigJS) {
      const res = await import('./config/index.js');
      if (typeof window !== 'undefined') {
        window.EZ_CONFIG = res.config || res.default || res;
      }
    }
    
    // Only public branding and allowed frontend hosts belong in the bundle.
    const siteName = import.meta.env.VITE_SITE_NAME?.trim();
    if (siteName) {
      document.title = siteName;
      Object.assign(window.EZ_CONFIG.SITE_CONFIG, {
        siteName,
        siteDescription: siteName + ' UI',
        copyright: `© ${new Date().getFullYear()} ${siteName}. All Rights Reserved.`
      });
    }
    const domains = import.meta.env.VITE_SITE_DOMAINS?.split(',').map(host => host.trim()).filter(Boolean);
    if (domains?.length) window.EZ_CONFIG.AUTHORIZED_DOMAINS = domains;

    // 反調試邏輯
    if (isProd && enableAntiDebugging) {
      disableDevtool()
    }
    
    // 確保在設定載入後再初始化應用。
    await import('./appInit.js');
  } catch (error) {
    console.error(error);
  }
})();
