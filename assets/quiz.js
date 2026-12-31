// Quiz tools and code colouring. You do not need to edit this file to add questions.
(function () {
  "use strict";
  var cfg = window.BLOG_CONFIG || {};

  // ---------- small helpers ----------
  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === "text") e.textContent = attrs[k];
      else if (k === "html") e.innerHTML = attrs[k];
      else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), attrs[k]);
      else e.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  }
  function load(key) { try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } }
  function save(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { /* private mode */ } }

  // ---------- Python colouring (IDLE colours) ----------
  var KW = /^(False|None|True|and|as|break|continue|def|del|elif|else|except|finally|for|from|global|if|import|in|is|not|or|pass|return|try|while|with)$/;
  var BI = /^(print|input|int|float|str|list|tuple|dict|len|range|type|open|sum|min|max|sorted|id|ZeroDivisionError|ValueError|IndexError|KeyError|TypeError|NameError|EOFError|FileNotFoundError)$/;
  function esc(s) { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  function paint(src) {
    var re = /(#[^\n]*)|("""[\s\S]*?"""|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|([A-Za-z_]\w*)|([\s\S])/g;
    var out = "", prev = "", m;
    while ((m = re.exec(src))) {
      if (m[1]) out += '<span class="c">' + esc(m[1]) + "</span>";
      else if (m[2]) out += '<span class="s">' + esc(m[2]) + "</span>";
      else if (m[3]) {
        var c = prev === "def" ? "f" : KW.test(m[3]) ? "k" : BI.test(m[3]) ? "b" : "";
        out += c ? '<span class="' + c + '">' + m[3] + "</span>" : m[3];
        prev = m[3];
      } else out += esc(m[4]);
    }
    return out;
  }
  document.querySelectorAll("pre code.py").forEach(function (c) { c.innerHTML = paint(c.textContent); });

  // ---------- home page ----------
  var cd = document.getElementById("countdown");
  if (cd && cfg.EXAM_DATE) {
    var p = cfg.EXAM_DATE.split("-"), now = new Date();
    var days = Math.round((Date.UTC(p[0], p[1] - 1, p[2]) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
    if (days > 0) cd.textContent = days + (days === 1 ? " day" : " days") + " to the Computer Science board exam";
    else if (days === 0) cd.textContent = "The board exam is today. All the best!";
  }
  document.querySelectorAll("[data-best]").forEach(function (b) {
    var r = load("best:" + b.getAttribute("data-best"));
    if (r) b.textContent = "Your best score: " + r.score + " / " + r.total;
  });

  // ---------- quiz ----------
  var root = document.getElementById("quiz"), quiz = window.QUIZ;
  if (!root || !quiz) return;
  var KIND = { mcq: "Multiple choice", output: "Predict the output", error: "Find the error" };
  var total = quiz.questions.length;
  var state, first, filter = "all", sent;

  // Spacing after commas and at line ends is forgiven; line breaks and quotes are not.
  function clean(s) {
    return s.replace(/\r/g, "").split("\n").map(function (l) {
      return l.replace(/\s*,\s*/g, ",").replace(/\s+/g, " ").trim();
    }).join("\n").replace(/^\n+|\n+$/g, "");
  }

  function count(o) { return Object.keys(o).filter(function (k) { return o[k]; }).length; }

  function card(q, i) {
    var box = el("section", { "class": "q", "data-type": q.type, "aria-labelledby": "h-" + q.id });
    box.appendChild(el("p", { "class": "kind", text: KIND[q.type] }));
    box.appendChild(el("h3", { id: "h-" + q.id, text: (i + 1) + ". " + q.question }));
    var fb = el("div", { "class": "fb", "aria-live": "polite" });
    var get, lock, check;

    if (q.type !== "error" && q.code) box.appendChild(el("pre", {}, [el("code", { html: paint(q.code) })]));

    if (q.type === "mcq") {
      var opts = q.options.map(function (o, n) {
        return el("label", { "class": "opt" }, [
          el("input", { type: "radio", name: q.id, value: n, onchange: function () { check.disabled = false; } }),
          el("span", { text: o })]);
      });
      box.appendChild(el("div", { role: "radiogroup", "aria-labelledby": "h-" + q.id }, opts));
      get = function () { return +box.querySelector("input:checked").value; };
      lock = function (v) {
        opts.forEach(function (o, n) {
          o.querySelector("input").disabled = true;
          if (n === q.answer) o.classList.add("key"); else if (n === v) o.classList.add("miss");
        });
      };
    } else if (q.type === "output") {
      box.appendChild(el("label", { "class": "txt", "for": "t-" + q.id, text: "Type the exact output" }));
      var ta = el("textarea", { id: "t-" + q.id, rows: 3, spellcheck: "false", autocapitalize: "off", autocomplete: "off",
        oninput: function () { check.disabled = !ta.value.trim(); } });
      box.appendChild(ta);
      get = function () { return ta.value; };
      lock = function () { ta.disabled = true; };
    } else {
      var picked = 0, btns = q.code.split("\n").map(function (l, n) {
        return el("button", { type: "button", "aria-pressed": "false", onclick: function () {
          picked = n + 1;
          btns.forEach(function (b, m) { b.setAttribute("aria-pressed", String(m === n)); });
          check.disabled = false;
        } }, [el("span", { "class": "n", text: n + 1 }), el("span", { html: paint(l) })]);
      });
      box.appendChild(el("p", { "class": "meta", text: "Click the line that must be corrected." }));
      box.appendChild(el("div", { "class": "lines" }, [el("div", { "class": "in" }, btns)]));
      get = function () { return picked; };
      lock = function (v) {
        btns.forEach(function (b, n) {
          b.disabled = true;
          if (n + 1 === q.answer) b.classList.add("key"); else if (n + 1 === v) b.classList.add("miss");
        });
      };
    }

    check = el("button", { type: "button", "class": "main", text: "Check answer", onclick: function () {
      var v = get();
      var ok = q.type === "output" ? clean(v) === clean(q.answer) : v === q.answer;
      lock(v);
      check.hidden = true;
      box.classList.add(ok ? "right" : "wrong");
      fb.appendChild(el("p", { "class": "v", text: ok ? "Correct" : "Not quite" }));
      if (q.type === "output" && !ok) fb.appendChild(el("pre", { "class": "out", text: q.answer }));
      if (q.type === "error") fb.appendChild(el("pre", {}, [el("code", { html: paint(q.fix) })]));
      fb.appendChild(el("p", { text: q.why }));
      state[q.id] = ok;
      if (!(q.id in first)) first[q.id] = ok;
      update();
    } });
    check.disabled = true;
    box.appendChild(check);
    box.appendChild(fb);
    return box;
  }

  var filters = el("div", { "class": "filters", role: "group", "aria-label": "Show question type" });
  [["all", "All " + total]].concat(Object.keys(KIND).map(function (k) { return [k, KIND[k]]; })).forEach(function (f) {
    filters.appendChild(el("button", { type: "button", "data-f": f[0], "aria-pressed": String(f[0] === "all"), text: f[1], onclick: function () {
      filter = f[0];
      filters.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-f") === filter)); });
      show();
    } }));
  });
  var list = el("div", {}), result = el("div", { "class": "result", tabindex: "-1" }), bar = el("div", { "class": "bar", role: "status" });
  [filters, list, result, bar].forEach(function (n) { root.appendChild(n); });

  function show() {
    list.querySelectorAll(".q").forEach(function (c) { c.hidden = filter !== "all" && c.getAttribute("data-type") !== filter; });
  }

  function update() {
    var done = Object.keys(state).length;
    bar.textContent = done + " of " + total + " answered, " + count(state) + " correct";
    if (done === total) finish(); else result.hidden = true;
  }

  function finish() {
    var score = count(first), now = count(state);
    var best = load("best:" + quiz.id);
    if (!best || best.score < score) save("best:" + quiz.id, { score: score, total: total });
    var missed = quiz.questions.filter(function (q) { return !state[q.id]; });
    result.textContent = "";
    result.appendChild(el("h3", { text: "First-attempt score: " + score + " / " + total }));
    result.appendChild(el("p", { text: missed.length
      ? "Read the explanations for the " + missed.length + " you missed, then try " + (missed.length === 1 ? "it" : "them") + " again."
      : now > score ? "You have now corrected every question you missed." : "Full marks on the first attempt." }));
    result.appendChild(el("div", { "class": "row" }, [
      missed.length ? el("button", { type: "button", "class": "main", text: "Retry the ones I missed", onclick: function () { retry(missed); } }) : null,
      el("button", { type: "button", text: "Start again", onclick: function () { start(); root.scrollIntoView(); } })]));
    if (cfg.SCORE_URL) result.appendChild(sendForm(score));
    result.hidden = false;
    result.focus({ preventScroll: true });
    result.scrollIntoView({ block: "nearest" });
  }

  function sendForm(score) {
    var msg = el("p", { role: "status" });
    if (sent) { msg.textContent = "Your score has been sent to your teacher."; return el("div", { "class": "send" }, [msg]); }
    var me = load("student") || {};
    var sec = el("select", { required: "" }, [el("option", { value: "", text: "Choose" })].concat((cfg.SECTIONS || []).map(function (s) { return el("option", { value: s, text: s }); })));
    sec.value = me.section || ""; if (sec.selectedIndex < 0) sec.value = "";
    var roll = el("input", { type: "number", min: 1, max: 999, required: "", inputmode: "numeric" });
    roll.value = me.roll || "";
    var btn = el("button", { "class": "main", text: "Send my score" });
    var form = el("form", { "class": "send", onsubmit: function (ev) {
      ev.preventDefault();
      btn.disabled = true; msg.textContent = "Sending...";
      save("student", { section: sec.value, roll: roll.value });
      // text/plain keeps this a simple request, which Apps Script needs.
      fetch(cfg.SCORE_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({
        section: sec.value, roll: +roll.value, quiz: quiz.id, score: score, total: total,
        missed: quiz.questions.filter(function (q) { return !first[q.id]; }).map(function (q) { return q.id; })
      }) }).then(function (r) { return r.json(); }).then(function (r) {
        if (!r.ok) throw new Error();
        sent = true; form.querySelector(".row").hidden = true;
        msg.textContent = "Your score has been sent to your teacher.";
      }).catch(function () {
        btn.disabled = false;
        msg.textContent = "The score could not be sent. Check your internet connection and try again.";
      });
    } }, [
      el("p", { text: "Send your first-attempt score to your teacher (optional)." }),
      el("div", { "class": "row" }, [
        el("label", { text: "Section" }, [sec]), el("label", { text: "Roll number" }, [roll]), btn]),
      msg]);
    return form;
  }

  function retry(missed) {
    missed.forEach(function (q) {
      delete state[q.id];
      var i = quiz.questions.indexOf(q);
      list.replaceChild(card(q, i), list.children[i]);
    });
    filters.querySelector("button").click();
    update();
    list.children[quiz.questions.indexOf(missed[0])].scrollIntoView();
  }

  function start() {
    state = {}; first = {}; sent = false;
    list.textContent = "";
    quiz.questions.forEach(function (q, i) { list.appendChild(card(q, i)); });
    show(); update();
  }
  start();
})();
