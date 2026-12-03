export interface PrescriptionEmailData {
  rxId: string;
  medicineTitle: string;
  status: string;
  dateText: string;
}

const escapeHtml = (value: string): string =>
  value.replace(
    /[&<>"']/g,
    (ch) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        ch
      ] ?? ch,
  );

/** Адаптивний HTML-лист: верифікація рецепта фармацевтом та готовність ліків. */
export function buildPrescriptionEmail(data: PrescriptionEmailData): string {
  const rx = escapeHtml(data.rxId);
  const medicine = escapeHtml(data.medicineTitle);
  return `<!DOCTYPE html>
<html lang="uk">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Рецепт верифіковано</title>
</head>
<body style="margin:0;padding:0;background:#f4f6f8;font-family:Arial,Helvetica,sans-serif;color:#1f2937;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f4f6f8;padding:24px 0;">
    <tr><td align="center">
      <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:8px;overflow:hidden;">
        <tr>
          <td style="background:#0f766e;padding:24px;color:#ffffff;">
            <div style="font-size:22px;font-weight:bold;">E-Commerce Store · Онлайн-аптека</div>
            <div style="font-size:14px;opacity:0.9;margin-top:4px;">Повідомлення про стан вашого рецепта</div>
          </td>
        </tr>
        <tr>
          <td style="padding:24px;">
            <h1 style="font-size:20px;margin:0 0 12px;">Рецепт верифіковано фармацевтом</h1>
            <p style="font-size:15px;line-height:1.5;margin:0 0 20px;">
              Дякуємо за очікування. Ваш рецепт перевірено, а препарат готовий до видачі.
            </p>
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;font-size:14px;">
              <tr>
                <td style="padding:10px;border-bottom:1px solid #e5e7eb;color:#6b7280;">Номер рецепта</td>
                <td style="padding:10px;border-bottom:1px solid #e5e7eb;font-weight:bold;">${rx}</td>
              </tr>
              <tr>
                <td style="padding:10px;border-bottom:1px solid #e5e7eb;color:#6b7280;">Препарат</td>
                <td style="padding:10px;border-bottom:1px solid #e5e7eb;">${medicine}</td>
              </tr>
              <tr>
                <td style="padding:10px;border-bottom:1px solid #e5e7eb;color:#6b7280;">Статус</td>
                <td style="padding:10px;border-bottom:1px solid #e5e7eb;"><span style="background:#dcfce7;color:#166534;padding:2px 8px;border-radius:12px;">${escapeHtml(data.status)}</span></td>
              </tr>
              <tr>
                <td style="padding:10px;color:#6b7280;">Дата оновлення</td>
                <td style="padding:10px;">${escapeHtml(data.dateText)}</td>
              </tr>
            </table>
            <div style="text-align:center;margin:28px 0 8px;">
              <a href="http://localhost:3000/client.html" style="background:#0f766e;color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:6px;display:inline-block;font-weight:bold;">Переглянути рецепт</a>
            </div>
          </td>
        </tr>
        <tr>
          <td style="padding:16px 24px;background:#f9fafb;font-size:12px;color:#6b7280;text-align:center;">
            Це автоматичний лист, відповідати на нього не потрібно.
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}
