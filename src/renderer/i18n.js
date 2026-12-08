/* global module, process */
// Aura UI Internationalization (i18n) — shared by Electron main process (Tray/Store) and all renderer windows.
// Supports automatic OS locale detection and live switching across 16 languages.
(function (root) {
  'use strict';

  const SUPPORTED_LANGUAGES = [
    'English',
    'Deutsch',
    'Español',
    'Français',
    'Italiano',
    'Português',
    'Nederlands',
    'Polski',
    'Türkçe',
    'Русский',
    'Українська',
    'العربية',
    'हिन्दी',
    '中文 (简体)',
    '日本語',
    '한국어'
  ];

  const NAME_TO_CODE = {
    English: 'en',
    Deutsch: 'de',
    Español: 'es',
    Français: 'fr',
    Italiano: 'it',
    Português: 'pt',
    Nederlands: 'nl',
    Polski: 'pl',
    Türkçe: 'tr',
    Русский: 'ru',
    Українська: 'uk',
    العربية: 'ar',
    हिन्दी: 'hi',
    '中文 (简体)': 'zh',
    日本語: 'ja',
    한국어: 'ko'
  };

  const CODE_TO_NAME = Object.fromEntries(Object.entries(NAME_TO_CODE).map(([name, code]) => [code, name]));

  const ALIAS_TO_CODE = {
    en: 'en',
    english: 'en',
    de: 'de',
    deutsch: 'de',
    german: 'de',
    es: 'es',
    español: 'es',
    espanol: 'es',
    spanish: 'es',
    fr: 'fr',
    français: 'fr',
    francais: 'fr',
    french: 'fr',
    it: 'it',
    italiano: 'it',
    italian: 'it',
    pt: 'pt',
    português: 'pt',
    portugues: 'pt',
    portuguese: 'pt',
    nl: 'nl',
    nederlands: 'nl',
    dutch: 'nl',
    pl: 'pl',
    polski: 'pl',
    polish: 'pl',
    tr: 'tr',
    türkçe: 'tr',
    turkce: 'tr',
    turkish: 'tr',
    ru: 'ru',
    русский: 'ru',
    russian: 'ru',
    uk: 'uk',
    українська: 'uk',
    ukrainian: 'uk',
    ar: 'ar',
    العربية: 'ar',
    arabic: 'ar',
    hi: 'hi',
    हिन्दी: 'hi',
    hindi: 'hi',
    zh: 'zh',
    chinese: 'zh',
    '中文 (简体)': 'zh',
    ja: 'ja',
    jp: 'ja',
    日本語: 'ja',
    japanese: 'ja',
    ko: 'ko',
    kr: 'ko',
    한국어: 'ko',
    korean: 'ko'
  };

  function langCode(lang) {
    if (!lang) return 'en';
    const raw = String(lang).trim();
    if (NAME_TO_CODE[raw]) return NAME_TO_CODE[raw];
    const lower = raw.toLowerCase();
    if (ALIAS_TO_CODE[lower]) return ALIAS_TO_CODE[lower];
    const prefix = lower.split(/[-_.\s@]/)[0];
    return ALIAS_TO_CODE[prefix] || 'en';
  }

  function normalizeLanguage(lang) {
    return CODE_TO_NAME[langCode(lang)] || 'English';
  }

  function isRtl(lang) {
    return langCode(lang) === 'ar';
  }

  function detectSystemLanguage(localeHint) {
    const candidates = [];
    if (localeHint) candidates.push(localeHint);
    if (typeof navigator !== 'undefined') {
      if (Array.isArray(navigator.languages)) candidates.push(...navigator.languages);
      if (navigator.language) candidates.push(navigator.language);
    }
    try {
      const intlLocale = Intl.DateTimeFormat().resolvedOptions().locale;
      if (intlLocale) candidates.push(intlLocale);
    } catch {}
    if (typeof process !== 'undefined' && process && process.env) {
      for (const k of ['LC_ALL', 'LC_MESSAGES', 'LANG']) {
        if (process.env[k] && process.env[k] !== 'C' && process.env[k] !== 'POSIX') {
          candidates.push(process.env[k]);
        }
      }
    }
    for (const c of candidates) {
      if (!c) continue;
      const prefix = String(c)
        .trim()
        .toLowerCase()
        .split(/[-_.\s@]/)[0];
      if (CODE_TO_NAME[prefix]) return CODE_TO_NAME[prefix];
    }
    return 'English';
  }

  // Translation dictionaries: English ('en') is the canonical fallback for every key.
  const DICT = {
    en: {
      // Common
      'common.save': 'Save',
      'common.close': 'Close',
      'common.back': 'Back',
      'common.next': 'Next',
      'common.finish': 'Finish',
      'common.cancel': 'Cancel',
      'common.test': 'Test',
      'common.reload': 'Reload',
      'common.checking': 'Checking …',
      'common.saved': 'Saved.',
      'common.loading': 'Loading …',
      'common.language': 'Language',

      // Setup wizard
      'setup.title': 'Aura – Setup',
      'setup.welcome.title': 'Welcome to Aura',
      'setup.welcome.desc':
        'Your desktop AI assistant: glowing screen edge, compact chat window, Live screen sharing, and Rambler voice dictation. Powered by Gemini or local models.',
      'setup.welcome.time': 'Setup takes about two minutes.',
      'setup.welcome.langLabel': 'Choose your language',
      'setup.welcome.langHint': 'Detected automatically from your system. You can change this anytime in Settings.',
      'setup.welcome.start': 'Get started',
      'setup.provider.title': 'Which model?',
      'setup.provider.detecting': 'Detecting hardware …',
      'setup.provider.yourPc': 'Your PC: {summary}',
      'setup.provider.geminiTitle': 'Gemini (Google) · Recommended',
      'setup.provider.geminiDesc':
        'Most capable, including real-time Live conversations and instant startup on any PC. Requires a Google account and a free or pay-as-you-go API key.',
      'setup.provider.geminiBadge': 'Runs on any PC (Cloud)',
      'setup.provider.ollamaTitle': 'Local on this computer (Ollama)',
      'setup.provider.ollamaDesc':
        'Gemma 4, Qwen, DeepSeek and other open models. Free and private, but requires sufficient GPU memory (VRAM) or at least 8–16 GB RAM.',
      'setup.provider.ollamaChecking': 'Checking memory …',
      'setup.ollama.title': 'Set up local models',
      'setup.key.title': 'Create a Gemini API key in 60 seconds',
      'setup.key.desc': 'To let Aura talk to Google Gemini, you need your personal API key once:',
      'setup.key.openStudio': '1. Open Google AI Studio & create key ↗',
      'setup.key.step1Title': 'Sign in with Google & click "Create API key"',
      'setup.key.step1Desc': 'AI Studio sets up everything automatically — no separate Google Cloud project needed.',
      'setup.key.step2Title': 'Copy your key (starts with AIza…)',
      'setup.key.step2Desc': 'Click the copy icon next to your new key in Google AI Studio.',
      'setup.key.step3Title': 'Paste & verify here',
      'setup.key.step3Desc': 'Your key is encrypted in your OS keyring and preserved across updates.',
      'setup.key.clipFound': 'Gemini API key detected in clipboard!',
      'setup.key.clipBtn': 'Paste & verify now',
      'setup.key.label': 'Your Gemini API key',
      'setup.key.pasteBtn': 'Paste from clipboard & verify',
      'setup.key.toggleShow': 'Show key',
      'setup.key.keepExisting': 'Saved key will be kept.',
      'setup.key.missing': 'Please paste your key (starts with "AIza").',
      'setup.key.invalid': 'That does not look like a Gemini API key — it always starts with "AIza" (no spaces).',
      'setup.key.checking': 'Testing connection to Google Gemini …',
      'setup.key.ok': 'Key works and is stored encrypted!',
      'setup.key.noClip':
        'No Gemini key (starting with "AIza") found in clipboard. Please copy it in Google AI Studio first.',
      'setup.budget.title': 'Set monthly budget',
      'setup.budget.desc':
        'Aura tracks estimated monthly API costs, displays them in the chat bar, and pauses requests once your budget is reached.',
      'setup.budget.label': 'Monthly budget in USD',
      'setup.budget.tipTitle': 'Recommended: also set a hard spend cap at Google',
      'setup.budget.tipNote': 'Google bills with up to a 10-minute delay, so small overages are possible.',
      'setup.done.title': 'All set',
      'setup.done.openAura': 'Open / minimize Aura (chat stays docked bottom-right)',
      'setup.done.live': 'Live with screen sharing',
      'setup.done.rambler': 'Rambler: dictate into any text field',
      'setup.done.hint':
        'You can change shortcuts, models, language, and budget anytime via the Aura tray icon (right-click → Settings).',
      'setup.done.autostart': 'Start automatically when signing in',
      'setup.done.telemetryTitle': 'Optional: Help improve Aura (GDPR-compliant, changeable anytime)',
      'setup.done.metricsTitle': 'Share anonymous usage & performance metrics',
      'setup.done.metricsDesc':
        'Sends only latencies, tool success rates, version, OS and RAM/VRAM tier — never chat text or keys.',
      'setup.done.tracesTitle': 'Share redacted chat & agent logs to improve Aura',
      'setup.done.tracesDesc':
        'Emails, API keys, passwords, IBANs and usernames in paths are redacted locally before sending.',

      // Chat Panel
      'panel.restoreTitle': 'Open chat',
      'panel.minTitle': 'Aura · Continue asking …',
      'panel.minClose': 'Close completely',
      'panel.openZentrale': 'Customize Aura: Connectors, Skills & Zentrale',
      'panel.newChat': 'New chat',
      'panel.deleteChat': 'Delete this chat',
      'panel.enlarge': 'Resize',
      'panel.feedback': 'Send feedback',
      'panel.settings': 'Settings',
      'panel.minimize': 'Minimize (dock bottom-right)',
      'panel.close': 'Close',
      'panel.permHead': 'Approval mode',
      'panel.permReviewDesc': 'Always ask before commands & changes',
      'panel.permDefaultDesc': 'Ask before sensitive actions',
      'panel.permAutoDesc': 'Auto-approve safe actions, ask for risky ones',
      'panel.permTurboDesc': 'Allow everything without asking',
      'panel.permManage': 'Edit rules (Allow / Ask / Deny) …',
      'panel.modelHead': 'Choose model',
      'panel.modelRefresh': '↻ Refresh',
      'panel.modelRefreshTitle': 'Refresh available models live from Gemini API & Ollama',
      'panel.resizeGrip': 'Drag to resize',
      'panel.inputPlaceholder': 'Ask Aura …',
      'panel.screen': 'Screen',
      'panel.screenTitle': 'Include screenshot',
      'panel.modelBtnTitle': 'Switch AI model directly in chat (live from Gemini API & Ollama)',
      'panel.permBtnTitle': 'Choose approval mode (Request Review, Default, Auto, Turbo)',
      'panel.incognitoTitle': 'Incognito: Aura will not remember or save this chat',
      'panel.historyTitle': 'Previous chats',
      'panel.micTitle': 'Voice input: speak, then press again to send',
      'panel.liveTitle': 'Live',
      'panel.sendTitle': 'Send',
      'panel.historyClearAll': 'Delete all saved chats',
      'panel.historyClose': 'Close (Esc)',
      'panel.liveConnecting': 'Connecting …',
      'panel.liveScreenTitle': 'Toggle screen sharing',
      'panel.liveMuteTitle': 'Mute microphone',
      'panel.liveEndTitle': 'End Live',

      // Settings
      'settings.title': 'Aura – Settings',
      'settings.lead': 'Your desktop AI assistant: Chat, Live and Rambler, powered by Gemini or local models.',
      'settings.secModel': 'AI Model',
      'settings.providerLabel': 'Which backend should Aura use?',
      'settings.providerGemini': 'Gemini (Google, via API key, pay-as-you-go)',
      'settings.providerOllama': 'Local via Ollama (Gemma, Qwen, DeepSeek …, free, needs capable hardware)',
      'settings.orchLabel': 'Real-time Orchestrator',
      'settings.orchAuto': 'Automatic (Recommended · Instant reflex for device settings, Fast & Reasoning routing)',
      'settings.orchSingle': 'Classic (always use one single model for all requests)',
      'settings.nanoLabel':
        'Use local mini model (FunctionGemma 270M, if installed in Ollama) for natural device commands',
      'settings.nanoHint':
        'Simple settings like brightness, volume, dark mode or night light run locally in < 50 ms; complex tasks automatically switch to the reasoning model.',
      'settings.secLocal': 'Local Models',
      'settings.secApi': 'Gemini API',
      'settings.apiHint':
        'Create a key in Google AI Studio. With Google AI Pro you get $10/month cloud credit for the Gemini API.',
      'settings.secCosts': 'Costs',
      'settings.budgetLabel': 'Monthly budget in USD (Aura pauses requests when reached; 0 = unlimited)',
      'settings.budgetHint':
        'Aura estimates costs from token usage. View actual usage and set a server-side spend cap in Google AI Studio → Spend.',
      'settings.secAgent': 'Agent',
      'settings.agentLabel': 'Allow Aura to act on this PC: open apps & folders, search and read files, run commands',
      'settings.agentHint':
        'Read-only actions run immediately. Anything that modifies files or runs commands asks for your approval first. Every action is logged.',
      'settings.hotkeyStop': 'Emergency stop (aborts running task; active only while Aura works)',
      'settings.openLog': 'Open activity log',
      'settings.secExt': 'Extensions',
      'settings.extHint':
        'Like Claude Code or Gemini CLI: custom instructions, Skills (folders with SKILL.md) and MCP servers (mcp.json). Only install extensions from trusted sources.',
      'settings.openZentrale': 'Open Aura Zentrale',
      'settings.openAgents': 'Instructions (AGENTS.md)',
      'settings.openSkills': 'Skills folder',
      'settings.openMcp': 'MCP Servers',
      'settings.secShortcuts': 'Keyboard Shortcuts',
      'settings.shortcutsHint': 'Click a field and press your desired combination. Backspace = clear shortcut.',
      'settings.hotkeyGemini': 'Open / close Aura',
      'settings.hotkeyRambler': 'Rambler (dictate in text field, rewrite selection)',
      'settings.hotkeyLive': 'Live with screen',
      'settings.linuxKeysHint':
        'Linux (Wayland): if a global shortcut does not trigger, add a custom shortcut in system settings using "aura --toggle", "--live", or "--rambler".',
      'settings.secGeminiModels': 'Gemini Models',
      'settings.chatModel': 'Fast chat & everyday model (Stage 2)',
      'settings.reasoningModel': 'Reasoning model for complex tasks (Stage 3)',
      'settings.liveModel': 'Live model',
      'settings.ramblerModel': 'Rambler model',
      'settings.dictationModel': 'Voice input in chat (microphone button)',
      'settings.liveVoice': 'Live voice (empty = default, e.g. Kore, Puck, Aoede)',
      'settings.secLanguage': 'Language',
      'settings.languageLabel': 'App language & default response language',
      'settings.secAppearance': 'Appearance & Window',
      'settings.panelCorner': 'Chat window corner',
      'settings.cornerBR': 'Bottom right',
      'settings.cornerBL': 'Bottom left',
      'settings.cornerTR': 'Top right',
      'settings.cornerTL': 'Top left',
      'settings.liveFps': 'Live screen refresh rate',
      'settings.glowStay': 'Keep screen edge glowing while window is open',
      'settings.secBehavior': 'Behavior',
      'settings.autostart': 'Start automatically on login',
      'settings.keySavedPlaceholder': '•••••••• (saved)',
      'settings.needKey': 'Please enter a Gemini API key first.',
      'settings.keyOk': 'Key works.',
      'settings.savedNoKey': 'Saved, but no API key set yet.',

      // Zentrale
      'zentrale.title': 'Aura Zentrale',
      'zentrale.searchTitle': 'Search connectors & skills',
      'zentrale.newChat': 'New Chat',
      'zentrale.nav.chat': 'Chat',
      'zentrale.nav.overview': 'Overview',
      'zentrale.nav.tasks': 'Scheduled',
      'zentrale.nav.discover': 'Customize',
      'zentrale.nav.settings': 'Settings & Models',
      'zentrale.nav.more': 'More',
      'zentrale.nav.servers': 'MCP Servers',
      'zentrale.nav.tools': 'Tools',
      'zentrale.nav.rules': 'Rules',
      'zentrale.nav.instructions': 'Instructions',
      'zentrale.nav.memory': 'Memory',
      'zentrale.nav.secrets': 'Keys & Accounts',
      'zentrale.nav.log': 'Activity Log',
      'zentrale.nav.doctor': 'System Check',
      'zentrale.nav.profile': 'Profile',
      'zentrale.chatsAll': 'All',
      'zentrale.chatsManage': 'Manage',
      'zentrale.fromProfile': 'From your profile',
      'zentrale.feedback': 'Send feedback',
      'zentrale.openWeb': 'Open in browser',
      'zentrale.cfgLanguageLabel': 'App & Default Language',
      'zentrale.topModelTitle': 'Switch AI model & settings',
      'zentrale.tabDiscover': 'Discover',
      'zentrale.tabConnectors': 'Connectors',
      'zentrale.tabSkills': 'Skills',
      'zentrale.themeToggleTitle': 'Appearance: toggle Light / Dark',
      'zentrale.chat.greet': 'Hello! How can I help you today?',
      'zentrale.chat.lead': 'Write directly here in Zentrale or switch here anytime from the compact corner window.',
      'zentrale.chat.chipBriefing': 'Daily briefing',
      'zentrale.chat.chipConnectors': 'Active connectors & skills',
      'zentrale.chat.chipDownloads': 'Check downloads',
      'zentrale.chat.chipCron': 'Schedule cronjob',
      'zentrale.chat.placeholder': 'Ask Aura or give a task …',
      'zentrale.chat.delete': 'Delete chat',
      'zentrale.chat.send': 'Send',
      'zentrale.discover.title': 'Customize Aura',
      'zentrale.discover.lead': 'Connect your favorite apps and customize how Aura gets things done.',
      'zentrale.discover.connectorsDesc': 'Link apps to get richer, grounded answers',
      'zentrale.discover.skillsDesc': 'Create custom capabilities for specific tasks',
      'zentrale.discover.viewAll': 'View all',
      'zentrale.discover.newSkill': '+ Create skill',
      'zentrale.catalog.addCustom': '+ Custom MCP server',
      'zentrale.catalog.searchPlaceholder': 'Search',
      'zentrale.catalog.searchRegistry': 'Search MCP Registry',
      'zentrale.catalog.registryTitle': 'More servers in the official MCP Registry',
      'zentrale.catalog.registryDesc':
        'Found on registry.modelcontextprotocol.io. Aura has not pre-reviewed these servers — every action asks for approval first.',
      'zentrale.skills.openFolder': 'Open folder',
      'zentrale.skills.subhead': 'Getting started & installed skills',
      'zentrale.settings.checkUpdate': 'Check for updates',
      'zentrale.settings.lead': 'AI model (Gemini or local via Ollama), API key, budget, shortcuts, and appearance.',
      'zentrale.settings.modelCard': 'AI Model & Provider',
      'zentrale.settings.providerLabel': 'Which backend should Aura use?',
      'zentrale.settings.geminiCard': 'Gemini API & Models',
      'zentrale.settings.apiKeyHint':
        'Create a key in Google AI Studio. Your key is stored encrypted in your system keyring.',
      'zentrale.settings.quickPick': 'Quick-pick Chat & Agent model',
      'zentrale.settings.chatModel': 'Chat & Agent model',
      'zentrale.settings.dictationModel': 'Voice input model',
      'zentrale.settings.liveVoice': 'Live voice (e.g. Kore, Puck, Aoede)',
      'zentrale.settings.liveFps': 'Screen frames per second (Live)',
      'zentrale.settings.budgetLabel': 'Monthly budget in USD (0 = unlimited)',
      'zentrale.settings.ollamaCard': 'Local Models (Ollama & Whisper)',
      'zentrale.settings.ollamaUrl': 'Ollama URL',
      'zentrale.settings.checkAgain': 'Check again',
      'zentrale.settings.ollamaModel': 'Model for Chat, Agent, Rambler and Live',
      'zentrale.settings.pull': 'Download',
      'zentrale.settings.ollamaCtx': 'Context length (memory per task)',
      'zentrale.settings.whisper': 'Local speech recognition (Whisper)',
      'zentrale.settings.shortcutsCard': 'Keyboard Shortcuts',
      'zentrale.settings.shortcutsDesc':
        'Click a field and press the desired shortcut (e.g. Control+Space). Backspace clears the shortcut.',
      'zentrale.settings.hotkeyGemini': 'Open / minimize corner window',
      'zentrale.settings.hotkeyRambler': 'Rambler (dictate & rewrite text)',
      'zentrale.settings.hotkeyLive': 'Live with screen',
      'zentrale.settings.hotkeyStop': 'Emergency stop (stop agent immediately)',
      'zentrale.settings.appearanceCard': 'Appearance, Language & Startup',
      'zentrale.settings.themeLabel': 'Zentrale color theme',
      'zentrale.settings.themeDark': 'Dark (Gemini Dark)',
      'zentrale.settings.themeLight': 'Light (Gemini Brightmode)',
      'zentrale.settings.cornerLabel': 'Corner window position',
      'zentrale.settings.glowStay': 'Keep screen edge glowing while corner window is open',
      'zentrale.settings.autostart': 'Start Aura automatically in the background on login',
      'zentrale.settings.privacyCard': 'Privacy, Telemetry & Improvement Program',
      'zentrale.settings.privacyDesc':
        'You transparently decide (GDPR-compliant) what Aura sends to your Aura Admin Console. Without consent, everything stays strictly local.',
      'zentrale.settings.telMetrics':
        'Tier 1: Anonymous usage & performance metrics (latencies, tool success, OS, RAM/VRAM — no chat content)',
      'zentrale.settings.telTraces':
        'Tier 2: Redacted chat & agent logs to improve Aura (emails, keys, passwords, paths & IBANs are redacted locally)',
      'zentrale.settings.adminUrl': 'Aura Admin Console URL',
      'zentrale.settings.deleteRemote': 'Delete all my server logs (GDPR)',
      'zentrale.overview.lead': 'See and control what Aura is allowed to do as an agent and which tools it uses.',
      'zentrale.overview.agentOn': 'Allow Aura to act on this PC (Agent)',
      'zentrale.overview.agentOffHint': 'When disabled, Aura only replies in chat without using tools.',
      'zentrale.overview.agentVersion': 'Agent version',
      'zentrale.overview.agentV2Desc':
        'v2 plans, verifies results, controls browser & apps, and has memory. Sensitive actions always ask first; configure under Rules.',
      'zentrale.overview.webTitle': 'Zentrale in Browser',
      'zentrale.overview.webDesc':
        'Zentrale also runs in your local browser (127.0.0.1) using a secret access link regenerated on every Aura startup.',
      'zentrale.overview.resetWeb': 'Sign out all browsers',
      'zentrale.overview.approvalTitle': 'How approvals work',
      'zentrale.overview.approvalDesc':
        'Every tool has a policy: Default (modifying actions ask, read-only run immediately), Always ask, Never ask, or Off.',
      'zentrale.profile.lead':
        'What Aura should know about you for more tailored answers. Stays on this PC and is only sent as context to your chosen model.',
      'zentrale.profile.name': 'Name or how Aura should address you',
      'zentrale.profile.location': 'Location & time zone',
      'zentrale.profile.locationPlaceholder': 'e.g. Berlin, CET',
      'zentrale.profile.locModeLabel': 'Location for weather & nearby queries',
      'zentrale.profile.locDevice': 'Automatic via device (OS location service, otherwise approximate IP)',
      'zentrale.profile.locIp': 'Approximate via my IP address (city, via ipapi.co)',
      'zentrale.profile.locProfile': 'Only the location above (no automatic lookup)',
      'zentrale.profile.occupation': 'Role or occupation',
      'zentrale.profile.occupationPlaceholder': 'e.g. Product Manager, Student, Developer',
      'zentrale.profile.about': 'About you',
      'zentrale.profile.aboutPlaceholder': 'What you work on, interests, devices, projects …',
      'zentrale.profile.prefs': 'How Aura should respond',
      'zentrale.profile.prefsPlaceholder': 'e.g. concise and direct, code with comments, metric units',
      'zentrale.profile.share': 'Use profile in chats and agent tasks',
      'zentrale.profile.shareHint':
        'Sent with each Gemini request; stays local with Ollama. Never put passwords or API keys here — use Keys & Accounts instead.',
      'zentrale.secrets.addLogin': 'Add website login',
      'zentrale.secrets.addSecret': 'Add key',
      'zentrale.secrets.lead':
        'API keys, tokens, logins and passwords for Gemini, MCP servers and services. Stored encrypted in your OS keyring and never shown again.',
      'zentrale.tools.title': 'Built-in Tools',
      'zentrale.tools.lead':
        'Tools built directly into Aura. Terminal commands are bundled under run_command and controlled via your approval policy and fine-grained Rules.',
      'zentrale.tools.v2Title': 'Extended Agent v2 Tools (System, Browser & Schedule)',
      'zentrale.tools.v2Desc':
        'Specialized tools available to Agent v2. Adjust their security tiers (T0 = read-only, T1/T2 = asks on changes) in Rules.',
      'zentrale.servers.reconnect': 'Reconnect',
      'zentrale.servers.add': 'Add server',
      'zentrale.servers.lead':
        'MCP servers give Aura extra tools such as browser automation, calendars, or custom scripts. Click a server to inspect its tools.',
      'zentrale.tasks.title': 'Scheduled & Cronjobs',
      'zentrale.tasks.lead':
        'Tasks that Aura runs automatically in the background — once, daily, on an interval, or via standard 5-field cron (e.g. 0 8 * * 1-5).',
      'zentrale.tasks.addBriefing': '+ Daily briefing',
      'zentrale.tasks.addCron': '+ Create task / cronjob',
      'zentrale.instructions.title': 'Instructions (AGENTS.md)',
      'zentrale.instructions.lead':
        'Things Aura should always know or follow, such as where your files live or how it should respond.',
      'zentrale.rules.title': 'Rules & Execution Policies',
      'zentrale.rules.addRule': '+ Add rule',
      'zentrale.rules.lead':
        'Choose Aura’s approval mode (Request Review, Default, Auto, or Turbo) and refine it with Deny / Ask / Allow rules.',
      'zentrale.rules.presetHead': 'Approval Mode (Permission Preset)',
      'zentrale.rules.presetBadge': 'Priority: Deny > Ask > Allow > Preset',
      'zentrale.rules.presetDesc':
        'Your fine-grained rules in policy.toml always override the preset. Critical safety boundaries remain protected.',
      'zentrale.rules.quickHead': 'Default Policies by Category',
      'zentrale.rules.quickDesc': 'Controls the baseline behavior of built-in tools.',
      'zentrale.rules.visualHead': 'Fine-grained Rules for Commands, Websites & MCP Tools (policy.toml)',
      'zentrale.rules.visualDesc':
        'Clicking "Always allow" on an approval card adds a rule here automatically. You can allow, ask, or block specific commands or sites.',
      'zentrale.rules.rawSummary': 'Advanced: edit policy.toml directly as text',
      'zentrale.rules.saveToml': 'Save TOML',
      'zentrale.memory.pause': 'Pause',
      'zentrale.memory.clearAll': 'Delete all',
      'zentrale.memory.lead':
        'What Aura has remembered about you and your computer. Aura only pulls relevant entries per request and never stores passwords or account credentials.',
      'zentrale.log.openFile': 'Show file in folder (v1)',
      'zentrale.log.refresh': 'Refresh',
      'zentrale.log.lead': 'Everything Aura has done as an agent, newest first.',
      'zentrale.doctor.run': 'Check again',
      'zentrale.doctor.lead': 'Checks whether everything the agent needs is available and working.',
      'zentrale.chats.title': 'Saved Chats',
      'zentrale.chats.lead': 'Click a chat to open and continue it directly here in Zentrale.',
      'zentrale.fb.heading': 'Send feedback to Aura',
      'zentrale.fb.desc':
        'Your feedback goes directly to the Aura Admin Console (or falls back to GitHub / clipboard).',
      'zentrale.fb.legend': 'What is it about?',
      'zentrale.fb.bug': 'Report a bug',
      'zentrale.fb.feature': 'Idea / feature request',
      'zentrale.fb.feedback': 'General feedback',
      'zentrale.fb.titleLabel': 'Short subject (optional)',
      'zentrale.fb.titlePlaceholder': 'e.g. Bluetooth headphones on Windows 11',
      'zentrale.fb.msgLabel': 'Description *',
      'zentrale.fb.msgPlaceholder': 'What worked well, what broke, or what is missing?',
      'zentrale.fb.sysInfo': 'Attach harmless system info (Aura version, OS, model, RAM/VRAM — no keys)',
      'zentrale.fb.trace': 'Attach current chat history (automatically redacted) as diagnostic log',
      'zentrale.fb.copy': 'Copy text',
      'zentrale.fb.submit': 'Send feedback',
      'zentrale.noAccess.title': 'No access',
      'zentrale.noAccess.desc':
        'This page needs a fresh access link. Open it from Aura: tray icon → "Aura Zentrale in browser", or "Open in browser" in Zentrale.',
      'zentrale.noAccess.hint': 'The link is only valid while Aura is running and is regenerated on every start.',

      // Update popup
      'update.title': 'Aura – Update available',
      'update.heading': 'New Aura version available',
      'update.loadingInfo': 'Loading update information …',
      'update.loadingNotes': 'Loading release notes …',
      'update.skip': 'Skip version',
      'update.later': 'Later',
      'update.install': 'Download & install',
      'update.openGithub': 'Open release on GitHub',
      'update.verLine': 'Installed: v{current} → New: v{latest}',
      'update.readyNotes': 'Aura v{latest} is ready to download on GitHub Releases.',
      'update.starting': 'Starting download from GitHub Releases …',
      'update.verify': 'Verifying SHA-256 signature …',
      'update.installingLinux': 'Installing update (confirm system password if prompted) …',
      'update.installing': 'Installing update …',
      'update.downloading': 'Downloading … {received} of {total} ({percent}%)',
      'update.downloadingUnknown': 'Downloading … {received}',
      'update.failed': 'Download failed.',
      'update.doneLinux': 'Update installed — Aura is restarting now …',
      'update.doneWin': 'Installer started — Aura is closing for the update …',

      // Tray menu
      'tray.openAura': 'Open Aura',
      'tray.live': 'Live',
      'tray.stopRambler': 'Stop Rambler',
      'tray.ramblerHint': 'Rambler: {hotkey} in text field',
      'tray.localOllama': 'Local via Ollama: {model}',
      'tray.monthlyCost': 'This month: ≈ ${cost} of ${budget}',
      'tray.stopAgent': 'Stop Agent',
      'tray.zentrale': 'Aura Zentrale (Tools, MCP, Skills) …',
      'tray.zentraleWeb': 'Aura Zentrale in browser …',
      'tray.settings': 'Settings …',
      'tray.setup': 'Run setup again …',
      'tray.feedback': 'Send feedback …',
      'tray.checkUpdate': 'Check for updates …',
      'tray.version': 'Version {version}',
      'tray.quit': 'Quit'
    },

    de: {
      'common.save': 'Speichern',
      'common.close': 'Schließen',
      'common.back': 'Zurück',
      'common.next': 'Weiter',
      'common.finish': 'Fertig',
      'common.cancel': 'Abbrechen',
      'common.test': 'Testen',
      'common.reload': 'Neu laden',
      'common.checking': 'Prüfe …',
      'common.saved': 'Gespeichert.',
      'common.loading': 'Lade …',
      'common.language': 'Sprache',

      'setup.title': 'Aura – Einrichtung',
      'setup.welcome.title': 'Willkommen bei Aura',
      'setup.welcome.desc':
        'Dein Assistent im Googlebook-Stil: leuchtender Bildschirmrand, kleines Fenster für Fragen, Live mit Bildschirmfreigabe und Rambler-Diktat. Mit Gemini oder lokalen Modellen.',
      'setup.welcome.time': 'Die Einrichtung dauert etwa zwei Minuten.',
      'setup.welcome.langLabel': 'Sprache wählen',
      'setup.welcome.langHint':
        'Automatisch anhand deines Systems erkannt. Kann jederzeit in den Einstellungen geändert werden.',
      'setup.welcome.start': "Los geht's",
      'setup.provider.title': 'Welches Modell?',
      'setup.provider.detecting': 'Hardware wird erkannt …',
      'setup.provider.yourPc': 'Dein PC: {summary}',
      'setup.provider.geminiTitle': 'Gemini (Google) · Empfohlen',
      'setup.provider.geminiDesc':
        'Am stärksten, inklusive Live-Gespräch in Echtzeit und schnellem Start auf jedem PC. Braucht ein Google-Konto und einen kostenlosen/günstigen API-Key.',
      'setup.provider.geminiBadge': 'Läuft auf jedem PC (Cloud)',
      'setup.provider.ollamaTitle': 'Lokal auf diesem Rechner (Ollama)',
      'setup.provider.ollamaDesc':
        'Gemma 4, Qwen, DeepSeek und andere offene Modelle. Kostenlos und privat, braucht aber genügend Grafikspeicher (VRAM) oder mindestens 8–16 GB RAM.',
      'setup.provider.ollamaChecking': 'Prüfe Speicher …',
      'setup.ollama.title': 'Lokale Modelle einrichten',
      'setup.key.title': 'Gemini API-Key in 60 Sekunden erstellen',
      'setup.key.desc':
        'Damit Aura mit Google Gemini sprechen kann, brauchst du einmalig deinen persönlichen Schlüssel:',
      'setup.key.openStudio': '1. Google AI Studio öffnen & Key erstellen ↗',
      'setup.key.step1Title': 'Mit Google-Konto anmelden & „API-Schlüssel erstellen“ klicken',
      'setup.key.step1Desc': 'AI Studio legt alles automatisch an – du brauchst kein eigenes Google-Cloud-Projekt.',
      'setup.key.step2Title': 'Schlüssel kopieren (beginnt mit AIza…)',
      'setup.key.step2Desc': 'Klicke in Google AI Studio einfach auf das Kopieren-Symbol neben deinem neuen Schlüssel.',
      'setup.key.step3Title': 'Hier einfügen & prüfen',
      'setup.key.step3Desc':
        'Der Schlüssel wird verschlüsselt direkt im System-Schlüsselbund gespeichert und bleibt auch nach Updates erhalten.',
      'setup.key.clipFound': 'Gemini-Key in der Zwischenablage erkannt!',
      'setup.key.clipBtn': 'Jetzt einfügen & prüfen',
      'setup.key.label': 'Dein Gemini API-Key',
      'setup.key.pasteBtn': 'Aus Zwischenablage einfügen & prüfen',
      'setup.key.toggleShow': 'Schlüssel anzeigen',
      'setup.key.keepExisting': 'Gespeicherter Key wird weiterverwendet.',
      'setup.key.missing': 'Bitte den Key einfügen (beginnt mit „AIza“).',
      'setup.key.invalid':
        'Das sieht noch nicht wie ein Gemini API-Key aus – er beginnt immer mit „AIza“ (ohne Leerzeichen).',
      'setup.key.checking': 'Prüfe Verbindung zu Google Gemini …',
      'setup.key.ok': 'Key funktioniert und ist verschlüsselt gespeichert!',
      'setup.key.noClip':
        'In der Zwischenablage wurde kein Gemini-Key (beginnt mit „AIza“) gefunden. Bitte zuerst in Google AI Studio kopieren.',
      'setup.budget.title': 'Budget festlegen',
      'setup.budget.desc':
        'Die App zählt die geschätzten Kosten pro Monat mit, zeigt sie im Aura-Fenster an und stoppt Anfragen, sobald das Budget erreicht ist.',
      'setup.budget.label': 'Monatsbudget in USD',
      'setup.budget.tipTitle': 'Empfohlen: zusätzlich eine harte Grenze bei Google setzen',
      'setup.budget.tipNote':
        'Google rechnet mit bis zu 10 Minuten Verzögerung ab, kleine Überschreitungen sind also möglich.',
      'setup.done.title': 'Fertig',
      'setup.done.openAura': 'Aura öffnen / minimieren (Chat bleibt unten rechts erhalten)',
      'setup.done.live': 'Live mit Bildschirm',
      'setup.done.rambler': 'Rambler: im Textfeld diktieren',
      'setup.done.hint':
        'Kürzel, Modell, Sprache und Budget änderst du jederzeit über das Aura-Symbol im Infobereich (Rechtsklick → Einstellungen).',
      'setup.done.autostart': 'Beim Anmelden automatisch starten',
      'setup.done.telemetryTitle': 'Optional: Hilf mit, Aura besser zu machen (DSGVO-konform, jederzeit änderbar)',
      'setup.done.metricsTitle': 'Anonyme Nutzungs- & Performance-Statistiken teilen',
      'setup.done.metricsDesc':
        'Sendet nur Latenzen, Tool-Erfolgsquoten, Version, OS und RAM/VRAM-Kategorie – niemals Chat-Texte oder Schlüssel.',
      'setup.done.tracesTitle': 'Geschwärzte Chat- & Agent-Protokolle zur Verbesserung teilen',
      'setup.done.tracesDesc':
        'E-Mails, API-Keys, Passwörter, IBANs und Benutzernamen in Pfaden werden vor dem Senden lokal geschwärzt.',

      'panel.restoreTitle': 'Chat öffnen',
      'panel.minTitle': 'Aura · Weiterfragen …',
      'panel.minClose': 'Ganz schließen',
      'panel.openZentrale': 'Aura anpassen: Connectors, Skills & Zentrale',
      'panel.newChat': 'Neuer Chat',
      'panel.deleteChat': 'Diesen Chat löschen',
      'panel.enlarge': 'Größer',
      'panel.feedback': 'Feedback geben',
      'panel.settings': 'Einstellungen',
      'panel.minimize': 'Minimieren (unten rechts anheften)',
      'panel.close': 'Schließen',
      'panel.permHead': 'Freigabe-Modus',
      'panel.permReviewDesc': 'Immer vor Befehlen & Änderungen fragen',
      'panel.permDefaultDesc': 'Vor sensiblen Aktionen fragen',
      'panel.permAutoDesc': 'Sicher automatisch, riskant nachfragen',
      'panel.permTurboDesc': 'Alles ohne Rückfrage erlauben',
      'panel.permManage': 'Regeln bearbeiten (Allow / Ask / Deny) …',
      'panel.modelHead': 'Modell wählen',
      'panel.modelRefresh': '↻ Aktualisieren',
      'panel.modelRefreshTitle': 'Verfügbare Modelle live über Gemini-API & Ollama aktualisieren',
      'panel.resizeGrip': 'Ziehen, um die Größe zu ändern',
      'panel.inputPlaceholder': 'Aura fragen …',
      'panel.screen': 'Bildschirm',
      'panel.screenTitle': 'Bildschirm mitschicken',
      'panel.modelBtnTitle': 'KI-Modell direkt im Chat wechseln (live aus Gemini-API & Ollama)',
      'panel.permBtnTitle': 'Freigabe-Modus wählen (Request Review, Default, Auto, Turbo)',
      'panel.incognitoTitle': 'Inkognito: Aura merkt sich aus diesem Chat nichts und speichert ihn nicht',
      'panel.historyTitle': 'Frühere Chats',
      'panel.micTitle': 'Spracheingabe: sprechen, dann nochmal drücken zum Senden',
      'panel.liveTitle': 'Live',
      'panel.sendTitle': 'Senden',
      'panel.historyClearAll': 'Alle gespeicherten Chats löschen',
      'panel.historyClose': 'Schließen (Esc)',
      'panel.liveConnecting': 'Verbinde …',
      'panel.liveScreenTitle': 'Bildschirmfreigabe an/aus',
      'panel.liveMuteTitle': 'Mikrofon stumm',
      'panel.liveEndTitle': 'Live beenden',

      'settings.title': 'Aura – Einstellungen',
      'settings.lead': 'Dein Assistent im Googlebook-Stil: Chat, Live und Rambler, mit Gemini oder lokalen Modellen.',
      'settings.secModel': 'KI-Modell',
      'settings.providerLabel': 'Womit soll die App arbeiten?',
      'settings.providerGemini': 'Gemini (Google, per API-Key, kostet nach Nutzung)',
      'settings.providerOllama': 'Lokal über Ollama (Gemma, Qwen, DeepSeek …, kostenlos, braucht gute Hardware)',
      'settings.orchLabel': 'Echtzeit-Orchestrator',
      'settings.orchAuto': 'Automatisch (Empfohlen · Sofort-Reflex für Geräteeinstellungen, Fast & Reasoning-Routing)',
      'settings.orchSingle': 'Klassisch (immer ein einzelnes Modell für alle Anfragen)',
      'settings.nanoLabel':
        'Lokales Mini-Modell (FunctionGemma 270M, falls in Ollama installiert) für natürliche Gerätebefehle nutzen',
      'settings.nanoHint':
        'Einfache Einstellungen wie Helligkeit, Lautstärke, Dunkelmodus oder Nachtlicht laufen direkt lokal in < 50 ms; komplexe Aufgaben wechseln automatisch auf das Reasoning-Modell.',
      'settings.secLocal': 'Lokale Modelle',
      'settings.secApi': 'Gemini API',
      'settings.apiHint':
        'Key anlegen in Google AI Studio. Mit Google AI Pro bekommst du monatlich 10 $ Cloud-Guthaben für die Gemini API.',
      'settings.secCosts': 'Kosten',
      'settings.budgetLabel': 'Monatsbudget in USD (die App stoppt Anfragen, wenn es erreicht ist; 0 = kein Limit)',
      'settings.budgetHint':
        'Die App schätzt die Kosten anhand der verbrauchten Tokens. Die echten Zahlen und eine serverseitige Obergrenze findest du unter AI Studio → Spend.',
      'settings.secAgent': 'Agent',
      'settings.agentLabel':
        'Aura darf am PC handeln: Programme und Ordner öffnen, Dateien suchen und lesen, Befehle ausführen',
      'settings.agentHint':
        'Lesende Aktionen laufen sofort. Alles, was etwas verändert, musst du im Aura-Fenster erst freigeben. Jede Aktion steht im Aktionsprotokoll.',
      'settings.hotkeyStop': 'Notbremse (bricht den laufenden Auftrag ab; nur aktiv, solange Aura arbeitet)',
      'settings.openLog': 'Aktionsprotokoll öffnen',
      'settings.secExt': 'Erweiterungen',
      'settings.extHint':
        'Wie bei Claude Code oder Gemini CLI: eigene Anweisungen, Skills (Ordner mit SKILL.md) und MCP-Server (mcp.json). Installiere nur Erweiterungen aus vertrauenswürdigen Quellen.',
      'settings.openZentrale': 'Aura Zentrale öffnen',
      'settings.openAgents': 'Anweisungen (AGENTS.md)',
      'settings.openSkills': 'Skills-Ordner',
      'settings.openMcp': 'MCP-Server',
      'settings.secShortcuts': 'Tastenkürzel',
      'settings.shortcutsHint': 'Feld anklicken und die gewünschte Kombination drücken. Rücktaste = Kürzel entfernen.',
      'settings.hotkeyGemini': 'Aura öffnen / schließen',
      'settings.hotkeyRambler': 'Rambler (im Textfeld diktieren, markierten Text umschreiben)',
      'settings.hotkeyLive': 'Live mit Bildschirm',
      'settings.linuxKeysHint':
        'Linux (Wayland): Falls ein Kürzel nicht greift, lege es in den Systemeinstellungen mit „aura --toggle“, „--live“ oder „--rambler“ an.',
      'settings.secGeminiModels': 'Gemini-Modelle',
      'settings.chatModel': 'Schnelles Chat- & Alltagsmodell (Stufe 2)',
      'settings.reasoningModel': 'Reasoning-Modell für komplexe Aufgaben (Stufe 3)',
      'settings.liveModel': 'Live-Modell',
      'settings.ramblerModel': 'Rambler-Modell',
      'settings.dictationModel': 'Spracheingabe im Chat (Mikrofon-Knopf)',
      'settings.liveVoice': 'Live-Stimme (leer = Standard, z. B. Kore, Puck, Aoede)',
      'settings.secLanguage': 'Sprache',
      'settings.languageLabel': 'App-Sprache & Standard-Antwortsprache',
      'settings.secAppearance': 'Darstellung & Fenster',
      'settings.panelCorner': 'Ecke für das Chat-Fenster',
      'settings.cornerBR': 'Unten rechts',
      'settings.cornerBL': 'Unten links',
      'settings.cornerTR': 'Oben rechts',
      'settings.cornerTL': 'Oben links',
      'settings.liveFps': 'Bildrate für Live-Bildschirm',
      'settings.glowStay': 'Bildschirmrand leuchtet, solange das Fenster offen ist',
      'settings.secBehavior': 'Verhalten',
      'settings.autostart': 'Beim Anmelden automatisch starten',
      'settings.keySavedPlaceholder': '•••••••• (gespeichert)',
      'settings.needKey': 'Bitte zuerst einen Gemini API-Key eintragen.',
      'settings.keyOk': 'Key funktioniert.',
      'settings.savedNoKey': 'Gespeichert, aber noch kein API-Key.',

      'zentrale.title': 'Aura Zentrale',
      'zentrale.searchTitle': 'Connectors & Skills durchsuchen',
      'zentrale.newChat': 'Neuer Chat',
      'zentrale.nav.chat': 'Chat',
      'zentrale.nav.overview': 'Übersicht',
      'zentrale.nav.tasks': 'Geplant',
      'zentrale.nav.discover': 'Anpassen',
      'zentrale.nav.settings': 'Einstellungen & Modelle',
      'zentrale.nav.more': 'Mehr',
      'zentrale.nav.servers': 'MCP-Server',
      'zentrale.nav.tools': 'Werkzeuge',
      'zentrale.nav.rules': 'Regeln',
      'zentrale.nav.instructions': 'Anweisungen',
      'zentrale.nav.memory': 'Gedächtnis',
      'zentrale.nav.secrets': 'Schlüssel & Konten',
      'zentrale.nav.log': 'Aktionsprotokoll',
      'zentrale.nav.doctor': 'Systemprüfung',
      'zentrale.nav.profile': 'Profil',
      'zentrale.chatsAll': 'Alle',
      'zentrale.chatsManage': 'Verwalten',
      'zentrale.fromProfile': 'Aus deinem Profil',
      'zentrale.feedback': 'Feedback geben',
      'zentrale.openWeb': 'Im Browser öffnen',
      'zentrale.cfgLanguageLabel': 'App- & Standardsprache',
      'zentrale.topModelTitle': 'KI-Modell & Einstellungen wechseln',
      'zentrale.tabDiscover': 'Entdecken',
      'zentrale.tabConnectors': 'Connectors',
      'zentrale.tabSkills': 'Skills',
      'zentrale.themeToggleTitle': 'Darstellung: Hell / Dunkel umschalten',
      'zentrale.chat.greet': 'Hallo! Wie kann ich dir heute helfen?',
      'zentrale.chat.lead':
        'Schreibe direkt hier in der Zentrale oder wechsle jederzeit aus dem kleinen Eck-Fenster hierher.',
      'zentrale.chat.chipBriefing': 'Tagesbriefing',
      'zentrale.chat.chipConnectors': 'Aktive Connectors & Skills',
      'zentrale.chat.chipDownloads': 'Downloads prüfen',
      'zentrale.chat.chipCron': 'Cronjob planen',
      'zentrale.chat.placeholder': 'Frag Aura oder gib einen Auftrag …',
      'zentrale.chat.delete': 'Chat löschen',
      'zentrale.chat.send': 'Senden',
      'zentrale.discover.title': 'Aura anpassen',
      'zentrale.discover.lead': 'Verbinde deine bevorzugten Apps und passe an, wie Aura Aufgaben erledigt.',
      'zentrale.discover.connectorsDesc': 'Apps verknüpfen, um fundiertere Antworten zu erhalten',
      'zentrale.discover.skillsDesc': 'Individuelle Fähigkeiten für bestimmte Aufgaben erstellen',
      'zentrale.discover.viewAll': 'Alle ansehen',
      'zentrale.discover.newSkill': '+ Skill erstellen',
      'zentrale.catalog.addCustom': '+ Eigener MCP-Server',
      'zentrale.catalog.searchPlaceholder': 'Suchen',
      'zentrale.catalog.searchRegistry': 'Im MCP-Verzeichnis suchen',
      'zentrale.catalog.registryTitle': 'Weitere Server im offiziellen MCP-Verzeichnis',
      'zentrale.catalog.registryDesc':
        'Gefunden auf registry.modelcontextprotocol.io. Diese Server hat Aura nicht vorab geprüft – jede ihrer Aktionen fragt vorher nach.',
      'zentrale.skills.openFolder': 'Ordner öffnen',
      'zentrale.skills.subhead': 'Erste Schritte & installierte Skills',
      'zentrale.settings.checkUpdate': 'Nach Updates suchen',
      'zentrale.settings.lead':
        'KI-Modell (Gemini oder lokal über Ollama), API-Key, Kostenbudget, Tastenkürzel und Darstellung.',
      'zentrale.settings.modelCard': 'KI-Modell & Anbieter',
      'zentrale.settings.providerLabel': 'Womit soll Aura arbeiten?',
      'zentrale.settings.geminiCard': 'Gemini API & Modelle',
      'zentrale.settings.apiKeyHint':
        'Key anlegen in Google AI Studio. Der Schlüssel wird verschlüsselt im System-Schlüsselbund gespeichert.',
      'zentrale.settings.quickPick': 'Schnellauswahl Chat- & Agent-Modell',
      'zentrale.settings.chatModel': 'Chat- & Agent-Modell',
      'zentrale.settings.dictationModel': 'Spracheingabe-Modell',
      'zentrale.settings.liveVoice': 'Live-Stimme (z. B. Kore, Puck, Aoede)',
      'zentrale.settings.liveFps': 'Bildschirmbilder pro Sekunde (Live)',
      'zentrale.settings.budgetLabel': 'Monatsbudget in USD (0 = kein Limit)',
      'zentrale.settings.ollamaCard': 'Lokale Modelle (Ollama & Whisper)',
      'zentrale.settings.ollamaUrl': 'Ollama-Adresse',
      'zentrale.settings.checkAgain': 'Erneut prüfen',
      'zentrale.settings.ollamaModel': 'Modell für Chat, Agent, Rambler und Live',
      'zentrale.settings.pull': 'Herunterladen',
      'zentrale.settings.ollamaCtx': 'Kontextlänge (Gedächtnis pro Auftrag)',
      'zentrale.settings.whisper': 'Lokale Spracherkennung (Whisper)',
      'zentrale.settings.shortcutsCard': 'Tastenkürzel',
      'zentrale.settings.shortcutsDesc':
        'Feld anklicken und gewünschte Tastenkombination drücken (z. B. Control+Space). Rücktaste löscht das Kürzel.',
      'zentrale.settings.hotkeyGemini': 'Aura-Eckfenster öffnen / minimieren',
      'zentrale.settings.hotkeyRambler': 'Rambler (Diktieren & Text umschreiben)',
      'zentrale.settings.hotkeyLive': 'Live mit Bildschirm',
      'zentrale.settings.hotkeyStop': 'Notbremse (Agent sofort stoppen)',
      'zentrale.settings.appearanceCard': 'Darstellung, Sprache & Systemstart',
      'zentrale.settings.themeLabel': 'Farbschema der Zentrale',
      'zentrale.settings.themeDark': 'Dunkel (Gemini Dark)',
      'zentrale.settings.themeLight': 'Hell (Gemini Brightmode)',
      'zentrale.settings.cornerLabel': 'Position des kleinen Eck-Fensters',
      'zentrale.settings.glowStay': 'Bildschirmrand leuchtet, solange das Eck-Fenster offen ist',
      'zentrale.settings.autostart': 'Aura beim Anmelden automatisch im Hintergrund starten',
      'zentrale.settings.privacyCard': 'Datenschutz, Telemetrie & Verbesserungsprogramm',
      'zentrale.settings.privacyDesc':
        'Du entscheidest transparent (DSGVO-konform), was Aura an deine Aura Admin Console überträgt. Ohne deine Zustimmung bleibt alles rein lokal.',
      'zentrale.settings.telMetrics':
        'Stufe 1: Anonyme Nutzungs- & Performance-Statistiken (Latenzen, Tool-Erfolg, OS, RAM/VRAM – keine Chat-Inhalte)',
      'zentrale.settings.telTraces':
        'Stufe 2: Geschwärzte Chat- & Agent-Protokolle zur Systemverbesserung (E-Mails, Keys, Passwörter, Pfade & IBANs werden lokal geschwärzt)',
      'zentrale.settings.adminUrl': 'Aura Admin Console URL',
      'zentrale.settings.deleteRemote': 'Alle meine Server-Protokolle löschen (DSGVO)',
      'zentrale.overview.lead': 'Hier siehst und steuerst du, was Aura als Agent darf und womit es arbeitet.',
      'zentrale.overview.agentOn': 'Aura darf am PC handeln (Agent)',
      'zentrale.overview.agentOffHint': 'Ausgeschaltet antwortet Aura nur im Chat, ohne Werkzeuge.',
      'zentrale.overview.agentVersion': 'Agent-Version',
      'zentrale.overview.agentV2Desc':
        'v2 plant, prüft seine Ergebnisse nach, bedient Browser und Programme und hat ein Gedächtnis. Folgenreiches fragt immer vorher; Regeln unter „Regeln“.',
      'zentrale.overview.webTitle': 'Zentrale im Browser',
      'zentrale.overview.webDesc':
        'Die Zentrale läuft auch in deinem Browser (127.0.0.1) mit einem geheimen Zugangslink, der bei jedem Start neu erzeugt wird.',
      'zentrale.overview.resetWeb': 'Alle Browser abmelden',
      'zentrale.overview.approvalTitle': 'So funktioniert die Freigabe',
      'zentrale.overview.approvalDesc':
        'Jedes Werkzeug hat eine Regel: Standard (ändernde Aktionen fragen, lesende laufen sofort), Immer fragen, Nie fragen oder Aus.',
      'zentrale.profile.lead':
        'Was Aura über dich wissen darf, damit Antworten besser passen. Das Profil bleibt auf diesem PC und geht nur als Kontext an dein gewähltes Modell.',
      'zentrale.profile.name': 'Name oder wie Aura dich ansprechen soll',
      'zentrale.profile.location': 'Ort und Zeitzone',
      'zentrale.profile.locationPlaceholder': 'z. B. Hamburg, MEZ',
      'zentrale.profile.locModeLabel': 'Standort für Wetter und Fragen in der Nähe',
      'zentrale.profile.locDevice':
        'Automatisch über das Gerät (GPS / Standortdienst des Systems, sonst ungefähre IP-Ortung)',
      'zentrale.profile.locIp': 'Ungefähr über meine IP-Adresse (Stadt, über ipapi.co)',
      'zentrale.profile.locProfile': 'Nur der Ort oben (nichts wird automatisch ermittelt)',
      'zentrale.profile.occupation': 'Beruf oder Rolle',
      'zentrale.profile.occupationPlaceholder': 'z. B. Produktmanager, Student, Entwickler',
      'zentrale.profile.about': 'Über dich',
      'zentrale.profile.aboutPlaceholder': 'Woran du arbeitest, Interessen, Geräte, Projekte …',
      'zentrale.profile.prefs': 'Wie Aura antworten soll',
      'zentrale.profile.prefsPlaceholder': 'z. B. kurz und direkt, duzen, Code mit Kommentaren, metrische Einheiten',
      'zentrale.profile.share': 'Profil in Chats und Agent-Aufträgen verwenden',
      'zentrale.profile.shareHint':
        'Bei Gemini wird der Text mit jeder Anfrage gesendet, bei Ollama bleibt er lokal. Keine Passwörter oder Schlüssel hier eintragen.',
      'zentrale.secrets.addLogin': 'Website-Login hinzufügen',
      'zentrale.secrets.addSecret': 'Schlüssel hinzufügen',
      'zentrale.secrets.lead':
        'API-Keys, Tokens, Anmeldungen und Passwörter für Gemini, MCP-Server und Dienste. Verschlüsselt im Schlüsselspeicher deines Systems.',
      'zentrale.tools.title': 'Eingebaute Werkzeuge',
      'zentrale.tools.lead':
        'Diese Werkzeuge bringt Aura von Haus aus mit. Terminal-Befehle sind in run_command gebündelt und über deine Regeln gesteuert.',
      'zentrale.tools.v2Title': 'Erweiterte Agent-v2-Werkzeuge (System, Browser & Zeitplan)',
      'zentrale.tools.v2Desc':
        'Spezialisierte Werkzeuge für Agent v2. Sicherheitsstufen (T0 = lesend, T1/T2 = fragt bei Änderungen) steuerst du unter „Regeln“.',
      'zentrale.servers.reconnect': 'Neu verbinden',
      'zentrale.servers.add': 'Server hinzufügen',
      'zentrale.servers.lead':
        'MCP-Server geben Aura zusätzliche Werkzeuge wie Browser-Steuerung, Kalender oder eigene Skripte. Klicke auf einen Server für seine Werkzeuge.',
      'zentrale.tasks.title': 'Geplant & Cronjobs',
      'zentrale.tasks.lead':
        'Aufgaben, die Aura einmalig, täglich, im Intervall oder per 5-Felder-Cronjob (z. B. 0 8 * * 1-5) im Hintergrund ausführt.',
      'zentrale.tasks.addBriefing': '+ Tagesbriefing',
      'zentrale.tasks.addCron': '+ Aufgabe / Cronjob erstellen',
      'zentrale.instructions.title': 'Anweisungen (AGENTS.md)',
      'zentrale.instructions.lead':
        'Was Aura immer wissen oder beachten soll, z. B. wo deine Dateien liegen oder wie es antworten soll.',
      'zentrale.rules.title': 'Regeln & Ausführ-Richtlinien',
      'zentrale.rules.addRule': '+ Feinregel hinzufügen',
      'zentrale.rules.lead':
        'Lege fest, welchen Freigabe-Modus Aura nutzt (Request Review, Default, Auto oder Turbo) und verfeinere ihn mit Deny / Ask / Allow-Regeln.',
      'zentrale.rules.presetHead': 'Freigabe-Modus (Permission Preset)',
      'zentrale.rules.presetBadge': 'Vorrang: Deny > Ask > Allow > Preset',
      'zentrale.rules.presetDesc':
        'Deine Feinregeln aus policy.toml liegen immer über dem gewählten Modus. Kritische Sicherheitsgrenzen bleiben immer geschützt.',
      'zentrale.rules.quickHead': 'Standard-Richtlinien nach Bereich',
      'zentrale.rules.quickDesc': 'Steuert das Grundverhalten der eingebauten Werkzeuge.',
      'zentrale.rules.visualHead': 'Feinregeln für Befehle, Webseiten & MCP-Werkzeuge (policy.toml)',
      'zentrale.rules.visualDesc':
        '„Immer erlauben“ auf einer Freigabekarte im Chat legt hier automatisch eine Regel an.',
      'zentrale.rules.rawSummary': 'Erweitert: policy.toml direkt als Text bearbeiten',
      'zentrale.rules.saveToml': 'TOML speichern',
      'zentrale.memory.pause': 'Pausieren',
      'zentrale.memory.clearAll': 'Alles löschen',
      'zentrale.memory.lead':
        'Was sich Aura über dich und deinen Rechner gemerkt hat. Passwörter und Kontodaten speichert Aura nie.',
      'zentrale.log.openFile': 'Datei im Ordner zeigen (v1)',
      'zentrale.log.refresh': 'Aktualisieren',
      'zentrale.log.lead': 'Alles, was Aura als Agent getan hat, neueste zuerst.',
      'zentrale.doctor.run': 'Erneut prüfen',
      'zentrale.doctor.lead': 'Prüft, ob alles da ist, was der Agent für seine Fähigkeiten braucht.',
      'zentrale.chats.title': 'Gespeicherte Chats',
      'zentrale.chats.lead':
        'Klicke auf einen Chat, um ihn direkt hier in der Zentrale zu öffnen und weiterzuschreiben.',
      'zentrale.fb.heading': 'Feedback an Aura senden',
      'zentrale.fb.desc':
        'Dein Feedback landet direkt in der Aura Admin Console (oder als Fallback auf GitHub bzw. zum Kopieren).',
      'zentrale.fb.legend': 'Worum geht es?',
      'zentrale.fb.bug': 'Fehler melden',
      'zentrale.fb.feature': 'Idee / Wunsch',
      'zentrale.fb.feedback': 'Rückmeldung',
      'zentrale.fb.titleLabel': 'Kurzer Betreff (optional)',
      'zentrale.fb.titlePlaceholder': 'z. B. Kopfhörer-Verbindung unter Windows 11',
      'zentrale.fb.msgLabel': 'Beschreibung *',
      'zentrale.fb.msgPlaceholder': 'Was hat gut geklappt, was hat gehakt oder was fehlt dir noch?',
      'zentrale.fb.sysInfo':
        'Harmlose Systeminfos anhängen (Aura-Version, Betriebssystem, Modell, RAM/VRAM – keine Schlüssel)',
      'zentrale.fb.trace': 'Aktuellen Chat-Verlauf (automatisch geschwärzt) als Diagnose-Protokoll anhängen',
      'zentrale.fb.copy': 'Text kopieren',
      'zentrale.fb.submit': 'Feedback senden',
      'zentrale.noAccess.title': 'Kein Zugang',
      'zentrale.noAccess.desc':
        'Diese Seite braucht einen frischen Zugangslink. Öffne sie über Aura: Tray-Symbol → „Aura Zentrale im Browser“.',
      'zentrale.noAccess.hint': 'Der Link gilt nur, solange Aura läuft, und wird bei jedem Start neu erzeugt.',

      'update.title': 'Aura – Update verfügbar',
      'update.heading': 'Neue Aura-Version verfügbar',
      'update.loadingInfo': 'Lade Update-Informationen …',
      'update.loadingNotes': 'Lade Änderungsübersicht …',
      'update.skip': 'Version überspringen',
      'update.later': 'Später',
      'update.install': 'Herunterladen & installieren',
      'update.openGithub': 'Release auf GitHub öffnen',
      'update.verLine': 'Installiert: v{current} → Neu: v{latest}',
      'update.readyNotes': 'Aura v{latest} steht auf GitHub Releases zum Download bereit.',
      'update.starting': 'Starte Download von GitHub Releases …',
      'update.verify': 'Prüfe SHA-256 Signatur …',
      'update.installingLinux': 'Installiere Update (System-Passwort ggf. bestätigen) …',
      'update.installing': 'Installiere Update …',
      'update.downloading': 'Lade herunter … {received} von {total} ({percent} %)',
      'update.downloadingUnknown': 'Lade herunter … {received}',
      'update.failed': 'Download fehlgeschlagen.',
      'update.doneLinux': 'Update installiert – Aura startet jetzt neu …',
      'update.doneWin': 'Installer gestartet – Aura wird für das Update beendet …',

      'tray.openAura': 'Aura öffnen',
      'tray.live': 'Live',
      'tray.stopRambler': 'Rambler stoppen',
      'tray.ramblerHint': 'Rambler: {hotkey} im Textfeld',
      'tray.localOllama': 'Lokal über Ollama: {model}',
      'tray.monthlyCost': 'Diesen Monat: ≈ {cost} $ von {budget} $',
      'tray.stopAgent': 'Agent stoppen',
      'tray.zentrale': 'Aura Zentrale (Werkzeuge, MCP, Skills) …',
      'tray.zentraleWeb': 'Aura Zentrale im Browser …',
      'tray.settings': 'Einstellungen …',
      'tray.setup': 'Einrichtung erneut starten …',
      'tray.feedback': 'Feedback geben …',
      'tray.checkUpdate': 'Nach Updates suchen …',
      'tray.version': 'Version {version}',
      'tray.quit': 'Beenden'
    },

    es: {
      'common.save': 'Guardar',
      'common.close': 'Cerrar',
      'common.back': 'Atrás',
      'common.next': 'Siguiente',
      'common.finish': 'Finalizar',
      'common.cancel': 'Cancelar',
      'common.test': 'Probar',
      'common.reload': 'Recargar',
      'common.checking': 'Comprobando …',
      'common.saved': 'Guardado.',
      'common.loading': 'Cargando …',
      'common.language': 'Idioma',
      'setup.title': 'Aura – Configuración',
      'setup.welcome.title': 'Bienvenido a Aura',
      'setup.welcome.desc':
        'Tu asistente de escritorio: borde luminoso, ventana compacta de chat, Live con pantalla compartida y dictado Rambler. Con Gemini o modelos locales.',
      'setup.welcome.time': 'La configuración tarda unos dos minutos.',
      'setup.welcome.langLabel': 'Elige tu idioma',
      'setup.welcome.langHint':
        'Detectado automáticamente desde tu sistema. Puedes cambiarlo en cualquier momento en Configuración.',
      'setup.welcome.start': 'Empezar',
      'setup.provider.title': '¿Qué modelo?',
      'setup.key.title': 'Crea tu clave API de Gemini en 60 segundos',
      'setup.budget.title': 'Establecer presupuesto mensual',
      'setup.done.title': 'Listo',
      'setup.done.autostart': 'Iniciar automáticamente al iniciar sesión',
      'panel.minTitle': 'Aura · Seguir preguntando …',
      'panel.newChat': 'Nuevo chat',
      'panel.settings': 'Configuración',
      'panel.close': 'Cerrar',
      'panel.permHead': 'Modo de aprobación',
      'panel.modelHead': 'Elegir modelo',
      'panel.modelRefresh': '↻ Actualizar',
      'panel.inputPlaceholder': 'Pregunta a Aura …',
      'panel.screen': 'Pantalla',
      'panel.sendTitle': 'Enviar',
      'settings.title': 'Aura – Configuración',
      'settings.secModel': 'Modelo de IA',
      'settings.secCosts': 'Costes',
      'settings.secAgent': 'Agente',
      'settings.secExt': 'Extensiones',
      'settings.secShortcuts': 'Atajos de teclado',
      'settings.secGeminiModels': 'Modelos Gemini',
      'settings.secLanguage': 'Idioma',
      'settings.languageLabel': 'Idioma de la aplicación e idioma predeterminado',
      'settings.secAppearance': 'Apariencia y ventana',
      'settings.secBehavior': 'Comportamiento',
      'zentrale.newChat': 'Nuevo chat',
      'zentrale.nav.overview': 'Resumen',
      'zentrale.nav.tasks': 'Programado',
      'zentrale.nav.discover': 'Personalizar',
      'zentrale.nav.settings': 'Configuración y modelos',
      'zentrale.nav.more': 'Más',
      'zentrale.nav.servers': 'Servidores MCP',
      'zentrale.nav.tools': 'Herramientas',
      'zentrale.nav.rules': 'Reglas',
      'zentrale.nav.instructions': 'Instrucciones',
      'zentrale.nav.memory': 'Memoria',
      'zentrale.nav.secrets': 'Claves y cuentas',
      'zentrale.nav.log': 'Registro de actividad',
      'zentrale.nav.doctor': 'Diagnóstico',
      'zentrale.nav.profile': 'Perfil',
      'zentrale.feedback': 'Enviar comentarios',
      'zentrale.openWeb': 'Abrir en el navegador',
      'zentrale.cfgLanguageLabel': 'Idioma de la app',
      'update.heading': 'Nueva versión de Aura disponible',
      'update.skip': 'Omitir versión',
      'update.later': 'Más tarde',
      'update.install': 'Descargar e instalar',
      'tray.openAura': 'Abrir Aura',
      'tray.settings': 'Configuración …',
      'tray.setup': 'Ejecutar configuración de nuevo …',
      'tray.feedback': 'Enviar comentarios …',
      'tray.checkUpdate': 'Buscar actualizaciones …',
      'tray.quit': 'Salir'
    },

    fr: {
      'common.save': 'Enregistrer',
      'common.close': 'Fermer',
      'common.back': 'Retour',
      'common.next': 'Suivant',
      'common.finish': 'Terminer',
      'common.cancel': 'Annuler',
      'common.test': 'Tester',
      'common.reload': 'Recharger',
      'common.checking': 'Vérification …',
      'common.saved': 'Enregistré.',
      'common.loading': 'Chargement …',
      'common.language': 'Langue',
      'setup.title': 'Aura – Configuration',
      'setup.welcome.title': 'Bienvenue sur Aura',
      'setup.welcome.desc':
        'Votre assistant de bureau : bordure lumineuse, fenêtre de chat compacte, Live avec partage d’écran et dictée Rambler. Avec Gemini ou des modèles locaux.',
      'setup.welcome.time': 'La configuration prend environ deux minutes.',
      'setup.welcome.langLabel': 'Choisissez votre langue',
      'setup.welcome.langHint':
        'Détectée automatiquement depuis votre système. Modifiable à tout moment dans les paramètres.',
      'setup.welcome.start': 'Commencer',
      'setup.provider.title': 'Quel modèle ?',
      'setup.key.title': 'Créer une clé API Gemini en 60 secondes',
      'setup.budget.title': 'Définir un budget mensuel',
      'setup.done.title': 'Terminé',
      'setup.done.autostart': 'Démarrer automatiquement à la connexion',
      'panel.minTitle': 'Aura · Continuer à demander …',
      'panel.newChat': 'Nouveau chat',
      'panel.settings': 'Paramètres',
      'panel.close': 'Fermer',
      'panel.permHead': 'Mode d’approbation',
      'panel.modelHead': 'Choisir un modèle',
      'panel.modelRefresh': '↻ Actualiser',
      'panel.inputPlaceholder': 'Demander à Aura …',
      'panel.screen': 'Écran',
      'panel.sendTitle': 'Envoyer',
      'settings.title': 'Aura – Paramètres',
      'settings.secModel': 'Modèle IA',
      'settings.secCosts': 'Coûts',
      'settings.secAgent': 'Agent',
      'settings.secExt': 'Extensions',
      'settings.secShortcuts': 'Raccourcis clavier',
      'settings.secGeminiModels': 'Modèles Gemini',
      'settings.secLanguage': 'Langue',
      'settings.languageLabel': 'Langue de l’application et langue par défaut',
      'settings.secAppearance': 'Apparence et fenêtre',
      'settings.secBehavior': 'Comportement',
      'zentrale.newChat': 'Nouveau chat',
      'zentrale.nav.overview': 'Aperçu',
      'zentrale.nav.tasks': 'Planifié',
      'zentrale.nav.discover': 'Personnaliser',
      'zentrale.nav.settings': 'Paramètres et modèles',
      'zentrale.nav.more': 'Plus',
      'zentrale.nav.servers': 'Serveurs MCP',
      'zentrale.nav.tools': 'Outils',
      'zentrale.nav.rules': 'Règles',
      'zentrale.nav.instructions': 'Instructions',
      'zentrale.nav.memory': 'Mémoire',
      'zentrale.nav.secrets': 'Clés et comptes',
      'zentrale.nav.log': 'Journal d’activité',
      'zentrale.nav.doctor': 'Diagnostic',
      'zentrale.nav.profile': 'Profil',
      'zentrale.feedback': 'Envoyer un avis',
      'zentrale.openWeb': 'Ouvrir dans le navigateur',
      'zentrale.cfgLanguageLabel': 'Langue de l’app',
      'update.heading': 'Nouvelle version d’Aura disponible',
      'update.skip': 'Ignorer la version',
      'update.later': 'Plus tard',
      'update.install': 'Télécharger et installer',
      'tray.openAura': 'Ouvrir Aura',
      'tray.settings': 'Paramètres …',
      'tray.setup': 'Relancer la configuration …',
      'tray.feedback': 'Envoyer un avis …',
      'tray.checkUpdate': 'Rechercher des mises à jour …',
      'tray.quit': 'Quitter'
    },

    it: {
      'common.save': 'Salva',
      'common.close': 'Chiudi',
      'common.back': 'Indietro',
      'common.next': 'Avanti',
      'common.finish': 'Fine',
      'common.test': 'Verifica',
      'common.saved': 'Salvato.',
      'common.language': 'Lingua',
      'setup.title': 'Aura – Configurazione',
      'setup.welcome.title': 'Benvenuto in Aura',
      'setup.welcome.langLabel': 'Scegli la tua lingua',
      'setup.welcome.langHint':
        'Rilevata automaticamente dal sistema. Puoi cambiarla in qualsiasi momento nelle Impostazioni.',
      'setup.welcome.start': 'Inizia',
      'setup.done.title': 'Fatto',
      'panel.inputPlaceholder': 'Chiedi ad Aura …',
      'panel.screen': 'Schermo',
      'panel.settings': 'Impostazioni',
      'settings.title': 'Aura – Impostazioni',
      'settings.secLanguage': 'Lingua',
      'settings.languageLabel': 'Lingua dell’app e lingua predefinita',
      'zentrale.newChat': 'Nuova chat',
      'zentrale.nav.overview': 'Panoramica',
      'zentrale.nav.tasks': 'Pianificate',
      'zentrale.nav.discover': 'Personalizza',
      'zentrale.nav.settings': 'Impostazioni e modelli',
      'zentrale.nav.more': 'Altro',
      'zentrale.feedback': 'Invia feedback',
      'update.heading': 'Nuova versione di Aura disponibile',
      'update.install': 'Scarica e installa',
      'tray.openAura': 'Apri Aura',
      'tray.settings': 'Impostazioni …',
      'tray.quit': 'Esci'
    },

    pt: {
      'common.save': 'Guardar',
      'common.close': 'Fechar',
      'common.back': 'Voltar',
      'common.next': 'Seguinte',
      'common.finish': 'Concluir',
      'common.test': 'Testar',
      'common.saved': 'Guardado.',
      'common.language': 'Idioma',
      'setup.title': 'Aura – Configuração',
      'setup.welcome.title': 'Bem-vindo ao Aura',
      'setup.welcome.langLabel': 'Escolha o seu idioma',
      'setup.welcome.langHint':
        'Detetado automaticamente a partir do sistema. Pode alterar a qualquer momento nas Definições.',
      'setup.welcome.start': 'Começar',
      'setup.done.title': 'Concluído',
      'panel.inputPlaceholder': 'Perguntar ao Aura …',
      'panel.screen': 'Ecrã',
      'panel.settings': 'Definições',
      'settings.title': 'Aura – Definições',
      'settings.secLanguage': 'Idioma',
      'settings.languageLabel': 'Idioma da aplicação e idioma predefinido',
      'zentrale.newChat': 'Novo chat',
      'zentrale.nav.overview': 'Visão geral',
      'zentrale.nav.tasks': 'Agendado',
      'zentrale.nav.discover': 'Personalizar',
      'zentrale.nav.settings': 'Definições e modelos',
      'zentrale.nav.more': 'Mais',
      'zentrale.feedback': 'Enviar feedback',
      'update.heading': 'Nova versão do Aura disponível',
      'update.install': 'Transferir e instalar',
      'tray.openAura': 'Abrir Aura',
      'tray.settings': 'Definições …',
      'tray.quit': 'Sair'
    },

    nl: {
      'common.save': 'Opslaan',
      'common.close': 'Sluiten',
      'common.back': 'Terug',
      'common.next': 'Volgende',
      'common.finish': 'Voltooien',
      'common.saved': 'Opgeslagen.',
      'common.language': 'Taal',
      'setup.title': 'Aura – Installatie',
      'setup.welcome.title': 'Welkom bij Aura',
      'setup.welcome.langLabel': 'Kies je taal',
      'setup.welcome.langHint': 'Automatisch gedetecteerd via je systeem. Je kunt dit altijd wijzigen in Instellingen.',
      'setup.welcome.start': 'Aan de slag',
      'panel.inputPlaceholder': 'Vraag Aura …',
      'panel.screen': 'Scherm',
      'settings.title': 'Aura – Instellingen',
      'settings.secLanguage': 'Taal',
      'zentrale.newChat': 'Nieuwe chat',
      'zentrale.nav.settings': 'Instellingen & modellen',
      'tray.openAura': 'Aura openen',
      'tray.settings': 'Instellingen …',
      'tray.quit': 'Afsluiten'
    },

    pl: {
      'common.save': 'Zapisz',
      'common.close': 'Zamknij',
      'common.back': 'Wstecz',
      'common.next': 'Dalej',
      'common.finish': 'Zakończ',
      'common.saved': 'Zapisano.',
      'common.language': 'Język',
      'setup.title': 'Aura – Konfiguracja',
      'setup.welcome.title': 'Witamy w Aura',
      'setup.welcome.langLabel': 'Wybierz język',
      'setup.welcome.langHint': 'Wykryto automatycznie na podstawie systemu. Możesz to zmienić w Ustawieniach.',
      'setup.welcome.start': 'Rozpocznij',
      'panel.inputPlaceholder': 'Zapytaj Aurę …',
      'panel.screen': 'Ekran',
      'settings.title': 'Aura – Ustawienia',
      'settings.secLanguage': 'Język',
      'zentrale.newChat': 'Nowy czat',
      'zentrale.nav.settings': 'Ustawienia i modele',
      'tray.openAura': 'Otwórz Aura',
      'tray.settings': 'Ustawienia …',
      'tray.quit': 'Zakończ'
    },

    tr: {
      'common.save': 'Kaydet',
      'common.close': 'Kapat',
      'common.back': 'Geri',
      'common.next': 'İleri',
      'common.finish': 'Bitir',
      'common.saved': 'Kaydedildi.',
      'common.language': 'Dil',
      'setup.title': 'Aura – Kurulum',
      'setup.welcome.title': "Aura'ya Hoş Geldiniz",
      'setup.welcome.langLabel': 'Dilinizi seçin',
      'setup.welcome.langHint':
        'Sisteminizden otomatik olarak algılandı. Ayarlardan istediğiniz zaman değiştirebilirsiniz.',
      'setup.welcome.start': 'Başla',
      'panel.inputPlaceholder': "Aura'ya sor …",
      'panel.screen': 'Ekran',
      'settings.title': 'Aura – Ayarlar',
      'settings.secLanguage': 'Dil',
      'zentrale.newChat': 'Yeni Sohbet',
      'zentrale.nav.settings': 'Ayarlar ve Modeller',
      'tray.openAura': "Aura'yı Aç",
      'tray.settings': 'Ayarlar …',
      'tray.quit': 'Çıkış'
    },

    ru: {
      'common.save': 'Сохранить',
      'common.close': 'Закрыть',
      'common.back': 'Назад',
      'common.next': 'Далее',
      'common.finish': 'Готово',
      'common.saved': 'Сохранено.',
      'common.language': 'Язык',
      'setup.title': 'Aura – Настройка',
      'setup.welcome.title': 'Добро пожаловать в Aura',
      'setup.welcome.langLabel': 'Выберите язык',
      'setup.welcome.langHint': 'Определён автоматически по языку системы. Можно изменить в любой момент в Настройках.',
      'setup.welcome.start': 'Начать',
      'panel.inputPlaceholder': 'Спросить Aura …',
      'panel.screen': 'Экран',
      'settings.title': 'Aura – Настройки',
      'settings.secLanguage': 'Язык',
      'zentrale.newChat': 'Новый чат',
      'zentrale.nav.settings': 'Настройки и модели',
      'tray.openAura': 'Открыть Aura',
      'tray.settings': 'Настройки …',
      'tray.quit': 'Выход'
    },

    uk: {
      'common.save': 'Зберегти',
      'common.close': 'Закрити',
      'common.back': 'Назад',
      'common.next': 'Далі',
      'common.finish': 'Готово',
      'common.saved': 'Збережено.',
      'common.language': 'Мова',
      'setup.title': 'Aura – Налаштування',
      'setup.welcome.title': 'Ласкаво просимо до Aura',
      'setup.welcome.langLabel': 'Оберіть мову',
      'setup.welcome.langHint': 'Визначено автоматично за системою. Можна змінити будь-коли в Налаштуваннях.',
      'setup.welcome.start': 'Почати',
      'panel.inputPlaceholder': 'Запитати Aura …',
      'panel.screen': 'Екран',
      'settings.title': 'Aura – Налаштування',
      'settings.secLanguage': 'Мова',
      'zentrale.newChat': 'Новий чат',
      'zentrale.nav.settings': 'Налаштування та моделі',
      'tray.openAura': 'Відкрити Aura',
      'tray.settings': 'Налаштування …',
      'tray.quit': 'Вийти'
    },

    ar: {
      'common.save': 'حفظ',
      'common.close': 'إغلاق',
      'common.back': 'رجوع',
      'common.next': 'التالي',
      'common.finish': 'إنهاء',
      'common.saved': 'تم الحفظ.',
      'common.language': 'اللغة',
      'setup.title': 'Aura – الإعداد',
      'setup.welcome.title': 'مرحباً بك في Aura',
      'setup.welcome.langLabel': 'اختر لغتك',
      'setup.welcome.langHint': 'تم التعرف عليها تلقائياً من النظام. يمكنك تغييرها في أي وقت من الإعدادات.',
      'setup.welcome.start': 'ابدأ',
      'panel.inputPlaceholder': 'اسأل Aura …',
      'panel.screen': 'الشاشة',
      'settings.title': 'Aura – الإعدادات',
      'settings.secLanguage': 'اللغة',
      'zentrale.newChat': 'محادثة جديدة',
      'zentrale.nav.settings': 'الإعدادات والنماذج',
      'tray.openAura': 'فتح Aura',
      'tray.settings': 'الإعدادات …',
      'tray.quit': 'إنهاء'
    },

    hi: {
      'common.save': 'सहेजें',
      'common.close': 'बंद करें',
      'common.back': 'पीछे',
      'common.next': 'आगे',
      'common.finish': 'समाप्त',
      'common.saved': 'सहेजा गया।',
      'common.language': 'भाषा',
      'setup.title': 'Aura – सेटअप',
      'setup.welcome.title': 'Aura में आपका स्वागत है',
      'setup.welcome.langLabel': 'अपनी भाषा चुनें',
      'setup.welcome.langHint': 'आपके सिस्टम से स्वचालित रूप से पहचाना गया। आप इसे सेटिंग्स में कभी भी बदल सकते हैं।',
      'setup.welcome.start': 'शुरू करें',
      'panel.inputPlaceholder': 'Aura से पूछें …',
      'panel.screen': 'स्क्रीन',
      'settings.title': 'Aura – सेटिंग्स',
      'settings.secLanguage': 'भाषा',
      'zentrale.newChat': 'नई चैट',
      'zentrale.nav.settings': 'सेटिंग्स और मॉडल',
      'tray.openAura': 'Aura खोलें',
      'tray.settings': 'सेटिंग्स …',
      'tray.quit': 'बाहर निकलें'
    },

    zh: {
      'common.save': '保存',
      'common.close': '关闭',
      'common.back': '返回',
      'common.next': '下一步',
      'common.finish': '完成',
      'common.test': '测试',
      'common.saved': '已保存。',
      'common.language': '语言',
      'setup.title': 'Aura – 初始设置',
      'setup.welcome.title': '欢迎使用 Aura',
      'setup.welcome.langLabel': '选择你的语言',
      'setup.welcome.langHint': '已根据系统自动检测，你可以随时在设置中更改。',
      'setup.welcome.start': '开始使用',
      'setup.done.title': '设置完成',
      'panel.inputPlaceholder': '向 Aura 提问 …',
      'panel.screen': '屏幕',
      'panel.settings': '设置',
      'settings.title': 'Aura – 设置',
      'settings.secLanguage': '语言',
      'settings.languageLabel': '应用界面与默认回复语言',
      'zentrale.newChat': '新对话',
      'zentrale.nav.overview': '概览',
      'zentrale.nav.tasks': '定时任务',
      'zentrale.nav.discover': '自定义',
      'zentrale.nav.settings': '设置与模型',
      'zentrale.nav.more': '更多',
      'zentrale.feedback': '发送反馈',
      'update.heading': '有可用的 Aura 新版本',
      'update.install': '下载并安装',
      'tray.openAura': '打开 Aura',
      'tray.settings': '设置 …',
      'tray.quit': '退出'
    },

    ja: {
      'common.save': '保存',
      'common.close': '閉じる',
      'common.back': '戻る',
      'common.next': '次へ',
      'common.finish': '完了',
      'common.test': 'テスト',
      'common.saved': '保存しました。',
      'common.language': '言語',
      'setup.title': 'Aura – セットアップ',
      'setup.welcome.title': 'Aura へようこそ',
      'setup.welcome.langLabel': '言語を選択',
      'setup.welcome.langHint': 'システム設定から自動検出されました。いつでも設定から変更できます。',
      'setup.welcome.start': 'はじめる',
      'setup.done.title': '完了',
      'panel.inputPlaceholder': 'Aura に聞く …',
      'panel.screen': '画面',
      'panel.settings': '設定',
      'settings.title': 'Aura – 設定',
      'settings.secLanguage': '言語',
      'settings.languageLabel': 'アプリの表示言語と既定の応答言語',
      'zentrale.newChat': '新しいチャット',
      'zentrale.nav.overview': '概要',
      'zentrale.nav.tasks': 'スケジュール',
      'zentrale.nav.discover': 'カスタマイズ',
      'zentrale.nav.settings': '設定とモデル',
      'zentrale.nav.more': 'その他',
      'zentrale.feedback': 'フィードバックを送る',
      'update.heading': '新しいバージョンの Aura が利用可能です',
      'update.install': 'ダウンロードしてインストール',
      'tray.openAura': 'Aura を開く',
      'tray.settings': '設定 …',
      'tray.quit': '終了'
    },

    ko: {
      'common.save': '저장',
      'common.close': '닫기',
      'common.back': '뒤로',
      'common.next': '다음',
      'common.finish': '완료',
      'common.test': '테스트',
      'common.saved': '저장되었습니다.',
      'common.language': '언어',
      'setup.title': 'Aura – 설정',
      'setup.welcome.title': 'Aura에 오신 것을 환영합니다',
      'setup.welcome.langLabel': '언어를 선택하세요',
      'setup.welcome.langHint': '시스템에서 자동으로 감지되었습니다. 설정에서 언제든지 변경할 수 있습니다.',
      'setup.welcome.start': '시작하기',
      'setup.done.title': '완료',
      'panel.inputPlaceholder': 'Aura에게 물어보세요 …',
      'panel.screen': '화면',
      'panel.settings': '설정',
      'settings.title': 'Aura – 설정',
      'settings.secLanguage': '언어',
      'settings.languageLabel': '앱 언어 및 기본 응답 언어',
      'zentrale.newChat': '새 채팅',
      'zentrale.nav.overview': '개요',
      'zentrale.nav.tasks': '예약됨',
      'zentrale.nav.discover': '사용자 지정',
      'zentrale.nav.settings': '설정 및 모델',
      'zentrale.nav.more': '더보기',
      'zentrale.feedback': '피드백 보내기',
      'update.heading': '새 Aura 버전을 사용할 수 있습니다',
      'update.install': '다운로드 및 설치',
      'tray.openAura': 'Aura 열기',
      'tray.settings': '설정 …',
      'tray.quit': '종료'
    }
  };

  function t(key, lang, vars) {
    const code = langCode(lang);
    let str = (DICT[code] && DICT[code][key]) || DICT.en[key] || DICT.de[key] || key;
    if (vars && typeof vars === 'object') {
      for (const [k, v] of Object.entries(vars)) {
        str = str.replaceAll(`{${k}}`, String(v));
      }
    }
    return str;
  }

  // Common dynamically rendered German UI phrases (buttons, badges, empty states in zentrale.js / panel.js / ollama-ui.js)
  // translated automatically when the active language is not German.
  const DYNAMIC_PHRASES_DE_TO_EN = {
    Verbinden: 'Connect',
    Verbunden: 'Connected',
    Trennen: 'Disconnect',
    'Nicht verbunden': 'Not connected',
    Verfügbar: 'Available',
    Installiert: 'Installed',
    Installieren: 'Install',
    Deinstallieren: 'Uninstall',
    Einrichten: 'Set up',
    Konfigurieren: 'Configure',
    Bearbeiten: 'Edit',
    Löschen: 'Delete',
    Entfernen: 'Remove',
    Speichern: 'Save',
    Abbrechen: 'Cancel',
    Schließen: 'Close',
    Öffnen: 'Open',
    Hinzufügen: 'Add',
    Erstellen: 'Create',
    'Neu laden': 'Reload',
    Aktualisieren: 'Refresh',
    'Jetzt ausführen': 'Run now',
    Stoppen: 'Stop',
    Aktiv: 'Active',
    Aktiviert: 'Enabled',
    Deaktiviert: 'Disabled',
    Pausiert: 'Paused',
    Standard: 'Default',
    'Immer fragen': 'Always ask',
    'Nie fragen': 'Never ask',
    Aus: 'Off',
    Erlauben: 'Allow',
    Ablehnen: 'Deny',
    'Immer erlauben': 'Always allow',
    Prüfen: 'Check',
    Testen: 'Test',
    Gespeichert: 'Saved',
    'Gespeichert.': 'Saved.',
    'Lade …': 'Loading …',
    'Hardware erkannt': 'Hardware detected',
    'Hardware wird erkannt …': 'Detecting hardware …',
    'Keine Einträge': 'No entries',
    'Keine gespeicherten Chats.': 'No saved chats.',
    'Noch keine gespeicherten Chats': 'No saved chats yet',
    'Noch keine gespeicherten Chats.': 'No saved chats yet.',
    'Keine geplanten Aufgaben.': 'No scheduled tasks.',
    'Noch keine geplanten Aufgaben oder Cronjobs.': 'No scheduled tasks or cronjobs yet.',
    'Keine passenden Skills gefunden.': 'No matching skills found.',
    'Antwortet …': 'Replying …',
    Senden: 'Send',
    'Verbinde …': 'Connecting …',
    'Neu verbinden': 'Reconnect',
    'Nicht gespeichert': 'Unsaved',
    'Noch keine MCP-Server eingerichtet.': 'No MCP servers configured yet.',
    'Noch keine Schlüssel gespeichert.': 'No keys saved yet.',
    'Noch keine Einträge im Gedächtnis.': 'No memory entries yet.',
    'Noch keine Aktionen protokolliert.': 'No actions logged yet.',
    'Noch keine Feinregeln.': 'No custom rules yet.',
    'Im Ordner zeigen': 'Show in folder',
    'Ordner öffnen': 'Open folder',
    'Erneut prüfen': 'Check again',
    Kopieren: 'Copy',
    'Kopiert!': 'Copied!',
    'Eingebaute Werkzeuge': 'Built-in Tools',
    'MCP-Server': 'MCP Servers',
    Werkzeuge: 'Tools',
    Skills: 'Skills',
    Regeln: 'Rules',
    Gedächtnis: 'Memory',
    Aktionsprotokoll: 'Activity Log',
    Systemprüfung: 'System Check',
    Profil: 'Profile',
    Einstellungen: 'Settings',
    Übersicht: 'Overview',
    'Neuer Chat': 'New Chat'
  };

  function translateDynamicSubtree(container, lang) {
    if (!container || !container.querySelectorAll) return;
    const isDe = langCode(lang) === 'de';
    const els = container.querySelectorAll(
      'button, a, span, b, strong, h1, h2, h3, p, td, th, label, option, div.badge, div.muted, div.empty'
    );
    for (const el of els) {
      if (el.hasAttribute('data-i18n')) continue;
      if (el.children.length > 0) continue;
      const raw = (el.textContent || '').trim();
      if (!raw) continue;
      if (isDe) {
        if (el.dataset && el.dataset.i18nOrigDe) {
          el.textContent = el.dataset.i18nOrigDe;
        }
      } else {
        const key = (el.dataset && el.dataset.i18nOrigDe) || raw;
        const mapped = DYNAMIC_PHRASES_DE_TO_EN[key];
        if (mapped) {
          if (el.dataset && !el.dataset.i18nOrigDe) el.dataset.i18nOrigDe = key;
          el.textContent = mapped;
        }
      }
    }
  }

  let activeLangByDoc = new WeakMap();
  let observerByDoc = new WeakMap();

  function applyDom(doc, lang) {
    if (!doc) return;
    const code = langCode(lang);
    activeLangByDoc.set(doc, lang);
    const rootEl = doc.documentElement || (doc.ownerDocument && doc.ownerDocument.documentElement);
    if (rootEl) {
      rootEl.lang = code;
      rootEl.dir = isRtl(lang) ? 'rtl' : 'ltr';
    }
    const titleEl = doc.querySelector && doc.querySelector('title[data-i18n]');
    if (titleEl) {
      const k = titleEl.getAttribute('data-i18n');
      if (k) doc.title = t(k, lang);
    }
    if (!doc.querySelectorAll) return;
    doc.querySelectorAll('[data-i18n]').forEach((el) => {
      if (el.tagName === 'TITLE') return;
      const k = el.getAttribute('data-i18n');
      if (k) el.textContent = t(k, lang);
    });
    doc.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      const k = el.getAttribute('data-i18n-placeholder');
      if (k) el.setAttribute('placeholder', t(k, lang));
    });
    doc.querySelectorAll('[data-i18n-title]').forEach((el) => {
      const k = el.getAttribute('data-i18n-title');
      if (k) el.setAttribute('title', t(k, lang));
    });
    doc.querySelectorAll('[data-i18n-aria]').forEach((el) => {
      const k = el.getAttribute('data-i18n-aria');
      if (k) el.setAttribute('aria-label', t(k, lang));
    });
    if (doc.body) {
      translateDynamicSubtree(doc.body, lang);
      if (typeof MutationObserver !== 'undefined' && !observerByDoc.has(doc)) {
        const obs = new MutationObserver((mutations) => {
          const curLang = activeLangByDoc.get(doc);
          if (!curLang || langCode(curLang) === 'de') return;
          for (const m of mutations) {
            for (const node of m.addedNodes) {
              if (node && node.nodeType === 1) translateDynamicSubtree(node, curLang);
            }
          }
        });
        obs.observe(doc.body, { childList: true, subtree: true });
        observerByDoc.set(doc, obs);
      }
    }
  }

  const AuraI18n = {
    SUPPORTED_LANGUAGES,
    DICT,
    langCode,
    normalizeLanguage,
    isRtl,
    detectSystemLanguage,
    t,
    applyDom
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = AuraI18n;
  } else if (root) {
    root.AuraI18n = AuraI18n;
  }
})(typeof window !== 'undefined' ? window : globalThis);
