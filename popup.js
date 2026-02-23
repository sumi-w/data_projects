// ─────────────────────────────────────────────
// FABRIC LENS — Popup Script (v1.1)
// Injects content.js on-demand. Nothing runs until user clicks the icon.
// ─────────────────────────────────────────────

function classifyFiber(name) {
  var tier = classifyFiberTier(name.toLowerCase());
  if (tier === "premium_natural" || tier === "natural") return "natural";
  if (tier === "innovative_bio") return "innovative";
  if (tier === "good_semi" || tier === "semi_synthetic") return "semi";
  if (tier === "synthetic") return "synthetic";
  return "unknown";
}

function fiberBarClass(type) {
  return { natural:"bar-natural", innovative:"bar-innovative", semi:"bar-semi", synthetic:"bar-synthetic", unknown:"bar-unknown" }[type] || "bar-unknown";
}

function animateRing(score) {
  var offset = 314 - (score / 100) * 314;
  var ring = document.getElementById("ring-fill");
  ring.style.stroke = getScoreLabel(score).color;
  setTimeout(function(){ ring.style.strokeDashoffset = offset; }, 80);
}

function renderMaterials(materials) {
  var container = document.getElementById("material-bars");
  container.innerHTML = "";
  if (!materials.length) {
    container.innerHTML = '<p style="font-size:12px;color:var(--text-muted)">Could not parse material breakdown.</p>';
    return;
  }
  var sorted = materials.slice().sort(function(a,b){ return b.percentage - a.percentage; });
  sorted.forEach(function(m) {
    var type = classifyFiber(m.name);
    var row = document.createElement("div");
    row.className = "material-row";
    row.innerHTML =
      '<span class="material-name" title="'+m.name+'">'+m.name+'</span>' +
      '<div class="bar-track"><div class="bar-fill '+fiberBarClass(type)+'" style="width:0%"></div></div>' +
      '<span class="material-pct">'+m.percentage+'%</span>';
    container.appendChild(row);
    requestAnimationFrame(function(){
      setTimeout(function(){ row.querySelector(".bar-fill").style.width = m.percentage+"%"; }, 120);
    });
  });
}

function scoreDescription(score, materials) {
  if (score === null) return "No material data available.";
  var synthetic = 0, natural = 0, semi = 0, innovative = 0;
  materials.forEach(function(m) {
    var cat = classifyFiber(m.name);
    if (cat === "synthetic") synthetic += m.percentage;
    else if (cat === "natural") natural += m.percentage;
    else if (cat === "semi") semi += m.percentage;
    else if (cat === "innovative") innovative += m.percentage;
  });
  if (synthetic === 0 && semi === 0 && innovative === 0) return "100% natural fibers — an excellent choice.";
  if (innovative > 0 && synthetic === 0) return natural+"% natural, "+innovative+"% innovative bio-based.";
  if (synthetic >= 70) return synthetic+"% synthetic fibers. High petroleum content.";
  if (natural >= 70) return natural+"% natural fibers, "+synthetic+"% synthetic.";
  if (semi > 0 && synthetic === 0) return natural+"% natural, "+semi+"% semi-synthetic.";
  return natural+"% natural, "+synthetic+"% synthetic blend.";
}

function renderProduct(data) {
  var materials = parseMaterials(data.materialText || "");
  var score = scoreMaterials(materials);
  var info = getScoreLabel(score);

  document.getElementById("state-loading").classList.add("hidden");
  document.getElementById("state-no-data").classList.add("hidden");
  document.getElementById("state-product").classList.remove("hidden");

  document.getElementById("retailer-badge").textContent = data.retailer || "Unknown";
  document.getElementById("product-title").textContent = data.title || "Product";
  document.getElementById("product-price").textContent = (data.price && data.price.raw) ? data.price.raw : "Price not found";

  document.getElementById("score-grade").textContent = info.grade;
  document.getElementById("score-grade").style.color = info.color;
  document.getElementById("score-num").textContent = score !== null ? score+"/100" : "—";
  document.getElementById("score-label").textContent = info.label;
  document.getElementById("score-label").style.color = info.color;
  document.getElementById("score-desc").textContent = scoreDescription(score, materials);

  if (score !== null) animateRing(score);
  renderMaterials(materials);
  document.getElementById("raw-text").textContent = data.materialText || "No composition text found.";
}

function showNoData() {
  document.getElementById("state-loading").classList.add("hidden");
  document.getElementById("state-product").classList.add("hidden");
  document.getElementById("state-no-data").classList.remove("hidden");
}

// ── Core: inject content.js into active tab and get result ──
async function scanPage() {
  document.getElementById("state-loading").classList.remove("hidden");
  document.getElementById("state-no-data").classList.add("hidden");
  document.getElementById("state-product").classList.add("hidden");

  try {
    var tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    var tab = tabs[0];
    if (!tab || !tab.id) { showNoData(); return; }

    // Inject content.js into the page — runs once and returns data
    var results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["content.js"]
    });

    var data = results && results[0] && results[0].result;
    if (data && (data.materialText || data.price)) {
      renderProduct(data);
    } else {
      // Retry once after a short delay for slow-loading SPAs
      setTimeout(async function() {
        try {
          var retry = await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            files: ["content.js"]
          });
          var retryData = retry && retry[0] && retry[0].result;
          if (retryData && (retryData.materialText || retryData.price)) {
            renderProduct(retryData);
          } else {
            showNoData();
          }
        } catch(e) {
          showNoData();
        }
      }, 2000);
    }
  } catch (err) {
    console.error("FabricLens:", err);
    showNoData();
  }
}

document.getElementById("btn-rescan").addEventListener("click", scanPage);
document.addEventListener("DOMContentLoaded", scanPage);
