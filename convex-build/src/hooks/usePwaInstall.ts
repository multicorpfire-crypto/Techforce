import { useState, useEffect } from "react";

export type PwaInstallState = {
  installPrompt: any | null;
  isInstalled: boolean;
  isIos: boolean;
  handleInstall: () => Promise<void>;
};

export function usePwaInstall(): PwaInstallState {
  const [installPrompt, setInstallPrompt] = useState<any>(null);
  const [isInstalled,   setIsInstalled]   = useState(false);

  const isIos = /iphone|ipad|ipod/i.test(
    typeof navigator !== "undefined" ? navigator.userAgent : ""
  );

  useEffect(() => {
    // Already running as installed app?
    const inStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as any).standalone === true;
    if (inStandalone) { setIsInstalled(true); return; }

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setInstallPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled",        onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled",        onInstalled);
    };
  }, []);

  async function handleInstall() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === "accepted") setInstallPrompt(null);
  }

  return { installPrompt, isInstalled, isIos, handleInstall };
}
