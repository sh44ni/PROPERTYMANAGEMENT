import assert from 'node:assert/strict';
import test from 'node:test';
import { escapeHtml } from '@/lib/pdf/htmlEscape';
import { buildRentalHTML, buildSaleHTML } from '@/lib/pdf/contractTemplates';
import { buildImageUrl } from '@/lib/utils';
import { buildPdfTableHtml } from '@/lib/exportUtils';
import type { RentalContract, SaleContract } from '@/types';

test('escapeHtml escapes special HTML characters and handles nullish/numbers', () => {
  assert.equal(escapeHtml(null), '');
  assert.equal(escapeHtml(undefined), '');
  assert.equal(escapeHtml(42), '42');
  assert.equal(
    escapeHtml(`<script>alert("xss" & '1')</script>`),
    '&lt;script&gt;alert(&quot;xss&quot; &amp; &#39;1&#39;)&lt;/script&gt;'
  );
});

test('buildRentalHTML escapes XSS payloads across contract fields', () => {
  const xss = '<img src=x onerror="alert(1)">';
  const contract: RentalContract = {
    id: 1,
    contractNumber: `RNT-${xss}`,
    status: 'signed',
    landlordName: `Landlord ${xss}`,
    landlordCR: `CR-${xss}`,
    landlordPOBox: `PO-${xss}`,
    tenantName: `Tenant ${xss}`,
    tenantIdPassport: `ID-${xss}`,
    tenantPhone: '+968 9123 4567',
    tenantEmail: `t${xss}@example.com`,
    tenantCR: `TCR-${xss}`,
    propertyBuildingName: `Bldg ${xss}`,
    propertyLocation: `Loc ${xss}`,
    validFrom: '2026-01-01T00:00:00Z',
    validTo: '2026-12-31T00:00:00Z',
    agreementPeriod: `12 ${xss}`,
    agreementPeriodUnit: 'months',
    monthlyRent: 450,
    paymentFrequency: 'monthly',
    paymentTiming: 'advance',
    paymentMonths: 3,
    notes: `Notes ${xss}`,
    landlordSignature: `SigL ${xss}`,
    tenantSignature: `SigT ${xss}`,
    createdAt: '2026-01-01T00:00:00Z',
  };

  const html = buildRentalHTML(contract);
  assert.ok(html.includes('Tenancy Agreement'));
  assert.ok(!html.includes('<img src=x onerror='));
  assert.ok(html.includes('&lt;img src=x onerror=&quot;alert(1)&quot;&gt;'));
  assert.ok(html.includes('OMR 450.000'));
});

test('buildSaleHTML escapes XSS payloads in single-page and multi-page (>3 installments) templates', () => {
  const xss = '<script>alert("sale")</script>';
  const baseSale: SaleContract = {
    id: 2,
    contractNumber: `SLE-${xss}`,
    status: 'signed',
    saleContractSubtype: 'apartment',
    sellerName: `Seller ${xss}`,
    sellerCR: `SCR-${xss}`,
    buyerName: `Buyer ${xss}`,
    buyerNationalId: `NID-${xss}`,
    propertyWilaya: `Muscat ${xss}`,
    propertyGovernorate: `Gov ${xss}`,
    propertyLocation: `Loc ${xss}`,
    propertyPhase: `Phase ${xss}`,
    propertyLandNumber: '2722',
    propertyArea: '300',
    propertyBuiltUpArea: '413',
    propertyDistrictNumber: '321',
    propertyStreetNumber: `12 ${xss}`,
    propertyMapNumber: `104 ${xss}`,
    totalPrice: 120000,
    totalPriceWords: `Words ${xss}`,
    depositAmount: 20000,
    depositAmountWords: `Dep ${xss}`,
    remainingAmount: 100000,
    remainingAmountWords: `Rem ${xss}`,
    contractNotes: `CNotes ${xss}`,
    sellerSignature: `SSig ${xss}`,
    buyerSignature: `BSig ${xss}`,
    installments: [
      { label: `Inst 1 ${xss}`, amount: 10000, amountWords: `W1 ${xss}`, dueDate: '2026-03-01', order: 0 },
    ],
    createdAt: '2026-02-01T00:00:00Z',
  };

  const singlePage = buildSaleHTML(baseSale);
  assert.ok(!singlePage.includes(xss));
  assert.ok(singlePage.includes('&lt;script&gt;alert(&quot;sale&quot;)&lt;/script&gt;'));
  assert.ok(!singlePage.includes('.........................'));
  assert.ok(!singlePage.includes('منطقة ........'));
  assert.ok(singlePage.includes('2722'));
  assert.ok(singlePage.includes('321'));
  assert.ok(singlePage.includes('12 &lt;script&gt;alert(&quot;sale&quot;)&lt;/script&gt;'));
  assert.ok(singlePage.includes('104 &lt;script&gt;alert(&quot;sale&quot;)&lt;/script&gt;'));

  const multiSale: SaleContract = {
    ...baseSale,
    installments: [1, 2, 3, 4].map((i) => ({
      label: `Stage ${i} ${xss}`,
      amount: 25000,
      amountWords: `Amt ${i} ${xss}`,
      dueDate: '2026-06-01',
      order: i - 1,
    })),
  };
  const multiPage = buildSaleHTML(multiSale);
  assert.ok(!multiPage.includes(xss));
  assert.ok(!multiPage.includes('.........................'));
  assert.ok(!multiPage.includes('منطقة ........'));
  assert.ok(multiPage.includes('12 &lt;script&gt;alert(&quot;sale&quot;)&lt;/script&gt;'));
  assert.ok(multiPage.includes('104 &lt;script&gt;alert(&quot;sale&quot;)&lt;/script&gt;'));
  assert.ok(multiPage.includes('جدول المدفوعات والأقساط'));
  assert.ok(multiPage.includes('(الصفحة 1 من 2)'));
});

test('buildImageUrl normalizes legacy /uploads, relative keys, and preserves external/API/static URLs', () => {
  assert.equal(buildImageUrl(undefined), '');
  assert.equal(buildImageUrl('   '), '');
  assert.equal(buildImageUrl('https://cdn.example.com/a.jpg'), 'https://cdn.example.com/a.jpg');
  assert.equal(buildImageUrl('http://localhost/a.jpg'), 'http://localhost/a.jpg');
  assert.equal(buildImageUrl('blob:http://localhost/123'), 'blob:http://localhost/123');
  assert.equal(buildImageUrl('data:image/png;base64,AAA'), 'data:image/png;base64,AAA');
  assert.equal(buildImageUrl('/api/v1/storage/owners/1/id.png'), '/api/v1/storage/owners/1/id.png');
  assert.equal(buildImageUrl('/uploads/owners/1/id.png'), '/api/v1/storage/owners/1/id.png');
  assert.equal(buildImageUrl('uploads/properties/2/img.jpg'), '/api/v1/storage/properties/2/img.jpg');
  assert.equal(buildImageUrl('C:\\app\\uploads\\contracts\\3\\doc.pdf'), '/api/v1/storage/contracts/3/doc.pdf');
  assert.equal(buildImageUrl('projects/4/cover.png'), '/api/v1/storage/projects/4/cover.png');
  assert.equal(buildImageUrl('/logo.png'), '/logo.png');
});

test('buildPdfTableHtml escapes XSS payloads and sanitizes KPI CSS colors', () => {
  const capturedHtml = buildPdfTableHtml({
      title: '<script>alert(1)</script>',
      subtitle: '<img src=x onerror=alert(2)>',
      periodLabel: '<b>Q1</b>',
      kpis: [
        { label: '<b>Safe KPI</b>', value: '100', color: '#cea26e' },
        { label: 'Evil KPI', value: '200', color: 'red; background:url(javascript:alert(1))' },
        { label: 'RGB KPI', value: '300', color: 'rgb(10, 20, 30)' },
      ],
      columns: ['<th-inject>', 'Amount'],
      rows: [['<svg onload=alert(3)>', 500]],
      fileName: 'report"<script>',
  });

  assert.ok(!capturedHtml.includes('<script>alert(1)</script>'));
  assert.ok(!capturedHtml.includes('<img src=x onerror=alert(2)>'));
  assert.ok(!capturedHtml.includes('<svg onload=alert(3)>'));
  assert.ok(!capturedHtml.includes('javascript:alert(1)'));
  assert.ok(capturedHtml.includes('border-top: 3px solid #cea26e;'));
  assert.ok(capturedHtml.includes('border-top: 3px solid rgb(10, 20, 30);'));
  assert.ok(capturedHtml.includes('&lt;svg onload=alert(3)&gt;'));
});
