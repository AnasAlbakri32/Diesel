import { invoke } from '@tauri-apps/api/core';

const inTauri = '__TAURI_INTERNALS__' in window;
let mock;

/** استدعاء أوامر Rust عبر IPC الداخلي */
export async function call(cmd, args) {
  if (inTauri) return invoke(cmd, args);
  if (import.meta.env.DEV) {
    mock ??= (await import('./mock.js')).default;
    return mock(cmd, args);
  }
  throw new Error('يجب تشغيل البرنامج من ملفه التنفيذي');
}

export async function pickSave(name, ext) {
  if (!inTauri) return null;
  const { save } = await import('@tauri-apps/plugin-dialog');
  return save({ defaultPath: name, filters: [{ name: ext.toUpperCase(), extensions: [ext] }] });
}

export async function pickOpen(ext) {
  if (!inTauri) return null;
  const { open } = await import('@tauri-apps/plugin-dialog');
  return open({ multiple: false, filters: [{ name: ext.toUpperCase(), extensions: [ext] }] });
}
