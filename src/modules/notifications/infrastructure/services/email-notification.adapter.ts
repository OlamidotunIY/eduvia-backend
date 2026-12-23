import { Injectable, Logger } from '@nestjs/common';
import { IEmailNotificationPort, SendEmailParams } from '../../domain';

@Injectable()
export class EmailNotificationAdapter implements IEmailNotificationPort {
  private readonly logger = new Logger(EmailNotificationAdapter.name);

  async sendEmail(params: SendEmailParams): Promise<void> {
    const apiKey = process.env['RESEND_API_KEY'];
    const from = process.env['RESEND_FROM_EMAIL'];
    if (!apiKey || !from) {
      throw new Error(
        'RESEND_API_KEY and RESEND_FROM_EMAIL are required for transactional email delivery',
      );
    }

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: params.subject,
        html: this.renderTemplate(params),
      }),
    });

    if (!response.ok) {
      const details = await response.text();
      this.logger.error(
        `Transactional email provider rejected '${params.template}' for '${params.to}': ${response.status}`,
      );
      throw new Error(`Resend email delivery failed: ${details}`);
    }
  }

  private renderTemplate(params: SendEmailParams): string {
    if (params.template === 'parent-enrollment-invite') {
      const orgName = String(params.context['orgName'] ?? 'An Eduvia Organization');
      const inviteeName = String(params.context['inviteeName'] ?? 'Parent');
      const subjectName = String(params.context['subjectName'] ?? '');
      const classroomName = String(params.context['classroomName'] ?? '');
      const scheduleLabel = String(params.context['scheduleLabel'] ?? '');
      const formatLabel = String(params.context['formatLabel'] ?? '1-on-1');
      const priceLabel = String(params.context['priceLabel'] ?? 'Complimentary');
      const personalNote = String(params.context['personalNote'] ?? '');
      const inviteUrl = String(params.context['inviteUrl'] ?? '');
      const expiresDate = String(params.context['expiresDate'] ?? '');

      return `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #111827;">
          <h2 style="margin: 0 0 8px; font-size: 20px;">You're invited to enroll with ${orgName}</h2>
          <p style="margin: 0 0 16px; color: #4b5563; line-height: 1.5;">Hi ${inviteeName},</p>
          <p style="margin: 0 0 16px; color: #4b5563; line-height: 1.5;">
            <strong>${orgName}</strong> has invited you to enroll your child in <strong>${classroomName || subjectName}</strong> on Eduvia.
          </p>
          ${personalNote ? `<blockquote style="margin: 0 0 18px; padding: 12px 16px; background: #f9fafb; border-left: 3px solid #10b981; color: #374151; font-style: italic;">${personalNote}</blockquote>` : ''}
          <div style="border: 1px solid #e5e7eb; border-radius: 12px; padding: 16px; margin-bottom: 20px; background: #ffffff;">
            <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
              ${subjectName ? `<tr><td style="padding: 6px 0; color: #6b7280;">Subject</td><td style="padding: 6px 0; text-align: right; font-weight: 600;">${subjectName}</td></tr>` : ''}
              ${classroomName ? `<tr><td style="padding: 6px 0; color: #6b7280;">Classroom</td><td style="padding: 6px 0; text-align: right; font-weight: 600;">${classroomName}</td></tr>` : ''}
              ${scheduleLabel ? `<tr><td style="padding: 6px 0; color: #6b7280;">Schedule</td><td style="padding: 6px 0; text-align: right; font-weight: 600;">${scheduleLabel}</td></tr>` : ''}
              <tr><td style="padding: 6px 0; color: #6b7280;">Format</td><td style="padding: 6px 0; text-align: right; font-weight: 600;">${formatLabel}</td></tr>
              <tr><td style="padding: 8px 0 0; border-top: 1px solid #f3f4f6; color: #6b7280; font-weight: 600;">Tuition</td><td style="padding: 8px 0 0; border-top: 1px solid #f3f4f6; text-align: right; font-weight: 700; font-size: 16px; color: #059669;">${priceLabel}</td></tr>
            </table>
          </div>
          <div style="text-align: center; margin-bottom: 20px;">
            <a href="${inviteUrl}" style="display: inline-block; background: #059669; color: #ffffff; text-decoration: none; font-weight: 600; padding: 12px 24px; border-radius: 8px; font-size: 15px;">
              Accept Invitation &amp; Enroll
            </a>
          </div>
          <p style="margin: 0; font-size: 12px; color: #9ca3af; text-align: center;">
            ${expiresDate ? `This invitation expires on ${expiresDate}. ` : ''}If the button doesn't work, copy this link into your browser:<br/>
            <a href="${inviteUrl}" style="color: #059669; word-break: break-all;">${inviteUrl}</a>
          </p>
        </div>
      `;
    }

    if (params.template === 'org-member-invite') {
      const orgName = String(params.context['orgName'] ?? 'An Eduvia Academy');
      const inviterName = String(params.context['inviterName'] ?? '');
      const role = String(params.context['role'] ?? 'Member');
      const inviteUrl = String(params.context['inviteUrl'] ?? '');
      const expiresDate = String(params.context['expiresDate'] ?? '');

      return `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #111827;">
          <h2 style="margin: 0 0 8px; font-size: 20px;">You're invited to join ${orgName}</h2>
          <p style="margin: 0 0 16px; color: #4b5563; line-height: 1.5;">
            ${inviterName ? `<strong>${inviterName}</strong> has invited you` : 'You have been invited'} to join <strong>${orgName}</strong> on Eduvia as <strong>${role}</strong>.
          </p>
          <div style="border: 1px solid #e5e7eb; border-radius: 12px; padding: 16px; margin-bottom: 20px; background: #ffffff;">
            <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
              <tr><td style="padding: 6px 0; color: #6b7280;">Organization</td><td style="padding: 6px 0; text-align: right; font-weight: 600;">${orgName}</td></tr>
              <tr><td style="padding: 6px 0; color: #6b7280;">Role</td><td style="padding: 6px 0; text-align: right; font-weight: 600;">${role}</td></tr>
            </table>
          </div>
          <div style="text-align: center; margin-bottom: 20px;">
            <a href="${inviteUrl}" style="display: inline-block; background: #059669; color: #ffffff; text-decoration: none; font-weight: 600; padding: 12px 24px; border-radius: 8px; font-size: 15px;">
              Accept Invitation
            </a>
          </div>
          <p style="margin: 0; font-size: 12px; color: #9ca3af; text-align: center;">
            ${expiresDate ? `This invitation expires on ${expiresDate}. ` : ''}If the button doesn't work, copy this link into your browser:<br/>
            <a href="${inviteUrl}" style="color: #059669; word-break: break-all;">${inviteUrl}</a>
          </p>
        </div>
      `;
    }

    const code = typeof params.context['code'] === 'string'
      ? params.context['code']
      : null;
    if (code) {
      return `<p>${params.template === 'password-reset' ? 'Use this code to reset your password' : 'Use this code to verify your email address'}:</p><p style="font-size: 28px; font-weight: 700; letter-spacing: 0.2em;">${code}</p><p>This code expires in ${params.context['expiresInMinutes'] ?? 10} minutes.</p>`;
    }
    const body = typeof params.context['body'] === 'string'
      ? params.context['body']
      : params.subject;
    return `<h1>${params.subject}</h1><p>${body}</p>`;
  }
}
