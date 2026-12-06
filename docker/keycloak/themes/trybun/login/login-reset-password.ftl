<#--
  Copy of keycloak.v2/login/login-reset-password.ftl of Keycloak 26.8.2
  (upstream sha256 66ef8a11259236a60c16463d7888e29348b1fd6cdc2e3555548c294556324452), #694.
  The keycloak.v2 template labels the button with `doSubmit`, which six pages share, and shows the
  instruction below the buttons. Changes, and nothing else:
  - the instruction is a paragraph above the field, which it describes, instead of the section
    `info` (so no `displayInfo`);
  - the button has its own key `doSendResetLink`, naming what it does;
  - the field has `autocomplete="username"`, as the upstream template has after 26.8.2.
  apps/server/test/keycloak/theme-templates.integration.spec.ts fails when the template of the
  pinned image differs from the upstream sha256 above: merge the upstream changes, then update it.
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
            <@field.input name="username" label=label autocomplete="username" value=auth.attemptedUsername!'' autofocus=true />

            <@buttons.actionGroup>
              <@buttons.button id="kc-form-buttons" label="doSendResetLink"/>
              <@buttons.buttonLink href=url.loginUrl label="backToLogin"/>
            </@buttons.actionGroup>

        </form>
    </#if>
</@layout.registrationLayout>
