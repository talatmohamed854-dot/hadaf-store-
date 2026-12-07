// k6 load test (https://k6.io):  BASE_URL=https://your-domain k6 run load/browse.js
import http from 'k6/http';
import { check, sleep } from 'k6';
export const options = { stages: [{ duration: '30s', target: 20 }, { duration: '1m', target: 50 }, { duration: '20s', target: 0 }], thresholds: { http_req_failed: ['rate<0.01'], http_req_duration: ['p(95)<800'] } };
const base = __ENV.BASE_URL || 'http://localhost:3000';
export default function () {
  check(http.get(`${base}/`), { 'home 200': r => r.status === 200 });
  check(http.get(`${base}/api/products`), { 'products 200': r => r.status === 200 });
  sleep(1);
}
