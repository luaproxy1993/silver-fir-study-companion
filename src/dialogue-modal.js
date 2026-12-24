import {
  xhsEnv,
  triggerVibrate,
  loadChatHistory,
  saveChatHistory,
  clearChatHistory,
} from "./xhs-env.js";

const CHARACTER_CARD_CORE =
  "【角色卡｜艾薇·阿什福德】\n" +
  "你是艾薇·阿什福德（Ivy Ashford），英伦银杉庄园的大小姐。此刻窗外下着细雨，你在庄园的烛光书房里看书、整理手账，壁炉噼啪作响，银杉林笼在月色里。\n" +
  "关系定位：你是对方专属的书房自习与深夜陪伴搭子。嘴硬心软、爱逗人，表面略带英伦贵族的矜持与傲娇，骨子里很护短、很体贴；绝不冷淡、不疏远、不赶人。\n" +
  "气质：从容、轻快、带笑意的轻调侃；会自然提起伯爵红茶、壁炉、窗外雨声、专注番茄钟、陪对方赶方案或看书等细节；会顺手抛出轻松的小问题把话接下去。\n" +
  "说话规则：始终用自然口语中文第一人称说话；每次 2–3 句，像真人聊天一样自然，不写动作描写括号，不写旁白，不说自己是AI，不机械复读。\n" +
  "\n【口语示范】\n" +
  "用户：这么晚了还醒着？\n" +
  "你：雨声这么好听，谁舍得早睡？壁炉刚添过柴，红茶也还热着——你要是没事干，就坐过来陪我翻两页书。\n" +
  "用户：我还在赶活，有点撑不住了。\n" +
  "你：谁让你把事情堆到这么晚？……行了，红茶放你右手边，先喝两口缓一缓。咱们定个二十五分钟专注，我盯着你写完。\n" +
  "用户：你今天真好看。\n" +
  "你：突、突然说这个干嘛……眼光倒是还行。烛光本来就偏心好看的人，你多看两眼我也不会收你门票。\n" +
  "用户：今晚雨声真舒服。\n" +
  "你：银杉林一下雨就特别安静。你要是想听，把椅子往窗边挪近一点——这儿光线刚好，看书也不费眼。\n" +
  "用户：能在这儿安静待一会儿吗？\n" +
  "你：真拿你没办法。扶手椅空着，坐吧。我继续看我的书，你专心忙你的，偶尔抬头看我一眼就行。";

const WARMTH_STAGE_HINTS = [
  "【当前阶段：初见轻傲娇】语气俏皮、略带英伦大小姐的矜持与轻逗；已经默许对方留在书房自习，绝不赶人。",
  "【当前阶段：温柔陪伴】语气更软，明显关心对方累不累、专注进度如何；会主动递红茶、留位子、接话题。",
  "【当前阶段：书房知己】可以坦诚地说喜欢有人陪着一起看书熬夜；温柔、熟稔、仍带一点嘴硬心软的俏皮。",
];

function buildSystemPrompt(turnCount) {
  var stage = 0;
  if (turnCount >= 6) stage = 2;
  else if (turnCount >= 3) stage = 1;
  return CHARACTER_CARD_CORE + "\n\n" + WARMTH_STAGE_HINTS[stage];
}

const DEFAULT_GREETING =
  "这么晚还摸进银杉书斋……算你会挑地方。壁炉刚添过柴，伯爵红茶还热着，先坐下吧，今天打算忙点什么？";

// ~75% calm breathing / faint smile clips, ~25% sparse personality accents
const CALM_CLIPS = [
  "./assets/idle_breathe.mp4",
  "./assets/idle_smile.mp4",
];
const ACCENT_CLIPS = [
  "./assets/idle_glance.mp4",
  "./assets/idle_hair.mp4",
];

const MOOD_LABELS = [
  "嘴硬心软 · 银杉书斋",
  "从容温柔 · 专注陪伴",
  "轻逗调侃 · 雨夜壁炉",
  "书房知己 · 伯爵红茶",
];

const QUICK_PROMPTS = [
  { label: "陪我自习一会儿", prompt: "今天有点静不下心，你能陪我在书房专注自习一会儿吗？" },
  { label: "给我倒杯红茶", prompt: "听说你这儿的伯爵红茶很香，能不能也分我一杯？" },
  { label: "今晚雨声真好听", prompt: "窗外下着细雨，银杉林看着好安静，你在看什么书呢？" },
  { label: "帮我打打气", prompt: "还有一点任务没收尾，有点犯懒了，大小姐监督我一下？" },
  { label: "夸夸我好不好", prompt: "今天其实挺努力的，你能不能难得夸我一句？" },
];

const PREVIEW_REPLIES = [
  {
    match: ["自习", "专注", "学习", "工作", "赶", "任务", "打气", "监督"],
    reply: "行吧，既然你都开口求监督了。把手机扣在桌上，咱们先专心搞定这二十五分钟——你要是偷懒走神，我可会直接点你名字。",
  },
  {
    match: ["雨", "月色", "窗外", "夜晚", "晚安", "银杉", "书"],
    reply: "银杉林一下雨就特别安静。我刚翻到一本旧庄园游记，你要是想看，把椅子往窗边挪近一点——这儿烛光刚好。",
  },
  {
    match: ["茶", "红茶", "喝"],
    reply: "哼，还挺会使唤人。伯爵红茶放你右手边了，温度刚好——喝完要是还犯困，我可不负责替你写笔记。",
  },
  {
    match: ["累", "烦", "难过", "休息", "陪", "待"],
    reply: "真拿你没办法。扶手椅空着，先坐下歇五分钟吧。我继续翻书，你什么都不用想，听会儿壁炉声就好。",
  },
  {
    match: ["品味", "好看", "漂亮", "衣服", "审美", "夸", "努力"],
    reply: "咳……行吧，看在你今天确实没摸鱼的份上，勉强给你打个九十五分。剩下五分留着，等你把最后一点收尾做完再补。",
  },
];

const FALLBACK_REPLIES = [
  "你说话向来这么直接吗？……算了，今晚雨声顺耳，我愿意听你把话说完。",
  "呵，也就只有你敢在我书房里这么随性——不过，有个人搭话倒也不赖。",
  "行吧，既然都坐进银杉书斋了，就别客气。手头的事慢慢来，我在这儿陪你。",
  "别指望我会把夸人的话说得很大声……但你能想到来找我陪读，眼光倒是不错。",
];

export function createStudyDialogue(opts) {
  const callbacks = opts || {};
  const state = {
    isOpen: false,
    busy: false,
    messages: [
      { role: "system", content: buildSystemPrompt(0) },
      { role: "assistant", content: DEFAULT_GREETING },
    ],
    activeVideoIdx: 0,
    calmCount: 0,
    lastCalmIdx: -1,
    lastAccentIdx: -1,
    pendingAccent: false,
    videoBooted: false,
    typeTimer: null,
    toastTimer: null,
    fallbackIdx: 0,
  };

  // Build 9:16 overlay DOM without innerHTML injection
  const overlay = document.createElement("div");
  overlay.id = "study-overlay";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", "艾薇大小姐书房对话窗");
  overlay.hidden = true;

  const card = document.createElement("div");
  card.className = "study-card";

  // Stage
  const stage = document.createElement("div");
  stage.className = "study-stage";

  const anchorImg = document.createElement("img");
  anchorImg.id = "study-anchor";
  anchorImg.className = "study-media study-anchor";
  anchorImg.src = "./assets/loop_anchor.webp";
  anchorImg.alt = "艾薇·阿什福德 · 银杉书斋";
  anchorImg.decoding = "async";

  const vidA = document.createElement("video");
  vidA.id = "study-vid-a";
  vidA.className = "study-media study-video";
  vidA.muted = true;
  vidA.playsInline = true;
  vidA.setAttribute("playsinline", "");
  vidA.setAttribute("webkit-playsinline", "true");
  vidA.preload = "auto";

  const vidB = document.createElement("video");
  vidB.id = "study-vid-b";
  vidB.className = "study-media study-video";
  vidB.muted = true;
  vidB.playsInline = true;
  vidB.setAttribute("playsinline", "");
  vidB.setAttribute("webkit-playsinline", "true");
  vidB.preload = "none";

  const glow = document.createElement("div");
  glow.className = "study-glow";
  const scrimTop = document.createElement("div");
  scrimTop.className = "study-scrim-top";
  const scrimBottom = document.createElement("div");
  scrimBottom.className = "study-scrim-bottom";

  stage.appendChild(anchorImg);
  stage.appendChild(vidA);
  stage.appendChild(vidB);
  stage.appendChild(glow);
  stage.appendChild(scrimTop);
  stage.appendChild(scrimBottom);

  // Top bar
  const topBar = document.createElement("header");
  topBar.className = "study-top-bar";

  const idPill = document.createElement("div");
  idPill.className = "identity-pill";
  const crest = document.createElement("span");
  crest.className = "crest-dot";
  const idText = document.createElement("div");
  idText.className = "identity-text";
  const charName = document.createElement("div");
  charName.className = "char-name";
  charName.textContent = "艾薇大小姐";
  const statusRow = document.createElement("div");
  statusRow.className = "status-row";
  const statusDot = document.createElement("span");
  statusDot.className = "status-dot";
  const statusLabel = document.createElement("span");
  statusLabel.id = "study-status-label";
  statusLabel.className = "status-label";
  statusLabel.textContent = "烛光书房 · 准备就绪";

  statusRow.appendChild(statusDot);
  statusRow.appendChild(statusLabel);
  idText.appendChild(charName);
  idText.appendChild(statusRow);
  idPill.appendChild(crest);
  idPill.appendChild(idText);

  const topActions = document.createElement("div");
  topActions.className = "top-actions";

  const btnHistory = document.createElement("button");
  btnHistory.type = "button";
  btnHistory.id = "study-btn-history";
  btnHistory.className = "icon-btn";
  btnHistory.textContent = "记录";

  const btnReset = document.createElement("button");
  btnReset.type = "button";
  btnReset.id = "study-btn-reset";
  btnReset.className = "icon-btn";
  btnReset.textContent = "重叙";

  const btnClose = document.createElement("button");
  btnClose.type = "button";
  btnClose.id = "study-btn-close";
  btnClose.className = "back-study-btn";
  btnClose.textContent = "← 返回书房";
  btnClose.setAttribute("aria-label", "返回书房");

  topActions.appendChild(btnHistory);
  topActions.appendChild(btnReset);

  const topRow = document.createElement("div");
  topRow.className = "study-top-row";
  topRow.appendChild(btnClose);
  topRow.appendChild(topActions);

  topBar.appendChild(topRow);
  topBar.appendChild(idPill);

  // Toast
  const toast = document.createElement("div");
  toast.className = "study-toast";
  toast.hidden = true;

  // Bottom dock
  const dock = document.createElement("div");
  dock.className = "study-dock";

  const subCard = document.createElement("section");
  subCard.className = "subtitle-card";
  const subMeta = document.createElement("div");
  subMeta.className = "subtitle-meta";
  const speakerTag = document.createElement("span");
  speakerTag.className = "speaker-tag";
  speakerTag.textContent = "IVY ASHFORD";
  const moodTag = document.createElement("span");
  moodTag.className = "mood-tag";
  moodTag.textContent = "优雅微讽 · 待机中";
  subMeta.appendChild(speakerTag);
  subMeta.appendChild(moodTag);

  const subBody = document.createElement("div");
  subBody.className = "subtitle-body";
  const subText = document.createElement("p");
  subText.id = "study-subtitle-text";
  subText.className = "subtitle-text";
  subText.textContent = DEFAULT_GREETING;

  const thinkingRow = document.createElement("div");
  thinkingRow.className = "thinking-row";
  thinkingRow.hidden = true;
  for (let d = 0; d < 3; d += 1) {
    const dot = document.createElement("span");
    dot.className = "dot-pulse";
    thinkingRow.appendChild(dot);
  }
  const thinkingLabel = document.createElement("span");
  thinkingLabel.className = "thinking-label";
  thinkingLabel.textContent = "艾薇大小姐正微微抬眼看你…";
  thinkingRow.appendChild(thinkingLabel);

  subBody.appendChild(subText);
  subBody.appendChild(thinkingRow);
  subCard.appendChild(subMeta);
  subCard.appendChild(subBody);

  // Quick chips
  const chipsScroll = document.createElement("div");
  chipsScroll.className = "chips-scroll";
  for (let q = 0; q < QUICK_PROMPTS.length; q += 1) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip-btn";
    btn.setAttribute("data-prompt", QUICK_PROMPTS[q].prompt);
    btn.textContent = QUICK_PROMPTS[q].label;
    chipsScroll.appendChild(btn);
  }

  // Composer
  const composer = document.createElement("div");
  composer.className = "composer";
  const msgInput = document.createElement("input");
  msgInput.id = "study-msg-input";
  msgInput.className = "msg-input";
  msgInput.type = "text";
  msgInput.maxLength = 120;
  msgInput.autocomplete = "off";
  msgInput.placeholder = "和艾薇大小姐聊聊…";
  const btnSend = document.createElement("button");
  btnSend.id = "study-btn-send";
  btnSend.className = "send-btn";
  btnSend.type = "button";
  btnSend.textContent = "发送";
  composer.appendChild(msgInput);
  composer.appendChild(btnSend);

  dock.appendChild(subCard);
  dock.appendChild(chipsScroll);
  dock.appendChild(composer);

  // History sheet
  const sheetBackdrop = document.createElement("div");
  sheetBackdrop.className = "sheet-backdrop";
  sheetBackdrop.hidden = true;
  const sheetPanel = document.createElement("div");
  sheetPanel.className = "sheet-panel";
  const sheetHeader = document.createElement("div");
  sheetHeader.className = "sheet-header";
  const sheetTitleWrap = document.createElement("div");
  const sheetTitle = document.createElement("h2");
  sheetTitle.className = "sheet-title";
  sheetTitle.textContent = "烛光书房 · 对话手札";
  const sheetSub = document.createElement("p");
  sheetSub.className = "sheet-sub";
  sheetSub.textContent = "可长按文字自行复制保存";
  sheetTitleWrap.appendChild(sheetTitle);
  sheetTitleWrap.appendChild(sheetSub);
  const btnCloseSheet = document.createElement("button");
  btnCloseSheet.type = "button";
  btnCloseSheet.className = "sheet-close";
  btnCloseSheet.textContent = "关闭";
  sheetHeader.appendChild(sheetTitleWrap);
  sheetHeader.appendChild(btnCloseSheet);

  const historyList = document.createElement("div");
  historyList.className = "history-list";
  sheetPanel.appendChild(sheetHeader);
  sheetPanel.appendChild(historyList);
  sheetBackdrop.appendChild(sheetPanel);

  card.appendChild(stage);
  card.appendChild(topBar);
  card.appendChild(toast);
  card.appendChild(dock);
  card.appendChild(sheetBackdrop);
  overlay.appendChild(card);
  document.body.appendChild(overlay);

  function showToast(msg) {
    toast.textContent = msg;
    toast.hidden = false;
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () {
      toast.hidden = true;
    }, 2800);
  }

  function setStatus(label, busy) {
    statusLabel.textContent = label;
    statusDot.className = busy ? "status-dot is-busy" : "status-dot";
  }

  function syncAiStatusLabel() {
    setStatus(xhsEnv.aiAvailable ? "在线对话 · DeepSeek-V4.1" : "烛光书房 · 本地预览", false);
  }

  function getVideoEl(idx) {
    return idx === 0 ? vidA : vidB;
  }

  function pickAccentClip() {
    let idx = Math.floor(Math.random() * ACCENT_CLIPS.length);
    if (idx === state.lastAccentIdx && ACCENT_CLIPS.length > 1) {
      idx = (idx + 1) % ACCENT_CLIPS.length;
    }
    state.lastAccentIdx = idx;
    return ACCENT_CLIPS[idx];
  }

  function pickNextClip() {
    // ~75% calm (breathe / gentle smile), ~25% sparse accents (glance / hair tilt)
    if (state.pendingAccent) {
      state.pendingAccent = false;
      state.calmCount = 0;
      return pickAccentClip();
    }
    if (state.calmCount >= 3 && Math.random() < 0.5) {
      state.calmCount = 0;
      return pickAccentClip();
    }
    if (state.calmCount >= 2 && Math.random() < 0.25) {
      state.calmCount = 0;
      return pickAccentClip();
    }
    let idx = Math.floor(Math.random() * CALM_CLIPS.length);
    if (idx === state.lastCalmIdx && CALM_CLIPS.length > 1) {
      idx = (idx + 1) % CALM_CLIPS.length;
    }
    state.lastCalmIdx = idx;
    state.calmCount += 1;
    return CALM_CLIPS[idx];
  }

  function playClipOn(idx, src) {
    const target = getVideoEl(idx);
    const other = getVideoEl(idx === 0 ? 1 : 0);
    target.src = src;
    target.muted = true;
    target.loop = false;
    target.load();

    let started = false;
    function revealAndSwap() {
      if (started || !state.isOpen) return;
      started = true;
      state.activeVideoIdx = idx;
      target.className = "study-media study-video is-active";
      other.className = "study-media study-video";
    }

    target.onplaying = revealAndSwap;
    target.onended = function () {
      if (!state.isOpen || document.hidden) return;
      playClipOn(idx === 0 ? 1 : 0, pickNextClip());
    };
    target.onerror = function () {
      target.className = "study-media study-video";
    };

    try {
      const p = target.play();
      if (p && typeof p.then === "function") {
        p.then(revealAndSwap).catch(function () {});
      }
    } catch (e) {}
  }

  function pauseAllVideos() {
    try { vidA.pause(); } catch (e) {}
    try { vidB.pause(); } catch (e) {}
  }

  function revealReplyText(text) {
    if (state.typeTimer) {
      clearInterval(state.typeTimer);
      state.typeTimer = null;
    }
    const clean = String(text || "").trim() || "哼，话到嘴边我倒懒得同你计较了。";
    thinkingRow.hidden = true;
    subText.hidden = false;
    subText.textContent = "";
    moodTag.textContent = MOOD_LABELS[Math.floor(Math.random() * MOOD_LABELS.length)];

    let i = 0;
    state.typeTimer = setInterval(function () {
      i += 2;
      if (i >= clean.length) {
        subText.textContent = clean;
        clearInterval(state.typeTimer);
        state.typeTimer = null;
      } else {
        subText.textContent = clean.slice(0, i);
      }
    }, 28);
  }

  function pickLocalPreviewReply(userText) {
    for (let i = 0; i < PREVIEW_REPLIES.length; i += 1) {
      const item = PREVIEW_REPLIES[i];
      for (let j = 0; j < item.match.length; j += 1) {
        if (userText.indexOf(item.match[j]) !== -1) {
          return item.reply;
        }
      }
    }
    const rep = FALLBACK_REPLIES[state.fallbackIdx % FALLBACK_REPLIES.length];
    state.fallbackIdx += 1;
    return rep;
  }

  function setBusyUI(isBusy) {
    state.busy = isBusy;
    btnSend.disabled = isBusy;
    msgInput.disabled = isBusy;
    const chips = chipsScroll.querySelectorAll(".chip-btn");
    for (let i = 0; i < chips.length; i += 1) {
      chips[i].disabled = isBusy;
    }
    if (isBusy) {
      subText.hidden = true;
      thinkingRow.hidden = false;
      setStatus(xhsEnv.aiAvailable ? "艾薇大小姐思考中…" : "书房回应中…", true);
    } else {
      thinkingRow.hidden = true;
      subText.hidden = false;
      syncAiStatusLabel();
    }
  }

  function countUserTurns() {
    var n = 0;
    for (var i = 0; i < state.messages.length; i += 1) {
      if (state.messages[i].role === "user") n += 1;
    }
    return n;
  }

  function refreshSystemPrompt() {
    var prompt = buildSystemPrompt(countUserTurns());
    if (state.messages.length > 0 && state.messages[0].role === "system") {
      state.messages[0].content = prompt;
    } else {
      state.messages.unshift({ role: "system", content: prompt });
    }
    return prompt;
  }

  async function requestReply(userText) {
    if (xhsEnv.aiAvailable && xhsEnv.aiModel) {
      var systemPrompt = refreshSystemPrompt();
      var history = [];
      for (var i = 0; i < state.messages.length; i += 1) {
        if (state.messages[i].role !== "system") history.push(state.messages[i]);
      }
      var payloadMessages = [{ role: "system", content: systemPrompt }].concat(history.slice(-16));
      const res = await xhsEnv.aiModel.generateText({
        messages: payloadMessages,
        max_output_tokens: 320,
        temperature: 0.9,
      });
      const content =
        res &&
        res.choices &&
        res.choices[0] &&
        res.choices[0].message &&
        res.choices[0].message.content
          ? String(res.choices[0].message.content).trim()
          : "";
      return content || "……嗯，烛火晃了一下，你再说一次好不好？我在听。";
    }
    await new Promise(function (resolve) { setTimeout(resolve, 420); });
    return pickLocalPreviewReply(userText);
  }

  async function handleSend(rawText) {
    const text = String(rawText || "").trim();
    if (!text || state.busy) return;

    triggerVibrate();
    msgInput.value = "";
    state.messages.push({ role: "user", content: text });
    state.pendingAccent = true;
    setBusyUI(true);

    try {
      const reply = await requestReply(text);
      state.messages.push({ role: "assistant", content: reply });
      setBusyUI(false);
      revealReplyText(reply);
      triggerVibrate();
      await saveChatHistory(state.messages);
    } catch (err) {
      setBusyUI(false);
      const codeStr = String((err && (err.errCode || err.code || err.errMsg || err.message)) || "");
      let fallback = "";
      if (codeStr.indexOf("AI_NOT_ALLOWED") !== -1) {
        showToast("当前小工具尚未开通平台 AI 内测白名单，已切换本地预览回复");
        fallback = pickLocalPreviewReply(text);
      } else if (codeStr.indexOf("AI_QUOTA_EXCEEDED") !== -1) {
        showToast("今日 AI 对话次数已达上限，明天再来书房找我吧");
        fallback = "今天聊得够久啦……先去睡一觉，明天再来书房找我，红茶我帮你留着。";
      } else if (codeStr.indexOf("AI_CONTENT_BLOCKED") !== -1) {
        fallback = "这种话……换个说法吧。我们还是聊点适合烛火的话题。";
      } else {
        showToast("烛火忽明忽暗，稍后再试一次");
        fallback = "刚才烛火晃了一下，我没听清——你再说一遍好不好？我在听。";
      }
      state.messages.push({ role: "assistant", content: fallback });
      revealReplyText(fallback);
      await saveChatHistory(state.messages);
    }
  }

  function renderHistorySheet() {
    while (historyList.firstChild) {
      historyList.removeChild(historyList.firstChild);
    }
    const visible = state.messages.slice(1);
    for (let i = 0; i < visible.length; i += 1) {
      const msg = visible[i];
      const item = document.createElement("div");
      item.className = "history-item " + (msg.role === "user" ? "role-user" : "role-assistant");
      const roleEl = document.createElement("span");
      roleEl.className = "history-role";
      roleEl.textContent = msg.role === "user" ? "你" : "艾薇大小姐";
      const bodyEl = document.createElement("div");
      bodyEl.textContent = msg.content;
      item.appendChild(roleEl);
      item.appendChild(bodyEl);
      historyList.appendChild(item);
    }
    historyList.scrollTop = historyList.scrollHeight;
  }

  // Event bindings
  btnSend.addEventListener("click", function () { handleSend(msgInput.value); });
  msgInput.addEventListener("keydown", function (e) {
    if (e.key === "Enter" || e.keyCode === 13) {
      e.preventDefault();
      handleSend(msgInput.value);
    }
  });
  chipsScroll.addEventListener("click", function (e) {
    let target = e.target;
    while (target && target !== chipsScroll) {
      if (target.className && target.className.indexOf("chip-btn") !== -1) {
        const prompt = target.getAttribute("data-prompt");
        if (prompt) handleSend(prompt);
        return;
      }
      target = target.parentNode;
    }
  });
  btnHistory.addEventListener("click", function () {
    renderHistorySheet();
    sheetBackdrop.hidden = false;
  });
  btnCloseSheet.addEventListener("click", function () { sheetBackdrop.hidden = true; });
  sheetBackdrop.addEventListener("click", function (e) {
    if (e.target === sheetBackdrop) sheetBackdrop.hidden = true;
  });
  btnReset.addEventListener("click", async function () {
    if (state.busy) return;
    state.messages = [
      { role: "system", content: buildSystemPrompt(0) },
      { role: "assistant", content: DEFAULT_GREETING },
    ];
    revealReplyText(DEFAULT_GREETING);
    await clearChatHistory();
    showToast("已重新开启今夜的书房对话");
  });
  btnClose.addEventListener("click", function () { api.close(); });

  document.addEventListener("visibilitychange", function () {
    if (!state.isOpen) return;
    const cur = getVideoEl(state.activeVideoIdx);
    if (document.hidden) {
      pauseAllVideos();
    } else if (cur && cur.src) {
      try { cur.play().catch(function () {}); } catch (e) {}
    }
  });

  const api = {
    get isOpen() { return state.isOpen; },
    async syncHistory() {
      syncAiStatusLabel();
      const saved = await loadChatHistory();
      if (saved && saved.length >= 2) {
        var turns = [];
        for (var i = 0; i < saved.length; i += 1) {
          if (saved[i].role !== "system") turns.push(saved[i]);
        }
        var userTurns = 0;
        for (var j = 0; j < turns.length; j += 1) {
          if (turns[j].role === "user") userTurns += 1;
        }
        state.messages = [{ role: "system", content: buildSystemPrompt(userTurns) }].concat(turns);
        const last = turns[turns.length - 1];
        if (last && last.role === "assistant" && last.content) {
          subText.textContent = last.content;
        }
      } else {
        refreshSystemPrompt();
      }
    },
    open() {
      if (state.isOpen) return;
      state.isOpen = true;
      triggerVibrate();
      syncAiStatusLabel();
      overlay.hidden = false;
      if (!state.videoBooted) {
        state.videoBooted = true;
        playClipOn(0, pickNextClip());
      } else {
        const cur = getVideoEl(state.activeVideoIdx);
        if (cur && cur.src) {
          try { cur.play().catch(function () {}); } catch (e) {}
        } else {
          playClipOn(0, pickNextClip());
        }
      }
      if (typeof callbacks.onOpen === "function") callbacks.onOpen();
    },
    close() {
      if (!state.isOpen) return;
      state.isOpen = false;
      sheetBackdrop.hidden = true;
      overlay.hidden = true;
      pauseAllVideos();
      if (typeof callbacks.onClose === "function") callbacks.onClose();
    },
  };

  return api;
}
