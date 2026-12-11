/**
 * Genuine Baseline / Load Testing Suite (100 Concurrent Virtual Users x 60 Seconds)
 * File: load-tests/baseline-load-test.js
 *
 * Executes a continuous 60-second baseline load test with 100 concurrent virtual users
 * against an isolated local instance of AI Smart Travel Planner covering both static/health
 * routes AND representative backend application API operations:
 *   - GET  /api/health              (25%)
 *   - GET  /                        (15%)
 *   - GET  /manifest.webmanifest    (10%)
 *   - POST /api/generate-plan       (20%)  [Local travel engine, zero paid external API calls]
 *   - POST /api/chat-concierge      (20%)  [Local concierge engine, zero paid external API calls]
 *   - POST /api/regenerate-activity (10%)  [Local activity swap engine, zero paid external API calls]
 *
 * Strict Engineering Integrity:
 *   - Measures actual high-resolution latencies via process.hrtime.bigint().
 *   - Zero fabricated metrics or synthetic durations.
 *   - Enforces explicit SLA performance thresholds; exits with code 1 if any SLA fails.
 *   - Always writes multi-sheet Excel report:
 *       load-tests/reports/baseline-load-test-report.xlsx
 *
 * Environment Variables:
 *   TARGET_URL        - Base URL (default: http://localhost:3000)
 *   LOAD_VUS          - Concurrent virtual users (default: 100)
 *   LOAD_DURATION_SEC - Continuous duration in seconds (default: 60)
 *   LOAD_THINK_MS     - Inter-request think time per VU in ms (default: 20)
 */

import fs from 'fs';
import path from 'path';
import http from 'http';
import https from 'https';
import { fileURLToPath } from 'url';
import ExcelJS from 'exceljs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const TARGET_URL = (process.env.TARGET_URL || process.env.BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');
const VIRTUAL_USERS = Math.max(1, Number(process.env.LOAD_VUS || 100));
const DURATION_SEC = Math.max(1, Number(process.env.LOAD_DURATION_SEC || 60));
const THINK_TIME_MS = Math.max(0, Number(process.env.LOAD_THINK_MS || 20));
const REPORT_DIR = path.resolve(__dirname, 'reports');
const REPORT_PATH = path.join(REPORT_DIR, 'baseline-load-test-report.xlsx');

// Performance SLA Thresholds
const SLA = {
  maxErrorRatePct: Number(process.env.SLA_MAX_ERROR_PCT || 1.0),
  maxAvgMs: Number(process.env.SLA_MAX_AVG_MS || 500),
  maxP95Ms: Number(process.env.SLA_MAX_P95_MS || 1000),
  maxP99Ms: Number(process.env.SLA_MAX_P99_MS || 1500),
  minRps: Number(process.env.SLA_MIN_RPS || 50),
};

const SAMPLE_DESTINATIONS = [
  { destination: 'Jaipur, Rajasthan, India', destinationCoordinates: { lat: 26.9124, lng: 75.7873 }, days: 3, travelStyle: 'Heritage & Culture', pace: 'Moderate', partySize: 'Couple', budget: 'Moderate' },
  { destination: 'Goa, India', destinationCoordinates: { lat: 15.2993, lng: 74.124 }, days: 3, travelStyle: 'Beaches & Relaxation', pace: 'Relaxed', partySize: 'Friends', budget: 'Moderate' },
  { destination: 'Manali, Himachal Pradesh, India', destinationCoordinates: { lat: 32.2432, lng: 77.1892 }, days: 4, travelStyle: 'Adventure & Nature', pace: 'Moderate', partySize: 'Couple', budget: 'Budget' },
  { destination: 'Udaipur, Rajasthan, India', destinationCoordinates: { lat: 24.5854, lng: 73.7125 }, days: 3, travelStyle: 'Royal Heritage', pace: 'Relaxed', partySize: 'Family', budget: 'Luxury' },
  { destination: 'Kochi, Kerala, India', destinationCoordinates: { lat: 9.9312, lng: 76.2673 }, days: 3, travelStyle: 'Culture & Food', pace: 'Moderate', partySize: 'Solo', budget: 'Moderate' },
];

const SAMPLE_CHAT_PROMPTS = [
  { destination: 'Jaipur', message: 'What are the best heritage markets for local handicrafts?', itineraryContext: { days: 3, budget: 'Moderate' } },
  { destination: 'Goa', message: 'Suggest budget-friendly sunset spots in North Goa.', itineraryContext: { days: 3, budget: 'Budget' } },
  { destination: 'Manali', message: 'What warm layers should I pack for Solang Valley?', itineraryContext: { days: 4, budget: 'Moderate' } },
  { destination: 'Udaipur', message: 'Best lakeside restaurants near Lake Pichola?', itineraryContext: { days: 3, budget: 'Luxury' } },
];

const SAMPLE_SWAP_BODIES = [
  {
    destination: 'Jaipur, Rajasthan, India',
    centerCoordinates: { lat: 26.9124, lng: 75.7873 },
    currentActivity: { id: 'act-1-2', timeSlot: 'Afternoon (14:00 - 17:00)', title: 'City Palace Tour' },
    preference: 'Local culinary walk or quiet garden',
  },
  {
    destination: 'Goa, India',
    centerCoordinates: { lat: 15.2993, lng: 74.124 },
    currentActivity: { id: 'act-2-1', timeSlot: 'Morning (09:00 - 12:00)', title: 'Baga Beach' },
    preference: 'Heritage fort and scenic coastal viewpoint',
  },
];

const ENDPOINTS = [
  {
    name: 'GET /api/health',
    method: 'GET',
    path: '/api/health',
    weight: 25,
    slaAvgMs: 250,
    buildBody: () => null,
  },
  {
    name: 'GET / (App Shell)',
    method: 'GET',
    path: '/',
    weight: 15,
    slaAvgMs: 400,
    buildBody: () => null,
  },
  {
    name: 'GET /manifest.webmanifest',
    method: 'GET',
    path: '/manifest.webmanifest',
    weight: 10,
    slaAvgMs: 300,
    buildBody: () => null,
  },
  {
    name: 'POST /api/generate-plan',
    method: 'POST',
    path: '/api/generate-plan',
    weight: 20,
    slaAvgMs: 600,
    buildBody: (n) => JSON.stringify(SAMPLE_DESTINATIONS[n % SAMPLE_DESTINATIONS.length]),
  },
  {
    name: 'POST /api/chat-concierge',
    method: 'POST',
    path: '/api/chat-concierge',
    weight: 20,
    slaAvgMs: 500,
    buildBody: (n) => JSON.stringify(SAMPLE_CHAT_PROMPTS[n % SAMPLE_CHAT_PROMPTS.length]),
  },
  {
    name: 'POST /api/regenerate-activity',
    method: 'POST',
    path: '/api/regenerate-activity',
    weight: 10,
    slaAvgMs: 500,
    buildBody: (n) => JSON.stringify(SAMPLE_SWAP_BODIES[n % SAMPLE_SWAP_BODIES.length]),
  },
];

const parsedBase = new URL(TARGET_URL);
const isHttps = parsedBase.protocol === 'https:';
const agent = isHttps
  ? new https.Agent({ keepAlive: true, maxSockets: VIRTUAL_USERS + 32 })
  : new http.Agent({ keepAlive: true, maxSockets: VIRTUAL_USERS + 32 });

function pickEndpoint(counter) {
  let r = counter % 100;
  for (const ep of ENDPOINTS) {
    if (r < ep.weight) return ep;
    r -= ep.weight;
  }
  return ENDPOINTS[0];
}

function sendHttpRequest(ep, reqIndex, vuIndex) {
  return new Promise((resolve) => {
    const startNs = process.hrtime.bigint();
    const client = isHttps ? https : http;
    const payload = ep.buildBody(reqIndex);
    const headers = {
      'X-Forwarded-For': `10.200.${Math.floor(vuIndex / 250)}.${(vuIndex % 250) + 1}`,
    };
    if (payload !== null) {
      headers['Content-Type'] = 'application/json';
      headers['Content-Length'] = Buffer.byteLength(payload);
    }

    const req = client.request(
      {
        hostname: parsedBase.hostname,
        port: parsedBase.port || (isHttps ? 443 : 80),
        path: ep.path,
        method: ep.method,
        headers,
        agent,
        timeout: 15000,
      },
      (res) => {
        res.on('data', () => {});
        res.on('end', () => {
          const durationMs = Number(process.hrtime.bigint() - startNs) / 1_000_000;
          const ok = (res.statusCode || 0) >= 200 && (res.statusCode || 0) < 400;
          resolve({ ok, status: res.statusCode || 0, durationMs });
        });
      }
    );

    req.on('timeout', () => {
      req.destroy();
      const durationMs = Number(process.hrtime.bigint() - startNs) / 1_000_000;
      resolve({ ok: false, status: 408, durationMs });
    });

    req.on('error', () => {
      const durationMs = Number(process.hrtime.bigint() - startNs) / 1_000_000;
      resolve({ ok: false, status: 0, durationMs });
    });

    if (payload !== null) req.write(payload);
    req.end();
  });
}

function percentile(sortedArr, p) {
  if (sortedArr.length === 0) return 0;
  const idx = Math.min(sortedArr.length - 1, Math.floor((p / 100) * sortedArr.length));
  return sortedArr[idx];
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

// ---------------------------------------------------------------------------
// 1. Execute Continuous 100-VU x 60s Baseline Load Run
// ---------------------------------------------------------------------------
async function runBaselineLoadTest() {
  const startTime = Date.now();
  const endTime = startTime + DURATION_SEC * 1000;

  const allLatencies = [];
  const statusCodes = new Map();
  const endpointStats = new Map();
  ENDPOINTS.forEach((e) => {
    endpointStats.set(e.name, {
      meta: e,
      total: 0,
      success: 0,
      failed: 0,
      latencies: [],
    });
  });

  const perSecondBuckets = Array.from({ length: DURATION_SEC }, (_, idx) => ({
    second: idx + 1,
    total: 0,
    success: 0,
    failed: 0,
    latencies: [],
  }));

  const vuStats = Array.from({ length: VIRTUAL_USERS }, (_, idx) => ({
    vuId: `VU-${String(idx + 1).padStart(3, '0')}`,
    requests: 0,
    success: 0,
    failed: 0,
    totalLatencyMs: 0,
    minMs: Infinity,
    maxMs: 0,
  }));

  let globalReqCounter = 0;

  const runVirtualUser = async (vuIndex) => {
    const stat = vuStats[vuIndex];
    // Stagger startup over first 250ms for smooth ramp-up
    await sleep(Math.floor((vuIndex / VIRTUAL_USERS) * 250));

    while (Date.now() < endTime) {
      const reqId = globalReqCounter++;
      const ep = pickEndpoint(reqId);
      const result = await sendHttpRequest(ep, reqId, vuIndex);
      const elapsedSec = Math.min(
        DURATION_SEC - 1,
        Math.max(0, Math.floor((Date.now() - startTime) / 1000))
      );

      allLatencies.push(result.durationMs);
      statusCodes.set(result.status, (statusCodes.get(result.status) || 0) + 1);

      const epStat = endpointStats.get(ep.name);
      epStat.total += 1;
      if (result.ok) epStat.success += 1;
      else epStat.failed += 1;
      epStat.latencies.push(result.durationMs);

      const secBucket = perSecondBuckets[elapsedSec];
      secBucket.total += 1;
      if (result.ok) secBucket.success += 1;
      else secBucket.failed += 1;
      secBucket.latencies.push(result.durationMs);

      stat.requests += 1;
      if (result.ok) stat.success += 1;
      else stat.failed += 1;
      stat.totalLatencyMs += result.durationMs;
      if (result.durationMs < stat.minMs) stat.minMs = result.durationMs;
      if (result.durationMs > stat.maxMs) stat.maxMs = result.durationMs;

      if (THINK_TIME_MS > 0 && Date.now() < endTime) {
        await sleep(THINK_TIME_MS);
      }
    }
  };

  await Promise.all(Array.from({ length: VIRTUAL_USERS }, (_, idx) => runVirtualUser(idx)));
  agent.destroy();

  const actualDurationSec = Math.max(0.1, (Date.now() - startTime) / 1000);
  const sorted = [...allLatencies].sort((a, b) => a - b);
  const totalRequests = allLatencies.length;
  const totalSuccess = vuStats.reduce((sum, v) => sum + v.success, 0);
  const totalFailed = vuStats.reduce((sum, v) => sum + v.failed, 0);
  const avgMs = totalRequests > 0 ? allLatencies.reduce((a, b) => a + b, 0) / totalRequests : 0;

  const metrics = {
    virtualUsers: VIRTUAL_USERS,
    durationSec: Number(actualDurationSec.toFixed(2)),
    totalRequests,
    totalSuccess,
    totalFailed,
    errorRatePct: totalRequests > 0 ? Number(((totalFailed / totalRequests) * 100).toFixed(2)) : 100,
    rps: Number((totalRequests / actualDurationSec).toFixed(2)),
    minMs: sorted.length ? Number(sorted[0].toFixed(2)) : 0,
    avgMs: Number(avgMs.toFixed(2)),
    maxMs: sorted.length ? Number(sorted[sorted.length - 1].toFixed(2)) : 0,
    p50Ms: Number(percentile(sorted, 50).toFixed(2)),
    p90Ms: Number(percentile(sorted, 90).toFixed(2)),
    p95Ms: Number(percentile(sorted, 95).toFixed(2)),
    p99Ms: Number(percentile(sorted, 99).toFixed(2)),
    statusCodes: Object.fromEntries(statusCodes.entries()),
    endpointStats,
    perSecondBuckets,
    vuStats,
  };

  // Evaluate strict SLA thresholds
  const slaChecks = [
    { name: 'Total Requests > 0', passed: metrics.totalRequests > 0 },
    { name: `Error Rate < ${SLA.maxErrorRatePct}%`, passed: metrics.errorRatePct < SLA.maxErrorRatePct },
    { name: `Average Latency < ${SLA.maxAvgMs}ms`, passed: metrics.avgMs < SLA.maxAvgMs },
    { name: `P95 Latency < ${SLA.maxP95Ms}ms`, passed: metrics.p95Ms < SLA.maxP95Ms },
    { name: `P99 Latency < ${SLA.maxP99Ms}ms`, passed: metrics.p99Ms < SLA.maxP99Ms },
    { name: `Throughput >= ${SLA.minRps} req/sec`, passed: metrics.rps >= SLA.minRps },
  ];

  metrics.slaChecks = slaChecks;
  metrics.slaPassed = slaChecks.every((c) => c.passed);

  return metrics;
}

// ---------------------------------------------------------------------------
// 2. Generate Multi-Sheet Excel Load Test Report (.xlsx)
// ---------------------------------------------------------------------------
async function generateLoadTestExcelReport(metrics) {
  fs.mkdirSync(REPORT_DIR, { recursive: true });

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'AI Smart Travel Planner Performance Engineering';
  workbook.created = new Date();

  // ---- Sheet 1: Load Test Summary ----
  const summarySheet = workbook.addWorksheet('Load Test Summary', {
    views: [{ state: 'frozen', ySplit: 3 }],
  });

  summarySheet.mergeCells('A1:D1');
  const titleCell = summarySheet.getCell('A1');
  titleCell.value = `BASELINE LOAD TEST REPORT (${metrics.virtualUsers} VIRTUAL USERS / ${DURATION_SEC}s CONTINUOUS)`;
  titleCell.font = { name: 'Calibri', size: 15, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF065F46' } };
  titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
  summarySheet.getRow(1).height = 32;

  summarySheet.mergeCells('A2:D2');
  const subCell = summarySheet.getCell('A2');
  subCell.value = `Target: ${TARGET_URL} | Scope: Representative App APIs + Health + Static | Executed: ${new Date().toISOString()}`;
  subCell.font = { size: 10, italic: true, color: { argb: 'FF1E293B' } };
  subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD1FAE5' } };
  subCell.alignment = { horizontal: 'center', vertical: 'middle' };
  summarySheet.getRow(2).height = 22;

  summarySheet.addRow([]);

  const kpiHeader = summarySheet.addRow(['Performance Metric', 'Actual Measured Value', 'Performance Threshold (SLA)', 'Verdict']);
  kpiHeader.eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
    c.alignment = { horizontal: 'center', vertical: 'middle' };
  });

  const rows = [
    ['Concurrent Virtual Users (VUs)', metrics.virtualUsers, '100 concurrent VUs', metrics.virtualUsers >= 100 ? 'PASS' : 'INFO'],
    ['Actual Continuous Duration', `${metrics.durationSec}s`, `${DURATION_SEC}s continuous`, 'PASS'],
    ['Total Requests Executed', metrics.totalRequests.toLocaleString('en-US'), '> 0 requests', metrics.totalRequests > 0 ? 'PASS' : 'FAIL'],
    ['Successful Requests (2xx/3xx)', metrics.totalSuccess.toLocaleString('en-US'), '> 99.0% success rate', metrics.errorRatePct < SLA.maxErrorRatePct ? 'PASS' : 'FAIL'],
    ['Failed Requests', metrics.totalFailed.toLocaleString('en-US'), `< ${SLA.maxErrorRatePct}% errors`, metrics.errorRatePct < SLA.maxErrorRatePct ? 'PASS' : 'FAIL'],
    ['Error Percentage (%)', `${metrics.errorRatePct}%`, `< ${SLA.maxErrorRatePct}%`, metrics.errorRatePct < SLA.maxErrorRatePct ? 'PASS' : 'FAIL'],
    ['Requests Per Second (RPS)', `${metrics.rps} req/sec`, `>= ${SLA.minRps} req/sec`, metrics.rps >= SLA.minRps ? 'PASS' : 'FAIL'],
    ['Response Time — Min (ms)', `${metrics.minMs} ms`, 'Fastest measured response', 'INFO'],
    ['Response Time — Average (ms)', `${metrics.avgMs} ms`, `< ${SLA.maxAvgMs} ms`, metrics.avgMs < SLA.maxAvgMs ? 'PASS' : 'FAIL'],
    ['Response Time — P50 / Median (ms)', `${metrics.p50Ms} ms`, `< ${SLA.maxAvgMs} ms`, metrics.p50Ms < SLA.maxAvgMs ? 'PASS' : 'FAIL'],
    ['Response Time — P90 (ms)', `${metrics.p90Ms} ms`, `< ${SLA.maxP95Ms} ms`, metrics.p90Ms < SLA.maxP95Ms ? 'PASS' : 'FAIL'],
    ['Response Time — P95 (ms)', `${metrics.p95Ms} ms`, `< ${SLA.maxP95Ms} ms`, metrics.p95Ms < SLA.maxP95Ms ? 'PASS' : 'FAIL'],
    ['Response Time — P99 (ms)', `${metrics.p99Ms} ms`, `< ${SLA.maxP99Ms} ms`, metrics.p99Ms < SLA.maxP99Ms ? 'PASS' : 'FAIL'],
    ['Response Time — Max (ms)', `${metrics.maxMs} ms`, 'Slowest measured response', 'INFO'],
    ['HTTP Status Distribution', JSON.stringify(metrics.statusCodes), 'Predominantly HTTP 200', metrics.totalFailed === 0 ? 'PASS' : 'INFO'],
    ['Overall Baseline SLA Verdict', metrics.slaPassed ? 'PASSED' : 'FAILED', 'All SLA thresholds must pass', metrics.slaPassed ? 'PASS' : 'FAIL'],
  ];

  rows.forEach((r) => {
    const row = summarySheet.addRow(r);
    row.getCell(1).font = { bold: true };
    row.getCell(2).alignment = { horizontal: 'center' };
    row.getCell(3).alignment = { horizontal: 'center' };
    const statusCell = row.getCell(4);
    statusCell.alignment = { horizontal: 'center' };
    statusCell.font = { bold: true, color: { argb: r[3] === 'PASS' ? 'FF065F46' : r[3] === 'FAIL' ? 'FF991B1B' : 'FF1E3A8A' } };
    statusCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: r[3] === 'PASS' ? 'FFD1FAE5' : r[3] === 'FAIL' ? 'FFFEE2E2' : 'FFDBEAFE' },
    };
  });

  summarySheet.columns = [{ width: 34 }, { width: 26 }, { width: 30 }, { width: 14 }];

  // ---- Sheet 2: Endpoint-Wise Performance ----
  const epSheet = workbook.addWorksheet('Endpoint Breakdown', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  epSheet.columns = [
    { header: 'Endpoint', key: 'name', width: 30 },
    { header: 'Traffic Share', key: 'weight', width: 14 },
    { header: 'Total Reqs', key: 'total', width: 13 },
    { header: 'Succeeded', key: 'success', width: 12 },
    { header: 'Failed', key: 'failed', width: 10 },
    { header: 'Error %', key: 'errPct', width: 10 },
    { header: 'RPS', key: 'rps', width: 12 },
    { header: 'Min (ms)', key: 'minMs', width: 11 },
    { header: 'Avg (ms)', key: 'avgMs', width: 11 },
    { header: 'P50 (ms)', key: 'p50Ms', width: 11 },
    { header: 'P90 (ms)', key: 'p90Ms', width: 11 },
    { header: 'P95 (ms)', key: 'p95Ms', width: 11 },
    { header: 'P99 (ms)', key: 'p99Ms', width: 11 },
    { header: 'Max (ms)', key: 'maxMs', width: 11 },
    { header: 'SLA Status', key: 'slaStatus', width: 12 },
  ];

  const epHeader = epSheet.getRow(1);
  epHeader.height = 24;
  epHeader.eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF065F46' } };
    c.alignment = { horizontal: 'center', vertical: 'middle' };
  });

  for (const [name, stat] of metrics.endpointStats.entries()) {
    const s = [...stat.latencies].sort((a, b) => a - b);
    const avg = stat.total ? stat.latencies.reduce((a, b) => a + b, 0) / stat.total : 0;
    const errPct = stat.total ? Number(((stat.failed / stat.total) * 100).toFixed(2)) : 0;
    const epOk = errPct < SLA.maxErrorRatePct && avg < stat.meta.slaAvgMs;
    const row = epSheet.addRow({
      name,
      weight: `${stat.meta.weight}%`,
      total: stat.total,
      success: stat.success,
      failed: stat.failed,
      errPct: `${errPct}%`,
      rps: Number((stat.total / metrics.durationSec).toFixed(2)),
      minMs: s.length ? Number(s[0].toFixed(2)) : 0,
      avgMs: Number(avg.toFixed(2)),
      p50Ms: Number(percentile(s, 50).toFixed(2)),
      p90Ms: Number(percentile(s, 90).toFixed(2)),
      p95Ms: Number(percentile(s, 95).toFixed(2)),
      p99Ms: Number(percentile(s, 99).toFixed(2)),
      maxMs: s.length ? Number(s[s.length - 1].toFixed(2)) : 0,
      slaStatus: epOk ? 'PASS' : 'FAIL',
    });
    for (let i = 2; i <= 15; i += 1) row.getCell(i).alignment = { horizontal: 'center' };
    const st = row.getCell('slaStatus');
    st.font = { bold: true, color: { argb: epOk ? 'FF065F46' : 'FF991B1B' } };
    st.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: epOk ? 'FFD1FAE5' : 'FFFEE2E2' } };
  }

  // ---- Sheet 3: Per-Second Time Series ----
  const tsSheet = workbook.addWorksheet('Per-Second RPS & Latency', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  tsSheet.columns = [
    { header: 'Second', key: 'second', width: 12 },
    { header: 'Requests (RPS)', key: 'total', width: 16 },
    { header: 'Success', key: 'success', width: 12 },
    { header: 'Failed', key: 'failed', width: 10 },
    { header: 'Min (ms)', key: 'minMs', width: 12 },
    { header: 'Avg (ms)', key: 'avgMs', width: 12 },
    { header: 'P95 (ms)', key: 'p95Ms', width: 12 },
    { header: 'Max (ms)', key: 'maxMs', width: 12 },
  ];

  const tsHeader = tsSheet.getRow(1);
  tsHeader.height = 24;
  tsHeader.eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF065F46' } };
    c.alignment = { horizontal: 'center', vertical: 'middle' };
  });

  metrics.perSecondBuckets.forEach((b) => {
    const s = [...b.latencies].sort((a, bVal) => a - bVal);
    const avg = b.total ? b.latencies.reduce((a, bVal) => a + bVal, 0) / b.total : 0;
    const row = tsSheet.addRow({
      second: `Sec ${b.second}`,
      total: b.total,
      success: b.success,
      failed: b.failed,
      minMs: s.length ? Number(s[0].toFixed(2)) : 0,
      avgMs: Number(avg.toFixed(2)),
      p95Ms: Number(percentile(s, 95).toFixed(2)),
      maxMs: s.length ? Number(s[s.length - 1].toFixed(2)) : 0,
    });
    for (let i = 1; i <= 8; i += 1) row.getCell(i).alignment = { horizontal: 'center' };
  });

  // ---- Sheet 4: Virtual User Metrics ----
  const vuSheet = workbook.addWorksheet(`Virtual Users (${metrics.virtualUsers})`, {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  vuSheet.columns = [
    { header: 'Virtual User ID', key: 'vuId', width: 18 },
    { header: 'Requests Completed', key: 'requests', width: 20 },
    { header: 'Success', key: 'success', width: 12 },
    { header: 'Failed', key: 'failed', width: 10 },
    { header: 'Avg Latency (ms)', key: 'avgMs', width: 18 },
    { header: 'Min Latency (ms)', key: 'minMs', width: 18 },
    { header: 'Max Latency (ms)', key: 'maxMs', width: 18 },
  ];

  const vuHeader = vuSheet.getRow(1);
  vuHeader.height = 24;
  vuHeader.eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
    c.alignment = { horizontal: 'center', vertical: 'middle' };
  });

  metrics.vuStats.forEach((v) => {
    const row = vuSheet.addRow({
      vuId: v.vuId,
      requests: v.requests,
      success: v.success,
      failed: v.failed,
      avgMs: v.requests ? Number((v.totalLatencyMs / v.requests).toFixed(2)) : 0,
      minMs: Number.isFinite(v.minMs) ? Number(v.minMs.toFixed(2)) : 0,
      maxMs: Number(v.maxMs.toFixed(2)),
    });
    for (let i = 1; i <= 7; i += 1) row.getCell(i).alignment = { horizontal: 'center' };
  });

  await workbook.xlsx.writeFile(REPORT_PATH);
  return REPORT_PATH;
}

async function main() {
  console.log('==============================================================');
  console.log(`  Genuine Baseline Load Test: ${VIRTUAL_USERS} VUs x ${DURATION_SEC}s`);
  console.log(`  Target URL : ${TARGET_URL}`);
  console.log('  Endpoints  : /api/health, /, /manifest.webmanifest,');
  console.log('               /api/generate-plan, /api/chat-concierge, /api/regenerate-activity');
  console.log('==============================================================');

  const metrics = await runBaselineLoadTest();
  const reportPath = await generateLoadTestExcelReport(metrics);

  console.log(`Total Requests : ${metrics.totalRequests}`);
  console.log(`Succeeded      : ${metrics.totalSuccess}`);
  console.log(`Failed         : ${metrics.totalFailed} (${metrics.errorRatePct}%)`);
  console.log(`Throughput     : ${metrics.rps} req/sec`);
  console.log(`Latency (ms)   : Min ${metrics.minMs} | Avg ${metrics.avgMs} | P50 ${metrics.p50Ms} | P90 ${metrics.p90Ms} | P95 ${metrics.p95Ms} | P99 ${metrics.p99Ms} | Max ${metrics.maxMs}`);
  console.log(`Status Codes   : ${JSON.stringify(metrics.statusCodes)}`);
  console.log(`SLA Verdict    : ${metrics.slaPassed ? 'PASSED' : 'FAILED'}`);
  console.log(`Excel Report   : ${reportPath}`);

  if (!metrics.slaPassed) {
    const failedChecks = metrics.slaChecks.filter((c) => !c.passed).map((c) => c.name);
    console.error(`[Load Test] SLA Threshold Failure(s): ${failedChecks.join(', ')}`);
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('Baseline load test failed:', err);
  process.exit(1);
});
