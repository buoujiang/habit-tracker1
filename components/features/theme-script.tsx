const THEME_INIT_SCRIPT = `(function(){try{var s=window.localStorage.getItem('habitflow.theme')||'system';var d=s==='dark'||(s==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(d){document.documentElement.classList.add('dark');}}catch(e){}})();`;

/**
 * 首屏前执行的主题初始化脚本，避免深色模式闪白。
 * 直接内联在 <head>，不依赖任何第三方库。
 */
export function ThemeScript() {
  return <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />;
}
