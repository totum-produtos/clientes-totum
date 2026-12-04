"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createSPAClient, createSPASassClient } from "@/lib/supabase/client";
import { LoginScreen } from "@/components/login-screen";

// SSO do zap: se chegamos com ?redirect_to=<url>, o pós-login volta para /login,
// que emite o zap_token e redireciona. A validação do domínio fica em /login.
function postLoginPath(): string {
  const redirectTo = new URLSearchParams(window.location.search).get("redirect_to");
  return redirectTo ? `/login?redirect_to=${encodeURIComponent(redirectTo)}` : "/app";
}

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleError, setGoogleError] = useState("");

  const [magicLinkEmail, setMagicLinkEmail] = useState("");
  const [magicLinkLoading, setMagicLinkLoading] = useState(false);
  const [magicLinkError, setMagicLinkError] = useState("");
  const [magicLinkSent, setMagicLinkSent] = useState(false);

  const [emailCodeEmail, setEmailCodeEmail] = useState("");
  const [emailCodeValue, setEmailCodeValue] = useState("");
  const [emailCodeStep, setEmailCodeStep] = useState<"request" | "verify">("request");
  const [emailCodeLoading, setEmailCodeLoading] = useState(false);
  const [emailCodeError, setEmailCodeError] = useState("");

  // Pós-autenticação compartilhado: respeita MFA (aal2) e depois segue o
  // redirect do SSO do zap, ou cai em /app.
  const redirectAfterAuth = async (client: Awaited<ReturnType<typeof createSPASassClient>>) => {
    const supabase = client.getSupabaseClient();
    const { data: mfaData, error: mfaError } =
      await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (mfaError) throw mfaError;

    if (mfaData.nextLevel === "aal2" && mfaData.nextLevel !== mfaData.currentLevel) {
      router.push("/auth/2fa");
    } else {
      router.push(postLoginPath());
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const client = await createSPASassClient();
      const { error: signInError } = await client.loginEmail(email, password);
      if (signInError) throw signInError;

      await redirectAfterAuth(client);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ocorreu um erro inesperado");
    } finally {
      setLoading(false);
    }
  };

  // Passo 1: envia o código de 6 dígitos para o e-mail.
  const handleEmailCodeRequest = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setEmailCodeError("");
    setEmailCodeLoading(true);

    try {
      const client = await createSPASassClient();
      const { error: otpError } = await client.sendEmailOtp(emailCodeEmail);
      if (otpError) throw otpError;
      setEmailCodeValue("");
      setEmailCodeStep("verify");
    } catch (err) {
      setEmailCodeError(err instanceof Error ? err.message : "Ocorreu um erro inesperado");
    } finally {
      setEmailCodeLoading(false);
    }
  };

  // Passo 2: valida o código e estabelece a sessão (sem redirect/PKCE).
  const handleEmailCodeVerify = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setEmailCodeError("");
    setEmailCodeLoading(true);

    try {
      const client = await createSPASassClient();
      const { error: verifyError } = await client.verifyEmailOtp(
        emailCodeEmail,
        emailCodeValue.trim()
      );
      if (verifyError) throw verifyError;

      await redirectAfterAuth(client);
    } catch (err) {
      setEmailCodeError(err instanceof Error ? err.message : "Código inválido ou expirado");
    } finally {
      setEmailCodeLoading(false);
    }
  };

  const handleEmailCodeReset = () => {
    setEmailCodeStep("request");
    setEmailCodeValue("");
    setEmailCodeError("");
  };

  const handleGoogleClick = async () => {
    setGoogleError("");
    setGoogleLoading(true);

    try {
      const supabase = createSPAClient();
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}/api/auth/callback?next=${encodeURIComponent(postLoginPath())}` },
      });
      if (oauthError) throw oauthError;
      // signInWithOAuth navigates away on success; no need to clear loading here.
    } catch (err) {
      setGoogleError(err instanceof Error ? err.message : "Ocorreu um erro inesperado");
      setGoogleLoading(false);
    }
  };

  const handleMagicLinkSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setMagicLinkError("");
    setMagicLinkLoading(true);

    try {
      const client = await createSPASassClient();
      const { error: otpError } = await client.loginMagicLink(
        magicLinkEmail,
        `${window.location.origin}/api/auth/callback?next=${encodeURIComponent(postLoginPath())}`
      );
      if (otpError) throw otpError;
      setMagicLinkSent(true);
    } catch (err) {
      setMagicLinkError(err instanceof Error ? err.message : "Ocorreu um erro inesperado");
    } finally {
      setMagicLinkLoading(false);
    }
  };

  return (
    <LoginScreen
      email={email}
      password={password}
      showPassword={showPassword}
      loading={loading}
      error={error}
      onEmailChange={setEmail}
      onPasswordChange={setPassword}
      onTogglePassword={() => setShowPassword((v) => !v)}
      onSubmit={handleSubmit}
      onResetPassword={() => router.push("/auth/forgot-password")}
      onGoogleClick={handleGoogleClick}
      googleLoading={googleLoading}
      googleError={googleError}
      magicLinkEmail={magicLinkEmail}
      onMagicLinkEmailChange={setMagicLinkEmail}
      onMagicLinkSubmit={handleMagicLinkSubmit}
      magicLinkLoading={magicLinkLoading}
      magicLinkError={magicLinkError}
      magicLinkSent={magicLinkSent}
      onMagicLinkReset={() => {
        setMagicLinkSent(false);
        setMagicLinkError("");
      }}
      emailCodeEmail={emailCodeEmail}
      onEmailCodeEmailChange={setEmailCodeEmail}
      onEmailCodeRequest={handleEmailCodeRequest}
      emailCodeValue={emailCodeValue}
      onEmailCodeValueChange={setEmailCodeValue}
      onEmailCodeVerify={handleEmailCodeVerify}
      emailCodeStep={emailCodeStep}
      emailCodeLoading={emailCodeLoading}
      emailCodeError={emailCodeError}
      onEmailCodeReset={handleEmailCodeReset}
    />
  );
}
