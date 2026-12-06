import { NextRequest, NextResponse } from 'next/server';
import { requireAuthenticatedUser } from '@/lib/apiAuth';
import { escapeHtml } from '@/lib/pdf/htmlEscape';
import { EMAIL_REGEX } from '@/lib/validators';

function generateReminderEmailHtml(params: {
  recipientName: string;
  propertyName?: string;
  unitNumber?: string;
  rentalCode?: string;
  amountDue?: number | string;
  dueDate?: string;
}): string {
  const {
    recipientName,
    propertyName,
    unitNumber,
    rentalCode,
    amountDue,
    dueDate,
  } = params;

  const safeRecipient = escapeHtml(recipientName);
  const safePropertyName = propertyName ? escapeHtml(propertyName) : '';
  const safeUnitNumber = unitNumber ? escapeHtml(unitNumber) : '';
  const propTextAr = safePropertyName
    ? `${safePropertyName}${safeUnitNumber ? ` (شقة/وحدة ${safeUnitNumber})` : ''}`
    : 'الوحدة المؤجرة';
  const propTextEn = safePropertyName
    ? `${safePropertyName}${safeUnitNumber ? ` (Unit ${safeUnitNumber})` : ''}`
    : 'your leased unit';

  const parsedAmount = amountDue !== undefined && amountDue !== null && String(amountDue).trim() !== ''
    ? Number(amountDue)
    : NaN;
  const rentFormatted = Number.isFinite(parsedAmount) ? `OMR ${parsedAmount.toFixed(3)}` : '—';
  const contractCode = escapeHtml(rentalCode || 'TELAL-RC-2026');
  const safeDueDate = dueDate ? escapeHtml(dueDate) : '';
  const todayStr = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>إشعار استحقاق الإيجار | Rent Payment Reminder</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700;800&family=Tajawal:wght@400;500;700;800&display=swap');
    * { box-sizing: border-box; }
  </style>
</head>
<body style="margin: 0; padding: 0; background-color: #0b0e14; font-family: 'Tajawal', 'Segoe UI', Tahoma, Arial, sans-serif; color: #f1f5f9; -webkit-font-smoothing: antialiased;">

  <!-- Outer Wrapper Table -->
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #0b0e14; padding: 24px 12px;">
    <tr>
      <td align="center">

        <!-- Main Card (620px Max) -->
        <table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width: 620px; background-color: #121620; border: 1px solid rgba(184, 150, 74, 0.35); border-radius: 12px; overflow: hidden; box-shadow: 0 16px 48px rgba(0, 0, 0, 0.7);">

          <!-- Brand Top Header -->
          <tr>
            <td style="background: linear-gradient(180deg, #1a1f2e 0%, #121622 100%); padding: 28px 24px 22px; text-align: center; border-bottom: 2px solid #b8964a;">
              <table width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="center">
                    <div style="font-family: 'Playfair Display', Georgia, serif; font-size: 19px; font-weight: 700; color: #ffffff; letter-spacing: 0.08em; text-transform: uppercase; line-height: 1.2;">
                      TELAL AL-BIDAYA
                    </div>
                    <div style="font-size: 15px; font-weight: 700; color: #d4b06a; margin-top: 4px; letter-spacing: 0.02em;">
                      شركة تلال البداية للتطوير وإدارة العقارات
                    </div>
                    <div style="font-size: 9.5px; color: #94a3b8; letter-spacing: 0.16em; text-transform: uppercase; margin-top: 5px;">
                      Luxury Real Estate & Property Asset Management
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Notice Title Banner -->
          <tr>
            <td style="background: #181e2b; padding: 12px 24px; border-bottom: 1px solid rgba(255, 255, 255, 0.06);">
              <table width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="right" style="direction: rtl; font-size: 13.5px; font-weight: 700; color: #d4b06a;">
                    إشعار تذكير بموعد سداد الإيجار
                  </td>
                  <td align="left" style="direction: ltr; font-family: 'Playfair Display', serif; font-size: 12px; font-weight: 600; color: #94a3b8; letter-spacing: 0.04em;">
                    RENT PAYMENT REMINDER
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Arabic Section -->
          <tr>
            <td style="padding: 28px 28px 16px; direction: rtl; text-align: right;">
              <p style="margin: 0 0 12px; font-size: 15px; font-weight: 700; color: #ffffff;">
                الأخ الفاضل / <span style="color: #d4b06a;">${safeRecipient}</span> المحترم،
              </p>
              <p style="margin: 0 0 16px; font-size: 13.5px; color: #cbd5e1; line-height: 1.8;">
                تحية طيبة وبعد،<br>
                نود تذكيركم الكريـم بحلول موعد سداد الإيجار الشهري المستحق لعقاركم المؤجر لدينا لدى <strong>شركة تلال البداية</strong>، والمبينة تفاصيله أدناه:
              </p>

              <!-- Arabic Data Table -->
              <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background: #161b26; border: 1px solid rgba(184, 150, 74, 0.22); border-radius: 8px; margin: 16px 0; font-size: 12.5px;">
                <tr>
                  <td style="padding: 10px 14px; color: #94a3b8; border-bottom: 1px solid rgba(255, 255, 255, 0.06); width: 38%;">المستأجر:</td>
                  <td style="padding: 10px 14px; color: #ffffff; font-weight: 700; border-bottom: 1px solid rgba(255, 255, 255, 0.06);">${safeRecipient}</td>
                </tr>
                <tr>
                  <td style="padding: 10px 14px; color: #94a3b8; border-bottom: 1px solid rgba(255, 255, 255, 0.06);">العقار / الوحدة:</td>
                  <td style="padding: 10px 14px; color: #ffffff; font-weight: 600; border-bottom: 1px solid rgba(255, 255, 255, 0.06);">${propTextAr}</td>
                </tr>
                <tr>
                  <td style="padding: 10px 14px; color: #94a3b8; border-bottom: 1px solid rgba(255, 255, 255, 0.06);">رقم العقد:</td>
                  <td style="padding: 10px 14px; color: #d4b06a; font-weight: 700; border-bottom: 1px solid rgba(255, 255, 255, 0.06);">${contractCode}</td>
                </tr>
                ${safeDueDate ? `
                <tr>
                  <td style="padding: 10px 14px; color: #94a3b8;">تاريخ الاستحقاق:</td>
                  <td style="padding: 10px 14px; color: #38bdf8; font-weight: 700;">${safeDueDate}</td>
                </tr>` : ''}
              </table>
            </td>
          </tr>

          <!-- Highlight Amount Card (Gold Box) -->
          <tr>
            <td style="padding: 0 28px 24px;">
              <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background: linear-gradient(135deg, #1c2230 0%, #171c28 100%); border: 2px solid #b8964a; border-radius: 8px; text-align: center; padding: 18px 20px;">
                <tr>
                  <td>
                    <div style="font-size: 11.5px; font-weight: 700; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 6px;">
                      المبلغ الإجمالي المستحق للسداد / Total Rent Due
                    </div>
                    <div style="font-family: 'Playfair Display', Georgia, serif; font-size: 28px; font-weight: 800; color: #d4b06a; letter-spacing: 0.04em;">
                      ${rentFormatted}
                    </div>
                    <div style="font-size: 11px; color: #94a3b8; margin-top: 4px;">
                      (ريال عُماني فقط لا غير / Omani Rials)
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- English Section -->
          <tr>
            <td style="padding: 16px 28px 24px; direction: ltr; text-align: left; border-top: 1px dashed rgba(184, 150, 74, 0.3);">
              <p style="margin: 0 0 10px; font-size: 14px; font-weight: 700; color: #ffffff;">
                Dear <span style="color: #d4b06a;">${safeRecipient}</span>,
              </p>
              <p style="margin: 0 0 14px; font-size: 13px; color: #cbd5e1; line-height: 1.7;">
                This is a friendly reminder that your monthly rent of <strong>${rentFormatted}</strong> for <strong>${propTextEn}</strong> is due for payment.
              </p>

              <!-- Payment Instructions Pill -->
              <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background: rgba(255, 255, 255, 0.02); border-left: 3px solid #b8964a; padding: 12px 14px; margin: 12px 0;">
                <tr>
                  <td style="font-size: 12px; color: #cbd5e1; line-height: 1.6;">
                    <strong>Payment Methods / طرق الدفع:</strong><br>
                    Kindly execute the transfer to Telal Al-Bidaya company bank account and reply to this email or send the transaction receipt via our management channels.<br>
                    <span style="font-size: 11.5px; color: #94a3b8; direction: rtl; display: inline-block; margin-top: 4px;">يرجى التكرم بالتحويل لحساب الشركة وموافاتنا بنسخة من إشعار السداد.</span>
                  </td>
                </tr>
              </table>

              <p style="margin: 18px 0 0; font-size: 12.5px; color: #94a3b8; line-height: 1.6;">
                Thank you for your valued cooperation.<br>
                <strong style="color: #d4b06a;">Management of Telal Al-Bidaya Real Estate</strong>
              </p>
            </td>
          </tr>

          <!-- Corporate Footer -->
          <tr>
            <td style="background: #0d1017; padding: 22px 24px; text-align: center; border-top: 1px solid rgba(255, 255, 255, 0.08);">
              <div style="font-size: 12px; font-weight: 700; color: #d4b06a; margin-bottom: 4px;">
                شركة تلال البداية للتطوير وإدارة العقارات ش.م.م
              </div>
              <div style="font-size: 11px; color: #94a3b8; line-height: 1.6;">
                Telal Al-Bidaya Real Estate Development & Property Management LLC<br>
                سلطنة عُمان | Muscat, Sultanate of Oman<br>
                الهاتف / Phone: +968 9937 1889 / +968 9193 9730 | البريد / Email: info@telalalbidaya.cloud
              </div>
              <div style="font-size: 10px; color: #64748b; margin-top: 10px; letter-spacing: 0.05em;">
                © ${new Date().getFullYear()} Telal Al-Bidaya. All Rights Reserved. Document issued on ${escapeHtml(todayStr)}.
              </div>
            </td>
          </tr>

        </table>

      </td>
    </tr>
  </table>

</body>
</html>`;
}

export async function POST(request: NextRequest) {
  const auth = await requireAuthenticatedUser(request);
  if (auth instanceof NextResponse) return auth;

  try {
    const body: unknown = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const {
      recipientEmail,
      recipientName,
      propertyName,
      unitNumber,
      rentalCode,
      amountDue,
      dueDate,
    } = body as Record<string, unknown>;

    const cleanEmail = typeof recipientEmail === 'string' ? recipientEmail.trim() : '';
    if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
      return NextResponse.json(
        { error: 'Valid recipient email address is required / يرجى إدخال عنوان بريد إلكتروني صالح للمستلم' },
        { status: 400 }
      );
    }

    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: 'Email service (RESEND_API_KEY) is not configured' },
        { status: 500 }
      );
    }

    const recipientStr =
      typeof recipientName === 'string' && recipientName.trim()
        ? recipientName.trim()
        : 'المستأجر الكريم / Valued Tenant';
    const propertyStr = typeof propertyName === 'string' ? propertyName.trim() : undefined;
    const unitStr = typeof unitNumber === 'string' ? unitNumber.trim() : undefined;
    const rentalCodeStr = typeof rentalCode === 'string' ? rentalCode.trim() : undefined;
    const dueDateStr = typeof dueDate === 'string' ? dueDate.trim() : undefined;
    const safeAmount =
      typeof amountDue === 'number' || typeof amountDue === 'string' ? amountDue : undefined;

    const emailHtml = generateReminderEmailHtml({
      recipientName: recipientStr,
      propertyName: propertyStr,
      unitNumber: unitStr,
      rentalCode: rentalCodeStr,
      amountDue: safeAmount,
      dueDate: dueDateStr,
    });

    const { Resend } = await import('resend');
    const resend = new Resend(apiKey);

    const propLabel = propertyStr ? `${propertyStr}${unitStr ? ` (Unit ${unitStr})` : ''}` : '';
    const rawSubject = `إشعار تذكير بسداد الإيجار ${propLabel ? `- ${propLabel}` : ''} | Rent Payment Reminder - Telal Al-Bidaya`;
    const emailSubject = rawSubject.replace(/[\r\n]+/g, ' ');

    const { data, error } = await resend.emails.send({
      from: 'Telal Al-Bidaya <no-reply@telalalbidaya.cloud>',
      to: [cleanEmail],
      subject: emailSubject,
      html: emailHtml,
    });

    if (error) {
      console.error('Reminder email sending error:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, id: data?.id });
  } catch (err: unknown) {
    console.error('Error in send-reminder-email API:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to send reminder email' },
      { status: 500 }
    );
  }
}
