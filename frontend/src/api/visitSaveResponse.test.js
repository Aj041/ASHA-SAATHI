import test from 'node:test';
import assert from 'node:assert/strict';

process.env.VITE_USE_MOCKS = 'false';
const { ApiError, saveVisit } = await import('./client.js');

const payload = {
  draft_id: 'fictional-test-draft',
  confirmed: true,
  create_beneficiary: false,
  visit: { beneficiary_id: 1 },
};

test('saveVisit returns the HTTP 201 response on a single POST', async (t) => {
  const result = { visit: { id: 2 }, beneficiary_id: 1, followups: [] };
  const fetch = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.match(url, /\/api\/visits$/);
    assert.equal(options.method, 'POST');
    assert.deepEqual(JSON.parse(options.body), payload);
    return Response.json(result, { status: 201 });
  });

  assert.deepEqual(await saveVisit(payload), result);
  assert.equal(fetch.mock.callCount(), 1);
});

test('saveVisit passes through draft_consumed without an automatic retry', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ detail: { code: 'draft_consumed' } }, { status: 409 }));

  await assert.rejects(saveVisit(payload), (error) =>
    error instanceof ApiError && error.status === 409 && error.errorCode === 'draft_consumed');
  assert.equal(fetch.mock.callCount(), 1);
});
