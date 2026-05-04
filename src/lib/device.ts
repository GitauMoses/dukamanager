"use client";

const KEY = "duka-device-label";

export function getDeviceLabel(): string {
  if (typeof window === "undefined") return "server";
  let label = localStorage.getItem(KEY);
  if (!label) {
    label = `dev-${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(KEY, label);
  }
  return label;
}

export function setDeviceLabel(label: string) {
  localStorage.setItem(KEY, label);
}
