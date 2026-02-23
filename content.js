// ─────────────────────────────────────────────
// FABRIC LENS — Content Extraction Script (v1.1)
// This file does NOTHING on its own.
// It is injected on-demand by popup.js when the user clicks the icon.
// It runs once, extracts product data, and returns the result.
// ─────────────────────────────────────────────

(function () {
  "use strict";

  // ═══════════════════════════════════════════════
  //  FIBER VOCABULARY (142 fiber names)
  // ═══════════════════════════════════════════════

  var FIBER_NAMES = [
    "polyester","nylon","acrylic","polyacrylic","polyacrilic",
    "spandex","elastane","lycra","polyamide","polyurethane",
    "polypropylene","modacrylic","microfiber","fleece",
    "olefin","aramid","kevlar","nomex","neoprene",
    "vinylon","vinalon","chlorofibre","elastodiene",
    "carbon fiber","glass fiber","ptfe",
    "econyl","repreve","coolmax","thermolite",
    "cordura","supplex","tactel","sorona",
    "lurex","metallic","elastomultiester",
    "rubber","latex","primaloft","thinsulate",
    "newlife","dyneema","spectra",
    "viscose","rayon","modal","lyocell","tencel",
    "acetate","triacetate","cupro","cupra","bemberg",
    "cuprammonium",
    "ecovero","lenzing","refibra","veocel",
    "seacell","smartcel","excel",
    "soy fiber","milk fiber","corn fiber",
    "pla","ingeo","chitin","chitosan",
    "cotton","linen","flax","hemp","jute","ramie",
    "kapok","bamboo","nettle","kenaf","abaca","sisal","coir",
    "pima cotton","supima","egyptian cotton","sea island cotton",
    "banana fiber","bananatex","pineapple fiber",
    "lotus fiber","lotus","cork",
    "wool","merino","cashmere","mohair","alpaca",
    "angora","camel","yak","qiviut","qiviuk",
    "vicuna","vicuña","llama","guanaco",
    "pashmina","horsehair","mink","rabbit",
    "silk","tussah","tussar",
    "down","feather",
    "leather","suede","nubuck","shearling","sheepskin",
    "pinatex","piñatex","desserto","vegea",
    "appleskin","muskin","mylo",
    "mycelium","spinnova","woocoa",
    "orange fiber","circulose",
    "brewed protein","spiber",
    "bloom","seaqual","infinna","nullarbor",
    "fiber","fibre","filament","yarn"
  ];

  var CONTEXT_KEYWORDS = [
    "composition","material","fabric","made of","made from",
    "fiber content","fibre content","cloth","textile",
    "care & material","details & care","product details",
    "about this item","specifications","materials & care",
    "materials and care","composition & care","fabric & care",
    "fabric details","material details","content:",
    "matière","composición","zusammensetzung","composizione"
  ];

  // ═══════════════════════════════════════════════
  //  HELPERS
  // ═══════════════════════════════════════════════

  function hasFiberKeyword(text) {
    var t = text.toLowerCase();
    for (var i = 0; i < FIBER_NAMES.length; i++) {
      if (t.indexOf(FIBER_NAMES[i]) !== -1) return true;
    }
    return false;
  }

  function hasContextKeyword(text) {
    var t = text.toLowerCase();
    for (var i = 0; i < CONTEXT_KEYWORDS.length; i++) {
      if (t.indexOf(CONTEXT_KEYWORDS[i]) !== -1) return true;
    }
    return false;
  }

  function hasPercentageWithFiber(text) {
    return /\d+\s*%/.test(text) && hasFiberKeyword(text);
  }

  function countFiberMatches(text) {
    var t = text.toLowerCase();
    var count = 0;
    for (var i = 0; i < FIBER_NAMES.length; i++) {
      if (t.indexOf(FIBER_NAMES[i]) !== -1) count++;
    }
    return count;
  }

  function cleanPrice(text) {
    if (!text) return null;
    var match = text.match(/[\$€£¥₹]\s*[\d,.]+|[\d,.]+\s*[\$€£¥₹]|USD\s*[\d,.]+/);
    return match ? { raw: match[0].trim(), value: parseFloat(match[0].replace(/[^\d.]/g, "")) } : null;
  }

  function cleanMaterialText(raw) {
    if (!raw) return null;
    var lines = raw.split(/\n/);
    var good = [];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (line.length > 3 && hasPercentageWithFiber(line)) good.push(line);
    }
    if (good.length > 0) return good.join(" ");
    if (hasPercentageWithFiber(raw)) return raw;
    return null;
  }

  // ═══════════════════════════════════════════════
  //  RETAILER + PLATFORM CONFIGS
  // ═══════════════════════════════════════════════

  var RETAILER_CONFIGS = {
    "asos.com":   { name: "ASOS",   mat: ['[class*="product-description"]','[class*="about-me"]',".product-detail"], price: ['[data-id="current-price"]',".current-price"], title: ['[class*="jcdpl"]',"h1"] },
    "zara.com":   { name: "Zara",   mat: [".product-detail-info__content",'[class*="product-detail"] [class*="description"]'], price: ['[class*="price__amount"]',".price"], title: ['[class*="product-detail-info__header-name"]',"h1"] },
    "hm.com":     { name: "H&M",    mat: [".pdp-description",'[class*="product-description"]'], price: ['[class*="ProductPrice"]',".price"], title: ['[class*="ProductName"]',"h1"] },
    "cos.com":    { name: "COS",    mat: ['[class*="product-description"]','[class*="material"]','[class*="composition"]'], price: ['[class*="price"]'], title: ['[class*="product-title"]',"h1"] },
    "amazon.com": { name: "Amazon", mat: ["#productDescription","#feature-bullets"], price: ['[class*="a-price"] .a-offscreen',"#priceblock_ourprice"], title: ["#productTitle","h1"] }
  };

  var PLATFORM_DETECTORS = [
    { name: "Shopify",      detect: function(){ return !!document.querySelector('meta[name="shopify-checkout-api-token"],link[href*="cdn.shopify.com"]'); },
      mat: [".product__description",".product-single__description",".rte",'[class*="product-description"]','[class*="ProductDescription"]',".product-details"], price: ['[class*="product__price"]','[class*="price"]',".money"], title: ['[class*="product__title"]',"h1"] },
    { name: "WooCommerce",  detect: function(){ return !!document.querySelector('body.woocommerce,.woocommerce-page'); },
      mat: [".woocommerce-product-details__short-description",".woocommerce-Tabs-panel","#tab-description"], price: [".woocommerce-Price-amount"], title: [".product_title","h1"] },
    { name: "Magento",      detect: function(){ return !!document.querySelector('body.catalog-product-view'); },
      mat: [".product.attribute.description","#description"], price: ['[data-price-type="finalPrice"] .price'], title: [".page-title .base","h1"] },
    { name: "BigCommerce",  detect: function(){ return !!document.querySelector('[data-content-region]'); },
      mat: ["#tab-description",".productView-description"], price: ['[data-product-price-without-tax]'], title: [".productView-title","h1"] },
    { name: "Squarespace",  detect: function(){ return !!document.querySelector('meta[content*="Squarespace"]'); },
      mat: [".product-description",".ProductItem-details-excerpt"], price: [".product-price",".sqs-money-native"], title: [".ProductItem-details-title","h1"] }
  ];

  var GENERIC_SEL = {
    mat: [
      '[class*="material"]','[class*="composition"]','[class*="fabric"]',
      '[id*="material"]','[id*="composition"]','[id*="fabric"]',
      '[class*="product-description"]','[class*="product-detail"]',
      '[role="tabpanel"]','[class*="tab-content"]','[class*="accordion-content"]',
      '[class*="accordion-body"]','[class*="pdp-description"]','[class*="product-info"]',
      "article","main",".description",".details"
    ],
    price: ['[class*="price"]','[data-testid*="price"]','[itemprop="price"]',".price","#price"],
    title: ["h1",'[class*="product-title"]','[class*="product-name"]','[class*="ProductTitle"]']
  };

  // ═══════════════════════════════════════════════
  //  EXTRACTION FUNCTIONS
  // ═══════════════════════════════════════════════

  function getRetailer() {
    var host = window.location.hostname.replace("www.","");
    for (var key in RETAILER_CONFIGS) {
      if (host.indexOf(key) !== -1) return RETAILER_CONFIGS[key];
    }
    return null;
  }

  function getPlatform() {
    for (var i = 0; i < PLATFORM_DETECTORS.length; i++) {
      try { if (PLATFORM_DETECTORS[i].detect()) return PLATFORM_DETECTORS[i]; } catch(e){}
    }
    return null;
  }

  function extractText(selectors, requireFiber) {
    for (var s = 0; s < selectors.length; s++) {
      try {
        var els = document.querySelectorAll(selectors[s]);
        for (var e = 0; e < els.length; e++) {
          var text = (els[e].innerText || els[e].textContent || "").trim();
          if (text.length < 5 || text.length > 10000) continue;
          if (requireFiber && hasFiberKeyword(text)) return text;
          if (!requireFiber && text.length > 5) return text;
        }
      } catch(e){}
    }
    return null;
  }

  function extractFromStructuredData() {
    var result = { title: null, price: null, materialText: null };
    var ldScripts = document.querySelectorAll('script[type="application/ld+json"]');
    for (var i = 0; i < ldScripts.length; i++) {
      try {
        var data = JSON.parse(ldScripts[i].textContent || "");
        var items = Array.isArray(data) ? data : (data["@graph"] || [data]);
        for (var j = 0; j < items.length; j++) {
          var item = items[j];
          if (!item || item["@type"] !== "Product") continue;
          if (!result.title && item.name) result.title = item.name;
          if (!result.materialText && item.material) result.materialText = item.material;
          if (item.description && hasPercentageWithFiber(item.description)) {
            if (!result.materialText) result.materialText = item.description;
          }
          if (!result.price && item.offers) {
            var offers = Array.isArray(item.offers) ? item.offers : [item.offers];
            for (var k = 0; k < offers.length; k++) {
              if (offers[k].price) {
                var sym = {USD:"$",EUR:"€",GBP:"£"}[offers[k].priceCurrency||""] || "$";
                result.price = { raw: sym + offers[k].price, value: parseFloat(offers[k].price) };
                break;
              }
            }
          }
        }
      } catch(e){}
    }
    if (!result.price) {
      var pm = document.querySelector('meta[property="product:price:amount"]');
      if (pm) result.price = cleanPrice(pm.getAttribute("content")||"");
    }
    return result;
  }

  function expandDetails() {
    var details = document.querySelectorAll("details:not([open])");
    for (var i = 0; i < details.length; i++) {
      var summary = details[i].querySelector("summary");
      if (summary && hasContextKeyword(summary.textContent)) {
        details[i].setAttribute("open","");
      }
    }
  }

  function labelPatternScan() {
    var bodyText = (document.body.innerText || "");
    var regex = /(?:fabrics?|materials?|composition|content|fiber content|fibre content)\s*:\s*([^\n]{5,300})/gi;
    var match, best = null, bestCount = 0;
    while ((match = regex.exec(bodyText)) !== null) {
      var candidate = match[1].trim();
      var count = countFiberMatches(candidate);
      if (count > bestCount && hasPercentageWithFiber(candidate)) {
        best = candidate;
        bestCount = count;
      }
    }
    return best;
  }

  function deepScan() {
    var candidates = [];
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT, {
      acceptNode: function(node) {
        if (["SCRIPT","STYLE","HEAD","META","LINK","NOSCRIPT","SVG","IFRAME"].indexOf(node.tagName) !== -1)
          return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var node;
    while ((node = walker.nextNode())) {
      var text = (node.innerText || node.textContent || "").trim();
      if (text.length < 8 || text.length > 5000) continue;
      var fiberCount = countFiberMatches(text);
      if (fiberCount < 1) continue;
      var score = fiberCount * 10;
      if (text.length < 500) score += 5;
      if (text.length < 200) score += 5;
      if (hasContextKeyword(text)) score += 15;
      if (hasPercentageWithFiber(text)) score += 20;
      var attrs = ((node.className||"") + " " + (node.id||"")).toLowerCase();
      if (/material|fabric|composition|description|detail/.test(attrs)) score += 10;
      candidates.push({ text: text, score: score, len: text.length });
    }
    if (!candidates.length) return null;
    candidates.sort(function(a,b){ return b.score - a.score || a.len - b.len; });
    return candidates[0].text;
  }

  function altMetaScan() {
    var imgs = document.querySelectorAll("img[alt]");
    for (var i = 0; i < imgs.length; i++) {
      var alt = imgs[i].getAttribute("alt") || "";
      if (alt.length > 20 && hasPercentageWithFiber(alt)) return alt;
    }
    var meta = document.querySelector('meta[name="description"],meta[property="og:description"]');
    if (meta) {
      var c = meta.getAttribute("content")||"";
      if (hasPercentageWithFiber(c)) return c;
    }
    return null;
  }

  // ═══════════════════════════════════════════════
  //  MAIN EXTRACTION PIPELINE
  // ═══════════════════════════════════════════════

  function extractMaterialText() {
    var raw = null;
    var retailer = getRetailer();
    var platform = getPlatform();

    // 1: Retailer selectors
    if (retailer) {
      var t = extractText(retailer.mat, true);
      if (t && hasPercentageWithFiber(t)) raw = t;
    }
    // 2: Platform selectors
    if (!raw && platform) {
      var t2 = extractText(platform.mat, true);
      if (t2 && hasPercentageWithFiber(t2)) raw = t2;
    }
    // 3: Structured data
    if (!raw) {
      var sd = extractFromStructuredData();
      if (sd.materialText) raw = sd.materialText;
    }
    // 4: Generic selectors
    if (!raw) {
      var t3 = extractText(GENERIC_SEL.mat, true);
      if (t3 && hasPercentageWithFiber(t3)) raw = t3;
    }
    // 5: Expand <details> and retry
    if (!raw) {
      expandDetails();
      var t4 = extractText(GENERIC_SEL.mat, true);
      if (t4 && hasPercentageWithFiber(t4)) raw = t4;
    }
    // 6: Label pattern
    if (!raw) raw = labelPatternScan();
    // 7: Deep scan
    if (!raw) raw = deepScan();
    // 8: Alt/meta scan
    if (!raw) raw = altMetaScan();

    return cleanMaterialText(raw);
  }

  function extractPrice() {
    var retailer = getRetailer();
    var platform = getPlatform();
    var selectors = (retailer ? retailer.price : [])
      .concat(platform ? platform.price : [])
      .concat(GENERIC_SEL.price);
    for (var i = 0; i < selectors.length; i++) {
      try {
        var el = document.querySelector(selectors[i]);
        if (el) {
          var p = cleanPrice(el.innerText || el.textContent || el.getAttribute("content") || "");
          if (p) return p;
        }
      } catch(e){}
    }
    var sd = extractFromStructuredData();
    return sd.price || null;
  }

  function extractTitle() {
    var retailer = getRetailer();
    var platform = getPlatform();
    var selectors = (retailer ? retailer.title : [])
      .concat(platform ? platform.title : [])
      .concat(GENERIC_SEL.title);
    var t = extractText(selectors, false);
    if (t) return t.substring(0, 120);
    var sd = extractFromStructuredData();
    if (sd.title) return sd.title.substring(0, 120);
    return document.title.substring(0, 120);
  }

  // ═══════════════════════════════════════════════
  //  RETURN RESULT — this is what gets sent back to popup.js
  // ═══════════════════════════════════════════════

  var retailer = getRetailer();
  var platform = getPlatform();
  var host = window.location.hostname.replace("www.","").split(".")[0];

  return {
    url: window.location.href,
    retailer: retailer ? retailer.name : (platform ? platform.name : host.charAt(0).toUpperCase() + host.slice(1)),
    title: extractTitle(),
    materialText: extractMaterialText(),
    price: extractPrice(),
    timestamp: Date.now()
  };

})();
