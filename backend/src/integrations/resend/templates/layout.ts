export const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export interface EmailBrand {
  storeName: string;
  siteUrl: string;
  phone: string | null;
  email: string | null;
}

export interface EmailContent {
  title: string;
  /** Paragraphes en texte brut, échappés par le gabarit. */
  paragraphs: string[];
  /** HTML déjà sûr, inséré tel quel. */
  blockHtml?: string;
  button?: { label: string; url: string };
  footnote?: string;
}

const FONT = "font-family:'Hanken Grotesk',Helvetica,Arial,sans-serif";

export function renderEmail(brand: EmailBrand, content: EmailContent): string {
  const p = (text: string, style = '') =>
    `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:#263957;${style}">${escapeHtml(text)}</p>`;
  const contact = [brand.phone, brand.email].filter((x): x is string => !!x).map(escapeHtml).join(', ');
  return `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escapeHtml(content.title)}</title></head>
<body style="margin:0;padding:0;background:#F4F6FA;${FONT}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F6FA"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#FFFFFF">
<tr><td style="background:#101C35;padding:28px 32px;border-bottom:4px solid #F58220"><a href="${escapeHtml(brand.siteUrl)}" style="color:#FFFFFF;font-size:22px;text-decoration:none"><img src="${escapeHtml(brand.siteUrl)}/brand/email-symbole.png" width="25" height="30" alt="" style="vertical-align:middle;border:0;margin-right:12px">${escapeHtml(brand.storeName)}</a></td></tr>
<tr><td style="padding:36px 32px 24px">
<h1 style="margin:0 0 20px;font-size:26px;line-height:1.25;font-weight:500;color:#101C35">${escapeHtml(content.title)}</h1>
${content.paragraphs.map((t) => p(t)).join('\n')}
${content.blockHtml ?? ''}
${content.button ? `<p style="margin:28px 0"><a href="${escapeHtml(content.button.url)}" style="display:inline-block;background:#F58220;color:#080D18;padding:14px 26px;font-size:16px;font-weight:600;text-decoration:none">${escapeHtml(content.button.label)}</a></p>` : ''}
${content.footnote ? p(content.footnote, 'font-size:14px') : ''}
</td></tr>
<tr><td style="padding:20px 32px 28px;border-top:1px solid #DDE3EE;font-size:13px;line-height:1.6;color:#263957">${escapeHtml(brand.storeName)}${contact ? `<br>${contact}` : ''}</td></tr>
</table></td></tr></table></body></html>`;
}
