# Graph Report - MoodPal  (2026-12-28)

## Corpus Check
- 190 files · ~742,543 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 2827 nodes · 5310 edges · 167 communities (134 shown, 33 thin omitted)
- Extraction: 86% EXTRACTED · 14% INFERRED · 0% AMBIGUOUS · INFERRED: 740 edges (avg confidence: 0.59)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `b721c215`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- chat/talk.test.js
- dependencies
- report.js
- miniapp.test.js
- controllers/account.js
- bot.js
- llm.js
- memory/service.js
- scoring.test.js
- settings.js
- service.test.js
- reminders.test.js
- translate.test.js
- reminders/service.js
- mbti.js
- PersonalityService
- models/user.js
- resilience.test.js
- catalog.seed.js
- lottie.min.js
- Personality Profile
- webapp/talk.test.js
- vue.global.prod.js
- MoodPal Mini App (Vue root)
- backup.test.js
- fetchFriends
- access.js
- handlers.test.js
- Bot Environment Configuration
- mountStickers
- command.test.js
- identity.test.js
- TgsElement
- api.test.js
- setup
- parse
- fetchAdmin
- identity/index.js
- characteristics.test.js
- api (fetch helper)
- showToast
- backup/service.js
- support/service.js
- Personality Tests
- broadcast/service.js
- MoodPal Logo (Smiley Brand Mark)
- src/db.js
- controllers/backup.js
- yearly/render.js
- admin.js
- memory.test.js
- talk-learnings.test.js
- formatWhen
- closeSheet
- controllers/personality.js
- models/share.js
- ChatService
- support.test.js
- commands/reminders.js
- personality/service.js
- build-icons.js
- controllers/index.js
- yearly/service.js
- ai.test.js
- export.test.js
- rj
- devDependencies
- nicknames.test.js
- language.js
- r
- package.json
- widget.js
- scripts
- commands/mood.js
- ai.js
- miniapp.js
- characteristics/service.js
- ab
- scheduler.js
- tx
- chart.js
- chartjs-node-canvas
- ek
- time.js
- personality.constant.js
- mongoose
- openai
- sessions.js
- adm-zip
- yearly.test.js
- stats.js
- GotYouBroClient
- @anthropic-ai/sdk
- widget.test.js
- canvas
- join.middleware.js
- helpers/db.js
- controllers/talk.js
- cors
- crypto-js
- node-cron
- controllers/broadcast.js
- merge.js
- controllers/user.js
- menu.test.js
- constants/index.js
- commands/personality.js
- joinLines
- models/mood.js
- moods.js
- controllers/reminders.js
- i18n/index.js
- i18n.test.js
- getTelegram
- app.js
- evolution.test.js
- weekly/service.js
- lo
- common.constant.js
- en.js
- app_config.js
- storage/index.js
- $bm_isInstanceOfArray
- yearly.js
- notify/index.js
- webapp.middleware.js
- error
- nicknames/service.js
- MemoryService
- controllers/support.js
- createNS
- chat/service.js
- commands/talk.js
- createSizedArray
- i18n/ru.js
- migrations/index.js
- radar_diagram.js
- push
- health.js
- HSVtoRGB
- interpolateValue
- intersectsImpl
- e5
- 001-user-id-index.js
- 002-telegram-identities.js
- 003-check-identities.js
- controllers/mood.js
- linking.js
- server.js
- addDecorator
- auth.js
- createTag
- extrema
- hslToRgb
- setVValue
- roundValues
- menu.middleware.js
- user_memory.js
- tD
- olaf.middleware.js
- role.js
- SupportError
- not_implemented.js

## God Nodes (most connected - your core abstractions)
1. `error()` - 49 edges
2. `rj()` - 47 edges
3. `setup()` - 40 edges
4. `parse()` - 38 edges
5. `ek` - 36 edges
6. `push()` - 35 edges
7. `r()` - 31 edges
8. `ij()` - 31 edges
9. `aY()` - 30 edges
10. `findUserByRef()` - 26 edges

## Surprising Connections (you probably didn't know these)
- `connectDB()` --indirect_call--> `error()`  [INFERRED]
  src/db.js → test/runtime/resilience.test.js
- `menuMiddleware()` --indirect_call--> `error()`  [INFERRED]
  src/middlewares/menu.middleware.js → test/runtime/resilience.test.js
- `saveUserMiddleware()` --indirect_call--> `error()`  [INFERRED]
  src/middlewares/user.middleware.js → test/runtime/resilience.test.js
- `radar (computed)` --semantically_similar_to--> `Mood Radar`  [INFERRED] [semantically similar]
  src/public/ui/index.html → README.md
- `External shared-network` --conceptually_related_to--> `MongoDB Persistence`  [AMBIGUOUS]
  docker-compose.yml → README.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Staleness-gated tab data loading** — src_public_ui_index_settab, src_public_ui_index_isstale, src_public_ui_index_watchactivation, src_public_ui_index_ensureloaded, src_public_ui_index_fetchfriends, src_public_ui_index_fetchpersonality, src_public_ui_index_fetchadmin, src_public_ui_index_fetchlogs, src_public_ui_index_fetchsettings [EXTRACTED 1.00]
- **In-app personality test session flow** — src_public_ui_index_fetchquizsession, src_public_ui_index_starttest, src_public_ui_index_openquiz, src_public_ui_index_answer, src_public_ui_index_cancelquiz, src_public_ui_index_closequiz, readme_personality_tests [EXTRACTED 1.00]
- **TGS sticker rendering pipeline** — readme_tgs_embed, src_public_ui_index_self_hosted_libs, src_public_ui_index_waitfortgsplayer, src_public_ui_index_mountstickers, src_public_ui_index_destroystickers [INFERRED 0.95]
- **MoodPal Brand Identity System** — src_public_logo_brand_mark, src_public_logo_smiley_face_motif, src_public_logo_flat_minimal_style, src_public_logo_mood_visual_identity [INFERRED 0.75]

## Communities (167 total, 33 thin omitted)

### Community 0 - "chat/talk.test.js"
Cohesion: 0.12
Nodes (15): assert, { CHAT_IDLE_MINUTES }, chatService, ChatSession, db, { ensurePersonalityCatalog }, handleTextMessage, last() (+7 more)

### Community 1 - "dependencies"
Cohesion: 0.15
Nodes (13): crypto, dotenv, express, ffmpeg-static, dependencies, crypto, dotenv, express (+5 more)

### Community 2 - "report.js"
Cohesion: 0.10
Nodes (32): buildVideoFromFrames(), crypto, ensureDirSync(), ffmpegPath, formatDateRangeLabel(), fs, generateMorphFrames(), generateReport() (+24 more)

### Community 3 - "miniapp.test.js"
Cohesion: 0.10
Nodes (17): guard(), { harden }, setTelegram(), { Telegram }, { app }, assert, { CHARACTERS }, cryptoJs (+9 more)

### Community 4 - "controllers/account.js"
Cohesion: 0.07
Nodes (22): emailLinkStart, emailLinkVerify, emailStart, emailVerify, { fromInitData }, getAccount, i18n, identity (+14 more)

### Community 5 - "bot.js"
Cohesion: 0.05
Nodes (40): { backupNowCommand }, backupScheduler, blockMiddleware, bot, broadcastService, connectDB, { createShareLinkCommand, shareCallback, followBackCallback }, cron (+32 more)

### Community 6 - "llm.js"
Cohesion: 0.14
Nodes (21): analyzeCharacteristics(), analyzeMoodWeek(), chatParams(), chatReply(), createChat(), createOnce(), extractMemories(), humanizeReply() (+13 more)

### Community 7 - "memory/service.js"
Cohesion: 0.29
Nodes (7): CATEGORIES, clampImportance(), clean(), Mood, same(), User, UserMemory

### Community 8 - "scoring.test.js"
Cohesion: 0.16
Nodes (11): clamp(), itemScore(), LEVELS, likertMean(), METHODS, assert, bigFive, questions (+3 more)

### Community 9 - "settings.js"
Cohesion: 0.13
Nodes (21): getSettings(), i18n, listMemories(), llm, memory, memoryView(), PRIVACY_FIELDS, reminders (+13 more)

### Community 10 - "service.test.js"
Cohesion: 0.07
Nodes (26): mongoose, personalityTestSchema, mongoose, personalityTestQuestionSchema, mongoose, personalityTraitSchema, ensurePersonalityCatalog(), PersonalityTest (+18 more)

### Community 11 - "reminders.test.js"
Cohesion: 0.10
Nodes (15): mongoose, reminderJobSchema, { app }, AppConfig, assert, cryptoJs, db, Mood (+7 more)

### Community 12 - "translate.test.js"
Cohesion: 0.15
Nodes (13): api(), { app }, assert, cryptoJs, db, googleCalls, googleNext, llmStub (+5 more)

### Community 13 - "reminders/service.js"
Cohesion: 0.11
Nodes (31): AppConfig, clearQueue(), drain(), effectiveFor(), enqueueDue(), enqueueTest(), errorCode(), getSettings() (+23 more)

### Community 14 - "mbti.js"
Cohesion: 0.23
Nodes (9): arms(), brows(), eyes(), head(), limb(), mouth(), neck(), prop() (+1 more)

### Community 16 - "models/user.js"
Cohesion: 0.11
Nodes (15): { encrypt, decrypt }, identitySchema, mongoose, User, userSchema, { app }, assert, cryptoJs (+7 more)

### Community 17 - "resilience.test.js"
Cohesion: 0.08
Nodes (20): defaultSleep(), health, superviseBot(), DELAYS_MS, harden(), health, RETRYABLE, sleep() (+12 more)

### Community 18 - "catalog.seed.js"
Cohesion: 0.11
Nodes (22): CATEGORY_DEFAULTS, CATEGORY_NAMES, LIKERT_5, QUESTIONS, TEST_DEFINITIONS, TESTS, TRAIT_ROWS, TRAITS (+14 more)

### Community 19 - "lottie.min.js"
Cohesion: 0.02
Nodes (8): g(), getFontProperties(), HCameraElement(), initialize$1(), initialize$2(), random(), TextAnimatorDataProperty(), _typeof()

### Community 20 - "Personality Profile"
Cohesion: 0.23
Nodes (12): Gradual Profile Evolution, Mood Tracking, MoodPal, Compact Personality Context for AI Replies, Personality Profile, Risk Screening and Crisis Footer, Settings Tab, Talk AI Companion (+4 more)

### Community 21 - "webapp/talk.test.js"
Cohesion: 0.12
Nodes (14): api(), { app }, assert, chatService, ChatSession, cryptoJs, db, { ensurePersonalityCatalog } (+6 more)

### Community 22 - "vue.global.prod.js"
Cohesion: 0.03
Nodes (68): ai(), beforeMount(), beforeUnmount(), beforeUpdate(), created(), e0(), eg(), eJ() (+60 more)

### Community 23 - "MoodPal Mini App (Vue root)"
Cohesion: 0.24
Nodes (11): Mood Categories, Mood Radar, hideSplash, loadPublic, MoodPal Mini App (Vue root), MOOD_HUES / CATEGORY_HUES, PersonalityView component, radar (computed) (+3 more)

### Community 24 - "backup.test.js"
Cohesion: 0.12
Nodes (12): GotYouBroError, AdmZip, AppConfig, assert, backup, db, { GotYouBroClient, GotYouBroError }, mongoose (+4 more)

### Community 25 - "fetchFriends"
Cohesion: 0.29
Nodes (11): destroyStickers, ensureLoaded, fetchFriends, fetchMe, fetchSettings, haptic, isStale, refresh (+3 more)

### Community 26 - "access.js"
Cohesion: 0.07
Nodes (37): AppConfig, mongoose, providers, User, adminView(), AiLimitError, AiSettingsError, AiUsage (+29 more)

### Community 27 - "handlers.test.js"
Cohesion: 0.14
Nodes (10): mongoose, personalityTestSessionSchema, assert, db, { ensurePersonalityCatalog }, handlers, personalityService, PersonalityTestSession (+2 more)

### Community 28 - "Bot Environment Configuration"
Cohesion: 0.29
Nodes (10): bot service (docker-compose), Bot Environment Configuration, Host 8080 Port Mapping, External shared-network, Cron Scheduling, Docker Deployment, MongoDB Persistence, Technical Stack (+2 more)

### Community 29 - "mountStickers"
Cohesion: 0.29
Nodes (10): mood-pal Custom Element, Public/Private Mood Visibility, TGS Telegram Sticker Embed, Animated WebP Mood Embed, fetchLogs, loadMoreMoods, mountStickers, openAdminUser (+2 more)

### Community 30 - "command.test.js"
Cohesion: 0.14
Nodes (12): backupNowCommand(), backupService, i18n, AppConfig, assert, { backupNowCommand }, backupService, { common } (+4 more)

### Community 31 - "identity.test.js"
Cohesion: 0.08
Nodes (27): account, AccountMerge, adminVideos, api(), { app }, assert, AuthSession, cryptoJs (+19 more)

### Community 33 - "api.test.js"
Cohesion: 0.14
Nodes (13): api(), { app }, assert, cryptoJs, db, { ensurePersonalityCatalog }, Mood, personalityService (+5 more)

### Community 34 - "setup"
Cohesion: 0.11
Nodes (27): forEach(), get(), i7(), la(), lB(), le(), lg(), ln() (+19 more)

### Community 35 - "parse"
Cohesion: 0.08
Nodes (49): cleanup(), enterRCDATA(), fastForwardTo(), handleAttrNameEnd(), handleAttrStart(), handleInAttrValue(), handleTagName(), oK() (+41 more)

### Community 36 - "fetchAdmin"
Cohesion: 0.33
Nodes (7): Admin Tab, Follow System, addFriend, fetchAdmin, searchAdmin, setupMainButton, TRAIT_LEVELS filter buckets

### Community 37 - "identity/index.js"
Cohesion: 0.15
Nodes (13): saveMood(), addIdentity(), findUserByIdentity(), hasProvider(), IdentityError, isEmail(), mongoose, normalizeEmail() (+5 more)

### Community 38 - "characteristics.test.js"
Cohesion: 0.12
Nodes (14): { app }, assert, CharacteristicAnalysis, characteristics, cryptoJs, db, { ensurePersonalityCatalog }, MBTI (+6 more)

### Community 39 - "api (fetch helper)"
Cohesion: 0.52
Nodes (7): answer, api (fetch helper), cancelQuiz, closeQuiz, fetchPersonality, fetchQuizSession, removeKey

### Community 40 - "showToast"
Cohesion: 0.40
Nodes (6): Public Personality Link (/p/<token>), copyLink, sharePersonality, shareUrl, showToast, toggleSharing

### Community 41 - "backup/service.js"
Cohesion: 0.24
Nodes (12): AdmZip, AppConfig, buildParts(), crypto, { EJSON }, EXCLUDED_COLLECTIONS, { GotYouBroClient }, listBackupCollections() (+4 more)

### Community 42 - "support/service.js"
Cohesion: 0.10
Nodes (45): adminView(), afterMood(), BOOLEANS, cancelOpen(), canReceive(), CB, checklistKeyboard(), connections() (+37 more)

### Community 43 - "Personality Tests"
Cohesion: 0.50
Nodes (4): Personality Catalog Seeding, Personality Tests, openQuiz, startTest

### Community 44 - "broadcast/service.js"
Cohesion: 0.05
Nodes (55): AppConfig, audienceCount(), audienceFilter(), Broadcast, BroadcastDelivery, BroadcastInputError, channelId(), checkLength() (+47 more)

### Community 45 - "MoodPal Logo (Smiley Brand Mark)"
Cohesion: 0.83
Nodes (4): MoodPal Logo (Smiley Brand Mark), Flat Minimal Icon Style (White Disc on Blue Field), Mood-Centred Visual Identity, Smiley Face Motif

### Community 47 - "controllers/backup.js"
Cohesion: 0.20
Nodes (7): AppConfig, backupService, getSettings(), { GotYouBroClient }, saveSettings(), scheduler, view()

### Community 48 - "yearly/render.js"
Cohesion: 0.09
Nodes (51): ago(), charW(), clip(), drawCell(), esc(), fit(), fitFont(), GRIDS (+43 more)

### Community 49 - "admin.js"
Cohesion: 0.10
Nodes (30): calculateCharacteristics(), CHARACTERISTICS_ERRORS, characteristicsService, escapeRegex(), { findUserByRef }, followGraph(), languageCounts(), listTraits() (+22 more)

### Community 50 - "memory.test.js"
Cohesion: 0.14
Nodes (12): { app }, assert, chatService, cryptoJs, db, { ensurePersonalityCatalog }, memory, Mood (+4 more)

### Community 51 - "talk-learnings.test.js"
Cohesion: 0.11
Nodes (15): { app }, assert, chatService, ChatSession, cryptoJs, db, { ensurePersonalityCatalog }, MBTI (+7 more)

### Community 54 - "controllers/personality.js"
Cohesion: 0.09
Nodes (28): buttons(), callback(), emailCommand(), errorText(), esc(), fail(), html, identity (+20 more)

### Community 55 - "models/share.js"
Cohesion: 0.11
Nodes (18): friendsCallback(), friendsCommand(), i18n, nameOf(), Share, User, view(), mongoose (+10 more)

### Community 57 - "support.test.js"
Cohesion: 0.07
Nodes (22): mongoose, supportAlertSchema, mongoose, supportContactSchema, api(), { app }, assert, cryptoJs (+14 more)

### Community 58 - "commands/reminders.js"
Cohesion: 0.27
Nodes (12): buttons(), fmt(), i18n, reminders, remindersCommand(), setAndConfirm(), time, timezoneCallback() (+4 more)

### Community 59 - "personality/service.js"
Cohesion: 0.11
Nodes (15): mongoose, personalityObservationSchema, mongoose, personalityProfileSchema, { buildPersonalityContext, formatProfileSummary }, Cache, catalogCache, PersonalityObservation (+7 more)

### Community 60 - "build-icons.js"
Cohesion: 0.25
Nodes (6): file, fs, icons, lucide, NAMES, path

### Community 61 - "controllers/index.js"
Cohesion: 0.12
Nodes (15): admin, ai, auth, backup, broadcast, embed, mood, personality (+7 more)

### Community 62 - "yearly/service.js"
Cohesion: 0.08
Nodes (46): mongoose, yearlyRequestSchema, mongoose, yearlyVideoSchema, checkReady(), searchAnimations(), adminView(), AppConfig (+38 more)

### Community 63 - "ai.test.js"
Cohesion: 0.12
Nodes (15): ai, aiController, AiUsage, { app }, AppConfig, assert, chatService, cryptoJs (+7 more)

### Community 64 - "export.test.js"
Cohesion: 0.12
Nodes (14): exportCommand(), i18n, moodExport, { app }, assert, { common }, cryptoJs, db (+6 more)

### Community 65 - "rj"
Cohesion: 0.07
Nodes (41): concat(), ec(), el(), eu(), g(), iA(), ib(), iF() (+33 more)

### Community 66 - "devDependencies"
Cohesion: 0.29
Nodes (7): lucide, mongodb-memory-server, nodemon, devDependencies, lucide, mongodb-memory-server, nodemon

### Community 67 - "nicknames.test.js"
Cohesion: 0.14
Nodes (14): api(), { app }, assert, cryptoJs, db, Mood, { MOOD_MAP }, nick() (+6 more)

### Community 68 - "language.js"
Cohesion: 0.15
Nodes (21): botCommands(), CALLBACK_RE, COMMAND_ORDER, { common }, i18n, languageCallback(), languageCommand(), pickerKeyboard() (+13 more)

### Community 69 - "r"
Cohesion: 0.20
Nodes (42): a(), addPropertyDecorator(), b(), bezFunction(), c(), d(), e(), extendPrototype() (+34 more)

### Community 70 - "package.json"
Cohesion: 0.33
Nodes (5): description, main, name, packageManager, version

### Community 71 - "widget.js"
Cohesion: 0.16
Nodes (21): baseUrl(), crypto, disableWidget(), enableWidget(), friendCells(), friendImage(), friendsImage(), fullname() (+13 more)

### Community 72 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, dev, icons, migrate:personality, start, test

### Community 73 - "commands/mood.js"
Cohesion: 0.13
Nodes (15): i18n, { keyboard }, { logTelegramError }, Mood, { MOOD_MAP }, { moodKeyboard, common }, setMoodCommand(), support (+7 more)

### Community 74 - "ai.js"
Cohesion: 0.32
Nodes (12): ai, fail(), get(), providers, removeKey(), removeMyKey(), saveMine(), saveSettings() (+4 more)

### Community 75 - "miniapp.js"
Cohesion: 0.18
Nodes (7): MOODS, cache, characterLists, i18n, LOCALES, { MOODS }, TABLES

### Community 76 - "characteristics/service.js"
Cohesion: 0.07
Nodes (19): BY_KEY, CHARACTERISTICS, CharacteristicAnalysis, { CHARACTERISTICS, BY_KEY }, CharacteristicsError, CharacteristicsService, list(), Mood (+11 more)

### Community 77 - "ab"
Cohesion: 0.16
Nodes (19): a_(), ab(), ag(), al(), ap(), as(), nw(), ob() (+11 more)

### Community 78 - "scheduler.js"
Cohesion: 0.33
Nodes (8): AppConfig, cron, reschedule(), { runBackup, sendHeartbeat }, stop(), timeToCron(), runBackup(), sendHeartbeat()

### Community 79 - "tx"
Cohesion: 0.08
Nodes (19): re(), e4, e6(), e8, has(), im(), ne(), se() (+11 more)

### Community 82 - "ek"
Cohesion: 0.08
Nodes (13): eA(), eB, eD(), eE(), eI(), ek, eN(), eO() (+5 more)

### Community 83 - "time.js"
Cohesion: 0.21
Nodes (17): allTimezones(), describeTimezone(), envDefaultTimes(), envDefaultTimezone(), FALLBACK_TIMES, isValidTimezone(), localDate(), localTime() (+9 more)

### Community 84 - "personality.constant.js"
Cohesion: 0.22
Nodes (12): CALLBACK, chooseTestMsg(), en, estimatedMinutes(), P(), profileKeyboard(), progressBar(), questionKeyboard() (+4 more)

### Community 87 - "sessions.js"
Cohesion: 0.15
Nodes (15): AuthSession, cleanDevice(), expiry(), issue(), refresh(), SessionError, { signAccess, randomToken, hash }, b64url() (+7 more)

### Community 90 - "yearly.test.js"
Cohesion: 0.09
Nodes (19): api(), { app }, AppConfig, assert, Broadcast, { common }, cryptoJs, db (+11 more)

### Community 91 - "stats.js"
Cohesion: 0.18
Nodes (15): dayNumber(), GOOD, groupOf, GROUPS, HARD, localParts(), MONTHS, Mood (+7 more)

### Community 94 - "widget.test.js"
Cohesion: 0.18
Nodes (12): api(), { app }, assert, cryptoJs, db, image(), Mood, Share (+4 more)

### Community 96 - "join.middleware.js"
Cohesion: 0.17
Nodes (5): askToJoin(), Cache, i18n, joinMiddleware(), Cache

### Community 97 - "helpers/db.js"
Cohesion: 0.08
Nodes (17): app, mongoose, { app }, assert, cryptoJs, db, Mood, Share (+9 more)

### Community 98 - "controllers/talk.js"
Cohesion: 0.27
Nodes (10): ai, chatService, endTalk(), getTalk(), i18n, llm, messageView(), sendMessage() (+2 more)

### Community 102 - "controllers/broadcast.js"
Cohesion: 0.29
Nodes (8): AppConfig, broadcast, cancel(), create(), fail(), resend(), test(), upload()

### Community 103 - "merge.js"
Cohesion: 0.18
Nodes (15): AccountMerge, dedupeShares(), mergeProfiles(), mergeUsers(), model(), moveRefs(), PAIRS, REFS (+7 more)

### Community 104 - "controllers/user.js"
Cohesion: 0.16
Nodes (10): { findUserByRef }, getFriendMoods(), Mood, nicknames, personalityService, removeFollower(), Share, unfollow() (+2 more)

### Community 105 - "menu.test.js"
Cohesion: 0.22
Nodes (7): assert, ChatSession, { common }, db, menuMiddleware, { test, describe, before, after, beforeEach }, User

### Community 106 - "constants/index.js"
Cohesion: 0.12
Nodes (9): commonConstant, moodConstants, msgConstants, personalityConstant, reportConstants, serverConstant, shareConstants, en (+1 more)

### Community 107 - "commands/personality.js"
Cohesion: 0.32
Nodes (17): answerCallback(), continueTest(), i18n, langOf(), { localizeTest, localizeQuestion, localizeCharacter }, myPersonalityCommand(), { personality: msgs }, personalityService (+9 more)

### Community 108 - "joinLines"
Cohesion: 0.12
Nodes (18): crossProduct(), floatEqual(), floatZero(), getIntersection(), joinLines(), lerp(), lerpPoint(), linearOffset() (+10 more)

### Community 109 - "models/mood.js"
Cohesion: 0.14
Nodes (13): mongoose, moodSchema, api(), { app }, assert, cryptoJs, db, Mood (+5 more)

### Community 110 - "moods.js"
Cohesion: 0.19
Nodes (11): buildCsv(), cell(), ExportError, { getTelegram }, i18n, lastExport, Mood, _resetCooldown() (+3 more)

### Community 111 - "controllers/reminders.js"
Cohesion: 0.31
Nodes (9): AppConfig, clearQueue(), getReminders(), intIn(), reminders, saveSettings(), sendTest(), time (+1 more)

### Community 113 - "i18n/index.js"
Cohesion: 0.10
Nodes (17): i18n, i18n, { moodKeyboard, share, common }, Share, User, dicts, en, forCtx() (+9 more)

### Community 115 - "i18n.test.js"
Cohesion: 0.13
Nodes (23): normalize(), categoryName(), content, localizeCharacter(), localizeProfileView(), localizeQuestion(), localizeTest(), { normalize } (+15 more)

### Community 116 - "getTelegram"
Cohesion: 0.33
Nodes (9): alertKeyboard(), alertText(), deliver(), esc(), invite(), respond(), sendHug(), stopSupporting() (+1 more)

### Community 117 - "app.js"
Cohesion: 0.13
Nodes (12): deleteMe(), deleteUser(), Device, inbox(), InboxItem, item(), mongoose, sessions (+4 more)

### Community 118 - "evolution.test.js"
Cohesion: 0.22
Nodes (11): applyUpdates(), blendObservation(), { clamp }, LIMITS, validateLLMUpdates(), assert, seed, { test, describe } (+3 more)

### Community 119 - "weekly/service.js"
Cohesion: 0.13
Nodes (20): defaultsFromCron(), effectiveFor(), FALLBACK, i18n, isRateLimit(), isUnreachable(), nextFor(), nextWeekly() (+12 more)

### Community 121 - "common.constant.js"
Cohesion: 0.36
Nodes (7): i18n, makeKeyboardMenu(), MENU_BUTTONS, MENU_SIGNATURE, menuSignature(), yearButton(), yearly()

### Community 122 - "en.js"
Cohesion: 0.13
Nodes (5): SERVER_BASE_URL, en, { SERVER_BASE_URL }, fa, { SERVER_BASE_URL }

### Community 123 - "app_config.js"
Cohesion: 0.33
Nodes (7): appConfigSchema, { encrypt, decrypt }, mongoose, crypto, decrypt(), encrypt(), getKey()

### Community 124 - "storage/index.js"
Cohesion: 0.19
Nodes (12): sameHash(), crypto, exists(), fs, path, pathOf(), remove(), safeKey() (+4 more)

### Community 125 - "$bm_isInstanceOfArray"
Cohesion: 0.21
Nodes (15): $bm_isInstanceOfArray(), $bm_neg(), div(), getPerpendicularVector(), getProjectingAngle(), isNumerable(), length(), mul() (+7 more)

### Community 126 - "yearly.js"
Cohesion: 0.16
Nodes (6): background(), { findUserByRef }, previewFor(), requestMine(), User, yearly

### Community 127 - "notify/index.js"
Cohesion: 0.16
Nodes (11): authSessionSchema, mongoose, inboxItemSchema, mongoose, AuthSession, Device, { getTelegram }, InboxItem (+3 more)

### Community 128 - "webapp.middleware.js"
Cohesion: 0.24
Nodes (10): fromBearer(), fromInitData(), { isDataAuthenticated }, requireAdmin(), requireUser(), { resolve }, sessions, touch() (+2 more)

### Community 129 - "error"
Cohesion: 0.13
Nodes (19): deleteUserMessage(), i18n, llm, removeOpenAIKeyCommand(), saveOpenAIKey(), setOpenAIKeyCommand(), User, { common } (+11 more)

### Community 130 - "nicknames/service.js"
Cohesion: 0.19
Nodes (11): mongoose, nicknameSchema, { findUserByRef }, mapFor(), nameFor(), Nickname, NicknameError, realName() (+3 more)

### Community 132 - "controllers/support.js"
Cohesion: 0.17
Nodes (9): addContact, answerInvitation, ERRORS, getSupport, removeContact, saveSettings, shareMood, stopSupporting (+1 more)

### Community 133 - "createNS"
Cohesion: 0.17
Nodes (12): createNS(), HShapeElement(), ShapeGroupData(), SVGDropShadowEffect(), SVGFillFilter(), SVGGaussianBlurEffect(), SVGMatte3Effect(), SVGProLevelsFilter() (+4 more)

### Community 134 - "chat/service.js"
Cohesion: 0.22
Nodes (7): ChatSession, memoryService, personalityService, RISK_ORDER, User, chatSessionSchema, mongoose

### Community 135 - "commands/talk.js"
Cohesion: 0.13
Nodes (23): { handleTalkMessage, TALK_ABOUT_NOTE_KEYBOARD }, handleTextMessage(), i18n, { looksLikeOpenAIKey, saveOpenAIKey }, Mood, looksLikeOpenAIKey(), ai, chatService (+15 more)

### Community 136 - "createSizedArray"
Cohesion: 0.20
Nodes (10): createSizedArray(), CVCompElement(), CVMaskElement(), DashProperty(), HCompElement(), MaskElement(), ShapeCollection(), ShapePath() (+2 more)

### Community 138 - "i18n/ru.js"
Cohesion: 0.25
Nodes (4): friends(), plural(), ru, { SERVER_BASE_URL }

### Community 139 - "migrations/index.js"
Cohesion: 0.33
Nodes (7): coll(), MIGRATIONS, mongoose, pending(), run(), mongoose, { run }

### Community 140 - "radar_diagram.js"
Cohesion: 0.28
Nodes (8): AGGREGATED_CATEGORY_MOODS, aggregateMoodsFrequency(), { ChartJSNodeCanvas }, cornerDatePlugin, drawValuesPlugin, fs, generateMoodRadarChart(), renderAggregatedRadar()

### Community 141 - "push"
Cohesion: 0.10
Nodes (30): an(), __asyncHydrate(), at(), e$(), e1(), id(), ig(), ip() (+22 more)

### Community 142 - "health.js"
Cohesion: 0.07
Nodes (36): allowShareCallback(), followBackCallback(), i18n, isSharing(), { logTelegramError }, rejectShareCallback(), requestToFollow(), { share } (+28 more)

### Community 143 - "HSVtoRGB"
Cohesion: 0.60
Nodes (5): addBrightnessToRGB(), addHueToRGB(), addSaturationToRGB(), HSVtoRGB(), RGBtoHSV()

### Community 144 - "interpolateValue"
Cohesion: 0.40
Nodes (5): createQuaternion(), getValueAtCurrentTime(), interpolateValue(), quaternionToEuler(), slerp()

### Community 145 - "intersectsImpl"
Cohesion: 0.50
Nodes (4): boxIntersect(), intersectData(), intersectsImpl(), splitData()

### Community 150 - "controllers/mood.js"
Cohesion: 0.18
Nodes (8): { getTelegram }, i18n, Mood, moodExport, { moodKeyboard, common }, { MOODS, MOOD_MAP }, postToChat(), setMine()

### Community 151 - "linking.js"
Cohesion: 0.10
Nodes (31): code6(), announce(), approveTelegramLogin(), AuthToken, botUsername(), cancelToken(), confirmMerge(), confirmTelegramLink() (+23 more)

### Community 152 - "server.js"
Cohesion: 0.10
Nodes (22): compareVersions(), cors, corsPolicy(), IdempotencyKey, idempotent(), jsonErrors(), minAppVersion(), rateLimit() (+14 more)

### Community 153 - "addDecorator"
Cohesion: 0.67
Nodes (3): addDecorator(), addEffect(), initialize()

### Community 154 - "auth.js"
Cohesion: 0.40
Nodes (5): crypto, isAuthenticated(), isDataAuthenticated(), Mood, User

### Community 160 - "menu.middleware.js"
Cohesion: 0.33
Nodes (5): chatService, { common }, i18n, menuMiddleware(), User

### Community 163 - "olaf.middleware.js"
Cohesion: 0.53
Nodes (5): Cache, moodsLink(), olafButtons(), olafCaption(), olafMiddleware()

## Ambiguous Edges - Review These
- `MongoDB Persistence` → `External shared-network`  [AMBIGUOUS]
  docker-compose.yml · relation: conceptually_related_to
- `Docker Deployment` → `destroyStickers`  [AMBIGUOUS]
  src/public/ui/index.html · relation: conceptually_related_to

## Knowledge Gaps
- **947 isolated node(s):** `{ report }`, `i18n`, `Mood`, `User`, `radar` (+942 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **33 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **What is the exact relationship between `MongoDB Persistence` and `External shared-network`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
- **What is the exact relationship between `Docker Deployment` and `destroyStickers`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
- **Why does `t()` connect `r` to `setup`, `ab`, `PersonalityService`, `tx`, `catalog.seed.js`, `lottie.min.js`, `i18n.test.js`, `addDecorator`?**
  _High betweenness centrality (0.062) - this node is a cross-community bridge._
- **Why does `r()` connect `r` to `rj`, `setup`, `ab`, `health.js`, `resilience.test.js`, `lottie.min.js`, `vue.global.prod.js`, `weekly/service.js`, `addDecorator`?**
  _High betweenness centrality (0.040) - this node is a cross-community bridge._
- **Why does `l()` connect `r` to `setup`, `broadcast/service.js`, `ab`, `ek`, `lottie.min.js`?**
  _High betweenness centrality (0.037) - this node is a cross-community bridge._
- **Are the 48 inferred relationships involving `error()` (e.g. with `drain()` and `.calculate()`) actually correct?**
  _`error()` has 48 INFERRED edges - model-reasoned connections that need verification._
- **Are the 3 inferred relationships involving `rj()` (e.g. with `b()` and `c()`) actually correct?**
  _`rj()` has 3 INFERRED edges - model-reasoned connections that need verification._