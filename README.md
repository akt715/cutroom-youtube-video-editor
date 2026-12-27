# Cutroom

A browser-based editor that processes conversational YouTube videos locally. The editor and the optional agent can run independently. No OpenAI API key, ChatGPT session or hosted Cutroom account is required for the standalone copy.

The public version starts with an empty timeline. The hosted demo footage and soundtrack are excluded.

## Start after cloning or unzipping

Use Node.js 24 with npm and Python 3 on a Mac. In the folder containing package.json run

```sh
npm start
```

Open http://127.0.0.1:8080 in a recent Safari or Chrome. Stop the local server with Control+C. The first launch fetches missing model weights from pinned Hugging Face revisions and verifies the files. Allow several hundred MB for model downloads and free space for your media. If a model download fails, the editor still starts. Run `npm run setup` when the connection returns. To skip downloads and open the editor immediately, use `npm run basic`. Transcription, generated speech and portrait refinement need their local models. Verified model groups are reused. The browser libraries are bundled. No npm install or Python packages are needed.

1. Import a copy of a short recording. Select AI tools, then AI Director.
2. Choose Intimate conversation. Enable Follow the words for transcript cues. Preview and review the Story map, then apply or cancel.
3. In Export select Auto to choose 24, 25 or 30 fps based on the main footage. For 50/60 fps footage Auto targets 25/30. Override manually if needed. Keep the app open through the final checks. Hardware, browser codec support and free storage limit available resolutions.

For iPad, use an HTTPS deployment of the fully prepared dist folder with access restricted to your intended users. A Mac loopback address works on that Mac only. Do not copy another site's hosting identity or credentials. The source ZIP is available to everyone who can access a deployment that includes it. For a deployment without a source download, omit the ZIP and remove the Help link.

## Replacing an English word in Hinglish

In AI tools, choose Hinglish voice edit and transcribe the recording. Tap a line, select a word or phrase and type your replacement. Check each language label. For example, “Main college mein tha” becomes “मैं कॉलेज में था” for speech while the captions retain your spelling. Tap a word and select Auto, English or Hindi. Fine-tune pronunciation lets you change the spoken spelling for names. Always preview before applying. For a very short word, try another take or select a short phrase around it.

The voice engine uses a Hindi voice model with phonetic English spellings. English pronunciation, names and ambiguous words can vary. No text is sent to a dictionary service. The compressed lexicon is included in dist/dub/english.bin. To regenerate it, run `python3 build-english.py /path/to/cmudict/data/cmudict.dict` using cmudict 1.1.3. The dictionary notice is in dist/dub/cmudict-license.txt.

## Optional agent for developers

The local tool cutroom_review gives timestamped story and pacing suggestions. It shares the editor's text cues. It cannot control a browser, read project files, hear the recording, or apply changes. It accepts only the timed lines the caller submits. Your agent client might send those lines to its own provider. For private work use the local command instead.

Try the included Hinglish example immediately, even before downloading any models.

```sh
npm run review
```

For your own material go to AI tools, Hinglish voice edit, Transcribe entire timeline, then Save timed text for agent. Review the words first. Run

```sh
node agent.mjs --review < "My video.cutroom.json"
```

To connect a desktop client that supports local Model Context Protocol servers over stdio, use the absolute Node path from `command -v node` and the absolute agent.mjs path from your clone. A typical configuration is

```json
{
  "mcpServers": {
    "cutroom": {
      "command": "/absolute/path/to/node",
      "args": ["/absolute/path/to/cutroom/agent.mjs"]
    }
  }
}
```

Use the configuration format of your client. Start the server directly with Node, without npm banners on stdout. After reconnecting, select cutroom_review. Example request for your agent

> Review these lines with cutroom_review. Point out where to preserve a breath and where a cutaway might help. Make no changes.

```json
{"lines":[{"start":0,"end":2,"text":"Kya aapne socha hai?"},{"start":2.7,"end":5,"text":"Kyunki waqt kam hai."}]}
```

Use seconds in chronological order. Up to 3000 lines, each at most 2000 characters. Results include up to 160 suggestions with a count of omitted items. A gap in a transcript is not evidence of silence. Always check the source recording.

## Save recovery

Wait for **Saved locally** before closing the editor. If a save fails or another window edits the same project, open **Projects** or tap **Unsaved**. Free storage and choose **Retry save**, or use **Save recovery copy** to preserve the current timeline separately. A recovery copy has no undo history. Keep originals and export important edits before clearing browser storage.

## Verification and privacy

- For the optional browser regression test, install FFmpeg, Python Playwright and its Chromium browser, then run `npm run test:browser`. The test uses temporary storage and generated media. It checks touch playback, splitting, concurrent edits, recovery and quota errors.

- Run `npm test` to check editor logic, audio peaks, sync errors, frame rates, mask stability and the agent protocol. These tests use synthetic inputs and simulated controls. Check a short file on your intended device before starting a long render.
- Run `npm run setup` to restore models without starting the server. Run `python3 package-source.py` to rebuild the source ZIP.
- Projects and imported media stay in browser storage for the current origin. Keep the originals. Removing site data or using another origin can make projects unavailable. A source backup does not include personal footage, projects, transcripts, hosting settings, Git history or the large model weights. Keep personal files outside the repository and dist.
- dist/app.js handles the timeline, review and export. dist/story.js powers shared text analysis. dist/studio.js handles subject masks and light. dist/dub contains speech models and code. dist/export-settings.js handles encoding configuration, limiting and output checks.

## License

**Cutroom is free for personal, noncommercial use.** You can edit and share your own noncommercial videos. Commercial use, including paid client work, sponsored videos and videos for monetized channels, requires prior written permission from [akt715](https://github.com/akt715).

See the [Cutroom Personal Use License](LICENSE) for the full terms, including restrictions on redistributing or hosting the software for others.

Third-party dependencies, models and assets retain their own licenses. See [credits](dist/credits.txt) and the [speech engine notices](dist/dub/).
