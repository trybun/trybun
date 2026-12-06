<#--
  Copy of keycloak.v2/login/login-reset-password.ftl of Keycloak 26.8.2
  (upstream sha256 66ef8a11259236a60c16463d7888e29348b1fd6cdc2e3555548c294556324452), #694.
  The field copies the macro `input` of keycloak.v2/login/field.ftl of Keycloak 26.8.2
  (upstream sha256 0d6afe0979f2398a417f4a2e16aca7c3d98ca039671b692bc6b51c7099cce1de), which
  cannot describe a field (`aria-describedby`).
  The keycloak.v2 template labels the button with `doSubmit`, which six pages share, and shows the
  instruction below the buttons. Changes, and nothing else:
  - the instruction is a paragraph above the field instead of the section `info` (so no
    `displayInfo`), and the field names it, and its error, in `aria-describedby` (GOV.UK hint,
    WCAG technique ARIA1): the field has the focus when the page opens, so a screen reader would
    skip a paragraph that is not tied to it;
  - the button has its own key `doSendResetLink`, naming what it does;
  - the field has `autocomplete="username"`, as the upstream template has after 26.8.2.
  apps/server/test/keycloak/theme-templates.integration.spec.ts fails when a template of the
  pinned image differs from its upstream sha256 above: merge the upstream changes, then update it.
-->
<#import "template.ftl" as layout>
<#import "field.ftl" as field>
<#import "buttons.ftl" as buttons>
<@layout.registrationLayout displayMessage=!messagesPerField.existsError('username'); section>
    <#if section = "header">
        ${msg("emailForgotTitle")}
    <#elseif section = "form">
        <form id="kc-reset-password-form" class="${properties.kcFormClass!}" action="${url.loginAction}" method="post">
            <p id="kc-reset-password-instruction" class="${properties.kcLoginMainFooterHelperText!}">
                <#if realm.duplicateEmailsAllowed>
                    ${msg("emailInstructionUsername")}
                <#else>
                    ${msg("emailInstruction")}
                </#if>
            </p>
            <#assign label>
                <#if !realm.loginWithEmailAllowed>${msg("username")}<#elseif !realm.registrationEmailAsUsername>${msg("usernameOrEmail")}<#else>${msg("email")}</#if>
            </#assign>
            <#assign error = messagesPerField.get('username')>
            <@field.group name="username" label=label error=error>
                <span class="${properties.kcInputClass} <#if error?has_content>${properties.kcError}</#if>">
                    <input id="username" name="username" value="${auth.attemptedUsername!''}" type="text" autocomplete="username" autofocus
                            aria-invalid="<#if error?has_content>true</#if>"
                            aria-describedby="kc-reset-password-instruction<#if error?has_content> input-error-username</#if>"/>
                    <@field.errorIcon error=error/>
                </span>
            </@field.group>

            <@buttons.actionGroup>
              <@buttons.button id="kc-form-buttons" label="doSendResetLink"/>
              <@buttons.buttonLink href=url.loginUrl label="backToLogin"/>
            </@buttons.actionGroup>

        </form>
    </#if>
</@layout.registrationLayout>
