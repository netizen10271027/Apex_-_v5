(() => {
  "use strict";
  const select = document.getElementById("modelSelect");
  const modal = document.getElementById("settingsModal");
  const card = modal?.querySelector(".modal-card");
  if (!select || !modal || !card) return;

  // This version has no manual/custom model text field. Remove legacy copies if present.
  modal.querySelectorAll("input,textarea").forEach(field => {
    const text = [
      field.id, field.name, field.placeholder,
      field.getAttribute("aria-label"),
      field.closest(".setting-row")?.innerText
    ].filter(Boolean).join(" ").toLowerCase();
    if (/custom.?model|manual.?model|model.?id|مدل\s*(دلخواه|دستی)|شناسه\s*مدل|نوشتن\s*مدل/.test(text)) {
      field.closest(".setting-row")?.remove();
    }
  });

  const section = document.createElement("section");
  section.className = "model-settings";
  section.innerHTML = '<h3>مدل‌های هوش مصنوعی</h3><p>برای انتخاب مدل، روی کارت آن بزن. فهرست از سرویس متصل‌شده دریافت می‌شود.</p><div class="model-settings-grid" aria-live="polite"></div>';
  const note = card.querySelector(".settings-note");
  card.insertBefore(section, note || null);
  const grid = section.querySelector(".model-settings-grid");

  const providers = [
    {match:/gpt|openai|o[134]/i, name:"OpenAI", icon:"openai"},
    {match:/claude|anthropic/i, name:"Anthropic", icon:"anthropic"},
    {match:/gemini|gemma|google/i, name:"Google", icon:"google"},
    {match:/deepseek/i, name:"DeepSeek", icon:"deepseek"},
    {match:/grok|xai/i, name:"xAI", icon:"x"},
    {match:/llama|meta/i, name:"Meta", icon:"meta"},
    {match:/qwen|alibaba/i, name:"Qwen", icon:"alibabacloud"},
    {match:/minimax/i, name:"MiniMax", icon:null},
    {match:/mistral|codestral/i, name:"Mistral", icon:"mistral"},
    {match:/command-r|cohere/i, name:"Cohere", icon:"cohere"},
    {match:/perplexity|sonar/i, name:"Perplexity", icon:"perplexity"}
  ];
  function providerFor(id) {
    return providers.find(p => p.match.test(id)) || {name:"AI Model",icon:null};
  }
  function draw() {
    const options = [...select.options].filter(o => o.value);
    grid.replaceChildren();
    if (!options.length) {
      const empty = document.createElement("div");
      empty.className = "model-settings-empty";
      empty.textContent = "هنوز مدلی از سرویس دریافت نشده است.";
      grid.append(empty);
      return;
    }
    options.forEach(option => {
      const provider = providerFor(option.value);
      const button = document.createElement("button");
      button.type = "button";
      button.className = "model-card";
      button.setAttribute("aria-pressed", String(select.value === option.value));
      button.title = option.value;
      const logo = document.createElement("span");
      logo.className = "model-card-logo";
      if (provider.icon) {
        const img = document.createElement("img");
        img.alt = provider.name;
        img.loading = "lazy";
        img.src = "https://cdn.simpleicons.org/" + provider.icon;
        img.onerror = () => { img.remove(); logo.textContent = provider.name.slice(0,2).toUpperCase(); };
        logo.append(img);
      } else {
        logo.textContent = provider.name.slice(0,2).toUpperCase();
      }
      const copy = document.createElement("span");
      copy.className = "model-card-copy";
      const name = document.createElement("span");
      name.className = "model-card-name";
      name.textContent = option.textContent || option.value;
      const id = document.createElement("span");
      id.className = "model-card-id";
      id.textContent = provider.name + " · " + option.value;
      copy.append(name,id);
      button.append(logo,copy);
      button.addEventListener("click", () => {
        select.value = option.value;
        select.dispatchEvent(new Event("change",{bubbles:true}));
        draw();
      });
      grid.append(button);
    });
  }
  new MutationObserver(draw).observe(select,{childList:true,subtree:true,attributes:true});
  select.addEventListener("change",draw);
  draw();
})();