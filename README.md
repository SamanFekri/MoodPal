# MoodPal 🎭

MoodPal is your personal mood tracking companion on Telegram that helps you understand and monitor your emotional well-being over time. With an intuitive interface and powerful features, MoodPal makes emotional self-awareness simple and engaging.

<div align="center">
<h3 style="display: inline-block">Creator's Current Mood</h3>&nbsp;&nbsp;<img src="https://moodpal.samanfekri.me/user/82768138/mood/animated" width="64" height="64" alt="Creator's Mood" style="vertical-align: middle" />
</div>

## 🌟 Features

### Core Features
- **Mood Tracking**: Select your mood from a diverse range of emojis (18 different moods) and descriptions
- **Daily Reminders**: notifications to help you maintain consistent tracking
- **Mood Notes**: Add personal context to each mood entry
- **Privacy Controls**: Toggle between public and private mood visibility

### Analytics & Insights
- **Mood Radar**: Visual representation of your emotional patterns using radar charts
- **Time-based Reports**: Analyze your mood patterns over different time periods
- **Mood Categories**: Smart categorization of moods into 6 main categories:
  - Positive (Happy, Relaxed, Excited)
  - Motivated (Motivated, Naughty, Confused)
  - Anxious (Anxious, Overthinking, Nervous)
  - Negative (Disappointed, Sad, Overwhelmed)
  - Drained (Tired, Sick, Angry)
  - Calm (Neutral, Uncertain, Bored)

### Social Features
- **Mood Sharing**: Share your mood updates with friends
- **Follow System**: Connect with and follow other users' mood journeys
- **Community Channel**: Join the MoodPals community for support and interaction

### Embed Your Mood
Want to display your current mood on your website or blog? Use our animated mood display:
#### Webp
This method returns a webp file which could be heavy
```html
<img src="https://moodpal.samanfekri.me/user/${id}/mood/animated" />
```
#### Telegram animated sticker
```html
<!-- First, include the tgs-player.js script -->
<script src="https://moodpal.samanfekri.me/public/lib/tgs-player.js"></script>

<!-- Then use the mood-pal tag to display your TGS animation -->
<mood-pal src="https://moodpal.samanfekri.me/user/${id}/mood/tgs" class="yourclasses"></mood-pal>
```

The mood-pal element supports the following attributes:
- `src`: Path to your TGS animation file
- `class`: CSS class for styling the container

TGS (Telegram Sticker) format is a lightweight and faster alternative to WebP animations. It uses Lottie animations compressed with gzip, making it:
- Smaller file size compared to WebP
- Faster loading times
- Better performance on mobile devices
- Smoother animations
- Lower bandwidth usage

---
To get your personal embed code:
1. Open MoodPal bot on Telegram
2. Send the `/set_public` command
3. The bot will provide you with your personalized embed code ready to use

Available embed options:
- **Animated Mood**: Dynamic (WebP, TGS) animation of your current mood
  - WebP: Traditional animated image format
  - TGS: Lightweight Telegram sticker format (recommended)
- **Emoji Display**: Simple emoji representation of your mood state

Simply paste the provided code into your website or blog to get a live representation of your current mood state!

### 🧠 Personality Profile
- **Personality Tests** (`🧠 Personality Test` / `/personality_test`): six interactive one-question-at-a-time tests. Big Five (Mini-IPIP), Communication style, Thinking & decision style, Conversation & emotional style, Behavioral preferences, and Big Five facets (in depth). Progress is saved; you can cancel, continue or start over, and completed tests are marked ✅.
- **My Personality** (`🧠 My Personality` / `/my_personality`): view your profile, retake the test or reset the profile.
- **Evolves over time**: with your own OpenAI key set, your weekly mood notes are analysed and the profile is adjusted *gradually* (small, validated, bounded updates). Big Five traits are slow-changing; communication preferences adapt faster.
- AI replies use a compact personality context to adapt tone and length. It is never revealed unless you ask for your profile.
- ⚠️ This is an approximate self-report profile, **not a clinical or medical diagnosis**.

- **In the mini app**: you can take every test right there (one question at a time, resume later, cancel anytime), and a *Personality* tab shows your profile as an animated radar and trait bars, lists the tests, and lets you **share** it. Friends who follow your mood can tap your card to see it, and a public link (`/p/<token>`) shows a standalone card to anyone. Sharing is off by default.

### 💬 Talk
`💬 Talk` / `/talk` starts a supportive conversation with the AI companion, which responds the way a warm, experienced psychologist would: reflecting, asking one gentle question at a time, offering small realistic ideas. It also quietly screens every message for risk (self-harm, panic, hopelessness, …). On medium/high risk the reply focuses on immediate safety and adds a crisis footer.

Important, and stated to the user before every conversation:
- it is an **AI bot**, not a human and **not a therapist**; it can be **wrong** and is not accurate;
- it is **not** therapy, medical advice or a diagnosis;
- it runs on the **user's own OpenAI key** (`/set_openai_key`); messages are sent to OpenAI and stored so the chat has context.

**In the mini app.** A *Talk* tab holds the same conversation: one active session per person, shared with the bot, so a talk started in the app answers in the bot too and the other way round. It shows the same disclaimer up front, the crisis note under any medium/high-risk reply, and the "I'm an AI" reminder every 8 replies. Without a key it explains why and links to *Settings*. *End talk* ends it and, like `/end_talk`, refines the profile and memory in the background. A failed reply saves nothing, so the message goes back into the box to send again. Endpoints: `GET /api/me/talk`, `POST /api/me/talk/start`, `POST /api/me/talk/message { text }` (up to 2000 characters), `POST /api/me/talk/end`.

Mood notes keep working exactly as before: outside a conversation, text is saved as a note (with a *💬 Talk about it* button). `🛑 End talk` / `/end_talk` ends the conversation (it also ends after 2 idle hours). What the user said is then used to gradually refine their personality profile. This also happens when a conversation ends by going quiet. *Personality → Learned from your talks* lists the traits conversations have moved: each trait's current %, the total change from talks (+/−), how many talks touched it, and (only for you) the line that prompted the latest change.

### 🤖 Shared AI key (Admin → AI)
Talk, the weekly AI insight, Talk memory and personality learning need an AI key. Each person's **own OpenAI key** (Settings or `/set_openai_key`) is always used first, with no limits. Everyone else uses the **shared key** an admin sets in the mini app under *Admin → AI*:

- **Provider:** Google Gemini (default), OpenAI or Anthropic Claude. Gemini goes through Google's OpenAI-compatible endpoint; Claude through the official `@anthropic-ai/sdk`, with server-side refusal fallbacks on Opus 5.5 / Sonnet 5.5 (`src/ai/providers.js`). Free Gemini models (tested with a real key, Nov 2026): `gemini-3.5-flash-lite` (default, about 1s) and `gemini-flash-lite-latest` answer reliably; `gemini-3.6-flash` works but is slow; `gemini-3.8-flash` is often busy (503). A busy Gemini model (503, 429, 5xx or a timeout) automatically falls back to Flash-Lite. On Google's free tier, prompts may be used to improve Google's products; a paid key keeps them out.
- **Key:** checked with the provider before it's saved, stored encrypted (`app_config.ai_api_key`), shown only as its last 4 characters.
- **Limits** (only for people on the shared key): Talk messages per person per day (default 20, resets at midnight in their timezone) and all requests per day for the whole bot (default 1,000, 0 = no cap). The weekly insight, memory and personality learning don't use a person's Talk messages but count toward the daily cap, and stop quietly when it's reached. Admin tools (characteristics, note translation) fall back to the shared key and are counted, never blocked. Usage is in `ai_usage` and on the same screen (today, this month, most active today).
- **What people see:** Talk works without a key of their own and says which AI answers and how many free messages are left; at the limit it tells them (in their language) when it resets and that their own key removes the limit. *Settings → AI* shows whether they're on their own key, the shared AI, or none.

### ⚙️ Settings (mini app)
A *Settings* tab lets each user add their own OpenAI key (verified once, stored encrypted, shown masked) and pick the model Talk and the weekly insights use. The default is `gpt-5.6`; any model id can be typed in.

**Who has a key (admin).** *Admin → Filters → OpenAI key* shows everyone, only people who saved their own key (*Has a key*), or only people who haven't (*No key*). People with a key get a small 🔑 on their row. Only whether a key is saved is ever sent, never the key (`GET /api/admin/users?key=with|without`).

**Translate notes (admin).** In a person's profile, each mood note in *Moods* has a *Translate* button that shows it in English with the detected language (*English · from Persian*). Nothing is translated until the admin taps the button. With `GOOGLE_TRANSLATE_API_KEY` set, notes go to Google Cloud Translation (free up to 500k characters a month; the Google Cloud project needs billing turned on). Otherwise OpenAI translates them, on `OPENAI_API_KEY` or else the admin's own key, the same as *Characteristics*. When neither is available the button is hidden. Translations are cached in memory, so tapping the same note again costs nothing (`POST /api/admin/moods/:moodId/translate`).

### 📱 Home screen widget
A Telegram mini app can't create a home-screen widget by itself: Telegram's *Add to home screen* (Bot API 8.0+) only adds an app icon. A real widget needs a widget app on the phone, so MoodPal draws the widget picture and a widget app shows it. That's [Scriptable](https://scriptable.app) on iPhone, whose widgets are real iOS widgets, and any widget app that shows a picture from a link on Android (for example KWGT).
- **Widget builder**: from the *Home screen widget* card on the Friends tab, or *Settings → Home screen → Make one*. Pick a size, *Small* (up to 4 people), *Medium* (up to 6) or *Large* (up to 9). Pick who: *You* and any friends, in the order tapped, or *Newest friends*. A live preview shows the picture at the widget's shape. *Copy iPhone script* gives a ready Scriptable script for that size; *Copy link* is for Android.
- The picture (`GET /w/:token/widget.png?size=small|medium|large&people=me,<telegramId>,…` or `people=friends`) is drawn with `sharp` in `src/widget/render.js`: one person fills the widget, more are laid out in a grid that fits the size. The first links (`/w/:token/me.png`, `/friends.png`, `/friend/:telegramId.png`) keep working.
- Links are off until the person turns them on. They carry a secret token (`user.widget_token`, never sent in user data), can be replaced (*New links*, old ones stop working) or turned off. A friend only appears while they share their mood with the owner (otherwise *Not shared*), and notes are never drawn. Endpoints: `GET|POST|DELETE /api/me/widget`.
- *Settings → Home screen → App icon* is Telegram's own shortcut. It only shows when the Telegram app supports it.

### 🕸 Follow graph
*Admin → Graph* draws who can see whose mood: one node per person (their latest mood as the emoji on a mood-tinted circle, size by how many connections they have, a dashed red ring if blocked) and an arrow from a follower to the person they watch; two-way links curve apart and are tinted purple. It's interactive: drag the background (or pinch / scroll) to pan and zoom, drag people to untangle them, find someone by name, and toggle ⇄ to keep only two-way links. Tapping someone focuses them: outgoing links turn blue, incoming green, both animate in the direction they point, everyone else dims, and a card lists both sides (tap a name to jump to them). Double-tap opens their profile. The layout is a small deterministic force simulation drawn as inline SVG, so the same data always produces the same picture and no charting library is needed. Large graphs are capped to the busiest 400 people.

**Profiles (admin).** A profile opened from *Admin* has three tabs: *Moods* (the full history with notes), *Personality*, and *Connections*. *Connections* is admin only: a small graph with the person in the middle, the people whose mood they can see on one side, the people who can see theirs on the other, and mutual links on top, followed by both lists with since-when. Tapping anyone opens their profile (with a *Back* link to retrace your steps), and *Show in the full graph* jumps to them in *Admin → Graph*. It is served by `GET /api/admin/users/:telegramId/connections`, which only admins can call; mood notes are never included.

**Characteristics (admin).** A fourth profile tab, *Insights*, has a *Calculate characteristics* button (*Recalculate* once there is one). After a confirmation, the server sends that person's personality profile, their last 150 mood check-ins with notes (in their timezone), and their Talk memory notes to OpenAI. Their name, username and ids are left out. It also gets their MBTI-style type with how strongly each letter came out, and the traits Talk learned from their conversations (current value, how far talking moved them, and what they said). The type only counts as supporting context, and how they actually talk outweighs their test answers. The answer is a few characteristics picked from a fixed list of 16 (*Straight Shooter*, *Needs a Soft Landing*, *Independent*, *Planner*…), each with a confidence, the evidence behind it, how to communicate with them and an example line. It also includes an overall guide: best approach, do, avoid, and things you could say. The server keeps only catalog characteristics with evidence and at least 50% confidence, and removes any sentence with a clinical label (depression, ADHD, anxiety disorder, personality disorder…). With too little data the result is *Insufficient evidence*. A person with no data at all never reaches OpenAI. Every run is saved (`characteristic_analyses`) and earlier ones can be reopened. OpenAI is called only when an admin clicks, never when moods or notes are added. The key is `OPENAI_API_KEY` from `.env` if set, otherwise the requesting admin's own saved key; the model is `OPENAI_MODEL`, else the admin's chosen model. The key never leaves the server. Endpoints: `GET /api/admin/users/:telegramId/characteristics`, `GET …/characteristics/:analysisId`, `POST /api/admin/users/:telegramId/calculate-characteristics`.

### ⏰ Mood reminders
The bot sends each person a mood picker in their own chat with the bot, twice a day by default. The two default times come from `CRON_JOB_TIME` in `.env` (`* 7,21 * * *` → 07:00 and 21:00), in `REMINDER_TIMEZONE` / `TZ` (else UTC). In *Settings → Mood reminders* people can turn reminders off, move them, or add more (up to 5 a day unless the admin lowers the cap). Reminders fire in the person's own timezone. In the bot, `/reminders` and the 🔕 button under a reminder turn them off. A reminder is skipped if the person logged a mood in the last couple of hours.

Delivery goes through a queue (`reminder_jobs`), so a lot of people with the same time never floods Telegram. Every 30s the scheduler queues whoever is due (at most once per person and time slot). Every second the worker sends at most *send speed* messages (10/s by default). A `429` from Telegram pauses the whole queue for the time Telegram asks. A person who blocked the bot is marked *can't be reached* and isn't retried until they message the bot again. A reminder that couldn't go out within the grace window (2h) is dropped instead of arriving at an odd hour. The queue is left out of backups, and its entries expire after 14 days.

*Admin → Reminders* holds the master switch, the default times and timezone, the per-person cap (1–5), the send speed, the grace window and the "just logged" window. It also shows live queue numbers (waiting, sent, skipped with reasons, failed), the last failures, and buttons to send yourself a test reminder or drop everything waiting.

### 😊 Set your mood in the mini app
*Update mood* (or *Set my mood*) on the Friends tab opens a picker with the same 18 moods as the bot, plus an optional note. The mood is saved right away (`POST /api/me/mood { code, note? }`), the "Your mood" card updates, and the bot posts it in the chat the same way it does for a mood picked there: the mood's name and emoji, then "note saved" with *💬 Talk about it* if a note was written, or the usual prompt to add one. If the bot can't reach the chat, the mood is still saved. *Or pick it in the bot chat* keeps the old way, where the bot posts its picker and the mini app closes. The list comes from `GET /api/moods`.

**Settings tabs.** The mini app's Settings are split into *Friends*, *Support*, *AI*, *Reminders* and *Home screen*; the last one used is remembered on the device.

**Olaf channel.** Each user card the bot posts to the Olaf channel has *📊 See moods* next to *👤 View Profile*. It's a `https://t.me/<bot>?startapp=u_<telegramId>` link that opens the bot's main mini app; for an admin, the app goes straight to that person's profile (Admin → their moods).

### ✨ Year in Moods
A short video of someone's year, made for an Instagram story: 1080×1920, about 22 seconds, H.264, no music (people add their own in Instagram). Scenes:
- **Intro:** "<name>'s 2026 in moods" with their top mood's sticker.
- **Their year in numbers:** moods logged, days checked in, longest streak.
- **Mood of the year**, with its share.
- **Mood mix:** the six mood groups as bars.
- **Month by month:** each month's most common mood sticker.
- **Best and toughest month:** at least 3 moods that month.
- **Outro:** MoodPal and the bot link.

Everything is counted in the person's own timezone. The stickers really animate, using each mood's webp frames. Content stays inside Instagram's safe area. Frames are drawn with `sharp` and encoded with the bundled `ffmpeg-static` (`src/yearly/render.js`); stats are in `src/yearly/stats.js`.
- **Who gets it.** *Admin → ✨ Year* has *Available to everyone*. When it's off (the default), only admins can make one, to test it. When it's on, everyone gets *✨ 2026* in the bot menu (menus refresh on their next message), a card on the mini app's Logs tab, `/mood_2026`, and `t.me/<bot>?start=year`. Turning it on for a year the first time sends everyone one message through the broadcast queue, with a *✨ Get my 2026* button. The admin can also pick the year.
- **Delivery.** The bot sends the video with *"Save the video and share it to your Instagram story…"* and the bot link. A progress message counts up while it's made. Videos render one at a time (about a minute each); asking again while one is being made joins that job. A made video is kept as its Telegram `file_id` (`yearly_videos`) and sent again instantly while the person's moods for that year haven't changed (or for 6 hours). A video needs at least 5 moods that year; with fewer, the bot explains.
- **Admins** can make anyone's video from their profile (*✨ Year in moods*); it arrives in the admin's own chat, marked as a preview. *Admin → ✨ Year → Who asked* lists everyone who asked for theirs (20 a page, newest first) and what happened: got it, too few moods, asked before it opened, failed, or stopped by a server restart. *Get video* sends the admin the exact video that person got; *Make it* makes theirs now, only for the admin. API: `GET /api/admin/yearly/requests?page=N`, `POST /api/admin/yearly/requests/:id/video`. API: `GET|POST /api/me/yearly`, `GET /api/admin/yearly`, `POST /api/admin/yearly/settings { enabled?, year? }`, `POST /api/admin/users/:telegramId/yearly`.

### ✏️ Nicknames
On a friend's profile in the mini app, *✏️ Nickname* sets a private name for them, like "Mom". Only the person who set it sees it; the friend is never told. It shows everywhere in the mini app (the Friends grid and profile, *Who can see my mood*, the support lists, the share step) with the real name kept under it on the profile. It's also used in bot messages that person gets: the share checklist, support messages, hugs and invitations. Admin views always show real names. A nickname can be set only for someone connected either way, up to 32 characters; an empty name goes back to the real one. Stored in `nicknames` (`src/nicknames/service.js`); API `PUT /api/friends/:telegramId/nickname { name }`.

### 💛 Emotional support network
Friends can look out for each other on hard days. Everything lives in `src/support/service.js`; the bot and the mini app share it.
- **Support friends.** In *Settings → Support network*, people pick up to 3 support friends from the people they share moods with, in either direction. Each one gets an invitation in the bot (*💛 Yes, I'm in* / *Not now*), or sees it as a card on the mini app's Friends tab. Only friends who said yes get automatic messages. A friend's profile in the mini app also shows where they stand: *💛 Ask to be my support friend*, *Waiting for them to answer* (*Cancel*), *is your support friend* (*Remove*), or, if they asked you, *Yes, I'm in* / *Not now*. Either side can end it at any time: removing someone is quiet, while stopping as a supporter tells the other person. After a *Not now*, the same person can't be asked again for a week.
- **Automatic messages (on by default, existing users included).** After a hard mood, support friends who said yes get a short, kind message. With no accepted support friend, nobody gets anything. When it goes out is configurable, in any combination: *right away*, *when it keeps happening* (2–5 hard moods within 6–48 hours), or *after hard days in a row* (2–5 days in the person's own timezone; a day counts as hard when at least half its moods are). Other settings: *Wait before sending* (no wait up to 2 h; dropped if a better mood comes in meanwhile), *At most once every* 3–24 hours per friend, and *Which moods count as hard* (sad, disappointed, overwhelmed, anxious, overthinking, nervous and angry by default). There's never more than one waiting alert per friend, which a unique index guarantees.
- **Sharing by choice.** After a hard mood, MoodPal asks *"Would you like to share how you're feeling with a friend?"*. In the bot it's a checklist: tapping a friend only ticks them (⬜ ↔ ✅, with *Select all*), and *💛 Notify N friends* sends to the ticked ones. In the mini app it's a step right after saving, with the same tick-and-share list. Either way people can skip. A mood can be shared once per friend within a day of being logged. This works whether or not automatic sharing is on, and can be turned off.
- **What friends get.** A warm message (right away, *N hard moods in H hours* or *N hard days in a row*) with *💬 Message <name>* when the person has a username, and *🤗 Send a hug*. A hug sends *"<name> sent you a hug"*, once per message. Only the mood is ever shared, never notes. Anyone can turn off *Get support messages from friends*.
- **Delivery.** `support_alerts` is the queue, the cooldown record and the history. A worker (`support.start()`, every 20s) sends the alerts whose delay is over, so it works with the mini app closed. Before sending, it checks again: automatic sharing still on, the friend still accepted and still receiving, and the person not feeling better. A friend who blocked the bot is marked *failed* (`unreachable`), with no retries and no crash. `support_contacts` holds the invitations.
- API: `GET /api/me/support`, `POST /api/me/support/settings`, `POST|DELETE /api/me/support/contacts[/:telegramId]`, `POST /api/me/support/supporting/:invitationId { accept }`, `DELETE /api/me/support/supporting/:telegramId`, `POST /api/me/support/share { mood_id, telegram_id }`. `POST /api/me/mood` also returns `share` (the friends to offer) for hard moods.

### 📥 Export my moods
Anyone can get their whole mood log as a CSV (opens in Excel, Numbers or Google Sheets): one row per mood with Date, Weekday, Time (in their own timezone), Timezone, Mood and Note, oldest first. From the bot: `/export` or the *📥 Export* keyboard button. From the mini app: *Logs → Export*. Either way the file arrives in their chat with the bot (`POST /api/me/export`). One export per minute per person.

### 🤝 Following, follow back and unfollow
When someone allows a friend to see their mood, both get a one-tap offer to share the other way (*Let Ada see my mood too* shares right away; *Ask to see Sam's mood* sends the usual Allow / Reject). Unfollowing is quiet (nobody is notified): on a friend's profile in the mini app, *Unfollow* (stop seeing their mood), *Hide my mood from …* (stop them seeing yours) and *Unfollow each other*; *Settings → Who can see my mood* lists everyone who sees yours, each with *Remove*; in the bot, `/friends` shows both lists with the same buttons. API: `DELETE /api/friends/:telegramId`, `GET /api/me/followers`, `DELETE /api/me/followers/:telegramId`.

### 📜 Friends' mood history
Opening a friend from the Friends page shows two tabs: *Mood log* (their past moods, newest first, 30 at a time) and *Personality*. Only people who follow you can see your log (`GET /api/friends/:telegramId/moods`). *Settings → Friends can see my mood history* (`is_mood_log_shared`, on by default) hides it; *Include my notes* (`is_mood_notes_shared`, off by default) decides whether your notes show with it.

### 🧠 Talk memory
Talk knows what a friend would: your personality profile, your last mood check-ins (up to 8 from the past 14 days, with their notes, in your timezone), and short notes about what matters to you. Every 6 messages, and when a conversation ends, the model reads your new messages next to the current notes and adds, updates or removes notes (on your own OpenAI key). At most 100 notes are kept (`user_memories`); when full, the least important and stalest go first. *Settings → What MoodPal remembers* shows them, lets you forget one or everything, and turns memory off (`memory_enabled`), which also stops Talk from using the notes. Talk replies are short and human, and the bot never suggests anything that could harm the user or anyone else.

### 🌍 Timezones
Everyone can set their own timezone (stored as `user.timezone`; unset means the admin's default). In *Settings → Timezone* you search by city or UTC offset (`Tehran`, `new york`, `+3:30`) and see each zone's offset and current local time, or tap *Use this device*. The mini app also fills in the device's zone the first time someone sets up reminders. In the bot, `/timezone Berlin` sets it right away; `/timezone +2` offers the matching zones as buttons, and `/timezone` alone shows the current one. Reminder times in the app read in that timezone, and admins see each person's timezone and local time on their profile.

### 🌐 Languages
MoodPal speaks English (the default), Farsi and Russian. Each person picks theirs with `/language` or the 🌐 Language button in the bot, or in *Settings → Language* in the mini app; the choice is stored as `user.language` and applies everywhere. New users start in their Telegram app's language when it's Farsi or Russian, English otherwise. The link `t.me/<bot>?start=language` opens the bot straight at the language picker (handy for announcements). The bot's messages, menu, mood names, report chart, export file, reminders, support alerts and personality tests (questions, traits and the 16 Moodlings) all follow it, and so does Telegram's command menu. Messages sent to someone else (a follow request, a support alert, a hug) go out in the recipient's language. Talk and the weekly AI insight answer in the chosen language. The mini app switches to right-to-left for Farsi and shows dates in the Persian calendar.

Texts live in `src/i18n`: `en.js`, `fa.js` and `ru.js` for the bot (same keys; a missing one falls back to English), `personality/<lang>.js` for tests and characters, and `miniapp/<lang>.js` for the mini app (keyed by the English text, served as `/i18n/<lang>.json`). `test/i18n` checks the languages stay in step. Admin screens, broadcasts and the whole Year in Moods feature (the video, its bot messages and its card in the mini app) stay English.

### Which Moodling are you? (MBTI-style test)
A fun, 24-statement personality test inspired by the MBTI framework (not a scientific or clinical assessment). It is one more test in the personality catalog (`mbti`), so it runs in the mini app and in the bot like the others, and progress is saved as you go. Four traits (`mbti_extraversion`, `mbti_intuition`, `mbti_feeling`, `mbti_perceiving`, 0..1 towards E / N / F / P) give the four letters; a perfect tie leans E, N, F or P. Only the test sets them: conversations never move them.

Each of the 16 types has a cartoon character, the *Moodlings* (e.g. ENFP is Pip, The Spark). All of their data (name, title, tagline, description, strengths, tendencies, fun traits, example behaviors, colors) and their art live in `src/public/ui/mbti.js`, which the app, the server and the bot all load. The art is drawn as SVG from shared parts (body shape, eyes, mouth, headwear, prop, pose), so the cast shares one style; each character breathes, blinks and sways in a slow idle loop. Small icon characters stand in for emoji on the letters, the four groups and the result sections.

After the test the app reveals the character with confetti: the four letters with a bar per pair, strengths, tendencies, fun traits and "you, probably" behaviors, the whole cast to browse, and *Retake test*. *Share my result* uses Telegram's share sheet in the mini app and the Web Share API in a browser (else it copies the text and link); *Copy link* and *Save card* (a 1080×1350 image) are there too. The link is `/result/<TYPE>` (e.g. `/result/ENFP`): anyone can open it, it has link-preview tags for that character, and *Take the test* opens the bot with `?start=mbti`, which starts the test. The bot also sends the result and the link when someone finishes the test in chat.

*Personality → Meet the Moodlings* shows all 16 characters; tapping one opens its full card. Friends who follow your mood see your character: a type chip on your card in their Friends grid and a character card on your profile (even if the rest of your personality stays private). *Settings → Show my Moodling to friends* (`is_mbti_shared`, on by default, `POST /api/me/settings/privacy`) hides it from friends and from your public personality link; you and admins still see it. On short phones the test screen scrolls, and Telegram's swipe-to-close is paused while the test is open.

### 📣 Broadcast
*Admin → Broadcast* sends one message to every user: text, a photo, video, GIF, audio or any file (up to 50 MB), with an optional caption and link button. A file is uploaded to Telegram once, into the admin's own chat (which doubles as the preview), and everyone gets it by `file_id`. *Send test to me* delivers the exact message only to the admin. *Who gets it first* picks the send order: most recently active (default), least recently active, newest users or oldest users. Delivery goes through a queue (`broadcast_deliveries`) at a capped speed (15/s by default, set on the same screen); reminders run at 10/s beside it, and a 429 from Telegram pauses both. People who blocked the bot are skipped and marked unreachable. The screen shows live progress (sent, failed, skipped, waiting) and can stop a broadcast mid-way. The queue is left out of backups so a restore can never re-send anything. Any earlier broadcast can be sent again from its row. *Send again* reuses the same text, media (by its Telegram `file_id`, no re-upload) and button, and goes to everyone or only to people who didn't get it (joined since, failed or skipped), in any order (`POST /api/admin/broadcasts/:id/resend { audience: 'everyone'|'missed', order }`). It can't be used while the original is still sending. *Edit & resend* loads it back into the composer to change it or send yourself a test first. Two switches choose where a new broadcast goes, both on by default: *Send to users* (everyone's chat, through the queue) and *Post in the channel* (one post in the main channel, `MAIN_CHANNEL_ID`, right away). Either can be turned off, not both (`to_users` / `to_channel` on `POST /api/admin/broadcasts`). If the channel post fails, or no channel is set up, the users still get it and the row says what happened to the channel. Re-sends and the Year in Moods announcement go to users only. A broadcast can be written per language: the composer has *English*, *فارسی* and *Русский* tabs, each showing how many people use that language. English is the base message and is required. A Farsi or Russian version is optional, and each part of it (text, attachment, link button) falls back to the English one when it's left empty, so someone gets their language's text under the English video if only the text was translated. People are sent the version for the language they use (no language set = English); the channel gets the English one. *Send test to me* sends the English message and every language version you filled in (`variants: { fa: {...}, ru: {...} }` on the API). *Sent* lists every broadcast ever sent, newest first, 10 a page (*Newer* / *Older*), each with its progress, *Send again* and *Edit & resend* (`GET /api/admin/broadcasts?page=N` returns `page`, `pages` and `broadcasts_total`).

### 💾 Backup, restore and health checks
The *Admin → Backup* sub-tab talks to [GotYouBro](https://gotyoubro.samanfekri.me/api/docs), which forwards files and alerts to Telegram.

- **Daily backup**: paste the service token (stored encrypted), pick a time of day and a timezone, and the bot uploads a backup every day. "Back up now" runs one immediately.
- **Format**: one zip per part, containing a `manifest.json` plus one NDJSON file per collection, written as MongoDB Extended JSON so ObjectIds and Dates round-trip exactly. A backup larger than 45 MB is split into several zips, each uploaded separately with its own idempotency key, and every part records `part`/`total_parts`.
- **`app_config` is never backed up**, so restoring an old dump cannot overwrite the token or the schedule.
- **Restore**: pick one or more backup zips in the same tab. *Preview* reports what would be written without touching the database; *Merge* upserts by `_id` and leaves everything else alone; *Replace* empties each collection in the backup first. A malformed file is rejected before anything is written.
- **Health check**: an on/off toggle with an interval. The bot pings the service on that schedule, and GotYouBro alerts you on Telegram if a ping is missed.

A backup contains every user's moods, notes and personality data, so treat the files and the token as sensitive.

Icons in the mini app are [Lucide](https://lucide.dev) line icons, served by the app itself: `scripts/build-icons.js` copies only the ones in use into `src/public/lib/vendor/icons.js`. To use a new one, add its name there and run `yarn icons`, then write `<ui-icon name="…">`.

### 🛡️ Admin
An admin can see every user in the mini app's *Admin* tab, paginated, with their latest mood and note and a Moodling type chip on each row. Next to the search box, *Filters* opens a sheet: status (everyone, people you follow, blocked, admins), latest mood (with or without a note), Moodling (one of the 16 characters, or anyone who took the test) and a personality trait (searchable, any/low/mid/high), with a live "Show N people" count. Active filters show as chips under the search box (tap to remove), beside a sort menu: last active, latest mood, number of moods, join date or name. Every sort works both ways (a ↑/↓ button next to it, or *Order* in the menu): most recent / most / newest first by default, A to Z for names (`dir=asc|desc`). Above the search, two numbers show how many people were active (any bot message or mini app visit) in the last 24 hours and the last 7 days, across all users. The choice is remembered on that device. API: `GET /api/admin/users?sort=&status=&notes=&mbti=&trait=&min=&max=` (`count=1` returns only the total). Tapping a user shows their personality radar (regardless of their sharing setting), their paginated mood/notes history, and lets the admin add or remove them as a friend, or **block** them. A blocked user is ignored by the bot (no handler runs for their messages) and refused by every mini app endpoint; admins cannot be blocked. Admins are chosen by hand in the database:
```js
db.users.updateOne({ id: <telegram user id> }, { $set: { is_admin: true } })
```

The trait catalog, tests and questions live in the database (`personality_traits`, `personality_tests`, `personality_test_questions`) and are seeded automatically at start-up or with:
```bash
yarn migrate:personality
```
New traits or tests can be added by inserting documents into those collections (or extending `src/personality/catalog.seed.js` and bumping `version`).

**Languages.** In *Admin → Users* each row shows the language the bot speaks to that person (🇬🇧 EN, 🇮🇷 FA, 🇷🇺 RU), their profile says *Bot language*, and a row above the list counts how many people use each language.

### 📱 Apps, email login and linked accounts
MoodPal is ready for apps beyond Telegram (iOS, Android, web). An account is a MoodPal user with one or more **logins**: Telegram, email (Apple and Google later). The bot and the mini app work exactly as before; nothing here needs to be set up for them.

- **Sign in:** with Telegram from an app (the app opens `t.me/<bot>?start=login_…`, the bot asks *Sign in on Pixel 9?*, Yes signs the app in), with a 6-digit email code, or, inside Telegram, by trading the mini app's `initData` for tokens. Apps get a short access token (`Authorization: Bearer …`) and a refresh token that rotates on every use; a refresh token used twice ends that session. Settings → sessions lists devices and signs any of them out.
- **Telegram people add an email:** in the bot `/email you@example.com`, then `/email 123456`, or from the mini app (`POST /api/me/account/email/start` + `/verify`). Then they can sign in to any MoodPal app with it, into the same account.
- **Email people connect Telegram:** the app asks for a link (`POST /api/v1/me/account/telegram/start`), the bot asks *Connect this Telegram?*, Yes makes them one account.
- **Both already have accounts:** after proving both (the email code, the Telegram tap) they are merged. The Telegram account stays (its bot chat, reminders and friends are tied to it); moods, friends, nicknames, tests, chats, support contacts and sessions move over, duplicates are dropped (following the same friend twice, following yourself), the richer personality profile is kept. The old account is left as a tombstone pointing at the new one, so its old app sessions and links keep working. Each merge is recorded in `account_merges`. Two accounts that each have a Telegram are never merged.
- **Removing a login** is allowed unless it's the last one. Removing Telegram frees that Telegram: next time they write to the bot it starts a fresh account. Every link, unlink and merge is announced on every channel the person has (Telegram, app inbox, push, email).
- **App accounts without Telegram** get everything Telegram people get, in their app inbox (`GET /api/v1/me/inbox`, files behind signed links that expire) and by push (`PUSH_PROVIDER=expo`, devices register at `POST /api/v1/me/devices`): reminders, exports, the weekly review (chart and AI note) and their Year in Moods video (same queue, progress at `GET /api/v1/me/yearly`, the made video kept and reused like the Telegram one).
- **Deleting an account** (`DELETE /api/v1/me` with `{ "confirm": "DELETE" }`) removes everything of it.

The API for apps is the mini app's API at **`/api/v1`** (the same routes are still served at `/api`), described in [`docs/openapi.yaml`](docs/openapi.yaml) (also served at `/api-docs/openapi.yaml`). Anywhere a path takes a Telegram id, a MoodPal user id works too, and user objects carry `user_id`. Writes can carry an `Idempotency-Key` (a retried mood is saved once), apps send `X-App-Version` (older than `MIN_APP_VERSION` gets `426`), app tokens and anonymous calls are rate limited, and `ALLOWED_ORIGINS` limits which websites may call the API from a browser. `/u/<id>` is a shareable profile link, and `/.well-known/apple-app-site-association` / `assetlinks.json` turn on when `APPLE_APP_ID` / `ANDROID_APP_ID` + `ANDROID_SHA256` are set.

**Identity migrations** run by themselves at start-up (each once, recorded in the `migrations` collection, safe to run again): every existing user gets their Telegram login, and the old unique index on the Telegram id is replaced by one that allows email-only users. By hand:
```bash
node src/migrations/run.js --dry-run     # what would change
node src/migrations/run.js               # run what hasn't run
```

## 🛠 Technical Stack
- **Bot Framework**: Built with Telegraf.js for reliable Telegram integration
- **Database**: MongoDB for robust data persistence
- **Containerization**: Docker for easy deployment and scaling
- **Security**: Implements best practices for data protection
- **Scheduling**: Cron jobs for automated reminders and analytics

## 📁 Project Structure
```
src/
├── bot.js                 # Main bot initialization
├── commands/             # Command handlers
│   ├── start.js
│   ├── set_mood.js
│   ├── help.js
│   └── analytics.js
├── callbacks/           # Callback handlers
│   ├── saveMood.js
│   └── moodAnalytics.js
├── constants/          # Application constants
├── middlewares/        # Custom middlewares
├── models/            # Database models
└── db.js              # Database configuration
```

## 🚀 Getting Started


### Prerequisites
- Node.js (v14 or higher)
- MongoDB
- Docker (optional)
- Telegram Bot Token

### Installation
1. Clone the repository
```bash
git clone https://github.com/yourusername/moodpal.git
cd moodpal
```

2. Install dependencies
```bash
npm install
```

3. Configure environment variables
```bash
cp .env.example .env
# Edit .env with your configuration
```

4. Start the bot
```bash
npm start
```

### Docker Deployment
Images are built on GitHub Actions (`.github/workflows/docker-images.yml`) on every push to `main` (merging a pull request counts; pull requests into `main` only build, as a check), and pushed to `ghcr.io/samanfekri/moodpal-bot` with the tags `latest` and `sha-<short commit>`. The server only pulls and runs them.

One time on the server, log in to the registry with a GitHub token that has `read:packages` (needed while the package is private):
```bash
echo <token> | docker login ghcr.io -u <github-username> --password-stdin
```

MongoDB runs as its own Compose project (container `shared-mongodb`, network `shared-db`, auth on). Start it first; the bot joins `shared-db` and connects by container name, so in `.env`:
```bash
MONGODB_URI=mongodb://<user>:<password>@shared-mongodb:27017/moodpal?authSource=admin
```

Deploy (pulls the newest `latest` every time, settings come from `.env`):
```bash
docker compose up -d
```

Roll back to an earlier build (the tag is on the commit's Actions run and on the package page):
```bash
IMAGE_TAG=sha-1a2b3c4 docker compose up -d
```

To build on this machine instead of pulling:
```bash
docker compose -f docker-compose.yml -f docker-compose.build.yml up -d --build
```

**Transactions (recommended).** Merging two accounts runs in a MongoDB transaction when the database is a replica set; on a standalone server it still works, step by step. To turn the shared MongoDB into a one-node replica set, start it with `--replSet rs0` (in its compose file: `command: ["--replSet", "rs0", "--keyFile", "/data/keyfile"]`; with auth on, a key file is required, `openssl rand -base64 756 > keyfile && chmod 400 keyfile`), then once:
```bash
docker exec -it shared-mongodb mongosh -u <user> -p <password> --eval 'rs.initiate({ _id: "rs0", members: [{ _id: 0, host: "shared-mongodb:27017" }] })'
```
and add `&replicaSet=rs0` to `MONGODB_URI`. Back up first (Admin → Backup).

**Running in parts.** One container does everything by default (`ROLE=all`). When that's not enough, `ROLE` splits it: `api` (the HTTP server, can run several copies behind a proxy), `bot` (Telegram polling, exactly one) and `worker` (reminders, weekly reviews, broadcasts, support alerts, Year in Moods, backups, the channel post; exactly one, the Year in Moods queue lives in its memory):
```bash
docker compose -f docker-compose.yml -f docker-compose.split.yml up -d
```
Year in Moods asked for from the mini app is made by the process that got the request, so with several `api` copies keep one, or expect each to render its own.

### Tests
```bash
yarn test
```
Uses Node's built-in test runner and an in-memory MongoDB (set `MONGODB_TEST_URI` to use a real server instead).

## 🤝 Contributing
We welcome contributions! Please see our [Contributing Guidelines](CONTRIBUTING.md) for details.

## 📱 Community
Join our [MoodPals Community](https://t.me/MoodPals) on Telegram to:
- Share your experience
- Get support
- Suggest new features
- Connect with other users

## 📄 License
This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments
- Thanks to all contributors who have helped shape MoodPal
- Special thanks to the Telegraf.js team for their excellent framework
- Our amazing community of users for their feedback and support
