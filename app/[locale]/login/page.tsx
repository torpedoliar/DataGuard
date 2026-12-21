import LoginForm from "@/components/auth/login-form";
import { getSettings } from "@/actions/settings";

export default async function LoginPage() {
  const appSettings = await getSettings();
  return <LoginForm appName={appSettings.appName} logoPath={appSettings.logoPath} />;
}
