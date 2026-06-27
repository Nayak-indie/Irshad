"use client";

import { useMemo } from "react";
import type { useMessenger } from "@/features/messaging/use-messenger";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type MessengerState = ReturnType<typeof useMessenger>;

type Props = {
  messenger: MessengerState;
};

export function EntryGate({ messenger }: Props) {
  const gate = messenger.gateCopy;
  const isLogin = gate.profileSetupMode === "login";

  const detectedProfile = useMemo(
    () => gate.resolveProfileName(gate.profileNameInput),
    [gate, gate.profileNameInput],
  );

  const registered = messenger.registeredProfiles;

  return (
    <main className="relative grid min-h-screen place-items-center overflow-hidden bg-[#07080c] px-4 text-white">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(88,101,242,0.18),transparent_40%),radial-gradient(circle_at_bottom,rgba(0,194,255,0.08),transparent_35%)]" />
      <div className="relative w-full max-w-md rounded-[36px] border border-white/10 bg-white/[0.05] p-6 shadow-2xl shadow-black/50 backdrop-blur-2xl md:p-8">
        <div className="mb-5 flex items-center gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-2xl border border-white/10 bg-white/5 text-lg font-semibold text-cyan-200">
            I
          </div>
          <div>
            <p className="text-xs uppercase tracking-[0.35em] text-white/35">Irshad private access</p>
            <h1 className="text-2xl font-semibold">Secure entry gate</h1>
          </div>
        </div>
        <p className="text-sm leading-6 text-white/55">
          Enter the access code, then register a fresh animal profile (Cat, Fox, Owl, Bear, or Lynx) with your own password. Old demo accounts are not kept on this device.
        </p>

        {messenger.gateStatus === "locked" ? (
          <div className="mt-6 space-y-4">
            <Input
              value={gate.entryPasswordInput}
              onChange={(event) => gate.setEntryPasswordInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") void gate.submitEntryPassword();
              }}
              type={gate.visiblePassword ? "text" : "password"}
              placeholder="Access code"
              aria-label="Access code"
            />
            <label className="flex items-center gap-2 text-sm text-white/55">
              <input
                type="checkbox"
                checked={gate.visiblePassword}
                onChange={(event) => gate.setVisiblePassword(event.target.checked)}
                className="accent-cyanAccent"
              />
              Show code
            </label>
            {gate.gateError ? <p className="text-sm text-red-300">{gate.gateError}</p> : null}
            <Button
              className="h-12 w-full rounded-2xl shadow-lg shadow-accent/20"
              onClick={() => void gate.submitEntryPassword()}
            >
              Unlock
            </Button>
          </div>
        ) : null}

        {messenger.gateStatus === "need_profile" ? (
          <div className="mt-6 space-y-4">
            <div className="flex gap-2">
              {(["register", "login"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={`flex-1 rounded-2xl border px-3 py-2 text-sm ${
                    gate.profileSetupMode === mode ? "border-accent/60 bg-accent/15" : "border-white/10 bg-white/5"
                  }`}
                  onClick={() => gate.setProfileSetupMode(mode)}
                >
                  {mode === "register" ? "Register profile" : "Login profile"}
                </button>
              ))}
            </div>

            {isLogin ? (
              <div className="space-y-2">
                <Input
                  value={gate.profileNameInput}
                  onChange={(event) => gate.setProfileNameInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") gate.saveProfile();
                  }}
                  type="text"
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder="Type cat or fox (any case, messy ok)"
                  aria-label="Profile name"
                />
                {detectedProfile ? (
                  <p className="text-xs text-emerald-300">
                    Detected profile: <span className="font-semibold text-white">{detectedProfile}</span>
                  </p>
                ) : gate.profileNameInput.trim() ? (
                  <p className="text-xs text-amber-300">Include an animal name like cat or fox in what you typed.</p>
                ) : null}
                {registered.length > 0 ? (
                  <p className="text-xs text-white/40">Saved on this device: {registered.join(", ")}</p>
                ) : null}
                <div className="grid grid-cols-2 gap-2">
                  {messenger.availableProfileOptions.map((profile) => (
                    <button
                      key={profile}
                      type="button"
                      className={`rounded-2xl border px-3 py-2 text-left text-sm ${
                        detectedProfile === profile ? "border-accent/60 bg-accent/10" : "border-white/10 bg-white/5"
                      }`}
                      onClick={() => gate.setProfileNameInput(profile)}
                    >
                      <span className="font-medium">{profile}</span>
                      <span className="block text-xs text-white/45">tap to fill name</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <label className="block text-xs font-medium text-white/50" htmlFor="register-profile">
                  Profile
                </label>
                <select
                  id="register-profile"
                  value={detectedProfile ?? ""}
                  onChange={(event) => gate.setProfileNameInput(event.target.value)}
                  className="h-12 w-full rounded-2xl border border-white/10 bg-[#0a0c11] px-4 text-sm text-white outline-none focus:border-accent/60"
                >
                  <option value="" disabled>
                    Choose Cat, Fox, Owl, Bear, or Lynx
                  </option>
                  {messenger.availableProfileOptions.map((profile) => (
                    <option key={profile} value={profile}>
                      {profile}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <Input
              value={gate.profilePassword}
              onChange={(event) => gate.setProfilePassword(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") gate.saveProfile();
              }}
              type="password"
              placeholder={isLogin ? "Profile password" : "Choose a profile password (6+ characters)"}
              aria-label="Profile password"
            />

            {!isLogin ? (
              <Input
                value={gate.profileConfirmPassword}
                onChange={(event) => gate.setProfileConfirmPassword(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") gate.saveProfile();
                }}
                type="password"
                placeholder="Confirm profile password"
                aria-label="Confirm profile password"
              />
            ) : null}

            {gate.profileError ? <p className="text-sm text-red-300">{gate.profileError}</p> : null}

            <Button className="h-12 w-full rounded-2xl shadow-lg shadow-accent/20" onClick={gate.saveProfile}>
              {isLogin ? `Login as ${detectedProfile ?? "profile"}` : `Register as ${detectedProfile ?? "profile"}`}
            </Button>

            <p className="text-xs text-white/40">
              {isLogin
                ? "Login: type cat or fox anywhere in the box — Fox, FOX, or extra letters all work. Password stays saved on this device."
                : "Register once with a profile + password. Use Login next time to type your name (messy ok) + password."}
            </p>
          </div>
        ) : null}
      </div>
    </main>
  );
}
