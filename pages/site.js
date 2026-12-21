const STORAGE_KEY = "mmw-pages-locale";
const LIVE_APP = "https://monkeymywords.bldhosting.com";
const LIVE_LOGIN = `${LIVE_APP}/login`;

/** @type {Record<"zh" | "en", Record<string, string>>} */
const MESSAGES = {
  zh: {
    metaTitle: "MonkeyMyWords — 与班级一起学单词",
    metaDescription:
      "MonkeyMyWords 帮助学校用关键词标记学生小组、分配教师，并为学习者提供词汇练习。",
    skipToContent: "跳到正文",
    brand: "MonkeyMyWords",
    langToggle: "English",
    langToggleAria: "切换到英文",
    headerLogin: "前往登录",
    eyebrow: "语言学习",
    heroTitle: "与班级一起学单词",
    heroIntro:
      "MonkeyMyWords 帮助学校用关键词标记学生小组、分配教师，并为每位学习者设置合适的词汇分类。",
    heroCtaPrimary: "打开应用",
    heroCtaSecondary: "登录",
    screenshotsTitle: "产品界面一览",
    screenshotsIntro:
      "以下为本地演示环境的界面截图，涵盖不同主题与角色；通过页顶语言切换可同步更换截图与说明文字（中/英界面各一套）。",
    screenshotLoginCaption: "登录 · 深色主题",
    screenshotLoginAlt: "登录页：邮箱与密码表单，深色主题。",
    screenshotAdminUsersCaption: "管理员用户 · 浅色主题",
    screenshotAdminUsersAlt: "管理员界面：页头与用户列表，浅色主题。",
    screenshotStudentProgressCaption: "学生进度 · 海洋主题",
    screenshotStudentProgressAlt: "学生进度页：练习统计摘要，海洋主题。",
    screenshotTeacherProgressCaption: "教师进度 · 暖色深色主题",
    screenshotTeacherProgressAlt: "教师小组进度：所负责班级的学习汇总，暖色深色主题。",
    screenshotFlashCardsCaption: "闪卡 · 高对比浅色",
    screenshotFlashCardsAlt: "闪卡练习：Animals 词表翻卡界面，高对比浅色主题。",
    screenshotWordMatchCaption: "单词配对 · 高对比深色",
    screenshotWordMatchAlt: "单词配对：中英文配对游戏，高对比深色主题。",
    audienceTitle: "面向学校与班级",
    audienceIntro:
      "为需要把名单、教师和词汇安排理清楚的学校而设计。教师专注自己的小组，学生只看到自己被分配的内容。",
    audienceCard1Title: "按班级组织",
    audienceCard1Body: "用名称和关键词区分小组，方便在多人协作时快速找到对应班级。",
    audienceCard2Title: "教职工开通账号",
    audienceCard2Body: "不开放公众注册。管理员和教师为学生创建账号，安全可控。",
    audienceCard3Title: "角色工作台",
    audienceCard3Body: "登录后进入与角色匹配的管理界面，从安排小组到开始练习，路径清晰。",
    rolesTitle: "清晰角色",
    rolesIntro: "管理员、教师、学生各司其职，权限边界明确。",
    roleAdmin: "管理员",
    roleAdminBody: "管理用户与整体结构，创建小组、关键词与全局分类，并为小组指定教师。",
    roleTeacher: "教师",
    roleTeacherBody: "在自己负责的小组中添加学生、分配分类，并带领班级开始练习。",
    roleStudent: "学生",
    roleStudentBody: "查看自己被分配的小组与分类，在授权范围内使用练习应用。",
    groupsTitle: "关键词小组",
    groupsIntro:
      "用 group a、grade 5 等标签标记班级，方便教师找到对应名单；每位学生可带有适合的词汇分类。",
    groupsCard1Title: "小组与关键词",
    groupsCard1Body: "小组有显示名称和一组规范化关键词，便于搜索与协作。",
    groupsCard2Title: "指定教师",
    groupsCard2Body: "每个小组由一名教师负责，学生通过小组关系与教师的工作流相连。",
    groupsCard3Title: "分类标签",
    groupsCard3Body: "全局分类（例如 Animals）由教职工分配给学生，为后续练习打下基础。",
    practiceTitle: "入门练习应用",
    practiceIntro:
      "登录后可从练习中心打开闪卡与单词配对两款入门应用，使用内置 Animals 词表；方向可选中文→英文或英文→中文。",
    practiceCard1Title: "闪卡",
    practiceCard1Body: "翻卡记忆，在两种语言方向之间切换，适合快速复习。",
    practiceCard2Title: "单词配对",
    practiceCard2Body: "将中文与英文配对，在互动中巩固词汇。",
    practiceCard3Title: "双语词表",
    practiceCard3Body: "当前版本使用固定的 Animals 列表，无需教师先行录入即可体验。",
    bilingualTitle: "中英双语",
    bilingualIntro: "随时切换语言，界面在两种语言下都清晰易读。",
    bilingualBody: "默认中文，可一键切换到英文；产品文案与导航在两种语言间保持一致。",
    ctaTitle: "准备好试试了吗？",
    ctaBody: "应用托管在 Cloudflare 上。使用学校提供的账号登录，开始安排班级或进入练习。",
    ctaButton: "前往 MonkeyMyWords",
    footerNote: "本页为公开介绍站点；",
    footerLive: "在线应用",
    footerSuffix: "需要学校开通的账号。",
  },
  en: {
    metaTitle: "MonkeyMyWords — Learn words together with your class",
    metaDescription:
      "MonkeyMyWords helps schools organize keyword-tagged groups, assign teachers, and deliver vocabulary practice.",
    skipToContent: "Skip to content",
    brand: "MonkeyMyWords",
    langToggle: "中文",
    langToggleAria: "Switch to Chinese",
    headerLogin: "Go to login",
    eyebrow: "Language building",
    heroTitle: "Learn words together with your class",
    heroIntro:
      "MonkeyMyWords helps schools organize students into keyword-tagged groups, assign teachers, and give each learner the categories they need.",
    heroCtaPrimary: "Open the app",
    heroCtaSecondary: "Log in",
    screenshotsTitle: "Screenshots",
    screenshotsIntro:
      "Local demo captures across themes and roles. Use the language toggle at the top to switch screenshot images and captions between Chinese and English UI.",
    screenshotLoginCaption: "Login · dark theme",
    screenshotLoginAlt: "Sign-in page with email and password fields, dark theme.",
    screenshotAdminUsersCaption: "Admin users · light theme",
    screenshotAdminUsersAlt: "Admin dashboard header and users list, light theme.",
    screenshotStudentProgressCaption: "Student progress · ocean theme",
    screenshotStudentProgressAlt: "Student progress summary with practice stats, ocean theme.",
    screenshotTeacherProgressCaption: "Teacher progress · warm-dark theme",
    screenshotTeacherProgressAlt:
      "Teacher group progress rollup for owned groups, warm-dark theme.",
    screenshotFlashCardsCaption: "Flash cards · high-contrast light",
    screenshotFlashCardsAlt:
      "Flash cards practice for the Animals deck, high-contrast light theme.",
    screenshotWordMatchCaption: "Word match · high-contrast dark",
    screenshotWordMatchAlt:
      "Word match pairing game for the Animals deck, high-contrast dark theme.",
    audienceTitle: "Built for schools and classes",
    audienceIntro:
      "For teams that need clear rosters, teacher assignments, and vocabulary organization. Teachers work within their groups; students see only what is assigned to them.",
    audienceCard1Title: "Organize by class",
    audienceCard1Body:
      "Use names and keywords so staff can find the right roster when many groups are active.",
    audienceCard2Title: "Staff-provisioned accounts",
    audienceCard2Body:
      "Public sign-up is off. Admins and teachers create student accounts with controlled access.",
    audienceCard3Title: "Role dashboards",
    audienceCard3Body:
      "After sign-in, each role lands on a focused workspace—from group setup to practice.",
    rolesTitle: "Clear roles",
    rolesIntro: "Admins, teachers, and students each have a defined scope.",
    roleAdmin: "Admin",
    roleAdminBody:
      "Manage users and structure, create groups and keywords, maintain global categories, and assign a teacher per group.",
    roleTeacher: "Teacher",
    roleTeacherBody:
      "Add students to your groups, assign categories, and lead practice with your class.",
    roleStudent: "Student",
    roleStudentBody:
      "View your assigned groups and categories, and use practice apps within your access.",
    groupsTitle: "Keyword groups",
    groupsIntro:
      "Tag classes with labels like group a or grade 5 so teachers can find the right roster. Each learner can carry the categories they need.",
    groupsCard1Title: "Groups and keywords",
    groupsCard1Body:
      "Groups have a display name and normalized keyword tags for discovery and collaboration.",
    groupsCard2Title: "Assigned teacher",
    groupsCard2Body:
      "Each group has one teacher; students connect to teacher workflows through group membership.",
    groupsCard3Title: "Categories",
    groupsCard3Body:
      "Global categories (for example Animals) are assigned by staff to prepare learners for practice.",
    practiceTitle: "Starter practice apps",
    practiceIntro:
      "Signed-in users open flash cards and word match from the apps hub, using a built-in Animals deck. Direction can be Chinese → English or English → Chinese.",
    practiceCard1Title: "Flash cards",
    practiceCard1Body: "Flip through cards and switch direction for quick review.",
    practiceCard2Title: "Word match",
    practiceCard2Body: "Pair Chinese and English prompts in an interactive round.",
    practiceCard3Title: "Bilingual deck",
    practiceCard3Body:
      "The current release uses a fixed Animals list so you can try practice without authoring content first.",
    bilingualTitle: "Chinese and English",
    bilingualIntro: "Switch languages anytime. The interface stays readable in both.",
    bilingualBody:
      "Chinese is the default; switch to English in one tap. Copy and navigation stay aligned across locales.",
    ctaTitle: "Ready to explore?",
    ctaBody:
      "The live app runs on Cloudflare. Sign in with accounts your school provides to manage classes or start practicing.",
    ctaButton: "Go to MonkeyMyWords",
    footerNote: "This page is a public showcase; the ",
    footerLive: "live app",
    footerSuffix: " requires a school-provisioned account.",
  },
};

/** @type {"zh" | "en"} */
let locale = "zh";

/**
 * @param {"zh" | "en"} next
 */
function setLocale(next) {
  locale = next;
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    /* ignore quota / private mode */
  }
  applyLocale();
}

function readStoredLocale() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === "zh" || stored === "en") {
      return stored;
    }
  } catch {
    /* ignore */
  }
  return "zh";
}

function applyLocale() {
  const strings = MESSAGES[locale];
  document.documentElement.lang = locale === "zh" ? "zh-Hans" : "en";

  const title = document.querySelector("title");
  if (title) {
    title.textContent = strings.metaTitle;
  }

  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc) {
    metaDesc.setAttribute("content", strings.metaDescription);
  }

  document.querySelectorAll("[data-i18n]").forEach((node) => {
    const key = node.getAttribute("data-i18n");
    if (!key || !(key in strings)) {
      return;
    }
    const text = strings[key];
    if (node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement) {
      node.placeholder = text;
    } else {
      node.textContent = text;
    }
  });

  document.querySelectorAll("[data-i18n-aria]").forEach((node) => {
    const key = node.getAttribute("data-i18n-aria");
    if (key && key in strings) {
      node.setAttribute("aria-label", strings[key]);
    }
  });

  document.querySelectorAll("[data-i18n-alt]").forEach((node) => {
    const key = node.getAttribute("data-i18n-alt");
    if (key && key in strings) {
      node.setAttribute("alt", strings[key]);
    }
  });

  document.querySelectorAll("[data-screenshot]").forEach((node) => {
    const id = node.getAttribute("data-screenshot");
    if (id && node instanceof HTMLImageElement) {
      node.src = `./screenshots/${id}-${locale}.png`;
    }
  });

  const toggle = document.getElementById("lang-toggle");
  if (toggle) {
    toggle.setAttribute("aria-label", strings.langToggleAria);
  }
}

function init() {
  locale = readStoredLocale();
  applyLocale();

  const toggle = document.getElementById("lang-toggle");
  if (toggle) {
    toggle.addEventListener("click", () => {
      setLocale(locale === "zh" ? "en" : "zh");
    });
  }

  document.querySelectorAll("[data-live-app]").forEach((node) => {
    if (node instanceof HTMLAnchorElement) {
      const path = node.getAttribute("data-live-path");
      node.href = path ? `${LIVE_APP}${path}` : LIVE_APP;
      node.setAttribute("rel", "noopener noreferrer");
    }
  });

  document.querySelectorAll("[data-live-login]").forEach((node) => {
    if (node instanceof HTMLAnchorElement) {
      node.href = LIVE_LOGIN;
      node.setAttribute("rel", "noopener noreferrer");
    }
  });
}

// GitHub Pages showcase script; vinext may evaluate this file in the Worker.
if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
}
