// async function getAutoEnable() {
// 	return new Promise<boolean>((resolve) => {
// 		chrome.storage.sync.get<{ autoEnable: boolean }>("autoEnable", (result) => {
// 			resolve(result.autoEnable as boolean);
// 		});
// 	});
// }

function executeMain(tabId: number) {
	chrome.scripting.executeScript({
		target: { tabId: tabId },
		files: ["main.js"],
	});
}

async function main() {
	// doesn't work great
	// chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
	// 	if (
	// 		changeInfo.status === "complete" &&
	// 		tab.active &&
	// 		tab.url?.startsWith("https://www.youtube.com")
	// 	) {
	// 		(await getAutoEnable()) && executeMain(tabId);
	// 	}
	// });

	chrome.action.onClicked.addListener((tab) => {
		if (tab.url?.startsWith("https://www.youtube.com") && tab.id) {
			executeMain(tab.id);
		}
	});
}

main();
