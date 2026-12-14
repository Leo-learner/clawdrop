const savedTheme = localStorage.getItem('clawdrop.THEME_V2');
document.documentElement.dataset.theme = ['light', 'dark', 'system'].includes(savedTheme) ? savedTheme : 'light';

const copyBtn = document.querySelector('[data-copy-target]');
if (copyBtn) {
  copyBtn.addEventListener('click', async () => {
    const targetId = copyBtn.getAttribute('data-copy-target');
    const target = targetId ? document.getElementById(targetId) : null;
    if (!target) return;
    const text = target.textContent || '';
    try {
      await navigator.clipboard.writeText(text);
      const original = copyBtn.textContent;
      copyBtn.textContent = '已复制';
      setTimeout(() => { copyBtn.textContent = original; }, 1800);
    } catch {
      copyBtn.textContent = '请手动复制';
    }
  });
}
