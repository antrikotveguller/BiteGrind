import type { DialogFilter } from '@tauri-apps/plugin-dialog';
import { detectRuntimePlatform, isDesktopPlatform } from '../utils/platform';
import { sanitizeExportFilename } from '../utils/security';

/**
 * Clean local/desktop-ready file & persistence adapter.
 * Browser implementation is active by default; Tauri IPC bindings can be plugged
 * into a TauriMediaAdapter implementing MediaServiceAdapter without altering UI code.
 */
export interface MediaServiceAdapter {
  isDesktopRuntime(): boolean;
  pickFile(accept: string): Promise<File | null>;
  pickMultipleFiles(accept: string): Promise<File[]>;
  saveBlob(blob: Blob, filename: string): Promise<boolean>;
  saveText(content: string, filename: string, mimeType?: string): Promise<boolean>;
  copyToClipboard(text: string): Promise<boolean>;
}

class BrowserMediaAdapter implements MediaServiceAdapter {
  public isDesktopRuntime(): boolean {
    return isDesktopPlatform(detectRuntimePlatform());
  }

  public pickFile(accept: string): Promise<File | null> {
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = accept;

      let settled = false;
      const cleanup = () => {
        input.removeEventListener('change', handleChange);
        input.removeEventListener('cancel', handleCancel);
      };
      const settle = (file: File | null) => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(file);
      };
      const handleChange = () => {
        const file = input.files?.[0] ?? null;
        settle(file);
      };
      const handleCancel = () => {
        settle(null);
      };

      input.addEventListener('change', handleChange);
      input.addEventListener('cancel', handleCancel);
      input.click();
    });
  }

  public pickMultipleFiles(accept: string): Promise<File[]> {
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = accept;
      input.multiple = true;

      let settled = false;
      const cleanup = () => {
        input.removeEventListener('change', handleChange);
        input.removeEventListener('cancel', handleCancel);
      };
      const settle = (files: File[]) => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(files);
      };
      const handleChange = () => {
        const files = input.files ? Array.from(input.files) : [];
        settle(files);
      };
      const handleCancel = () => {
        settle([]);
      };

      input.addEventListener('change', handleChange);
      input.addEventListener('cancel', handleCancel);
      input.click();
    });
  }

  public async saveBlob(blob: Blob, filename: string): Promise<boolean> {
    const safeName = sanitizeExportFilename(filename, 'bitegrind-output');
    const url = URL.createObjectURL(blob);
    try {
      const a = document.createElement('a');
      a.href = url;
      a.download = safeName;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return true;
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    }
  }

  public async saveText(
    content: string,
    filename: string,
    mimeType = 'text/plain;charset=utf-8'
  ): Promise<boolean> {
    const blob = new Blob([content], { type: mimeType });
    return this.saveBlob(blob, filename);
  }

  public async copyToClipboard(text: string): Promise<boolean> {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }
}

class TauriMediaAdapter extends BrowserMediaAdapter {
  public override async saveBlob(blob: Blob, filename: string): Promise<boolean> {
    const safeName = sanitizeExportFilename(filename, 'bitegrind-output');
    const [{ save }, { writeFile }] = await Promise.all([
      import('@tauri-apps/plugin-dialog'),
      import('@tauri-apps/plugin-fs'),
    ]);

    const extMatch = /\.([a-z0-9]+)$/i.exec(safeName);
    const ext = extMatch ? extMatch[1].toLowerCase() : null;
    const filters: DialogFilter[] | undefined = ext
      ? [{ name: ext.toUpperCase(), extensions: [ext] }]
      : undefined;

    const chosenPath = await save({ defaultPath: safeName, filters });
    if (chosenPath === null || chosenPath.length === 0) {
      return false;
    }
    const bytes = new Uint8Array(await blob.arrayBuffer());
    await writeFile(chosenPath, bytes);
    return true;
  }
}

const browserAdapter = new BrowserMediaAdapter();
const tauriAdapter = new TauriMediaAdapter();

export function getMediaAdapter(): MediaServiceAdapter {
  return detectRuntimePlatform() === 'tauri' ? tauriAdapter : browserAdapter;
}
