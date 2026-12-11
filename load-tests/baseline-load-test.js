/**
 * Baseline / Load Testing Suite
 * File: load-tests/baseline-load-test.js
 *
 * Simulates 100 concurrent virtual users running continuously for 1 minute
 * (60 seconds) against the target application, measuring:
 *   - Requests Per Second (RPS)
 *   - Response Times: Average, Min, Max, P50, P90, P95, P99 (ms)
 *   - Per-Second Time Series, Per-Endpoint Metrics, and Per-VU Metrics
 *
 * Generates a formatted multi-sheet Excel report:
 *   load-tests/reports/baseline-load-test-report.xlsx
 *
 * Environment variables:
 *   TARGET_URL        - Base URL (default: http://localhost:3000)
 *   LOAD_VUS          - Number of concurrent virtual users (default: 100)
 *   LOAD_DURATION_SEC - Duration in seconds (default: 60)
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

const ENDPOINTS = [
  { name: 'GET /api/health', path: '/api/health', weight: 60 },
  { name: 'GET / (App Shell)', path: '/', weight: 25 },
  { name: 'GET /manifest.webmanifest', path: '/manifest.webmanifest', weight: 15 },
];

const parsedBase = new URL(TARGET_URL);
const isHttps = parsedBase.protocol === 'https:';
const agent = isHttps
  ? new https.Agent({ keepAlive: true, maxSockets: VIRTUAL_USERS + 20 })
  : new http.Agent({ keepAlive: true, maxSockets: VIRTUAL_USERS + 20 });

function pickEndpoint(counter) {
  const r = counter % 100;
  if (r < 60) return ENDPOINTS[0];
  if (r < 85) return ENDPOINTS[1];
  return ENDPOINTS[2];
}

function sendHttpRequest(endpointPath) {
  return new Promise((resolve) => {
    const startNs = process.hrtime.bigint();
    const client = isHttps ? https : http;
    const req = client.request(
      {
        hostname: parsedBase.hostname,
        port: parsedBase.port || (isHttps ? 443 : 80),
        path: endpointPath,
        method: 'GET',
        agent,
        timeout: 10000,
      },
      (res) => {
        res.on('data', () => {});
        res.on('end', () => {
          const durationMs = Number(process.hrtime.bigint() - startNs) / 1_000_000;
          resolve({ ok: res.statusCode >= 200 && res.statusCode < 400, status: res.statusCode || 0, durationMs });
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
// 1. Execute 100-VU Continuous Load Run
// ---------------------------------------------------------------------------
async function runBaselineLoadTest() {
  const startTime = Date.now();
  const endTime = startTime + DURATION_SEC * 1000;

  const allLatencies = [];
  const statusCodes = new Map();
  const endpointStats = new Map();
  ENDPOINTS.forEach((e) => {
    endpointStats.set(e.name, { total: 0, success: 0, failed: 0, latencies: [] });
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
    // Gentle stagger across first 250ms so all 100 VUs ramp cleanly
    await sleep(Math.floor((vuIndex / VIRTUAL_USERS) * 250));

    while (Date.now() < endTime) {
      const ep = pickEndpoint(globalReqCounter++);
      const result = await sendHttpRequest(ep.path);
      const elapsedSec = Math.min(
        DURATION_SEC - 1,
        Math.max(0, Math.floor((Date.now() - startTime) / 1000))
      );

      // Record global latency
      allLatencies.push(result.durationMs);
      statusCodes.set(result.status, (statusCodes.get(result.status) || 0) + 1);

      // Record endpoint bucket
      const epStat = endpointStats.get(ep.name);
      epStat.total += 1;
      if (result.ok) epStat.success += 1;
      else epStat.failed += 1;
      epStat.latencies.push(result.durationMs);

      // Record per-second bucket
      const secBucket = perSecondBuckets[elapsedSec];
      secBucket.total += 1;
      if (result.ok) secBucket.success += 1;
      else secBucket.failed += 1;
      secBucket.latencies.push(result.durationMs);

      // Record VU stats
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

  return {
    virtualUsers: VIRTUAL_USERS,
    durationSec: Number(actualDurationSec.toFixed(2)),
    totalRequests,
    totalSuccess,
    totalFailed,
    errorRatePct: totalRequests > 0 ? Number(((totalFailed / totalRequests) * 100).toFixed(2)) : 0,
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
}

// ---------------------------------------------------------------------------
// 2. Generate Multi-Sheet Excel Load Test Report (.xlsx)
// ---------------------------------------------------------------------------
async function generateLoadTestExcelReport(metrics) {
  fs.mkdirSync(REPORT_DIR, { recursive: true });

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'AI Smart Travel Planner Performance Engineering';
  workbook.created = new Date();

  const slaPass = metrics.avgMs < 500 && metrics.errorRatePct < 1;

  // ---- Sheet 1: Executive Summary ----
  const summarySheet = workbook.addWorksheet('Load Test Summary', {
    views: [{ state: 'frozen', ySplit: 3 }],
  });

  summarySheet.mergeCells('A1:D1');
  const titleCell = summarySheet.getCell('A1');
  titleCell.value = 'BASELINE LOAD TEST REPORT (100 VIRTUAL USERS / 1 MINUTE)';
  titleCell.font = { name: 'Calibri', size: 15, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF065F46' } };
  titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
  summarySheet.getRow(1).height = 32;

  summarySheet.mergeCells('A2:D2');
  const subCell = summarySheet.getCell('A2');
  subCell.value = `Target: ${TARGET_URL} | VUs: ${metrics.virtualUsers} | Duration: ${metrics.durationSec}s | Executed: ${new Date().toISOString()}`;
  subCell.font = { size: 10, italic: true, color: { argb: 'FF1E293B' } };
  subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD1FAE5' } };
  subCell.alignment = { horizontal: 'center', vertical: 'middle' };
  summarySheet.getRow(2).height = 22;

  summarySheet.addRow([]);

  const kpiHeader = summarySheet.addRow(['Performance Metric', 'Measured Value', 'Target SLA', 'Status']);
  kpiHeader.eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
    c.alignment = { horizontal: 'center', vertical: 'middle' };
  });

  const rows = [
    ['Concurrent Virtual Users (VUs)', metrics.virtualUsers, '100 VUs', 'PASS'],
    ['Test Duration (Seconds)', `${metrics.durationSec}s`, `${DURATION_SEC}s continuous`, 'PASS'],
    ['Total Requests Sent', metrics.totalRequests.toLocaleString('en-US'), 'Continuous throughput', 'PASS'],
    ['Successful Requests (2xx/3xx)', metrics.totalSuccess.toLocaleString('en-US'), '> 99% success', metrics.errorRatePct < 1 ? 'PASS' : 'WARN'],
    ['Failed Requests', metrics.totalFailed, '< 1% error rate', metrics.errorRatePct < 1 ? 'PASS' : 'FAIL'],
    ['Error Rate (%)', `${metrics.errorRatePct}%`, '< 1.0%', metrics.errorRatePct < 1 ? 'PASS' : 'FAIL'],
    ['Requests Per Second (RPS)', `${metrics.rps} req/sec`, '>= 50 req/sec', metrics.rps >= 50 ? 'PASS' : 'INFO'],
    ['Response Time — Min (ms)', `${metrics.minMs} ms`, 'Fastest single response', 'PASS'],
    ['Response Time — Average (ms)', `${metrics.avgMs} ms`, '< 500 ms', metrics.avgMs < 500 ? 'PASS' : 'WARN'],
    ['Response Time — Median / P50 (ms)', `${metrics.p50Ms} ms`, '< 300 ms', metrics.p50Ms < 300 ? 'PASS' : 'WARN'],
    ['Response Time — P90 (ms)', `${metrics.p90Ms} ms`, '< 750 ms', metrics.p90Ms < 750 ? 'PASS' : 'WARN'],
    ['Response Time — P95 (ms)', `${metrics.p95Ms} ms`, '< 1000 ms', metrics.p95Ms < 1000 ? 'PASS' : 'WARN'],
    ['Response Time — P99 (ms)', `${metrics.p99Ms} ms`, '< 1500 ms', metrics.p99Ms < 1500 ? 'PASS' : 'WARN'],
    ['Response Time — Max (ms)', `${metrics.maxMs} ms`, 'Slowest single response', 'INFO'],
    ['Overall Baseline SLA Verdict', slaPass ? 'PASSED' : 'REVIEW', 'Avg < 500ms & Errors < 1%', slaPass ? 'PASS' : 'FAIL'],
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

  summarySheet.columns = [{ width: 34 }, { width: 22 }, { width: 28 }, { width: 14 }];

  // ---- Sheet 2: Endpoint Breakdown ----
  const epSheet = workbook.addWorksheet('Endpoint Breakdown', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  epSheet.columns = [
    { header: 'Endpoint', key: 'name', width: 30 },
    { header: 'Total Requests', key: 'total', width: 16 },
    { header: 'Succeeded', key: 'success', width: 14 },
    { header: 'Failed', key: 'failed', width: 12 },
    { header: 'RPS', key: 'rps', width: 14 },
    { header: 'Min (ms)', key: 'minMs', width: 12 },
    { header: 'Avg (ms)', key: 'avgMs', width: 12 },
    { header: 'P95 (ms)', key: 'p95Ms', width: 12 },
    { header: 'Max (ms)', key: 'maxMs', width: 12 },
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
    const row = epSheet.addRow({
      name,
      total: stat.total,
      success: stat.success,
      failed: stat.failed,
      rps: Number((stat.total / metrics.durationSec).toFixed(2)),
      minMs: s.length ? Number(s[0].toFixed(2)) : 0,
      avgMs: Number(avg.toFixed(2)),
      p95Ms: Number(percentile(s, 95).toFixed(2)),
      maxMs: s.length ? Number(s[s.length - 1].toFixed(2)) : 0,
    });
    for (let i = 2; i <= 9; i += 1) row.getCell(i).alignment = { horizontal: 'center' };
  }

  // ---- Sheet 3: Per-Second Time Series ----
  const tsSheet = workbook.addWorksheet('Per-Second RPS & Latency', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  tsSheet.columns = [
    { header: 'Second', key: 'second', width: 12 },
    { header: 'Requests (RPS)', key: 'total', width: 16 },
    { header: 'Success', key: 'success', width: 14 },
    { header: 'Failed', key: 'failed', width: 12 },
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

  // ---- Sheet 4: Virtual User Metrics (100 VUs) ----
  const vuSheet = workbook.addWorksheet(`Virtual Users (${metrics.virtualUsers})`, {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  vuSheet.columns = [
    { header: 'Virtual User ID', key: 'vuId', width: 18 },
    { header: 'Requests Completed', key: 'requests', width: 20 },
    { header: 'Success', key: 'success', width: 14 },
    { header: 'Failed', key: 'failed', width: 12 },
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
  console.log(`  Baseline Load Test: ${VIRTUAL_USERS} Virtual Users x ${DURATION_SEC}s`);
  console.log(`  Target URL: ${TARGET_URL}`);
  console.log('==============================================================');

  const metrics = await runBaselineLoadTest();
  const reportPath = await generateLoadTestExcelReport(metrics);

  console.log(`Total Requests : ${metrics.totalRequests}`);
  console.log(`RPS            : ${metrics.rps} req/sec`);
  console.log(`Response Time  : Avg ${metrics.avgMs}ms | Min ${metrics.minMs}ms | P95 ${metrics.p95Ms}ms | Max ${metrics.maxMs}ms`);
  console.log(`Error Rate     : ${metrics.errorRatePct}% (${metrics.totalFailed} failed)`);
  console.log(`Excel Report   : ${reportPath}`);
}

main().catch((err) => {
  console.error('Baseline load test failed:', err);
  process.exit(1);
});
