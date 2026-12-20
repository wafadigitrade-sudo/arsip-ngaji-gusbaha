/**
 * Arsip Ngaji Gus Baha — Script Interaksi & Pengaman Anti-Multi-Tafsir (Vanilla JS)
 * Disajikan melalui GitHub Pages (/docs/js/app.js)
 *
 * Prinsip arsitektur:
 * - Tidak ada pemotong video maupun kartu kutipan satu kalimat tanpa konteks.
 * - Video selalu disajikan sebagai ceramah utuh memakai Lite YouTube Embed.
 * - Navigasi menit berbasis Rentang Argumen Utuh (dari pengantar sampai selesai).
 */
(function () {
  "use strict";

  var FONT_STORAGE_KEY = "arsip_ngaji_font_size";
  var DEFAULT_FONT_SIZE = "md";
  var CHAPTER_ADVISORY_TEXT =
    "Disarankan menyimak rentang pembahasan secara utuh agar tidak keliru menangkap konteks.";
  var COPY_SUCCESS_TEXT = "Tersalin lengkap dengan sumber";

  var TOPIC_TYPES = {
    "ceramah-utuh": {
      slug: "ceramah-utuh",
      label: "Ceramah Utuh",
      warning: ""
    },
    "penjelasan-tematik": {
      slug: "penjelasan-tematik",
      label: "Penjelasan Tematik",
      warning: ""
    },
    analogi: {
      slug: "analogi",
      label: "Analogi / Perumpamaan",
      warning:
        "Pengingat Konteks: Bagian ini memuat analogi atau perumpamaan yang disampaikan untuk memudahkan pemahaman jemaah. Jangan menyalahartikannya sebagai fatwa hukum terpisah atau mengutipnya di luar alur pembahasan utuh."
    },
    "anekdot-utuh": {
      slug: "anekdot-utuh",
      label: "Anekdot Utuh",
      warning: ""
    },
    "nukilan-kitab": {
      slug: "nukilan-kitab",
      label: "Nukilan Kitab",
      warning:
        "Pengingat Konteks: Bagian ini merupakan nukilan atau pembacaan pendapat ulama dari kitab klasik dalam kerangka pengajian. Jangan menyalahartikannya sebagai fatwa terpisah atau kalimat yang berdiri di luar konteks kitab dan syarahnya."
    }
  };

  var videoControllers = [];
  var toastTimer = null;

  function safeGetStorage(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (err) {
      return null;
    }
  }

  function safeSetStorage(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (err) {
      // Abaikan jika penyimpanan dibatasi (mode privat)
    }
  }

  function getArticleTitle() {
    var h1 = document.querySelector("h1.post-title");
    if (h1 && h1.textContent && h1.textContent.trim()) {
      return h1.textContent.trim();
    }
    return (document.title || "Arsip Ngaji Gus Baha").trim();
  }

  function sanitizeYoutubeId(rawId) {
    var cleaned = String(rawId || "").trim();
    return /^[A-Za-z0-9_-]{6,20}$/.test(cleaned) ? cleaned : "";
  }

  function formatSeconds(totalSeconds) {
    var sec = Math.max(0, Math.floor(Number(totalSeconds) || 0));
    var hours = Math.floor(sec / 3600);
    var mins = Math.floor((sec % 3600) / 60);
    var rem = sec % 60;
    var mm = mins < 10 ? "0" + mins : String(mins);
    var ss = rem < 10 ? "0" + rem : String(rem);
    return hours > 0 ? hours + ":" + mm + ":" + ss : mm + ":" + ss;
  }

  function normalizeTopicType(rawType) {
    var val = String(rawType || "")
      .trim()
      .toLowerCase();

    if (val.indexOf("analogi") !== -1 || val.indexOf("perumpamaan") !== -1) {
      return TOPIC_TYPES.analogi;
    }
    if (val.indexOf("nukilan") !== -1 || val.indexOf("kitab") !== -1) {
      return TOPIC_TYPES["nukilan-kitab"];
    }
    if (val.indexOf("anekdot") !== -1) {
      return TOPIC_TYPES["anekdot-utuh"];
    }
    if (val.indexOf("tematik") !== -1) {
      return TOPIC_TYPES["penjelasan-tematik"];
    }
    return TOPIC_TYPES["ceramah-utuh"];
  }

  function showToast(message) {
    var toast = document.getElementById("angb-toast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "angb-toast";
      toast.className = "angb-toast";
      toast.setAttribute("role", "status");
      toast.setAttribute("aria-live", "polite");
      document.body.appendChild(toast);
    }

    toast.textContent = message;
    toast.classList.add("is-visible");

    if (toastTimer) {
      window.clearTimeout(toastTimer);
    }
    toastTimer = window.setTimeout(function () {
      toast.classList.remove("is-visible");
    }, 3200);
  }

  function copyTextToClipboard(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      return navigator.clipboard.writeText(text).catch(function () {
        return legacyCopyText(text);
      });
    }
    return legacyCopyText(text);
  }

  function legacyCopyText(text) {
    return new Promise(function (resolve, reject) {
      var textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.setAttribute("readonly", "readonly");
      textarea.style.position = "fixed";
      textarea.style.top = "-9999px";
      textarea.style.left = "-9999px";
      document.body.appendChild(textarea);
      textarea.select();
      textarea.setSelectionRange(0, textarea.value.length);

      try {
        var ok = document.execCommand("copy");
        document.body.removeChild(textarea);
        if (ok) {
          resolve();
        } else {
          reject(new Error("Salin clipboard gagal"));
        }
      } catch (err) {
        document.body.removeChild(textarea);
        reject(err);
      }
    });
  }

  /**
   * 1. Menu Navigasi Mobile (Hamburger)
   */
  function initMobileNav() {
    var toggleBtn = document.querySelector("[data-menu-toggle]");
    var navWrap = document.getElementById("primary-navigation");
    if (!toggleBtn || !navWrap) return;

    function setOpen(isOpen) {
      toggleBtn.setAttribute("aria-expanded", String(isOpen));
      navWrap.classList.toggle("is-open", isOpen);
    }

    toggleBtn.addEventListener("click", function () {
      var expanded = toggleBtn.getAttribute("aria-expanded") === "true";
      setOpen(!expanded);
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && navWrap.classList.contains("is-open")) {
        setOpen(false);
        toggleBtn.focus();
      }
    });

    document.addEventListener("click", function (event) {
      if (!navWrap.classList.contains("is-open")) return;
      var target = event.target;
      if (!navWrap.contains(target) && !toggleBtn.contains(target)) {
        setOpen(false);
      }
    });

    window.addEventListener("resize", function () {
      if (window.innerWidth >= 960 && navWrap.classList.contains("is-open")) {
        setOpen(false);
      }
    });
  }

  /**
   * 2. Penanda Menu Aktif berdasarkan URL saat ini
   */
  function initActiveNavLink() {
    var links = document.querySelectorAll(".nav-link");
    if (!links.length) return;

    var currentPath = decodeURIComponent(window.location.pathname || "").toLowerCase();
    for (var i = 0; i < links.length; i++) {
      var href = links[i].getAttribute("href") || "";
      if (!href || href.charAt(0) === "#") continue;

      try {
        var resolved = new URL(href, window.location.origin);
        var linkPath = decodeURIComponent(resolved.pathname || "").toLowerCase();
        if (linkPath !== "/" && currentPath === linkPath) {
          links[i].classList.add("is-active");
          links[i].setAttribute("aria-current", "page");
        }
      } catch (err) {
        // Abaikan pada pratinjau file:// lokal
      }
    }
  }

  /**
   * 3. Validasi Ringan Kotak Pencarian Blogger
   */
  function initSearchForms() {
    var forms = document.querySelectorAll(".search-form");
    for (var i = 0; i < forms.length; i++) {
      forms[i].addEventListener("submit", function (event) {
        var input = this.querySelector("input[name='q']");
        if (!input) return;
        var trimmed = input.value.trim();
        if (!trimmed) {
          event.preventDefault();
          input.focus();
          return;
        }
        input.value = trimmed;
      });
    }
  }

  /**
   * 4. Estimasi Waktu Baca Transkrip (~200 kata/menit)
   */
  function initReadingTime() {
    var target = document.querySelector("[data-reading-time]");
    var body = document.querySelector(".post-body");
    if (!target || !body) return;

    var text = (body.textContent || "").trim();
    if (!text) return;

    var words = text.split(/\s+/).filter(Boolean).length;
    var minutes = Math.max(1, Math.ceil(words / 200));
    target.textContent = "Estimasi baca " + minutes + " menit";
  }

  /**
   * 5. Kontrol Ukuran Huruf Bacaan (A- / A / A+)
   */
  function initFontSizeControls() {
    var buttons = document.querySelectorAll("[data-font-choice]");
    var saved = safeGetStorage(FONT_STORAGE_KEY);

    if (saved === "sm" || saved === "md" || saved === "lg") {
      document.documentElement.setAttribute("data-font-size", saved);
    }

    if (!buttons.length) return;

    function syncPressed(activeChoice) {
      for (var i = 0; i < buttons.length; i++) {
        var choice = buttons[i].getAttribute("data-font-choice");
        buttons[i].setAttribute("aria-pressed", String(choice === activeChoice));
      }
    }

    var current = saved || DEFAULT_FONT_SIZE;
    syncPressed(current);

    for (var j = 0; j < buttons.length; j++) {
      buttons[j].addEventListener("click", function () {
        var choice = this.getAttribute("data-font-choice") || DEFAULT_FONT_SIZE;
        document.documentElement.setAttribute("data-font-size", choice);
        safeSetStorage(FONT_STORAGE_KEY, choice);
        syncPressed(choice);
      });
    }
  }

  /**
   * 6. Kotak Konteks "Baca dalam Konteks Utuh" & Penanda Jenis Bahasan
   */
  function initContextBoxes() {
    var boxes = document.querySelectorAll(".angb-context-box");
    if (!boxes.length) return;

    for (var i = 0; i < boxes.length; i++) {
      var box = boxes[i];
      var rawType = box.getAttribute("data-topic-type") || "ceramah-utuh";
      var topic = normalizeTopicType(rawType);

      box.setAttribute("data-topic-type", topic.slug);

      // Pastikan badge jenis bahasan tersedia dan memiliki kelas warna sesuai jenisnya
      var badge = box.querySelector(".angb-topic-badge");
      if (!badge) {
        var header = box.querySelector(".angb-context-header");
        if (header) {
          badge = document.createElement("span");
          header.appendChild(badge);
        }
      }
      if (badge) {
        badge.className = "angb-topic-badge angb-topic-badge--" + topic.slug;
        if (!badge.textContent || !badge.textContent.trim()) {
          badge.textContent = topic.label;
        }
      }

      // Pengingat otomatis wajib untuk jenis Analogi / Perumpamaan atau Nukilan Kitab
      if (topic.warning && !box.querySelector(".angb-context-warning")) {
        var warningEl = document.createElement("div");
        warningEl.className = "angb-context-warning";
        warningEl.setAttribute("role", "note");

        var colonIndex = topic.warning.indexOf(":");
        if (colonIndex !== -1) {
          var strong = document.createElement("strong");
          strong.textContent = topic.warning.slice(0, colonIndex + 1);
          var restText = document.createTextNode(topic.warning.slice(colonIndex + 1));
          warningEl.appendChild(strong);
          warningEl.appendChild(restText);
        } else {
          warningEl.textContent = topic.warning;
        }

        box.appendChild(warningEl);
      }
    }
  }

  /**
   * 7. Lite YouTube Embed Ceramah Utuh
   * Mendeteksi <div class="angb-video" data-youtube-id="..." data-title="..."
   *   data-channel="..." data-duration="..."></div>
   */
  function buildYoutubeEmbedUrl(videoId, startSeconds) {
    var params = [
      "autoplay=1",
      "rel=0",
      "modestbranding=1",
      "enablejsapi=1"
    ];

    var start = Math.max(0, Math.floor(Number(startSeconds) || 0));
    if (start > 0) {
      params.push("start=" + start);
    }

    if (
      window.location &&
      (window.location.protocol === "http:" || window.location.protocol === "https:") &&
      window.location.origin &&
      window.location.origin !== "null"
    ) {
      params.push("origin=" + encodeURIComponent(window.location.origin));
    }

    return "https://www.youtube-nocookie.com/embed/" + videoId + "?" + params.join("&");
  }

  function createVideoController(container) {
    var videoId = sanitizeYoutubeId(container.getAttribute("data-youtube-id"));
    if (!videoId) return null;

    var title = (container.getAttribute("data-title") || getArticleTitle()).trim();
    var channel = (container.getAttribute("data-channel") || "Kanal Resmi YouTube").trim();
    var duration = (container.getAttribute("data-duration") || "Ceramah Utuh").trim();
    var watchUrl =
      (container.getAttribute("data-source-url") || "").trim() ||
      "https://www.youtube.com/watch?v=" + videoId;

    var iframeEl = null;
    var iframeLoaded = false;

    container.innerHTML = "";

    var stage = document.createElement("div");
    stage.className = "angb-video-stage";

    var thumb = document.createElement("img");
    thumb.className = "angb-video-thumb";
    thumb.alt = "Pratinjau video ceramah utuh: " + title;
    thumb.loading = "lazy";
    thumb.decoding = "async";

    var maxResUrl = "https://i.ytimg.com/vi/" + videoId + "/maxresdefault.jpg";
    var hqUrl = "https://i.ytimg.com/vi/" + videoId + "/hqdefault.jpg";
    var triedFallback = false;

    thumb.addEventListener("load", function () {
      // YouTube mengembalikan gambar placeholder 120x90 jika maxresdefault tidak tersedia
      if (!triedFallback && thumb.naturalWidth > 0 && thumb.naturalWidth <= 120) {
        triedFallback = true;
        thumb.src = hqUrl;
      }
    });

    thumb.addEventListener("error", function () {
      if (!triedFallback) {
        triedFallback = true;
        thumb.src = hqUrl;
      } else {
        thumb.style.opacity = "0";
      }
    });

    thumb.src = maxResUrl;
    stage.appendChild(thumb);

    var scrim = document.createElement("div");
    scrim.className = "angb-video-scrim";

    var topBadges = document.createElement("div");
    topBadges.className = "angb-video-top-badges";

    var pill = document.createElement("span");
    pill.className = "angb-video-pill";
    pill.textContent = "Ceramah Utuh";

    var durBadge = document.createElement("span");
    durBadge.className = "angb-video-duration";
    durBadge.textContent = "Durasi Utuh: " + duration;

    topBadges.appendChild(pill);
    topBadges.appendChild(durBadge);

    var centerWrap = document.createElement("div");
    centerWrap.className = "angb-video-center";

    var playBtn = document.createElement("button");
    playBtn.type = "button";
    playBtn.className = "angb-video-play-btn";
    playBtn.setAttribute("aria-label", "Putar Ceramah Utuh: " + title);

    var iconWrap = document.createElement("span");
    iconWrap.className = "angb-video-play-icon";
    iconWrap.setAttribute("aria-hidden", "true");
    iconWrap.innerHTML =
      '<svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true"><polygon points="2.5,1.5 10.5,6 2.5,10.5"></polygon></svg>';

    var playLabel = document.createElement("span");
    playLabel.textContent = "Putar Ceramah Utuh";

    playBtn.appendChild(iconWrap);
    playBtn.appendChild(playLabel);
    centerWrap.appendChild(playBtn);

    var overlayTitle = document.createElement("p");
    overlayTitle.className = "angb-video-overlay-title";
    overlayTitle.textContent = title;

    scrim.appendChild(topBadges);
    scrim.appendChild(centerWrap);
    scrim.appendChild(overlayTitle);
    stage.appendChild(scrim);

    var footer = document.createElement("div");
    footer.className = "angb-video-footer";

    var metaInfo = document.createElement("div");
    metaInfo.className = "angb-video-meta-info";

    var channelSpan = document.createElement("span");
    channelSpan.innerHTML = "Sumber Kanal: <strong></strong>";
    channelSpan.querySelector("strong").textContent = channel;

    var durationSpan = document.createElement("span");
    durationSpan.innerHTML = "Durasi Utuh: <strong></strong>";
    durationSpan.querySelector("strong").textContent = duration;

    metaInfo.appendChild(channelSpan);
    metaInfo.appendChild(durationSpan);

    var sourceLink = document.createElement("a");
    sourceLink.className = "angb-video-source-link";
    sourceLink.href = watchUrl;
    sourceLink.target = "_blank";
    sourceLink.rel = "noopener noreferrer";
    sourceLink.textContent = "Tonton di YouTube \u2197";

    var statusLine = document.createElement("div");
    statusLine.className = "angb-video-status";
    statusLine.setAttribute("role", "status");
    statusLine.setAttribute("aria-live", "polite");
    statusLine.setAttribute("hidden", "hidden");

    footer.appendChild(metaInfo);
    footer.appendChild(sourceLink);
    footer.appendChild(statusLine);

    container.appendChild(stage);
    container.appendChild(footer);

    function setStatus(message) {
      if (!message) {
        statusLine.setAttribute("hidden", "hidden");
        return;
      }
      statusLine.textContent = message;
      statusLine.removeAttribute("hidden");
    }

    function activateAndPlay(startSeconds, rangeLabel) {
      var start = Math.max(0, Math.floor(Number(startSeconds) || 0));
      var embedUrl = buildYoutubeEmbedUrl(videoId, start);

      if (!iframeEl) {
        iframeEl = document.createElement("iframe");
        iframeEl.className = "angb-video-iframe";
        iframeEl.title = title;
        iframeEl.src = embedUrl;
        iframeEl.setAttribute(
          "allow",
          "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        );
        iframeEl.setAttribute("allowfullscreen", "allowfullscreen");
        iframeEl.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
        iframeEl.addEventListener("load", function () {
          iframeLoaded = true;
        });

        stage.innerHTML = "";
        stage.appendChild(iframeEl);
        container.classList.add("is-playing");
      } else {
        var canPostMessage =
          iframeLoaded &&
          iframeEl.contentWindow &&
          (window.location.protocol === "http:" || window.location.protocol === "https:");

        if (canPostMessage) {
          try {
            iframeEl.contentWindow.postMessage(
              JSON.stringify({
                event: "command",
                func: "seekTo",
                args: [start, true]
              }),
              "https://www.youtube-nocookie.com"
            );
            iframeEl.contentWindow.postMessage(
              JSON.stringify({
                event: "command",
                func: "playVideo",
                args: []
              }),
              "https://www.youtube-nocookie.com"
            );
          } catch (err) {
            iframeEl.src = embedUrl;
          }
        } else {
          iframeEl.src = embedUrl;
        }
      }

      if (rangeLabel) {
        setStatus(
          "Memutar rentang argumen " +
            rangeLabel +
            " (dimulai dari menit pengantar " +
            formatSeconds(start) +
            ")."
        );
      } else {
        setStatus("Pemutar ceramah utuh aktif dari awal (" + channel + ").");
      }
    }

    playBtn.addEventListener("click", function () {
      activateAndPlay(0, "");
    });

    var controller = {
      element: container,
      videoId: videoId,
      title: title,
      channel: channel,
      duration: duration,
      watchUrl: watchUrl,
      playAt: activateAndPlay
    };

    container._angbVideoController = controller;
    return controller;
  }

  function initLiteYoutubeEmbeds() {
    var nodes = document.querySelectorAll(".angb-video[data-youtube-id]");
    if (!nodes.length) return;

    for (var i = 0; i < nodes.length; i++) {
      var controller = createVideoController(nodes[i]);
      if (controller) {
        videoControllers.push(controller);
      }
    }
  }

  /**
   * 8. Navigasi Rentang Argumen (Timestamp Utuh)
   */
  function findTargetVideoController(triggerEl) {
    var selector = triggerEl.getAttribute("data-target");
    if (selector) {
      var targetEl = document.querySelector(selector);
      if (targetEl && targetEl._angbVideoController) {
        return targetEl._angbVideoController;
      }
    }
    return videoControllers.length ? videoControllers[0] : null;
  }

  function initChapterNavigation() {
    var chapterContainers = document.querySelectorAll(".angb-chapters");
    var chapterTriggers = document.querySelectorAll("[data-start]");

    // Pastikan pesan anjuran konteks utuh selalu muncul di bawah setiap daftar bab
    for (var i = 0; i < chapterContainers.length; i++) {
      var box = chapterContainers[i];
      if (!box.querySelector(".angb-chapters-note")) {
        var note = document.createElement("p");
        note.className = "angb-chapters-note";
        note.textContent = CHAPTER_ADVISORY_TEXT;
        box.appendChild(note);
      }
    }

    if (!chapterTriggers.length) return;

    for (var j = 0; j < chapterTriggers.length; j++) {
      chapterTriggers[j].addEventListener("click", function (event) {
        event.preventDefault();

        var startSec = parseInt(this.getAttribute("data-start"), 10);
        if (isNaN(startSec) || startSec < 0) startSec = 0;

        var rangeEl = this.querySelector(".angb-chapter-range");
        var rangeText = rangeEl
          ? rangeEl.textContent.trim()
          : this.getAttribute("data-range") || formatSeconds(startSec);

        // Tandai bab aktif
        var parentGroup = this.closest(".angb-chapters") || document;
        var siblings = parentGroup.querySelectorAll("[data-start]");
        for (var k = 0; k < siblings.length; k++) {
          siblings[k].classList.remove("is-active");
          siblings[k].removeAttribute("aria-current");
        }
        this.classList.add("is-active");
        this.setAttribute("aria-current", "true");

        var controller = findTargetVideoController(this);
        if (!controller) return;

        controller.element.scrollIntoView({ behavior: "smooth", block: "center" });
        controller.playAt(startSec, rangeText);
      });
    }
  }

  /**
   * 9. Daftar Isi (Table of Contents) Lipat Otomatis dari H2/H3 Transkrip
   */
  function initAutoToc() {
    var tocBox = document.querySelector("[data-toc-container]");
    var tocList = document.querySelector("[data-toc-list]");
    var postBody = document.querySelector(".post-body");
    if (!postBody) return;

    var rawHeadings = postBody.querySelectorAll("h2, h3");
    var headings = [];
    for (var i = 0; i < rawHeadings.length; i++) {
      var h = rawHeadings[i];
      if (
        h.hasAttribute("data-toc-ignore") ||
        h.closest(".angb-context-box, .angb-chapters, .angb-summary-box, .angb-glossary")
      ) {
        continue;
      }
      if ((h.textContent || "").trim()) {
        headings.push(h);
      }
    }

    if (headings.length < 2) {
      if (tocBox) tocBox.setAttribute("hidden", "hidden");
      return;
    }

    // Jika container TOC belum ditulis di HTML, sisipkan otomatis di awal .post-body
    if (!tocBox || !tocList) {
      tocBox = document.createElement("div");
      tocBox.className = "toc-box";
      tocBox.setAttribute("data-toc-container", "true");

      var details = document.createElement("details");
      details.setAttribute("open", "open");

      var summary = document.createElement("summary");
      summary.className = "toc-summary";
      summary.textContent = "Daftar Isi Transkrip";

      tocList = document.createElement("ol");
      tocList.className = "toc-list";
      tocList.setAttribute("data-toc-list", "true");

      details.appendChild(summary);
      details.appendChild(tocList);
      tocBox.appendChild(details);
      postBody.insertBefore(tocBox, postBody.firstChild);
    }

    var slugMap = {};
    var fragment = document.createDocumentFragment();

    for (var j = 0; j < headings.length; j++) {
      var heading = headings[j];
      var text = heading.textContent.trim();
      var id = heading.getAttribute("id");

      if (!id) {
        var baseSlug =
          text
            .toLowerCase()
            .replace(/[^a-z0-9\s-]/g, "")
            .replace(/\s+/g, "-")
            .replace(/-+/g, "-")
            .slice(0, 52) || "bagian-" + (j + 1);

        slugMap[baseSlug] = (slugMap[baseSlug] || 0) + 1;
        id = slugMap[baseSlug] > 1 ? baseSlug + "-" + slugMap[baseSlug] : baseSlug;
        heading.setAttribute("id", id);
      }

      var li = document.createElement("li");
      if (heading.tagName.toLowerCase() === "h3") {
        li.className = "toc-sub";
      }

      var link = document.createElement("a");
      link.setAttribute("href", "#" + id);
      link.textContent = text;
      li.appendChild(link);
      fragment.appendChild(li);
    }

    tocList.innerHTML = "";
    tocList.appendChild(fragment);
    tocBox.removeAttribute("hidden");
  }

  /**
   * 10. Tombol "Salin Intisari + Sumber Ceramah" (.angb-summary-box)
   */
  function extractSummaryText(box) {
    var contentEl = box.querySelector(".angb-summary-content");
    if (contentEl) {
      var items = contentEl.querySelectorAll("p, li");
      if (items.length) {
        var lines = [];
        for (var i = 0; i < items.length; i++) {
          var line = (items[i].textContent || "").replace(/\s+/g, " ").trim();
          if (!line) continue;
          if (items[i].tagName.toLowerCase() === "li") {
            lines.push("- " + line);
          } else {
            lines.push(line);
          }
        }
        return lines.join("\n");
      }
      return (contentEl.textContent || "").replace(/\s+/g, " ").trim();
    }

    var clone = box.cloneNode(true);
    var ignoreNodes = clone.querySelectorAll(
      ".angb-summary-header, .angb-summary-footer, .angb-copy-btn, .angb-copy-feedback, button"
    );
    for (var j = 0; j < ignoreNodes.length; j++) {
      ignoreNodes[j].parentNode.removeChild(ignoreNodes[j]);
    }
    return (clone.textContent || "").replace(/\s+/g, " ").trim();
  }

  function initSummaryCopyBoxes() {
    var boxes = document.querySelectorAll(".angb-summary-box");
    if (!boxes.length) return;

    var primaryVideo = videoControllers.length ? videoControllers[0] : null;

    for (var i = 0; i < boxes.length; i++) {
      (function (box) {
        var footer = box.querySelector(".angb-summary-footer");
        if (!footer) {
          footer = document.createElement("div");
          footer.className = "angb-summary-footer";
          box.appendChild(footer);
        }

        if (!footer.querySelector(".angb-summary-hint")) {
          var hint = document.createElement("p");
          hint.className = "angb-summary-hint";
          hint.textContent =
            "Salinan otomatis menyertakan judul ceramah utuh, kanal sumber, rentang menit, dan tautan halaman ini.";
          footer.appendChild(hint);
        }

        var copyBtn = box.querySelector(".angb-copy-btn");
        if (!copyBtn) {
          copyBtn = document.createElement("button");
          copyBtn.type = "button";
          copyBtn.className = "angb-copy-btn";
          copyBtn.textContent = "Salin Intisari + Sumber Ceramah";
          footer.appendChild(copyBtn);
        }

        var feedback = box.querySelector(".angb-copy-feedback");
        if (!feedback) {
          feedback = document.createElement("div");
          feedback.className = "angb-copy-feedback";
          feedback.setAttribute("role", "status");
          feedback.setAttribute("aria-live", "polite");
          feedback.setAttribute("hidden", "hidden");
          footer.appendChild(feedback);
        }

        copyBtn.addEventListener("click", function () {
          var summaryText = extractSummaryText(box);
          var lectureTitle =
            (box.getAttribute("data-lecture-title") || "").trim() ||
            (primaryVideo ? primaryVideo.title : getArticleTitle());
          var channelName =
            (box.getAttribute("data-channel") || "").trim() ||
            (primaryVideo ? primaryVideo.channel : "Arsip Ngaji Gus Baha");
          var timeRange =
            (box.getAttribute("data-time-range") || "").trim() ||
            (primaryVideo ? "Utuh (" + primaryVideo.duration + ")" : "Ceramah Utuh");
          var pageUrl = window.location.href || "";

          var payload =
            "Intisari Kajian — Arsip Ngaji Gus Baha\n\n" +
            summaryText +
            "\n\n---\n" +
            "Sumber & Konteks Utuh:\n" +
            "Judul Ceramah Utuh: " +
            lectureTitle +
            "\n" +
            "Kanal Sumber: " +
            channelName +
            "\n" +
            "Rentang Menit Konteks: " +
            timeRange +
            "\n" +
            "Tautan Halaman Blog: " +
            pageUrl +
            "\n" +
            "(Disarankan menyimak dan membaca dalam konteks utuh.)";

          copyTextToClipboard(payload)
            .then(function () {
              copyBtn.classList.add("is-copied");
              feedback.textContent = "\u2713 " + COPY_SUCCESS_TEXT;
              feedback.removeAttribute("hidden");
              showToast(COPY_SUCCESS_TEXT);

              window.setTimeout(function () {
                copyBtn.classList.remove("is-copied");
              }, 2600);
            })
            .catch(function () {
              feedback.textContent =
                "Browser membatasi salin otomatis. Silakan salin teks intisari secara manual.";
              feedback.removeAttribute("hidden");
            });
        });
      })(boxes[i]);
    }
  }

  /**
   * 11. Tombol Bagikan ke WhatsApp (Judul + Pengingat Konteks + URL, tanpa kutipan pendek)
   */
  function initWhatsappShareLinks() {
    var shareLinks = document.querySelectorAll("[data-share-whatsapp]");
    if (!shareLinks.length) return;

    var articleTitle = getArticleTitle();
    var pageUrl = window.location.href || "";
    var shareMessage =
      articleTitle +
      "\n\n" +
      "Catatan: Disarankan membaca transkrip dan menyimak ceramah utuhnya agar konteks pembahasan tetap terjaga.\n" +
      "Baca selengkapnya: " +
      pageUrl;

    var whatsappUrl = "https://api.whatsapp.com/send?text=" + encodeURIComponent(shareMessage);

    for (var i = 0; i < shareLinks.length; i++) {
      shareLinks[i].setAttribute("href", whatsappUrl);
      shareLinks[i].setAttribute("target", "_blank");
      shareLinks[i].setAttribute("rel", "noopener noreferrer");
    }
  }

  /**
   * 12. Tombol "Lapor Kekeliruan / Salah Konteks"
   * Membuka reportFormUrl jika tersedia, atau mailto: otomatis dengan judul & URL halaman
   */
  function initReportLinks() {
    var reportLinks = document.querySelectorAll("[data-report-link]");
    if (!reportLinks.length) return;

    var config = window.ArsipNgajiConfig || {};
    var formUrl = (config.reportFormUrl || "").trim();
    var email = (config.contactEmail || "redaksi.arsipngajigusbaha@gmail.com").trim();
    var articleTitle = getArticleTitle();
    var pageUrl = window.location.href || "";

    for (var i = 0; i < reportLinks.length; i++) {
      var link = reportLinks[i];
      if (formUrl) {
        link.setAttribute("href", formUrl);
        link.setAttribute("target", "_blank");
        link.setAttribute("rel", "noopener noreferrer");
      } else {
        var subject = encodeURIComponent("Lapor Kekeliruan / Salah Konteks: " + articleTitle);
        var body = encodeURIComponent(
          "Assalamu'alaikum Redaksi Arsip Ngaji Gus Baha,\n\n" +
            "Saya ingin melaporkan kekeliruan transkrip atau konteks pada halaman berikut:\n" +
            "Judul Artikel: " +
            articleTitle +
            "\n" +
            "Tautan Halaman: " +
            pageUrl +
            "\n\n" +
            "Bagian yang perlu dikoreksi (menit video / paragraf / rujukan kitab):\n"
        );
        link.setAttribute("href", "mailto:" + email + "?subject=" + subject + "&body=" + body);
        link.removeAttribute("target");
      }
    }
  }

  /**
   * 13. Garis Progres Membaca & Tombol Kembali ke Atas
   */
  function initScrollHelpers() {
    var progressBar = document.querySelector("[data-reading-progress]");
    var articleEl = document.querySelector(".article-shell");
    var backToTop = document.querySelector("[data-back-to-top]");

    function updateOnScroll() {
      var scrollTop = window.scrollY || document.documentElement.scrollTop || 0;

      if (backToTop) {
        backToTop.classList.toggle("is-visible", scrollTop > 420);
      }

      if (progressBar && articleEl) {
        var rect = articleEl.getBoundingClientRect();
        var articleTop = rect.top + scrollTop;
        var scrollable = Math.max(1, articleEl.offsetHeight - window.innerHeight * 0.65);
        var ratio = Math.min(1, Math.max(0, (scrollTop - articleTop) / scrollable));
        progressBar.style.width = (ratio * 100).toFixed(1) + "%";
      }
    }

    var ticking = false;
    window.addEventListener(
      "scroll",
      function () {
        if (ticking) return;
        ticking = true;
        window.requestAnimationFrame(function () {
          updateOnScroll();
          ticking = false;
        });
      },
      { passive: true }
    );

    if (backToTop) {
      backToTop.addEventListener("click", function () {
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }

    updateOnScroll();
  }

  /**
   * Inisialisasi seluruh modul setelah DOM siap
   */
  function boot() {
    initMobileNav();
    initActiveNavLink();
    initSearchForms();
    initReadingTime();
    initFontSizeControls();
    initContextBoxes();
    initLiteYoutubeEmbeds();
    initChapterNavigation();
    initAutoToc();
    initSummaryCopyBoxes();
    initWhatsappShareLinks();
    initReportLinks();
    initScrollHelpers();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
