const API_URL = "https://apex-ai.1alif02191190.workers.dev";
const STORAGE_KEY = "apex_ai_conversations_v1";
const MODEL_STORAGE_KEY = "apex_ai_selected_model_v1";
const DEFAULT_MODEL = "MiniMaxAI/MiniMax-M2.7";
const modelSelect = document.getElementById("modelSelect");
const modelStatus = document.getElementById("modelStatus");
let availableModels = [];
const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;

const form = document.getElementById("chatForm");
const input = document.getElementById("messageInput");
const conversation = document.getElementById("conversation");
const sendBtn = document.getElementById("sendBtn");
const toast = document.getElementById("toast");
const fileInput = document.getElementById("fileInput");
const attachBtn = document.getElementById("attachBtn");
const sideDrawer = document.getElementById("sideDrawer");
const drawerBackdrop = document.getElementById("drawerBackdrop");
const accountBtn = document.getElementById("accountBtn");
const accountMenu = document.getElementById("accountMenu");
const settingsModal = document.getElementById("settingsModal");
const drawerHistory = document.getElementById("drawerHistory");

let selectedImage = null;
let isSending = false;
let conversations = loadConversations();
let activeConversationId = localStorage.getItem(STORAGE_KEY + "_active") || null;

function notify(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(notify.timer);
  notify.timer = setTimeout(() => toast.classList.remove("show"), 2800);
}

function loadConversations() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    const valid = parsed.filter(item => item && item.id && Array.isArray(item.messages) &&
      Number.isFinite(item.createdAt) && now - item.createdAt < THIRTY_DAYS);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(valid));
    return valid;
  } catch (error) {
    console.warn("Could not load local APEX AI history:", error);
    return [];
  }
}

function saveConversations() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
    if (activeConversationId) localStorage.setItem(STORAGE_KEY + "_active", activeConversationId);
    else localStorage.removeItem(STORAGE_KEY + "_active");
  } catch (error) {
    notify("فضای ذخیره‌سازی مرورگر پر شده است؛ ممکن است تاریخچه ذخیره نشود.");
    console.warn("Could not save APEX AI history:", error);
  }
}

function cleanExpiredConversations() {
  const before = conversations.length;
  const now = Date.now();
  conversations = conversations.filter(item => now - item.createdAt < THIRTY_DAYS);
  if (conversations.length !== before) saveConversations();
  if (activeConversationId && !conversations.some(item => item.id === activeConversationId)) {
    activeConversationId = null;
    saveConversations();
  }
}

function currentConversation() {
  return conversations.find(item => item.id === activeConversationId) || null;
}

function ensureConversation(firstMessage) {
  let item = currentConversation();
  if (!item) {
    item = {
      id: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2)),
      title: (firstMessage || "گفت‌وگوی جدید").slice(0, 52),
      createdAt: Date.now(),
      updatedAt: Date.now(),
      messages: []
    };
    conversations.push(item);
    activeConversationId = item.id;
  }
  return item;
}

function addMessage(text, role, persist = true) {
  const node = document.createElement("div");
  node.className = `message ${role}`;
  node.textContent = text;
  conversation.appendChild(node);
  conversation.scrollTop = conversation.scrollHeight;

  const item = currentConversation();
  if (item && persist) {
    item.messages.push({ role, text: String(text) });
    item.updatedAt = Date.now();
    saveConversations();
    renderHistory();
  }
  return node;
}

function renderMessages(item) {
  conversation.innerHTML = "";
  if (!item || !item.messages.length) {
    showWelcome();
    return;
  }
  item.messages.forEach(message => {
    const node = document.createElement("div");
    node.className = `message ${message.role === "user" ? "user" : "assistant"}`;
    node.textContent = message.text;
    conversation.appendChild(node);
  });
  conversation.scrollTop = conversation.scrollHeight;
}

function showWelcome() {
  conversation.innerHTML = '<div class="welcome" id="welcome"><div class="welcome-mark">A</div><h1>چطور می‌تونم کمکت کنم؟</h1><p>هر چیزی می‌خوای بپرس...</p></div>';
}

function openConversation(id) {
  const item = conversations.find(entry => entry.id === id);
  if (!item) return;
  activeConversationId = id;
  item.updatedAt = Date.now();
  saveConversations();
  renderMessages(item);
  closeDrawer();
  renderHistory();
}

function renderHistory() {
  drawerHistory.innerHTML = "";
  if (!conversations.length) {
    drawerHistory.innerHTML = '<p class="empty-history">هنوز گفت‌وگویی ذخیره نشده است.</p>';
    return;
  }
  conversations.slice().sort((a, b) => b.updatedAt - a.updatedAt).forEach(item => {
    const row = document.createElement("div");
    row.className = "history-row";
    const open = document.createElement("button");
    open.className = "history-entry";
    open.textContent = item.title || "گفت‌وگوی بدون عنوان";
    open.title = item.title || "گفت‌وگو";
    open.addEventListener("click", () => openConversation(item.id));
    const remove = document.createElement("button");
    remove.className = "history-delete";
    remove.type = "button";
    remove.textContent = "×";
    remove.title = "حذف گفتگو";
    remove.setAttribute("aria-label", "حذف گفتگو");
    remove.addEventListener("click", () => {
      conversations = conversations.filter(entry => entry.id !== item.id);
      if (activeConversationId === item.id) {
        activeConversationId = null;
        showWelcome();
      }
      saveConversations();
      renderHistory();
      notify("گفتگو حذف شد.");
    });
    row.append(open, remove);
    drawerHistory.appendChild(row);
  });
}

function resizeInput() {
  input.style.height = "auto";
  input.style.height = Math.min(input.scrollHeight, 140) + "px";
  sendBtn.style.display = (input.value.trim() || selectedImage) ? "grid" : "none";
}

function fileToDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("خواندن تصویر ناموفق بود."));
    reader.readAsDataURL(file);
  });
}

async function sendMessage() {
  const message = input.value.trim();
  if ((!message && !selectedImage) || isSending) return;
  if (selectedImage) {
    notify("مدل‌های فعلی Dahl فقط از پیام متنی پشتیبانی می‌کنند؛ لطفاً تصویر را حذف کن.");
    return;
  }
  if (!modelSelect.value) {
    notify("ابتدا یک مدل انتخاب کن.");
    return;
  }

  let imageData = null;
  const imageFile = selectedImage;
  if (imageFile) {
    try { imageData = await fileToDataURL(imageFile); }
    catch (error) { notify(error.message); return; }
  }

  const visibleUserText = message || (imageFile ? `تصویر ارسال شد: ${imageFile.name}` : "");
  ensureConversation(visibleUserText);
  const welcome = document.getElementById("welcome");
  if (welcome) welcome.remove();
  addMessage(visibleUserText, "user");

  input.value = "";
  selectedImage = null;
  fileInput.value = "";
  attachBtn.classList.remove("has-file");
  resizeInput();

  isSending = true;
  sendBtn.disabled = true;
  sendBtn.style.opacity = "0.55";
  const waiting = addMessage("در حال دریافت پاسخ از APEX AI…", "assistant");

  try {
    const payload = { message, model: modelSelect.value };
    const response = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.ok) {
      throw new Error(data.error || data.details || `خطای سرور (${response.status})`);
    }
    waiting.textContent = data.reply || "پاسخی دریافت نشد.";
  } catch (error) {
    waiting.textContent = "اتصال به APEX AI ناموفق بود: " +
      (error.message || "خطای ناشناخته") +
      "\nلطفاً اتصال اینترنت و تنظیمات Worker را بررسی کن.";
  } finally {
    const item = currentConversation();
    if (item) {
      const lastMessage = item.messages[item.messages.length - 1];
      if (lastMessage && lastMessage.role === "assistant") lastMessage.text = waiting.textContent;
      item.updatedAt = Date.now();
      saveConversations();
      renderHistory();
    }
    isSending = false;
    sendBtn.disabled = false;
    sendBtn.style.opacity = "1";
    conversation.scrollTop = conversation.scrollHeight;
  }
}

function openDrawer() {
  document.body.classList.add("drawer-open");
  sideDrawer.setAttribute("aria-hidden", "false");
  document.getElementById("menuBtn").setAttribute("aria-expanded", "true");
}
function closeDrawer() {
  document.body.classList.remove("drawer-open");
  sideDrawer.setAttribute("aria-hidden", "true");
  document.getElementById("menuBtn").setAttribute("aria-expanded", "false");
}
const SETTINGS_KEY = "apex_ai_settings_v1";
const defaultSettings = { theme: "dark", enterSend: true, fontSize: "15" };
function readSettings() {
  try { return { ...defaultSettings, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}") }; }
  catch { return { ...defaultSettings }; }
}
let appSettings = readSettings();
function saveSettings() {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(appSettings)); }
  catch { notify("ذخیره تنظیمات در مرورگر ممکن نشد."); }
}
function applySettings() {
  document.body.classList.toggle("theme-midnight", appSettings.theme === "midnight");
  document.documentElement.style.setProperty("--message-font-size", `${appSettings.fontSize}px`);
  input.dataset.enterSend = String(!!appSettings.enterSend);
  document.getElementById("themeSelect").value = appSettings.theme;
  document.getElementById("fontSizeSelect").value = appSettings.fontSize;
  document.getElementById("enterSend").checked = !!appSettings.enterSend;
}
function openSettings() {
  accountMenu.hidden = true;
  accountBtn.setAttribute("aria-expanded", "false");
  applySettings();
  closeDrawer();
  settingsModal.classList.add("open");
  settingsModal.setAttribute("aria-hidden", "false");
}
function closeSettings() {
  settingsModal.classList.remove("open");
  settingsModal.setAttribute("aria-hidden", "true");
}

input.addEventListener("input", resizeInput);
form.addEventListener("submit", event => { event.preventDefault(); sendMessage(); });
attachBtn.addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", () => {
  const file = fileInput.files && fileInput.files[0];
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    notify("فعلاً فقط می‌توانی تصویر ارسال کنی.");
    fileInput.value = "";
    return;
  }
  selectedImage = file;
  attachBtn.classList.add("has-file");
  notify("تصویر انتخاب شد: " + file.name);
  resizeInput();
});

document.getElementById("upgradeBtn").addEventListener("click", () => notify("بخش اشتراک هنوز فعال نشده است."));
document.getElementById("menuBtn").addEventListener("click", openDrawer);
document.getElementById("closeMenuBtn").addEventListener("click", closeDrawer);
drawerBackdrop.addEventListener("click", closeDrawer);
accountBtn.addEventListener("click", () => {
  const willOpen = accountMenu.hidden;
  accountMenu.hidden = !willOpen;
  accountBtn.setAttribute("aria-expanded", String(willOpen));
});

document.getElementById("newChatBtn").addEventListener("click", () => {
  activeConversationId = null;
  saveConversations();
  showWelcome();
  input.value = "";
  selectedImage = null;
  fileInput.value = "";
  attachBtn.classList.remove("has-file");
  resizeInput();
  closeDrawer();
  notify("گفت‌وگوی جدید آماده است.");
});

document.querySelectorAll(".drawer-item").forEach(button => {
  button.addEventListener("click", () => {
    const action = button.dataset.action;
    closeDrawer();
    const messages = {
      models: "مدل موردنظرت را از فهرست بالای کادر پیام انتخاب کن.",
      image: "تولید تصویر هنوز به سرویس تولید تصویر متصل نشده است.",
      video: "تولید ویدئو در حال حاضر فعال نیست.",
      extensions: "بخش افزونه‌ها به‌زودی اضافه می‌شود.",
      project: "بخش پروژه جدید به‌زودی فعال می‌شود."
    };
    notify(messages[action] || "این بخش هنوز فعال نیست.");
  });
});

document.querySelectorAll("[data-account]").forEach(button => {
  button.addEventListener("click", () => {
    const action = button.dataset.account;
    accountMenu.hidden = true;
    accountBtn.setAttribute("aria-expanded", "false");
    if (action === "settings" || action === "personalize") openSettings();
    else if (action === "plan") notify("بخش خرید بسته هنوز فعال نشده است.");
    else if (action === "support") notify("برای پشتیبانی، از راه ارتباطی مدیر سایت استفاده کن.");
    else if (action === "logout") notify("در این نسخه حساب کاربری و ورود فعال نیست.");
  });
});

document.getElementById("closeSettingsBtn").addEventListener("click", closeSettings);
settingsModal.addEventListener("click", event => { if (event.target === settingsModal) closeSettings(); });
document.getElementById("themeSelect").addEventListener("change", event => {
  appSettings.theme = event.target.value;
  applySettings();
  saveSettings();
  notify("حالت نمایش ذخیره شد.");
});
document.getElementById("fontSizeSelect").addEventListener("change", event => {
  appSettings.fontSize = event.target.value;
  applySettings();
  saveSettings();
  notify("اندازه نوشته ذخیره شد.");
});
document.getElementById("enterSend").addEventListener("change", event => {
  appSettings.enterSend = event.target.checked;
  applySettings();
  saveSettings();
  notify("تنظیم ارسال با Enter ذخیره شد.");
});
applySettings();
input.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey && input.dataset.enterSend !== "false") {
    event.preventDefault();
    form.requestSubmit();
  }
});
document.getElementById("historyBtn").addEventListener("click", openDrawer);

async function loadModels() {
  modelStatus.textContent = "در حال دریافت فهرست مدل‌ها…";
  modelSelect.disabled = true;
  try {
    const response = await fetch(`${API_URL}/models`);
    const data = await response.json();
    if (!response.ok || !data.ok || !Array.isArray(data.models)) {
      throw new Error(data.error || "فهرست مدل‌ها دریافت نشد.");
    }
    availableModels = data.models;
    const saved = localStorage.getItem(MODEL_STORAGE_KEY);
    modelSelect.replaceChildren();
    for (const model of availableModels) {
      const option = document.createElement("option");
      option.value = model.id;
      option.textContent = model.name || model.id;
      modelSelect.appendChild(option);
    }
    const chosen = availableModels.some(model => model.id === saved) ? saved :
      (availableModels.some(model => model.id === DEFAULT_MODEL) ? DEFAULT_MODEL : availableModels[0]?.id);
    if (chosen) modelSelect.value = chosen;
    modelStatus.textContent = `${availableModels.length} مدل در دسترس`;
    modelSelect.disabled = false;
  } catch (error) {
    modelSelect.replaceChildren();
    const option = document.createElement("option");
    option.value = "";
    option.textContent = "اتصال مدل‌ها ناموفق بود";
    modelSelect.appendChild(option);
    modelStatus.textContent = "اتصال Worker را بررسی کن";
    console.error("Could not load Dahl models:", error);
  }
}

modelSelect.addEventListener("change", () => {
  if (modelSelect.value) {
    localStorage.setItem(MODEL_STORAGE_KEY, modelSelect.value);
    const selected = availableModels.find(model => model.id === modelSelect.value);
    notify(`مدل انتخاب‌شده: ${selected?.name || modelSelect.value}`);
  }
});

// Restore the last open conversation and remove conversations 30 days after creation.
cleanExpiredConversations();
if (activeConversationId && currentConversation()) renderMessages(currentConversation());
else {
  activeConversationId = null;
  showWelcome();
}
renderHistory();
setInterval(cleanExpiredConversations, 60 * 1000);

// Check the Worker when the page loads; chat requests still use the same Worker URL.
fetch(API_URL)
  .then(response => response.json())
  .then(data => { if (data.ok) console.info("APEX AI Worker connected:", data.name || "Dahl"); })
  .catch(() => console.warn("APEX AI Worker status check failed."));
loadModels();
