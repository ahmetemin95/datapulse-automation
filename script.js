/* ============================================
   DataPulse — Competitor Price Monitor (Enhanced)
   Sorting, filtering, price alerts, scheduling,
   distribution chart, trend sparklines
   ============================================ */

(function () {
  "use strict";

  // --- Dataset ---
  var products = [
    { name: "Sony WH-1000XM5", source: "Amazon", basePrice: 348, stock: "In Stock", rating: 4.7 },
    { name: "Sony WH-1000XM5", source: "eBay", basePrice: 319, stock: "In Stock", rating: 4.6 },
    { name: "Apple AirPods Max", source: "Amazon", basePrice: 449, stock: "In Stock", rating: 4.5 },
    { name: "Apple AirPods Max", source: "Best Buy", basePrice: 479, stock: "Low Stock", rating: 4.5 },
    { name: "Bose QC Ultra", source: "Amazon", basePrice: 379, stock: "In Stock", rating: 4.6 },
    { name: "Bose QC Ultra", source: "Walmart", basePrice: 359, stock: "In Stock", rating: 4.4 },
    { name: "Sennheiser Momentum 4", source: "Amazon", basePrice: 299, stock: "In Stock", rating: 4.5 },
    { name: "Sennheiser Momentum 4", source: "eBay", basePrice: 269, stock: "Low Stock", rating: 4.3 },
    { name: "JBL Tour One M2", source: "Amazon", basePrice: 249, stock: "In Stock", rating: 4.3 },
    { name: "JBL Tour One M2", source: "Walmart", basePrice: 229, stock: "In Stock", rating: 4.2 },
    { name: "Beats Studio Pro", source: "Amazon", basePrice: 279, stock: "In Stock", rating: 4.1 },
    { name: "Beats Studio Pro", source: "Best Buy", basePrice: 299, stock: "Out of Stock", rating: 4.1 },
    { name: "Jabra Elite 85h", source: "eBay", basePrice: 189, stock: "In Stock", rating: 4.0 },
    { name: "Marshall Monitor II", source: "Amazon", basePrice: 319, stock: "Low Stock", rating: 4.4 },
    { name: "B&W Px7 S2e", source: "Amazon", basePrice: 349, stock: "In Stock", rating: 4.6 },
  ];

  var logSteps = [
    { msg: "Initializing DataPulse engine...", type: "info", pct: 5 },
    { msg: "Connecting to proxy network (3 nodes)...", type: "info", pct: 10 },
    { msg: "Proxy connected — rotating IP pool active", type: "success", pct: 15 },
    { msg: "Fetching Amazon product listings...", type: "", pct: 25 },
    { msg: "→ Found 6 matching listings on Amazon", type: "success", pct: 35 },
    { msg: "Fetching eBay product listings...", type: "", pct: 42 },
    { msg: "→ Found 3 matching listings on eBay", type: "success", pct: 50 },
    { msg: "Fetching Walmart product listings...", type: "", pct: 55 },
    { msg: "→ Found 3 matching listings on Walmart", type: "success", pct: 62 },
    { msg: "Fetching Best Buy product listings...", type: "", pct: 68 },
    { msg: "→ Found 2 matching listings on Best Buy", type: "success", pct: 75 },
    { msg: "Rate limit detected on Best Buy — retrying with delay...", type: "warn", pct: 78 },
    { msg: "Retry successful", type: "success", pct: 80 },
    { msg: "Parsing pricing data from 15 listings...", type: "info", pct: 85 },
    { msg: "Detecting price changes vs. previous run...", type: "info", pct: 90 },
    { msg: "Generating report...", type: "info", pct: 95 },
    { msg: "✓ Scraping complete — 15 products extracted in 4.2s", type: "success", pct: 100 },
  ];

  // --- DOM refs ---
  var runBtn = document.getElementById("runBtn");
  var logSection = document.getElementById("logSection");
  var logTerminal = document.getElementById("logTerminal");
  var logStatus = document.getElementById("logStatus");
  var progressFill = document.getElementById("progressFill");
  var summaryCards = document.getElementById("summaryCards");
  var resultsSection = document.getElementById("resultsSection");
  var resultsBody = document.getElementById("resultsBody");
  var exportBtn = document.getElementById("exportBtn");
  var lastRunTime = document.getElementById("lastRunTime");
  var sourceSelect = document.getElementById("sourceSelect");

  var isRunning = false;
  var currentData = [];
  var displayData = [];
  var sortCol = null;
  var sortAsc = true;
  var priceThreshold = 0;

  // --- Randomize prices ---
  function randomizeData() {
    return products.map(function (p) {
      var fluctuation = (Math.random() - 0.5) * 30;
      var price = Math.round((p.basePrice + fluctuation) * 100) / 100;
      var change = Math.round(fluctuation * 100) / 100;
      // Generate 7-day fake trend
      var trend = [];
      for (var t = 0; t < 7; t++) {
        trend.push(p.basePrice + (Math.random() - 0.5) * 40);
      }
      trend.push(price);
      return { name: p.name, source: p.source, price: price, stock: p.stock, rating: p.rating, change: change, trend: trend };
    });
  }

  function timeStr() {
    return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  }

  function addLog(msg, type) {
    var line = document.createElement("div");
    line.classList.add("log-line");
    var timeEl = document.createElement("span");
    timeEl.classList.add("log-time");
    timeEl.textContent = timeStr();
    var msgEl = document.createElement("span");
    msgEl.classList.add("log-msg");
    if (type) msgEl.classList.add(type);
    msgEl.textContent = msg;
    line.appendChild(timeEl);
    line.appendChild(msgEl);
    logTerminal.appendChild(line);
    logTerminal.scrollTop = logTerminal.scrollHeight;
  }

  // --- SVG Sparkline ---
  function sparklineSvg(trend, width, height) {
    if (!trend || trend.length < 2) return "";
    var min = Math.min.apply(null, trend);
    var max = Math.max.apply(null, trend);
    var range = max - min || 1;
    var step = width / (trend.length - 1);
    var points = trend.map(function (v, i) {
      var x = Math.round(i * step);
      var y = Math.round(height - ((v - min) / range) * (height - 4) - 2);
      return x + "," + y;
    });
    var last = trend[trend.length - 1];
    var prev = trend[trend.length - 2];
    var color = last < prev ? "#34d399" : last > prev ? "#f87171" : "#60a5fa";
    return '<svg width="' + width + '" height="' + height + '" viewBox="0 0 ' + width + " " + height + '" style="display:block;">' +
      '<polyline fill="none" stroke="' + color + '" stroke-width="1.5" points="' + points.join(" ") + '"/>' +
      '<circle cx="' + points[points.length - 1].split(",")[0] + '" cy="' + points[points.length - 1].split(",")[1] + '" r="2" fill="' + color + '"/>' +
      "</svg>";
  }

  // --- Distribution mini bar chart ---
  function renderDistribution(data) {
    var el = document.getElementById("distributionChart");
    if (!el) return;
    var counts = {};
    data.forEach(function (d) { counts[d.source] = (counts[d.source] || 0) + 1; });
    var sources = Object.keys(counts);
    var maxCount = Math.max.apply(null, sources.map(function (s) { return counts[s]; }));
    var html = "";
    var colors = { Amazon: "#FF9900", eBay: "#E53238", Walmart: "#0071CE", "Best Buy": "#0046BE" };
    sources.forEach(function (s) {
      var pct = (counts[s] / maxCount) * 100;
      var c = colors[s] || "#6366f1";
      html += '<div class="dist-row">' +
        '<span class="dist-label">' + s + "</span>" +
        '<div class="dist-bar-wrap"><div class="dist-bar" style="width:' + pct + "%;background:" + c + ';"></div></div>' +
        '<span class="dist-count">' + counts[s] + "</span></div>";
    });
    el.innerHTML = html;
    el.parentElement.style.display = "block";
  }

  // --- Render table ---
  function renderTable(data) {
    resultsBody.innerHTML = "";
    var threshold = priceThreshold;
    data.forEach(function (item, index) {
      var tr = document.createElement("tr");
      var changeClass = item.change < -2 ? "change-down" : item.change > 2 ? "change-up" : "change-none";
      var changeSymbol = item.change < -2 ? "▼ " : item.change > 2 ? "▲ " : "— ";
      var changeText = item.change < -2 || item.change > 2 ? "$" + Math.abs(item.change).toFixed(2) : "No change";
      var stockClass = item.stock === "In Stock" ? "stock-in" : item.stock === "Low Stock" ? "stock-low" : "stock-out";
      var alertClass = threshold > 0 && item.price <= threshold ? " alert-row" : "";

      tr.className = alertClass;
      tr.innerHTML =
        "<td>" + (index + 1) + "</td>" +
        '<td class="product-name">' + item.name + "</td>" +
        '<td><span class="source-badge">' + item.source + "</span></td>" +
        "<td>$" + item.price.toFixed(2) + "</td>" +
        '<td class="' + stockClass + '">' + item.stock + "</td>" +
        '<td class="' + changeClass + '">' + changeSymbol + changeText + "</td>" +
        '<td class="rating">★ ' + item.rating.toFixed(1) + "</td>" +
        '<td class="sparkline-cell">' + sparklineSvg(item.trend, 60, 24) + "</td>";

      resultsBody.appendChild(tr);
    });

    // Alert badge
    if (threshold > 0) {
      var deals = data.filter(function (d) { return d.price <= threshold; }).length;
      var alertBadge = document.getElementById("alertBadge");
      if (alertBadge) {
        if (deals > 0) {
          alertBadge.textContent = deals + " deal" + (deals > 1 ? "s" : "") + " below $" + threshold;
          alertBadge.style.display = "inline-flex";
        } else {
          alertBadge.style.display = "none";
        }
      }
    }
  }

  // --- Filter + Sort ---
  function applyFilterSort() {
    var source = sourceSelect.value;
    displayData = currentData.filter(function (d) {
      return source === "all" || d.source.toLowerCase() === source;
    });
    if (sortCol !== null) {
      displayData.sort(function (a, b) {
        var va = a[sortCol], vb = b[sortCol];
        if (typeof va === "string") va = va.toLowerCase();
        if (typeof vb === "string") vb = vb.toLowerCase();
        if (va < vb) return sortAsc ? -1 : 1;
        if (va > vb) return sortAsc ? 1 : -1;
        return 0;
      });
    }
    renderTable(displayData);
    updateSummary(displayData);
    renderDistribution(displayData);
  }

  // Source filter change
  sourceSelect.addEventListener("change", function () {
    if (currentData.length) applyFilterSort();
  });

  // --- Column sorting ---
  var sortableHeaders = { 1: "name", 2: "source", 3: "price", 4: "stock", 5: "change", 6: "rating" };

  document.addEventListener("click", function (e) {
    var th = e.target.closest(".results-table th");
    if (!th) return;
    var idx = Array.prototype.indexOf.call(th.parentElement.children, th);
    var col = sortableHeaders[idx];
    if (!col) return;

    if (sortCol === col) {
      sortAsc = !sortAsc;
    } else {
      sortCol = col;
      sortAsc = true;
    }

    // Update header arrows
    th.parentElement.querySelectorAll("th").forEach(function (h) { h.classList.remove("sort-asc", "sort-desc"); });
    th.classList.add(sortAsc ? "sort-asc" : "sort-desc");

    if (currentData.length) applyFilterSort();
  });

  // --- Update summary ---
  function updateSummary(data) {
    if (!data.length) return;
    var prices = data.map(function (d) { return d.price; });
    var avg = prices.reduce(function (a, b) { return a + b; }, 0) / data.length;
    var lowest = Math.min.apply(null, prices);
    var drops = data.filter(function (d) { return d.change < -2; }).length;

    document.getElementById("statTotal").textContent = data.length;
    document.getElementById("statAvg").textContent = "$" + avg.toFixed(2);
    document.getElementById("statLowest").textContent = "$" + lowest.toFixed(2);
    document.getElementById("statDrops").textContent = drops;
  }

  // --- Run automation ---
  function runAutomation() {
    if (isRunning) return;
    isRunning = true;

    logTerminal.innerHTML = "";
    resultsBody.innerHTML = "";
    progressFill.style.width = "0%";
    logSection.style.display = "block";
    summaryCards.style.display = "none";
    resultsSection.style.display = "none";
    var distSection = document.getElementById("distributionSection");
    if (distSection) distSection.style.display = "none";
    logStatus.textContent = "Running...";
    logStatus.classList.remove("done");
    runBtn.disabled = true;
    runBtn.classList.add("running");
    runBtn.innerHTML =
      '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="10" y1="15" x2="10" y2="9"/><line x1="14" y1="15" x2="14" y2="9"/></svg> Running...';

    // Read threshold
    var thresholdInput = document.getElementById("thresholdInput");
    priceThreshold = thresholdInput ? parseFloat(thresholdInput.value) || 0 : 0;

    currentData = randomizeData();
    sortCol = null;
    sortAsc = true;

    var i = 0;
    function nextStep() {
      if (i >= logSteps.length) { finishRun(); return; }
      var step = logSteps[i];
      addLog(step.msg, step.type);
      progressFill.style.width = step.pct + "%";
      i++;
      var delay = 200 + Math.random() * 350;
      if (step.type === "warn") delay = 800;
      setTimeout(nextStep, delay);
    }
    setTimeout(nextStep, 300);
  }

  function finishRun() {
    logStatus.textContent = "Completed ✓";
    logStatus.classList.add("done");

    summaryCards.style.display = "grid";
    resultsSection.style.display = "block";

    applyFilterSort();

    // Add to run history
    addRunHistory();

    endRun();
  }

  function endRun() {
    isRunning = false;
    runBtn.disabled = false;
    runBtn.classList.remove("running");
    runBtn.innerHTML =
      '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 3 19 12 5 21 5 3"/></svg> Run Again';
    lastRunTime.textContent = timeStr();
  }

  runBtn.addEventListener("click", runAutomation);

  // --- CSV Export ---
  exportBtn.addEventListener("click", function () {
    var data = displayData.length ? displayData : currentData;
    if (!data.length) return;
    var csv = "Product,Source,Price,Stock,Change,Rating\n";
    data.forEach(function (d) {
      var changeStr = d.change < -2 ? "-$" + Math.abs(d.change).toFixed(2) : d.change > 2 ? "+$" + d.change.toFixed(2) : "No change";
      csv += '"' + d.name + '",' + d.source + ",$" + d.price.toFixed(2) + "," + d.stock + "," + changeStr + "," + d.rating.toFixed(1) + "\n";
    });
    var blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = "datapulse-report-" + Date.now() + ".csv";
    link.click();
    URL.revokeObjectURL(url);
  });

  // --- Schedule simulation ---
  var scheduleToggle = document.getElementById("scheduleToggle");
  var scheduleInfo = document.getElementById("scheduleInfo");
  if (scheduleToggle) {
    scheduleToggle.addEventListener("change", function () {
      if (this.checked) {
        var tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        tomorrow.setHours(9, 0, 0);
        scheduleInfo.innerHTML = '✅ Scheduled daily at <strong>09:00 AM</strong><br>Next run: <strong>' +
          tomorrow.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }) + "</strong>";
        scheduleInfo.style.display = "block";
      } else {
        scheduleInfo.style.display = "none";
      }
    });
  }

  // --- Run history ---
  var runCount = 0;
  function addRunHistory() {
    runCount++;
    var historyList = document.getElementById("runHistory");
    if (!historyList) return;
    historyList.parentElement.style.display = "block";
    var li = document.createElement("div");
    li.classList.add("history-item");
    var total = (displayData.length || currentData.length);
    var drops = (displayData.length ? displayData : currentData).filter(function (d) { return d.change < -2; }).length;
    li.innerHTML = '<span class="history-time">' + timeStr() + '</span>' +
      '<span class="history-detail">Run #' + runCount + ' — ' + total + ' products, ' + drops + ' drops</span>';
    historyList.prepend(li);
  }
})();
