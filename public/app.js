import { bootDkzAuth } from '/vendor/dkz-boot.js';
import { createQrSvg } from '/vendor/qr.js';

const TOKEN_KEY = 'clawdrop.ADMIN_TOKEN';
const VIEW_KEY = 'clawdrop.VIEW_MODE_V2';
const SORT_KEY = 'clawdrop.SORT_MODE';
const THEME_KEY = 'clawdrop.THEME_V2';
const NATIVE_DOWNLOAD_THRESHOLD_BYTES = 16 * 1024 * 1024;
const SORT_LABELS = {
  newest: '最新',
  oldest: '最早',
  largest: '最大',
  smallest: '最小',
  name: '名称'
};

// Views & gate
const bootView = document.querySelector('#boot-view');
const loginView = document.querySelector('#login-view');
const appView = document.querySelector('#app-view');
const loginTitle = document.querySelector('#login-title');
const loginCopy = document.querySelector('#login-copy');
const ssoGate = document.querySelector('#sso-gate');
const ssoPrimary = document.querySelector('#sso-primary');
const ssoPrimaryLabel = ssoPrimary.querySelector('.btn-label');
const ssoSecondary = document.querySelector('#sso-secondary');
const loginForm = document.querySelector('#login-form');
const tokenInput = document.querySelector('#admin-token');
const loginError = document.querySelector('#login-error');

// Topbar & storage
const storageTrigger = document.querySelector('#storage-trigger');
const storageText = document.querySelector('#storage-text');
const storageFill = document.querySelector('#storage-fill');
const themeToggleBtn = document.querySelector('#theme-toggle');
const themeMenu = document.querySelector('#theme-menu');
const themeMenuItems = [...themeMenu.querySelectorAll('[data-theme-choice]')];
const themeColorMeta = document.querySelector('#theme-color-meta');

// Dropzone, paste & transfers
const uploadForm = document.querySelector('#upload-form');
const uploadInput = document.querySelector('#file-upload');
const dropzoneHint = document.querySelector('#dropzone-hint');
const lensProgressArc = document.querySelector('#lens-progress-arc');
const lensArrow = document.querySelector('#lens-arrow');
const lensPercent = document.querySelector('#lens-percent');
const chamberTitle = document.querySelector('#chamber-title');
const LENS_CIRCUMFERENCE = 2 * Math.PI * 52;
const dragOverlay = document.querySelector('#drag-overlay');
const pasteTextBar = document.querySelector('#paste-text-bar');
const pasteTextPreview = document.querySelector('#paste-text-preview');
const pasteTextSave = document.querySelector('#paste-text-save');
const pasteTextDismiss = document.querySelector('#paste-text-dismiss');
const uploadQueueEl = document.querySelector('#upload-queue');
const downloadProgressWrap = document.querySelector('#download-progress-wrap');
const downloadProgressTitle = document.querySelector('#download-progress-title');
const downloadProgressPercent = document.querySelector('#download-progress-percent');
const downloadProgress = document.querySelector('#download-progress');
const downloadProgressBar = document.querySelector('#download-progress-bar');
const downloadProgressDetail = document.querySelector('#download-progress-detail');
const downloadProgressStatus = document.querySelector('#download-progress-status');
const downloadCancelBtn = document.querySelector('#download-cancel');

// Utility strip & files
const fileSearch = document.querySelector('#file-search');
const filterGlider = document.querySelector('#filter-glider');
const filterTabs = [...document.querySelectorAll('.filter-tab')];
const fileCount = document.querySelector('#file-count');
const sortTrigger = document.querySelector('#sort-trigger');
const sortLabel = document.querySelector('#sort-label');
const sortMenu = document.querySelector('#sort-menu');
const sortItems = [...sortMenu.querySelectorAll('[data-sort]')];
const viewListBtn = document.querySelector('#view-list');
const viewGridBtn = document.querySelector('#view-grid');
const statusMessage = document.querySelector('#status-message');
const fileList = document.querySelector('#file-list');

// Batch & overflow menu
const batchBar = document.querySelector('#batch-bar');
const batchCount = document.querySelector('#batch-count');
const batchDownloadBtn = document.querySelector('#batch-download');
const batchSelectAllBtn = document.querySelector('#batch-select-all');
const batchDeleteBtn = document.querySelector('#batch-delete');
const batchCancelBtn = document.querySelector('#batch-cancel');
const rowMenu = document.querySelector('#row-menu');

// Preview modal
const previewDialog = document.querySelector('#preview-dialog');
const previewTitle = document.querySelector('#preview-title');
const previewMeta = document.querySelector('#preview-meta');
const previewBody = document.querySelector('#preview-body');
const previewCopyBtn = document.querySelector('#preview-copy');
const previewShareBtn = document.querySelector('#preview-share');
const previewDownloadBtn = document.querySelector('#preview-download');

// Quick share QR modal
const quickShareDialog = document.querySelector('#quick-share-dialog');
const quickShareMeta = document.querySelector('#quick-share-meta');
const quickShareQr = document.querySelector('#quick-share-qr');
const quickShareUrl = document.querySelector('#quick-share-url');
const quickShareCopyBtn = document.querySelector('#quick-share-copy');
const quickShareExpiry = document.querySelector('#quick-share-expiry');
const quickShareManageBtn = document.querySelector('#quick-share-manage');

// Share management modal
const shareDialog = document.querySelector('#share-dialog');
const shareTitle = document.querySelector('#share-title');
const shareMeta = document.querySelector('#share-meta');
const shareForm = document.querySelector('#share-form');
const sharePresetChips = [...document.querySelectorAll('.preset-chip')];
const shareExpiresHours = document.querySelector('#share-expires-hours');
const shareMaxDownloads = document.querySelector('#share-max-downloads');
const shareCreateBtn = document.querySelector('#share-create');
const shareError = document.querySelector('#share-error');
const shareResult = document.querySelector('#share-result');
const shareResultQr = document.querySelector('#share-result-qr');
const shareResultUrl = document.querySelector('#share-result-url');
const shareList = document.querySelector('#share-list');

// Rename modal
const renameDialog = document.querySelector('#rename-dialog');
const renameForm = document.querySelector('#rename-form');
const renameInput = document.querySelector('#rename-input');
const renameError = document.querySelector('#rename-error');
const renameSubmitBtn = document.querySelector('#rename-submit');

// Storage & cleanup modal
const cleanupDialog = document.querySelector('#cleanup-dialog');
const cleanupSummary = document.querySelector('#cleanup-summary');
const cleanupStorageFill = document.querySelector('#cleanup-storage-fill');
const cleanupDays = document.querySelector('#cleanup-days');
const cleanupPreviewBtn = document.querySelector('#cleanup-preview');
const cleanupStatus = document.querySelector('#cleanup-status');
const cleanupExecuteBtn = document.querySelector('#cleanup-execute');

const toast = document.querySelector('#toast');

// App state
let signInMode = 'sso';
let authUrl;
let authClient = null;
let appConfig = { maxFileSizeMb: 100, maxStorageMb: 2048 };
let storageStats = { usedBytes: 0, maxBytes: 2048 * 1024 * 1024, fileCount: 0, maxFiles: 10000 };
let currentFiles = [];
let selectedIds = new Set();
let activeFilter = 'all';
let searchQuery = '';
let viewMode = localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid';
let sortMode = ['newest', 'oldest', 'largest', 'smallest', 'name'].includes(localStorage.getItem(SORT_KEY))
  ? localStorage.getItem(SORT_KEY)
  : 'newest';

let currentPreviewFile = null;
let currentPreviewUrl = null;
let currentPreviewText = null;
let currentQuickShareFile = null;
let currentShareFile = null;
let currentRenameFile = null;
let menuTargetFile = null;
let pendingPasteText = null;

let activeDownloadFileId = null;
let activeDownloadController = null;
let downloadRunId = 0;
let downloadHideTimer = null;
let toastTimer = null;

// Upload queue state
const uploadQueue = [];
let uploadRunning = false;
let uploadItemCounter = 0;

// Lazy image thumbnail cache
const thumbCache = new Map();
const thumbLoading = new Set();
const thumbObserver = typeof IntersectionObserver === 'function'
  ? new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const el = entry.target;
      thumbObserver.unobserve(el);
      const fileId = el.dataset.thumbId;
      const previewUrl = el.dataset.thumbUrl;
      if (fileId && previewUrl) loadThumbnailInto(el, fileId, previewUrl);
    }
  }, { rootMargin: '120px' })
  : null;

// SVG icons (crisp 1.75px stroke, zero emojis, zero external fonts)
const ICONS = {
  download: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 3.5v9"/><path d="m6.5 9.5 3.5 3.5 3.5-3.5"/><path d="M4 15.5h12"/></svg>',
  share: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.5 11.5 11.5 8.5"/><path d="M11 6.5l1.5-1.5a2.5 2.5 0 0 1 3.5 3.5L14.5 10"/><path d="M9 13.5 7.5 15a2.5 2.5 0 0 1-3.5-3.5L5.5 10"/></svg>',
  more: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><circle cx="4.5" cy="10" r="1.4"/><circle cx="10" cy="10" r="1.4"/><circle cx="15.5" cy="10" r="1.4"/></svg>'
};

const TEXT_EXTS = new Set([
  '.txt', '.log', '.md', '.markdown', '.json', '.js', '.mjs', '.cjs',
  '.ts', '.tsx', '.jsx', '.css', '.html', '.htm', '.xml', '.yaml',
  '.yml', '.toml', '.ini', '.sh', '.py', '.go', '.rs', '.java',
  '.c', '.cpp', '.h', '.sql', '.csv'
]);
const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.avif']);
const VIDEO_EXTS = new Set(['.mp4', '.webm', '.mov', '.m4v']);
const AUDIO_EXTS = new Set(['.mp3', '.wav', '.ogg', '.m4a', '.flac', '.aac']);
const ARCHIVE_EXTS = new Set(['.zip', '.rar', '.7z', '.tar', '.gz', '.bz2', '.xz']);

function getToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

async function authorization() {
  const token = signInMode === 'sso'
    ? await authClient?.getToken().catch(() => null)
    : getToken();
  return `Bearer ${token || ''}`;
}

function closeOpenDialogs() {
  for (const dialog of [previewDialog, quickShareDialog, shareDialog, renameDialog, cleanupDialog]) {
    if (dialog.open) dialog.close();
  }
  hideRowMenu();
  hideSortMenu();
  hideThemeMenu();
}

function showBoot() {
  bootView.hidden = false;
  loginView.hidden = true;
  appView.hidden = true;
}

function showTokenLogin(message = '') {
  closeOpenDialogs();
  bootView.hidden = true;
  appView.hidden = true;
  loginView.hidden = false;
  ssoGate.hidden = true;
  loginForm.hidden = false;
  loginTitle.textContent = '打开私有文件箱';
  loginCopy.textContent = '输入管理密钥以管理私人云文件。';
  loginError.hidden = !message;
  loginError.textContent = message;
  if (message) tokenInput.focus();
}

function showSsoGate(state) {
  closeOpenDialogs();
  bootView.hidden = true;
  appView.hidden = true;
  loginView.hidden = false;
  loginForm.hidden = true;
  ssoGate.hidden = false;
  loginError.hidden = true;

  const states = {
    'signed-out': {
      title: '私有文件箱',
      copy: '使用 dkz12345 统一账号登录后，即可跨设备随手传文件。',
      primary: '使用 dkz12345 账号登录',
      secondary: ''
    },
    reauth: {
      title: '需要重新验证密码',
      copy: 'ClawDrop 要求 12 小时内完成密码验证。验证完成后自动回到文件箱。',
      primary: '重新验证密码',
      secondary: ''
    },
    'not-owner': {
      title: '当前账号无权访问',
      copy: 'ClawDrop 仅向主人账号开放，请切换为主人账号后重试。',
      primary: '切换账号',
      secondary: ''
    },
    unverified: {
      title: '登录状态待确认',
      copy: '暂时无法验证本次会话，请稍后重试或重新登录。',
      primary: '重试',
      secondary: '重新登录'
    },
    offline: {
      title: '暂时连不上账号服务',
      copy: '无法连接 accounts.dkz12345.com，请检查网络后重试。',
      primary: '重试',
      secondary: ''
    }
  };
  const cfg = states[state] || states.offline;
  loginTitle.textContent = cfg.title;
  loginCopy.textContent = cfg.copy;
  if (ssoPrimaryLabel) ssoPrimaryLabel.textContent = cfg.primary;
  else ssoPrimary.textContent = cfg.primary;
  ssoPrimary.dataset.state = state;
  ssoSecondary.hidden = !cfg.secondary;
  ssoSecondary.textContent = cfg.secondary;
}

function showApp() {
  bootView.hidden = true;
  loginView.hidden = true;
  appView.hidden = false;
  requestAnimationFrame(positionFilterGlider);
}

function denied(status, code) {
  if (signInMode !== 'sso') {
    localStorage.removeItem(TOKEN_KEY);
    showTokenLogin('管理密钥错误或已失效');
  } else if (status === 403) {
    showSsoGate(code === 'NOT_OWNER' ? 'not-owner' : 'reauth');
  } else {
    showSsoGate(authClient?.signedIn ? 'unverified' : 'signed-out');
  }
}

function setStatus(message = '', isError = false) {
  statusMessage.textContent = message;
  statusMessage.classList.toggle('error', isError);
  statusMessage.hidden = !message;
}

function showToast(message) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.hidden = false;
  toastTimer = setTimeout(() => { toast.hidden = true; }, 2600);
}

async function api(requestPath, options = {}) {
  const headers = new Headers(options.headers || {});
  headers.set('Authorization', await authorization());
  const response = await fetch(requestPath, { ...options, headers });
  const code = response.status === 403
    ? (await response.clone().json().catch(() => ({}))).code
    : undefined;
  if (response.status === 401 || code === 'NOT_OWNER' || code === 'REAUTH_REQUIRED') {
    denied(response.status, code);
    throw new Error('Unauthorized');
  }
  return response;
}

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const unit = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / (1024 ** unit);
  return `${value >= 10 || unit === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[unit]}`;
}

function formatRelativeDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '未知';
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60 && diffSec >= 0) return '刚刚';
  if (diffSec < 3600 && diffSec > 0) return `${Math.floor(diffSec / 60)} 分钟前`;
  if (diffSec < 86400 && diffSec > 0) return `${Math.floor(diffSec / 3600)} 小时前`;
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).format(date);
}

function formatFullDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '未知';
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).format(date);
}

function fileExtension(file) {
  const dot = file.originalName.lastIndexOf('.');
  return dot >= 0 ? file.originalName.slice(dot).toLowerCase() : '';
}

function fileBadgeLabel(file) {
  const ext = fileExtension(file).replace('.', '');
  return ext ? ext.slice(0, 4).toUpperCase() : 'FILE';
}

function fileCategory(file) {
  const ext = fileExtension(file);
  const type = (file.mimeType || '').toLowerCase();
  if (IMAGE_EXTS.has(ext) || type.startsWith('image/')) return 'image';
  if (ext === '.pdf' || type === 'application/pdf') return 'pdf';
  if (VIDEO_EXTS.has(ext) || AUDIO_EXTS.has(ext) || type.startsWith('video/') || type.startsWith('audio/')) return 'media';
  if (TEXT_EXTS.has(ext) || type.startsWith('text/') || type === 'application/json') return 'text';
  if (ARCHIVE_EXTS.has(ext) || /(zip|rar|7z|gzip|tar|compressed)/.test(type)) return 'archive';
  return 'other';
}

function categoryLabel(cat) {
  const labels = {
    image: '图片',
    pdf: 'PDF 文档',
    text: '文本代码',
    media: '音视频',
    archive: '压缩包',
    other: '文件'
  };
  return labels[cat] || '文件';
}

function previewKind(file) {
  const ext = fileExtension(file);
  if (IMAGE_EXTS.has(ext)) return 'image';
  if (ext === '.pdf' || file.mimeType === 'application/pdf') return 'pdf';
  if (VIDEO_EXTS.has(ext)) return 'video';
  if (AUDIO_EXTS.has(ext)) return 'audio';
  if (TEXT_EXTS.has(ext) || /^(text\/|application\/json)/.test(file.mimeType || '')) return 'text';
  return null;
}

function updateStorageUi() {
  const used = storageStats.usedBytes || 0;
  const max = storageStats.maxBytes || appConfig.maxStorageMb * 1024 * 1024;
  const pct = max > 0 ? Math.min(100, Math.round((used / max) * 100)) : 0;
  storageText.textContent = `${formatBytes(used)} / ${formatBytes(max)}`;
  storageFill.style.width = `${pct}%`;
  storageFill.classList.toggle('warn', pct >= 85);
}

function getVisibleFiles() {
  const filtered = currentFiles.filter((file) => {
    const matchesType = activeFilter === 'all' || fileCategory(file) === activeFilter;
    const haystack = `${file.originalName} ${file.mimeType}`.toLowerCase();
    return matchesType && (!searchQuery || haystack.includes(searchQuery));
  });
  filtered.sort((a, b) => {
    if (sortMode === 'oldest') return Date.parse(a.uploadedAt) - Date.parse(b.uploadedAt);
    if (sortMode === 'largest') return b.size - a.size;
    if (sortMode === 'smallest') return a.size - b.size;
    if (sortMode === 'name') return a.originalName.localeCompare(b.originalName, 'zh-CN');
    return Date.parse(b.uploadedAt) - Date.parse(a.uploadedAt);
  });
  return filtered;
}

function updateBatchBar() {
  const count = selectedIds.size;
  fileList.classList.toggle('selecting', count > 0);
  batchBar.hidden = count === 0;
  batchCount.textContent = `已选 ${count} 项`;
  const visible = getVisibleFiles();
  const allSelected = visible.length > 0 && visible.every((f) => selectedIds.has(f.id));
  batchSelectAllBtn.textContent = allSelected ? '取消全选' : '全选';
}

function toggleSelect(fileId, checked) {
  if (checked) selectedIds.add(fileId);
  else selectedIds.delete(fileId);
  const el = fileList.querySelector(`[data-file-id="${CSS.escape(fileId)}"]`);
  if (el) el.classList.toggle('selected', checked);
  updateBatchBar();
}

async function loadThumbnailInto(container, fileId, previewUrl) {
  if (thumbCache.has(fileId)) {
    renderThumbImage(container, thumbCache.get(fileId));
    return;
  }
  if (thumbLoading.has(fileId)) return;
  thumbLoading.add(fileId);
  try {
    const res = await api(previewUrl);
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    thumbCache.set(fileId, url);
    if (container.isConnected) renderThumbImage(container, url);
  } catch {
    // Keep extension badge fallback
  } finally {
    thumbLoading.delete(fileId);
  }
}

function renderThumbImage(container, objectUrl) {
  const img = document.createElement('img');
  img.src = objectUrl;
  img.alt = '';
  img.loading = 'lazy';
  container.replaceChildren(img);
}

function attachThumb(container, file, { isCard = false } = {}) {
  const cat = fileCategory(file);
  container.dataset.tone = cat;
  if (isCard) {
    const extEl = document.createElement('span');
    extEl.className = 'cover-ext';
    extEl.textContent = fileBadgeLabel(file);
    const subEl = document.createElement('span');
    subEl.className = 'cover-sub';
    subEl.textContent = categoryLabel(cat);
    container.replaceChildren(extEl, subEl);
  } else {
    container.textContent = fileBadgeLabel(file);
  }
  if (previewKind(file) !== 'image') return;
  if (thumbCache.has(file.id)) {
    renderThumbImage(container, thumbCache.get(file.id));
    return;
  }
  container.dataset.thumbId = file.id;
  container.dataset.thumbUrl = file.previewUrl;
  if (thumbObserver) thumbObserver.observe(container);
  else loadThumbnailInto(container, file.id, file.previewUrl);
}

function makeIconButton(iconHtml, label, onClick) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'glass-icon glass-icon-xs';
  btn.setAttribute('aria-label', label);
  btn.title = label;
  btn.innerHTML = iconHtml;
  btn.addEventListener('click', onClick);
  return btn;
}

function makeDownloadPill(file) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'dl-pill';
  btn.disabled = file.id === activeDownloadFileId;
  btn.setAttribute('aria-label', `下载 ${file.originalName}`);
  btn.title = `下载 ${file.originalName}`;
  btn.innerHTML = `${ICONS.download}<span>下载</span>`;
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    downloadFile(file);
  });
  return btn;
}

function renderFiles() {
  const files = getVisibleFiles();
  fileList.dataset.view = viewMode;
  fileList.replaceChildren();
  fileCount.textContent = files.length === currentFiles.length
    ? `${currentFiles.length} 个`
    : `${files.length} / ${currentFiles.length}`;

  if (!files.length) {
    const empty = document.createElement('div');
    empty.className = 'empty-state lg-panel';
    const title = document.createElement('strong');
    title.textContent = currentFiles.length ? '没有匹配的文件' : '文件空间还是空的';
    const detail = document.createElement('span');
    detail.textContent = currentFiles.length
      ? '换个关键词或切换筛选试试。'
      : '拖入文件、点击左侧传送舱，或按 ⌘V 粘贴截图即可开始。';
    empty.append(title, detail);
    fileList.append(empty);
    updateBatchBar();
    return;
  }

  const fragment = document.createDocumentFragment();
  let idx = 0;
  for (const file of files) {
    const staggerIdx = Math.min(idx++, 12);
    const isSelected = selectedIds.has(file.id);
    const dlPill = makeDownloadPill(file);
    const shareBtn = makeIconButton(ICONS.share, `一键分享 ${file.originalName}`, () => quickShareFile(file));
    const moreBtn = makeIconButton(ICONS.more, `更多操作 ${file.originalName}`, (e) => {
      e.stopPropagation();
      openRowMenu(file, moreBtn);
    });

    const nameBtn = document.createElement('button');
    nameBtn.type = 'button';
    nameBtn.className = 'file-name-btn';
    nameBtn.title = file.originalName;
    nameBtn.addEventListener('click', () => previewFile(file));
    const nameText = document.createElement('span');
    nameText.className = 'file-name-text';
    nameText.textContent = file.originalName;
    nameBtn.append(nameText);
    if (file.activeShareCount > 0) {
      const badge = document.createElement('span');
      badge.className = 'share-dot';
      badge.textContent = '已分享';
      nameBtn.append(badge);
    }

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = isSelected;
    checkbox.setAttribute('aria-label', `选择 ${file.originalName}`);
    checkbox.addEventListener('change', () => toggleSelect(file.id, checkbox.checked));

    if (viewMode === 'grid') {
      const card = document.createElement('article');
      card.className = `file-card lg-panel${isSelected ? ' selected' : ''}`;
      card.dataset.fileId = file.id;
      card.style.setProperty('--i', String(staggerIdx));
      checkbox.className = 'file-card-check';

      const floatActions = document.createElement('div');
      floatActions.className = 'card-float-actions';
      floatActions.append(shareBtn, moreBtn);

      const cover = document.createElement('div');
      cover.className = 'file-card-cover';
      cover.addEventListener('click', () => previewFile(file));
      attachThumb(cover, file, { isCard: true });

      const body = document.createElement('div');
      body.className = 'file-card-body';

      const foot = document.createElement('div');
      foot.className = 'file-card-foot';
      const meta = document.createElement('div');
      meta.className = 'file-submeta mono';
      meta.textContent = `${formatBytes(file.size)} · ${formatRelativeDate(file.uploadedAt)}`;
      foot.append(meta, dlPill);

      body.append(nameBtn, foot);
      card.append(checkbox, floatActions, cover, body);
      fragment.append(card);
    } else {
      const row = document.createElement('article');
      row.className = `file-row lg-panel${isSelected ? ' selected' : ''}`;
      row.dataset.fileId = file.id;
      row.style.setProperty('--i', String(staggerIdx));
      checkbox.className = 'file-check';

      const thumb = document.createElement('div');
      thumb.className = 'file-thumb';
      thumb.addEventListener('click', () => previewFile(file));
      attachThumb(thumb, file, { isCard: false });

      const info = document.createElement('div');
      info.className = 'file-info';
      const sub = document.createElement('div');
      sub.className = 'file-submeta';
      const timeSpan = document.createElement('span');
      timeSpan.textContent = formatRelativeDate(file.uploadedAt);
      timeSpan.title = formatFullDate(file.uploadedAt);
      const dlSpan = document.createElement('span');
      dlSpan.textContent = `${file.downloadCount} 次下载`;
      sub.append(timeSpan, dlSpan);
      info.append(nameBtn, sub);

      const sizeCol = document.createElement('div');
      sizeCol.className = 'file-size-col mono';
      sizeCol.textContent = formatBytes(file.size);

      const actions = document.createElement('div');
      actions.className = 'file-actions';
      actions.append(dlPill, shareBtn, moreBtn);

      row.append(checkbox, thumb, info, sizeCol, actions);
      fragment.append(row);
    }
  }
  fileList.append(fragment);
  updateBatchBar();
}

function pruneThumbCache() {
  const activeIds = new Set(currentFiles.map((f) => f.id));
  for (const [id, url] of thumbCache) {
    if (!activeIds.has(id)) {
      URL.revokeObjectURL(url);
      thumbCache.delete(id);
    }
  }
  for (const id of [...selectedIds]) {
    if (!activeIds.has(id)) selectedIds.delete(id);
  }
}

async function loadFiles({ silent = false } = {}) {
  if (!silent) setStatus('正在读取文件…');
  try {
    const response = await api('/api/files');
    if (!response.ok) throw new Error('无法读取文件列表');
    const data = await response.json();
    currentFiles = data.files || [];
    if (data.storage) storageStats = data.storage;
    pruneThumbCache();
    updateStorageUi();
    renderFiles();
    setStatus();
    showApp();
  } catch (error) {
    if (error.message !== 'Unauthorized') {
      setStatus('无法读取文件列表，请稍后重试。', true);
    }
  }
}

async function loadConfig() {
  try {
    const response = await fetch('/api/config');
    if (!response.ok) throw new Error('Config unavailable');
    const cfg = await response.json();
    appConfig = {
      maxFileSizeMb: cfg.maxFileSizeMb || 100,
      maxStorageMb: cfg.maxStorageMb || 2048
    };
    signInMode = cfg.signIn === 'token' ? 'token' : 'sso';
    authUrl = cfg.authUrl || undefined;
    dropzoneHint.innerHTML = `点击选取、随处拖入，或 <kbd>⌘V</kbd> 粘贴 · 上限 ${appConfig.maxFileSizeMb} MB`;
    return true;
  } catch {
    // Never fall back to ADMIN_TOKEN screen on transient network errors
    signInMode = 'sso';
    return false;
  }
}

// ============================================================================
// Upload Queue (Auto-Upload, Multi-File, Cancelable + Circular Drop Lens)
// ============================================================================
function updateLensProgress() {
  if (!lensProgressArc) return;
  const active = uploadQueue.filter((item) => item.status === 'uploading' || item.status === 'queued');
  const valid = uploadQueue.filter((item) => item.status !== 'error');
  if (active.length > 0 && valid.length > 0) {
    const pct = Math.min(100, Math.round(valid.reduce((sum, item) => sum + (item.percent || 0), 0) / valid.length));
    lensProgressArc.style.strokeDashoffset = String((LENS_CIRCUMFERENCE * (1 - pct / 100)).toFixed(2));
    if (lensArrow) lensArrow.hidden = true;
    if (lensPercent) {
      lensPercent.hidden = false;
      lensPercent.textContent = `${pct}%`;
    }
    if (chamberTitle) {
      chamberTitle.textContent = active.length > 1 ? `正在传入 ${active.length} 个文件…` : '正在传入空间…';
    }
  } else if (valid.length > 0 && valid.every((item) => item.status === 'done')) {
    lensProgressArc.style.strokeDashoffset = '0';
    if (lensArrow) lensArrow.hidden = true;
    if (lensPercent) {
      lensPercent.hidden = false;
      lensPercent.textContent = '100%';
    }
    if (chamberTitle) chamberTitle.textContent = '传入完成';
  } else {
    lensProgressArc.style.strokeDashoffset = String(LENS_CIRCUMFERENCE.toFixed(2));
    if (lensArrow) lensArrow.hidden = false;
    if (lensPercent) lensPercent.hidden = true;
    if (chamberTitle) chamberTitle.textContent = '轻放文件于此';
  }
}

function renderUploadQueue() {
  updateLensProgress();
  if (!uploadQueue.length) {
    uploadQueueEl.hidden = true;
    uploadQueueEl.replaceChildren();
    return;
  }
  uploadQueueEl.hidden = false;
  const fragment = document.createDocumentFragment();
  for (const item of uploadQueue) {
    const row = document.createElement('div');
    row.className = `queue-item${item.status === 'error' ? ' error' : ''}`;

    const head = document.createElement('div');
    head.className = 'queue-item-head';
    const name = document.createElement('span');
    name.className = 'queue-name';
    name.textContent = item.file.name;

    const right = document.createElement('div');
    right.className = 'queue-right mono';
    const stateText = document.createElement('span');
    if (item.status === 'uploading') stateText.textContent = `${item.percent}%`;
    else if (item.status === 'queued') stateText.textContent = '等待中';
    else if (item.status === 'done') stateText.textContent = '已完成';
    else stateText.textContent = item.error || '失败';
    right.append(stateText);

    if (item.status === 'uploading' || item.status === 'queued') {
      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'glass-icon glass-icon-xs';
      cancelBtn.setAttribute('aria-label', `取消上传 ${item.file.name}`);
      cancelBtn.textContent = '×';
      cancelBtn.addEventListener('click', () => cancelUploadItem(item.id));
      right.append(cancelBtn);
    }
    head.append(name, right);

    const track = document.createElement('div');
    track.className = 'liquid-track';
    const fill = document.createElement('div');
    fill.className = `liquid-fill${item.status === 'uploading' ? ' active' : ''}`;
    fill.style.width = `${item.percent}%`;
    track.append(fill);
    row.append(head, track);
    fragment.append(row);
  }
  uploadQueueEl.replaceChildren(fragment);
}

function enqueueFiles(files) {
  const list = [...files].filter(Boolean);
  if (!list.length) return;
  const maxBytes = appConfig.maxFileSizeMb * 1024 * 1024;
  for (const file of list) {
    const item = {
      id: ++uploadItemCounter,
      file,
      status: file.size > maxBytes ? 'error' : 'queued',
      percent: 0,
      error: file.size > maxBytes ? `超过 ${appConfig.maxFileSizeMb} MB 上限` : '',
      xhr: null
    };
    uploadQueue.push(item);
  }
  renderUploadQueue();
  processUploadQueue();
}

function cancelUploadItem(id) {
  const idx = uploadQueue.findIndex((x) => x.id === id);
  if (idx === -1) return;
  const item = uploadQueue[idx];
  if (item.xhr) item.xhr.abort();
  uploadQueue.splice(idx, 1);
  renderUploadQueue();
}

async function uploadOne(item) {
  const auth = await authorization();
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    item.xhr = xhr;
    xhr.open('POST', '/api/files');
    xhr.responseType = 'json';
    xhr.setRequestHeader('Authorization', auth);
    xhr.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable && event.total > 0) {
        item.percent = Math.min(99, Math.round((event.loaded / event.total) * 100));
        renderUploadQueue();
      }
    });
    xhr.addEventListener('load', () => {
      item.xhr = null;
      const body = xhr.response || {};
      if (xhr.status === 401 || ['NOT_OWNER', 'REAUTH_REQUIRED'].includes(body.code)) {
        denied(xhr.status, body.code);
        reject(new Error('Unauthorized'));
        return;
      }
      if (xhr.status < 200 || xhr.status >= 300) {
        reject(new Error(body.error || '上传失败'));
        return;
      }
      resolve(body.file);
    });
    xhr.addEventListener('error', () => { item.xhr = null; reject(new Error('网络错误')); });
    xhr.addEventListener('abort', () => { item.xhr = null; reject(new Error('Aborted')); });
    const form = new FormData();
    form.append('file', item.file);
    xhr.send(form);
  });
}

async function processUploadQueue() {
  if (uploadRunning) return;
  uploadRunning = true;
  let uploadedCount = 0;
  try {
    while (true) {
      const next = uploadQueue.find((x) => x.status === 'queued');
      if (!next) break;
      next.status = 'uploading';
      renderUploadQueue();
      try {
        await uploadOne(next);
        next.status = 'done';
        next.percent = 100;
        uploadedCount += 1;
        renderUploadQueue();
        await loadFiles({ silent: true });
      } catch (err) {
        if (err.message === 'Aborted') continue;
        if (err.message === 'Unauthorized') {
          uploadQueue.length = 0;
          break;
        }
        next.status = 'error';
        next.error = err.message;
        renderUploadQueue();
      }
    }
  } finally {
    uploadRunning = false;
    if (uploadedCount > 0) {
      showToast(uploadedCount === 1 ? '文件已上传' : `已上传 ${uploadedCount} 个文件`);
    }
    setTimeout(() => {
      for (let i = uploadQueue.length - 1; i >= 0; i--) {
        if (uploadQueue[i].status === 'done') uploadQueue.splice(i, 1);
      }
      renderUploadQueue();
    }, 1200);
  }
}

function timestampSlug() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

// ============================================================================
// Preview Modal (Image, PDF, Video, Audio, Text with Copy)
// ============================================================================
function revokePreviewUrl() {
  if (currentPreviewUrl) URL.revokeObjectURL(currentPreviewUrl);
  currentPreviewUrl = null;
  currentPreviewText = null;
}

async function previewFile(file) {
  revokePreviewUrl();
  currentPreviewFile = file;
  previewTitle.textContent = file.originalName;
  previewMeta.textContent = `${formatBytes(file.size)} · ${formatFullDate(file.uploadedAt)}`;
  previewCopyBtn.hidden = true;
  previewBody.replaceChildren();
  const loading = document.createElement('p');
  loading.className = 'preview-empty';
  loading.textContent = '正在载入预览…';
  previewBody.append(loading);
  previewDialog.showModal();

  const kind = previewKind(file);
  if (!kind) {
    loading.textContent = '此文件类型暂不支持在线预览，请直接下载查看。';
    return;
  }

  try {
    if (kind === 'video' || kind === 'audio') {
      const ticketRes = await api(`/api/files/${encodeURIComponent(file.id)}/preview-ticket`, { method: 'POST' });
      if (!ticketRes.ok) throw new Error('无法加载媒体预览');
      const { url } = await ticketRes.json();
      previewBody.replaceChildren();
      const media = document.createElement(kind);
      media.src = url;
      media.controls = true;
      media.preload = 'metadata';
      previewBody.append(media);
      return;
    }

    const response = await api(file.previewUrl);
    if (!response.ok) {
      if (response.status === 415) throw new Error('此文件类型暂不支持预览，可直接下载。');
      const body = await response.json().catch(() => ({}));
      throw new Error(body.error || '无法预览此文件');
    }
    const blob = await response.blob();
    previewBody.replaceChildren();

    if (kind === 'text') {
      const text = await blob.text();
      currentPreviewText = text;
      previewCopyBtn.hidden = false;
      const pre = document.createElement('pre');
      pre.textContent = text;
      previewBody.append(pre);
      return;
    }

    currentPreviewUrl = URL.createObjectURL(blob);
    if (kind === 'image') {
      const img = document.createElement('img');
      img.src = currentPreviewUrl;
      img.alt = file.originalName;
      previewBody.append(img);
    } else if (kind === 'pdf') {
      const frame = document.createElement('iframe');
      frame.src = currentPreviewUrl;
      frame.title = `${file.originalName} 预览`;
      previewBody.append(frame);
    }
  } catch (error) {
    if (error.message !== 'Unauthorized') {
      const msg = document.createElement('p');
      msg.className = 'preview-empty';
      msg.textContent = error.message;
      previewBody.replaceChildren(msg);
    }
  }
}

// ============================================================================
// Download Manager
// ============================================================================
function setDownloadProgress({ fileName, receivedBytes = 0, totalBytes = 0, status = '正在下载', isError = false }) {
  clearTimeout(downloadHideTimer);
  downloadProgressWrap.hidden = false;
  downloadProgressTitle.textContent = fileName || '正在下载…';
  if (Number.isFinite(totalBytes) && totalBytes > 0) {
    const pct = Math.max(0, Math.min(100, Math.round((receivedBytes / totalBytes) * 100)));
    downloadProgress.value = pct;
    if (downloadProgressBar) {
      downloadProgressBar.style.width = `${pct}%`;
      downloadProgressBar.classList.toggle('active', pct < 100 && !isError);
    }
    downloadProgressPercent.textContent = `${pct}%`;
    downloadProgressDetail.textContent = `${formatBytes(receivedBytes)} / ${formatBytes(totalBytes)}`;
  } else {
    downloadProgress.removeAttribute('value');
    if (downloadProgressBar) {
      downloadProgressBar.style.width = '36%';
      downloadProgressBar.classList.toggle('active', !isError);
    }
    downloadProgressPercent.textContent = '进行中';
    downloadProgressDetail.textContent = formatBytes(receivedBytes);
  }
  downloadProgressStatus.textContent = status;
  downloadProgressStatus.classList.toggle('error', isError);
}

function resetDownloadProgress(delayMs = 0) {
  clearTimeout(downloadHideTimer);
  const reset = () => {
    downloadProgressWrap.hidden = true;
    downloadProgress.value = 0;
    if (downloadProgressBar) downloadProgressBar.style.width = '0%';
  };
  if (delayMs > 0) downloadHideTimer = setTimeout(reset, delayMs);
  else reset();
}

function triggerLinkDownload(href, fileName, revokeAfter = false) {
  const link = document.createElement('a');
  link.href = href;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  if (revokeAfter) setTimeout(() => URL.revokeObjectURL(href), 1000);
}

async function downloadFile(file) {
  if (activeDownloadController) activeDownloadController.abort();
  const runId = ++downloadRunId;
  const controller = new AbortController();
  activeDownloadController = controller;
  activeDownloadFileId = file.id;
  renderFiles();
  setDownloadProgress({ fileName: file.originalName, status: '正在连接…' });

  try {
    if (file.size > NATIVE_DOWNLOAD_THRESHOLD_BYTES) {
      const response = await api(`/api/files/${encodeURIComponent(file.id)}/download-ticket`, {
        method: 'POST',
        signal: controller.signal
      });
      if (!response.ok) throw new Error('无法开始下载');
      const ticket = await response.json();
      if (runId !== downloadRunId) return;
      triggerLinkDownload(ticket.url, file.originalName);
      setDownloadProgress({ fileName: file.originalName, receivedBytes: file.size, totalBytes: file.size, status: '已交由浏览器下载' });
      showToast('已开始下载');
      resetDownloadProgress(2600);
      return;
    }

    const response = await api(file.downloadUrl, { signal: controller.signal });
    if (!response.ok) throw new Error('下载失败');
    const totalBytes = Number(response.headers.get('Content-Length')) || file.size || 0;
    const contentType = response.headers.get('Content-Type') || file.mimeType || 'application/octet-stream';
    const chunks = [];
    let receivedBytes = 0;

    if (response.body && typeof response.body.getReader === 'function') {
      const reader = response.body.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        receivedBytes += value.byteLength || value.length || 0;
        if (runId === downloadRunId) {
          setDownloadProgress({ fileName: file.originalName, receivedBytes, totalBytes, status: '正在下载' });
        }
      }
    } else {
      const blob = await response.blob();
      chunks.push(blob);
      receivedBytes = blob.size;
    }

    if (runId !== downloadRunId) return;
    const blob = new Blob(chunks, { type: contentType });
    setDownloadProgress({ fileName: file.originalName, receivedBytes, totalBytes: totalBytes || receivedBytes, status: '下载完成' });
    triggerLinkDownload(URL.createObjectURL(blob), file.originalName, true);
    file.downloadCount += 1;
    renderFiles();
    showToast('下载完成');
    resetDownloadProgress(1600);
  } catch (error) {
    if (error.name === 'AbortError') {
      resetDownloadProgress();
      return;
    }
    if (error.message !== 'Unauthorized') {
      setDownloadProgress({ fileName: file.originalName, status: '下载失败，请重试', isError: true });
      showToast('下载失败，请重试');
    }
  } finally {
    if (runId === downloadRunId) {
      activeDownloadController = null;
      activeDownloadFileId = null;
      renderFiles();
    }
  }
}

// ============================================================================
// Sharing (1-Click Quick Share + QR + Full Share Manager)
// ============================================================================
async function copyText(text, fallbackInput = null) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    if (fallbackInput) {
      fallbackInput.focus();
      fallbackInput.select();
      return document.execCommand('copy');
    }
    return false;
  }
}

async function quickShareFile(file) {
  currentQuickShareFile = file;
  try {
    const res = await api(`/api/files/${encodeURIComponent(file.id)}/quick-share`, { method: 'POST' });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error || '创建分享失败');
    const share = body.share;
    const copied = await copyText(share.fullUrl);
    quickShareMeta.textContent = file.originalName;
    quickShareUrl.value = share.fullUrl;
    quickShareExpiry.textContent = `${formatFullDate(share.expiresAt)} 到期 · 不限次数`;
    quickShareQr.replaceChildren(createQrSvg(share.fullUrl, { sizePx: 196 }));
    quickShareDialog.showModal();
    showToast(copied ? '分享链接已复制' : '分享链接已生成');
    await loadFiles({ silent: true });
  } catch (error) {
    if (error.message !== 'Unauthorized') showToast(error.message);
  }
}

function shareStatusInfo(share) {
  if (share.isExpired) return { text: '已过期', inactive: true };
  if (share.isLimitReached) return { text: '次数已用完', inactive: true };
  return { text: `有效 · ${formatFullDate(share.expiresAt)} 到期`, inactive: false };
}

function renderShares(shares) {
  shareList.replaceChildren();
  if (!shares.length) {
    const empty = document.createElement('div');
    empty.className = 'share-empty';
    empty.textContent = '暂无分享链接，点击上方「生成链接」即可创建。';
    shareList.append(empty);
    return;
  }

  const fragment = document.createDocumentFragment();
  for (const share of shares) {
    const item = document.createElement('article');
    item.className = 'share-item';

    const top = document.createElement('div');
    top.className = 'share-item-top';
    const info = shareStatusInfo(share);
    const statusEl = document.createElement('span');
    statusEl.className = `share-status${info.inactive ? ' inactive' : ''}`;
    statusEl.textContent = info.text;
    const countEl = document.createElement('span');
    countEl.className = 'mono';
    countEl.textContent = share.maxDownloads === null
      ? `${share.downloadCount} 次下载`
      : `${share.downloadCount} / ${share.maxDownloads} 次`;
    top.append(statusEl, countEl);

    const copyRow = document.createElement('div');
    copyRow.className = 'copy-field';
    const input = document.createElement('input');
    input.type = 'text';
    input.readOnly = true;
    input.className = 'mono';
    input.value = share.fullUrl;

    const qrWrap = document.createElement('div');
    qrWrap.className = 'qr-frame qr-frame-sm share-item-qr';
    qrWrap.hidden = true;

    const qrBtn = document.createElement('button');
    qrBtn.type = 'button';
    qrBtn.className = 'btn btn-ghost btn-sm';
    qrBtn.textContent = '二维码';
    qrBtn.addEventListener('click', () => {
      if (qrWrap.hidden && !qrWrap.childElementCount) {
        qrWrap.append(createQrSvg(share.fullUrl, { sizePx: 156 }));
      }
      qrWrap.hidden = !qrWrap.hidden;
    });

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'btn btn-secondary btn-sm';
    copyBtn.textContent = '复制';
    copyBtn.addEventListener('click', async () => {
      const ok = await copyText(share.fullUrl, input);
      showToast(ok ? '链接已复制' : '请手动复制');
    });

    const revokeBtn = document.createElement('button');
    revokeBtn.type = 'button';
    revokeBtn.className = 'btn btn-danger btn-sm';
    revokeBtn.textContent = '撤销';
    revokeBtn.addEventListener('click', () => revokeShare(share));

    copyRow.append(input, qrBtn, copyBtn, revokeBtn);
    item.append(top, copyRow, qrWrap);
    fragment.append(item);
  }
  shareList.append(fragment);
}

async function loadShares() {
  if (!currentShareFile) return;
  shareList.textContent = '正在读取…';
  try {
    const res = await api(`/api/files/${encodeURIComponent(currentShareFile.id)}/shares`);
    if (!res.ok) throw new Error('读取失败');
    renderShares((await res.json()).shares || []);
  } catch (err) {
    if (err.message !== 'Unauthorized') shareList.textContent = '无法读取分享链接。';
  }
}

async function openShareDialog(file) {
  currentShareFile = file;
  shareTitle.textContent = '分享管理';
  shareMeta.textContent = `${file.originalName} · ${formatBytes(file.size)}`;
  shareExpiresHours.value = '24';
  syncPresetChips('24');
  shareMaxDownloads.value = '';
  shareResult.hidden = true;
  shareError.hidden = true;
  shareDialog.showModal();
  await loadShares();
}

function syncPresetChips(hours) {
  for (const chip of sharePresetChips) {
    chip.classList.toggle('active', chip.dataset.hours === String(hours));
  }
}

async function revokeShare(share) {
  if (!window.confirm('确认撤销此分享链接？撤销后访客将无法继续打开。')) return;
  try {
    const res = await api(`/api/shares/${encodeURIComponent(share.id)}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('撤销失败');
    showToast('分享链接已撤销');
    await Promise.all([loadShares(), loadFiles({ silent: true })]);
  } catch (err) {
    if (err.message !== 'Unauthorized') showToast('撤销失败，请重试');
  }
}

// ============================================================================
// Overflow Menu, Rename, Delete, Batch Delete & Cleanup
// ============================================================================
function hideRowMenu() {
  rowMenu.hidden = true;
  menuTargetFile = null;
}

function openRowMenu(file, anchor) {
  if (menuTargetFile && menuTargetFile.id === file.id && !rowMenu.hidden) {
    hideRowMenu();
    return;
  }
  menuTargetFile = file;
  rowMenu.hidden = false;
  const rect = anchor.getBoundingClientRect();
  const menuW = rowMenu.offsetWidth || 160;
  const menuH = rowMenu.offsetHeight || 130;
  const left = Math.max(10, Math.min(window.innerWidth - menuW - 10, rect.right - menuW));
  const top = rect.bottom + menuH + 10 > window.innerHeight
    ? Math.max(10, rect.top - menuH - 6)
    : rect.bottom + 6;
  rowMenu.style.left = `${left}px`;
  rowMenu.style.top = `${top}px`;
}

function openRenameDialog(file) {
  currentRenameFile = file;
  renameInput.value = file.originalName;
  renameError.hidden = true;
  renameDialog.showModal();
  renameInput.focus();
  const dot = file.originalName.lastIndexOf('.');
  renameInput.setSelectionRange(0, dot > 0 ? dot : file.originalName.length);
}

async function deleteFile(file) {
  if (!window.confirm(`确认删除「${file.originalName}」？相关分享链接也将失效。`)) return;
  try {
    const res = await api(`/api/files/${encodeURIComponent(file.id)}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('删除失败');
    selectedIds.delete(file.id);
    showToast('已删除');
    await loadFiles({ silent: true });
  } catch (err) {
    if (err.message !== 'Unauthorized') showToast('删除失败，请重试');
  }
}

async function batchDownloadSelected() {
  const ids = [...selectedIds];
  if (!ids.length) return;
  if (ids.length === 1) {
    const single = currentFiles.find((f) => f.id === ids[0]);
    if (single) {
      selectedIds.clear();
      renderFiles();
      await downloadFile(single);
    }
    return;
  }

  batchDownloadBtn.disabled = true;
  try {
    const res = await api('/api/files/batch-download-ticket', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids })
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error || '批量下载失败');
    triggerLinkDownload(body.url, body.fileName);
    selectedIds.clear();
    renderFiles();
    showToast(`正在打包下载 ${body.fileCount} 个文件`);
    setTimeout(() => loadFiles({ silent: true }), 1800);
  } catch (err) {
    if (err.message !== 'Unauthorized') showToast(err.message);
  } finally {
    batchDownloadBtn.disabled = false;
  }
}

async function batchDeleteSelected() {
  const ids = [...selectedIds];
  if (!ids.length) return;
  if (!window.confirm(`确认删除已选中的 ${ids.length} 个文件？此操作无法撤销。`)) return;
  batchDeleteBtn.disabled = true;
  try {
    const res = await api('/api/files/batch-delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids })
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error || '批量删除失败');
    selectedIds.clear();
    showToast(`已删除 ${body.deleted} 个文件`);
    await loadFiles({ silent: true });
  } catch (err) {
    if (err.message !== 'Unauthorized') showToast(err.message);
  } finally {
    batchDeleteBtn.disabled = false;
  }
}

function openCleanupDialog() {
  const used = storageStats.usedBytes || 0;
  const max = storageStats.maxBytes || appConfig.maxStorageMb * 1024 * 1024;
  const pct = max > 0 ? Math.min(100, Math.round((used / max) * 100)) : 0;
  cleanupSummary.textContent = `已用 ${formatBytes(used)} / ${formatBytes(max)}（${pct}%）· 共 ${currentFiles.length} 个文件`;
  cleanupStorageFill.style.width = `${pct}%`;
  cleanupStorageFill.classList.toggle('warn', pct >= 85);
  cleanupStatus.hidden = true;
  cleanupExecuteBtn.disabled = true;
  cleanupDialog.showModal();
}

// ============================================================================
// Event Bindings
// ============================================================================
uploadForm.addEventListener('click', () => uploadInput.click());
uploadForm.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    uploadInput.click();
  }
});
uploadInput.addEventListener('change', () => {
  if (uploadInput.files?.length) enqueueFiles(uploadInput.files);
  uploadInput.value = '';
});

// Full-window drag & drop
let dragDepth = 0;
window.addEventListener('dragenter', (e) => {
  if (appView.hidden) return;
  if (!e.dataTransfer?.types?.includes('Files')) return;
  e.preventDefault();
  dragDepth += 1;
  dragOverlay.hidden = false;
});
window.addEventListener('dragover', (e) => {
  if (appView.hidden) return;
  if (!e.dataTransfer?.types?.includes('Files')) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = 'copy';
});
window.addEventListener('dragleave', () => {
  dragDepth = Math.max(0, dragDepth - 1);
  if (dragDepth === 0) dragOverlay.hidden = true;
});
window.addEventListener('drop', (e) => {
  if (appView.hidden) return;
  e.preventDefault();
  dragDepth = 0;
  dragOverlay.hidden = true;
  if (e.dataTransfer?.files?.length) enqueueFiles(e.dataTransfer.files);
});

// Global Cmd+V / Ctrl+V paste capture (screenshots, files, or quick text snippet)
window.addEventListener('paste', (e) => {
  if (appView.hidden) return;
  const active = document.activeElement;
  if (active && (['INPUT', 'TEXTAREA', 'SELECT'].includes(active.tagName) || active.isContentEditable)) {
    return;
  }
  const dt = e.clipboardData;
  if (!dt) return;

  const files = [];
  for (const item of [...(dt.items || [])]) {
    if (item.kind === 'file') {
      const f = item.getAsFile();
      if (f) {
        if (!f.name || f.name === 'image.png') {
          const ext = f.type === 'image/jpeg' ? 'jpg' : f.type === 'image/webp' ? 'webp' : 'png';
          files.push(new File([f], `screenshot-${timestampSlug()}.${ext}`, { type: f.type || 'image/png' }));
        } else {
          files.push(f);
        }
      }
    }
  }
  if (files.length) {
    e.preventDefault();
    enqueueFiles(files);
    return;
  }

  const text = dt.getData('text/plain');
  if (text && text.trim()) {
    e.preventDefault();
    pendingPasteText = text;
    pasteTextPreview.textContent = text.trim().replace(/\s+/g, ' ').slice(0, 120);
    pasteTextBar.hidden = false;
  }
});

pasteTextSave.addEventListener('click', () => {
  if (!pendingPasteText) return;
  const file = new File([pendingPasteText], `clip-${timestampSlug()}.txt`, { type: 'text/plain;charset=utf-8' });
  pendingPasteText = null;
  pasteTextBar.hidden = true;
  enqueueFiles([file]);
});
pasteTextDismiss.addEventListener('click', () => {
  pendingPasteText = null;
  pasteTextBar.hidden = true;
});

downloadCancelBtn.addEventListener('click', () => {
  if (activeDownloadController) activeDownloadController.abort();
});

fileSearch.addEventListener('input', () => {
  searchQuery = fileSearch.value.trim().toLowerCase();
  renderFiles();
});

function positionFilterGlider() {
  if (!filterGlider) return;
  const active = filterTabs.find((t) => t.classList.contains('active'));
  if (!active || active.offsetWidth === 0) return;
  filterGlider.style.width = `${active.offsetWidth}px`;
  filterGlider.style.transform = `translateX(${active.offsetLeft}px)`;
  filterGlider.style.opacity = '1';
}

function hideSortMenu() {
  sortMenu.hidden = true;
  sortTrigger.setAttribute('aria-expanded', 'false');
}

function openSortMenu() {
  if (!sortMenu.hidden) {
    hideSortMenu();
    return;
  }
  hideRowMenu();
  sortMenu.hidden = false;
  sortTrigger.setAttribute('aria-expanded', 'true');
  const rect = sortTrigger.getBoundingClientRect();
  const menuW = sortMenu.offsetWidth || 164;
  const left = Math.max(10, Math.min(window.innerWidth - menuW - 10, rect.right - menuW));
  sortMenu.style.left = `${left}px`;
  sortMenu.style.top = `${rect.bottom + 8}px`;
}

function applySortMode(mode) {
  sortMode = mode;
  localStorage.setItem(SORT_KEY, mode);
  sortLabel.textContent = SORT_LABELS[mode] || '最新';
  for (const item of sortItems) {
    item.classList.toggle('active', item.dataset.sort === mode);
  }
  renderFiles();
}

function updateThemeColorMeta(mode) {
  if (!themeColorMeta) return;
  const dark = mode === 'dark'
    || (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  themeColorMeta.setAttribute('content', dark ? '#05070E' : '#F6F8FC');
}

function applyThemeMode(mode, persist = true) {
  const valid = ['light', 'dark', 'system'].includes(mode) ? mode : 'light';
  document.documentElement.dataset.theme = valid;
  if (persist) localStorage.setItem(THEME_KEY, valid);
  for (const item of themeMenuItems) {
    item.classList.toggle('active', item.dataset.themeChoice === valid);
  }
  const labels = { light: '当前：亮色', dark: '当前：深色', system: '当前：跟随系统' };
  themeToggleBtn.title = `${labels[valid]}（点击切换）`;
  updateThemeColorMeta(valid);
}

function initTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  applyThemeMode(['light', 'dark', 'system'].includes(saved) ? saved : 'light', false);
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (document.documentElement.dataset.theme === 'system') updateThemeColorMeta('system');
  });
}

function hideThemeMenu() {
  themeMenu.hidden = true;
  themeToggleBtn.setAttribute('aria-expanded', 'false');
}

function openThemeMenu() {
  if (!themeMenu.hidden) {
    hideThemeMenu();
    return;
  }
  hideRowMenu();
  hideSortMenu();
  themeMenu.hidden = false;
  themeToggleBtn.setAttribute('aria-expanded', 'true');
  const rect = themeToggleBtn.getBoundingClientRect();
  const menuW = themeMenu.offsetWidth || 164;
  const left = Math.max(10, Math.min(window.innerWidth - menuW - 10, rect.right - menuW));
  themeMenu.style.left = `${left}px`;
  themeMenu.style.top = `${rect.bottom + 8}px`;
}

themeToggleBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  openThemeMenu();
});

themeMenu.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-theme-choice]');
  if (!btn) return;
  hideThemeMenu();
  applyThemeMode(btn.dataset.themeChoice, true);
});

// Cursor-tracking specular light on the hero dropzone
uploadForm.addEventListener('pointermove', (e) => {
  const rect = uploadForm.getBoundingClientRect();
  uploadForm.style.setProperty('--mx', `${e.clientX - rect.left}px`);
  uploadForm.style.setProperty('--my', `${e.clientY - rect.top}px`);
});

for (const tab of filterTabs) {
  tab.addEventListener('click', () => {
    activeFilter = tab.dataset.filter;
    for (const item of filterTabs) {
      const active = item === tab;
      item.classList.toggle('active', active);
      item.setAttribute('aria-pressed', String(active));
    }
    positionFilterGlider();
    renderFiles();
  });
}

window.addEventListener('resize', positionFilterGlider);

sortTrigger.addEventListener('click', (e) => {
  e.stopPropagation();
  openSortMenu();
});
sortMenu.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-sort]');
  if (!btn) return;
  hideSortMenu();
  applySortMode(btn.dataset.sort);
});

function setViewMode(mode, persist = true) {
  viewMode = mode;
  if (persist) localStorage.setItem(VIEW_KEY, mode);
  viewListBtn.classList.toggle('active', mode === 'list');
  viewListBtn.setAttribute('aria-pressed', String(mode === 'list'));
  viewGridBtn.classList.toggle('active', mode === 'grid');
  viewGridBtn.setAttribute('aria-pressed', String(mode === 'grid'));
  renderFiles();
}
viewListBtn.addEventListener('click', () => setViewMode('list', true));
viewGridBtn.addEventListener('click', () => setViewMode('grid', true));

// Batch bar
batchDownloadBtn.addEventListener('click', batchDownloadSelected);
batchSelectAllBtn.addEventListener('click', () => {
  const visible = getVisibleFiles();
  const allSelected = visible.length > 0 && visible.every((f) => selectedIds.has(f.id));
  if (allSelected) {
    for (const f of visible) selectedIds.delete(f.id);
  } else {
    for (const f of visible) selectedIds.add(f.id);
  }
  renderFiles();
});
batchDeleteBtn.addEventListener('click', batchDeleteSelected);
batchCancelBtn.addEventListener('click', () => {
  selectedIds.clear();
  renderFiles();
});

// Row menu
rowMenu.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-menu]');
  if (!btn || !menuTargetFile) return;
  const target = menuTargetFile;
  hideRowMenu();
  const action = btn.dataset.menu;
  if (action === 'share') openShareDialog(target);
  else if (action === 'rename') openRenameDialog(target);
  else if (action === 'delete') deleteFile(target);
});
document.addEventListener('click', (e) => {
  if (!rowMenu.hidden && !rowMenu.contains(e.target)) hideRowMenu();
  if (!sortMenu.hidden && !sortMenu.contains(e.target) && !sortTrigger.contains(e.target)) hideSortMenu();
  if (!themeMenu.hidden && !themeMenu.contains(e.target) && !themeToggleBtn.contains(e.target)) hideThemeMenu();
});
window.addEventListener('scroll', () => {
  hideRowMenu();
  hideSortMenu();
  hideThemeMenu();
}, true);

// Preview modal buttons
previewCopyBtn.addEventListener('click', async () => {
  if (currentPreviewText === null) return;
  const ok = await copyText(currentPreviewText);
  showToast(ok ? '内容已复制' : '复制失败');
});
previewShareBtn.addEventListener('click', () => {
  if (currentPreviewFile) quickShareFile(currentPreviewFile);
});
previewDownloadBtn.addEventListener('click', () => {
  if (currentPreviewFile) downloadFile(currentPreviewFile);
});
document.querySelector('#preview-close').addEventListener('click', () => previewDialog.close());
previewDialog.addEventListener('close', () => {
  revokePreviewUrl();
  previewBody.replaceChildren();
  currentPreviewFile = null;
});

// Quick share modal
quickShareCopyBtn.addEventListener('click', async () => {
  const ok = await copyText(quickShareUrl.value, quickShareUrl);
  showToast(ok ? '分享链接已复制' : '请手动复制');
});
quickShareManageBtn.addEventListener('click', () => {
  const target = currentQuickShareFile;
  quickShareDialog.close();
  if (target) openShareDialog(target);
});
document.querySelector('#quick-share-close').addEventListener('click', () => quickShareDialog.close());

// Share management modal
for (const chip of sharePresetChips) {
  chip.addEventListener('click', () => {
    shareExpiresHours.value = chip.dataset.hours;
    syncPresetChips(chip.dataset.hours);
  });
}
shareExpiresHours.addEventListener('input', () => syncPresetChips(shareExpiresHours.value));

shareForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!currentShareFile) return;
  shareError.hidden = true;
  shareCreateBtn.disabled = true;
  const maxDownloads = shareMaxDownloads.value.trim() === '' ? null : Number(shareMaxDownloads.value);
  try {
    const res = await api(`/api/files/${encodeURIComponent(currentShareFile.id)}/share`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ expiresInHours: Number(shareExpiresHours.value), maxDownloads })
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error || '创建失败');
    shareResultUrl.value = body.share.fullUrl;
    shareResultQr.replaceChildren(createQrSvg(body.share.fullUrl, { sizePx: 112 }));
    shareResult.hidden = false;
    const copied = await copyText(body.share.fullUrl);
    showToast(copied ? '分享链接已生成并复制' : '分享链接已生成');
    await Promise.all([loadShares(), loadFiles({ silent: true })]);
  } catch (err) {
    if (err.message !== 'Unauthorized') {
      shareError.textContent = err.message;
      shareError.hidden = false;
    }
  } finally {
    shareCreateBtn.disabled = false;
  }
});
document.querySelector('#share-result-copy').addEventListener('click', async () => {
  const ok = await copyText(shareResultUrl.value, shareResultUrl);
  showToast(ok ? '链接已复制' : '请手动复制');
});
document.querySelector('#share-refresh').addEventListener('click', loadShares);
document.querySelector('#share-close').addEventListener('click', () => shareDialog.close());

// Rename modal
renameForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!currentRenameFile) return;
  const nextName = renameInput.value.trim();
  if (!nextName) return;
  renameError.hidden = true;
  renameSubmitBtn.disabled = true;
  try {
    const res = await api(`/api/files/${encodeURIComponent(currentRenameFile.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ originalName: nextName })
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error || '重命名失败');
    renameDialog.close();
    showToast('已重命名');
    await loadFiles({ silent: true });
  } catch (err) {
    if (err.message !== 'Unauthorized') {
      renameError.textContent = err.message;
      renameError.hidden = false;
    }
  } finally {
    renameSubmitBtn.disabled = false;
  }
});
document.querySelector('#rename-close').addEventListener('click', () => renameDialog.close());
document.querySelector('#rename-cancel').addEventListener('click', () => renameDialog.close());

// Storage & cleanup modal
storageTrigger.addEventListener('click', openCleanupDialog);
document.querySelector('#cleanup-close').addEventListener('click', () => cleanupDialog.close());
document.querySelector('#cleanup-cancel').addEventListener('click', () => cleanupDialog.close());
cleanupDays.addEventListener('input', () => {
  cleanupExecuteBtn.disabled = true;
  cleanupStatus.hidden = true;
});
cleanupPreviewBtn.addEventListener('click', async () => {
  const days = Number(cleanupDays.value);
  if (!Number.isFinite(days) || days < 1) return;
  cleanupPreviewBtn.disabled = true;
  try {
    const res = await api('/api/admin/cleanup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ olderThanDays: days, dryRun: true })
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error || '检查失败');
    cleanupStatus.hidden = false;
    cleanupStatus.textContent = body.matched === 0
      ? `没有超过 ${days} 天的旧文件。`
      : `找到 ${body.matched} 个超过 ${days} 天的文件，点击「确认清理」即可释放空间。`;
    cleanupExecuteBtn.disabled = body.matched === 0;
  } catch (err) {
    if (err.message !== 'Unauthorized') showToast(err.message);
  } finally {
    cleanupPreviewBtn.disabled = false;
  }
});
cleanupExecuteBtn.addEventListener('click', async () => {
  const days = Number(cleanupDays.value);
  if (!window.confirm(`确认清理所有超过 ${days} 天的文件？`)) return;
  cleanupExecuteBtn.disabled = true;
  try {
    const res = await api('/api/admin/cleanup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ olderThanDays: days, dryRun: false })
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error || '清理失败');
    cleanupDialog.close();
    showToast(`已清理 ${body.deleted} 个文件`);
    await loadFiles({ silent: true });
  } catch (err) {
    if (err.message !== 'Unauthorized') showToast(err.message);
  }
});

// Close dialogs on backdrop click
for (const dialog of [previewDialog, quickShareDialog, shareDialog, renameDialog, cleanupDialog]) {
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
}

// Topbar & Auth buttons
document.querySelector('#refresh-button').addEventListener('click', () => loadFiles());
document.querySelector('#logout-button').addEventListener('click', () => {
  if (signInMode === 'sso') {
    if (window.confirm('退出将同时退出所有 dkz12345 网站的统一账号，确定退出吗？')) {
      void authClient?.signOut(`${location.origin}/`);
    }
    return;
  }
  localStorage.removeItem(TOKEN_KEY);
  currentFiles = [];
  selectedIds.clear();
  showTokenLogin();
});

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const token = tokenInput.value.trim();
  if (!token) return;
  localStorage.setItem(TOKEN_KEY, token);
  loginError.hidden = true;
  await loadFiles();
  tokenInput.value = '';
});

ssoPrimary.addEventListener('click', () => {
  const state = ssoPrimary.dataset.state;
  if (state === 'signed-out') authClient?.signIn(location.href);
  else if (state === 'reauth') authClient?.reauth(location.href);
  else if (state === 'not-owner') void authClient?.signOut(location.href);
  else location.reload();
});
ssoSecondary.addEventListener('click', () => authClient?.signIn(location.href));

// ============================================================================
// Boot Sequence
// ============================================================================
initTheme();
applySortMode(sortMode);
setViewMode(viewMode, false);
showBoot();

const configOk = await loadConfig();
if (!configOk) {
  showSsoGate('offline');
} else if (signInMode === 'sso') {
  try {
    authClient = await bootDkzAuth({ authUrl });
    if (authClient.signedIn) await loadFiles();
    else showSsoGate('signed-out');
  } catch {
    showSsoGate('offline');
  }
} else if (getToken()) {
  await loadFiles();
} else {
  showTokenLogin();
}
