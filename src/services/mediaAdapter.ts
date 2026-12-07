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
  saveText(content: string, filename: string, mimeType?: string): Promise<void>;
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
        input.removeEventListener('change', onChange);
        input.removeEventListener('cancel', onCancel);
      };
      const onChange = () => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(input.files?.[0] ?? null);
      };
      const onCancel = () => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(null);
      };
      input.addEventListener('change', onChange);
      input.addEventListener('cancel', onCancel);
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
        input.removeEventListener('change', onChange);
        input.removeEventListener('cancel', onCancel);
      };
      const onChange = () => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(input.files ? Array.from(input.files) : []);
      };
      const onCancel = () => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve([]);
      };
      input.addEventListener('change', onChange);
      input.addEventListener('cancel', onCancel);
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
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    }
    return true;
  }

  public async saveText(
    content: string,
    filename: string,
    mimeType = 'text/plain;charset=utf-8'
  ): Promise<void> {
    const blob = new Blob([content], { type: mimeType });
    await this.saveBlob(blob, filename);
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

interface TauriSaveFilter {
  name: string;
  extensions: string[];
}

interface TauriGlobalBridge {
  dialog?: {
    save?: (opts: { defaultPath?: string; filters?: TauriSaveFilter[] }) => Promise<string | null>;
  };
  fs?: {
    writeFile?: (path: string, data: Uint8Array) => Promise<void>;
  };
}

class TauriMediaAdapter extends BrowserMediaAdapter {
  public override async saveBlob(blob: Blob, filename: string): Promise<boolean> {
    const safeName = sanitizeExportFilename(filename, 'bitegrind-output');
    const win = window as Window & { __TAURI__?: TauriGlobalBridge };
    const tauriSave = win.__TAURI__?.dialog?.save;
    const tauriWriteFile = win.__TAURI__?.fs?.writeFile;

    if (typeof tauriSave !== 'function' || typeof tauriWriteFile !== 'function') {
      throw new Error('TAURI_SAVE_BRIDGE_UNAVAILABLE');
    }

    const extMatch = /\.([a-z0-9]+)$/i.exec(safeName);
    const ext = extMatch ? extMatch[1].toLowerCase() : null;
    const filters: TauriSaveFilter[] | undefined = ext
      ? [{ name: ext.toUpperCase(), extensions: [ext] }]
      : undefined;

    const chosenPath = await tauriSave({ defaultPath: safeName, filters });
    if (!chosenPath) {
      return false;
    }
    const bytes = new Uint8Array(await blob.arrayBuffer());
    await tauriWriteFile(chosenPath, bytes);
    return true;
  }
}

const browserAdapter = new BrowserMediaAdapter();
const tauriAdapter = new TauriMediaAdapter();

export function getMediaAdapter(): MediaServiceAdapter {
  return detectRuntimePlatform() === 'tauri' ? tauriAdapter : browserAdapter;
}
