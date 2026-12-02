/*
 * Duo Ready — curated database of apps known to be optimized for iPhone Duo.
 *
 * Apple publishes no machine-readable "Made for iPhone Duo" flag, so this list is the
 * source of truth. Seeded from Apple's newsroom post "Developers bring incredible new
 * app experiences to iPhone Duo" (Oct 22, 2026). Add entries as apps earn the badge.
 *
 * Fields
 *   name     Display name, also used for matching (case/punctuation-insensitive).
 *   aliases  Other names the App Store listing may start with.
 *   artist   Substrings of the developer name (artistName) that confirm a name match.
 *            Leave empty when unsure; matching then relies on the exact name.
 *   genre    App Store primaryGenreName, used to suggest alternatives in the same category.
 *   status   "optimized" | "coming" (announced, not shipped yet)
 *   region   Optional: where Apple highlighted it.
 *   source   "story" = App Store editorial story; default = Apple Newsroom post.
 *   id       Optional App Store trackId — the most reliable match. Pin these over time.
 */
const DUO_DB = {
  updated: "2026-12-02",
  sources: {
    newsroom: { label: "Apple Newsroom, Oct 22, 2026", url: "https://www.apple.com/newsroom/2026/10/developers-bring-incredible-new-app-experiences-to-iphone-duo/" },
    story: { label: "App Store story “Great Apps on iPhone Duo”", url: "https://apps.apple.com/us/story/id6820646846" }
  },
  sdkCutoff: "2026-10-15", // App Store Connect began accepting Xcode 27.1 / iOS 27.1 SDK builds
  apps: [
    { name: "Netflix", artist: ["netflix"], genre: "Entertainment", status: "optimized", id: 363590051 },
    { name: "Prime Video", aliases: ["Amazon Prime Video"], artist: ["amzn", "amazon"], genre: "Entertainment", status: "optimized", id: 545519333 },
    { name: "Paramount+", aliases: ["Paramount Plus"], artist: ["paramount", "cbs"], genre: "Entertainment", status: "optimized", id: 530168168 },
    { name: "MLB", aliases: ["MLB App"], artist: ["mlb"], genre: "Sports", status: "optimized", id: 493619333 },
    { name: "PGA TOUR", artist: ["pga"], genre: "Sports", status: "optimized", id: 489689106 },
    { name: "Microsoft Word", aliases: ["Word"], artist: ["microsoft"], genre: "Productivity", status: "coming", id: 586447913 },
    { name: "Microsoft Outlook", aliases: ["Outlook"], artist: ["microsoft"], genre: "Productivity", status: "coming", id: 951937596 },
    { name: "Zoom", aliases: ["Zoom Workplace"], artist: ["zoom"], genre: "Business", status: "optimized", id: 546505307 },
    { name: "Slack", artist: ["slack"], genre: "Business", status: "optimized", id: 618783545 },
    { name: "Salesforce", artist: ["salesforce"], genre: "Business", status: "optimized", id: 404249815 },
    { name: "Fantastical", artist: ["flexibits"], genre: "Productivity", status: "optimized", id: 718043190 },
    { name: "Notewise", artist: [], genre: "Productivity", status: "optimized", id: 6480045936 },
    { name: "Things 3", aliases: ["Things"], artist: ["cultured code"], genre: "Productivity", status: "optimized", id: 904237743 },
    { name: "Bear", aliases: ["Bear Markdown Notes"], artist: ["shiny frog"], genre: "Productivity", status: "optimized", id: 1016366447 },
    { name: "Detail", artist: ["detail"], genre: "Photo & Video", status: "optimized", id: 1673518618 },
    { name: "Edits", aliases: ["Edits, an Instagram app"], artist: ["instagram", "meta"], genre: "Photo & Video", status: "optimized", id: 6738967378 },
    { name: "VLLO", artist: ["vimosoft"], genre: "Photo & Video", status: "optimized", id: 952050883 },
    { name: "Asphalt Legends", artist: ["gameloft"], genre: "Games", status: "optimized", id: 805603214 },
    { name: "Zenless Zone Zero", artist: ["cognosphere", "hoyoverse"], genre: "Games", status: "coming" },
    { name: "UnGodly", artist: ["azra"], genre: "Games", status: "coming" },
    { name: "Sneaky Sasquatch", artist: [], genre: "Games", status: "optimized", id: 1098342019 },
    { name: "Retrocade", artist: [], genre: "Games", status: "optimized", id: 6746784702 },
    { name: "Deck-Man", artist: [], genre: "Music", status: "optimized", id: 6817070335 },
    { name: "NYT Cooking", artist: ["new york times"], genre: "Food & Drink", status: "optimized", id: 911422904 },
    { name: "LTK", artist: ["rewardstyle", "ltk"], genre: "Shopping", status: "optimized", id: 1154027990 },
    { name: "Lowe's", aliases: ["Lowes"], artist: ["lowe"], genre: "Shopping", status: "optimized", id: 457954781 },
    { name: "Shop", artist: ["shopify"], genre: "Shopping", status: "optimized", id: 1223471316 },
    { name: "OpenTable", artist: ["opentable"], genre: "Food & Drink", status: "optimized", id: 296581815 },
    { name: "DoorDash", artist: ["doordash"], genre: "Food & Drink", status: "coming", id: 719972451 },
    { name: "Yelp", artist: ["yelp"], genre: "Food & Drink", status: "optimized", id: 284910350 },
    { name: "Lyft", artist: ["lyft"], genre: "Travel", status: "optimized", id: 529379082 },
    { name: "American Airlines", artist: ["american airlines"], genre: "Travel", status: "optimized", id: 382698565 },
    { name: "United Airlines", aliases: ["United"], artist: ["united airlines"], genre: "Travel", status: "optimized", id: 449945214 },
    { name: "Flighty", artist: ["flighty"], genre: "Travel", status: "optimized", id: 1358823008 },
    { name: "Sky Guide", artist: [], genre: "Reference", status: "optimized", id: 576588894 },
    { name: "Tide Guide", artist: [], genre: "Weather", status: "optimized", id: 1406371071 },
    { name: "edjing Mix", artist: ["mwm", "edjing"], genre: "Music", status: "optimized", id: 493226494 },
    { name: "Next Shot", artist: [], genre: "Sports", status: "optimized" },
    { name: "Airmail", artist: ["bloop"], genre: "Productivity", status: "optimized", region: "Europe", id: 993160329 },
    { name: "Craft", aliases: ["Craft Docs"], artist: ["luki", "craft"], genre: "Productivity", status: "optimized", region: "Europe", id: 1487937127 },
    { name: "Tiimo", artist: ["tiimo"], genre: "Productivity", status: "optimized", region: "Europe", id: 1480220328 },
    { name: "Tripsy", artist: [], genre: "Travel", status: "optimized", region: "Latin America", id: 1429967544 },
    { name: "SmartGym", artist: [], genre: "Health & Fitness", status: "optimized", region: "Latin America", id: 922744883 },
    { name: "Moises", artist: ["moises"], genre: "Music", status: "optimized", region: "Latin America", id: 1515796612 },
    { name: "WEBTOON", artist: ["webtoon", "naver"], genre: "Books", status: "optimized", region: "Korea", id: 894546091 },
    { name: "NAVER SERIES", artist: ["naver"], genre: "Books", status: "optimized", region: "Korea" },
    { name: "KakaoTalk", artist: ["kakao"], genre: "Social Networking", status: "optimized", region: "Korea" },
    { name: "KakaoPage", artist: ["kakao"], genre: "Books", status: "optimized", region: "Korea" },
    { name: "BAND", artist: ["naver"], genre: "Social Networking", status: "optimized", region: "Korea" },
    { name: "iQIYI", artist: ["iqiyi"], genre: "Entertainment", status: "optimized", region: "China" },
    { name: "WPS Office", artist: ["kingsoft", "wps"], genre: "Productivity", status: "optimized", region: "China" },
    { name: "Xmind", artist: ["xmind"], genre: "Productivity", status: "optimized", region: "China", id: 1286983622 },
    { name: "Weibo", artist: ["weibo", "sina"], genre: "Social Networking", status: "optimized", region: "China", id: 350962117 },
    { name: "AMap", artist: ["autonavi", "amap"], genre: "Navigation", status: "optimized", region: "China" },
    { name: "rednote", artist: ["xingin", "rednote"], genre: "Social Networking", status: "optimized", region: "China" },
    // App Store editorial story "Great Apps on iPhone Duo" (apps.apple.com/us/story/id6820646846)
    { name: "Timepage", genre: "Productivity", status: "optimized", id: 989178902, source: "story" },
    { name: "Penbook", genre: "Productivity", status: "optimized", id: 1473064295, source: "story" },
    { name: "CapWords", genre: "Education", status: "optimized", id: 6738896465, source: "story" },
    { name: "Portal", genre: "Health & Fitness", status: "optimized", id: 1436994560, source: "story" },
    { name: "Crouton", genre: "Food & Drink", status: "optimized", id: 1461650987, source: "story" },
    { name: "Finalist", genre: "Productivity", status: "optimized", id: 6447014685, source: "story" },
    { name: "(Not Boring) Camera", genre: "Photo & Video", status: "optimized", id: 6737783441, source: "story" },
    { name: "Tiny Computers", genre: "Entertainment", status: "optimized", id: 6816896250, source: "story" },
    { name: "Wakeout!", genre: "Health & Fitness", status: "optimized", id: 1242116567, source: "story" },
    { name: "Essayist", genre: "Productivity", status: "optimized", id: 1537845384, source: "story" },
    { name: "TypeDraw", genre: "Productivity", status: "optimized", id: 6822194774, source: "story" },
    { name: "Strava", genre: "Health & Fitness", status: "optimized", id: 426826309, source: "story" },
    { name: "Raylie", genre: "Travel", status: "optimized", id: 6793443320, source: "story" },
    { name: "Hypelist", genre: "Lifestyle", status: "optimized", id: 1636503066, source: "story" },
    { name: "Classix", genre: "Entertainment", status: "optimized", id: 1071737169, source: "story" },
    { name: "Weather360", genre: "Weather", status: "optimized", id: 6761504115, source: "story" },
    { name: "Headspace", genre: "Health & Fitness", status: "optimized", id: 493145008, source: "story" },
    { name: "Noteshelf", genre: "Productivity", status: "optimized", id: 6458735203, source: "story" },
    { name: "Scratchbook: National Parks", genre: "Travel", status: "optimized", id: 6790084669, source: "story" },
    { name: "Waterllama", genre: "Health & Fitness", status: "optimized", id: 1454778585, source: "story" },
    { name: "Seven", genre: "Health & Fitness", status: "optimized", id: 650276551, source: "story" },
    { name: "FOX One", genre: "Entertainment", status: "optimized", id: 6746049430, source: "story" },
    { name: "Reeder", genre: "News", status: "optimized", id: 6475002485, source: "story" },
    { name: "Sofa", genre: "Productivity", status: "optimized", id: 1276554886, source: "story" },
    { name: "Papelle", genre: "Lifestyle", status: "optimized", id: 6816144743, source: "story" },
    { name: "Night Sky", genre: "Reference", status: "optimized", id: 475772902, source: "story" },
    { name: "Mockup", genre: "Graphics & Design", status: "optimized", id: 1527554407, source: "story" },
    { name: "(Not Boring) Weather", genre: "Weather", status: "optimized", id: 1531063436, source: "story" },
    { name: "Sequel", genre: "Entertainment", status: "optimized", id: 1630746993, source: "story" },
    { name: "NBA", genre: "Sports", status: "optimized", id: 484672289, source: "story" },
    { name: "Weather mini", genre: "Weather", status: "optimized", id: 892589817, source: "story" },
    { name: "Streaks Workout", genre: "Health & Fitness", status: "optimized", id: 1044950341, source: "story" },
    { name: "Pollster Pass", genre: "News", status: "optimized", id: 6744908209, source: "story" },
    { name: "MD Vinyl", genre: "Music", status: "optimized", id: 1606306441, source: "story" },
    { name: "Slopes", genre: "Sports", status: "optimized", id: 643351983, source: "story" },
    { name: "Callsheet", genre: "Entertainment", status: "optimized", id: 1672356376, source: "story" },
    { name: "Eline's Table", genre: "Food & Drink", status: "optimized", id: 6517349499, source: "story" },
    { name: "Medium", genre: "News", status: "optimized", id: 828256236, source: "story" },
    { name: "DayCity", genre: "Weather", status: "optimized", id: 6757228109, source: "story" },
    { name: "Solstice", genre: "Weather", status: "optimized", id: 1547580907, source: "story" },
    { name: "Taobao", artist: ["taobao", "alibaba"], genre: "Shopping", status: "optimized", region: "China", id: 387682726 }
  ]
};
if (typeof module !== "undefined") module.exports = DUO_DB; else window.DUO_DB = DUO_DB;
