(function () {
  "use strict";
  var LS_KEY = "labelbatch-v1";
  var PRESETS = {
    avery5160: { pageSize: "Letter", cols: 3, rows: 10, labelW: 63.5, labelH: 25.4, gapX: 3, gapY: 2, marginTop: 3.7, marginLeft: 9.7 },
    avery5163: { pageSize: "Letter", cols: 2, rows: 5, labelW: 101.6, labelH: 50.8, gapX: 4, gapY: 3, marginTop: 6.7, marginLeft: 4.3 },
    "a4-21": { pageSize: "A4", cols: 3, rows: 7, labelW: 64, labelH: 38, gapX: 4, gapY: 4, marginTop: 3.5, marginLeft: 5 }
  };
  var defaultSettings = {
    defaultType: "code128", preset: "avery5160", pageSize: "Letter",
    cols: 3, rows: 10, labelW: 63.5, labelH: 25.4, gapX: 3, gapY: 2,
    marginTop: 3.7, marginLeft: 9.7, skip: 0,
    showValue: true, showTitle: true, showGuides: true
  };
  var sampleItems = [
    { id: "sample-ean", value: "590123412345", title: "Sample Widget", sub: "SKU-001", qty: 2, type: "ean13" },
    { id: "sample-upc", value: "03600029145", title: "Sample Gadget", sub: "UPC demo", qty: 1, type: "upc" },
    { id: "sample-c128", value: "BATCH-2026-001", title: "Batch crate A", sub: "Code128 demo", qty: 2, type: "code128" },
    { id: "sample-qr", value: "https://example.com/product/123", title: "QR demo", sub: "Scan me", qty: 1, type: "qr" }
  ];
  function $(id) { return document.getElementById(id); }
  function uid() { return "i" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function clampNum(v, min, max, dflt) { var n = parseFloat(v); if (!isFinite(n)) n = dflt; return Math.min(max, Math.max(min, n)); }
  function clampInt(v, min, max, dflt) { return Math.round(clampNum(v, min, max, dflt)); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]; }); }
  function normType(raw, fallback) {
    var t = String(raw || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    if (t === "code128" || t === "c128") return "code128";
    if (t === "qr" || t === "qrcode") return "qr";
    if (t === "ean13" || t === "ean") return "ean13";
    if (t === "upc" || t === "upca") return "upc";
    return fallback || "";
  }
  function typeLabel(t) { return ({ code128: "Code128", qr: "QR", ean13: "EAN-13", upc: "UPC-A" })[t] || t; }
  function gs1CheckDigit(digits, firstWeight) {
    var sum = 0, w = firstWeight;
    for (var i = 0; i < digits.length; i++) { sum += parseInt(digits.charAt(i), 10) * w; w = (w === 1 ? 3 : 1); }
    return String((10 - (sum % 10)) % 10);
  }
  function normalizeValue(raw, type) {
    var value = String(raw == null ? "" : raw).trim();
    if (!value) return { ok: false, error: "Value is empty", type: type, value: value };
    if (type === "ean13") {
      var d = value.replace(/\D/g, "");
      if (d.length === 12) return { ok: true, value: d + gs1CheckDigit(d, 1), type: type };
      if (d.length === 13) {
        return gs1CheckDigit(d.slice(0, 12), 1) === d.charAt(12)
          ? { ok: true, value: d, type: type }
          : { ok: false, error: "EAN-13 check digit mismatch", type: type, value: d };
      }
      return { ok: false, error: "EAN-13 needs 12 or 13 digits", type: type, value: d };
    }
    if (type === "upc") {
      var u = value.replace(/\D/g, "");
      if (u.length === 11) return { ok: true, value: u + gs1CheckDigit(u, 3), type: type };
      if (u.length === 12) {
        return gs1CheckDigit(u.slice(0, 11), 3) === u.charAt(11)
          ? { ok: true, value: u, type: type }
          : { ok: false, error: "UPC-A check digit mismatch", type: type, value: u };
      }
      return { ok: false, error: "UPC-A needs 11 or 12 digits", type: type, value: u };
    }
    if (type === "code128") {
      if (/[^\x20-\x7E]/.test(value)) return { ok: false, error: "Code128 here needs printable ASCII", type: type, value: value };
      return { ok: true, value: value, type: type };
    }
    if (type === "qr") {
      if (value.length > 2000) return { ok: false, error: "QR value is too long", type: type, value: value };
      return { ok: true, value: value, type: type };
    }
    return { ok: false, error: "Unknown barcode type", type: type, value: value };
  }
  function validateItem(item) {
    var t = normType(item.type, "") || state.settings.defaultType || "code128";
    return normalizeValue(item.value, t);
  }
  function sanitizeItem(raw) {
    return {
      id: String(raw.id || uid()),
      value: String(raw.value == null ? "" : raw.value),
      title: String(raw.title || ""),
      sub: String(raw.sub || ""),
      qty: clampInt(raw.qty, 1, 1000, 1),
      type: normType(raw.type, "")
    };
  }
  function sanitizeSettings(raw) {
    var s = Object.assign({}, defaultSettings, raw || {});
    s.defaultType = normType(s.defaultType, "code128") || "code128";
    if (!PRESETS[s.preset]) s.preset = "custom";
    s.pageSize = s.pageSize === "A4" ? "A4" : "Letter";
    s.cols = clampInt(s.cols, 1, 12, 3); s.rows = clampInt(s.rows, 1, 20, 10);
    s.labelW = clampNum(s.labelW, 10, 200, 63.5); s.labelH = clampNum(s.labelH, 8, 200, 25.4);
    s.gapX = clampNum(s.gapX, 0, 30, 3); s.gapY = clampNum(s.gapY, 0, 30, 2);
    s.marginTop = clampNum(s.marginTop, 0, 50, 3.7); s.marginLeft = clampNum(s.marginLeft, 0, 50, 9.7);
    s.skip = clampInt(s.skip, 0, 500, 0);
    s.showValue = !!s.showValue; s.showTitle = !!s.showTitle; s.showGuides = !!s.showGuides;
    return s;
  }
  var state;
  function loadState() {
    try {
      var raw = localStorage.getItem(LS_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.items)) {
          return { items: parsed.items.map(sanitizeItem), settings: sanitizeSettings(parsed.settings), fresh: false };
        }
      }
    } catch (e) { /* fall through to sample */ }
    return { items: sampleItems.map(sanitizeItem), settings: sanitizeSettings(defaultSettings), fresh: true };
  }
  function saveState() {
    try { localStorage.setItem(LS_KEY, JSON.stringify({ items: state.items, settings: state.settings })); } catch (e) { /* storage unavailable */ }
  }
  function setStatus(msg, isBad) {
    var el = $("statusMsg");
    el.textContent = msg || "";
    el.className = "status" + (isBad ? " bad" : "");
  }
  function readTextFile(file, cb) {
    var reader = new FileReader();
    reader.onload = function () { cb(String(reader.result || "")); };
    reader.onerror = function () { setStatus("Could not read that file.", true); };
    reader.readAsText(file);
  }
  function parseCsvRows(text) {
    var src = String(text || "").replace(/^\uFEFF/, "");
    var firstLine = src.split(/\r?\n/)[0] || "";
    var candidates = [",", ";", "\t"];
    var delim = ",", best = -1;
    candidates.forEach(function (d) { var c = firstLine.split(d).length - 1; if (c > best) { best = c; delim = d; } });
    var rows = [], row = [], field = "", inQ = false, i, ch;
    function endField() { row.push(field); field = ""; }
    function endRow() { endField(); rows.push(row); row = []; }
    for (i = 0; i < src.length; i++) {
      ch = src.charAt(i);
      if (inQ) {
        if (ch === '"') {
          if (src.charAt(i + 1) === '"') { field += '"'; i++; }
          else inQ = false;
        } else field += ch;
      } else if (ch === '"') inQ = true;
      else if (ch === delim) endField();
      else if (ch === "\r") { /* skip, handled by \n */ }
      else if (ch === "\n") endRow();
      else field += ch;
    }
    if (field.length || row.length) endRow();
    return rows.filter(function (r) { return r.some(function (c) { return String(c).trim() !== ""; }); });
  }
  function headerKey(s) { return String(s || "").toLowerCase().replace(/[^a-z0-9]/g, ""); }
  function itemsFromCsv(text) {
    var rows = parseCsvRows(text);
    if (!rows.length) return [];
    var head = rows[0].map(headerKey);
    var synonyms = {
      value: ["value", "code", "barcode", "sku", "productcode", "itemcode", "gtin", "ean", "upc", "number"],
      title: ["title", "label", "name", "product", "productname", "itemname", "item", "description", "desc"],
      sub: ["sub", "subtitle", "price", "smallline", "detail", "details", "note"],
      qty: ["qty", "quantity", "copies", "count"],
      type: ["type", "symbology", "format", "barcodetype"]
    };
    var col = {};
    Object.keys(synonyms).forEach(function (key) {
      for (var i = 0; i < head.length; i++) {
        if (synonyms[key].indexOf(head[i]) >= 0 && col[key] == null) { col[key] = i; break; }
      }
    });
    var out = [], start = 0;
    if (col.value != null) {
      start = 1;
      rows.slice(1).forEach(function (r) {
        var v = String(r[col.value] || "").trim();
        if (!v) return;
        out.push(sanitizeItem({
          value: v,
          title: col.title != null ? r[col.title] : "",
          sub: col.sub != null ? r[col.sub] : "",
          qty: col.qty != null ? r[col.qty] : 1,
          type: col.type != null ? normType(r[col.type], "") : ""
        }));
      });
    } else {
      rows.forEach(function (r) {
        var v = String(r[0] || "").trim();
        if (!v) return;
        out.push(sanitizeItem({ value: v, title: r[1] || "", sub: "", qty: r[2] || 1, type: r[3] || "" }));
      });
    }
    return out;
  }
  function itemsFromList(text) {
    var out = [];
    String(text || "").split(/\r?\n/).forEach(function (line) {
      var s = line.trim();
      if (!s || s.charAt(0) === "#") return;
      var delim = s.indexOf("\t") >= 0 ? "\t" : (s.indexOf("|") >= 0 ? "|" : (s.indexOf(";") >= 0 ? ";" : ","));
      var parts = s.split(delim).map(function (p) { return p.trim(); });
      var value = parts[0] || "";
      if (!value) return;
      var title = parts[1] || "", sub = "", qty = 1, type = "";
      if (parts.length >= 4) { sub = parts[2] || ""; qty = parts[3] || 1; type = parts[4] || ""; }
      else if (parts.length === 3) { qty = parts[2] || 1; }
      out.push(sanitizeItem({ value: value, title: title, sub: sub, qty: qty, type: type }));
    });
    return out;
  }
  function downloadText(filename, text, mime) {
    var blob = new Blob([text], { type: mime || "application/octet-stream" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 500);
  }
  function expandedValidItems() {
    var out = [], invalid = 0;
    state.items.forEach(function (item) {
      var v = validateItem(item);
      if (!v.ok) { invalid++; return; }
      for (var i = 0; i < item.qty; i++) out.push({ item: item, checked: v });
    });
    return { expanded: out, invalid: invalid };
  }
  var settingIds = {
    defaultType: "defaultType", preset: "presetSelect", pageSize: "pageSize",
    cols: "colsInput", rows: "rowsInput", labelW: "labelWInput", labelH: "labelHInput",
    gapX: "gapXInput", gapY: "gapYInput", marginTop: "marginTopInput", marginLeft: "marginLeftInput",
    skip: "skipInput", showValue: "showValueInput", showTitle: "showTitleInput", showGuides: "showGuidesInput"
  };
  function applySettingsToInputs() {
    var s = state.settings;
    $("defaultType").value = s.defaultType;
    $("presetSelect").value = s.preset;
    $("pageSize").value = s.pageSize;
    $("colsInput").value = s.cols; $("rowsInput").value = s.rows;
    $("labelWInput").value = s.labelW; $("labelHInput").value = s.labelH;
    $("gapXInput").value = s.gapX; $("gapYInput").value = s.gapY;
    $("marginTopInput").value = s.marginTop; $("marginLeftInput").value = s.marginLeft;
    $("skipInput").value = s.skip;
    $("showValueInput").checked = s.showValue;
    $("showTitleInput").checked = s.showTitle;
    $("showGuidesInput").checked = s.showGuides;
    $("pageStyle").textContent = "@page { size: " + s.pageSize + "; margin: 0; }";
  }
  function readSettingsFromInputs(markCustom) {
    var s = state.settings;
    s.defaultType = normType($("defaultType").value, "code128") || "code128";
    s.pageSize = $("pageSize").value === "A4" ? "A4" : "Letter";
    s.cols = clampInt($("colsInput").value, 1, 12, 3);
    s.rows = clampInt($("rowsInput").value, 1, 20, 10);
    s.labelW = clampNum($("labelWInput").value, 10, 200, 63.5);
    s.labelH = clampNum($("labelHInput").value, 8, 200, 25.4);
    s.gapX = clampNum($("gapXInput").value, 0, 30, 3);
    s.gapY = clampNum($("gapYInput").value, 0, 30, 2);
    s.marginTop = clampNum($("marginTopInput").value, 0, 50, 3.7);
    s.marginLeft = clampNum($("marginLeftInput").value, 0, 50, 9.7);
    s.skip = clampInt($("skipInput").value, 0, 500, 0);
    s.showValue = $("showValueInput").checked;
    s.showTitle = $("showTitleInput").checked;
    s.showGuides = $("showGuidesInput").checked;
    if (markCustom && s.preset !== "custom") { s.preset = "custom"; $("presetSelect").value = "custom"; }
    $("pageStyle").textContent = "@page { size: " + s.pageSize + "; margin: 0; }";
    state.settings = sanitizeSettings(s);
  }
  function applyPreset(name) {
    var p = PRESETS[name];
    if (!p) return;
    Object.assign(state.settings, p);
    state.settings.preset = name;
    applySettingsToInputs();
  }
  function barcodeElement(checked) {
    var host = document.createElement("div");
    host.className = "barcode-box" + (checked.type === "qr" ? " qr" : "");
    host.setAttribute("data-barcode-type", checked.type);
    host.setAttribute("data-barcode-value", checked.value);
    try {
      if (checked.type === "qr") {
        if (!window.qrcode) throw new Error("QR library unavailable");
        var qr = window.qrcode(0, "M");
        qr.addData(checked.value);
        qr.make();
        host.innerHTML = qr.createSvgTag({ cellSize: 3, margin: 0, scalable: true });
      } else {
        if (!window.JsBarcode) throw new Error("Barcode library unavailable");
        var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        var fmt = checked.type === "ean13" ? "EAN13" : (checked.type === "upc" ? "UPC" : "CODE128");
        window.JsBarcode(svg, checked.value, {
          format: fmt, width: 2, height: 42, displayValue: false,
          margin: 0, background: "transparent", lineColor: "#000000"
        });
        host.appendChild(svg);
      }
    } catch (e) {
      host.innerHTML = '<span class="label-error">' + esc(e.message || "Could not generate barcode") + "</span>";
    }
    return host;
  }
  function typeOptions(selected) {
    var opts = [["", "Default"], ["code128", "Code128"], ["qr", "QR"], ["ean13", "EAN-13"], ["upc", "UPC-A"]];
    return opts.map(function (o) {
      return '<option value="' + o[0] + '"' + (o[0] === selected ? " selected" : "") + ">" + o[1] + "</option>";
    }).join("");
  }
  function renderItems() {
    var body = $("itemsBody");
    body.innerHTML = "";
    var invalid = 0;
    state.items.forEach(function (item) {
      var v = validateItem(item);
      if (!v.ok) invalid++;
      var tr = document.createElement("tr");
      tr.setAttribute("data-id", item.id);
      tr.setAttribute("data-normalized", v.ok ? v.value : "");
      tr.setAttribute("data-type", v.type);
      tr.innerHTML =
        '<td><input data-field="value" value="' + esc(item.value) + '" aria-label="Value"></td>' +
        '<td><input data-field="title" value="' + esc(item.title) + '" aria-label="Title"></td>' +
        '<td><select data-field="type" aria-label="Barcode type">' + typeOptions(item.type || "") + "</select></td>" +
        '<td><input data-field="qty" type="number" min="1" max="1000" value="' + item.qty + '" aria-label="Copies"></td>' +
        '<td>' + (v.ok ? '<span class="ok">OK</span>' : '<span class="bad">' + esc(v.error) + "</span>") + "</td>" +
        '<td><button type="button" class="del" data-action="delete">Delete</button></td>';
      body.appendChild(tr);
    });
    $("itemCount").textContent = String(state.items.length);
    return invalid;
  }
  function renderPreview(checkedInvalid) {
    var s = state.settings;
    var data = expandedValidItems();
    var invalid = data.invalid;
    var seq = [];
    var i;
    for (i = 0; i < s.skip; i++) seq.push(null);
    data.expanded.forEach(function (x) { seq.push(x); });
    var perPage = Math.max(1, s.cols * s.rows);
    var pages = [];
    if (!seq.length) pages = [[]];
    else for (i = 0; i < seq.length; i += perPage) pages.push(seq.slice(i, i + perPage));
    var preview = $("preview");
    preview.innerHTML = "";
    preview.className = s.showGuides ? "guides" : "";
    var pageW = s.pageSize === "A4" ? 210 : 215.9;
    var pageH = s.pageSize === "A4" ? 297 : 279.4;
    pages.forEach(function (cells) {
      var sheet = document.createElement("div");
      sheet.className = "sheet";
      sheet.setAttribute("data-page-size", s.pageSize);
      sheet.style.width = pageW + "mm";
      sheet.style.height = pageH + "mm";
      sheet.style.paddingTop = s.marginTop + "mm";
      sheet.style.paddingLeft = s.marginLeft + "mm";
      sheet.style.gridTemplateColumns = "repeat(" + s.cols + "," + s.labelW + "mm)";
      sheet.style.gridTemplateRows = "repeat(" + s.rows + "," + s.labelH + "mm)";
      sheet.style.columnGap = s.gapX + "mm";
      sheet.style.rowGap = s.gapY + "mm";
      cells.forEach(function (entry) {
        var cell = document.createElement("div");
        cell.className = "label-cell" + (entry ? "" : " blank");
        cell.style.width = s.labelW + "mm";
        cell.style.height = s.labelH + "mm";
        if (entry) {
          cell.setAttribute("data-barcode-type", entry.checked.type);
          cell.setAttribute("data-barcode-value", entry.checked.value);
          if (s.showTitle && entry.item.title) {
            var t = document.createElement("div"); t.className = "label-title"; t.textContent = entry.item.title; cell.appendChild(t);
          }
          cell.appendChild(barcodeElement(entry.checked));
          if (s.showValue) {
            var val = document.createElement("div"); val.className = "label-value"; val.textContent = entry.checked.value; cell.appendChild(val);
          }
          if (s.showTitle && entry.item.sub) {
            var sub = document.createElement("div"); sub.className = "label-sub"; sub.textContent = entry.item.sub; cell.appendChild(sub);
          }
        } else {
          cell.setAttribute("aria-hidden", "true");
        }
        sheet.appendChild(cell);
      });
      preview.appendChild(sheet);
    });
    $("labelCount").textContent = String(data.expanded.length);
    $("pageCount").textContent = String(seq.length ? pages.length : 0);
    $("preview").setAttribute("data-labels", String(data.expanded.length));
    $("preview").setAttribute("data-pages", String(seq.length ? pages.length : 0));
    $("preview").setAttribute("data-invalid", String(invalid));
    if (checkedInvalid) renderItems();
    return { labels: data.expanded.length, pages: seq.length ? pages.length : 0, invalid: invalid, blanks: s.skip };
  }
  function renderAll(msg, bad) {
    readSettingsFromInputs(false);
    applySettingsToInputs();
    var before = state.items.length;
    renderPreview(false);
    var invalid = renderItems().valueOf ? parseInt($("preview").getAttribute("data-invalid"), 10) || 0 : 0;
    if (state.items.length !== before) { /* no-op */ }
    saveState();
    if (msg) setStatus(msg, bad);
    return invalid;
  }
  function refresh(msg, bad) {
    readSettingsFromInputs(false);
    $("pageStyle").textContent = "@page { size: " + state.settings.pageSize + "; margin: 0; }";
    renderPreview(false);
    renderItems();
    saveState();
    if (msg) setStatus(msg, bad);
  }
  function invalidCount() { return parseInt($("preview").getAttribute("data-invalid"), 10) || 0; }
  function bindEvents() {
    $("addBtn").addEventListener("click", function () {
      var value = $("itemValue").value.trim();
      if (!value) { setStatus("Enter a value / code first.", true); $("itemValue").focus(); return; }
      var t = $("itemType").value;
      var item = sanitizeItem({
        value: value, title: $("itemTitle").value, sub: $("itemSub").value,
        qty: $("itemQty").value, type: t === "default" ? "" : t
      });
      state.items.push(item);
      $("itemValue").value = ""; $("itemTitle").value = ""; $("itemSub").value = ""; $("itemQty").value = "1";
      var v = validateItem(item);
      refresh(v.ok ? "Added. Normalized value: " + v.value : "Added, but check the highlighted row: " + v.error, !v.ok);
      $("itemValue").focus();
    });
    ["itemValue", "itemTitle", "itemSub"].forEach(function (id) {
      $(id).addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); $("addBtn").click(); } });
    });
    $("csvFile").addEventListener("change", function () {
      var file = this.files && this.files[0];
      if (!file) return;
      var self = this;
      readTextFile(file, function (text) {
        var items = itemsFromCsv(text);
        if (!items.length) { setStatus("No rows found in that CSV.", true); return; }
        state.items = state.items.concat(items);
        refresh("Imported " + items.length + " row(s) from CSV. " + invalidCount() + " invalid row(s) need attention.", invalidCount() > 0);
        self.value = "";
      });
    });
    $("importListBtn").addEventListener("click", function () {
      var items = itemsFromList($("listInput").value);
      if (!items.length) { setStatus("Paste at least one line to import.", true); return; }
      state.items = state.items.concat(items);
      $("listInput").value = "";
      refresh("Imported " + items.length + " item(s) from the list. " + invalidCount() + " invalid row(s) need attention.", invalidCount() > 0);
    });
    $("sampleBtn").addEventListener("click", function () {
      state.items = sampleItems.map(sanitizeItem);
      refresh("Sample data loaded: EAN-13, UPC-A, Code128 and QR examples.");
    });
    $("clearAllBtn").addEventListener("click", function () {
      state.items = [];
      refresh("Cleared all items.");
    });
    $("presetSelect").addEventListener("change", function () {
      if (PRESETS[this.value]) applyPreset(this.value);
      else state.settings.preset = "custom";
      refresh();
    });
    Object.keys(settingIds).forEach(function (key) {
      var el = $(settingIds[key]);
      var evt = el.type === "checkbox" ? "change" : "input";
      el.addEventListener(evt, function () { refresh(); });
      if (evt === "input") el.addEventListener("change", function () { refresh(); });
    });
    ["colsInput", "rowsInput", "labelWInput", "labelHInput", "gapXInput", "gapYInput", "marginTopInput", "marginLeftInput", "pageSize"].forEach(function (id) {
      $(id).addEventListener("change", function () {
        if (state.settings.preset !== "custom") { state.settings.preset = "custom"; $("presetSelect").value = "custom"; }
        refresh();
      });
    });
    $("defaultType").addEventListener("change", function () { refresh(); });
    $("itemsBody").addEventListener("change", function (e) {
      var target = e.target;
      var field = target.getAttribute("data-field");
      if (!field) return;
      var tr = target.closest("tr");
      var id = tr && tr.getAttribute("data-id");
      var item = null;
      state.items.forEach(function (x) { if (x.id === id) item = x; });
      if (!item) return;
      if (field === "qty") item.qty = clampInt(target.value, 1, 1000, 1);
      else if (field === "type") item.type = normType(target.value, "");
      else item[field] = target.value;
      refresh();
    });
    $("itemsBody").addEventListener("click", function (e) {
      var btn = e.target.closest('[data-action="delete"]');
      if (!btn) return;
      var tr = btn.closest("tr");
      var id = tr && tr.getAttribute("data-id");
      state.items = state.items.filter(function (x) { return x.id !== id; });
      refresh("Item deleted.");
    });
    $("exportJsonBtn").addEventListener("click", function () {
      var payload = { app: "LabelBatch", version: 1, exportedAt: new Date().toISOString(), items: state.items, settings: state.settings };
      downloadText("labelbatch-backup.json", JSON.stringify(payload, null, 2), "application/json");
      setStatus("Backup downloaded.");
    });
    $("backupFile").addEventListener("change", function () {
      var file = this.files && this.files[0];
      if (!file) return;
      var self = this;
      readTextFile(file, function (text) {
        try {
          var parsed = JSON.parse(text);
          if (!parsed || parsed.app !== "LabelBatch" || !Array.isArray(parsed.items)) throw new Error("Not a LabelBatch backup");
          state.items = parsed.items.map(sanitizeItem);
          if (parsed.settings) state.settings = sanitizeSettings(parsed.settings);
          applySettingsToInputs();
          refresh("Backup restored: " + state.items.length + " item(s).");
        } catch (err) {
          setStatus("That file is not a valid LabelBatch backup.", true);
        }
        self.value = "";
      });
    });
    $("printBtn").addEventListener("click", function () {
      refresh();
      if (!state.items.length) { setStatus("Add or import at least one item before printing.", true); return; }
      if (invalidCount() > 0) { setStatus(invalidCount() + " invalid row(s) will be skipped. Fix them or remove them before printing.", true); }
      if (parseInt($("preview").getAttribute("data-labels"), 10) === 0) { setStatus("No valid labels to print.", true); return; }
      window.print();
    });
  }
  function init() {
    state = loadState();
    state.settings = sanitizeSettings(state.settings);
    applySettingsToInputs();
    bindEvents();
    renderPreview(false);
    renderItems();
    saveState();
    if (state.fresh) setStatus("Sample data loaded so you can see a preview. Clear all, then import your CSV or list.");
    if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
      navigator.serviceWorker.register("sw.js").catch(function () { /* offline cache is progressive enhancement */ });
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
