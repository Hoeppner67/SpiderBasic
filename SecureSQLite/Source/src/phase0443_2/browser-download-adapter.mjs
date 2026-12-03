export const SNAPSHOT_MIME_TYPE =
  'application/vnd.securitylibrary.sbsnapshot';
export const SNAPSHOT_MIME_FALLBACK = 'application/octet-stream';

export class BrowserDownloadAdapter {
  constructor({
    createObjectURL = globalThis.URL?.createObjectURL?.bind(globalThis.URL),
    revokeObjectURL = globalThis.URL?.revokeObjectURL?.bind(globalThis.URL),
    documentRef = globalThis.document,
    revokeDelayMs = 30000
  } = {}) {
    this.createObjectURL = createObjectURL;
    this.revokeObjectURL = revokeObjectURL;
    this.documentRef = documentRef;
    this.revokeDelayMs = revokeDelayMs;
  }

  prepare(snapshot, filename) {
    if (!(snapshot instanceof Uint8Array)) {
      const error = new TypeError('The prepared snapshot must be a Uint8Array.');
      error.code = 'ERR_EXPORT_FORMAT';
      throw error;
    }
    if (typeof Blob !== 'function') {
      const error = new Error('The browser Blob API is unavailable.');
      error.code = 'ERR_EXPORT_BLOB';
      throw error;
    }
    let blob;
    try {
      blob = new Blob([snapshot], { type: SNAPSHOT_MIME_TYPE });
    } catch (cause) {
      const error = new Error('Snapshot blob creation failed.', { cause });
      error.code = 'ERR_EXPORT_BLOB';
      throw error;
    }
    if (!this.createObjectURL || !this.revokeObjectURL || !this.documentRef) {
      const error = new Error('Browser download APIs are unavailable.');
      error.code = 'ERR_EXPORT_DOWNLOAD';
      throw error;
    }
    let url;
    try {
      url = this.createObjectURL(blob);
    } catch (cause) {
      const error = new Error('Snapshot object URL creation failed.', { cause });
      error.code = 'ERR_EXPORT_OBJECT_URL';
      throw error;
    }
    let released = false;
    let timer = null;
    const download = {
      filename,
      blob,
      url,
      size: snapshot.byteLength,
      mimeType: SNAPSHOT_MIME_TYPE,
      release: () => {
        if (released) return;
        released = true;
        if (timer) clearTimeout(timer);
        this.revokeObjectURL(url);
      }
    };
    return download;
  }

  trigger(download) {
    if (!download?.url || !download.filename || !this.documentRef?.createElement) {
      const error = new Error('No prepared snapshot download is available.');
      error.code = 'ERR_EXPORT_DOWNLOAD';
      throw error;
    }
    let anchor;
    try {
      anchor = this.documentRef.createElement('a');
      anchor.href = download.url;
      anchor.download = download.filename;
      anchor.rel = 'noopener';
      if (this.documentRef.body?.append) this.documentRef.body.append(anchor);
      if (typeof anchor.click === 'function') anchor.click();
      if (this.documentRef.body?.removeChild && anchor.parentNode) {
        this.documentRef.body.removeChild(anchor);
      } else if (typeof anchor.remove === 'function') {
        anchor.remove();
      }
    } catch (cause) {
      const error = new Error('Browser download could not be triggered.', { cause });
      error.code = 'ERR_EXPORT_DOWNLOAD';
      throw error;
    }
  }

  scheduleRelease(download) {
    if (!download?.release) return;
    download.timer = setTimeout(() => download.release(), this.revokeDelayMs);
  }
}
