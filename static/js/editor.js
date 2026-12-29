/* Photo editor: one small upload returns all three strengths, so switching is instant. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var form = $("uploadForm"), input = $("fileInput");
  if (!form || !input) return;

  var MAX_PREVIEW = 640;
  var previews = null;   // { mild, standard, strong } as data URLs
  var request = null;    // the preview in flight; a newer photo cancels it
  var beforeUrl = null;

  function strength() { return form.querySelector('input[name="strength"]:checked').value; }

  function showStrength() {
    if (!previews) return;
    var after = $("afterImg");
    after.src = previews[strength()];
    if (after.animate && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      after.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 260, easing: "ease-out" });
    }
  }

  /* Shrink in the browser. Formats it cannot decode (TIFF) go up as they are. */
  function shrink(file) {
    if (!window.createImageBitmap) return Promise.resolve(file);
    return createImageBitmap(file, { imageOrientation: "from-image" }).then(function (bmp) {
      var k = Math.min(1, MAX_PREVIEW / Math.max(bmp.width, bmp.height));
      var c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(bmp.width * k));
      c.height = Math.max(1, Math.round(bmp.height * k));
      c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
      return new Promise(function (done) {
        c.toBlob(function (b) { done(b || file); }, "image/jpeg", 0.88);
      });
    }).catch(function () { return file; });
  }

  function loadPreviews(file) {
    if (request) request.abort();
    var mine = request = new AbortController();
    var timer = setTimeout(function () { mine.abort("timeout"); }, 45000);
    previews = null;
    form.classList.add("is-loading");
    $("retryBtn").hidden = true;
    $("status").textContent = "Restoring colour\u2026";
    shrink(file).then(function (small) {
      var data = new FormData();
      data.append("file", small, "preview.jpg");
      data.append("strength", "all");
      return fetch("/api/preview", { method: "POST", body: data, signal: mine.signal });
    }).then(function (r) {
      if (!r.ok) throw new Error("preview failed");
      return r.json();
    }).then(function (data) {
      if (mine !== request) return;
      previews = {};
      Object.keys(data.previews).forEach(function (k) {
        previews[k] = "data:image/jpeg;base64," + data.previews[k];
        form.querySelector('[data-thumb="' + k + '"]').src = previews[k];
      });
      form.classList.add("has-previews");
      showStrength();
      $("canvas").dispatchEvent(new Event("compare:intro"));
      $("status").textContent = "Quick preview. The full photo is processed when you enhance it.";
    }).catch(function () {
      if (mine !== request) return;
      $("status").textContent = "The preview didn\u2019t load. Your photo is still here, so you can enhance it now or try the preview again.";
      $("retryBtn").hidden = false;
    }).finally(function () {
      clearTimeout(timer);
      if (mine === request) form.classList.remove("is-loading");
    });
  }

  function open(file) {
    if (beforeUrl) URL.revokeObjectURL(beforeUrl);
    beforeUrl = URL.createObjectURL(file);
    var before = $("beforeImg");
    before.onload = function () {
      if (before.naturalWidth) {
        $("canvas").style.setProperty("--ratio", before.naturalWidth / before.naturalHeight);
      }
    };
    before.src = $("afterImg").src = beforeUrl;
    form.querySelectorAll("[data-thumb]").forEach(function (img) { img.removeAttribute("src"); });
    form.classList.remove("has-previews");
    $("fileName").textContent = file.name + ", " + (file.size < 1048576
      ? Math.ceil(file.size / 1024) + " KB"
      : (file.size / 1048576).toFixed(1) + " MB");
    $("pickPanel").hidden = true;
    $("editPanel").hidden = false;
    loadPreviews(file);
  }

  function give(file) {
    var box = new DataTransfer();
    box.items.add(file);
    input.files = box.files;
    open(file);
  }

  input.addEventListener("change", function () { if (input.files.length) open(input.files[0]); });
  form.querySelectorAll('input[name="strength"]').forEach(function (r) { r.addEventListener("change", showStrength); });
  $("retryBtn").addEventListener("click", function () { loadPreviews(input.files[0]); });
  $("resetBtn").addEventListener("click", function () { input.value = ""; input.click(); });

  form.querySelectorAll("[data-sample]").forEach(function (b) {
    b.addEventListener("click", function () {
      fetch(b.dataset.sample).then(function (r) { return r.blob(); }).then(function (blob) {
        give(new File([blob], b.dataset.sample.split("/").pop(), { type: "image/jpeg" }));
      });
    });
  });

  document.addEventListener("dragover", function (e) { e.preventDefault(); form.classList.add("is-dropping"); });
  document.addEventListener("dragleave", function (e) { if (!e.relatedTarget) form.classList.remove("is-dropping"); });
  document.addEventListener("drop", function (e) {
    e.preventDefault();
    form.classList.remove("is-dropping");
    var file = e.dataTransfer.files[0];
    if (file && file.type.indexOf("image/") === 0) give(file);
  });

  form.addEventListener("submit", function () { $("processingOverlay").classList.add("active"); });
  window.addEventListener("pageshow", function () { $("processingOverlay").classList.remove("active"); });
})();
