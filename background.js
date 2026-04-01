// background.js
console.log("🛡️ Privacy-First service worker loaded");

// Default local whitelist
let whitelist = ["mail.google.com", "docs.google.com", "chat.openai.com", "github.com", "youtube.com"];

async function loadSettings() {
  const data = await chrome.storage.local.get(['whitelist']);
  if (data.whitelist) whitelist = data.whitelist;
}

function shouldProtect(tab) {
  // Never touch Incognito tabs
  if (tab.incognito) return true;

  // Only hibernate truly inactive/safe tabs
  if (!tab || tab.active || tab.pinned || tab.audible || tab.discarded) return true;
  
  // Don't interfere with internal Chrome pages
  if (!tab.url || tab.url.startsWith("chrome://") || tab.url.startsWith("edge://")) return true;

  try {
    const url = new URL(tab.url);
    // Only look at hostname, never the full path or query strings
    return whitelist.some(site => url.hostname.includes(site));
  } catch (e) {
    return true; // Default to protect if URL parsing fails
  }
}

async function hibernateTab(tabId) {
  try {
    const tab = await chrome.tabs.get(tabId).catch(() => null);
    if (!tab || tab.active || tab.discarded) return false;

    // Discard is a low-level browser command that frees RAM without reading page data
    await chrome.tabs.discard(tabId);
    return true;
  } catch (err) {
    // Silent fail for race conditions to keep logs clean
    return false;
  }
}

async function hibernateInactiveTabs() {
  await loadSettings();
  
  // Only query normal windows to avoid touching system or app windows
  const tabs = await chrome.tabs.query({ windowType: 'normal' });
  const candidates = tabs.filter(tab => !shouldProtect(tab));

  let hibernatedCount = 0;
  for (const tab of candidates) {
    const success = await hibernateTab(tab.id);
    if (success) hibernatedCount++;

    if (candidates.length > 1) {
      await new Promise(r => setTimeout(r, 400));
    }
  }
  return hibernatedCount;
}

// Event Listeners
chrome.runtime.onInstalled.addListener(async () => {
  await loadSettings();
  chrome.alarms.create('hibernationCheck', { periodInMinutes: 5 });
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'hibernationCheck') {
    await hibernateInactiveTabs();
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "hibernateInactive") {
    hibernateInactiveTabs().then(count => {
      sendResponse({ success: true, hibernated: count });
    });
    return true;
  }
});