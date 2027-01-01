const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { trackingConfig } = require("../api/tracking-config");

const MATRIZ = "1191784586702069";
const TREINADOR3 = "1363609741532417";

test("returns existing GA4 and only valid public IDs", () => {
  const config = trackingConfig({
    META_PIXEL_ID: MATRIZ,
    GOOGLE_ADS_ID: "AW-123456789",
    GOOGLE_ADS_LEAD_LABEL: "lead_label-1",
    META_CONVERSIONS_API_ACCESS_TOKEN: "must-not-leak",
  });
  assert.equal(config.gaMeasurementId, "G-F2GYK6YC5H");
  assert.equal(config.metaPixelId, MATRIZ);
  assert.equal(config.googleAdsId, "AW-123456789");
  assert.equal(config.googleAdsConversions.lead, "lead_label-1");
  assert.equal(JSON.stringify(config).includes("must-not-leak"), false);
});

test("defaults to both pixels: Matriz primary, Treinador 3 secondary", () => {
  const config = trackingConfig({});
  assert.deepEqual(config.metaPixelIds, [MATRIZ, TREINADOR3]);
  assert.equal(config.metaPixelId, MATRIZ);
});

test("env overrides each pixel and can disable the secondary", () => {
  assert.deepEqual(
    trackingConfig({
      META_PIXEL_ID: "111111111111111",
      META_PIXEL_ID_SECONDARY: "222222222222222",
    }).metaPixelIds,
    ["111111111111111", "222222222222222"],
  );
  assert.deepEqual(
    trackingConfig({ META_PIXEL_ID_SECONDARY: "none" }).metaPixelIds,
    [MATRIZ],
  );
});

test("dedupes when both env vars point to the same pixel", () => {
  assert.deepEqual(
    trackingConfig({
      META_PIXEL_ID: MATRIZ,
      META_PIXEL_ID_SECONDARY: MATRIZ,
    }).metaPixelIds,
    [MATRIZ],
  );
});

test("rejects invented or malformed identifiers", () => {
  const config = trackingConfig({
    META_PIXEL_ID: "pixel",
    META_PIXEL_ID_SECONDARY: "also-not-a-pixel",
    GOOGLE_ADS_ID: "123",
    GOOGLE_ADS_PURCHASE_LABEL: "bad label!",
  });
  // Primario malformado cai no padrao Matriz; secundario malformado e
  // descartado (nao vira o padrao nem um ID inventado).
  assert.deepEqual(config.metaPixelIds, [MATRIZ]);
  assert.equal(config.googleAdsId, null);
  assert.equal(config.googleAdsConversions.purchase, null);
});

test("browser inits each pixel once and tracks once per event", () => {
  for (const file of ["public/assets/tracking.js", "public/assets/site.js"]) {
    const source = fs.readFileSync(path.join(__dirname, "..", file), "utf8");
    assert.match(source, /config\.metaPixelIds/, file);
    assert.match(source, /__rkPixelsInit/, file);
    assert.match(source, /fbq\('init', id\)/, file);
    // Nunca disparar o mesmo evento por pixel: um track alimenta os dois.
    assert.doesNotMatch(source, /forEach\([^)]*fbq\('track'/, file);
  }
});

test("PageView has a single owner and cache-busted loaders", () => {
  const tracking = fs.readFileSync(
    path.join(__dirname, "..", "public/assets/tracking.js"),
    "utf8",
  );
  const site = fs.readFileSync(
    path.join(__dirname, "..", "public/assets/site.js"),
    "utf8",
  );
  assert.match(tracking, /__rkPageViewSent/);
  assert.doesNotMatch(tracking, /!window\.__rkSiteJs\) track\('PageView'/);
  assert.doesNotMatch(site, /trackMetaEvent\('PageView'\)/);
  assert.match(site, /tracking\.js\?v=5/);
  for (const file of ["public/index.html", "public/comecar/index.html"]) {
    assert.match(
      fs.readFileSync(path.join(__dirname, "..", file), "utf8"),
      /site\.js\?v=5/,
      file,
    );
  }
});

test("CompleteRegistration carries test_event_code from Test Events session", () => {
  const read = (file) =>
    fs.readFileSync(path.join(__dirname, "..", file), "utf8");
  const tracking = read("public/assets/tracking.js");
  const site = read("public/assets/site.js");
  const unified = read("public/assets/tema/ruan-unified.js");
  // Codigo validado, guardado na sessao apos consentimento e restaurado
  // na URL apos navegacao interna home -> /comecar.
  assert.match(tracking, /TEST\[A-Za-z0-9_-\]\{1,64\}/);
  assert.match(tracking, /rk-test-event-code/);
  assert.match(tracking, /restoreTestEventCodeInUrl/);
  assert.match(tracking, /test_event_code: testCode/);
  // Fallback sem tracking.js e caminho do onboarding tambem levam o codigo.
  assert.match(site, /test_event_code: testCode/);
  assert.match(unified, /cleanParams\.test_event_code = testCode/);
  assert.match(unified, /options\.test_event_code = testCode/);
  assert.match(unified, /concat\(\['test_event_code'\]\)/);
  // Cache: loaders novos na home e no /comecar.
  for (const file of ["public/index.html", "public/comecar/index.html"]) {
    assert.match(read(file), /ruan-unified\.js\?v=21/, file);
  }
});

test("CompleteRegistration queues until pixel init and fires for duplicate lead", () => {
  const read = (file) =>
    fs.readFileSync(path.join(__dirname, "..", file), "utf8");
  const tracking = read("public/assets/tracking.js");
  const unified = read("public/assets/tema/ruan-unified.js");
  assert.match(tracking, /pendingTracks/);
  assert.match(tracking, /__fromQueue/);
  assert.match(tracking, /'1191784586702069'/);
  assert.match(tracking, /'1363609741532417'/);
  // Conversao nao exige fbq pronto nem e suprimida por duplicate do servidor
  // (dedupe continua por submissionId/event_id).
  assert.match(unified, /enfileira ate o pixel inicializar/);
  assert.match(
    unified,
    /if \(saved\) window\.rkTrack\('onboarding_lead_submit'/,
  );
  assert.doesNotMatch(unified, /saved && !duplicateLead/);
});
