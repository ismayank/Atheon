interface OtpEmailOptions {
  otp: string;
  purpose: 'SIGNUP' | 'LOGIN';
  expiryMinutes: number;
}

export function buildOtpEmailHtml({
  otp,
  purpose,
  expiryMinutes,
}: OtpEmailOptions): string {
  const heading = purpose === 'SIGNUP' ? 'Welcome to Atheon.' : 'Welcome back.';

  const description =
    purpose === 'SIGNUP'
      ? 'You are one step closer to building a stronger, healthier you.'
      : 'Use this code to securely sign in to your Atheon account.';

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light">
  <title>Your Atheon verification code</title>
</head>
<body style="margin:0;padding:0;background-color:#eef1e9;font-family:Arial,Helvetica,sans-serif;color:#253E2F;">

  <div style="display:none;font-size:1px;color:#eef1e9;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">
    Your Atheon verification code is ${otp}. It expires in ${expiryMinutes} minutes.
  </div>

  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"
    style="background-color:#eef1e9;padding:32px 12px;">
    <tr>
      <td align="center">

        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"
          style="max-width:560px;background-color:#ffffff;border-radius:16px;overflow:hidden;">

          <!-- Brand header -->
          <tr>
            <td style="background-color:#253E2F;padding:28px 36px;">
              <img
                src="https://uuiclunybludyeeezqie.supabase.co/storage/v1/object/public/atheon-assets/atheon-wordmark-dark.png"
                alt="Atheon"
                width="240"
                style="display:block;width:240px;max-width:100%;height:auto;border:0;outline:none;text-decoration:none;"
              />
            </td>
          </tr>

          <!-- Intro -->
          <tr>
            <td style="padding:38px 36px 16px;">
              <div style="font-size:27px;line-height:35px;font-weight:bold;color:#253E2F;">
                ${heading}
              </div>
              <div style="margin-top:12px;font-size:15px;line-height:25px;color:#596658;">
                ${description}
              </div>
            </td>
          </tr>

          <!-- OTP -->
          <tr>
            <td style="padding:20px 36px 12px;">
              <div style="font-size:12px;font-weight:bold;letter-spacing:1.5px;color:#527354;text-align:center;">
                YOUR VERIFICATION CODE
              </div>

              <div style="margin-top:14px;padding:24px 12px;background-color:#E9EEDF;border-radius:12px;text-align:center;">
                <div style="font-size:34px;line-height:42px;font-weight:bold;letter-spacing:9px;color:#253E2F;">
                  ${otp}
                </div>
                <div style="margin-top:12px;font-size:13px;color:#527354;">
                  Expires in ${expiryMinutes} minutes
                </div>
              </div>
            </td>
          </tr>

          <!-- Security note -->
          <tr>
            <td style="padding:20px 36px 32px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td width="28" valign="top" style="font-size:18px;color:#527354;">
                    &#10003;
                  </td>
                  <td style="font-size:13px;line-height:21px;color:#596658;">
                    For your security, never share this verification code with anyone.
                    Atheon will never ask you to disclose it.
                  </td>
                </tr>
              </table>

              <div style="margin-top:22px;padding-top:18px;border-top:1px solid #E4E8DD;font-size:13px;line-height:21px;color:#71806D;">
                Didn't request this code? You can safely ignore this email.
                No account changes will be made.
              </div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color:#EEF0E7;padding:25px 24px;text-align:center;">
              <div style="font-size:13px;font-weight:bold;letter-spacing:3px;color:#527354;">
                TRAIN &bull; TRACK &bull; EVOLVE
              </div>
              <div style="margin-top:9px;font-size:12px;line-height:19px;color:#71806D;">
                Your fitness. Your intelligence. Your evolution.
              </div>
              <div style="margin-top:18px;font-size:11px;color:#899485;">
                &copy; 2026 Atheon. All rights reserved.
              </div>
            </td>
          </tr>

        </table>

        <div style="padding:20px 12px;font-size:11px;color:#899485;text-align:center;">
          This is an automated security email. Please do not reply.
        </div>

      </td>
    </tr>
  </table>
</body>
</html>
`;
}

export function buildOtpEmailText({
  otp,
  purpose,
  expiryMinutes,
}: OtpEmailOptions): string {
  const heading = purpose === 'SIGNUP' ? 'Welcome to Atheon.' : 'Welcome back.';

  return `${heading}

Your Atheon verification code is: ${otp}

This code expires in ${expiryMinutes} minutes.

For your security, never share this code with anyone.
If you did not request this code, you can safely ignore this email.

TRAIN · TRACK · EVOLVE
Your fitness. Your intelligence. Your evolution.

© 2026 Atheon. All rights reserved.
`;
}
