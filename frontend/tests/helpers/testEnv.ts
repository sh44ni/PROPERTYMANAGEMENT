export interface ResendSendPayload {
  from: string;
  to: string[];
  subject: string;
  html: string;
  attachments?: Array<{
    filename: string;
    content: Buffer;
    contentType: string;
  }>;
}

export interface ResendSendResult {
  data: { id: string } | null;
  error: { message: string } | null;
}

interface TelalTestGlobal {
  __telalTestCookies?: Record<string, string | undefined>;
  __telalMockResendSend?: (payload: ResendSendPayload, apiKey: string) => Promise<ResendSendResult> | ResendSendResult;
}

export function setTestCookies(cookiesMap: Record<string, string | undefined>): void {
  (globalThis as unknown as TelalTestGlobal).__telalTestCookies = cookiesMap;
}

export function setMockResendSend(
  handler: ((payload: ResendSendPayload, apiKey: string) => Promise<ResendSendResult> | ResendSendResult) | undefined
): void {
  (globalThis as unknown as TelalTestGlobal).__telalMockResendSend = handler;
}
