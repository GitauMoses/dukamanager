"use client";

import { useState } from "react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { saveSettings } from "./actions";

type Settings = {
  shopName: string;
  pochiNumber: string;
  agentNumber: string;
  agentStoreNumber: string;
  lowStockAlertsEnabled: boolean;
  expiryAlertDaysBefore: number;
};

export function SettingsForm({ settings }: { settings: Settings }) {
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);

  async function handle(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    await saveSettings(new FormData(e.currentTarget));
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
    setPending(false);
  }

  const row = "space-y-1.5";

  return (
    <form onSubmit={handle} className="space-y-8">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className={row}>
          <Label htmlFor="s-name">Shop name</Label>
          <Input id="s-name" name="shopName" defaultValue={settings.shopName} required />
        </div>
        <div className={row}>
          <Label htmlFor="s-pochi">Pochi la Biashara number</Label>
          <Input id="s-pochi" name="pochiNumber" defaultValue={settings.pochiNumber} placeholder="07XX XXX XXX" inputMode="tel" />
        </div>
        <div className={row}>
          <Label htmlFor="s-agent">M-PESA agent number</Label>
          <Input id="s-agent" name="agentNumber" defaultValue={settings.agentNumber} placeholder="07XX XXX XXX" inputMode="tel" />
        </div>
        <div className={row}>
          <Label htmlFor="s-store">Agent store number</Label>
          <Input id="s-store" name="agentStoreNumber" defaultValue={settings.agentStoreNumber} placeholder="e.g. 12345" />
        </div>
        <div className={row}>
          <Label htmlFor="s-expiry">Expiry alert (days before)</Label>
          <Input id="s-expiry" name="expiryAlertDaysBefore" type="number" min="1" max="90"
            defaultValue={settings.expiryAlertDaysBefore} inputMode="numeric" />
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="lowStockAlertsEnabled" value="true"
          defaultChecked={settings.lowStockAlertsEnabled} className="h-4 w-4 accent-lime-500" />
        Enable low-stock alerts
      </label>
      <Button type="submit" disabled={pending}>
        {saved ? "Saved ✓" : pending ? "Saving…" : "Save settings"}
      </Button>
    </form>
  );
}
