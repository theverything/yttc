function getYoutubeUserName() {
	const anchor: HTMLAnchorElement | null = document.querySelector(
		"ytd-video-owner-renderer a.yt-simple-endpoint.style-scope.yt-formatted-string",
	);

	if (anchor) {
		return anchor.href.replace("https://www.youtube.com/@", "").toLowerCase();
	}

	return null;
}

function isDarkMode() {
	return window.matchMedia?.("(prefers-color-scheme: dark)").matches;
}

function renderTwitchChat(username: string) {
	const youtubeChatFrame = document.querySelector("ytd-live-chat-frame");

	if (!youtubeChatFrame) {
		return;
	}

	youtubeChatFrame.replaceChildren();

	const url = `https://www.twitch.tv/embed/${username}/chat?parent=www.youtube.com${isDarkMode() ? "&darkpopout" : ""}`;

	youtubeChatFrame.insertAdjacentHTML(
		"afterbegin",
		`<iframe id="twitch_iframe" style="flex: auto;" src="${url}"></iframe>`,
	);
}

async function getTwitchUserName(youtubeUserName: string): Promise<string> {
	return new Promise((resolve) => {
		chrome.storage.sync.get(["channels"], (result) => {
			const channels = JSON.parse(result.channels ?? "{}");
			resolve(channels[youtubeUserName] as string);
		});
	});
}

async function main() {
	const youtubeUserName = getYoutubeUserName();

	if (!youtubeUserName) {
		return;
	}

	const twitchUsername = await getTwitchUserName(youtubeUserName);

	if (twitchUsername) {
		renderTwitchChat(twitchUsername);
	}
}

main();
