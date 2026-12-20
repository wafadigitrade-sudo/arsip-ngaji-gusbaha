#!/usr/bin/env node
"use strict";

/**
 * Arsip Ngaji Gus Baha — Build & XML Validator Script (Node.js Bawaan)
 *
 * Tugas:
 * 1. Membaca config.json sebagai pusat konfigurasi.
 * 2. Menyalin src/css/* -> docs/css/ dan src/js/* -> docs/js/ untuk GitHub Pages.
 * 3. Menggabungkan src/xml/* -> dist/theme.xml dengan sanitasi XML ketat.
 * 4. Memvalidasi well-formedness XML Blogger v3 (tag berpasangan, atribut,
 *    CDATA, tidak ada karakter & liar, dan tidak ada placeholder tersisa).
 */

const fs = require("fs");
const path = require("path");

const ROOT_DIR = path.resolve(__dirname, "..");
const CONFIG_PATH = path.join(ROOT_DIR, "config.json");
const SRC_CSS_DIR = path.join(ROOT_DIR, "src", "css");
const SRC_JS_DIR = path.join(ROOT_DIR, "src", "js");
const SRC_XML_DIR = path.join(ROOT_DIR, "src", "xml");
const DOCS_CSS_DIR = path.join(ROOT_DIR, "docs", "css");
const DOCS_JS_DIR = path.join(ROOT_DIR, "docs", "js");
const DIST_DIR = path.join(ROOT_DIR, "dist");
const DIST_THEME_PATH = path.join(DIST_DIR, "theme.xml");

const HTML_NON_VOID_TAGS = new Set([
  "a",
  "article",
  "aside",
  "button",
  "details",
  "div",
  "footer",
  "form",
  "h1",
  "h2",
  "h3",
  "h4",
  "header",
  "iframe",
  "label",
  "li",
  "main",
  "nav",
  "ol",
  "p",
  "script",
  "section",
  "span",
  "summary",
  "textarea",
  "title",
  "ul"
]);

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function readUtf8(filePath) {
  return fs.readFileSync(filePath, "utf8");
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function escapeJsString(str) {
  return String(str)
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\r/g, "\\r")
    .replace(/\n/g, "\\n");
}

function escapeJsonString(str) {
  return JSON.stringify(String(str)).slice(1, -1);
}

/**
 * Menormalkan githubPagesBaseUrl:
 * - Jika pengguna mengisi URL repositori GitHub (https://github.com/user/repo.git),
 *   otomatis diarahkan ke URL publik GitHub Pages (https://user.github.io/repo)
 *   agar CSS/JS dapat dimuat langsung oleh Blogger.
 * - Jika sudah berupa URL github.io atau domain kustom, dipakai apa adanya.
 */
function resolveAssetBaseUrl(rawUrl) {
  const cleaned = String(rawUrl || "").trim().replace(/\/+$/, "");
  const githubRepoMatch = cleaned.match(
    /^https?:\/\/github\.com\/([^/]+)\/([^/]+?)(?:\.git)?$/i
  );

  if (githubRepoMatch) {
    const owner = githubRepoMatch[1];
    const repo = githubRepoMatch[2];
    const pagesUrl = `https://${owner}.github.io/${repo}`;
    return {
      url: pagesUrl,
      convertedFromRepo: true,
      original: cleaned
    };
  }

  return {
    url: cleaned,
    convertedFromRepo: false,
    original: cleaned
  };
}

function loadConfig() {
  if (!fs.existsSync(CONFIG_PATH)) {
    throw new Error(`Berkas konfigurasi tidak ditemukan: ${CONFIG_PATH}`);
  }
  const config = JSON.parse(readUtf8(CONFIG_PATH));

  const requiredFields = [
    "siteName",
    "tagline",
    "githubPagesBaseUrl",
    "assetVersion",
    "contactEmail",
    "labels"
  ];

  for (const field of requiredFields) {
    if (
      config[field] === undefined ||
      config[field] === null ||
      config[field] === ""
    ) {
      throw new Error(`Field wajib '${field}' kosong atau hilang di config.json`);
    }
  }

  if (!Array.isArray(config.labels) || config.labels.length === 0) {
    throw new Error("Field 'labels' di config.json harus berupa array tidak kosong.");
  }

  return config;
}

function copyDirectoryFiles(srcDir, destDir) {
  ensureDir(destDir);
  const entries = fs.readdirSync(srcDir, { withFileTypes: true });
  const copied = [];

  for (const entry of entries) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);

    if (entry.isDirectory()) {
      const nested = copyDirectoryFiles(srcPath, destPath);
      copied.push(...nested);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
      copied.push(path.relative(ROOT_DIR, destPath));
    }
  }

  return copied;
}

function buildNavLinksXml(labels) {
  return labels
    .map((label) => {
      const href = `/search/label/${encodeURIComponent(label)}`;
      const safeLabel = escapeXml(label);
      return `        <li><a class='nav-link' href='${escapeXml(href)}'>${safeLabel}</a></li>`;
    })
    .join("\n");
}

function buildSidebarLabelFallbacksXml(labels) {
  return labels
    .map((label) => {
      const href = `/search/label/${encodeURIComponent(label)}`;
      const safeLabel = escapeXml(label);
      return `            <li><a href='${escapeXml(href)}'><span>${safeLabel}</span></a></li>`;
    })
    .join("\n");
}

function indentBlock(content, spaces) {
  const prefix = " ".repeat(spaces);
  return content
    .replace(/\r\n/g, "\n")
    .trimEnd()
    .split("\n")
    .map((line) => (line.length ? prefix + line : ""))
    .join("\n");
}

function buildThemeXml(config, assetBaseUrl) {
  const baseXml = readUtf8(path.join(SRC_XML_DIR, "theme.base.xml"));
  const headXml = readUtf8(path.join(SRC_XML_DIR, "head.xml"));
  const headerXml = readUtf8(path.join(SRC_XML_DIR, "header.xml"));
  const mainXml = readUtf8(path.join(SRC_XML_DIR, "main.xml"));
  const sidebarXml = readUtf8(path.join(SRC_XML_DIR, "sidebar.xml"));
  const footerXml = readUtf8(path.join(SRC_XML_DIR, "footer.xml"));

  const reportFormUrl = String(config.reportFormUrl || "").trim();
  const reportUrlRaw = reportFormUrl
    ? reportFormUrl
    : `mailto:${config.contactEmail}?subject=${encodeURIComponent(
        `Koreksi Transkrip - ${config.siteName}`
      )}`;
  const reportTargetAttr = reportFormUrl
    ? " rel='noopener noreferrer' target='_blank'"
    : "";

  const pages = config.pages || {};
  const pageAbout = pages.about || "/p/tentang-kami.html";
  const pageContact = pages.contact || "/p/kontak.html";
  const pagePrivacy = pages.privacy || "/p/kebijakan-privasi.html";
  const pageDisclaimer = pages.disclaimer || "/p/disclaimer.html";

  let output = baseXml
    .replace("{{HEAD}}", indentBlock(headXml, 2))
    .replace("{{HEADER}}", indentBlock(headerXml, 2))
    .replace("{{MAIN}}", indentBlock(mainXml, 8))
    .replace("{{SIDEBAR}}", indentBlock(sidebarXml, 8))
    .replace("{{FOOTER}}", indentBlock(footerXml, 2));

  const replacements = {
    "{{SITE_NAME}}": escapeXml(config.siteName),
    "{{SITE_NAME_JS}}": escapeJsString(config.siteName),
    "{{TAGLINE}}": escapeXml(config.tagline),
    "{{TAGLINE_JSON}}": escapeJsonString(config.tagline),
    "{{ASSET_BASE_URL}}": escapeXml(assetBaseUrl),
    "{{ASSET_VERSION}}": escapeXml(config.assetVersion),
    "{{ASSET_VERSION_JS}}": escapeJsString(config.assetVersion),
    "{{CONTACT_EMAIL}}": escapeXml(config.contactEmail),
    "{{CONTACT_EMAIL_JS}}": escapeJsString(config.contactEmail),
    "{{REPORT_FORM_URL_JS}}": escapeJsString(reportFormUrl),
    "{{REPORT_URL}}": escapeXml(reportUrlRaw),
    "{{REPORT_TARGET_ATTR}}": reportTargetAttr,
    "{{NAV_LINKS}}": buildNavLinksXml(config.labels),
    "{{SIDEBAR_LABEL_FALLBACKS}}": buildSidebarLabelFallbacksXml(config.labels),
    "{{PAGE_ABOUT}}": escapeXml(pageAbout),
    "{{PAGE_CONTACT}}": escapeXml(pageContact),
    "{{PAGE_PRIVACY}}": escapeXml(pagePrivacy),
    "{{PAGE_DISCLAIMER}}": escapeXml(pageDisclaimer)
  };

  for (const [token, value] of Object.entries(replacements)) {
    output = output.split(token).join(value);
  }

  return output.replace(/\r\n/g, "\n");
}

/**
 * Validator XML ketat berbasis tokenizer karakter per karakter (tanpa dependensi eksternal).
 * Memeriksa:
 * - Deklarasi XML & DOCTYPE
 * - Blok CDATA & komentar XML tertutup rapi
 * - Tidak ada karakter '&' liar di luar entitas XML valid (teks maupun atribut)
 * - Tag pembuka, penutup, dan self-closing berpasangan sempurna
 * - Atribut memiliki kutip valid dan tidak duplikat
 * - Tidak ada elemen non-void HTML yang dibuat self-closing (<script/>, <div/>, dll.)
 * - Syarat dasar Blogger v3 (b:layoutsVersion='3', b:skin CDATA, widget Blog1)
 */
function validateBloggerXml(xmlContent) {
  const errors = [];
  const len = xmlContent.length;
  let pos = 0;
  let line = 1;
  let col = 1;

  function advance(count = 1) {
    for (let i = 0; i < count; i++) {
      if (xmlContent[pos] === "\n") {
        line++;
        col = 1;
      } else {
        col++;
      }
      pos++;
    }
  }

  function addError(msg, errLine = line, errCol = col) {
    errors.push(`Baris ${errLine}, Kolom ${errCol}: ${msg}`);
  }

  function checkRawAmpersands(text, startLine, startCol, contextLabel) {
    const validEntityPattern = /^&(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);/;
    let curLine = startLine;
    let curCol = startCol;

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch === "&") {
        const slice = text.slice(i);
        if (!validEntityPattern.test(slice)) {
          addError(
            `Ditemukan karakter '&' liar pada ${contextLabel} (harus ditulis &amp;).`,
            curLine,
            curCol
          );
        }
      }
      if (ch === "\n") {
        curLine++;
        curCol = 1;
      } else {
        curCol++;
      }
    }
  }

  const stack = [];
  const unresolvedPlaceholders = xmlContent.match(/\{\{[A-Z0-9_]+\}\}/g);
  if (unresolvedPlaceholders) {
    errors.push(
      `Placeholder template belum terganti: ${Array.from(
        new Set(unresolvedPlaceholders)
      ).join(", ")}`
    );
  }

  if (!xmlContent.startsWith("<?xml ")) {
    errors.push("File XML harus diawali deklarasi <?xml version=\"1.0\" encoding=\"UTF-8\" ?>.");
  }

  while (pos < len) {
    if (xmlContent[pos] !== "<") {
      const startLine = line;
      const startCol = col;
      const startPos = pos;
      while (pos < len && xmlContent[pos] !== "<") {
        advance(1);
      }
      const textNode = xmlContent.slice(startPos, pos);
      if (textNode.includes("]]>")) {
        addError("Urutan ']]>' tidak valid di luar blok CDATA.", startLine, startCol);
      }
      checkRawAmpersands(textNode, startLine, startCol, "teks XML");
      continue;
    }

    const tagStartLine = line;
    const tagStartCol = col;

    // 1. XML Processing Instruction <?...?>
    if (xmlContent.startsWith("<?", pos)) {
      const endIdx = xmlContent.indexOf("?>", pos + 2);
      if (endIdx === -1) {
        addError("Processing instruction '<?' tidak ditutup.", tagStartLine, tagStartCol);
        break;
      }
      advance(endIdx + 2 - pos);
      continue;
    }

    // 2. CDATA <![CDATA[...]]>
    if (xmlContent.startsWith("<![CDATA[", pos)) {
      const endIdx = xmlContent.indexOf("]]>", pos + 9);
      if (endIdx === -1) {
        addError("Blok CDATA '<![CDATA[' tidak ditutup dengan ']]>'.", tagStartLine, tagStartCol);
        break;
      }
      advance(endIdx + 3 - pos);
      continue;
    }

    // 3. Komentar XML <!--...-->
    if (xmlContent.startsWith("<!--", pos)) {
      const endIdx = xmlContent.indexOf("-->", pos + 4);
      if (endIdx === -1) {
        addError("Komentar XML '<!--' tidak ditutup dengan '-->'.", tagStartLine, tagStartCol);
        break;
      }
      const commentBody = xmlContent.slice(pos + 4, endIdx);
      if (commentBody.includes("--")) {
        addError("Komentar XML tidak boleh mengandung '--' di dalamnya.", tagStartLine, tagStartCol);
      }
      advance(endIdx + 3 - pos);
      continue;
    }

    // 4. DOCTYPE <!DOCTYPE ...>
    if (xmlContent.startsWith("<!DOCTYPE", pos)) {
      const endIdx = xmlContent.indexOf(">", pos + 9);
      if (endIdx === -1) {
        addError("Deklarasi DOCTYPE tidak ditutup.", tagStartLine, tagStartCol);
        break;
      }
      advance(endIdx + 1 - pos);
      continue;
    }

    // 5. Tag penutup </tag>
    if (xmlContent.startsWith("</", pos)) {
      advance(2);
      const nameStart = pos;
      while (pos < len && /[A-Za-z0-9_.:-]/.test(xmlContent[pos])) {
        advance(1);
      }
      const closeName = xmlContent.slice(nameStart, pos);
      while (pos < len && /\s/.test(xmlContent[pos])) {
        advance(1);
      }
      if (xmlContent[pos] !== ">") {
        addError(`Tag penutup '</${closeName}' tidak ditutup dengan '>'.`, tagStartLine, tagStartCol);
        break;
      }
      advance(1);

      if (stack.length === 0) {
        addError(`Tag penutup '</${closeName}>' tidak memiliki tag pembuka.`, tagStartLine, tagStartCol);
      } else {
        const last = stack.pop();
        if (last.name !== closeName) {
          addError(
            `Tag penutup '</${closeName}>' tidak cocok dengan tag pembuka '<${last.name}>' (Baris ${last.line}).`,
            tagStartLine,
            tagStartCol
          );
        }
      }
      continue;
    }

    // 6. Tag pembuka atau self-closing <tag ...>
    advance(1); // lewati '<'
    const nameStart = pos;
    while (pos < len && /[A-Za-z0-9_.:-]/.test(xmlContent[pos])) {
      advance(1);
    }
    const tagName = xmlContent.slice(nameStart, pos);
    if (!tagName) {
      addError("Karakter '<' liar ditemukan di luar CDATA.", tagStartLine, tagStartCol);
      continue;
    }

    const seenAttrs = new Set();
    let selfClosing = false;

    while (pos < len) {
      while (pos < len && /\s/.test(xmlContent[pos])) {
        advance(1);
      }

      if (xmlContent.startsWith("/>", pos)) {
        selfClosing = true;
        advance(2);
        break;
      }

      if (xmlContent[pos] === ">") {
        advance(1);
        break;
      }

      const attrLine = line;
      const attrCol = col;
      const attrStart = pos;
      while (pos < len && /[A-Za-z0-9_.:-]/.test(xmlContent[pos])) {
        advance(1);
      }
      const attrName = xmlContent.slice(attrStart, pos);
      if (!attrName) {
        addError(
          `Sintaks atribut tidak valid pada tag '<${tagName}>'.`,
          attrLine,
          attrCol
        );
        advance(1);
        break;
      }

      if (seenAttrs.has(attrName)) {
        addError(
          `Atribut duplikat '${attrName}' pada tag '<${tagName}>'.`,
          attrLine,
          attrCol
        );
      }
      seenAttrs.add(attrName);

      while (pos < len && /\s/.test(xmlContent[pos])) {
        advance(1);
      }

      if (xmlContent[pos] !== "=") {
        addError(
          `Atribut '${attrName}' pada '<${tagName}>' wajib memiliki nilai berkutip (= '...' atau "...").`,
          attrLine,
          attrCol
        );
        continue;
      }
      advance(1); // lewati '='

      while (pos < len && /\s/.test(xmlContent[pos])) {
        advance(1);
      }

      const quote = xmlContent[pos];
      if (quote !== "'" && quote !== '"') {
        addError(
          `Nilai atribut '${attrName}' pada '<${tagName}>' wajib dibungkus tanda kutip.`,
          line,
          col
        );
        break;
      }
      advance(1); // lewati kutip pembuka

      const valStartLine = line;
      const valStartCol = col;
      const valStartPos = pos;
      while (pos < len && xmlContent[pos] !== quote) {
        if (xmlContent[pos] === "<") {
          addError(
            `Karakter '<' tidak diizinkan di dalam nilai atribut '${attrName}' pada '<${tagName}>'.`,
            line,
            col
          );
        }
        advance(1);
      }
      const attrVal = xmlContent.slice(valStartPos, pos);
      checkRawAmpersands(
        attrVal,
        valStartLine,
        valStartCol,
        `atribut '${attrName}' pada '<${tagName}>'`
      );

      if (xmlContent[pos] !== quote) {
        addError(
          `Nilai atribut '${attrName}' pada '<${tagName}>' tidak ditutup.`,
          valStartLine,
          valStartCol
        );
        break;
      }
      advance(1); // lewati kutip penutup
    }

    if (selfClosing) {
      if (HTML_NON_VOID_TAGS.has(tagName.toLowerCase())) {
        addError(
          `Elemen HTML non-void '<${tagName}/>' tidak boleh self-closing (gunakan '<${tagName}></${tagName}>' agar aman di peramban HTML5).`,
          tagStartLine,
          tagStartCol
        );
      }
    } else {
      stack.push({ name: tagName, line: tagStartLine, col: tagStartCol });
    }
  }

  for (const unclosed of stack) {
    addError(`Tag '<${unclosed.name}>' tidak pernah ditutup.`, unclosed.line, unclosed.col);
  }

  // Pemeriksaan standar Blogger v3
  if (!xmlContent.includes("b:layoutsVersion='3'") && !xmlContent.includes('b:layoutsVersion="3"')) {
    errors.push("Template tidak mendeklarasikan b:layoutsVersion='3'.");
  }
  if (!/<b:skin>\s*<!\[CDATA\[/.test(xmlContent)) {
    errors.push("Blok <b:skin><![CDATA[...]]></b:skin> wajib tersedia.");
  }
  if (!/<b:widget\b[^>]*\bid=['"]Blog1['"][^>]*\btype=['"]Blog['"]/.test(xmlContent)) {
    errors.push("Widget utama Blog1 (type='Blog') wajib tersedia.");
  }

  return errors;
}

function main() {
  const validateOnly = process.argv.includes("--validate-only");
  const config = loadConfig();
  const resolved = resolveAssetBaseUrl(config.githubPagesBaseUrl);

  console.log(`[Build] Proyek: ${config.siteName} (v${config.assetVersion})`);

  if (resolved.convertedFromRepo) {
    console.log(
      `[Info]  githubPagesBaseUrl di config.json berupa URL repo Git (${resolved.original}).`
    );
    console.log(
      `[Info]  Otomatis diarahkan ke URL publik GitHub Pages: ${resolved.url}`
    );
  } else {
    console.log(`[Info]  Base URL aset GitHub Pages: ${resolved.url}`);
  }

  if (!validateOnly) {
    const copiedCss = copyDirectoryFiles(SRC_CSS_DIR, DOCS_CSS_DIR);
    const copiedJs = copyDirectoryFiles(SRC_JS_DIR, DOCS_JS_DIR);
    console.log(`[Build] Menyalin aset CSS -> ${copiedCss.join(", ")}`);
    console.log(`[Build] Menyalin aset JS  -> ${copiedJs.join(", ")}`);

    ensureDir(DIST_DIR);
    const compiledXml = buildThemeXml(config, resolved.url);
    fs.writeFileSync(DIST_THEME_PATH, compiledXml, "utf8");
    console.log(
      `[Build] Template Blogger ditulis ke ${path.relative(ROOT_DIR, DIST_THEME_PATH)} (${compiledXml.length} byte)`
    );
  }

  if (!fs.existsSync(DIST_THEME_PATH)) {
    throw new Error(`File ${DIST_THEME_PATH} belum tersedia untuk divalidasi.`);
  }

  const finalXml = readUtf8(DIST_THEME_PATH);
  const validationErrors = validateBloggerXml(finalXml);

  if (validationErrors.length > 0) {
    console.error("\n[GAGAL] Validasi XML Blogger menemukan kesalahan:");
    for (const err of validationErrors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log("[OK]    Validasi XML Blogger v3 lulus tanpa galat (well-formed, CDATA aman, tanpa & liar).");
}

try {
  main();
} catch (err) {
  console.error(`[ERROR] ${err.message}`);
  process.exit(1);
}
