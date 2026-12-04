(function () {
  var dlg = document.getElementById("thesis-modal");
  if (!dlg || !window.THESES) return;
  var $ = function (id) { return document.getElementById(id); };
  var copyBtn = $("m-copy");

  function open(id, push) {
    var t = window.THESES[id];
    if (!t) return;
    $("m-section").textContent = t.section;
    $("m-authors").textContent = t.authors;
    $("m-aff").textContent = t.affiliation || "";
    $("m-title").textContent = t.title;
    $("m-orig").hidden = !t.origTitle;
    $("m-orig-text").textContent = t.origTitle || "";
    $("m-lang").textContent = window.I18N.langs[t.textLang] || t.textLang;
    $("m-bib").textContent = t.bib;
    $("m-pdf").href = t.pdf;
    var certs = t.certs || [], ul = $("m-certs-list");
    ul.textContent = "";
    certs.forEach(function (c) {
      var li = document.createElement("li"), a = document.createElement("a"), v = document.createElement("a");
      a.href = c.pdf; a.target = "_blank"; a.rel = "noopener"; a.textContent = c.name;
      v.href = c.page; v.className = "m-cert-verify"; v.textContent = "✓";
      v.title = document.documentElement.lang === "en" ? "Verify" : "Перевірка";
      li.appendChild(a); li.appendChild(document.createTextNode(" ")); li.appendChild(v); ul.appendChild(li);
    });
    $("m-certs").hidden = !certs.length;
    copyBtn.textContent = window.I18N.copy;
    if (push && location.hash !== "#t" + id) history.replaceState(null, "", "#t" + id);
    if (!dlg.open) dlg.showModal();
  }

  document.addEventListener("click", function (e) {
    var b = e.target.closest(".toc-item");
    if (b) open(b.getAttribute("data-id"), true);
  });

  dlg.addEventListener("click", function (e) {
    if (e.target === dlg) dlg.close();
  });
  dlg.addEventListener("close", function () {
    if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  });

  copyBtn.addEventListener("click", function () {
    var text = $("m-bib").textContent;
    var done = function () {
      copyBtn.textContent = window.I18N.copied;
      setTimeout(function () { copyBtn.textContent = window.I18N.copy; }, 1800);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallback(text); done(); });
    } else { fallback(text); done(); }
  });

  function fallback(text) {
    var ta = document.createElement("textarea");
    ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); } catch (e) {}
    document.body.removeChild(ta);
  }

  function fromHash() {
    var m = /^#t(.+)$/.exec(location.hash);
    if (m) open(decodeURIComponent(m[1]), false);
  }
  window.addEventListener("hashchange", fromHash);
  fromHash();
})();
