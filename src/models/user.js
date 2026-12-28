const mongoose = require('mongoose');
const { encrypt, decrypt } = require('../utils/secret');

// One way to log in to a MoodPal account (src/identity). A user has one or more: their Telegram account,
// an email, later Apple or Google. (provider, subject) belongs to at most one user.
const identitySchema = new mongoose.Schema({
  provider: { type: String, enum: ['telegram', 'email', 'apple', 'google'], required: true },
  subject: { type: String, required: true },     // telegram: the user id as text; email: lowercased address
  verified_at: { type: Date, default: Date.now },
  linked_at: { type: Date, default: Date.now },
}, { _id: false });

const userSchema = new mongoose.Schema({
  // The Telegram user id, for the bot and the mini app. Only Telegram users have it: someone who signed
  // up with email has none until they connect Telegram. The MoodPal id is _id.
  id: {
    type: Number,
    default: undefined
  },
  identities: { type: [identitySchema], default: [] },
  // active; merged (moved into merged_into, see src/identity/merge.js); deleted (account deleted)
  status: { type: String, enum: ['active', 'merged', 'deleted'], default: 'active' },
  merged_into: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  deleted_at: { type: Date, default: null },
  username: {
    type: String
  },
  first_name: String,
  last_name: String,
  is_bot: {
    type: Boolean,
    default: false
  },
  language_code: String,
  // the language MoodPal speaks to this user: 'en' | 'fa' | 'ru' (see src/i18n). null = English.
  // New users start in their Telegram app's language when it's one of these; /language changes it.
  language: {
    type: String,
    enum: ['en', 'fa', 'ru', null],
    default: null
  },
  is_premium: Boolean,
  is_blocked: {
    type: Boolean,
    default: false
  },
  is_mood_private: {
    type: Boolean,
    default: false
  },
  // Admins can see everyone's moods and notes in the mini app. Set by hand in the database:
  //   db.users.updateOne({ id: <telegram id> }, { $set: { is_admin: true } })
  is_admin: {
    type: Boolean,
    default: false
  },
  // Personality sharing: friends who follow this user (and anyone with the public link) can see it
  is_personality_shared: {
    type: Boolean,
    default: false
  },
  // Talk memory: MoodPal keeps short notes about what matters to the user (max 100, see
  // src/memory/service.js). The user sees and deletes them in Settings, or turns this off.
  memory_enabled: {
    type: Boolean,
    default: true
  },
  // MBTI-style character (Moodling): shown to friends who follow this user and on the public
  // personality link. On by default; the user can hide it in Settings.
  // Mood history for friends who follow this user (their profile → Mood log tab). Notes stay
  // private unless the user also turns on is_mood_notes_shared.
  is_mood_log_shared: {
    type: Boolean,
    default: true
  },
  is_mood_notes_shared: {
    type: Boolean,
    default: false
  },
  // Emotional support network (src/support/service.js). Everything is on by default; automatic messages
  // only ever go to support friends who said yes, so with none nobody gets anything.
  support: {
    auto: { type: Boolean, default: true },
    // the moods that count as hard (codes from MOODS); null = the default list
    emotions: { type: [String], default: null },
    // what sends an automatic alert (any combination)
    immediate: { type: Boolean, default: true },
    repeat_on: { type: Boolean, default: false },
    repeat_count: { type: Number, default: 3 },
    repeat_hours: { type: Number, default: 24 },
    days_on: { type: Boolean, default: false },
    days: { type: Number, default: 2 },
    // wait before sending (cancelled if a better mood comes in meanwhile), and at most one per friend per cooldown
    delay_minutes: { type: Number, default: 0 },
    cooldown_hours: { type: Number, default: 6 },
    manual_prompt: { type: Boolean, default: true },
    // get support messages from friends at all
    receive: { type: Boolean, default: true },
  },
  is_mbti_shared: {
    type: Boolean,
    default: true
  },
  personality_share_token: {
    type: String,
    default: null,
    index: true
  },
  // secret for the home-screen widget image links (/w/<token>/…); null = widget links are off
  widget_token: {
    type: String,
    default: null,
    index: true,
    select: false
  },
  // which menu layout this user's Telegram client currently has (see MENU_SIGNATURE)
  menu_signature: {
    type: String,
    default: null
  },
  // last time the user interacted with the bot; drives "most recently active" ordering
  last_active_at: {
    type: Date,
    default: Date.now,
    index: true
  },
  // User's own OpenAI key for AI mood insights. Stored encrypted and never
  // selected by default so it can't leak through populate() or API responses.
  openai_api_key: {
    type: String,
    default: null,
    select: false
  },
  // which OpenAI model to use for Talk and insights (null = default)
  openai_model: {
    type: String,
    default: null
  },
  // Admins only: which AI key they use themselves, to test (src/ai/access.js). 'auto' = like everyone
  // (own key first, else the shared one); 'own' = only their OpenAI key; 'shared' = the shared key with
  // its limits; 'test' = their private test key below, which nobody else uses.
  ai_choice: { type: String, enum: ['auto', 'own', 'shared', 'test'], default: 'auto' },
  ai_test_provider: { type: String, default: null },
  ai_test_model: { type: String, default: null },
  // stored encrypted and never selected by default, like openai_api_key
  ai_test_key: { type: String, default: null, select: false },
  // IANA timezone the user picked (mini app Settings or /timezone); null = the admin's default.
  // Reminders fire in this zone.
  timezone: {
    type: String,
    default: null
  },
  // Mood check-in reminders. times null = the admin's defaults. next_at is the next due
  // reminder (UTC); unset means "recompute", which the scheduler does on its next tick.
  // Weekly review (src/weekly/service.js): the week's chart and the AI's read of it, on their own day
  // and time. day/time null = the default from WEEKLY_CRON_JOB_TIME. next_at unset = "recompute".
  weekly_review: {
    enabled: { type: Boolean, default: true },
    day: { type: Number, min: 0, max: 6, default: null },
    time: { type: String, default: null },
    // the language the review is written in; null = the same as the app (user.language)
    language: { type: String, default: null },
    next_at: { type: Date, default: null },
    last_sent_at: { type: Date, default: null },
    attempts: { type: Number, default: 0 },   // failed tries of the current one
  },
  reminder: {
    enabled: { type: Boolean, default: true },
    times: { type: [String], default: null },
    next_at: { type: Date, default: undefined },
    last_sent_at: { type: Date, default: null },
    // Telegram refused delivery (user blocked the bot / never opened a chat); cleared when they come back
    bot_blocked: { type: Boolean, default: false },
  },
}, { timestamps: true });

// unique only when present: email-only users have no Telegram id (migration 001 replaced the old index)
userSchema.index({ id: 1 }, { name: 'telegram_id_unique', unique: true, partialFilterExpression: { id: { $type: 'number' } } });
// one login (a Telegram account, an email) belongs to one user; users without identities aren't indexed
userSchema.index({ 'identities.provider': 1, 'identities.subject': 1 }, { name: 'identity_unique', unique: true, partialFilterExpression: { 'identities.provider': { $exists: true } } });
userSchema.index({ 'reminder.next_at': 1 });
userSchema.index({ 'weekly_review.next_at': 1 });

// One-off: give users created before last_active_at existed a sensible value
// a Telegram user always has their Telegram identity (new users from the bot, tests, scripts)
userSchema.pre('save', function () {
  if (typeof this.id === 'number' && !this.identities.some(i => i.provider === 'telegram')) {
    this.identities.push({ provider: 'telegram', subject: String(this.id), verified_at: this.createdAt || new Date(), linked_at: this.createdAt || new Date() });
  }
});

userSchema.methods.identity = function (provider) { return (this.identities || []).find(i => i.provider === provider) || null; };

userSchema.statics.backfillLastActive = async function() {
  const result = await this.updateMany(
    { last_active_at: { $exists: false } },
    [{ $set: { last_active_at: { $ifNull: ['$updatedAt', { $ifNull: ['$createdAt', '$$NOW'] }] } } }]
  );
  return result.modifiedCount;
};

// Method get user by id
userSchema.statics.getUserById = async function(userId) {
  const user = await this.findOne({ id: userId });
  return user;
}

// Store the user's OpenAI key encrypted (null removes it)
userSchema.statics.setOpenAIKey = async function(userId, apiKey) {
  await this.updateOne({ _id: userId }, { openai_api_key: apiKey ? encrypt(apiKey) : null });
};

// An admin's private test key (any provider), encrypted; null removes it
userSchema.statics.setAiTestKey = async function(userId, apiKey) {
  await this.updateOne({ _id: userId }, { ai_test_key: apiKey ? encrypt(apiKey) : null });
};
userSchema.statics.getAiTestKey = async function(userId) {
  const user = await this.findById(userId).select('+ai_test_key');
  if (!user || !user.ai_test_key) return null;
  try { return decrypt(user.ai_test_key); } catch { return null; }
};

// Returns the decrypted key or null if the user has not set one
userSchema.statics.getOpenAIKey = async function(userId) {
  const user = await this.findById(userId).select('+openai_api_key');
  if (!user || !user.openai_api_key) return null;
  try {
    return decrypt(user.openai_api_key);
  } catch (error) {
    console.error('Failed to decrypt OpenAI key for user', userId, error.message);
    return null;
  }
};

const User = mongoose.model('User', userSchema);

module.exports = User;
