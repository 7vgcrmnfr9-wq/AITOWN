import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const temporary = await mkdtemp(path.join(tmpdir(), 'ody-os-test-'));
process.env.ODY_DATA_DIR = temporary;
const { server } = await import('../server.mjs');
let base;

async function api(route, method = 'GET', body) {
  const response = await fetch(`${base}${route}`, {
    method, headers: body === undefined ? {} : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  return { status: response.status, body: response.status === 204 ? null : await response.json() };
}

try {
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  base = `http://127.0.0.1:${server.address().port}`;

  const initial = await api('/api');
  assert.equal(initial.status, 200);
  assert.deepEqual(initial.body.customers, []);
  assert.equal(initial.body.integrations.icloud, false);
  const classResult = await api('/api/classes', 'POST', { title: 'Maths block', date: '2026-12-01', startTime: '09:00', endTime: '10:00' });
  assert.equal(classResult.status, 201);
  assert.equal(classResult.body.calendarSync.status, 'not_configured');

  const customerResult = await api('/api/customers', 'POST', { name: 'Test Customer', address: '1 Test Street, Brisbane QLD 4000' });
  assert.equal(customerResult.status, 201);
  const customer = customerResult.body;

  const quoteResult = await api('/api/quotes', 'POST', {
    customerId: customer.id, title: 'Driveway clean',
    lineItems: [{ description: 'Pressure wash driveway', quantity: 1, unitPrice: 100 }], discount: 0, gstRate: 0.1
  });
  assert.equal(quoteResult.status, 201);
  assert.equal(quoteResult.body.total, 110);
  const excessiveDiscount = await api('/api/quotes', 'POST', {
    customerId: customer.id, title: 'Invalid discount',
    lineItems: [{ description: 'Wash', quantity: 1, unitPrice: 100 }], discount: 101, gstRate: 0.1
  });
  assert.equal(excessiveDiscount.status, 422);
  assert.equal((await api(`/api/quotes/${quoteResult.body.id}/convert`, 'POST', {})).status, 409);
  const accepted = await api(`/api/quotes/${quoteResult.body.id}`, 'PUT', { status: 'accepted' });
  assert.equal(accepted.body.status, 'accepted');
  const converted = await api(`/api/quotes/${quoteResult.body.id}/convert`, 'POST', {});
  assert.equal(converted.status, 201);
  assert.equal(converted.body.customerId, customer.id);
  assert.equal(converted.body.price, 110);
  assert.equal(converted.body.address, customer.address);
  assert.equal((await api(`/api/quotes/${quoteResult.body.id}/convert`, 'POST', {})).status, 409);
  assert.equal((await api(`/api/jobs/${converted.body.id}`, 'DELETE')).status, 409);

  const partial = await api('/api/payments', 'POST', { jobId: converted.body.id, amount: 40, method: 'Bank transfer' });
  assert.equal(partial.status, 201);
  assert.equal((await api('/api/payments', 'POST', { jobId: converted.body.id, amount: 71 })).status, 422);
  const protectedCustomer = await api(`/api/customers/${customer.id}`, 'DELETE');
  assert.equal(protectedCustomer.status, 409);

  const persisted = await api('/api');
  assert.equal(persisted.body.jobs.length, 1);
  assert.equal(persisted.body.payments.length, 1);
  assert.equal(persisted.body.payments[0].amount, 40);
  assert.equal((await api('/api/customers')).body.length, 1);
  console.log('Passed: empty initialization, quote GST/discount validation, acceptance, conversion, duplicate prevention, partial payment, overpayment guard, linked-record protection, and persistence.');
} finally {
  if (server.listening) await new Promise(resolve => server.close(resolve));
  await rm(temporary, { recursive: true, force: true });
}
