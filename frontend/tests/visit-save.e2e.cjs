// Run against a disposable real backend with REQUIRE_EXTRACTION_DRAFT=true.
// Install Playwright separately and make it available via NODE_PATH if needed.
// ASHA_E2E_BASE_URL=http://127.0.0.1:3000 node frontend/tests/visit-save.e2e.cjs
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { chromium } = require('playwright');

const successText = 'Visit Record Confirmed & Saved!';
const saveName = /Confirm & Save Record/;
const draftKey = 'asha_saathi_draft_visit';

async function startVisit(page, origin, transcript, existingName) {
  await page.goto(`${origin}/record`);
  await page.locator('textarea').first().fill(transcript);
  await page.getByRole('button', { name: /Proceed to Extraction/ }).click();
  if (existingName) {
    await page.getByRole('radio', { name: new RegExp(`^${existingName} \\(#`) }).check();
  } else {
    const createNew = page.getByRole('radio', { name: /Create as New Beneficiary Profile/ });
    await createNew.or(page.getByText('No Prior Records Found')).waitFor();
    if (await createNew.isVisible()) await createNew.check();
  }
  await page.getByRole('checkbox', { name: /Worker Confirmation/ }).check();
  return page.getByRole('button', { name: saveName });
}

async function getHistory(page, origin, beneficiaryId) {
  const response = await page.request.get(`${origin}/api/beneficiaries/${beneficiaryId}/history`);
  assert.equal(response.status(), 200);
  return response.json();
}

async function saveWithLostResponse(page, endpoint, save) {
  let committedResponse;
  await page.route(endpoint, async (route) => {
    committedResponse = await route.fetch({ maxRetries: 0 });
    await route.abort('failed');
  }, { times: 1 });
  await save.click();
  await page.getByRole('button', { name: /Retry Save Record/ }).waitFor();
  assert.equal(committedResponse?.status(), 201);
  return committedResponse.json();
}

async function verifyVisitSave() {
  const { origin, hostname, protocol } = new URL(process.env.ASHA_E2E_BASE_URL || 'http://127.0.0.1:3000');
  assert.ok(protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(hostname),
    'Run this test against a disposable loopback backend');
  const browser = await chromium.launch({ channel: process.env.ASHA_E2E_BROWSER_CHANNEL });
  try {
    const context = await browser.newContext();
    await context.addInitScript(() => sessionStorage.setItem('asha_saathi_lang', 'en-IN'));
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    const endpoint = `${origin}/api/visits`;
    const isVisitPost = (request) => request.url() === endpoint && request.method() === 'POST';
    const requests = [];
    page.on('request', (request) => {
      if (isVisitPost(request)) requests.push(request.postDataJSON().draft_id);
    });

    const suffix = Array.from(randomBytes(6), (byte) => 'abcdefghijklmnopqrstuvwxyz'[byte % 26]).join('');
    const name = `Nila Venkatesh${suffix}`;
    const firstTranscript = `${name}, BP 120/80, weight 54 kg.`;
    const save = await startVisit(page, origin, firstTranscript);
    const firstResponse = page.waitForResponse((response) => isVisitPost(response.request()));
    await save.evaluate((button) => {
      button.click();
      button.click();
    });
    const response = await firstResponse;
    assert.equal(response.status(), 201);
    const firstSave = await response.json();
    await page.getByText(successText, { exact: true }).waitFor();
    assert.equal(await save.count(), 0, 'A completed visit cannot be submitted again');
    assert.deepEqual(requests, [response.request().postDataJSON().draft_id]);
    assert.ok(requests[0]);
    assert.equal(await page.evaluate((key) => sessionStorage.getItem(key), draftKey), null);
    const initialHistory = await getHistory(page, origin, firstSave.beneficiary_id);
    assert.deepEqual(initialHistory.visits.map((visit) => visit.id), [firstSave.visit.id]);
    console.log('PASS: same-turn double activation sends one POST, returns 201, clears the draft and creates one visit');

    const secondTranscript = `${name}, BP 122/82, weight 55 kg.`;
    const secondSave = await startVisit(page, origin, secondTranscript, name);
    const secondResult = await saveWithLostResponse(page, endpoint, secondSave);
    const retry = page.getByRole('button', { name: /Retry Save Record/ });
    assert.equal(requests.length, 2, 'A lost response must not cause an automatic POST retry');
    assert.ok(requests[1] && requests[1] !== requests[0], 'A fresh visit uses a fresh draft ID');
    const stored = await page.evaluate((key) => JSON.parse(sessionStorage.getItem(key)), draftKey);
    assert.equal(stored.draftId, requests[1], 'An unconfirmed save preserves the draft for recovery');

    const retryResponse = page.waitForResponse((res) => isVisitPost(res.request()));
    await retry.click();
    const duplicate = await retryResponse;
    assert.equal(duplicate.status(), 409);
    const error = (await duplicate.json()).detail;
    assert.equal(error.code, 'draft_consumed');
    const checkHistory = page.getByRole('button', { name: 'Check Beneficiary History' });
    await checkHistory.waitFor();
    assert.equal(await page.getByRole('button', { name: /Retry Save/ }).count(), 0);
    assert.equal(await save.count(), 0);
    assert.equal(await page.evaluate((key) => sessionStorage.getItem(key), draftKey), null);
    assert.equal(requests.length, 3);
    assert.equal(requests[2], requests[1]);

    const historyPath = `/beneficiary/${firstSave.beneficiary_id}`;
    await checkHistory.click();
    await page.waitForURL(`${origin}${historyPath}`);
    await page.getByRole('heading', { name: /Visit History.*\(2\)/ }).waitFor();
    const history = await getHistory(page, origin, firstSave.beneficiary_id);
    assert.deepEqual(new Set(history.visits.map((visit) => visit.id)), new Set([firstSave.visit.id, secondResult.visit.id]));
    assert.equal(history.visits.length, 2);
    console.log('PASS: a fresh draft uses a new ID; lost 201 followed by real 409 offers history verification and creates no duplicate');

    const newName = `Kavya Rao${suffix}`;
    const newSave = await startVisit(page, origin, `${newName}, BP 118/79, weight 52 kg.`);
    const newResult = await saveWithLostResponse(page, endpoint, newSave);
    await page.getByRole('button', { name: /Retry Save Record/ }).click();
    await page.getByText(/open the beneficiary’s history from recent beneficiaries/i).waitFor();
    assert.equal(await page.getByRole('button', { name: /Retry Save/ }).count(), 0);
    assert.equal(await page.evaluate((key) => sessionStorage.getItem(key), draftKey), null);
    await page.getByRole('button', { name: /Return to Dashboard/ }).click();
    await page.getByRole('button', { name: new RegExp(`Open profile for ${newName},`) }).click();
    await page.waitForURL(`${origin}/beneficiary/${newResult.beneficiary_id}`);
    await page.getByRole('heading', { name: /Visit History.*\(1\)/ }).waitFor();
    console.log('PASS: for a new beneficiary, the dashboard links to the saved visit history');
  } finally {
    await browser.close();
  }
}

verifyVisitSave().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
