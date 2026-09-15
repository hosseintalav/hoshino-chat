// اطلاعات پایه Xkiro
const API_CONFIG = {
  baseUrl: "https://api.xkiro.com/v1",
  apiKey: "sk-xt-338ec3a39f1b0e9dcc83fb52e011a92dc0f5f6641f87dd2f",
  model: "deepseek/deepseek-v4.1-flash:free"
};

// اگر کلادفلر ورکر ساختید، آدرس آن را اینجا بگذارید. در غیر این صورت از پراکسی معکوس جایگزین استفاده می‌شود.
const CF_WORKER_URL = "https://round-forest-a0e1.hosdrid.workers.dev/"; 

// زبان‌های برنامه
const I18N = {
  fa: {
    welcome: "چطور میتوانم به شما کمک کنم؟",
    placeholder: "سوالی بپرسید..",
    history: "تاریخچه گفتگوها",
    newChat: "گفتگوی جدید",
    settings: "تنظیمات",
    theme: "پوسته (تم):",
    dark: "تیره",
    light: "روشن",
    lang: "زبان برنامه:",
    creator: "ارتباط با سازنده",
    copyMsg: "کپی پیام",
    copied: "کپی شد!",
    copyCode: "کپی کد",
    untitled: "گفتگوی جدید",
    today: "امروز",
    yesterday: "دیروز",
    last7days: "۷ روز گذشته",
    older: "قدیمی‌تر",
    thinking: "در حال فکر کردن",
    renameTitle: "تغییر نام گفتگو",
    deleteTitle: "آیا از حذف این گفتگو مطمئن هستید؟"
  },
  ar: {
    welcome: "كيف يمكنني مساعدتك اليوم؟",
    placeholder: "اطرح سؤالاً..",
    history: "سجل المحادثات",
    newChat: "محادثة جديدة",
    settings: "الإعدادات",
    theme: "المظهر:",
    dark: "داكن",
    light: "فاتح",
    lang: "لغة التطبيق:",
    creator: "تواصل مع المطور",
    copyMsg: "نسخ الرسالة",
    copied: "تم النسخ!",
    copyCode: "نسخ الكود",
    untitled: "محادثة جديدة",
    today: "اليوم",
    yesterday: "أمس",
    last7days: "آخر 7 أيام",
    older: "أقدم",
    thinking: "جاري التفكير",
    renameTitle: "تعديل اسم المحادثة",
    deleteTitle: "هل أنت متأكد من حذف هذه المحادثة؟"
  }
};

let currentLang = localStorage.getItem('app_lang') || 'fa';
if (currentLang !== 'fa' && currentLang !== 'ar') currentLang = 'fa';

let currentTheme = localStorage.getItem('app_theme') || 'dark';
let chats = JSON.parse(localStorage.getItem('saved_chats_v4') || '[]');
let currentChatId = null;
let abortController = null;
let isGenerating = false;
let attachedFiles = [];
let pendingChatIdForAction = null;

// المان‌ها
const welcomeBox = document.getElementById('welcomeBox');
const welcomeTitle = document.getElementById('welcomeTitle');
const messagesList = document.getElementById('messagesList');
const userInput = document.getElementById('userInput');
const sendActionBtn = document.getElementById('sendActionBtn');
const sendIcon = document.getElementById('sendIcon');
const stopIcon = document.getElementById('stopIcon');
const attachBtn = document.getElementById('attachBtn');
const fileInput = document.getElementById('fileInput');
const previewTray = document.getElementById('previewTray');
const newChatTopBtn = document.getElementById('newChatTopBtn');
const menuBtn = document.getElementById('menuBtn');
const sidebarOverlay = document.getElementById('sidebarOverlay');
const sidebarDrawer = document.getElementById('sidebarDrawer');
const sidebarCloseBtn = document.getElementById('sidebarCloseBtn');
const chatsList = document.getElementById('chatsList');
const sidebarNewChatBtn = document.getElementById('sidebarNewChatBtn');
const openSettingsBtn = document.getElementById('openSettingsBtn');
const settingsModalOverlay = document.getElementById('settingsModalOverlay');
const modalCloseBtn = document.getElementById('modalCloseBtn');
const darkThemeBtn = document.getElementById('darkThemeBtn');
const lightThemeBtn = document.getElementById('lightThemeBtn');
const langTrigger = document.getElementById('langTrigger');
const langMenu = document.getElementById('langMenu');
const currentLangText = document.getElementById('currentLangText');

// مودال‌ها
const renameModalOverlay = document.getElementById('renameModalOverlay');
const renameInput = document.getElementById('renameInput');
const cancelRenameBtn = document.getElementById('cancelRenameBtn');
const confirmRenameBtn = document.getElementById('confirmRenameBtn');

const deleteModalOverlay = document.getElementById('deleteModalOverlay');
const cancelDeleteBtn = document.getElementById('cancelDeleteBtn');
const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');

// مقداردهی اولیه تم و زبان
applyTheme(currentTheme);
applyLanguage(currentLang);

// در هر بار لود سایت، همیشه صفحه پیش‌فرض پیام خوش‌آمدگویی نمایش داده می‌شود
createNewChat();

// بستن پاپ‌آپ‌ها با کلیک خارج
document.addEventListener('click', (e) => {
  if (!e.target.closest('.user-message-row')) {
    document.querySelectorAll('.user-copy-action.visible').forEach(el => {
      el.classList.remove('visible');
    });
  }
  if (!e.target.closest('.custom-select-wrapper')) {
    langMenu.classList.remove('active');
  }
});

// اینپوت با اسکرول خودکار
userInput.addEventListener('input', () => {
  userInput.style.height = 'auto';
  userInput.style.height = Math.min(userInput.scrollHeight, 130) + 'px';
});

userInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') return;
});

sendActionBtn.addEventListener('click', () => {
  if (isGenerating) {
    stopGeneration();
  } else {
    sendMessage();
  }
});

newChatTopBtn.addEventListener('click', () => createNewChat());
sidebarNewChatBtn.addEventListener('click', () => {
  createNewChat();
  toggleSidebar(false);
});

// پیوست فایل
attachBtn.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', (e) => {
  const files = Array.from(e.target.files);
  files.forEach(file => {
    const isImage = file.type.startsWith('image/');
    const fileObj = {
      name: file.name,
      size: file.size,
      isImage: isImage,
      dataUrl: null
    };

    if (isImage) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        fileObj.dataUrl = ev.target.result;
        renderPreviewTray();
      };
      reader.readAsDataURL(file);
    }
    attachedFiles.push(fileObj);
  });
  renderPreviewTray();
  fileInput.value = '';
});

function renderPreviewTray() {
  if (attachedFiles.length === 0) {
    previewTray.classList.remove('active');
    previewTray.innerHTML = '';
    return;
  }
  previewTray.classList.add('active');
  previewTray.innerHTML = '';

  attachedFiles.forEach((file, index) => {
    const card = document.createElement('div');
    card.className = 'preview-card';

    if (file.isImage && file.dataUrl) {
      card.innerHTML = `<img src="${file.dataUrl}" alt="${file.name}" />`;
    } else {
      card.innerHTML = `
        <div class="preview-card-file">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"></path>
            <polyline points="13 2 13 9 20 9"></polyline>
          </svg>
          <span>${file.name}</span>
        </div>
      `;
    }

    const removeBtn = document.createElement('button');
    removeBtn.className = 'preview-remove-btn';
    removeBtn.innerHTML = '&times;';
    removeBtn.onclick = () => {
      attachedFiles.splice(index, 1);
      renderPreviewTray();
    };

    card.appendChild(removeBtn);
    previewTray.appendChild(card);
  });
}

// ارسال درخواست هوشمند با چند لایه فال‌بک ضد CORS
async function executeChatRequest(messages, stream, signal) {
  const directUrl = `${API_CONFIG.baseUrl}/chat/completions`;
  const body = JSON.stringify({
    model: API_CONFIG.model,
    messages: messages,
    stream: stream
  });

  const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${API_CONFIG.apiKey}`
  };

  // ۱. اگر آدرس ورکر کلادفلر وارد شده باشد، با بالاترین سرعت و بدون ارور ارسال می‌شود
  if (CF_WORKER_URL) {
    return await fetch(CF_WORKER_URL, { method: 'POST', headers, body, signal });
  }

  // ۲. تلاش مستقیم
  try {
    const directResp = await fetch(directUrl, { method: 'POST', headers, body, signal });
    if (directResp.ok) return directResp;
  } catch (err) {
    // در صورت بلاک شدن توسط CORS به پراکسی‌های بعدی سوئیچ می‌کند
  }

  // ۳. پروکسی‌های جایگزین معتبر بدون مسدودی هدر Auth
  const endpoints = [
    `https://cors-anywhere.azurewebsites.net/${directUrl}`,
    `https://api.allorigins.win/raw?url=${encodeURIComponent(directUrl)}`
  ];

  for (const ep of endpoints) {
    try {
      const resp = await fetch(ep, { method: 'POST', headers, body, signal });
      if (resp.status !== 403) return resp;
    } catch (e) {}
  }

  // در بدترین حالت، فراخوانی مستقیم به همراه نمایش خطای دقیق به کاربر
  return await fetch(directUrl, { method: 'POST', headers, body, signal });
}

// ارسال پیام
async function sendMessage() {
  const text = userInput.value.trim();
  const filesToSend = [...attachedFiles];

  if (!text && filesToSend.length === 0) return;
  if (isGenerating) return;

  userInput.value = '';
  userInput.style.height = 'auto';
  attachedFiles = [];
  renderPreviewTray();

  welcomeBox.classList.add('hidden');

  const userMsgNode = appendUserMessage(text, filesToSend);
  userMsgNode.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const chat = getCurrentChat();
  chat.messages.push({
    role: 'user',
    content: text,
    files: filesToSend,
    timestamp: Date.now()
  });
  chat.updatedAt = Date.now();
  saveChatsToStorage();
  renderChatsHistory();

  const { contentNode, rowNode } = createAssistantRow();

  setGeneratingState(true);
  abortController = new AbortController();

  const apiMessages = chat.messages.map(m => {
    let msg = m.content;
    if (m.files && m.files.length > 0) {
      msg += '\n[فایل‌های پیوست: ' + m.files.map(f => f.name).join(', ') + ']';
    }
    return { role: m.role, content: msg };
  });

  let fullAssistantText = "";

  try {
    let response = await executeChatRequest(apiMessages, false, abortController.signal);

    if (!response.ok) {
      const errText = await response.text();
      console.error("API Response Error:", response.status, errText);
      throw new Error(`خطای سرور (${response.status}): ${errText || 'پاسخی دریافت نشد'}`);
    }

    const jsonData = await response.json();
    fullAssistantText = jsonData.choices?.[0]?.message?.content || "";
    contentNode.innerHTML = "";
    renderMarkdownSafe(contentNode, fullAssistantText);

  } catch (err) {
    if (err.name !== 'AbortError') {
      console.error("Chat Error:", err);
      contentNode.innerHTML = `
        <div style="color:#ff6b6b; padding:10px; background:rgba(255,107,107,0.1); border-radius:10px;">
          <strong>خطا در برقراری ارتباط:</strong><br>
          ${escapeHtml(err.message)}<br>
          <small style="color:#aaa; display:block; margin-top:5px;">در صورت ماندگاری خطای CORS، طبق راهنما ورکر رایگان کلادفلر را در script.js وارد کنید.</small>
        </div>
      `;
    }
  } finally {
    setGeneratingState(false);

    if (fullAssistantText) {
      renderMarkdownSafe(contentNode, fullAssistantText, true);
      chat.messages.push({ role: 'assistant', content: fullAssistantText, timestamp: Date.now() });
      chat.updatedAt = Date.now();
      saveChatsToStorage();

      appendAssistantDividerAndCopy(rowNode, fullAssistantText);

      if (chat.messages.length === 2 && (!chat.title || chat.title === I18N[currentLang].untitled)) {
        generateSmartChatTitle(chat, text);
      }
    }
  }
}

function stopGeneration() {
  if (abortController) {
    abortController.abort();
  }
  setGeneratingState(false);
}

function setGeneratingState(generating) {
  isGenerating = generating;
  if (generating) {
    sendIcon.style.display = 'none';
    stopIcon.style.display = 'block';
  } else {
    sendIcon.style.display = 'block';
    stopIcon.style.display = 'none';
  }
}

// ساخت حباب پیام کاربر با قابلیت نگه‌داشتن ۱ ثانیه‌ای دست یا برداشتن دست
function appendUserMessage(text, files) {
  const row = document.createElement('div');
  row.className = 'user-message-row';

  const bubble = document.createElement('div');
  bubble.className = 'user-bubble';
  
  // جلوگیری از باز شدن منوهای مزاحم مرورگر در موبایل
  bubble.style.userSelect = 'none';
  bubble.style.webkitUserSelect = 'none';
  bubble.style.webkitTouchCallout = 'none';

  if (files && files.length > 0) {
    const grid = document.createElement('div');
    grid.className = 'user-attachments-grid';
    files.forEach(f => {
      if (f.isImage && f.dataUrl) {
        const img = document.createElement('img');
        img.src = f.dataUrl;
        img.className = 'user-attachment-img';
        grid.appendChild(img);
      } else {
        const fileBadge = document.createElement('div');
        fileBadge.className = 'user-attachment-file';
        fileBadge.innerHTML = `📎 <span>${f.name}</span>`;
        grid.appendChild(fileBadge);
      }
    });
    bubble.appendChild(grid);
  }

  if (text) {
    const textSpan = document.createElement('div');
    textSpan.textContent = text;
    bubble.appendChild(textSpan);
  }

  const copyAction = document.createElement('div');
  copyAction.className = 'user-copy-action';
  copyAction.innerHTML = `
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
      <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
    </svg>
    <span class="copy-lbl">${I18N[currentLang].copyMsg}</span>
  `;

  function showCopyBtn() {
    document.querySelectorAll('.user-copy-action.visible').forEach(el => {
      if (el !== copyAction) el.classList.remove('visible');
    });
    copyAction.classList.add('visible');
  }

  function toggleCopyBtn() {
    document.querySelectorAll('.user-copy-action.visible').forEach(el => {
      if (el !== copyAction) el.classList.remove('visible');
    });
    copyAction.classList.toggle('visible');
  }

  let pressTimer = null;
  let hasTriggeredHold = false;
  let startX = 0, startY = 0;

  bubble.addEventListener('touchstart', (e) => {
    hasTriggeredHold = false;
    if (e.touches && e.touches[0]) {
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
    }

    // دقیقاً بعد از ۱ ثانیه بدون نیاز به برداشتن دست دکمه باز می‌شود
    pressTimer = setTimeout(() => {
      hasTriggeredHold = true;
      if (navigator.vibrate) {
        try { navigator.vibrate(45); } catch (_) {}
      }
      showCopyBtn();
    }, 1000);
  }, { passive: true });

  bubble.addEventListener('touchmove', (e) => {
    if (pressTimer && e.touches && e.touches[0]) {
      const diffX = Math.abs(e.touches[0].clientX - startX);
      const diffY = Math.abs(e.touches[0].clientY - startY);
      if (diffX > 12 || diffY > 12) {
        clearTimeout(pressTimer);
        pressTimer = null;
      }
    }
  }, { passive: true });

  bubble.addEventListener('touchend', () => {
    if (pressTimer) {
      clearTimeout(pressTimer);
      pressTimer = null;
    }
  });

  bubble.addEventListener('touchcancel', () => {
    if (pressTimer) {
      clearTimeout(pressTimer);
      pressTimer = null;
    }
  });

  // پشتیبانی در دسکتاپ با کلیک ماوس
  bubble.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    hasTriggeredHold = false;
    pressTimer = setTimeout(() => {
      hasTriggeredHold = true;
      showCopyBtn();
    }, 1000);
  });
  bubble.addEventListener('mouseup', () => {
    if (pressTimer) clearTimeout(pressTimer);
  });
  bubble.addEventListener('mouseleave', () => {
    if (pressTimer) clearTimeout(pressTimer);
  });

  bubble.addEventListener('contextmenu', (e) => {
    e.preventDefault();
  });

  // تپ عادی و رها کردن دست
  bubble.addEventListener('click', (e) => {
    e.stopPropagation();
    if (hasTriggeredHold) {
      hasTriggeredHold = false;
      return;
    }
    toggleCopyBtn();
  });

  copyAction.onclick = (e) => {
    e.stopPropagation();
    navigator.clipboard.writeText(text);
    const lbl = copyAction.querySelector('.copy-lbl');
    lbl.textContent = I18N[currentLang].copied;
    setTimeout(() => {
      copyAction.classList.remove('visible');
      lbl.textContent = I18N[currentLang].copyMsg;
    }, 1500);
  };

  row.appendChild(bubble);
  row.appendChild(copyAction);
  messagesList.appendChild(row);
  return row;
}

// ساخت ردیف پیام هوش مصنوعی
function createAssistantRow() {
  const rowNode = document.createElement('div');
  rowNode.className = 'assistant-message-row';

  const contentNode = document.createElement('div');
  contentNode.className = 'assistant-content';
  
  contentNode.innerHTML = `
    <div class="thinking-container">
      <span>${I18N[currentLang].thinking}</span>
      <div class="thinking-dots-anim">
        <span></span><span></span><span></span>
      </div>
    </div>
  `;

  rowNode.appendChild(contentNode);
  messagesList.appendChild(rowNode);

  return { contentNode, rowNode };
}

// دکمه کپی پاسخ در انتهای پیام
function appendAssistantDividerAndCopy(rowNode, fullText) {
  if (rowNode.querySelector('.assistant-divider')) return;

  const divider = document.createElement('div');
  divider.className = 'assistant-divider';

  const footer = document.createElement('div');
  footer.className = 'assistant-footer';

  const copyBtn = document.createElement('button');
  copyBtn.className = 'assistant-copy-btn';
  copyBtn.title = "کپی پاسخ";
  copyBtn.innerHTML = `
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
      <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
    </svg>
  `;

  copyBtn.onclick = () => {
    navigator.clipboard.writeText(fullText);
    copyBtn.innerHTML = `
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#4ade80" stroke-width="2.6">
        <polyline points="20 6 9 17 4 12"></polyline>
      </svg>
    `;
    setTimeout(() => {
      copyBtn.innerHTML = `
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
        </svg>
      `;
    }, 2000);
  };

  footer.appendChild(copyBtn);
  rowNode.appendChild(divider);
  rowNode.appendChild(footer);
}

// پارسر مارک‌داون
function renderMarkdownSafe(container, text, isFinal = false) {
  const segments = [];
  let remaining = text;

  while (remaining.length > 0) {
    const startIdx = remaining.indexOf('```');
    if (startIdx === -1) {
      segments.push({ type: 'text', content: remaining });
      break;
    }

    if (startIdx > 0) {
      segments.push({ type: 'text', content: remaining.slice(0, startIdx) });
    }

    const endIdx = remaining.indexOf('```', startIdx + 3);
    if (endIdx !== -1) {
      const rawBlock = remaining.slice(startIdx + 3, endIdx);
      const firstLineBreak = rawBlock.indexOf('\n');
      let lang = 'code';
      let code = rawBlock;
      if (firstLineBreak !== -1) {
        lang = rawBlock.slice(0, firstLineBreak).trim() || 'code';
        code = rawBlock.slice(firstLineBreak + 1);
      }
      segments.push({ type: 'code', lang, code });
      remaining = remaining.slice(endIdx + 3);
    } else {
      const rawBlock = remaining.slice(startIdx + 3);
      const firstLineBreak = rawBlock.indexOf('\n');
      let lang = 'code';
      let code = rawBlock;
      if (firstLineBreak !== -1) {
        lang = rawBlock.slice(0, firstLineBreak).trim() || 'code';
        code = rawBlock.slice(firstLineBreak + 1);
      }
      segments.push({ type: 'code', lang, code });
      break;
    }
  }

  let finalHtml = '';
  segments.forEach(seg => {
    if (seg.type === 'code') {
      let codeHtml = escapeHtml(seg.code);
      if (window.hljs) {
        try {
          if (hljs.getLanguage(seg.lang)) {
            codeHtml = hljs.highlight(seg.code, { language: seg.lang }).value;
          } else {
            codeHtml = hljs.highlightAuto(seg.code).value;
          }
        } catch (e) {}
      }

      finalHtml += `
        <div class="code-block-wrapper">
          <div class="code-block-header">
            <span>${seg.lang}</span>
            <button class="code-copy-btn" onclick="copySnippetText(this)">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
              </svg>
              <span>${I18N[currentLang].copyCode}</span>
            </button>
          </div>
          <pre><code>${codeHtml}</code></pre>
        </div>
      `;
    } else {
      finalHtml += parseFormattedText(seg.content, !isFinal);
    }
  });

  container.innerHTML = finalHtml;
}

function parseFormattedText(text, applyFade) {
  const lines = text.split('\n');
  let out = '';
  let inUl = false;
  let inOl = false;

  lines.forEach(line => {
    const trimmed = line.trim();

    if (/^####\s+(.*)/.test(trimmed)) {
      closeLists();
      out += `<h4>${parseInlineFormatting(trimmed.replace(/^####\s+/, ''))}</h4>`;
      return;
    }
    if (/^###\s+(.*)/.test(trimmed)) {
      closeLists();
      out += `<h3>${parseInlineFormatting(trimmed.replace(/^###\s+/, ''))}</h3>`;
      return;
    }
    if (/^##\s+(.*)/.test(trimmed)) {
      closeLists();
      out += `<h2>${parseInlineFormatting(trimmed.replace(/^##\s+/, ''))}</h2>`;
      return;
    }
    if (/^#\s+(.*)/.test(trimmed)) {
      closeLists();
      out += `<h1>${parseInlineFormatting(trimmed.replace(/^#\s+/, ''))}</h1>`;
      return;
    }

    if (/^>\s+(.*)/.test(trimmed)) {
      closeLists();
      out += `<blockquote>${parseInlineFormatting(trimmed.replace(/^>\s+/, ''))}</blockquote>`;
      return;
    }

    if (/^[-*•]\s+(.*)/.test(trimmed)) {
      if (!inUl) { closeLists(); out += '<ul>'; inUl = true; }
      out += `<li>${parseInlineFormatting(trimmed.replace(/^[-*•]\s+/, ''))}</li>`;
      return;
    }

    if (/^(\d+)\.\s+(.*)/.test(trimmed)) {
      if (!inOl) { closeLists(); out += '<ol>'; inOl = true; }
      out += `<li>${parseInlineFormatting(trimmed.replace(/^\d+\.\s+/, ''))}</li>`;
      return;
    }

    closeLists();
    if (trimmed === '') {
      out += '<br>';
    } else {
      const content = parseInlineFormatting(trimmed);
      if (applyFade) {
        out += `<p class="stream-word-fade">${content}</p>`;
      } else {
        out += `<p>${content}</p>`;
      }
    }
  });

  function closeLists() {
    if (inUl) { out += '</ul>'; inUl = false; }
    if (inOl) { out += '</ol>'; inOl = false; }
  }
  closeLists();

  return out;
}

function parseInlineFormatting(str) {
  str = str.replace(/`([^`]+)`/g, '<code>$1</code>');
  str = str.replace(/\[([^\]]+)\]\((https?:\/\/[^\)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  str = str.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  str = str.replace(/__([^_]+)__/g, '<strong>$1</strong>');
  str = str.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  return str;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

window.copySnippetText = function(btn) {
  const pre = btn.closest('.code-block-wrapper').querySelector('pre code');
  if (!pre) return;
  navigator.clipboard.writeText(pre.innerText);

  const span = btn.querySelector('span');
  const original = span.textContent;
  span.textContent = I18N[currentLang].copied;
  btn.style.color = '#4ade80';
  setTimeout(() => {
    span.textContent = original;
    btn.style.color = '';
  }, 2000);
};

// تولید نام خودکار
async function generateSmartChatTitle(chat, userPrompt) {
  try {
    const response = await executeChatRequest([
      { role: "system", content: "برای متن ورودی یک عنوان کوتاه (۲ تا ۳ کلمه) بساز بدون علامت اضافی." },
      { role: "user", content: userPrompt }
    ], false, null);

    const data = await response.json();
    const title = data.choices?.[0]?.message?.content?.trim();
    if (title) {
      chat.title = title.replace(/["'«»]/g, '');
      saveChatsToStorage();
      renderChatsHistory();
    }
  } catch (e) {}
}

// ساخت چت جدید
function createNewChat() {
  if (isGenerating) stopGeneration();

  const existingEmpty = chats.find(c => (!c.messages || c.messages.length === 0));
  if (existingEmpty) {
    currentChatId = existingEmpty.id;
    displayChat(existingEmpty);
    renderChatsHistory();
    return;
  }

  const newId = 'chat_' + Date.now();
  const newChatObj = {
    id: newId,
    title: I18N[currentLang].untitled,
    messages: [],
    createdAt: Date.now(),
    updatedAt: Date.now()
  };

  chats.unshift(newChatObj);
  currentChatId = newId;
  saveChatsToStorage();
  renderChatsHistory();
  displayChat(newChatObj);
}

function loadChat(chatId) {
  if (isGenerating) stopGeneration();
  currentChatId = chatId;
  const chat = getCurrentChat();
  if (chat) {
    displayChat(chat);
    renderChatsHistory();
  }
}

function displayChat(chat) {
  messagesList.innerHTML = '';
  if (!chat.messages || chat.messages.length === 0) {
    welcomeBox.classList.remove('hidden');
  } else {
    welcomeBox.classList.add('hidden');
    chat.messages.forEach(msg => {
      if (msg.role === 'user') {
        appendUserMessage(msg.content, msg.files);
      } else {
        const { contentNode, rowNode } = createAssistantRow();
        renderMarkdownSafe(contentNode, msg.content, true);
        appendAssistantDividerAndCopy(rowNode, msg.content);
      }
    });
  }
}

function getCurrentChat() {
  return chats.find(c => c.id === currentChatId) || chats[0];
}

function saveChatsToStorage() {
  localStorage.setItem('saved_chats_v4', JSON.stringify(chats));
}

function renderChatsHistory() {
  chatsList.innerHTML = '';

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 86400000;
  const startOf7Days = startOfToday - (6 * 86400000);

  const groups = {
    today: [],
    yesterday: [],
    last7days: [],
    older: []
  };

  chats.forEach(chat => {
    const time = chat.updatedAt || chat.createdAt || 0;
    if (time >= startOfToday) {
      groups.today.push(chat);
    } else if (time >= startOfYesterday) {
      groups.yesterday.push(chat);
    } else if (time >= startOf7Days) {
      groups.last7days.push(chat);
    } else {
      groups.older.push(chat);
    }
  });

  const t = I18N[currentLang];
  const groupKeys = [
    { key: 'today', label: t.today },
    { key: 'yesterday', label: t.yesterday },
    { key: 'last7days', label: t.last7days },
    { key: 'older', label: t.older }
  ];

  groupKeys.forEach(grp => {
    const list = groups[grp.key];
    if (list && list.length > 0) {
      const groupTitle = document.createElement('div');
      groupTitle.className = 'history-group-title';
      groupTitle.textContent = grp.label;
      chatsList.appendChild(groupTitle);

      list.forEach(chat => {
        const item = document.createElement('div');
        item.className = `chat-item ${chat.id === currentChatId ? 'active' : ''}`;

        const name = document.createElement('span');
        name.className = 'chat-item-name';
        name.textContent = chat.title || t.untitled;

        item.onclick = () => {
          loadChat(chat.id);
          toggleSidebar(false);
        };

        const tools = document.createElement('div');
        tools.className = 'chat-item-tools';

        const editBtn = document.createElement('button');
        editBtn.className = 'chat-tool-btn';
        editBtn.title = "تغییر نام";
        editBtn.innerHTML = `
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
          </svg>
        `;
        editBtn.onclick = (e) => {
          e.stopPropagation();
          openRenameModal(chat);
        };

        const delBtn = document.createElement('button');
        delBtn.className = 'chat-tool-btn';
        delBtn.title = "حذف";
        delBtn.innerHTML = `
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="3 6 5 6 21 6"></polyline>
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
          </svg>
        `;
        delBtn.onclick = (e) => {
          e.stopPropagation();
          openDeleteModal(chat);
        };

        tools.appendChild(editBtn);
        tools.appendChild(delBtn);

        item.appendChild(name);
        item.appendChild(tools);
        chatsList.appendChild(item);
      });
    }
  });
}

// سایدبار و منوها
function toggleSidebar(open) {
  if (open) {
    sidebarOverlay.classList.add('active');
    sidebarDrawer.classList.add('active');
  } else {
    sidebarOverlay.classList.remove('active');
    sidebarDrawer.classList.remove('active');
  }
}
menuBtn.addEventListener('click', () => toggleSidebar(true));
sidebarOverlay.addEventListener('click', () => toggleSidebar(false));
sidebarCloseBtn.addEventListener('click', () => toggleSidebar(false));

function toggleSettingsModal(open) {
  if (open) {
    settingsModalOverlay.classList.add('active');
  } else {
    settingsModalOverlay.classList.remove('active');
  }
}
openSettingsBtn.addEventListener('click', () => {
  toggleSidebar(false);
  toggleSettingsModal(true);
});
modalCloseBtn.addEventListener('click', () => toggleSettingsModal(false));
settingsModalOverlay.addEventListener('click', (e) => {
  if (e.target === settingsModalOverlay) toggleSettingsModal(false);
});

function applyTheme(theme) {
  currentTheme = theme;
  localStorage.setItem('app_theme', theme);
  if (theme === 'light') {
    document.body.classList.add('light-theme');
    lightThemeBtn.classList.add('active');
    darkThemeBtn.classList.remove('active');
  } else {
    document.body.classList.remove('light-theme');
    darkThemeBtn.classList.add('active');
    lightThemeBtn.classList.remove('active');
  }
}
darkThemeBtn.addEventListener('click', () => applyTheme('dark'));
lightThemeBtn.addEventListener('click', () => applyTheme('light'));

langTrigger.addEventListener('click', (e) => {
  e.stopPropagation();
  langMenu.classList.toggle('active');
});

document.querySelectorAll('.custom-option').forEach(opt => {
  opt.addEventListener('click', () => {
    document.querySelectorAll('.custom-option').forEach(o => o.classList.remove('selected'));
    opt.classList.add('selected');
    const val = opt.getAttribute('data-value');
    applyLanguage(val);
    langMenu.classList.remove('active');
  });
});

function applyLanguage(lang) {
  currentLang = lang;
  localStorage.setItem('app_lang', lang);

  const labels = { fa: "فارسی", ar: "العربية" };
  currentLangText.textContent = labels[lang] || "فارسی";

  const t = I18N[lang];
  document.documentElement.lang = lang;
  document.documentElement.dir = 'rtl';

  welcomeTitle.textContent = t.welcome;
  userInput.placeholder = t.placeholder;
  document.getElementById('historyTitle').textContent = t.history;
  document.getElementById('newChatLabel').textContent = t.newChat;
  document.getElementById('settingsHeading').textContent = t.settings;
  document.getElementById('themeLabel').textContent = t.theme;
  darkThemeBtn.textContent = t.dark;
  lightThemeBtn.textContent = t.light;
  document.getElementById('langLabel').textContent = t.lang;
  document.getElementById('creatorLabel').textContent = t.creator;
  document.getElementById('renameTitle').textContent = t.renameTitle;
  document.getElementById('deleteTitle').textContent = t.deleteTitle;

  renderChatsHistory();
}

function openRenameModal(chat) {
  pendingChatIdForAction = chat.id;
  renameInput.value = chat.title || "";
  renameModalOverlay.classList.add('active');
  setTimeout(() => renameInput.focus(), 100);
}
cancelRenameBtn.onclick = () => renameModalOverlay.classList.remove('active');
confirmRenameBtn.onclick = () => {
  const val = renameInput.value.trim();
  if (val && pendingChatIdForAction) {
    const chat = chats.find(c => c.id === pendingChatIdForAction);
    if (chat) {
      chat.title = val;
      saveChatsToStorage();
      renderChatsHistory();
    }
  }
  renameModalOverlay.classList.remove('active');
};

function openDeleteModal(chat) {
  pendingChatIdForAction = chat.id;
  deleteModalOverlay.classList.add('active');
}
cancelDeleteBtn.onclick = () => deleteModalOverlay.classList.remove('active');
confirmDeleteBtn.onclick = () => {
  if (pendingChatIdForAction) {
    chats = chats.filter(c => c.id !== pendingChatIdForAction);
    saveChatsToStorage();
    if (chats.length === 0) {
      createNewChat();
    } else if (currentChatId === pendingChatIdForAction) {
      loadChat(chats[0].id);
    } else {
      renderChatsHistory();
    }
  }
  deleteModalOverlay.classList.remove('active');
};
