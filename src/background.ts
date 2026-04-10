function executeMain(tabId: number) {
  chrome.scripting.executeScript({
    target: { tabId: tabId },
    files: ["main.js"],
  });
}

async function main() {
  chrome.action.onClicked.addListener((tab) => {
    if (tab.url?.startsWith("https://www.youtube.com") && tab.id) {
      executeMain(tab.id);
    }
  });
}

main();
