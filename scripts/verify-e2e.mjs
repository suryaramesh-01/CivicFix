import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORT = 5099;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const SERVER_DIR = path.join(process.cwd(), 'server');
const TEMP_MONGO_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'civicfix-e2e-'));

const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

async function api(route, { method = 'GET', token = null, body = null } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(`${BASE_URL}${route}`, {
    method,
    headers,
    body: body && !(body instanceof FormData) ? JSON.stringify(body) : body,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, ok: res.ok, data };
}

async function uploadTestImage(complaintId, token, stage, name = 'proof.png') {
  const form = new FormData();
  form.append('file', new Blob([TINY_PNG], { type: 'image/png' }), name);
  form.append('bucket', 'test-media');
  form.append('stage', stage);
  form.append('caption', `${stage} test image`);
  return api(`/api/complaints/${complaintId}/media`, { method: 'POST', token, body: form });
}

async function waitForServer() {
  for (let i = 0; i < 45; i++) {
    try {
      const res = await fetch(`${BASE_URL}/api/health`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error('Server failed to start within 45s.');
}

async function runTests() {
  console.log('[E2E] Starting CivicFix backend on port', PORT);
  const child = spawn(process.execPath, ['index.js'], {
    cwd: SERVER_DIR,
    env: {
      ...process.env,
      PORT: String(PORT),
      MONGO_URI: 'mongodb://127.0.0.1:27099/civicfix_e2e_unavailable',
      MONGO_DATA_DIR: TEMP_MONGO_DIR,
      USE_MEMORY_MONGO_FALLBACK: 'true',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  child.stdout.on('data', (d) => process.stdout.write(`[server] ${d}`));
  child.stderr.on('data', (d) => process.stderr.write(`[server:err] ${d}`));

  try {
    await waitForServer();

    const suffix = Date.now();
    const citizenEmail = `e2e.citizen.${suffix}@example.com`;
    const citizenPass = 'CitizenPass@123';

    // TEST 1: Citizen registers -> logs in -> submits a water complaint -> closes browser -> logs in again -> complaint appears
    const reg = await api('/api/auth/register', {
      method: 'POST',
      body: {
        full_name: 'E2E Test Citizen',
        email: citizenEmail,
        password: citizenPass,
        phone: '+91 9876500000',
        city: 'Chennai',
        state: 'Tamil Nadu',
      },
    });
    assert.equal(reg.status, 201, `Register failed: ${JSON.stringify(reg.data)}`);

    const login1 = await api('/api/auth/login', {
      method: 'POST',
      body: { email: citizenEmail, password: citizenPass },
    });
    assert.equal(login1.status, 200);
    const citizenToken1 = login1.data.token;

    const c1Create = await api('/api/complaints', {
      method: 'POST',
      token: citizenToken1,
      body: {
        title: 'Water pipeline burst near E2E Street',
        description: 'Drinking water leaking heavily since morning.',
        category: 'Water Leakage',
        priority: 'urgent',
        location_name: 'Anna Nagar',
        address: '12, 2nd Ave, Anna Nagar',
        latitude: 13.085,
        longitude: 80.2101,
        contact_name: 'E2E Test Citizen',
        contact_phone: '+91 9876500000',
      },
    });
    assert.equal(c1Create.status, 201);
    const c1Id = c1Create.data.complaint.id;
    const c1Upload = await uploadTestImage(c1Id, citizenToken1, 'evidence', 'leak.png');
    assert.equal(c1Upload.status, 201);

    // Simulate closing browser & logging in again
    const login2 = await api('/api/auth/login', {
      method: 'POST',
      body: { email: citizenEmail, password: citizenPass },
    });
    assert.equal(login2.status, 200);
    const citizenToken2 = login2.data.token;
    const listAfterRelogin = await api('/api/complaints', { token: citizenToken2 });
    assert.ok(listAfterRelogin.data.complaints.some((c) => c.id === c1Id), 'TEST 1 failed: complaint missing after relogin');
    console.log('✓ TEST 1 passed');

    // TEST 2: Citizen submits three complaints -> logs out -> logs in -> all three complaints appear
    const c2Create = await api('/api/complaints', {
      method: 'POST',
      token: citizenToken2,
      body: {
        title: 'Second complaint - Street light out',
        description: 'Three poles dark near park.',
        category: 'Street Light Problems',
        priority: 'medium',
        location_name: 'Adyar',
        address: '5 Canal Rd, Adyar',
        contact_name: 'E2E Test Citizen',
        contact_phone: '+91 9876500000',
      },
    });
    const c3Create = await api('/api/complaints', {
      method: 'POST',
      token: citizenToken2,
      body: {
        title: 'Third complaint - Pothole',
        description: 'Deep pothole near bus stop.',
        category: 'Road Damage',
        priority: 'high',
        location_name: 'T. Nagar',
        address: '20 Usman Rd, T. Nagar',
        contact_name: 'E2E Test Citizen',
        contact_phone: '+91 9876500000',
      },
    });
    assert.equal(c2Create.status, 201);
    assert.equal(c3Create.status, 201);

    const login3 = await api('/api/auth/login', {
      method: 'POST',
      body: { email: citizenEmail, password: citizenPass },
    });
    const citizenToken3 = login3.data.token;
    const threeList = await api('/api/complaints', { token: citizenToken3 });
    assert.equal(threeList.data.complaints.length, 3, 'TEST 2 failed: expected 3 complaints');
    console.log('✓ TEST 2 passed');

    // TEST 3: Admin logs in -> sees submitted complaint -> approves -> assigns water department staff
    const adminLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'admin@civicfix.gov', password: 'Admin@12345', portalRole: 'admin' },
    });
    assert.equal(adminLogin.status, 200);
    const adminToken = adminLogin.data.token;

    const adminList = await api('/api/complaints', { token: adminToken });
    assert.ok(adminList.data.complaints.some((c) => c.id === c1Id), 'Admin cannot see submitted complaint');

    const [deptsRes, usersRes] = await Promise.all([
      api('/api/admin/departments', { token: adminToken }),
      api('/api/admin/users?role=staff', { token: adminToken }),
    ]);
    const waterDept = deptsRes.data.departments.find((d) => d.code === 'WATER');
    const staffMember = usersRes.data.users.find((u) => u.email === 'staff@civicfix.gov');
    assert.ok(waterDept && staffMember, 'Seeded Water dept or staff missing');

    const reviewRes = await api(`/api/complaints/${c1Id}/transition`, {
      method: 'POST',
      token: adminToken,
      body: { newStatus: 'Under Review', remarks: 'Reviewing water leak evidence.' },
    });
    assert.equal(reviewRes.status, 200);

    const approveRes = await api(`/api/complaints/${c1Id}/transition`, {
      method: 'POST',
      token: adminToken,
      body: { newStatus: 'Approved', remarks: 'Approved for water department.' },
    });
    assert.equal(approveRes.status, 200);

    const assignRes = await api(`/api/complaints/${c1Id}/transition`, {
      method: 'POST',
      token: adminToken,
      body: {
        newStatus: 'Assigned',
        departmentId: waterDept.id,
        staffId: staffMember.id,
        remarks: 'Assigned to Water Department crew.',
      },
    });
    assert.equal(assignRes.status, 200);
    assert.equal(assignRes.data.complaint.status, 'Assigned');
    console.log('✓ TEST 3 passed');

    // TEST 4: Staff logs in -> sees assigned complaint -> starts work -> uploads progress images
    const staffLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'staff@civicfix.gov', password: 'Staff@12345', portalRole: 'staff' },
    });
    assert.equal(staffLogin.status, 200);
    const staffToken = staffLogin.data.token;

    const staffAssigned = await api('/api/complaints', { token: staffToken });
    assert.ok(staffAssigned.data.complaints.some((c) => c.id === c1Id));

    const startRes = await api(`/api/complaints/${c1Id}/transition`, {
      method: 'POST',
      token: staffToken,
      body: { newStatus: 'Ongoing', remarks: 'Excavation started at site.' },
    });
    assert.equal(startRes.status, 200);

    const progMedia = await uploadTestImage(c1Id, staffToken, 'progress', 'progress.png');
    assert.equal(progMedia.status, 201);
    const progRes = await api(`/api/complaints/${c1Id}/progress`, {
      method: 'POST',
      token: staffToken,
      body: { work_description: 'Pipe exposed and collar prepared', progress_percent: 60, media_ids: [progMedia.data.media.id] },
    });
    assert.equal(progRes.status, 201);
    console.log('✓ TEST 4 passed');

    // TEST 5: Staff completes work -> uploads resolution evidence -> submits for verification
    const afterImg = await uploadTestImage(c1Id, staffToken, 'after', 'after.png');
    assert.equal(afterImg.status, 201);

    const submitRes = await api(`/api/complaints/${c1Id}/transition`, {
      method: 'POST',
      token: staffToken,
      body: {
        newStatus: 'Resolution Submitted',
        remarks: 'New collar installed and line pressure tested at 4 bar.',
        progressImagePaths: [afterImg.data.media.signedUrl],
      },
    });
    assert.equal(submitRes.status, 200);
    assert.equal(submitRes.data.complaint.status, 'Resolution Submitted');
    console.log('✓ TEST 5 passed');

    // TEST 6: Admin verifies resolution -> status becomes RESOLVED -> citizen receives notification
    const verifyRes = await api(`/api/complaints/${c1Id}/transition`, {
      method: 'POST',
      token: adminToken,
      body: { newStatus: 'Resolved', remarks: 'After-work photos verified.' },
    });
    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.data.complaint.status, 'Resolved');

    const citNotifs = await api('/api/notifications', { token: citizenToken3 });
    assert.ok(citNotifs.data.notifications.some((n) => n.complaint_id === c1Id && n.title.includes('Resolved')));
    console.log('✓ TEST 6 passed');

    // TEST 7: Citizen confirms problem solved -> gives rating -> complaint becomes CLOSED
    const confirmYes = await api(`/api/complaints/${c1Id}/confirm`, {
      method: 'POST',
      token: citizenToken3,
      body: { solved: true, rating: 5, comments: 'Water pressure restored and road patched!' },
    });
    assert.equal(confirmYes.status, 200);
    assert.equal(confirmYes.data.complaint.status, 'Closed');
    assert.ok(confirmYes.data.complaint.closed_at);
    console.log('✓ TEST 7 passed');

    // TEST 8: Citizen says problem is not solved -> complaint becomes REOPENED -> admin receives notification
    const c2Id = c2Create.data.complaint.id;
    await api(`/api/complaints/${c2Id}/transition`, {
      method: 'POST',
      token: adminToken,
      body: { newStatus: 'Assigned', departmentId: waterDept.id, staffId: staffMember.id, remarks: 'Assigned' },
    });
    await api(`/api/complaints/${c2Id}/transition`, {
      method: 'POST',
      token: staffToken,
      body: { newStatus: 'Ongoing', remarks: 'Started work' },
    });
    const c2After = await uploadTestImage(c2Id, staffToken, 'after', 'c2after.png');
    await api(`/api/complaints/${c2Id}/transition`, {
      method: 'POST',
      token: staffToken,
      body: { newStatus: 'Resolution Submitted', remarks: 'Replaced bulb', progressImagePaths: [c2After.data.media.signedUrl] },
    });
    await api(`/api/complaints/${c2Id}/transition`, {
      method: 'POST',
      token: adminToken,
      body: { newStatus: 'Resolved', remarks: 'Verified' },
    });

    const confirmNo = await api(`/api/complaints/${c2Id}/confirm`, {
      method: 'POST',
      token: citizenToken3,
      body: { solved: false, reason: 'Street light still flickers off after 10 minutes.' },
    });
    assert.equal(confirmNo.status, 200);
    assert.equal(confirmNo.data.complaint.status, 'Reopened');

    const adminNotifs = await api('/api/notifications', { token: adminToken });
    assert.ok(adminNotifs.data.notifications.some((n) => n.complaint_id === c2Id && n.type === 'reopened'));
    console.log('✓ TEST 8 passed');

    // TEST 9 & TEST 10: Refresh / login from another device/browser and verify all persisted data remains saved
    const otherDeviceLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: citizenEmail, password: citizenPass },
    });
    assert.equal(otherDeviceLogin.status, 200);
    const otherDeviceToken = otherDeviceLogin.data.token;

    const c1Detail = await api(`/api/complaints/${c1Id}`, { token: otherDeviceToken });
    assert.equal(c1Detail.status, 200);
    assert.equal(c1Detail.data.complaint.status, 'Closed');
    assert.ok(c1Detail.data.history.length >= 6, 'Expected full persistent status history');
    assert.ok(c1Detail.data.media.length >= 3, 'Expected persisted citizen + staff + resolution media');
    assert.equal(c1Detail.data.feedback.rating, 5);

    const analyticsRes = await api('/api/admin/analytics', { token: adminToken });
    assert.equal(analyticsRes.status, 200);
    assert.ok(analyticsRes.data.summary.closed >= 1);
    assert.ok(analyticsRes.data.summary.reopened >= 1);
    console.log('✓ TEST 9 & TEST 10 passed');
    console.log('ALL 10 E2E SCENARIOS PASSED!');
  } finally {
    child.kill('SIGTERM');
    await new Promise((r) => setTimeout(r, 800));
    try {
      fs.rmSync(TEMP_MONGO_DIR, { recursive: true, force: true });
    } catch {
      // Ignore Windows file-lock delay on temp dir cleanup
    }
  }
}

runTests().catch((err) => {
  console.error('E2E FAILED:', err);
  process.exit(1);
});
