export default defineBackground(() => {
  if (chrome.sidePanel?.setPanelBehavior) {
    chrome.sidePanel
      .setPanelBehavior({ openPanelOnActionClick: true })
      .catch(() => {
        // Ignore on browsers without setPanelBehavior
      });
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === 'PING_MARGINSEED_BG') {
      sendResponse({ ok: true, version: '0.1.0' });
      return true;
    }
    return false;
  });
});
