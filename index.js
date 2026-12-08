const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, downloadContentFromMessage } = require('@whiskeysockets/baileys');
const pino = require('pino');
const config = require('./config');
const axios = require('axios');
const yts = require('yt-search');
const ytdl = require('@distube/ytdl-core');
const fs = require('fs');

async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState('session');
  const sock = makeWASocket({
    logger: pino({ level: 'silent' }),
    auth: state,
    printQRInTerminal: false,
    browser: ["JENKWE-BOT", "Chrome", "1.0"]
  });
  sock.ev.on('creds.update', saveCreds);
  if (!sock.authState.creds.registered) {
    const phoneNumber = config.ownerNumber.replace(/[^0-9]/g, '');
    setTimeout(async () => {
      try {
        const code = await sock.requestPairingCode(phoneNumber);
        console.log("YOUR PAIRING CODE IS: " + code);
      } catch(e) { console.log(e); }
    }, 3000);
  }
  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect } = update;
    if (connection === 'open') {
      console.log("JENKWE-BOT PAIRED SUCCESSFULLY ✅");
      await sock.sendMessage(sock.user.id, { text: `*JENKWE-BOT PAIRED SUCCESSFULLY ✅*\n\nBot: JENKWE-BOT\nPrefix: j\nOwner: ${config.ownerName}\n\nType *jmenu* to see commands\n\n> JENKWE-BOT by Joshua` });
    }
    if (connection === 'close') {
      const reason = lastDisconnect?.error?.output?.statusCode;
      if (reason !== DisconnectReason.loggedOut) startBot();
    }
  });
  sock.ev.on('messages.upsert', async ({ messages }) => {
    const m = messages[0];
    if (!m.message || m.key.fromMe) return;
    const text = m.message.conversation || m.message.extendedTextMessage?.text || m.message.imageMessage?.caption || "";
    const from = m.key.remoteJid;
    const prefix = config.prefix;
    if (!text.startsWith(prefix)) return;
    const args = text.slice(prefix.length).trim().split(" ");
    const cmd = args[0]?.toLowerCase();
    const query = args.slice(1).join(" ");
    if (cmd === "menu") {
      await sock.sendMessage(from, { text: `*JENKWE-BOT MENU ⚡*\n\n*GENERAL*\n*jmenu* - Show menu\n*jping* - Bot speed\n*jowner* - Owner info\n*jinfo* - Bot info\n\n*AI & SCHOOL*\n*jai [question]* - Ask AI anything\n*jhomework [topic]* - Homework help\n*jjamb [subject]* - JAMB practice\n*jwaec [subject]* - WAEC practice\n\n*FUN*\n*jsticker* - Reply to image with jsticker\n*jplay [song]* - Download song\n*jquote* - Motivational quote\n*jjoke* - Funny joke\n\n> JENKWE-BOT - Learn. Play. Grow.` });
    }
    if (cmd === "ping") { await sock.sendMessage(from, { text: `Pong! ⚡ Speed: Fast\nJENKWE-BOT is online` }); }
    if (cmd === "owner") { await sock.sendMessage(from, { text: `*Owner: ${config.ownerName}*\nNumber: ${config.ownerNumber}\nBot: JENKWE-BOT` }); }
    if (cmd === "info") { await sock.sendMessage(from, { text: `*JENKWE-BOT*\nVersion: 1.0\nPrefix: j\nCreator: Joshua\nMade for Students in Nigeria 🇳🇬` }); }
    if (cmd === "ai") {
      if (!query) return sock.sendMessage(from, { text: `Use: *jai What is photosynthesis?*` });
      await sock.sendMessage(from, { text: `🤖 *JENKWE AI is thinking...*` });
      try {
        const res = await axios.post(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${config.geminiKey}`, { contents: [{ parts: [{ text: `You are JENKWE-BOT, a helpful friendly AI tutor for Nigerian students. Explain simply, with examples, in short clear English. Question: ${query}` }] }] });
        const answer = res.data.candidates[0].content.parts[0].text;
        await sock.sendMessage(from, { text: `🤖 *JENKWE-BOT AI*\n\n${answer}\n\n> Ask another with *jai*` });
      } catch(e) { await sock.sendMessage(from, { text: `AI is busy now. Check your GEMINI_API_KEY on Render and try again.` }); }
    }
    if (cmd === "homework") {
      if (!query) return sock.sendMessage(from, { text: `Use: *jhomework Maths - Solve 2x + 4 = 10*` });
      await sock.sendMessage(from, { text: `📚 *JENKWE is solving your homework...*` });
      try {
        const res = await axios.post(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${config.geminiKey}`, { contents: [{ parts: [{ text: `You are JENKWE-BOT, a Nigerian school tutor. Solve this homework step by step, simply, with explanation a JSS/SSS student can understand. Show final answer clearly. Homework: ${query}` }] }] });
        const answer = res.data.candidates[0].content.parts[0].text;
        await sock.sendMessage(from, { text: `📚 *HOMEWORK SOLUTION*\n\n${answer}\n\n> Need more? Type *jai* + question` });
      } catch(e) { await sock.sendMessage(from, { text: `Homework AI is busy. Try again in 1 min.` }); }
    }
    if (cmd === "jamb") {
      const subject = query || "English";
      await sock.sendMessage(from, { text: `🎓 *Generating JAMB ${subject} questions...*` });
      try {
        const res = await axios.post(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${config.geminiKey}`, { contents: [{ parts: [{ text: `Generate 5 real JAMB-style multiple choice questions for ${subject} for Nigerian students, with options A-D, and answers at the end.` }] }] });
        const answer = res.data.candidates[0].content.parts[0].text;
        await sock.sendMessage(from, { text: `🎓 *JAMB ${subject} PRACTICE*\n\n${answer}` });
      } catch(e) { await sock.sendMessage(from, { text: `JAMB AI busy, try again.` }); }
    }
    if (cmd === "waec") {
      const subject = query || "Maths";
      await sock.sendMessage(from, { text: `📖 *Generating WAEC ${subject} questions...*` });
      try {
        const res = await axios.post(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${config.geminiKey}`, { contents: [{ parts: [{ text: `Generate 5 WAEC-style theory + objective questions for ${subject} for Nigerian SSS students, with marking guide / answers at the end.` }] }] });
        const answer = res.data.candidates[0].content.parts[0].text;
        await sock.sendMessage(from, { text: `📖 *WAEC ${subject} PRACTICE*\n\n${answer}` });
      } catch(e) { await sock.sendMessage(from, { text: `WAEC AI busy, try again.` }); }
    }
    if (cmd === "sticker") {
      const quoted = m.message.extendedTextMessage?.contextInfo?.quotedMessage?.imageMessage;
      if (!quoted) return sock.sendMessage(from, { text: `Reply to an image with *jsticker* to make it a sticker!` });
      try {
        const stream = await downloadContentFromMessage(quoted, 'image');
        let buffer = Buffer.from([]);
        for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk]);
        await sock.sendMessage(from, { sticker: buffer });
      } catch(e) { await sock.sendMessage(from, { text: `Sticker failed, try another image.` }); }
    }
    if (cmd === "play") {
      if (!query) return sock.sendMessage(from, { text: `Use: *jplay Asake Lonely At The Top*` });
      await sock.sendMessage(from, { text: `🎵 *Searching for:* ${query}\n\nPlease wait... downloading...` });
      try {
        const search = await yts(query);
        const video = search.videos[0];
        if (!video) return sock.sendMessage(from, { text: `Song not found.` });
        await sock.sendMessage(from, { image: { url: video.thumbnail }, caption: `🎵 *${video.title}*\n\n👤 ${video.author.name}\n⏱️ ${video.timestamp}\n\n*Downloading audio...*` });
        const fileName = `./song-${Date.now()}.mp3`;
        const stream = ytdl(video.url, { filter: 'audioonly', quality: 'highestaudio' });
        const writeStream = fs.createWriteStream(fileName);
        stream.pipe(writeStream);
        writeStream.on('finish', async () => {
          await sock.sendMessage(from, { audio: fs.readFileSync(fileName), mimetype: 'audio/mpeg', fileName: `${video.title}.mp3` });
          await sock.sendMessage(from, { text: `✅ *Done!* Enjoy ${video.title}\n\n> JENKWE-BOT ⚡` });
          fs.unlinkSync(fileName);
        });
      } catch(e) { await sock.sendMessage(from, { text: `Music download failed. Try again or try another song.` }); }
    }
    if (cmd === "quote") {
      const quotes = ["Success is small efforts repeated daily - Kaizen ⚡", "Don't give up. Your future self is watching you.", "Study now, shine later. JENKWE-BOT believes in you!", "Small progress every day = Big success!"];
      await sock.sendMessage(from, { text: quotes[Math.floor(Math.random()*quotes.length)] });
    }
    if (cmd === "joke") {
      const jokes = ["Why did the student eat his homework? Because teacher said it was a piece of cake! 😂", "Why is Maths so sad? Because it has too many problems! 😂", "What do you call a fish without eyes? A fsh! 😂"];
      await sock.sendMessage(from, { text: jokes[Math.floor(Math.random()*jokes.length)] });
    }
  });
}
startBot();l