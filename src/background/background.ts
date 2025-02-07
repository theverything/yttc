chrome.action.onClicked.addListener((tab) => {
	if (tab.url?.includes("https://www.youtube.com") && tab.id) {
		chrome.scripting.executeScript({
			target: { tabId: tab.id },
			files: ["dist/main.js"],
		});
	}
});
