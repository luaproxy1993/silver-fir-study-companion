const STORAGE_KEY = "silverfir_study_ivy_chat_v1";
const AI_MODEL_ID = "DeepSeek-V4.1-Flash-1017";

export const xhsEnv = {
  clientVersion: 0,
  aiAvailable: false,
  aiModel: null,
  ready: false,
};

function getMiniTool() {
  if (typeof window !== "undefined" && window.xhs && window.xhs.miniTool) {
    return window.xhs.miniTool;
  }
  return null;
}

function getXhsAI() {
  if (typeof window !== "undefined" && window.xhs && window.xhs.AI && typeof window.xhs.AI.createModel === "function") {
    return window.xhs.AI;
  }
  return null;
}

function parseClientVersion(versionStr) {
  if (!versionStr || typeof versionStr !== "string") return 0;
  const parts = versionStr.split(".");
  const major = parseInt(parts[0], 10) || 0;
  const minor = parseInt(parts[1], 10) || 0;
  const patch = parseInt(parts[2], 10) || 0;
  return major * 1000 + minor * 10 + patch;
}

export function updateViewportHeight() {
  const h = window.innerHeight || document.documentElement.clientHeight;
  if (h > 0) {
    document.documentElement.style.setProperty("--app-height", h + "px");
  }
}

export function triggerVibrate() {
  const mt = getMiniTool();
  if (!mt || xhsEnv.clientVersion < 9500 || typeof mt.vibrateShort !== "function") return;
  try {
    mt.vibrateShort({ type: "light" }).catch(function () {});
  } catch (e) {}
}

export async function initXhsEnv() {
  updateViewportHeight();
  window.addEventListener("resize", updateViewportHeight);

  const mt = getMiniTool();
  if (mt && typeof mt.getLaunchOptions === "function") {
    try {
      const launchRes = await mt.getLaunchOptions();
      if (launchRes && launchRes.miniToolEnv && launchRes.miniToolEnv.buildVersion) {
        xhsEnv.clientVersion = parseClientVersion(launchRes.miniToolEnv.buildVersion);
      }
    } catch (e) {}
  }

  if (mt && xhsEnv.clientVersion >= 9490 && typeof mt.getWindowInfo === "function") {
    try {
      const winInfo = await mt.getWindowInfo();
      if (winInfo) {
        let safeTop = 14;
        if (winInfo.safeArea && typeof winInfo.safeArea.top === "number" && winInfo.safeArea.top > 0) {
          safeTop = Math.round(winInfo.safeArea.top) + 8;
        } else if (typeof winInfo.statusBarHeight === "number" && winInfo.statusBarHeight > 0) {
          safeTop = Math.round(winInfo.statusBarHeight) + 8;
        }

        let safeBottom = 16;
        if (
          winInfo.safeArea &&
          typeof winInfo.safeArea.bottom === "number" &&
          typeof winInfo.windowHeight === "number"
        ) {
          const insetB = winInfo.windowHeight - winInfo.safeArea.bottom;
          if (insetB > 0) {
            safeBottom = Math.round(insetB) + 12;
          }
        }

        let capsuleRight = 14;
        if (
          winInfo.menuButtons &&
          winInfo.menuButtons.capsule &&
          typeof winInfo.menuButtons.capsule.left === "number" &&
          typeof winInfo.windowWidth === "number"
        ) {
          const rightBlock = winInfo.windowWidth - winInfo.menuButtons.capsule.left + 10;
          if (rightBlock > 14 && rightBlock < winInfo.windowWidth * 0.5) {
            capsuleRight = Math.round(rightBlock);
          }
        }

        document.documentElement.style.setProperty("--safe-top", safeTop + "px");
        document.documentElement.style.setProperty("--safe-bottom", safeBottom + "px");
        document.documentElement.style.setProperty("--capsule-right", capsuleRight + "px");
      }
    } catch (e) {}
  }

  const ai = getXhsAI();
  if (ai) {
    try {
      xhsEnv.aiModel = ai.createModel(AI_MODEL_ID);
      xhsEnv.aiAvailable = true;
    } catch (e) {
      xhsEnv.aiAvailable = false;
    }
  }
  xhsEnv.ready = true;
  return xhsEnv;
}

export async function loadChatHistory() {
  const mt = getMiniTool();
  if (!mt || xhsEnv.clientVersion < 9460 || typeof mt.getStorage !== "function") return null;
  try {
    const res = await mt.getStorage({ key: STORAGE_KEY });
    if (res && res.data && typeof res.data === "string") {
      const parsed = JSON.parse(res.data);
      if (Array.isArray(parsed) && parsed.length >= 2) return parsed;
    }
  } catch (e) {}
  return null;
}

export async function saveChatHistory(messages) {
  const mt = getMiniTool();
  if (!mt || xhsEnv.clientVersion < 9460 || typeof mt.setStorage !== "function") return;
  try {
    const trimmed = [messages[0]].concat(messages.slice(1).slice(-18));
    await mt.setStorage({
      key: STORAGE_KEY,
      data: JSON.stringify(trimmed),
    });
  } catch (e) {}
}

export async function clearChatHistory() {
  const mt = getMiniTool();
  if (!mt || xhsEnv.clientVersion < 9460 || typeof mt.removeStorage !== "function") return;
  try {
    await mt.removeStorage({ key: STORAGE_KEY });
  } catch (e) {}
}
