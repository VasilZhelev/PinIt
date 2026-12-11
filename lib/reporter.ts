"use client";

const TOKEN_KEY = "pinit_reporter_token";
const MINE_KEY = "pinit_my_signals";
const PLUS_KEY = "pinit_plus_ones";

export function getReporterToken(): string {
  let tok = localStorage.getItem(TOKEN_KEY);
  if (!tok) {
    tok = crypto.randomUUID();
    localStorage.setItem(TOKEN_KEY, tok);
  }
  return tok;
}

type Mine = Record<string, string>; // signal id → last seen status

export function getMine(): Mine {
  try {
    return JSON.parse(localStorage.getItem(MINE_KEY) || "{}");
  } catch {
    return {};
  }
}

export function setMine(id: string, status: string) {
  const m = getMine();
  m[id] = status;
  localStorage.setItem(MINE_KEY, JSON.stringify(m));
  window.dispatchEvent(new Event("pinit:mine"));
}

export function getPlusOnes(): string[] {
  try {
    return JSON.parse(localStorage.getItem(PLUS_KEY) || "[]");
  } catch {
    return [];
  }
}

export function addPlusOne(id: string) {
  const l = getPlusOnes();
  if (!l.includes(id)) l.push(id);
  localStorage.setItem(PLUS_KEY, JSON.stringify(l));
}
