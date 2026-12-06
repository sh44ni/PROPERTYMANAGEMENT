import type { RentalContract, SaleContract } from '@/types';
import { TELAL_LOGO_B64 } from '@/lib/telalLogo';
import { escapeHtml } from './htmlEscape';

function formatContractDate(d: string | undefined | null, fallback = '—'): string {
  if (!d) return fallback;
  try {
    const parsed = new Date(d);
    if (Number.isNaN(parsed.getTime())) return escapeHtml(d);
    return parsed.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return escapeHtml(d);
  }
}

function formatFiniteNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

export function buildRentalHTML(c: RentalContract): string {
  const payFreqEn =
    c.paymentFrequency === 'monthly'   ? 'Monthly'   :
    c.paymentFrequency === 'quarterly' ? 'Quarterly' :
    c.paymentFrequency === 'yearly'    ? 'Yearly'    : '—';

  const payFreqAr =
    c.paymentFrequency === 'monthly'   ? 'شهري'     :
    c.paymentFrequency === 'quarterly' ? 'ربع سنوي' :
    c.paymentFrequency === 'yearly'    ? 'سنوي'     : '—';

  const periodUnit = c.agreementPeriodUnit === 'years' ? 'Year(s) / سنة' : 'Month(s) / شهر';
  const paymentTimingAr = c.paymentTiming === 'deferred' ? 'مؤخراً' : 'مقدماً';

  const row = (enLabel: string, val: string | number | undefined | null, arLabel: string) => {
    const display = val !== undefined && val !== null && String(val) !== '' ? escapeHtml(val) : '—';
    return `<tr>
      <td class="lbl-en">${escapeHtml(enLabel)}</td>
      <td class="val-center">${display}</td>
      <td class="lbl-ar">${escapeHtml(arLabel)}</td>
    </tr>`;
  };

  const contractNoEsc = escapeHtml(c.contractNumber);
  const landlordCREsc = escapeHtml(c.landlordCR || '1603540');

  const topBar = (pageNum: number, total: number) => `
  <div class="top-bar">
    <div class="meta-text">
      Agreement No: <strong>${contractNoEsc}</strong><br>
      CR: <strong>${landlordCREsc}</strong>
    </div>
    <div class="logo-block" style="text-align: center; display: flex; align-items: center; justify-content: center;">
      <img src="${TELAL_LOGO_B64}" alt="TELAL AL-BIDAYA" style="max-height: 48px; max-width: 200px; width: auto; object-fit: contain;" />
    </div>
    <div class="meta-text" style="text-align:right">
      Date: <strong>${formatContractDate(c.createdAt)}</strong><br>
      Page: <strong>${pageNum} of ${total}</strong>
    </div>
  </div>`;

  const pageFooter = `
  <div class="page-footer">
    <div class="footer-line footer-ar-line">91939730 / 99371889 : تلفاكس - 316 : الرمز البريدي - 500 : ص.ب - 1603540 : ت.س</div>
    <div class="footer-line">CR:1603540, P.O. Box: 500, PCode: 316, GSM: 99371889 / 91939730, Sultanate of Oman</div>
  </div>`;

  const paymentMonthsSuffixEn = c.paymentMonths ? ` — ${escapeHtml(c.paymentMonths)} Month(s)` : '';
  const paymentMonthsSuffixAr = c.paymentMonths ? ` — ${escapeHtml(c.paymentMonths)} شهر` : '';

  const paymentTypeBlock = (c.paymentTiming || c.paymentMonths) ? `
  <div style="margin-top:8px;padding:10px 14px;border:1px solid var(--border);border-top:2px solid var(--gold);background:var(--cell-bg);display:flex;justify-content:space-between;align-items:center;">
    <div style="font-size:7.5pt;color:var(--text-muted);font-weight:600;text-transform:uppercase;letter-spacing:0.06em;">
      Payment Type: <span style="color:var(--ink);font-size:9pt;font-family:'Playfair Display',serif;">${c.paymentTiming === 'deferred' ? 'Deferred (مؤخر)' : 'Advance (مقدم)'}${paymentMonthsSuffixEn}</span>
    </div>
    <div style="font-family:'Noto Naskh Arabic',serif;font-size:9pt;direction:rtl;color:var(--ink);">
      ${c.paymentTiming === 'deferred' ? 'مؤخر' : 'مقدم'}${paymentMonthsSuffixAr}
    </div>
  </div>` : '';

  const notesBlock = c.notes ? `
  <div class="notes-block">
    <div class="notes-header">
      <span class="notes-label-en">Notes &amp; Remarks</span>
      <span class="notes-label-ar">ملاحظات</span>
    </div>
    <div class="notes-text">${escapeHtml(c.notes)}</div>
  </div>` : '';

  const sigBlock = `
  <div class="sig-box">
    <div class="sig-role-row">
      <span class="sig-role-en">Landlord Signature</span>
      <span class="sig-role-ar">توقيع المالك</span>
    </div>
    <div class="sig-line">${escapeHtml(c.landlordSignature || '')}</div>
    <div class="sig-date-row">
      <span class="sig-date-label">Date: ${formatContractDate(c.landlordSignDate)}</span>
      <span class="sig-date-label ar">التاريخ:</span>
    </div>
  </div>
  <div class="sig-box">
    <div class="sig-role-row">
      <span class="sig-role-en">Tenant Signature</span>
      <span class="sig-role-ar">توقيع المستأجر</span>
    </div>
    <div class="sig-line">${escapeHtml(c.tenantSignature || '')}</div>
    <div class="sig-date-row">
      <span class="sig-date-label">Date: ${formatContractDate(c.tenantSignDate)}</span>
      <span class="sig-date-label ar">التاريخ:</span>
    </div>
  </div>`;

  const rentNum = formatFiniteNumber(c.monthlyRent);
  const monthlyRentDisplay = rentNum !== null ? rentNum.toFixed(3) : '0.000';

  return `<!DOCTYPE html>
<html lang="en" dir="ltr">
<head>
<meta charset="UTF-8">
<title>Tenancy Agreement – ${contractNoEsc}</title>
<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700&family=Source+Sans+3:wght@300;400;500;600&family=Noto+Naskh+Arabic:wght@400;600&display=swap" rel="stylesheet">
<style>
  :root {
    --ink: #1a1a2e;
    --gold: #b8964a;
    --gold-light: #d4b06a;
    --rule: #c8bca8;
    --bg: #faf8f4;
    --cell-bg: #f4f1eb;
    --header-bg: #1a1a2e;
    --header-text: #e8dfc8;
    --section-bg: #eee9df;
    --text-muted: #6b6250;
    --border: #d4c9b4;
  }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: 'Source Sans 3', sans-serif; background: #e8e4de; color: var(--ink); font-size: 9pt; }
  .arabic { font-family: 'Noto Naskh Arabic', serif; direction: rtl; text-align: right; }
  .page { width: 210mm; min-height: 297mm; margin: 0 auto 16px; background: var(--bg); padding: 14mm 14mm 12mm; position: relative; box-shadow: 0 4px 40px rgba(0,0,0,0.18); }
  .page::before { content: "TELAL AL-BIDAYA"; position: absolute; top: 50%; left: 50%; transform: translate(-50%,-50%) rotate(-35deg); font-family: 'Playfair Display', serif; font-size: 58pt; color: rgba(184,150,74,0.045); white-space: nowrap; pointer-events: none; letter-spacing: 0.1em; z-index: 0; }
  .page > * { position: relative; z-index: 1; }
  .top-bar { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 10px; padding-bottom: 8px; border-bottom: 1px solid var(--rule); }
  .meta-text { font-size: 7.5pt; color: var(--text-muted); font-weight: 500; letter-spacing: 0.08em; text-transform: uppercase; line-height: 1.7; }
  .meta-text strong { color: var(--ink); font-weight: 600; }
  .logo-block { text-align: center; flex: 1; padding: 0 10px; }
  .logo-name { font-family: 'Playfair Display', serif; font-size: 16pt; color: var(--ink); letter-spacing: 0.04em; line-height: 1.2; }
  .logo-arabic { font-family: 'Noto Naskh Arabic', serif; font-size: 10pt; color: var(--gold); margin-top: 2px; direction: rtl; }
  .logo-tagline { font-size: 6.5pt; color: var(--text-muted); letter-spacing: 0.12em; text-transform: uppercase; margin-top: 3px; }
  .title-banner { background: var(--header-bg); color: var(--header-text); display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; padding: 9px 14px; margin-bottom: 10px; border-left: 3px solid var(--gold); border-right: 3px solid var(--gold); }
  .title-en { font-family: 'Playfair Display', serif; font-size: 13pt; letter-spacing: 0.06em; font-weight: 700; }
  .title-divider { width: 1px; height: 24px; background: rgba(184,150,74,0.5); margin: 0 14px; }
  .title-ar { font-family: 'Noto Naskh Arabic', serif; font-size: 13pt; text-align: right; direction: rtl; color: var(--gold-light); }
  .section-header { display: grid; grid-template-columns: 1fr 1fr; background: var(--section-bg); border-top: 2px solid var(--gold); border-bottom: 1px solid var(--border); padding: 9px 10px; margin-bottom: 0; margin-top: 14px; }
  .section-header .en { font-family: 'Playfair Display', serif; font-size: 9pt; font-weight: 600; color: var(--ink); letter-spacing: 0.04em; }
  .section-header .ar { font-family: 'Noto Naskh Arabic', serif; font-size: 9pt; font-weight: 600; color: var(--ink); text-align: right; direction: rtl; }
  table.data-table { width: 100%; border-collapse: collapse; font-size: 8.2pt; }
  table.data-table tr { border-bottom: 1px solid var(--border); }
  table.data-table tr:last-child { border-bottom: 2px solid var(--rule); }
  table.data-table td { padding: 8px 8px; vertical-align: middle; line-height: 1.5; }
  table.data-table td.lbl-en { width: 22%; color: var(--text-muted); font-weight: 500; font-size: 7.8pt; letter-spacing: 0.02em; }
  table.data-table td.val-center { width: 34%; color: var(--ink); font-weight: 400; text-align: center; border-right: 1px dashed var(--rule); border-left: 1px dashed var(--rule); }
  table.data-table td.lbl-ar { width: 22%; font-family: 'Noto Naskh Arabic', serif; direction: rtl; text-align: right; color: var(--text-muted); font-size: 8pt; font-weight: 600; }
  table.data-table tr:nth-child(even) td { background: var(--cell-bg); }
  .notes-block { border: 1px solid var(--border); padding: 14px 16px; background: var(--cell-bg); border-top: 2px solid var(--gold); margin-top: 14px; margin-bottom: 14px; }
  .notes-block .notes-header { display: flex; justify-content: space-between; margin-bottom: 8px; }
  .notes-block .notes-label-en { font-size: 7.5pt; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: var(--text-muted); }
  .notes-block .notes-label-ar { font-family: 'Noto Naskh Arabic', serif; font-size: 8pt; color: var(--text-muted); direction: rtl; }
  .notes-block .notes-text { font-size: 8.5pt; color: var(--ink); line-height: 1.6; }
  .period-row { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 12px; margin-top: 16px; }
  .rent-highlight { border: 1px solid var(--border); padding: 22px 16px; background: var(--header-bg); border-top: 2px solid var(--gold); display: flex; flex-direction: column; justify-content: center; }
  .rent-highlight .rh-label { font-size: 7pt; color: rgba(232,223,200,0.7); letter-spacing: 0.08em; text-transform: uppercase; margin-bottom: 6px; }
  .rent-highlight .rh-amount { font-family: 'Playfair Display', serif; font-size: 20pt; color: var(--gold-light); letter-spacing: 0.04em; }
  .rent-highlight .rh-ar { font-family: 'Noto Naskh Arabic', serif; font-size: 8pt; color: rgba(232,223,200,0.6); direction: rtl; text-align: right; margin-top: 6px; }
  .info-card { border: 1px solid var(--border); padding: 22px 16px; background: var(--cell-bg); border-top: 2px solid var(--rule); }
  .info-card .ic-label-row { display: flex; justify-content: space-between; margin-bottom: 8px; }
  .info-card .ic-label { font-size: 7pt; color: var(--text-muted); font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; }
  .info-card .ic-label-ar { font-family: 'Noto Naskh Arabic', serif; font-size: 8pt; color: var(--text-muted); direction: rtl; }
  .info-card .ic-value { font-size: 13pt; font-family: 'Playfair Display', serif; color: var(--ink); }
  .period-block { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 12px; }
  .period-card { border: 1px solid var(--border); padding: 22px 16px; background: var(--cell-bg); border-top: 2px solid var(--gold); }
  .period-card .pc-label-row { display: flex; justify-content: space-between; margin-bottom: 10px; }
  .period-card .pc-label-en { font-size: 7pt; color: var(--text-muted); font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; }
  .period-card .pc-label-ar { font-family: 'Noto Naskh Arabic', serif; font-size: 8pt; color: var(--text-muted); direction: rtl; }
  .period-card .pc-value { font-size: 18pt; font-family: 'Playfair Display', serif; color: var(--ink); letter-spacing: 0.04em; }
  .signature-block { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-top: 20px; padding-top: 14px; border-top: 1px solid var(--rule); }
  .sig-box { border: 1px solid var(--border); padding: 20px 18px; background: var(--cell-bg); border-top: 2px solid var(--gold); }
  .sig-box .sig-role-row { display: flex; justify-content: space-between; margin-bottom: 44px; }
  .sig-box .sig-role-en { font-size: 7.5pt; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: var(--text-muted); }
  .sig-box .sig-role-ar { font-family: 'Noto Naskh Arabic', serif; font-size: 8pt; color: var(--text-muted); direction: rtl; }
  .sig-line { border-bottom: 1px solid var(--ink); margin-bottom: 8px; height: 36px; }
  .sig-date-row { display: flex; justify-content: space-between; }
  .sig-date-label { font-size: 7pt; color: var(--text-muted); font-weight: 500; }
  .sig-date-label.ar { font-family: 'Noto Naskh Arabic', serif; direction: rtl; font-size: 7.5pt; }
  .page-footer { margin-top: 10px; padding-top: 7px; border-top: 1px solid var(--rule); font-size: 6.8pt; color: var(--text-muted); text-align: center; }
  .page-footer .footer-line { line-height: 1.7; }
  .page-footer .footer-ar-line { font-family: 'Noto Naskh Arabic', serif; direction: rtl; font-size: 7pt; unicode-bidi: embed; }
  .page2-title { background: var(--header-bg); color: var(--header-text); display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; padding: 9px 14px; margin-bottom: 12px; border-left: 3px solid var(--gold); border-right: 3px solid var(--gold); }
  .terms-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0; border: 1px solid var(--border); }
  .terms-col { padding: 0; }
  .terms-col:first-child { border-right: 1px solid var(--border); }
  .terms-col-header { background: var(--section-bg); padding: 6px 10px; font-size: 7.5pt; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: var(--text-muted); border-bottom: 1px solid var(--border); }
  .terms-col-header.ar { font-family: 'Noto Naskh Arabic', serif; direction: rtl; text-align: right; font-size: 8.5pt; text-transform: none; letter-spacing: 0; }
  .term-item { padding: 9px 10px; border-bottom: 1px solid var(--border); display: flex; gap: 8px; align-items: flex-start; line-height: 1.55; font-size: 8.2pt; color: var(--ink); }
  .term-item:last-child { border-bottom: none; }
  .term-item.ar { direction: rtl; text-align: right; font-family: 'Noto Naskh Arabic', serif; font-size: 9pt; gap: 6px; flex-direction: row-reverse; }
  .term-num { min-width: 16px; height: 16px; background: var(--gold); color: #fff; border-radius: 2px; display: flex; align-items: center; justify-content: center; font-size: 7.5pt; font-weight: 700; flex-shrink: 0; margin-top: 1px; }
  .term-num.ar { font-family: 'Noto Naskh Arabic', serif; font-size: 8pt; }
  .sig-block-p2 { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-top: 16px; padding-top: 12px; border-top: 2px solid var(--rule); }
  @media print { body { background: none; } .page { margin: 0; box-shadow: none; page-break-after: always; } .page:last-child { page-break-after: auto; } }
  @page { size: A4; margin: 0; }
</style>
</head>
<body>

<!-- PAGE 1 -->
<div class="page">
  ${topBar(1, 2)}

  <div class="title-banner">
    <div class="title-en">Tenancy Agreement</div>
    <div class="title-divider"></div>
    <div class="title-ar">عقد الإيجار</div>
  </div>

  <!-- LANDLORD -->
  <div class="section-header">
    <div class="en">Landlord Details &nbsp;(First Party)</div>
    <div class="ar">تفاصيل المالك (الطرف الأول)</div>
  </div>
  <table class="data-table">
    ${row('Name', c.landlordName, 'الاسم')}
    ${row('CR No', c.landlordCR, 'رقم السجل التجاري')}
    ${row('P.O. Box', c.landlordPOBox, 'صندوق البريد')}
    ${row('Postal Code', c.landlordPostalCode, 'الرمز البريدي')}
    ${row('Phone', c.landlordPhone, 'رقم الهاتف')}
    ${row('Civil / National ID', c.landlordCivilId, 'الرقم المدني')}
    ${row('Address', c.landlordAddress, 'العنوان')}
  </table>

  <!-- TENANT -->
  <div class="section-header">
    <div class="en">Tenant Details &nbsp;(Second Party)</div>
    <div class="ar">تفاصيل المستأجر (الطرف الثاني)</div>
  </div>
  <table class="data-table">
    ${row('Name', c.tenantName, 'الاسم')}
    ${row('ID / Passport', c.tenantIdPassport, 'رقم الهوية / جواز السفر')}
    ${row('Labour Card', c.tenantLabourCard, 'بطاقة العمل')}
    ${row('Sponsor Name', c.tenantSponsor, 'اسم الكفيل')}
    ${row('CR (Companies)', c.tenantCR || 'N/A', 'السجل التجاري')}
    ${row('Phone', c.tenantPhone, 'رقم الهاتف')}
    ${row('Email', c.tenantEmail, 'البريد الإلكتروني')}
    ${row('Address', c.tenantAddress, 'العنوان')}
  </table>

  <!-- PROPERTY -->
  <div class="section-header">
    <div class="en">Property Data</div>
    <div class="ar">أمانة بيانات العقار</div>
  </div>
  <table class="data-table">
    ${row('Building Name', c.propertyBuildingName, 'اسم المبنى')}
    ${row('Building Number', c.propertyApartmentNumber, 'رقم المبنى')}
    ${row('Road / Street No', c.propertyStreetNumber, 'رقم الطريق / السكة')}
    ${row('Complex Number', c.propertyDistrictNumber, 'رقم المجمع')}
    ${row('Land Number', c.propertyLandNumber, 'رقم الأرض')}
    ${row('Area', c.propertyArea, 'مساحة الأرض')}
    ${row('Built-up Area', c.propertyBuiltUpArea, 'مساحة البناء')}
    ${row('Location', c.propertyLocation, 'الموقع')}
    ${row('Map / Plan No', c.propertyMapNumber, 'رقم المخطط')}
    ${row('Floor Number', c.propertyFloorNumber, 'رقم الطابق')}
  </table>

  <!-- CONTRACT PERIOD + RENT -->
  <div class="period-row">
    <div class="rent-highlight">
      <div class="rh-label">Monthly Rental Fee</div>
      <div class="rh-amount">OMR ${monthlyRentDisplay}</div>
      <div class="rh-ar">الرسوم الإيجارية الشهرية</div>
    </div>
    <div class="info-card">
      <div class="ic-label-row">
        <span class="ic-label">Duration</span>
        <span class="ic-label-ar">مدة العقد</span>
      </div>
      <div class="ic-value">${c.agreementPeriod ? escapeHtml(c.agreementPeriod) : '—'}</div>
      <div style="font-size:7pt;color:var(--text-muted);margin-top:2px">${periodUnit}</div>
    </div>
    <div class="info-card">
      <div class="ic-label-row">
        <span class="ic-label">Payment Cycle</span>
        <span class="ic-label-ar">يدفع ${paymentTimingAr} كل</span>
      </div>
      <div class="ic-value">${payFreqEn}</div>
      <div style="font-size:7pt;color:var(--text-muted);margin-top:2px">${payFreqAr}</div>
    </div>
  </div>

  ${paymentTypeBlock}

  <div class="period-block" style="margin-top:8px">
    <div class="period-card">
      <div class="pc-label-row">
        <span class="pc-label-en">From</span>
        <span class="pc-label-ar">يبدأ في</span>
      </div>
      <div class="pc-value">${formatContractDate(c.validFrom)}</div>
    </div>
    <div class="period-card">
      <div class="pc-label-row">
        <span class="pc-label-en">Expiring</span>
        <span class="pc-label-ar">ينتهي في</span>
      </div>
      <div class="pc-value">${formatContractDate(c.validTo)}</div>
    </div>
  </div>

  ${notesBlock}

  <!-- SIGNATURES -->
  <div class="signature-block">
    ${sigBlock}
  </div>

  ${pageFooter}
</div>


<!-- PAGE 2: TERMS & CONDITIONS -->
<div class="page">
  ${topBar(2, 2)}

  <div class="page2-title">
    <div class="title-en">Terms &amp; Conditions</div>
    <div class="title-divider"></div>
    <div class="title-ar">بنود العقد</div>
  </div>

  <div class="terms-grid">
    <div class="terms-col">
      <div class="terms-col-header">English</div>
      <div class="term-item">
        <div class="term-num">1</div>
        <div>The second party is obliged to clean the property and to carry out the necessary periodic maintenance for it, including air conditioners and heaters, and is obliged to return the property in the condition it received.</div>
      </div>
      <div class="term-item">
        <div class="term-num">2</div>
        <div>The second party is obligated to pay the rent in advance at the beginning of each month. The first party has the right to cancel the tenant's contract in case of non-compliance with the conditions.</div>
      </div>
      <div class="term-item">
        <div class="term-num">3</div>
        <div>This contract is automatically renewed for its duration or other similar periods unless one of the parties has notified in writing to the other party of its desire to vacate the property three months before the end of the current period.</div>
      </div>
      <div class="term-item">
        <div class="term-num">4</div>
        <div>The tenant does not have the right to cancel this contract before the expiry of the specified period. In the event he wants to cancel for convincing reasons accepted by the lessor, the tenant is obliged to provide an alternative or pay the rent amount for three months.</div>
      </div>
      <div class="term-item">
        <div class="term-num">5</div>
        <div>The tenant has no right to transfer this contract to any other party, and it is not permissible for him to sub-lease the property unless written approval has been obtained from the first party.</div>
      </div>
    </div>
    <div class="terms-col">
      <div class="terms-col-header ar">العربية</div>
      <div class="term-item ar">
        <div class="term-num ar">١</div>
        <div>يلتزم الطرف الثاني بنظافة العقار وإجراء الصيانة الدورية اللازمة له بما فيها المكيفات والسخانات ويلتزم بإرجاع العقار بالحالة التي استلمها.</div>
      </div>
      <div class="term-item ar">
        <div class="term-num ar">٢</div>
        <div>يلتزم الطرف الثاني بدفع الإيجار مقدم بداية كل شهر ويحق للطرف الأول إلغاء عقد المستأجر في حالة عدم الالتزام بالشروط.</div>
      </div>
      <div class="term-item ar">
        <div class="term-num ar">٣</div>
        <div>يتجدد هذا العقد تلقائياً إلى مدد أخرى مماثلة له ما لم يعلن أحد الطرفين كتابياً للطرف الآخر عن رغبته في إخلاء العقار قبل انتهاء المدة الجارية بثلاثة أشهر.</div>
      </div>
      <div class="term-item ar">
        <div class="term-num ar">٤</div>
        <div>لا يحق للمستأجر فسخ هذا العقد إلا بعد انقضاء المدة المحددة وفي حال رغب إلغاء العقد قبل موعد انتهاء لأسباب مقنعة يرتضيها المؤجر يلتزم المستأجر بتوفير بديل أو دفع مبلغ الإيجار لثلاثة أشهر.</div>
      </div>
      <div class="term-item ar">
        <div class="term-num ar">٥</div>
        <div>لا يحق للمؤجر نقل العقد إلى أي جهة أخرى كما لا يجوز له تأجير العقار من الباطن ما لم يحصل على موافقة كتابية من الطرف الأول.</div>
      </div>
    </div>
  </div>

  <div class="sig-block-p2">
    ${sigBlock}
  </div>

  ${pageFooter}
</div>

</body>
</html>`;
}

export function buildSaleHTML(c: SaleContract): string {
  const subtype = c.saleContractSubtype || c.subType || 'residential_house';

  const subtypeData: Record<string, { title: string; clause1Phrase: string; propertyNoun: string }> = {
    apartment: {
      title: 'عقد بيع شقة سكنية',
      clause1Phrase: 'شقةً سكنيةً واقعة في المبنى',
      propertyNoun: 'الشقة السكنية',
    },
    commercial_shop: {
      title: 'عقد بيع محل تجاري',
      clause1Phrase: 'محلاً تجارياً واقعاً في المبنى/المركز',
      propertyNoun: 'المحل التجاري',
    },
    residential_commercial_building: {
      title: 'عقد بيع مبنى سكني / تجاري',
      clause1Phrase: 'مبنىً سكنياً / تجارياً',
      propertyNoun: 'المبنى السكني / التجاري',
    },
    residential_house: {
      title: 'عقد بيع منزل سكني',
      clause1Phrase: 'منزلاً سكنياً',
      propertyNoun: 'المنزل السكني',
    },
  };
  const { title, clause1Phrase, propertyNoun } = subtypeData[subtype] ?? subtypeData.residential_house;

  const contractNoEsc = escapeHtml(c.contractNumber);
  const sellerCREsc = escapeHtml(c.sellerCR || '1603540');
  const createdDateStr = formatContractDate(c.createdAt, '');

  const installments = c.installments || [];
  const isMultiPage = installments.length > 3;

  const renderInstallmentRows = (items: typeof installments, startIdx = 0) =>
    items
      .map((inst, idx) => {
        const amtNum = formatFiniteNumber(inst.amount);
        return `
    <tr>
      <td>${startIdx + idx + 1}</td>
      <td>${inst.label ? escapeHtml(inst.label) : `الدفعة ${startIdx + idx + 1}`}</td>
      <td>${amtNum !== null && inst.amount ? amtNum.toFixed(3) : '—'}</td>
      <td>${inst.amountWords ? escapeHtml(inst.amountWords) : '—'}</td>
      <td>${inst.dueDate ? formatContractDate(inst.dueDate) : '—'}</td>
    </tr>`;
      })
      .join('');

  const extraNotes = c.contractNotes || c.notes;
  const notesRow = extraNotes
    ? `
    <tr>
      <td colspan="5" style="text-align:right; background-color:#fffbf0; border-top: 2px solid #8B4513; padding: 6px 10px;">
        <strong style="color:#8B4513;">الملاحظات الإضافية: </strong>${escapeHtml(extraNotes)}
      </td>
    </tr>`
    : '';

  const contractNotesClause = c.contractNotes
    ? `<div class="term-item" style="margin-top:4px;">
        <strong style="color:#8B4513;">ملاحظات: </strong>${escapeHtml(c.contractNotes)}
       </div>`
    : `<div class="term-item" style="margin-top:4px;">
        <strong style="color:#8B4513;">ملاحظات: </strong>مدة تجهيز ${propertyNoun} والانتهاء من الأعمال من قبل المقاول هي (20) يومًا من تاريخ توقيع الاتفاقية، وفي حال طلب الطرف الثاني أي إضافات، يتم تمديد المدة حسب طبيعة الأعمال المطلوبة.
       </div>`;

  const sharedCss = `
    @import url('https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700;900&display=swap');
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Tajawal', sans-serif; background-color: white; padding: 0; direction: rtl; }
    .page-container {
        width: 210mm;
        min-height: 297mm;
        margin: 0 auto 16px;
        background: white;
        position: relative;
        padding: 0;
        box-sizing: border-box;
    }
    .decorative-frame { position: absolute; top: 8mm; left: 8mm; right: 8mm; bottom: 8mm; border: 3px double #8B4513; pointer-events: none; }
    .decorative-frame::before { content: ''; position: absolute; top: 3mm; left: 3mm; right: 3mm; bottom: 3mm; border: 1px solid #B8860B; }
    .corner-ornament { position: absolute; width: 40px; height: 40px; border-style: solid; border-color: #8B4513; }
    .corner-ornament::before, .corner-ornament::after { content: ''; position: absolute; background-color: #8B4513; }
    .top-left-corner { top: 8mm; left: 8mm; border-width: 3px 0 0 3px; }
    .top-left-corner::before { width: 15px; height: 3px; top: -3px; left: 5px; }
    .top-left-corner::after { width: 3px; height: 15px; left: -3px; top: 5px; }
    .top-right-corner { top: 8mm; right: 8mm; border-width: 3px 3px 0 0; }
    .top-right-corner::before { width: 15px; height: 3px; top: -3px; right: 5px; }
    .top-right-corner::after { width: 3px; height: 15px; right: -3px; top: 5px; }
    .bottom-left-corner { bottom: 8mm; left: 8mm; border-width: 0 0 3px 3px; }
    .bottom-left-corner::before { width: 15px; height: 3px; bottom: -3px; left: 5px; }
    .bottom-left-corner::after { width: 3px; height: 15px; left: -3px; bottom: 5px; }
    .bottom-right-corner { bottom: 8mm; right: 8mm; border-width: 0 3px 3px 0; }
    .bottom-right-corner::before { width: 15px; height: 3px; bottom: -3px; right: 5px; }
    .bottom-right-corner::after { width: 3px; height: 15px; right: -3px; bottom: 5px; }
    .content-wrapper { position: relative; z-index: 1; padding: 14mm 18mm 14mm 18mm; min-height: 297mm; display: flex; flex-direction: column; justify-content: space-between; }
    .header { text-align: center; margin-bottom: 8px; }
    .header-top-bar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; border-bottom: 1.5px solid #8B4513; padding-bottom: 6px; }
    .header-logo-box { text-align: center; flex: 1; display: flex; justify-content: center; align-items: center; padding: 0 10px; }
    .header-logo-img { height: 48px; max-width: 220px; width: auto; object-fit: contain; }
    .header-meta-col { font-size: 10px; color: #444; line-height: 1.45; }
    .document-number { font-size: 11px; color: #333; margin-bottom: 4px; font-weight: 500; }
    .document-title { font-size: 19px; font-weight: 900; color: #000; margin-bottom: 3px; }
    .document-subtitle { font-size: 10.5px; color: #333; line-height: 1.5; margin-bottom: 6px; font-weight: 500; }
    .info-table { width: 100%; border-collapse: collapse; margin-bottom: 4px; font-size: 9.5px; }
    .info-table th, .info-table td { border: 1px solid #555; padding: 3px 6px; text-align: center; }
    .info-table th { background-color: #d3d3d3; font-weight: 700; color: #000; }
    .info-table td { background-color: #f9f9f9; font-weight: 400; }
    .section-title { font-size: 11px; font-weight: bold; margin: 4px 0 2px; color: #8B4513; text-align: center; border-bottom: 1px solid #8B4513; padding-bottom: 2px; }
    .terms-section { margin-bottom: 4px; }
    .term-item { margin-bottom: 3px; line-height: 1.45; font-size: 9.5px; text-align: justify; font-weight: 400; }
    .term-number { font-weight: 700; margin-left: 5px; }
    .signature-section { display: flex; justify-content: space-between; margin-top: 10px; margin-bottom: 8px; gap: 20px; }
    .signature-box { text-align: center; width: 48%; }
    .signature-label { font-size: 11px; font-weight: 700; margin-bottom: 20px; color: #8B4513; }
    .signature-line { border-top: 1.5px solid #333; margin-top: 20px; padding-top: 4px; font-size: 9.5px; }
    .footer { text-align: center; padding-top: 6px; border-top: 2px solid #8B4513; margin-top: 6px; font-size: 9.5px; color: #333; line-height: 1.5; }
    @media print {
        body { padding: 0; background: white; }
        .page-container {
            box-shadow: none;
            width: 210mm;
            height: 297mm;
            margin: 0;
            page-break-after: always;
            overflow: hidden;
        }
        .page-container:last-child {
            page-break-after: auto;
        }
    }
    @page { size: A4; margin: 0; }
  `;

  const frameHtml = `
    <div class="decorative-frame"></div>
    <div class="corner-ornament top-left-corner"></div>
    <div class="corner-ornament top-right-corner"></div>
    <div class="corner-ornament bottom-left-corner"></div>
    <div class="corner-ornament bottom-right-corner"></div>
  `;

  const footerHtml = `
    <div class="footer">
        <div>91939730 / 99371889 : تلفاكس - 316 : الرمز البريدي - 500 : ص.ب - 1603540 : ت.س</div>
        <div>CR:1603540, P.O. Box: 500, PCode: 316, GSM: 99371889 / 91939730, Sultanate of Oman</div>
    </div>
  `;

  const signaturesHtml = `
    <div class="signature-section">
        <div class="signature-box">
            <div class="signature-label">توقيع الطرف الثاني (المشتري):</div>
            <div class="signature-line">${escapeHtml(c.buyerSignature || '')}</div>
        </div>
        <div class="signature-box">
            <div class="signature-label">توقيع الطرف الأول (البائع):</div>
            <div class="signature-line">${escapeHtml(c.sellerSignature || '')}</div>
        </div>
    </div>
  `;

  const partiesTableHtml = `
        <div class="section-title">بيـــانـــات الأطـــراف</div>
        <table class="info-table">
          <thead>
            <tr>
              <th style="width:22%;">الطرف الثاني ( المشتري )</th>
              <th style="width:22%;">الطرف الأول ( البائع )</th>
              <th style="width:12%;">الأطراف</th>
            </tr>
          </thead>
          <tbody>
            <tr><td>${escapeHtml(c.buyerName || '-')}</td><td>${escapeHtml(c.sellerName || '-')}</td><td>الاسم</td></tr>
            <tr><td>${escapeHtml(c.buyerNationalId || '-')}</td><td>${escapeHtml(c.sellerNationalId || c.sellerCR || '-')}</td><td>الرقم المدني</td></tr>
            <tr><td>${escapeHtml(c.buyerNationality || '-')}</td><td>${escapeHtml(c.sellerNationality || '-')}</td><td>الجنسية</td></tr>
            <tr><td>${escapeHtml(c.buyerAddress || '-')}</td><td>${escapeHtml(c.sellerAddress || '-')}</td><td>العنوان</td></tr>
            <tr><td>${escapeHtml(c.buyerPhone || '-')}</td><td>${escapeHtml(c.sellerPhone || '-')}</td><td>رقم الهاتف</td></tr>
          </tbody>
        </table>`;

  const propertyTableHtml = (marginTopPx: number) => `
        <div class="section-title" style="margin-top:${marginTopPx}px;">بيانات العقار</div>
        <table class="info-table">
          <tbody>
            <tr>
              <td>${c.propertyLandNumber ? escapeHtml(c.propertyLandNumber) : '.........................'}</td>
              <th style="width: 15%;">رقم الارض</th>
              <td>${c.propertyArea ? `${escapeHtml(c.propertyArea)} متر مربع` : '.........................'}</td>
              <th style="width: 15%;">مساحة الارض</th>
            </tr>
            <tr>
              <td>${c.propertyBuiltUpArea ? `${escapeHtml(c.propertyBuiltUpArea)} متر مربع` : '.........................'}</td>
              <th>مساحة البناء</th>
              <td>${c.propertyDistrictNumber ? escapeHtml(c.propertyDistrictNumber) : '.........................'}</td>
              <th>رقم الحي</th>
            </tr>
            <tr>
              <td>${c.propertyGovernorate || c.propertyWilaya ? escapeHtml(c.propertyGovernorate || c.propertyWilaya) : '.........................'}</td>
              <th>المحافظة</th>
              <td>${c.propertyWilaya ? escapeHtml(c.propertyWilaya) : '.........................'}</td>
              <th>الولاية</th>
            </tr>
            <tr>
              <td>${c.propertyStreetNumber ? escapeHtml(c.propertyStreetNumber) : '.........................'}</td>
              <th>رقم السكة</th>
              <td>${c.propertyLocation ? escapeHtml(c.propertyLocation) : '.........................'}</td>
              <th>المنطقة / الموقع</th>
            </tr>
            <tr>
              <td colspan="3">${c.propertyMapNumber ? escapeHtml(c.propertyMapNumber) : '.........................'}</td>
              <th>رقم المخطط</th>
            </tr>
          </tbody>
        </table>`;

  const totalPriceNum = formatFiniteNumber(c.totalPrice);
  const depositNum = formatFiniteNumber(c.depositAmount);
  const remainingNum = formatFiniteNumber(c.remainingAmount);

  const totalPriceLocale = totalPriceNum !== null && c.totalPrice ? totalPriceNum.toLocaleString('en-US') : '0';
  const depositLocale = depositNum !== null && c.depositAmount ? depositNum.toLocaleString('en-US') : '........';
  const remainingLocale = remainingNum !== null && c.remainingAmount ? remainingNum.toLocaleString('en-US') : '........';

  const totalPriceFixed = totalPriceNum !== null && c.totalPrice ? totalPriceNum.toFixed(3) : '—';
  const depositFixed = depositNum !== null && c.depositAmount ? depositNum.toFixed(3) : '—';

  const totalWordsEsc = c.totalPriceWords ? escapeHtml(c.totalPriceWords) : '........';
  const depositWordsEsc = c.depositAmountWords ? escapeHtml(c.depositAmountWords) : '........';
  const remainingWordsEsc = c.remainingAmountWords ? escapeHtml(c.remainingAmountWords) : '........';

  const landNoEsc = c.propertyLandNumber ? escapeHtml(c.propertyLandNumber) : '........';
  const govEsc = c.propertyGovernorate ? escapeHtml(c.propertyGovernorate) : '........';
  const wilayaEsc = c.propertyWilaya ? escapeHtml(c.propertyWilaya) : '........';
  const locationEsc = c.propertyLocation ? escapeHtml(c.propertyLocation) : '........';
  const phaseClause = c.propertyPhase ? ` (${escapeHtml(c.propertyPhase)})` : '';

  if (!isMultiPage) {
    return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <title>${title} - ${contractNoEsc}</title>
  <style>${sharedCss}</style>
</head>
<body>
  <div class="page-container">
    ${frameHtml}
    <div class="content-wrapper">
      <div>
        <div class="header">
          <div class="header-top-bar">
            <div class="header-meta-col" style="text-align: right;">
              رقم العقد: <strong style="color: #8B4513;">${contractNoEsc}</strong><br>
              س.ت: <strong>${sellerCREsc}</strong>
            </div>
            <div class="header-logo-box">
              <img class="header-logo-img" src="${TELAL_LOGO_B64}" alt="تلال البداية - Telal Al-Bidaya" />
            </div>
            <div class="header-meta-col" style="text-align: left;">
              الإصدار: الموافق <strong>${createdDateStr}</strong><br>
              سلطنة عُمان
            </div>
          </div>
          <h1 class="document-title">${title}</h1>
          <p class="document-subtitle">تم بحمد لله الإتفاق بين الأطراف الموضحة بياناتهم فيما يلي :</p>
        </div>

        ${partiesTableHtml}

        ${propertyTableHtml(6)}

        <div class="section-title" style="margin-top:6px;">بنود الاتفاق</div>
        <div class="terms-section">
          <div class="term-item"><span class="term-number">1-</span> باع الطرف الأول إلى الطرف الثاني ${clause1Phrase} مقامًا على قطعة الأرض رقم (${landNoEsc})، الكائنة في محافظة ${govEsc} – ولاية ${wilayaEsc} – منطقة ${locationEsc}${phaseClause}، سلطنة عُمان.</div>
          <div class="term-item"><span class="term-number">2-</span> تم هذا الاتفاق مقابل مبلغ إجمالي قدره <strong>(${totalPriceLocale})</strong> ${totalWordsEsc} فقط.</div>
          <div class="term-item"><span class="term-number">3-</span> يقر الطرف الأول بأنه استلم مبلغًا وقدره <strong>(${depositLocale})</strong> ${depositWordsEsc} كدفعة مقدمة من ثمن البيع.</div>
          <div class="term-item"><span class="term-number">4-</span> يقر الطرف الثاني بالتزامه بسداد المبلغ المتبقي وقدره <strong>(${remainingLocale})</strong> ${remainingWordsEsc} عند التنازل الرسمي في وزارة الإسكان.</div>
          <div class="term-item"><span class="term-number">5-</span> يقر الطرف الأول بأن العقار خالٍ من أي رهون أو حجوزات أو موانع قانونية.</div>
          <div class="term-item"><span class="term-number">6-</span> يقر الطرف الثاني بمعاينة العقار وقبوله بحالته الراهنة نافيًا للجهالة.</div>
          <div class="term-item"><span class="term-number">7-</span> يتعهد الطرف الأول بضمان الإنشاءات ضد العيوب مثل التسربات والتشققات.</div>
          <div class="term-item"><span class="term-number">8-</span> يتحمل الطرف الثاني تكلفة أي تعديلات أو إضافات يطلبها بعد توقيع هذه الاتفاقية.</div>
          ${contractNotesClause}
          <div class="term-item" style="margin-top:4px;">تم هذا الاتفاق بحضور الطرفين، وقد أقرا بأهليتهما القانونية للتعاقد والتصرف شرعًا وقانونًا، وحُرر العقد من نسختين للعمل بموجبها.</div>
        </div>

        <div class="section-title" style="margin-top:6px;">جدول المدفوعات</div>
        <table class="info-table" style="margin-bottom:6px">
          <thead>
            <tr>
              <th style="width:5%;">#</th>
              <th>الدفعة</th>
              <th>المبلغ (ر.ع)</th>
              <th>كتابةً</th>
              <th>التاريخ</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>—</td>
              <td>السعر الكلي</td>
              <td>${totalPriceFixed}</td>
              <td>${c.totalPriceWords ? escapeHtml(c.totalPriceWords) : '—'}</td>
              <td>—</td>
            </tr>
            ${renderInstallmentRows(installments)}
            ${notesRow}
          </tbody>
        </table>
      </div>

      <div>
        ${signaturesHtml}
        ${footerHtml}
      </div>
    </div>
  </div>
</body>
</html>`;
  }

  // Chunk installments across pages (up to 20 per page)
  const chunkSize = 20;
  const installmentPages: (typeof installments)[] = [];
  for (let i = 0; i < installments.length; i += chunkSize) {
    installmentPages.push(installments.slice(i, i + chunkSize));
  }
  const totalPages = 1 + installmentPages.length;

  const installmentPagesHtml = installmentPages
    .map((chunk, pIdx) => {
      const pageNum = pIdx + 2;
      const isLastChunk = pIdx === installmentPages.length - 1;
      const startIdx = pIdx * chunkSize;

      return `
  <!-- PAGE ${pageNum}: PAYMENT SCHEDULE (PART ${pIdx + 1}) -->
  <div class="page-container">
    ${frameHtml}
    <div class="content-wrapper">
      <div>
        <div class="header">
          <div class="header-top-bar">
            <div class="header-meta-col" style="text-align: right;">
              #${contractNoEsc} (الصفحة ${pageNum} من ${totalPages})
            </div>
            <div class="header-logo-box">
              <img class="header-logo-img" src="${TELAL_LOGO_B64}" alt="تلال البداية - Telal Al-Bidaya" style="height: 38px; max-width: 170px;" />
            </div>
            <div class="header-meta-col" style="text-align: left;">
              الموافق ${createdDateStr}
            </div>
          </div>
          <h1 class="document-title" style="font-size: 16px; margin-top: 3px;">جدول المدفوعات والأقساط</h1>
          <p class="document-subtitle">ملحق تفصيلي للدفعات المالية التابعة لـ (${title}) رقم #${contractNoEsc}</p>
        </div>

        <table class="info-table" style="margin-top: 10px; margin-bottom: 14px;">
          <thead>
            <tr>
              <th style="width:6%;">#</th>
              <th style="width:28%;">الدفعة / المرحلة</th>
              <th style="width:20%;">المبلغ (ر.ع)</th>
              <th style="width:30%;">المبلغ كتابةً</th>
              <th style="width:16%;">تاريخ الاستحقاق</th>
            </tr>
          </thead>
          <tbody>
            ${pIdx === 0 ? `
            <tr style="font-weight:bold; background-color:#eaeaea;">
              <td>—</td>
              <td>إجمالي سعر العقد</td>
              <td>${totalPriceFixed}</td>
              <td>${c.totalPriceWords ? escapeHtml(c.totalPriceWords) : '—'}</td>
              <td>—</td>
            </tr>
            <tr style="background-color:#f0f8ff;">
              <td>—</td>
              <td>الدفعة المقدمة المدفوعة</td>
              <td>${depositFixed}</td>
              <td>${c.depositAmountWords ? escapeHtml(c.depositAmountWords) : '—'}</td>
              <td>${createdDateStr}</td>
            </tr>` : ''}
            ${renderInstallmentRows(chunk, startIdx)}
            ${isLastChunk ? notesRow : ''}
          </tbody>
        </table>
      </div>

      <div>
        ${signaturesHtml}
        ${footerHtml}
      </div>
    </div>
  </div>`;
    })
    .join('\n');

  // MULTI-PAGE LAYOUT when installments > 3
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <title>${title} - ${contractNoEsc}</title>
  <style>${sharedCss}</style>
</head>
<body>

  <!-- PAGE 1: CORE AGREEMENT & CLAUSES -->
  <div class="page-container">
    ${frameHtml}
    <div class="content-wrapper">
      <div>
        <div class="header">
          <div class="header-top-bar">
            <div class="header-meta-col" style="text-align: right;">
              رقم العقد: <strong style="color: #8B4513;">${contractNoEsc}</strong> (الصفحة 1 من ${totalPages})<br>
              س.ت: <strong>${sellerCREsc}</strong>
            </div>
            <div class="header-logo-box">
              <img class="header-logo-img" src="${TELAL_LOGO_B64}" alt="تلال البداية - Telal Al-Bidaya" />
            </div>
            <div class="header-meta-col" style="text-align: left;">
              الإصدار: الموافق <strong>${createdDateStr}</strong><br>
              سلطنة عُمان
            </div>
          </div>
          <h1 class="document-title">${title}</h1>
          <p class="document-subtitle">تم بحمد لله الإتفاق بين الأطراف الموضحة بياناتهم فيما يلي :</p>
        </div>

        ${partiesTableHtml}

        ${propertyTableHtml(8)}

        <div class="section-title" style="margin-top:8px;">بنود الاتفاق</div>
        <div class="terms-section">
          <div class="term-item"><span class="term-number">1-</span> باع الطرف الأول إلى الطرف الثاني ${clause1Phrase} مقامًا على قطعة الأرض رقم (${landNoEsc})، الكائنة في محافظة ${govEsc} – ولاية ${wilayaEsc} – منطقة ${locationEsc}${phaseClause}، سلطنة عُمان.</div>
          <div class="term-item"><span class="term-number">2-</span> تم هذا الاتفاق مقابل مبلغ إجمالي قدره <strong>(${totalPriceLocale})</strong> ${totalWordsEsc} فقط.</div>
          <div class="term-item"><span class="term-number">3-</span> يقر الطرف الأول بأنه استلم مبلغًا وقدره <strong>(${depositLocale})</strong> ${depositWordsEsc} كدفعة مقدمة من ثمن البيع.</div>
          <div class="term-item"><span class="term-number">4-</span> يقر الطرف الثاني بالتزامه بسداد المبلغ المتبقي وقدره <strong>(${remainingLocale})</strong> ${remainingWordsEsc} عند التنازل الرسمي في وزارة الإسكان.</div>
          <div class="term-item"><span class="term-number">5-</span> يقر الطرف الأول بأن العقار خالٍ من أي رهون أو حجوزات أو موانع قانونية، وفي حال ظهور خلاف ذلك يحق للطرف الثاني المطالبة برد كامل المبلغ المدفوع.</div>
          <div class="term-item"><span class="term-number">6-</span> يقر الطرف الثاني بمعاينة العقار واطلع على سند الملكية والكروكي الخاص به، وقبل به بحالته الراهنة نافيًا للجهالة.</div>
          <div class="term-item"><span class="term-number">7-</span> يتعهد الطرف الأول بضمان الإنشاءات ضد العيوب مثل التسربات والتشققات، على أن تكون ضمانات المواد من مسؤولية الشركات الموردة.</div>
          <div class="term-item"><span class="term-number">8-</span> يتحمل الطرف الثاني تكلفة أي تعديلات أو إضافات يطلبها بعد توقيع هذه الاتفاقية.</div>
          ${contractNotesClause}
          <div class="term-item" style="margin-top:6px; line-height:1.6;">تم هذا الاتفاق بحضور الطرفين، وقد أقرا بأهليتهما القانونية للتعاقد والتصرف شرعًا وقانونًا، وحُرر العقد من نسختين للعمل بموجبها، ويُعد جدول المدفوعات في الصفحة التالية جزءًا لا يتجزأ من هذا العقد.</div>
        </div>
      </div>

      <div>
        ${signaturesHtml}
        ${footerHtml}
      </div>
    </div>
  </div>

  ${installmentPagesHtml}

</body>
</html>`;
}
