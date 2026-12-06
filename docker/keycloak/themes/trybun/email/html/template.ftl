<#--
  Generated from packages/ui/src/styles/globals.css by scripts/generate-keycloak-theme.js.
  Do not edit: change the sources and run `pnpm build`.
-->
<#macro emailLayout>
<!DOCTYPE html>
<html lang="${locale.language}" dir="${(ltr)?then('ltr','rtl')}" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting" content="true">
<meta name="format-detection" content="telephone=no, date=no, address=no, email=no, url=no">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light only">
<title>${subject!realmName}</title>
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
<style>
p { margin: 0 0 16px; }
h2 { margin: 0 0 16px; font-size: 20px; line-height: 28px; }
a { color: #035f5c; text-decoration: underline; word-break: break-all; }
ol, ul { margin: 0 0 16px; padding: 0 0 0 24px; }
li { margin: 0 0 8px; }
table { border-collapse: collapse; mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
</style>
<!--[if mso]><style>body, table, td, div, p, a, li, h2 { font-family: 'Segoe UI', Arial, sans-serif !important; }</style><![endif]-->
</head>
<body xml:lang="${locale.language}" style="margin: 0; padding: 0; background-color: #f7fafa;">
<div role="article" aria-roledescription="${msg('emailRoleDescription')}" aria-label="${subject!realmName}" lang="${locale.language}" dir="${(ltr)?then('ltr','rtl')}" style="background-color: #f7fafa; padding: 32px 16px; font-size: medium; font-size: max(16px, 1rem);">
<!--[if mso]><table role="presentation" width="600" align="center" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<div style="max-width: 600px; margin: 0 auto;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%;">
<tr>
<td bgcolor="#ffffff" style="background-color: #ffffff; border-top: 4px solid #035f5c; border-radius: 12px 12px 0 0; padding: 24px 32px 16px 24px;">
<#-- 24 px, not 32: the plate of the mark adds the other 8 px, so the mark lines up with the text. -->
<#if url??>
<img src="${url.resourcesUrl}/img/trybun-logo-light.png" width="176" height="54" alt="Trybun" style="display: block; width: 176px; max-width: 100%; height: auto; border: 0;">
<#else>
<p style="margin: 0; padding: 8px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 24px; line-height: 38px; font-weight: 800; color: #152120;">Trybun</p>
</#if>
</td>
</tr>
<tr>
<td bgcolor="#ffffff" style="background-color: #ffffff; border-radius: 0 0 12px 12px; padding: 16px 32px 16px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 16px; line-height: 24px; color: #152120;">
<#-- A link shows its address, which may be one long word (an action token). Keycloak's sanitizer
  removes a style of the link itself, so the body breaks such a word instead of widening the
  e-mail, and the style block breaks links anywhere (caniemail css-word-break). -->
<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 16px; line-height: 24px; color: #152120; word-break: break-word; overflow-wrap: anywhere;">
<#nested>
</div>
</td>
</tr>
<tr>
<td style="padding: 24px 32px 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 14px; line-height: 20px; color: #566060; text-align: center;">
<p style="margin: 0 0 4px;">Trybun</p>
<p style="margin: 0;">${msg('emailFooterReason', realmName)}</p>
</td>
</tr>
</table>
</div>
<!--[if mso]></td></tr></table><![endif]-->
</div>
</body>
</html>
</#macro>
