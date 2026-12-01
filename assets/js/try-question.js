/* "Try one question free" box on the NHS Band 6 guide.
 * Sends {questionId, answer} to webTryQuestion and shows the AI feedback.
 * GA4 events: try_start, try_submit, try_result, try_error.
 * The app CTA in the result is a /get/ link, so store-click.js counts it. */
(function () {
  var API = "https://us-central1-interviewcoachuk.cloudfunctions.net/webTryQuestion";
  var MIN = 150, MAX = 1500, TIMEOUT_MS = 45000;
  var FALLBACK = "Sorry, we couldn't get feedback just now. Please try again in a minute.";

  var box = document.getElementById("try-q");
  if (!box) return;
  var form = box.querySelector("form");
  var answer = document.getElementById("try-answer");
  var count = document.getElementById("try-count");
  var btn = document.getElementById("try-submit");
  var status = document.getElementById("try-status");
  var result = document.getElementById("try-result");
  var busy = false, started = false;

  function track(name, params) {
    try { if (typeof window.gtag === "function") window.gtag("event", name, params || {}); } catch (e) {}
  }

  function fmt(n) { return n.toLocaleString("en-GB"); }

  function chosen() {
    var r = form.querySelector('input[name="try-question"]:checked');
    return r ? r.value : "";
  }

  function update() {
    var n = answer.value.length;
    var ok = answer.value.trim().length >= MIN && n <= MAX;
    count.textContent = fmt(n) + " / " + fmt(MAX) + (n < MIN ? " (" + MIN + " minimum)" : "");
    count.classList.toggle("try-ok", ok);
    btn.disabled = busy || !ok || !chosen();
  }

  function showStatus(kind, text) {
    status.className = "try-status" + (kind ? " try-" + kind : "");
    status.textContent = text || "";
    status.hidden = !text;
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = String(text);
    return e;
  }

  function render(data) {
    result.textContent = "";
    result.appendChild(el("p", "try-verdict", data.verdict));
    var list = el("ul", "try-criteria");
    (data.criteria || []).slice(0, 4).forEach(function (c) {
      var rating = Math.max(1, Math.min(4, Math.round(Number(c.rating) || 1)));
      var li = el("li");
      var head = el("div", "try-crit-head");
      var name = c.label || c.aspect || "";
      head.appendChild(el("span", "try-crit-name", name));
      head.appendChild(el("span", "try-crit-label", rating + "/4"));
      var bar = el("div", "try-bar");
      bar.setAttribute("role", "img");
      bar.setAttribute("aria-label", name + ": " + rating + " out of 4");
      var fill = el("span", "try-fill try-r" + rating);
      fill.style.width = (rating * 25) + "%";
      bar.appendChild(fill);
      li.appendChild(head);
      li.appendChild(bar);
      list.appendChild(li);
    });
    result.appendChild(list);
    if (data.keyFix) {
      var fix = el("div", "try-fix");
      fix.appendChild(el("strong", null, "Key fix"));
      fix.appendChild(el("p", null, data.keyFix));
      result.appendChild(fix);
    }
    var cta = el("a", "try-cta", "Practise all 315 questions in the app");
    cta.href = "/get/?ct=b6-try";
    result.appendChild(cta);
    result.hidden = false;
  }

  function fail(code, message) {
    result.hidden = true;
    showStatus("error", message || FALLBACK);
    track("try_error", { error_code: String(code || "UNKNOWN").slice(0, 100) });
  }

  answer.addEventListener("input", function () {
    if (!started) { started = true; track("try_start"); }
    update();
  });
  form.addEventListener("change", update);

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (busy || btn.disabled) return;
    var questionId = chosen();
    var text = answer.value.trim().slice(0, MAX);
    busy = true;
    update();
    btn.textContent = "Getting feedback…";
    box.setAttribute("aria-busy", "true");
    result.hidden = true;
    showStatus("loading", "Our AI coach is reading your answer. This usually takes 10 to 20 seconds.");
    track("try_submit", { question_id: questionId });

    var ctrl = typeof AbortController === "function" ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, TIMEOUT_MS) : null;

    fetch(API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId: questionId, answer: text }),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (res) {
      return res.json().catch(function () { return null; }).then(function (data) {
        if (data && data.error) return fail(data.error, data.message);
        if (!res.ok || !data || !data.verdict || !Array.isArray(data.criteria)) {
          return fail(res.ok ? "BAD_RESPONSE" : "HTTP_" + res.status);
        }
        showStatus("", "");
        render(data);
        track("try_result", { verdict: String(data.verdict).slice(0, 100), question_id: questionId });
        if (result.scrollIntoView) result.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
    }).catch(function (err) {
      fail(err && err.name === "AbortError" ? "TIMEOUT" : "NETWORK");
    }).then(function () {
      if (timer) clearTimeout(timer);
      busy = false;
      btn.textContent = "Get feedback";
      box.removeAttribute("aria-busy");
      update();
    });
  });

  update();
})();
