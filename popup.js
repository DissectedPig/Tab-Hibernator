// popup.js
let currentTabs = [];

async function updatePopup() {
  const statusEl = document.getElementById('status');
  const hibList = document.getElementById('hibernatedList');
  const hibCount = document.getElementById('hibCount');

  try {
    const tabs = await chrome.tabs.query({ windowType: 'normal' });
    currentTabs = tabs;

    const hibernated = tabs.filter(tab => tab.discarded);
    const activeCount = tabs.length - hibernated.length;

    statusEl.textContent = `${activeCount} active • ${hibernated.length} hibernated`;
    hibCount.textContent = hibernated.length;
    hibList.innerHTML = '';

    if (hibernated.length === 0) {
      hibList.innerHTML = '<p style="color:#9ba1a6; font-size:12px; text-align:center; margin-top:20px;">No hibernated tabs yet.</p>';
      return;
    }

    hibernated.forEach(tab => {
      const div = document.createElement('div');
      div.className = 'tab-item hibernated';
      div.innerHTML = `
        <div class="tab-info-wrapper" style="display:flex; align-items:center; gap:10px; overflow:hidden; flex:1;">
          <span class="status-dot"></span>
          <div class="tab-info" style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width:210px; font-size:13px;">
            ${tab.title || 'Untitled'}
          </div>
        </div>
        <button class="wake-btn" data-tabid="${tab.id}">Wake</button>
      `;
      hibList.appendChild(div);
    });

    // Add event listeners to newly created Wake buttons
    document.querySelectorAll('.wake-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const tabId = parseInt(btn.dataset.tabid);
        await chrome.tabs.reload(tabId);
        // Instant feedback
        btn.innerText = "Active";
        btn.style.opacity = "0.5";
        setTimeout(updatePopup, 500);
      });
    });

  } catch (err) {
    statusEl.textContent = "Error loading tabs";
    console.error(err);
  }
}

async function runHibernationCheck() {
  const statusEl = document.getElementById('status');
  statusEl.textContent = "Working... Hibernating inactive tabs";

  try {
    const response = await chrome.runtime.sendMessage({ action: "hibernateInactive" });
    if (response && response.success) {
      statusEl.textContent = `Check complete! Hibernated ${response.hibernated || 0} tabs.`;
    }
  } catch (err) {
    console.error(err);
    statusEl.textContent = "Communication error.";
  }

  setTimeout(updatePopup, 1000);
}

document.addEventListener('DOMContentLoaded', () => {
  updatePopup();
  
  // This replaces all the manual ad logic with your new smart function
  loadAd(); 

  // Primary Button Listener
  const hibernateBtn = document.getElementById('hibernateInactive');
  if (hibernateBtn) {
    hibernateBtn.addEventListener('click', runHibernationCheck);
  }

  // Wake All Listener
  const wakeAllBtn = document.getElementById('wakeAll');
  if (wakeAllBtn) {
    wakeAllBtn.addEventListener('click', async () => {
      const tabs = await chrome.tabs.query({ discarded: true });
      for (const tab of tabs) {
        await chrome.tabs.reload(tab.id);
      }
      setTimeout(updatePopup, 500);
    });
  }
});

// Listeners for real-time UI updates
chrome.tabs.onUpdated.addListener(updatePopup);
chrome.tabs.onRemoved.addListener(updatePopup);