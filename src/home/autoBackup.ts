import Dexie, { type Table } from "dexie";
import { useSyncExternalStore } from "react";
import { db, exportBackup } from "../storage/db";
import { fileDate, markBackup } from "./backup";

/**
 * Saves a backup file in a folder that the teacher chose once (Chrome and Edge only).
 * A file for every day, and the last KEEP_DAYS files are kept.
 */

type Permission = "granted" | "denied" | "prompt";
/** Parts of the File System Access API that TypeScript doesn't know yet. */
type Folder = FileSystemDirectoryHandle & {
  queryPermission(o: { mode: "readwrite" }): Promise<Permission>;
  requestPermission(o: { mode: "readwrite" }): Promise<Permission>;
  keys(): AsyncIterable<string>;
};
type PickerWindow = Window & { showDirectoryPicker?: (o: { id: string; mode: "readwrite" }) => Promise<Folder> };

interface FolderRecord {
  id: "backup";
  folder: Folder;
  /** What was in the last file, to skip a backup when nothing changed. */
  saved?: string;
  at?: number;
}

export type AutoBackup =
  /** The browser can't write to a folder. */
  | { state: "unsupported" }
  | { state: "loading" }
  | { state: "off" }
  | { state: "on" | "saving"; folder: string; at?: number }
  /** The browser asks for the permission again after it was closed, and only a click can answer. */
  | { state: "permission"; folder: string; at?: number }
  | { state: "error"; folder: string; at?: number; message: string };

const KEEP_DAYS = 14;
const FILE = /^גיבוי-אוטומטי-\d{4}-\d\d-\d\d\.json$/;
const RW = { mode: "readwrite" } as const;

/** A database of its own: a folder belongs to this browser, not to the lessons. */
class LocalDB extends Dexie {
  folders!: Table<FolderRecord, string>;
  constructor() {
    super("math-lessons-local");
    this.version(1).stores({ folders: "id" });
  }
}
const local = new LocalDB();

let status: AutoBackup = { state: "showDirectoryPicker" in window ? "loading" : "unsupported" };
const listeners = new Set<() => void>();
const setStatus = (next: AutoBackup) => {
  status = next;
  listeners.forEach((f) => f());
};
export const useAutoBackup = () =>
  useSyncExternalStore(
    (f) => {
      listeners.add(f);
      return () => void listeners.delete(f);
    },
    () => status,
  );

/** Changes whenever something that a backup holds changes. */
async function fingerprint(): Promise<string> {
  const [boards, students, snippets] = await Promise.all([db.boards.filter((b) => !b.deletedAt).toArray(), db.students.toArray(), db.snippets.toArray()]);
  const newest = (list: { updatedAt: number }[]) => `${list.length}/${Math.max(0, ...list.map((x) => x.updatedAt))}`;
  let hash = 0;
  for (const c of JSON.stringify(snippets)) hash = (hash * 31 + c.codePointAt(0)!) | 0;
  return [newest(boards), newest(students), hash].join(" ");
}

async function write(folder: Folder) {
  const file = await folder.getFileHandle(`גיבוי-אוטומטי-${fileDate()}.json`, { create: true });
  const stream = await file.createWritable(); // the old file is replaced only when the new one is complete
  try {
    await stream.write(await exportBackup());
    await stream.close();
  } catch (e) {
    await stream.abort().catch(() => {});
    throw e;
  }
  const ours: string[] = [];
  for await (const name of folder.keys()) if (FILE.test(name)) ours.push(name);
  for (const name of ours.sort().slice(0, -KEEP_DAYS)) await folder.removeEntry(name);
}

const reason = (e: unknown) => {
  const name = (e as Error)?.name;
  if (name === "NotFoundError") return "התיקייה לא נמצאה";
  if (name === "QuotaExceededError") return "אין מספיק מקום בדיסק";
  if (name === "NotAllowedError") return "הדפדפן לא מאפשר לכתוב לתיקייה";
  return (e as Error)?.message || "הכתיבה נכשלה";
};

let running: Promise<void> | null = null;

/** Writes the file if anything changed since the last one. `force` writes it anyway. Never throws: the result is in the status. */
export function runAutoBackup(force = false): Promise<void> {
  running ??= backupOnce(force).finally(() => {
    running = null;
  });
  return running;
}

async function backupOnce(force: boolean) {
  if (status.state === "unsupported") return;
  let record: FolderRecord | undefined;
  try {
    record = await local.folders.get("backup");
    if (!record) return setStatus({ state: "off" });
    const { folder, at } = record;
    const print = await fingerprint();
    const current = !force && print === record.saved;
    if ((await folder.queryPermission(RW)) !== "granted") {
      // nothing new to write, so there is no reason to ask
      return setStatus({ state: current ? "on" : "permission", folder: folder.name, at });
    }
    if (current) return setStatus({ state: "on", folder: folder.name, at });
    setStatus({ state: "saving", folder: folder.name, at });
    await write(folder);
    const now = Date.now();
    await local.folders.update("backup", { saved: print, at: now });
    markBackup(now);
    setStatus({ state: "on", folder: folder.name, at: now });
  } catch (e) {
    console.error(e);
    if (record) setStatus({ state: "error", folder: record.folder.name, at: record.at, message: reason(e) });
    else setStatus({ state: "off" });
  }
}

/** Asks for a folder and writes the first file. Must be called from a click. false = the teacher closed the window. */
export async function chooseFolder(): Promise<boolean> {
  try {
    const folder = await (window as PickerWindow).showDirectoryPicker!({ id: "math-lessons-backup", ...RW });
    await running;
    await local.folders.put({ id: "backup", folder });
  } catch (e) {
    if ((e as Error).name === "AbortError") return false;
    throw e;
  }
  await runAutoBackup(true);
  return true;
}

/** Asks the browser again for the folder that was already chosen. Must be called from a click. */
export async function allowFolder() {
  const record = await local.folders.get("backup");
  if (record && (await record.folder.requestPermission(RW)) === "granted") await runAutoBackup(true);
}

/** Stops the backups. The files in the folder stay. */
export async function forgetFolder() {
  await running;
  await local.folders.delete("backup");
  setStatus({ state: "off" });
}
