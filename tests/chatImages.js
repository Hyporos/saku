const axios = require("axios");
const { StickerFormatType } = require("discord.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// What Saku can look at in a message: attachments, pictures from pasted links, stickers, and the
// message they replied to; fetched only from Discord, typed from the bytes, at most three. The
// downloads are stand-ins.
//
// Run: node tests/chatImages.js

const { imagesIn, collectImages, imageContent } = require("../src/features/chat/context.js");

let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "pass" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
};

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(16)]);
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(16)]);
const HTML = Buffer.from("<!DOCTYPE html><html></html>");

let fetched = [];
let files = {};
axios.get = async (url, options) => {
  fetched.push({ url, options });
  if (!(url in files)) throw new Error("404");
  return { data: files[url] };
};

const CDN = "https://cdn.discordapp.com/attachments/1/2";
const MEDIA = "https://media.discordapp.net/attachments/1/2";
const attachment = (name, extra = {}) => ({ url: `${CDN}/${name}?ex=1`, proxyURL: `${MEDIA}/${name}?ex=1`, contentType: "image/png", size: 1000, width: 800, height: 600, ...extra });
const message = ({ attachments = [], embeds = [], stickers = [] } = {}) => ({ attachments: new Map(attachments.map((a, i) => [String(i), a])), embeds, stickers: new Map(stickers.map((s, i) => [String(i), s])) });

(async () => {
  // ⎯⎯ Finding them ⎯⎯ //
  let found = imagesIn(message({ attachments: [attachment("a.png"), attachment("notes.pdf", { contentType: "application/pdf" })] }));
  check("an image attachment is found, a pdf is not", found.length === 1 && found[0].url === `${CDN}/a.png?ex=1` && found[0].from === "theirs", JSON.stringify(found));

  found = imagesIn(message({ attachments: [attachment("big.png", { width: 3136, height: 1568, size: 9 * 1024 * 1024 })] }));
  const big = new URL(found[0].url);
  check("a big screenshot is asked of the proxy at 1568 on the long side", big.hostname === "media.discordapp.net" && big.searchParams.get("width") === "1568" && big.searchParams.get("height") === "784" && big.searchParams.get("ex") === "1", found[0].url);

  found = imagesIn(message({ attachments: [attachment("tall.png", { width: 1000, height: 1500, size: 5 * 1024 * 1024 })] }));
  check("one over the byte cap but not the size comes from the proxy as a webp, unresized", found[0].url === `${MEDIA}/tall.png?ex=1&format=webp`, found[0].url);

  const embeds = [
    { data: { type: "image" }, thumbnail: { url: "https://i.imgur.com/x.png", proxyURL: "https://images-ext-1.discordapp.net/external/abc/x.png", width: 400, height: 300 } },
    { data: { type: "gifv" }, thumbnail: { url: "https://media.tenor.com/y.png", proxyURL: "https://images-ext-1.discordapp.net/external/def/y.png", width: 200, height: 200 } },
    { data: { type: "article" }, thumbnail: { url: "https://news.example/z.png", proxyURL: "https://images-ext-1.discordapp.net/external/ghi/z.png", width: 200, height: 200 } },
    { data: { type: "rich" }, image: { url: "https://other.example/w.png", proxyURL: "https://images-ext-1.discordapp.net/external/jkl/w.png", width: 200, height: 200 } },
  ];
  found = imagesIn(message({ embeds }));
  check(
    "a pasted image link, a gif and another bot's picture are found through Discord's copy; an article thumbnail is not",
    found.map((f) => f.url.split("/")[4]).join() === "abc,def,jkl",
    JSON.stringify(found.map((f) => f.url))
  );

  found = imagesIn(message({ stickers: [{ format: StickerFormatType.PNG, url: "https://media.discordapp.net/stickers/5.png" }, { format: StickerFormatType.Lottie, url: "https://media.discordapp.net/stickers/6.json" }] }));
  check("a picture sticker is found, an animated vector one is not", found.length === 1 && found[0].url.endsWith("5.png"), JSON.stringify(found));

  found = imagesIn(message({ attachments: [attachment("r.png")] }), "reply");
  check("images from the replied-to message are marked as such", found[0].from === "reply");
  check("no message means no images", imagesIn(null).length === 0);

  // ⎯⎯ Fetching them ⎯⎯ //
  files = { [`${CDN}/a.png`]: PNG, [`${CDN}/b.jpg`]: JPEG };
  fetched = [];
  let images = await collectImages([{ url: `${CDN}/a.png`, from: "theirs" }, { url: `${CDN}/b.jpg`, from: "reply" }]);
  check("the type comes from the bytes", images.map((i) => i.mimeType).join() === "image/png,image/jpeg" && images[1].from === "reply", JSON.stringify(images.map((i) => i.mimeType)));
  check("the download is capped and may not be redirected off Discord", fetched[0].options.maxContentLength > 0 && typeof fetched[0].options.beforeRedirect === "function");
  let threw = false;
  try {
    fetched[0].options.beforeRedirect({ hostname: "evil.example" });
  } catch {
    threw = true;
  }
  check("a redirect to another site is refused", threw);

  fetched = [];
  images = await collectImages([{ url: "https://evil.example/a.png" }, { url: "http://cdn.discordapp.com/a.png" }, { url: "https://cdn.discordapp.com.evil.example/a.png" }]);
  check("nothing is fetched from outside Discord or over plain http", fetched.length === 0 && images.length === 0, JSON.stringify(fetched.map((f) => f.url)));

  files = { [`${CDN}/page.png`]: HTML, [`${CDN}/huge.png`]: Buffer.concat([PNG, Buffer.alloc(4 * 1024 * 1024)]), [`${CDN}/ok.png`]: PNG };
  images = await collectImages([{ url: `${CDN}/page.png` }, { url: `${CDN}/missing.png` }, { url: `${CDN}/huge.png` }, { url: `${CDN}/ok.png` }]);
  check("a page that is not an image, a failed download and one over the cap are skipped", images.length === 0, `${images.length} kept`);

  files = Object.fromEntries(["1", "2", "3", "4"].map((n) => [`${CDN}/${n}.png`, PNG]));
  fetched = [];
  images = await collectImages(["1", "1", "2", "3", "4"].map((n) => ({ url: `${CDN}/${n}.png` })));
  check("at most three, the same picture once", images.length === 3 && fetched.map((f) => f.url.slice(-5)).join() === "1.png,2.png,3.png", fetched.map((f) => f.url.slice(-5)).join());

  // ⎯⎯ Showing them ⎯⎯ //
  const blocks = imageContent([{ mimeType: "image/png", data: "eA==", from: "theirs" }, { mimeType: "image/jpeg", data: "eQ==", from: "reply" }]);
  check(
    "each image follows a line saying whose it is",
    blocks.length === 4 && /they sent/.test(blocks[0].text) && blocks[1].source.media_type === "image/png" && /replying to/.test(blocks[2].text) && blocks[3].source.data === "eQ==",
    JSON.stringify(blocks.map((b) => b.type))
  );

  console.log(failed ? `\n${failed} failed` : "\nall passed");
  process.exit(failed ? 1 : 0);
})();
