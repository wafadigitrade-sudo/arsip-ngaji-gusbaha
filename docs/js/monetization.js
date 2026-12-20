/**
 * Arsip Ngaji Gus Baha — Sistem Monetisasi Etis Terpusat (Vanilla JS)
 * Disajikan melalui GitHub Pages (/docs/js/monetization.js)
 *
 * Prinsip Monetisasi Etis:
 * - Seluruh slot default berstatus enabled: false dan htmlCode: "" agar situs
 *   100% bersih saat baru diluncurkan dan aman saat pengajuan Google AdSense.
 * - Halaman statis wajib (/p/tentang.html, /p/tentang-kami.html, /p/kontak.html,
 *   /p/kebijakan-privasi.html, /p/disclaimer.html) dikecualikan dari iklan.
 * - Slot mid_article hanya disisipkan otomatis di artikel panjang (>= 6 paragraf)
 *   dan dilarang memotong blok video, kotak konteks, bab, intisari, atau glosarium.
 * - Setiap slot aktif langsung mencadangkan reserved min-height (CLS rendah) dengan
 *   label halus "Iklan", lalu memuat skrip/kode iklan secara malas (IntersectionObserver).
 */
(function () {
  "use strict";

  var DEFAULT_MONETIZATION_CONFIG = {
    testMode: false,
    excludedPaths: [
      "/p/tentang.html",
      "/p/tentang-kami.html",
      "/p/kontak.html",
      "/p/kebijakan-privasi.html",
      "/p/disclaimer.html"
    ],
    slots: {
      below_header: {
        enabled: false,
        htmlCode: "",
        minHeight: 90,
        label: "Iklan"
      },
      mid_article: {
        enabled: false,
        htmlCode: "",
        minHeight: 250,
        minParagraphs: 6,
        label: "Iklan"
      },
      after_article: {
        enabled: false,
        htmlCode: "",
        minHeight: 250,
        label: "Iklan"
      },
      sidebar_desktop: {
        enabled: false,
        htmlCode: "",
        minHeight: 250,
        desktopMinWidth: 1024,
        label: "Iklan"
      }
    }
  };

  var FORBIDDEN_MID_ANCESTORS =
    ".angb-video, .angb-context-box, .transcript-context, .angb-chapters, " +
    ".angb-glossary, .angb-summary-box, .anekdot-box, .angb-affiliate-card, " +
    ".toc-box, blockquote";

  function mergeConfig(override) {
    var user = override && typeof override === "object" ? override : {};
    var excluded = Array.isArray(user.excludedPaths)
      ? user.excludedPaths.slice()
      : DEFAULT_MONETIZATION_CONFIG.excludedPaths.slice();

    var merged = {
      testMode: Boolean(user.testMode),
      excludedPaths: excluded,
      slots: {}
    };

    var slotKeys = Object.keys(DEFAULT_MONETIZATION_CONFIG.slots);
    for (var i = 0; i < slotKeys.length; i++) {
      var key = slotKeys[i];
      var base = DEFAULT_MONETIZATION_CONFIG.slots[key];
      var custom = user.slots && user.slots[key] ? user.slots[key] : {};

      merged.slots[key] = {
        enabled: Boolean(custom.enabled),
        htmlCode: typeof custom.htmlCode === "string" ? custom.htmlCode : base.htmlCode,
        minHeight: typeof custom.minHeight === "number" ? custom.minHeight : base.minHeight,
        minParagraphs:
          typeof custom.minParagraphs === "number"
            ? custom.minParagraphs
            : base.minParagraphs || 6,
        desktopMinWidth:
          typeof custom.desktopMinWidth === "number"
            ? custom.desktopMinWidth
            : base.desktopMinWidth || 0,
        label: custom.label || base.label || "Iklan"
      };
    }

    return merged;
  }

  function isExcludedPage(excludedPaths) {
    var pathname = decodeURIComponent((window.location && window.location.pathname) || "")
      .toLowerCase()
      .replace(/\/+$/, "");

    for (var i = 0; i < excludedPaths.length; i++) {
      var rule = String(excludedPaths[i] || "")
        .trim()
        .toLowerCase()
        .replace(/\/+$/, "");
      if (!rule) continue;
      if (pathname === rule || pathname.endsWith(rule)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Menyisipkan HTML iklan dan menghidupkan elemen <script> di dalamnya secara aman.
   */
  function mountHtmlWithScripts(target, htmlString) {
    var template = document.createElement("template");
    template.innerHTML = htmlString;
    var fragment = template.content.cloneNode(true);
    var scripts = fragment.querySelectorAll("script");

    for (var i = 0; i < scripts.length; i++) {
      var oldScript = scripts[i];
      var newScript = document.createElement("script");
      for (var j = 0; j < oldScript.attributes.length; j++) {
        var attr = oldScript.attributes[j];
        newScript.setAttribute(attr.name, attr.value);
      }
      if (oldScript.textContent) {
        newScript.textContent = oldScript.textContent;
      }
      oldScript.parentNode.replaceChild(newScript, oldScript);
    }

    target.innerHTML = "";
    target.appendChild(fragment);
  }

  function isSlotActive(slotConfig, testMode) {
    if (!slotConfig || !slotConfig.enabled) return false;
    if (testMode) return true;
    return Boolean(String(slotConfig.htmlCode || "").trim());
  }

  function isDesktopBlocked(slotConfig) {
    return Boolean(slotConfig.desktopMinWidth && window.innerWidth < slotConfig.desktopMinWidth);
  }

  /**
   * Mencadangkan kerangka slot (reserved min-height + label halus "Iklan")
   * sebelum muatan iklan masuk agar bebas Cumulative Layout Shift (CLS).
   */
  function reserveSlotShell(container, slotConfig) {
    var inner = document.createElement("div");
    inner.className = "ad-slot-inner";

    var labelEl = document.createElement("span");
    labelEl.className = "ad-slot-label";
    labelEl.textContent = slotConfig.label || "Iklan";

    var frame = document.createElement("div");
    frame.className = "ad-slot-frame";
    if (slotConfig.minHeight > 0) {
      frame.style.minHeight = slotConfig.minHeight + "px";
    }

    inner.appendChild(labelEl);
    inner.appendChild(frame);

    container.innerHTML = "";
    container.appendChild(inner);
    container.removeAttribute("hidden");
    return frame;
  }

  function populateSlotFrame(container, slotName, slotConfig, testMode) {
    if (!container || container.getAttribute("data-ad-loaded") === "true") return;

    var frame = container.querySelector(".ad-slot-frame");
    if (!frame) {
      frame = reserveSlotShell(container, slotConfig);
    }

    if (testMode && !String(slotConfig.htmlCode || "").trim()) {
      var testBox = document.createElement("div");
      testBox.className = "ad-slot-test-box";
      testBox.innerHTML =
        "<strong>Mode Uji Slot Iklan: " +
        slotName +
        "</strong><span>Reserved min-height: " +
        slotConfig.minHeight +
        "px (CLS aman)</span>";
      frame.innerHTML = "";
      frame.appendChild(testBox);
    } else {
      mountHtmlWithScripts(frame, slotConfig.htmlCode);
    }

    container.setAttribute("data-ad-loaded", "true");
  }

  /**
   * Menyisipkan slot mid_article secara otomatis hanya jika artikel memiliki
   * minimal 6 paragraf teks bersih dan aman dari blok video, konteks, maupun glosarium.
   */
  function ensureMidArticleSlot(slotConfig, testMode) {
    var existing = document.querySelector('[data-ad-slot="mid_article"]');
    if (!isSlotActive(slotConfig, testMode)) {
      if (existing) {
        existing.innerHTML = "";
        existing.setAttribute("hidden", "hidden");
      }
      return null;
    }

    var postBody = document.querySelector(".article-shell .post-body");
    if (!postBody) return null;

    var allParagraphs = postBody.querySelectorAll("p");
    var eligible = [];
    for (var i = 0; i < allParagraphs.length; i++) {
      var p = allParagraphs[i];
      if (p.closest(FORBIDDEN_MID_ANCESTORS)) continue;
      if (p.classList.contains("arab-translation") || p.classList.contains("source-note")) {
        continue;
      }
      var text = (p.textContent || "").trim();
      if (text.length < 30) continue;
      eligible.push(p);
    }

    var minRequired = slotConfig.minParagraphs || 6;
    if (eligible.length < minRequired) {
      if (existing) {
        existing.innerHTML = "";
        existing.setAttribute("hidden", "hidden");
      }
      return null;
    }

    if (existing) return existing;

    var insertIndex = Math.max(2, Math.floor(eligible.length / 2) - 1);
    var anchorParagraph = eligible[insertIndex];
    if (!anchorParagraph || !anchorParagraph.parentNode) return null;

    var slotEl = document.createElement("aside");
    slotEl.className = "ad-slot ad-slot--mid-article";
    slotEl.setAttribute("data-ad-slot", "mid_article");
    slotEl.setAttribute("aria-label", "Iklan tengah artikel");
    slotEl.setAttribute("hidden", "hidden");

    anchorParagraph.parentNode.insertBefore(slotEl, anchorParagraph.nextSibling);
    return slotEl;
  }

  /**
   * Pengaman otomatis atribut wajib pada seluruh tautan kartu afiliasi.
   */
  function enforceAffiliateAttributes() {
    var links = document.querySelectorAll(".angb-affiliate-card a.angb-affiliate-link");
    for (var i = 0; i < links.length; i++) {
      links[i].setAttribute("rel", "nofollow sponsored noopener");
      links[i].setAttribute("target", "_blank");
    }
  }

  function hideAllSlots() {
    var slots = document.querySelectorAll("[data-ad-slot]");
    for (var i = 0; i < slots.length; i++) {
      slots[i].innerHTML = "";
      slots[i].setAttribute("hidden", "hidden");
    }
  }

  function initMonetization() {
    enforceAffiliateAttributes();

    var config = mergeConfig(window.ArsipNgajiMonetization);

    if (isExcludedPage(config.excludedPaths)) {
      hideAllSlots();
      return;
    }

    ensureMidArticleSlot(config.slots.mid_article, config.testMode);

    var slotElements = document.querySelectorAll("[data-ad-slot]");
    if (!slotElements.length) return;

    var lazyTargets = [];

    for (var i = 0; i < slotElements.length; i++) {
      var el = slotElements[i];
      var name = el.getAttribute("data-ad-slot");
      var slotCfg = config.slots[name];

      if (!isSlotActive(slotCfg, config.testMode) || isDesktopBlocked(slotCfg)) {
        el.innerHTML = "";
        el.setAttribute("hidden", "hidden");
        continue;
      }

      // Cadangkan kerangka slot (reserved min-height + label "Iklan") sejak awal
      reserveSlotShell(el, slotCfg);

      if (name === "below_header") {
        populateSlotFrame(el, name, slotCfg, config.testMode);
      } else {
        lazyTargets.push({ el: el, name: name, cfg: slotCfg });
      }
    }

    if (!lazyTargets.length) return;

    if ("IntersectionObserver" in window) {
      var observer = new IntersectionObserver(
        function (entries) {
          for (var j = 0; j < entries.length; j++) {
            if (!entries[j].isIntersecting) continue;
            var targetEl = entries[j].target;
            var slotName = targetEl.getAttribute("data-ad-slot");
            var cfg = config.slots[slotName];
            if (cfg) {
              populateSlotFrame(targetEl, slotName, cfg, config.testMode);
            }
            observer.unobserve(targetEl);
          }
        },
        { rootMargin: "240px 0px" }
      );

      for (var k = 0; k < lazyTargets.length; k++) {
        observer.observe(lazyTargets[k].el);
      }
    } else {
      for (var m = 0; m < lazyTargets.length; m++) {
        populateSlotFrame(
          lazyTargets[m].el,
          lazyTargets[m].name,
          lazyTargets[m].cfg,
          config.testMode
        );
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initMonetization);
  } else {
    initMonetization();
  }
})();
