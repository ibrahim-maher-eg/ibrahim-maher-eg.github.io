/*
  main.js: renders content.js into the page and adds the interactions
  (theme toggle, mobile menu, story, horizontal work rail, gallery,
  project pages, custom cursor, 3D hero, active nav, copy email).
  Authored motion lives in motion.js. No animation library: browser APIs only.
  Original code for Leo's starter. MIT licence, see LICENSE.
*/
(function () {
  "use strict";

  var data = window.PORTFOLIO;
  if (!data) {
    var warn = document.createElement("p");
    warn.className = "noscript";
    warn.textContent = "content.js did not load. Check that it sits next to index.html.";
    document.body.prepend(warn);
    return;
  }

  var root = document.documentElement;
  /* ?static renders the finished state without the entrance transitions, for screenshots. */
  if (window.location.search.indexOf("static") > -1) root.classList.add("static", "capture");
  /* ?capture alone: settled page, no entrance animations, no sticky header, for stills. */
  if (/[?&]capture\b/.test(window.location.search)) root.classList.add("static", "capture");
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* ---------- helpers ---------- */
  function get(path) {
    return path.split(".").reduce(function (obj, key) {
      return obj == null ? undefined : obj[key];
    }, data);
  }

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (key) {
      if (key === "text") node.textContent = attrs[key];
      else if (key === "className") node.className = attrs[key];
      else node.setAttribute(key, attrs[key]);
    });
    (children || []).forEach(function (child) { if (child) node.appendChild(child); });
    return node;
  }

  var SVG_NS = "http://www.w3.org/2000/svg";
  function arrowIcon() {
    var svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 16 16");
    svg.setAttribute("aria-hidden", "true");
    var path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", "M4.5 11.5l7-7M5.5 4.5h6v6");
    svg.appendChild(path);
    return svg;
  }

  function isSafeUrl(url) {
    // Allow normal web links, mail links, in-page anchors and relative paths only.
    return typeof url === "string" && url !== "" &&
      !/^\s*(javascript|data|vbscript):/i.test(url);
  }

  function link(href, label, className, withArrow) {
    var a = el("a", { href: href, className: className });
    a.appendChild(document.createTextNode(label));
    if (/^https?:/i.test(href)) {
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      if (withArrow) a.appendChild(arrowIcon());
    }
    return a;
  }

  /* ---------- page text ---------- */
  document.title = get("site.title") || get("person.name") || "Portfolio";
  var desc = document.querySelector('meta[name="description"]');
  if (desc && get("site.description")) desc.setAttribute("content", get("site.description"));

  document.querySelectorAll("[data-bind]").forEach(function (node) {
    var value = get(node.getAttribute("data-bind"));
    if (value == null || value === "") node.hidden = true;
    else node.textContent = value;
  });
  document.getElementById("year").textContent = new Date().getFullYear();

  /* ---------- hero ---------- */
  // Each word sits in its own mask so the intro can lift it into place.
  var nameEl = document.getElementById("hero-name");
  var words = String(get("person.name") || "").split(/\s+/).filter(Boolean);
  words.forEach(function (word, i) {
    var inner = el(i === words.length - 1 && words.length > 1 ? "em" : "span", { className: "word-inner", text: word });
    nameEl.appendChild(el("span", { className: "word" }, [inner]));
  });

  var ctas = document.getElementById("hero-ctas");
  [["hero.primaryCta", "btn btn-primary"], ["hero.secondaryCta", "btn btn-ghost"]].forEach(function (pair) {
    var cta = get(pair[0]);
    if (cta && cta.label && isSafeUrl(cta.href)) ctas.appendChild(link(cta.href, cta.label, pair[1]));
  });
  if (isSafeUrl(get("person.resume"))) ctas.appendChild(link(get("person.resume"), "Download CV", "btn btn-ghost"));

  /* ---------- about ---------- */
  var aboutText = document.getElementById("about-text");
  (get("about.paragraphs") || []).forEach(function (p) { aboutText.appendChild(el("p", { text: p })); });
  var skills = document.getElementById("skills");
  (get("about.skills") || []).forEach(function (s) { skills.appendChild(el("li", { text: s })); });
  var avatar = document.getElementById("avatar");
  if (get("person.avatar")) {
    // A missing or broken image hides the portrait instead of showing a broken icon.
    avatar.addEventListener("error", function () { avatar.parentElement.hidden = true; });
    avatar.src = get("person.avatar");
    avatar.alt = "Portrait of " + (get("person.name") || "the site owner");
  } else {
    avatar.parentElement.hidden = true;
  }

  /* ---------- story (pinned "how I work") ---------- */
  var chapters = get("story.chapters") || [];
  var storyFrame = document.getElementById("story-frame");
  var storySteps = document.getElementById("story-steps");
  chapters.forEach(function (c, i) {
    if (c.image) {
      storyFrame.appendChild(el("img", { src: c.image, alt: "", width: "800", height: "1000", className: storyFrame.children.length ? "" : "is-active", "data-step": String(i) }));
    }
    var step = el("li", { className: "story-step" + (i === 0 ? " is-active" : ""), "data-step": String(i) }, [
      el("h3", { className: "story-step-title", text: c.title }),
      el("p", { className: "story-step-text", text: c.text }),
      c.image ? el("img", { className: "story-step-media", src: c.image, alt: c.imageAlt || "", loading: "lazy", width: "800", height: "1000" }) : null
    ]);
    storySteps.appendChild(step);
  });
  var storyProgress = document.getElementById("story-progress");
  chapters.forEach(function (c, i) { storyProgress.appendChild(el("span", { className: i === 0 ? "is-on" : "" })); });
  var storySection = document.getElementById("story");
  if (!chapters.length && storySection) storySection.hidden = true;

  /* ---------- projects (horizontal rail cards) ---------- */
  var projectItems = (get("projects.items") || []).filter(function (p) { return p && p.title; });
  projectItems.forEach(function (p, i) {
    if (!p.slug) p.slug = String(p.title).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    p.slug = String(p.slug).toLowerCase();
    p._index = i;
  });
  var list = document.getElementById("project-list");
  projectItems.forEach(function (p, i) {
    var tags = el("ul", { className: "tags", "aria-label": "Built with" });
    (p.tags || []).forEach(function (t) { tags.appendChild(el("li", { text: t })); });
    // No image: the card leads with its title instead of an empty box.
    var media = p.image ? el("div", { className: "rail-media" }, [
      el("img", { src: p.image, alt: p.imageAlt || "", loading: "lazy", width: "960", height: "600", "data-slug": p.slug })
    ]) : null;
    list.appendChild(el("li", { className: "rail-card" }, [
      el("a", { className: "rail-link", href: "#/work/" + p.slug, "data-cursor": "View" }, [
        media,
        el("p", { className: "rail-meta" }, [
          p.year ? el("span", { text: p.year }) : null,
          p.role ? el("span", { text: p.role }) : null
        ]),
        el("h3", { className: "rail-title", text: p.title }),
        el("p", { className: "rail-text", text: p.description }),
        tags
      ])
    ]));
  });

  /* ---------- gallery ---------- */
  var galleryGrid = document.getElementById("gallery-grid");
  var galleryItems = get("gallery.items") || [];
  galleryItems.forEach(function (g) {
    var tall = g.shape === "tall";
    galleryGrid.appendChild(el("li", { className: "gallery-item " + (tall ? "is-tall" : "is-wide") }, [
      el("figure", { className: "reveal-media" }, [
        el("div", { className: "reveal-frame" }, [
          el("img", { src: g.src, alt: g.alt || "", loading: "lazy", width: tall ? "800" : "960", height: tall ? "1000" : "600" })
        ]),
        g.caption ? el("figcaption", { text: g.caption }) : null
      ])
    ]));
  });
  var gallerySection = document.getElementById("gallery");
  if (!galleryItems.length && gallerySection) gallerySection.hidden = true;

  /* ---------- experience ---------- */
  function timelineItem(job) {
    var points = Array.isArray(job.points) && job.points.length
      ? el("ul", { className: "timeline-points" }, job.points.map(function (p) {
          return el("li", { text: p });
        }))
      : null;
    return el("li", { className: "timeline-item" }, [
      job.period ? el("p", { className: "timeline-period", text: job.period }) : null,
      el("h3", { className: "timeline-role", text: job.role }),
      job.company ? el("p", { className: "timeline-company", text: job.company }) : null,
      points,
      job.summary ? el("p", { className: "timeline-summary", text: job.summary }) : null
    ]);
  }
  var timeline = document.getElementById("timeline");
  (get("experience.items") || []).forEach(function (job) { timeline.appendChild(timelineItem(job)); });

  var eduList = document.getElementById("education-list");
  if (eduList) (get("education.items") || []).forEach(function (job) { eduList.appendChild(timelineItem(job)); });

  /* ---------- technical skills: the same list grammar, no bars or scores ---------- */
  var toolkitList = document.getElementById("toolkit-list");
  if (toolkitList) (get("toolkit.items") || []).forEach(function (item) {
    toolkitList.appendChild(timelineItem({ role: item.role, summary: item.summary }));
  });

  /* ---------- financial analysis: the headline numbers and where they come from ---------- */
  var analysisStats = document.getElementById("analysis-stats");
  if (analysisStats) (get("analysis.stats") || []).forEach(function (st) {
    analysisStats.appendChild(el("li", { className: "stat" }, [
      el("span", { className: "stat-line" }, [
        el("span", { className: "stat-num", text: Number(st.n).toFixed(st.d || 0) }),
        el("span", { className: "stat-unit", text: st.unit })
      ]),
      el("span", { className: "stat-label", text: st.label })
    ]));
  });
  /* the preview: a chart and a statement snapshot, both drawn from the workbook's own figures */
  var chartHost = document.getElementById("analysis-chart");
  if (chartHost) {
    var ch = get("analysis.chart") || {};
    var sales = ch.sales || [], margins = ch.margins || [], labels = ch.labels || [];
    var maxSale = Math.max.apply(null, sales.filter(function (v) { return v != null; }).concat([1]));
    var barW = 54, gap = 34, left = 18, baseY = 148, topY = 22, plotH = baseY - topY;
    var parts = [];
    var x0 = left;
    sales.forEach(function (v, i) {
      if (v == null) { x0 += barW + gap; return; }
      var h = Math.round((v / maxSale) * plotH);
      parts.push('<rect x="' + x0 + '" y="' + (baseY - h) + '" width="' + barW + '" height="' + h + '" rx="6" fill="var(--accent)" opacity="' + (i === sales.length - 1 ? "0.95" : "0.55") + '"></rect>');
      parts.push('<text x="' + (x0 + barW / 2) + '" y="' + (baseY - 10) + '" text-anchor="middle" class="fin-val fin-val-in">' + v.toFixed(2) + '</text>');
      x0 += barW + gap;
    });
    var pts = [];
    margins.forEach(function (m, i) {
      if (m == null) return;
      var x = left + i * (barW + gap) + barW / 2;
      var y = baseY - ((m - 15) / 20) * plotH;
      pts.push([x, y]);
    });
    if (pts.length > 1) {
      parts.push('<polyline points="' + pts.map(function (pt) { return pt[0] + ',' + pt[1]; }).join(' ') + '" fill="none" stroke="var(--ink)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"></polyline>');
    }
    pts.forEach(function (pt, i) {
      parts.push('<circle cx="' + pt[0] + '" cy="' + pt[1] + '" r="4" fill="var(--ink)"></circle>');
      parts.push('<text x="' + pt[0] + '" y="' + (pt[1] - 12) + '" text-anchor="middle" class="fin-val">' + margins[i].toFixed(1) + '%</text>');
    });
    parts.push('<line x1="' + (left - 6) + '" y1="' + baseY + '" x2="' + (left + labels.length * (barW + gap) - gap + 6) + '" y2="' + baseY + '" stroke="var(--line-strong)"></line>');
    labels.forEach(function (l, i) {
      parts.push('<text x="' + (left + i * (barW + gap) + barW / 2) + '" y="' + (baseY + 20) + '" text-anchor="middle" class="fin-lab">' + l + '</text>');
    });
    var svg = '<svg viewBox="0 0 ' + (left * 2 + labels.length * (barW + gap) - gap) + ' 176" role="img" aria-label="' + (ch.title || "") + '">' + parts.join("") + '</svg>';
    chartHost.innerHTML = svg;
  }

  var tableHost = document.getElementById("analysis-table");
  if (tableHost) {
    var sn = get("analysis.snapshot") || {};
    var thead = el("thead", {}, [el("tr", {}, (sn.head || []).map(function (h, i) {
      return el(i === 0 ? "th" : "th", { scope: "col", text: h });
    }))]);
    var tbody = el("tbody", {}, (sn.rows || []).map(function (row) {
      return el("tr", {}, row.map(function (cell, i) {
        return i === 0 ? el("th", { scope: "row", text: cell }) : el("td", { text: cell });
      }));
    }));
    tableHost.appendChild(thead); tableHost.appendChild(tbody);
  }

  var analysisLinks = document.getElementById("analysis-links");
  if (analysisLinks) (get("analysis.links") || []).forEach(function (l) {
    if (!isSafeUrl(l.href)) return;
    analysisLinks.appendChild(link(l.href, l.label, "portfolio-open", true));
  });

  /* ---------- the calculator: the visitor's own numbers, the X-Ray's arithmetic ----------
     It stays closed until the visitor asks for it. Every figure is built from the
     inputs above it and from an assumption printed next to it. An input left empty
     or at zero shows a dash, never a zero, and nothing is stored or sent anywhere.
     The three annual lines add up; the cash released from stock is a one-off and is
     never mixed into that total. */
  var calcHost = document.getElementById("analysis-calc");
  if (calcHost) {
    var CALC = get("analysis.calc");
    if (CALC) {
      var calcLang = root.getAttribute("data-lang") === "ar" ? "ar" : "en";
      var CUR = calcLang === "ar" ? "جنيه" : "EGP";
      var RATE = { commission: 0.22, discountLine: 1.2, foodLine: 31.0, inventoryLine: 46 };
      var GROUPS = CALC.groups || {};
      var money = function (v) {
        if (calcLang === "ar") {
          if (v >= 1e6) return (v / 1e6).toFixed(2) + " مليون " + CUR;
          if (v >= 1e3) return Math.round(v / 1e3) + " ألف " + CUR;
          return Math.round(v) + " " + CUR;
        }
        if (v >= 1e6) return CUR + " " + (v / 1e6).toFixed(2) + "m";
        if (v >= 1e3) return CUR + " " + Math.round(v / 1e3) + "k";
        return CUR + " " + Math.round(v);
      };
      var num = function (raw) {
        var v = parseFloat(String(raw).replace(/[\s,]/g, ""));
        return isFinite(v) ? v : null;
      };

      var toggleLabel = el("span", { className: "calc-toggle-label", text: CALC.open });
      var toggle = el("button", {
        className: "btn btn-primary calc-toggle", type: "button",
        "aria-expanded": "false", "aria-controls": "calc-body"
      }, [toggleLabel]);

      var headBits = [el("h3", { className: "calc-title", id: "calc-title", text: CALC.title })];
      (CALC.lines || []).forEach(function (t) { headBits.push(el("p", { className: "calc-intro", text: t })); });
      headBits.push(toggle);
      calcHost.appendChild(el("div", { className: "calc-head" }, headBits));

      var inner = el("div", { className: "calc-inner" });
      var body = el("div", { className: "calc-body", id: "calc-body" }, [inner]);
      calcHost.appendChild(body);

      var fields = {};
      var inputsCol = el("div", { className: "calc-inputs" });
      (CALC.inputs || []).forEach(function (f) {
        var id = "calc-" + f.id;
        var input = el("input", {
          id: id, type: "number", inputmode: "decimal", step: "any",
          value: f.value, autocomplete: "off", "aria-describedby": id + "-hint"
        });
        fields[f.id] = input;
        inputsCol.appendChild(el("div", { className: "calc-field" }, [
          el("label", { "for": id, text: f.label }),
          el("div", { className: "calc-row" }, [
            input,
            el("span", { className: "calc-unit", text: f.unit })
          ]),
          el("p", { className: "calc-hint", id: id + "-hint", text: f.hint })
        ]));
      });

      var out = {};
      var resultsCol = el("div", { className: "calc-results", role: "status", "aria-live": "polite" });
      function addRow(k, extra) {
        var spec = (CALC.outputs || {})[k] || {};
        var valueEl = el("span", { className: "calc-out-value", text: CALC.dash });
        out[k] = valueEl;
        resultsCol.appendChild(el("div", { className: "calc-out" + (extra || "") }, [
          el("div", { className: "calc-out-main" }, [
            el("span", { className: "calc-out-label", text: spec.label || "" }),
            el("span", { className: "calc-out-note", text: spec.note || "" })
          ]),
          valueEl
        ]));
      }
      resultsCol.appendChild(el("p", { className: "calc-group", text: GROUPS.annual || "" }));
      ["commission", "discounts", "cogs"].forEach(function (k) { addRow(k, ""); });
      addRow("total", " is-total");
      resultsCol.appendChild(el("p", { className: "calc-group calc-group-once", text: GROUPS.once || "" }));
      addRow("inventory", " is-once");

      var leakLine = el("p", { className: "calc-leak", text: CALC.empty });
      var cta = link("#contact", CALC.cta, "btn btn-primary calc-cta");
      var line = el("div", { className: "calc-line" }, [leakLine, cta]);

      inner.appendChild(el("div", { className: "calc-grid" }, [inputsCol, resultsCol]));
      inner.appendChild(line);
      inner.appendChild(el("p", { className: "calc-note", text: CALC.note }));

      var open = false;
      function setOpen(next) {
        open = next;
        calcHost.classList.toggle("is-open", open);
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
        toggleLabel.textContent = open ? CALC.close : CALC.open;
      }
      toggle.addEventListener("click", function () { setOpen(!open); });

      function recalc() {
        var rev = num(fields.revenue.value);
        var cogs = num(fields.cogs.value);
        var disc = num(fields.discounts.value);
        var deliv = num(fields.delivery.value);
        var inv = num(fields.inventory.value);
        var has = rev !== null && rev > 0;

        var vals = {
          commission: has && deliv !== null && deliv > 0 ? rev * (deliv / 100) * RATE.commission : null,
          discounts: has && disc !== null && disc > 0 ? rev * Math.max(0, disc - RATE.discountLine) / 100 : null,
          cogs: has && cogs !== null && cogs > 0 ? rev * Math.max(0, cogs - RATE.foodLine) / 100 : null,
          inventory: has && cogs !== null && cogs > 0 && inv !== null && inv > 0
            ? Math.max(0, inv - RATE.inventoryLine) * (rev * (cogs / 100) / 365) : null
        };
        var annual = null;
        ["commission", "discounts", "cogs"].forEach(function (k) {
          if (vals[k] === null) return;
          annual = (annual === null ? 0 : annual) + vals[k];
        });
        vals.total = annual;

        Object.keys(out).forEach(function (k) {
          var v = vals[k];
          out[k].textContent = (v === null || v === 0) ? CALC.dash : money(v);
        });

        var best = null;
        ["commission", "discounts", "cogs"].forEach(function (k) {
          if (vals[k] === null || vals[k] <= 0) return;
          if (!best || vals[k] > best.v) best = { k: k, v: vals[k] };
        });
        if (!best) { leakLine.textContent = CALC.empty; return; }
        var spec = (CALC.outputs || {})[best.k] || {};
        var label = spec.label || "";
        leakLine.textContent = CALC.leak
          .replace("{label}", calcLang === "ar" ? label : label.toLowerCase())
          .replace("{value}", money(best.v));
      }

      Object.keys(fields).forEach(function (k) { fields[k].addEventListener("input", recalc); });
      recalc();
    }
  }

  /* the analysis numbers count up when they arrive, never changing the value */
  if (analysisStats && "IntersectionObserver" in window) {
    var statsObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var nums = e.target.querySelectorAll(".stat-num");
        (get("analysis.stats") || []).forEach(function (st, i) {
          var node = nums[i]; if (!node) return;
          var target = Number(st.n) || 0, dec = Number(st.d) || 0;
          node.textContent = target.toFixed(dec);
          var stat = node.closest(".stat");
          if (stat) stat.classList.add("is-in");
        });
        statsObs.unobserve(e.target);
      });
    }, { threshold: 0.35 });
    statsObs.observe(analysisStats);
  }

  /* ---------- the featured card, first in the portfolio section ---------- */
  var featHost = document.getElementById("featured-card");
  var feat = get("portfolio.featured");
  if (featHost && feat && isSafeUrl(feat.href)) {
    var media = feat.image ? el("div", { className: "rail-media" }, [
      el("img", { src: feat.image, alt: feat.imageAlt || "", loading: "eager", decoding: "async", width: "1600", height: "900" })
    ]) : null;
    featHost.appendChild(el("li", { className: "rail-card" }, [
      el("a", { className: "rail-link", href: feat.href, target: "_blank", rel: "noopener noreferrer", "data-cursor": "Open" }, [
        media,
        el("p", { className: "rail-meta" }, [el("span", { text: feat.meta || "" })]),
        el("h3", { className: "rail-title", text: feat.title }),
        el("p", { className: "rail-text", text: feat.text }),
        el("ul", { className: "tags" }, [el("li", { text: feat.tag })])
      ])
    ]));
  }

  /* ---------- portfolio: the files themselves, each one a direct link ---------- */
  var portfolioList = document.getElementById("portfolio-list");
  if (portfolioList) (get("portfolio.items") || []).forEach(function (item) {
    var links = [];
    if (isSafeUrl(item.href)) links.push(link(item.href, root.getAttribute("data-lang") === "ar" ? "افتح الملف" : "Open the file", "portfolio-open", true));
    if (isSafeUrl(item.href2)) links.push(link(item.href2, item.href2Label || "PDF", "portfolio-open", true));
    if (Array.isArray(item.links)) item.links.forEach(function (l) {
      if (l && isSafeUrl(l.href)) links.push(link(l.href, l.label || "", "portfolio-open", true));
    });
    portfolioList.appendChild(el("li", { className: "timeline-item" }, [
      el("h3", { className: "timeline-role", text: item.title }),
      item.meta ? el("p", { className: "timeline-company", text: item.meta }) : null,
      Array.isArray(item.points) && item.points.length
        ? el("ul", { className: "timeline-points" }, item.points.map(function (p) { return el("li", { text: p }); }))
        : null,
      links.length ? el("p", { className: "portfolio-links" }, links) : null
    ]));
  });

  /* ---------- services ---------- */
  var lang = root.getAttribute("data-lang") === "ar" ? "ar" : "en";
  var svcList = document.getElementById("services-list");
  (get("services.items") || []).forEach(function (s) {
    var icon = el("span", { className: "svc-icon", "aria-hidden": "true" });
    icon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="' + (s.icon || "") + '"/></svg>';
    svcList.appendChild(el("li", { className: "svc-card reveal" }, [
      icon,
      el("h3", { className: "svc-title", text: s.title }),
      el("p", { className: "svc-text", text: s.text }),
      isSafeUrl(s.href) ? link(s.href, s.proof, "svc-proof", true) : null
    ]));
  });
  observeReveals(svcList);

  /* ---------- the skip link speaks the page's language ---------- */
  var skip = document.querySelector(".skip-link");
  if (skip) skip.textContent = lang === "ar" ? "تخطَّ إلى المحتوى" : "Skip to content";

  /* ---------- contact channels ----------
     The email address is never written into the page: the tile is a plain link
     whose mailto is assembled in contact.js from an encoded value. */
  var copyStatus = document.getElementById("copy-status");
  var chanList = document.getElementById("contact-channels");
  var HINTS = {
    en: { linkedin: "Profile", email: "Opens your mail app", empty: "Coming soon" },
    ar: { linkedin: "البروفايل", email: "يفتح بريدك", empty: "قريبًا" }
  };
  var H = HINTS[lang] || HINTS.en;
  (get("contact.channels") || []).forEach(function (c) {
    var hint = H[c.id] || "";
    var body = [
      el("span", { className: "chan-label", text: c.label }),
      el("span", { className: "chan-hint", text: hint })
    ];
    var node;
    if (c.id === "email") {
      /* the address never appears on the page: the tile is a plain link whose
         mailto is assembled from the encoded value the moment it is used */
      node = el("a", { className: "chan", "data-contact": "email", role: "link", tabindex: "0" }, body);
    } else if (isSafeUrl(c.href)) {
      node = el("a", { className: "chan", href: c.href, target: "_blank", rel: "noopener noreferrer" }, body.concat([arrowIcon()]));
    } else { return; }
    chanList.appendChild(el("li", {}, [node]));
  });

  var statusTimer;
  function showStatus(message) {
    if (!copyStatus) return;
    copyStatus.textContent = message;
    clearTimeout(statusTimer);
    statusTimer = setTimeout(function () { copyStatus.textContent = ""; }, 3000);
  }

  /* ---------- social ---------- */
  var social = document.getElementById("social");
  (data.social || []).forEach(function (s) {
    if (isSafeUrl(s.href)) social.appendChild(el("li", {}, [link(s.href, s.label, "")]));
  });

  /* ---------- theme toggle ---------- */
  var themeBtn = document.querySelector(".theme-toggle");
  function syncThemeButton() {
    var dark = root.getAttribute("data-theme") === "dark";
    themeBtn.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
  }
  themeBtn.addEventListener("click", function () {
    var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    try { localStorage.setItem("leo-theme", next); } catch (e) {}
    syncThemeButton();
  });
  // Follow the system setting until the visitor picks a theme themselves.
  var darkQuery = window.matchMedia("(prefers-color-scheme: dark)");
  if (darkQuery.addEventListener) {
    darkQuery.addEventListener("change", function (e) {
      var saved = null;
      try { saved = localStorage.getItem("leo-theme"); } catch (err) {}
      if (!saved) { root.setAttribute("data-theme", e.matches ? "dark" : "light"); syncThemeButton(); }
    });
  }
  syncThemeButton();

  /* ---------- mobile menu ---------- */
  var menuBtn = document.querySelector(".menu-toggle");
  var navLinks = document.getElementById("nav-links");
  function setMenu(open, focusTarget) {
    menuBtn.setAttribute("aria-expanded", String(open));
    navLinks.classList.toggle("is-open", open);
    document.body.classList.toggle("menu-open", open);
    if (open) {
      navLinks.setAttribute("tabindex", "-1");
      navLinks.focus({ preventScroll: true });
    } else if (focusTarget) {
      menuBtn.focus({ preventScroll: true });
    }
  }
  menuBtn.addEventListener("click", function () { setMenu(menuBtn.getAttribute("aria-expanded") !== "true"); });
  navLinks.addEventListener("click", function (e) { if (e.target.closest("a")) setMenu(false); });
  window.addEventListener("resize", function () {
    if (window.innerWidth > 760 && navLinks.classList.contains("is-open")) setMenu(false);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && navLinks.classList.contains("is-open")) { setMenu(false, true); }
  });

  /* ---------- header border on scroll ---------- */
  var header = document.querySelector(".site-header");
  var onScroll = function () { header.classList.toggle("is-scrolled", window.scrollY > 8); };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- active nav highlight ---------- */
  var navMap = {};
  navLinks.querySelectorAll('a[href^="#"]').forEach(function (a) { navMap[a.getAttribute("href").slice(1)] = a; });
  function setActive(id) {
    Object.keys(navMap).forEach(function (key) {
      var on = key === id;
      navMap[key].classList.toggle("is-active", on);
      if (on) navMap[key].setAttribute("aria-current", "true");
      else navMap[key].removeAttribute("aria-current");
    });
  }
  if ("IntersectionObserver" in window) {
    var navObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) { if (entry.isIntersecting) setActive(entry.target.id); });
    }, { rootMargin: "-45% 0px -50% 0px" });
    Object.keys(navMap).forEach(function (id) {
      var section = document.getElementById(id);
      if (section) navObserver.observe(section);
    });
    window.addEventListener("scroll", function () { if (window.scrollY < 80) setActive(""); }, { passive: true });
  }

  /* ---------- reveal on scroll (native, no library) ----------
     Sections and images start hidden only when html.motion-ok is set,
     so with JavaScript off or reduced motion on, everything is visible.
     Only opacity, transform and clip-path change: no layout shift. */
  var noop = function () {};
  var M = window.LeoMotion || { ready: false, intro: noop, scrubFill: noop };
  var canObserve = "IntersectionObserver" in window;
  function syncMotionClass() { root.classList.toggle("motion-ok", canObserve && !reduceMotion.matches); }
  syncMotionClass();
  if (reduceMotion.addEventListener) reduceMotion.addEventListener("change", syncMotionClass);

  var revealObserver = canObserve ? new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-in");
        revealObserver.unobserve(entry.target);
      }
    });
  }, { rootMargin: "0px 0px -10% 0px", threshold: 0.01 }) : null;
  function observeReveals(scope) {
    (scope || document).querySelectorAll("[data-reveal], .reveal-media").forEach(function (n) {
      if (revealObserver) revealObserver.observe(n);
      else n.classList.add("is-in");
    });
  }
  [
    ["#home-view .section-title", 0], ["#home-view .section-intro", 80],
    ["#home-view .about-body", 80], ["#home-view .about-portrait", 160],
    ["#home-view .contact-text", 80], ["#home-view .timeline-item", 0],
    ["#home-view .contact-email", 160]
  ].forEach(function (pair) {
    document.querySelectorAll(pair[0]).forEach(function (n) {
      n.setAttribute("data-reveal", "");
      if (pair[1]) n.style.setProperty("--reveal-delay", pair[1] + "ms");
    });
  });
  observeReveals(document.getElementById("home-view"));

  /* A timeline reads as one block, not entry by entry: a tall list whose top is
     on screen would otherwise sit blank below the fold until each entry was
     scrolled to. When the section comes into view, its entries all arrive. */
  document.querySelectorAll("#experience, #education").forEach(function (section) {
    var items = section.querySelectorAll(".timeline-item");
    if (!items.length) return;
    var showAll = function () {
      items.forEach(function (n) {
        n.classList.add("is-in");
        if (revealObserver) revealObserver.unobserve(n);
      });
    };
    if (!canObserve || reduceMotion.matches || root.classList.contains("static")) { showAll(); return; }
    var listObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        showAll();
        listObserver.disconnect();
      });
    }, { rootMargin: "0px 0px 120px 0px", threshold: 0 });
    listObserver.observe(section);
  });

  /* Anything that comes into view without the observer firing - an anchor
     jump from the menu, a restored scroll position, a browser that batches
     frames oddly - is revealed on the spot, so a section never sits invisible. */
  function revealInView() {
    document.querySelectorAll("[data-reveal]:not(.is-in), .reveal-media:not(.is-in)").forEach(function (n) {
      var r = n.getBoundingClientRect();
      if (r.bottom <= 0 || r.top < window.innerHeight) {
        n.classList.add("is-in");
        if (revealObserver) revealObserver.unobserve(n);
      }
    });
  }
  var revealTimer = null;
  window.addEventListener("hashchange", function () { revealInView(); setTimeout(revealInView, 150); });
  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href^="#"]') : null;
    if (!a) return;
    setTimeout(revealInView, 80);
    setTimeout(revealInView, 420);
    /* Images above the target finish loading after the jump, so the page is
       taller than it was when the browser computed the offset: land again
       once things settle, unless the visitor has taken over the scroll. */
    var id = (a.getAttribute("href") || "").slice(1);
    if (!id || id.charAt(0) === "/") return;
    var moved = false;
    var takeOver = function () { moved = true; };
    window.addEventListener("wheel", takeOver, { passive: true, once: true });
    window.addEventListener("touchstart", takeOver, { passive: true, once: true });
    setTimeout(function () {
      var t = document.getElementById(id);
      if (!t || moved) return;
      var top = t.getBoundingClientRect().top;
      if (top < 40 || top > 140) t.scrollIntoView();
      revealInView();
    }, 700);
  }, true);
  window.addEventListener("scroll", function () {
    clearTimeout(revealTimer);
    revealTimer = setTimeout(revealInView, 180);
  }, { passive: true });
  window.addEventListener("load", function () { setTimeout(revealInView, 250); });
  revealInView();

  /* ---------- authored motion (motion.js: Web Animations API, scroll-driven CSS) ---------- */
  M.intro();
  M.scrubFill(document.querySelector(".timeline-fill"), "#timeline");

  /* ---------- pinned story: the active chapter swaps the picture ---------- */
  function setChapter(i) {
    // A chapter without a picture keeps the previous one on screen.
    var hasImage = !!storyFrame.querySelector('img[data-step="' + i + '"]');
    storySteps.querySelectorAll(".story-step").forEach(function (s) { s.classList.toggle("is-active", s.getAttribute("data-step") === String(i)); });
    if (hasImage) storyFrame.querySelectorAll("img").forEach(function (img) { img.classList.toggle("is-active", img.getAttribute("data-step") === String(i)); });
    Array.prototype.forEach.call(storyProgress.children, function (bar, k) { bar.classList.toggle("is-on", k <= i); });
  }
  if (canObserve) {
    var storyObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) { if (entry.isIntersecting) setChapter(+entry.target.getAttribute("data-step")); });
    }, { rootMargin: "-45% 0px -45% 0px" });
    storySteps.querySelectorAll(".story-step").forEach(function (s) { storyObserver.observe(s); });
  }

  /* ---------- views (home and project detail) ---------- */
  var homeView = document.getElementById("home-view");
  var projectView = document.getElementById("project-view");

  /* ---------- pinned horizontal rail ----------
     On wide screens with motion allowed, the rail gets a tall outer box and a
     sticky inner box; vertical scroll progress moves the track sideways.
     Native scrolling is never hijacked. Everywhere else the track is a normal
     swipeable row (phones) or a two-column grid (reduced motion). */
  var rail = document.getElementById("rail");
  var railSticky = rail.querySelector(".rail-sticky");
  var track = list;
  var meter = document.getElementById("rail-meter");
  var railQuery = window.matchMedia("(min-width: 900px) and (prefers-reduced-motion: no-preference)");
  var railShift = 0, railTicking = false;

  function railActive() { return false; } /* the work section is a grid, not a pinned strip */
  function layoutRail() {
    if (!railActive()) {
      root.classList.remove("rail-pinned");
      rail.style.height = "";
      track.style.transform = "";
      return;
    }
    root.classList.add("rail-pinned");
    railShift = Math.max(0, track.scrollWidth - document.documentElement.clientWidth);
    rail.style.height = (railSticky.offsetHeight + railShift) + "px";
    rail.style.setProperty("--rail-shift", railShift + "px"); // read by the CSS scroll-driven animation
    updateRail();
  }
  function railTravel() { return rail.offsetHeight - railSticky.offsetHeight; }
  // Browsers with CSS scroll-driven animations move the track in CSS (styles.css);
  // this handler is the fallback for the rest.
  var cssRail = !!(window.CSS && CSS.supports && CSS.supports("animation-timeline: view()"));
  function updateRail() {
    railTicking = false;
    if (cssRail || !root.classList.contains("rail-pinned")) return;
    var travel = railTravel();
    var p = travel > 0 ? Math.min(1, Math.max(0, -rail.getBoundingClientRect().top / travel)) : 0;
    track.style.transform = "translate3d(" + (-p * railShift).toFixed(1) + "px, 0, 0)";
    meter.style.transform = "scaleX(" + p.toFixed(4) + ")";
  }
  window.addEventListener("scroll", function () {
    if (!railTicking) { railTicking = true; requestAnimationFrame(updateRail); }
  }, { passive: true });
  var resizeTimer;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { layoutRail();  }, 120);
  });
  if (railQuery.addEventListener) railQuery.addEventListener("change", layoutRail);
  // Keyboard users: tabbing to a card scrolls the page so that card is in view.
  track.addEventListener("focusin", function (e) {
    if (!root.classList.contains("rail-pinned") || railShift <= 0) return;
    var card = e.target.closest(".rail-card");
    if (!card) return;
    var gutter = parseFloat(getComputedStyle(track).paddingLeft) || 0;
    var p = Math.min(1, Math.max(0, (card.offsetLeft - gutter) / railShift));
    var top = rail.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + p * railTravel(), behavior: "auto" });
  });

  /* ---------- custom cursor (fine pointers only, never with reduced motion) ----------
     A ring that trails the real pointer and grows over links and images.
     The system cursor stays visible, so nothing depends on this. */
  var cursor = document.getElementById("cursor");
  var cursorLabel = document.getElementById("cursor-label");
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  var cx = -100, cy = -100, tx = -100, ty = -100, cursorRaf = 0;
  function cursorOn() { return finePointer.matches && !reduceMotion.matches; }
  function cursorLoop() {
    cx += (tx - cx) * 0.22;
    cy += (ty - cy) * 0.22;
    cursor.style.transform = "translate3d(" + cx.toFixed(1) + "px," + cy.toFixed(1) + "px,0)";
    cursorRaf = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.2 ? requestAnimationFrame(cursorLoop) : 0;
  }
  function syncCursor() {
    root.classList.toggle("has-cursor", cursorOn());
    if (!cursorOn()) cursor.classList.remove("is-visible");
  }
  syncCursor();
  if (finePointer.addEventListener) finePointer.addEventListener("change", syncCursor);
  if (reduceMotion.addEventListener) reduceMotion.addEventListener("change", syncCursor);
  document.addEventListener("pointermove", function (e) {
    if (!cursorOn() || e.pointerType !== "mouse") return;
    tx = e.clientX; ty = e.clientY;
    if (!cursor.classList.contains("is-visible")) { cx = tx; cy = ty; cursor.classList.add("is-visible"); }
    if (!cursorRaf) cursorRaf = requestAnimationFrame(cursorLoop);
  }, { passive: true });
  document.addEventListener("pointerover", function (e) {
    if (!cursorOn() || !e.target.closest) return;
    var labelled = e.target.closest("[data-cursor]");
    var media = e.target.closest("img, .hero-stage");
    var hot = e.target.closest("a, button, label, select, input, textarea, summary");
    cursor.classList.toggle("is-media", !!labelled || !!media);
    cursor.classList.toggle("is-link", !labelled && !media && !!hot);
    cursorLabel.textContent = labelled ? labelled.getAttribute("data-cursor") : "";
  });
  document.documentElement.addEventListener("pointerleave", function () { cursor.classList.remove("is-visible"); });
  document.addEventListener("pointerdown", function () { cursor.classList.add("is-down"); });
  document.addEventListener("pointerup", function () { cursor.classList.remove("is-down"); });

  /* ---------- project detail view (#/work/<slug>) ----------
     Uses the View Transitions API where the browser has it, so the card
     image grows into the page header. Elsewhere the view simply swaps. */
  var siteTitle = document.title;
  var homeScroll = 0;
  var lastSlug = null;

  function routeSlug() {
    var m = location.hash.match(/^#\/work\/([a-z0-9-]+)\/?$/i);
    return m ? m[1].toLowerCase() : null;
  }
  function findProject(slug) {
    for (var i = 0; i < projectItems.length; i++) if (projectItems[i].slug === slug) return projectItems[i];
    return null;
  }
  function backIcon() {
    var svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 16 16");
    svg.setAttribute("aria-hidden", "true");
    var path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", "M10 3.5L5.5 8l4.5 4.5");
    svg.appendChild(path);
    return svg;
  }

  function renderProject(p) {
    projectView.textContent = "";
    var facts = el("dl", { className: "pv-facts" });
    (function(){var L=lang==="ar"?{y:"السنة",r:"الدور",c:"العميل",b:"مبني بـ"}:{y:"Year",r:"Role",c:"Client",b:"Built with"};return [[L.y,p.year],[L.r,p.role],[L.c,p.client],[L.b,p.builtWith||""]];})().forEach(function (f) {
      if (f[1]) facts.appendChild(el("div", {}, [el("dt", { text: f[0] }), el("dd", { text: f[1] })]));
    });
    var back = el("a", { className: "pv-back", href: "#projects" }, [backIcon(), document.createTextNode(lang==="ar"?"كل الأعمال":"All work")]);
    var hero = p.image ? el("figure", { className: "pv-hero" }, [el("img", { src: p.image, alt: p.imageAlt || "", width: "960", height: "600" })]) : null;
    var storyBox = el("div", { className: "pv-story" });
    (p.story && p.story.length ? p.story : [p.description]).forEach(function (t) { storyBox.appendChild(el("p", { text: t })); });
    var results = el("ul", { className: "pv-results", "aria-labelledby": "pv-results-title" });
    (p.results || []).forEach(function (r) {
      results.appendChild(el("li", {}, [el("span", { className: "pv-result-value", text: r.value }), el("span", { className: "pv-result-label", text: r.label })]));
    });
    var resultsBox = results.children.length ? el("div", {}, [el("h2", { className: "pv-results-title", id: "pv-results-title", text: lang==="ar"?"النتائج":"Results" }), results]) : null;
    var gallery = el("div", { className: "pv-gallery" });
    (p.gallery || []).forEach(function (g) {
      gallery.appendChild(el("figure", { className: "reveal-media" }, [
        el("div", { className: "reveal-frame" }, [el("img", { src: g.src, alt: g.alt || "", loading: "lazy", width: "960", height: "600" })]),
        g.caption ? el("figcaption", { text: g.caption }) : null
      ]));
    });
    var links = el("div", { className: "project-links" });
    if (isSafeUrl(p.live)) links.appendChild(link(p.live, "Live site", "project-link", true));
    if (isSafeUrl(p.code)) links.appendChild(link(p.code, "Source code", "project-link", true));
    var next = projectItems[(p._index + 1) % projectItems.length];
    var nextLink = next && next !== p ? el("a", { className: "pv-next", href: "#/work/" + next.slug, "data-cursor": "Next" }, [
      el("span", { className: "pv-next-title", text: next.title }),
      el("span", { className: "pv-next-label", text: "Next project" })
    ]) : null;

    projectView.appendChild(el("div", { className: "container pv" }, [
      back,
      el("header", { className: "pv-head" }, [
        el("h1", { className: "pv-title", id: "pv-title", tabindex: "-1", text: p.title }),
        el("p", { className: "pv-lede", text: p.description }),
        facts
      ]),
      hero,
      el("div", { className: "pv-body" }, [storyBox, resultsBox]),
      gallery.children.length ? gallery : null,
      links.children.length ? links : null,
      nextLink
    ]));
    observeReveals(projectView);
  }

  // Exactly one rendered element may carry the shared transition name at a time.
  function nameSharedImage(slug) {
    list.querySelectorAll("img[data-slug]").forEach(function (img) {
      img.style.viewTransitionName = img.getAttribute("data-slug") === slug ? "project-hero" : "";
    });
  }
  function swapView(update) {
    if (!document.startViewTransition || reduceMotion.matches) { update(); return; }
    document.startViewTransition(update);
  }

  function showRoute(initial) {
    var slug = routeSlug();
    var p = slug ? findProject(slug) : null;
    var fromProject = !projectView.hidden;
    if (p) {
      if (!fromProject) homeScroll = window.scrollY;
      nameSharedImage(p.slug);
      lastSlug = p.slug;
      var open = function () {
        renderProject(p);
        homeView.hidden = true;
        projectView.hidden = false;
        document.title = p.title + " | " + siteTitle;
        root.classList.add("is-project");
        layoutRail();
        window.scrollTo(0, 0);
        var h = document.getElementById("pv-title");
        if (h && !initial) h.focus({ preventScroll: true });
      };
      if (initial) open(); else swapView(open);
      return;
    }
    if (!fromProject) return; // a normal in-page anchor on the home view: the browser scrolls
    var hash = location.hash;
    var target = hash.length > 1 && hash.indexOf("#/") !== 0 ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
    nameSharedImage(lastSlug);
    swapView(function () {
      projectView.hidden = true;
      projectView.textContent = "";
      homeView.hidden = false;
      document.title = siteTitle;
      root.classList.remove("is-project");
      layoutRail();
      
      if (hash === "#projects" || hash === "" || hash === "#/") {
        window.scrollTo(0, homeScroll);
        var card = lastSlug && list.querySelector('a[href="#/work/' + lastSlug + '"]');
        if (card) card.focus({ preventScroll: true });
      } else if (target) {
        target.scrollIntoView();
      }
    });
  }
  window.addEventListener("hashchange", function () { showRoute(false); });
  showRoute(true);
  layoutRail();
  window.addEventListener("load", layoutRail);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(layoutRail);

  /* ---------- 3D scene (three.js, lazy loaded) ----------
     One scene behind the page; each section carries its own object. Only when
     WebGL works, the connection is not saving data and reduced motion is off.
     three.js is an ES module, so it needs http(s); opened from disk the page
     simply stays flat and complete. */
  var sceneHost = document.getElementById("scene-host");
  function webglAvailable() {
    try {
      var c = document.createElement("canvas");
      return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")));
    } catch (e) { return false; }
  }
  function savingData() {
    var conn = navigator.connection;
    return !!(conn && (conn.saveData || /2g/.test(conn.effectiveType || "")));
  }
  /* The WebGL scene is replaced by the CSS ambient layer (stars, grain, glow):
     no GPU cost on phones, and nothing to fall back from. */

  /* ---------- language ---------- */
  var langBtn = document.getElementById("lang-toggle");
  var langLabel = document.getElementById("lang-toggle-label");
  if (langLabel) langLabel.textContent = lang === "ar" ? "EN" : "AR";
  if (langBtn) {
    langBtn.setAttribute("aria-label", lang === "ar" ? "Switch to English" : "التبديل للعربية");
    langBtn.addEventListener("click", function () {
      var next = lang === "ar" ? "en" : "ar";
      try { localStorage.setItem("im-lang", next); } catch (e) {}
      /* drop ?lang= from the address, otherwise it would override the choice */
      var q = window.location.search.replace(/^\?/, "").split("&").filter(function (k) {
        return k && k.indexOf("lang=") !== 0;
      });
      window.location.href = window.location.pathname + (q.length ? "?" + q.join("&") : "") + window.location.hash;
    });
  }

  /* ---------- intro ---------- */
  var intro = document.getElementById("intro");
  if (intro) {
    var seen = false;
    try { seen = sessionStorage.getItem("im-intro") === "1"; } catch (e) {}
    if (reduceMotion.matches || seen || window.location.search.indexOf("nointro") > -1) {
      intro.parentNode.removeChild(intro);
    } else {
      var introName = document.getElementById("intro-name");
      if (introName) introName.textContent = get("person.name") || "";
      document.body.classList.add("intro-on");
      var closeIntro = function () {
        if (intro.classList.contains("is-done")) return;
        intro.classList.add("is-done");
        document.body.classList.remove("intro-on");
        try { sessionStorage.setItem("im-intro", "1"); } catch (e) {}
        setTimeout(function () { if (intro.parentNode) intro.parentNode.removeChild(intro); }, 800);
      };
      if (window.location.search.indexOf("intro") < 0) setTimeout(closeIntro, 1750);
      intro.addEventListener("click", closeIntro);
      intro.addEventListener("touchstart", closeIntro, { passive: true });
      intro.addEventListener("wheel", closeIntro, { passive: true });
      window.addEventListener("keydown", closeIntro, { once: true });
    }
  }

  /* For screenshots and for anyone who lands with animations paused: settle every
     running animation on its end frame instead of leaving content at its start. */
  if (root.classList.contains("static") || window.location.search.indexOf("intro") > -1) {
    if (document.getAnimations) {
      document.getAnimations().forEach(function (a) { try { a.finish(); } catch (e) {} });
    }
  }

  /* ---------- hero stats with counters ---------- */
  var statRow = document.getElementById("stat-row");
  function renderStats() {
    var items = get("stats") || [];
    items.forEach(function (st) {
      var num = el("span", { className: "stat-num", text: "0" });
      var li = el("li", { className: "stat" }, [
        el("span", { className: "stat-line" }, [num, el("span", { className: "stat-unit", text: st.unit || "" })]),
        el("span", { className: "stat-label", text: st.label })
      ]);
      li._target = Number(st.n) || 0;
      li._dec = Number(st.d) || 0;
      li._num = num;
      statRow.appendChild(li);
    });
  }
  function runCounter(li) {
    if (li._done) return;
    li._done = true;
    /* The figure is the real one from the first frame. Counting up through
       11.89 on the way to 29.98 shows a number that is simply wrong for a
       second, and a screenshot taken then is a wrong number on a CV. */
    li._num.textContent = li._target.toFixed(li._dec);
    li.classList.add("is-in");
  }
  renderStats();
  if ("IntersectionObserver" in window && statRow) {
    var statObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { runCounter(e.target); statObs.unobserve(e.target); } });
    }, { threshold: 0.2 });
    Array.prototype.forEach.call(statRow.children, function (li) { statObs.observe(li); });
    /* safety net: the hero numbers must never be left sitting at 0 */
    setTimeout(function () {
      Array.prototype.forEach.call(statRow.children, function (li) { runCounter(li); });
    }, 800);
  } else if (statRow) {
    Array.prototype.forEach.call(statRow.children, function (li) { runCounter(li); });
  }

  /* ---------- tools strip ---------- */
  var toolStrip = document.getElementById("tool-strip");
  if (toolStrip) {
    var tools = (get("tools") || []).slice();
    var doubled = tools.concat(tools);
    doubled.forEach(function (t) { toolStrip.appendChild(el("span", { text: t })); });
    if (reduceMotion.matches) toolStrip.style.animation = "none";
  }


  /* ---------- pointer tilt on cards (fine pointers only) ---------- */
  if (window.matchMedia("(pointer: fine)").matches && !reduceMotion.matches) {
    document.querySelectorAll(".svc-card, .rail-link, .chan").forEach(function (card) {
      card.classList.add("tilt");
      card.addEventListener("pointermove", function (e) {
        var r = card.getBoundingClientRect();
        var dx = (e.clientX - r.left) / r.width - 0.5;
        var dy = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform = "perspective(700px) rotateY(" + (dx * 5).toFixed(2) + "deg) rotateX(" + (-dy * 5).toFixed(2) + "deg) translateY(-3px)";
      });
      card.addEventListener("pointerleave", function () { card.style.transform = ""; });
    });
  }
})();
