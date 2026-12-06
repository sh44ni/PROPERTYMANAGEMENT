import { NextRequest, NextResponse } from 'next/server';
import { requireAuthenticatedUser } from '@/lib/apiAuth';
import { escapeHtml } from '@/lib/pdf/htmlEscape';
import { generatedPdfAttachment } from '@/server/remotePdf';
import { requireSameOrigin } from '@/server/http';
import { EMAIL_REGEX } from '@/lib/validators';

const MAX_PDF_BYTES = 15 * 1024 * 1024;
const MAX_PDF_BASE64_LENGTH = 20 * 1024 * 1024;

function getSubtypeArabicLabel(subtype?: string): string {
  switch (subtype) {
    case 'apartment':
      return 'شقة سكنية';
    case 'commercial_shop':
      return 'محل تجاري';
    case 'residential_commercial_building':
      return 'مبنى سكني / تجاري';
    case 'residential_house':
    default:
      return 'منزل سكني';
  }
}

function generateContractEmail(params: {
  buyerName: string;
  contractNumber: string;
  subtypeLabel: string;
  totalPrice: number;
  isRental?: boolean;
}): string {
  const { buyerName, contractNumber, subtypeLabel, totalPrice, isRental } = params;
  const title = isRental ? 'عقد إيجار' : `عقد ${subtypeLabel}`;
  const priceLabel = isRental ? 'الإيجار الشهري' : 'المبلغ الإجمالي';
  const bodyText = isRental
    ? 'يسعدنا إرسال نسخة من عقد الإيجار الخاص بك مرفقًا بهذا البريد الإلكتروني.'
    : 'يسعدنا إرسال نسخة من عقد البيع الخاص بك مرفقًا بهذا البريد الإلكتروني.';
  const formattedPrice = Number.isFinite(totalPrice) ? totalPrice.toFixed(3) : '0.000';

  return `<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin: 0; padding: 0; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f5f5f5; direction: rtl;">
    <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 600px; margin: 0 auto; background-color: #ffffff;">
        <!-- Header -->
        <tr>
            <td style="background-color: #605c53; padding: 30px; text-align: center;">
                <h1 style="color: #cea26e; margin: 0; font-size: 24px;">تلال البداية</h1>
                <p style="color: #ffffff; margin: 5px 0 0; font-size: 14px;">Telal Al-Bidaya Real Estate</p>
            </td>
        </tr>
        
        <!-- Content -->
        <tr>
            <td style="padding: 40px 30px;">
                <h2 style="color: #605c53; margin: 0 0 20px; font-size: 20px;">${escapeHtml(title)}</h2>
                
                <p style="color: #333; font-size: 16px; line-height: 1.8; margin: 0 0 20px;">
                    عزيزي / عزيزتي <strong>${escapeHtml(buyerName)}</strong>،
                </p>
                
                <p style="color: #333; font-size: 16px; line-height: 1.8; margin: 0 0 20px;">
                    ${bodyText}
                </p>
                
                <!-- Contract Details Box -->
                <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #faf8f5; border: 1px solid #e8d5b0; border-radius: 8px; margin: 20px 0;">
                    <tr>
                        <td style="padding: 20px;">
                            <table width="100%" cellpadding="0" cellspacing="0">
                                <tr>
                                    <td style="padding: 8px 0; border-bottom: 1px solid #e8d5b0; color: #666;">رقم العقد:</td>
                                    <td style="padding: 8px 0; border-bottom: 1px solid #e8d5b0; text-align: left; font-weight: bold; color: #333;">${escapeHtml(contractNumber)}</td>
                                </tr>
                                <tr>
                                    <td style="padding: 8px 0; border-bottom: 1px solid #e8d5b0; color: #666;">نوع العقد:</td>
                                    <td style="padding: 8px 0; border-bottom: 1px solid #e8d5b0; text-align: left; color: #333;">${escapeHtml(subtypeLabel)}</td>
                                </tr>
                                <tr>
                                    <td style="padding: 8px 0; color: #666;">${priceLabel}:</td>
                                    <td style="padding: 8px 0; text-align: left; font-weight: bold; color: #cea26e; font-size: 18px;">OMR ${formattedPrice}</td>
                                </tr>
                            </table>
                        </td>
                    </tr>
                </table>
                
                <p style="color: #333; font-size: 15px; line-height: 1.8; margin: 20px 0;">
                    يُرجى الاطلاع على العقد المرفق والتواصل معنا في حال وجود أي استفسار.
                </p>
                
                <p style="color: #333; font-size: 15px; line-height: 1.8; margin: 30px 0 0;">
                    مع أطيب التحيات،<br>
                    <strong>شركة تلال البداية للتطوير العقاري</strong>
                </p>
            </td>
        </tr>
        
        <!-- Footer -->
        <tr>
            <td style="background-color: #605c53; padding: 20px 30px; text-align: center;">
                <p style="color: #ffffff; font-size: 12px; margin: 0;">
                    Telal Al-Bidaya Real Estate<br>
                    P.O. Box: 500 | Postal Code: 316 | Sultanate of Oman<br>
                    Tel: 99371889 / 91939730
                </p>
            </td>
        </tr>
    </table>
</body>
</html>`;
}

// POST /api/send-contract-email
export async function POST(request: NextRequest) {
  const auth = await requireAuthenticatedUser(request);
  if (auth instanceof NextResponse) return auth;

  try {
    requireSameOrigin(request);
    const body: unknown = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const {
      buyerEmail,
      buyerName,
      recipientEmail,
      recipientName,
      pdfKey,
      contractNumber,
      contractType,
      saleContractSubtype,
      totalPrice,
      pdfBase64,
    } = body as Record<string, unknown>;

    const legacy = request.nextUrl.pathname === '/api/v1/contracts/send-email';
    const email = buyerEmail ?? recipientEmail;
    const recipient = buyerName ?? recipientName;
    const cleanEmail = typeof email === 'string' ? email.trim() : '';
    if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
      return NextResponse.json({ error: 'Valid buyer email is required' }, { status: 400 });
    }

    let pdfBytes: Buffer | undefined;
    if (typeof pdfKey === 'string') {
      try {
        pdfBytes = await generatedPdfAttachment(auth.user.id, pdfKey, MAX_PDF_BYTES);
      } catch {
        return NextResponse.json({ error: 'The saved PDF is unavailable or exceeds the attachment limit' }, { status: 400 });
      }
    } else if (!legacy || pdfBase64) {
      if (typeof pdfBase64 !== 'string' || !pdfBase64.trim()) {
      return NextResponse.json({ error: 'PDF data is required' }, { status: 400 });
    }

    const cleanBase64 = pdfBase64.replace(/^data:application\/pdf;base64,/i, '').trim();
    if (cleanBase64.length > MAX_PDF_BASE64_LENGTH) {
      return NextResponse.json(
        { error: 'PDF attachment exceeds maximum allowed size (15 MB)' },
        { status: 413 }
      );
    }

    if (!/^[A-Za-z0-9+/=\s]+$/.test(cleanBase64)) {
      return NextResponse.json({ error: 'Invalid PDF base64 payload' }, { status: 400 });
    }

    pdfBytes = Buffer.from(cleanBase64, 'base64');
    if (pdfBytes.byteLength === 0) {
      return NextResponse.json({ error: 'PDF attachment is empty' }, { status: 400 });
    }
    if (pdfBytes.byteLength > MAX_PDF_BYTES) {
      return NextResponse.json(
        { error: 'PDF attachment exceeds maximum allowed size (15 MB)' },
        { status: 413 }
      );
    }

    }

    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: 'Email service not configured' }, { status: 500 });
    }

    const isRental = contractType === 'rental';
    const subtypeStr = typeof saleContractSubtype === 'string' ? saleContractSubtype : undefined;
    const subtypeLabel = isRental ? 'إيجار' : getSubtypeArabicLabel(subtypeStr);
    const contractNoStr = typeof contractNumber === 'string' && contractNumber.trim() ? contractNumber.trim() : '—';
    const buyerNameStr = typeof recipient === 'string' && recipient.trim() ? recipient.trim() : 'العميل الكريم';
    const numericPrice = Number(totalPrice);
    const safePrice = Number.isFinite(numericPrice) ? numericPrice : 0;

    const emailHtml = generateContractEmail({
      buyerName: buyerNameStr,
      contractNumber: contractNoStr,
      subtypeLabel,
      totalPrice: safePrice,
      isRental,
    });

    const { Resend } = await import('resend');
    const resend = new Resend(apiKey);

    const safeFileBase = contractNoStr.replace(/[^a-zA-Z0-9_-]/g, '_') || 'contract';
    const rawSubject = isRental ? `عقد إيجار - ${contractNoStr}` : `عقد ${subtypeLabel} - ${contractNoStr}`;
    const subject = rawSubject.replace(/[\r\n]+/g, ' ');

    const { data, error } = await resend.emails.send({
      from: 'Telal Al-Bidaya <no-reply@telalalbidaya.cloud>',
      to: [cleanEmail],
      subject,
      html: emailHtml,
      attachments: pdfBytes ? [
        {
          filename: `${safeFileBase}.pdf`,
          content: pdfBytes,
          contentType: 'application/pdf',
        },
      ] : undefined,
    });

    if (error) {
      console.error('Email send error:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, id: data?.id });
  } catch (error) {
    console.error('Error sending contract email:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to send email' },
      { status: 500 }
    );
  }
}
