// admin/js/utility/resource-upload.js
// Owns the file-upload lifecycle inside the resource sheet.
//
// States:  idle → selecting → requesting → uploading → done | error
// Public surface:
//   constructor({ onStateChange })
//   attach(containerEl)         // wire to DOM that forms.js built
//   selectFile(File)            // called by input change
//   getResult()                 // → { fileKey, fileName, fileSize, fileContentType } | null
//   reset()                     // clear state, back to idle
//   cancel()                    // abort in-flight XHR/request
//   destroy()                   // tear down listeners

import { api } from '/js/network/admin.js';

const ALLOWED_TYPES = [
  'application/pdf',
  'application/zip',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'image/png',
  'image/jpeg',
];

const MAX_BYTES = 25 * 1024 * 1024; // 25 MB — mirror your B2 bucket cap

export class ResourceUploader {
  constructor({ onStateChange = () => {} } = {}) {
    this.state = 'idle';
    this.file = null;
    this.result = null; // { fileKey, fileName, fileSize, fileContentType }
    this.error = null;
    this.progress = 0; // 0..1
    this.xhr = null;
    this.abortController = null;
    this.onStateChange = onStateChange;
    this.el = null; // { input, drop, fileCard, progressBar, ... } set in attach()
    this._wired = false;
    this._onInputChange = this._onInputChange.bind(this);
    this._onDragOver = (e) => { e.preventDefault(); this.el?.drop?.classList.add('dragging'); };
    this._onDragLeave = () => this.el?.drop?.classList.remove('dragging');
    this._onDrop = (e) => {
      e.preventDefault();
      this.el?.drop?.classList.remove('dragging');
      const f = e.dataTransfer?.files?.[0];
      if (f) this.selectFile(f);
    };
  }

  /* ---------- Lifecycle ---------- */
  attach(containerEl) {
    if (!containerEl || this._wired) return;
    const input = containerEl.querySelector('[data-upload-input]');
    const drop = containerEl.querySelector('[data-upload-drop]');
    if (!input || !drop) return;

    this.el = {
      root: containerEl,
      input,
      drop,
      trigger: containerEl.querySelector('[data-upload-trigger]'),
      fileCard: containerEl.querySelector('[data-upload-file]'),
      fileName: containerEl.querySelector('[data-upload-name]'),
      fileMeta: containerEl.querySelector('[data-upload-meta]'),
      progress: containerEl.querySelector('[data-upload-progress]'),
      progressBar: containerEl.querySelector('[data-upload-progress-bar]'),
      error: containerEl.querySelector('[data-upload-error]'),
      remove: containerEl.querySelector('[data-upload-remove]'),
    };

    this.el.trigger?.addEventListener('click', () => input.click());
    this.el.drop.addEventListener('click', (e) => {
      if (e.target.closest('[data-upload-remove]')) return;
      input.click();
    });
    this.el.remove?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.reset();
    });
    input.addEventListener('change', this._onInputChange);
    drop.addEventListener('dragover', this._onDragOver);
    drop.addEventListener('dragleave', this._onDragLeave);
    drop.addEventListener('drop', this._onDrop);

    this._wired = true;
    this._render();
  }

  destroy() {
    this.cancel();
    if (!this.el) return;
    this.el.input?.removeEventListener('change', this._onInputChange);
    this.el.drop?.removeEventListener('dragover', this._onDragOver);
    this.el.drop?.removeEventListener('dragleave', this._onDragLeave);
    this.el.drop?.removeEventListener('drop', this._onDrop);
    this.el = null;
    this._wired = false;
  }

  /* ---------- Public API ---------- */
  async selectFile(file) {
    this.reset({ silent: true });

    const validationError = this._validate(file);
    if (validationError) {
      this._setState('error', { error: validationError });
      return;
    }

    this.file = file;
    this._setState('requesting');
    this._renderFileCard();

    try {
      this.abortController = new AbortController();
      const { uploadUrl, key, contentType } = await api.resources.uploadUrl({
        filename: file.name,
        contentType: file.type,
      });

      this._setState('uploading');
      await this._put(uploadUrl, file, contentType);

      this.result = {
        fileKey: key,
        fileName: file.name,
        fileSize: file.size,
        fileContentType: file.type,
      };
      this._setState('done');
    } catch (err) {
      if (err?.name === 'AbortError' || this.state === 'idle') return;
      console.error('[uploader] upload failed', err);
      this._setState('error', { error: err.message || 'Upload failed' });
    } finally {
      this.xhr = null;
      this.abortController = null;
    }
  }

  getResult() {
    return this.state === 'done' ? this.result : null;
  }

  reset({ silent = false } = {}) {
    this.cancel();
    this.file = null;
    this.result = null;
    this.error = null;
    this.progress = 0;
    if (!silent) this._setState('idle');
    this._render();
  }

  cancel() {
    if (this.xhr) {
      try { this.xhr.abort(); } catch {}
      this.xhr = null;
    }
    if (this.abortController) {
      try { this.abortController.abort(); } catch {}
      this.abortController = null;
    }
  }

  /* ---------- Internals ---------- */
  _validate(file) {
    if (!file) return 'No file selected.';
    if (!ALLOWED_TYPES.includes(file.type)) {
      return `Unsupported file type: ${file.type || 'unknown'}.`;
    }
    if (file.size > MAX_BYTES) {
      return `File is too large (${formatBytes(file.size)}). Max ${formatBytes(MAX_BYTES)}.`;
    }
    return null;
  }

  _put(uploadUrl, file, contentType) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      this.xhr = xhr;
      xhr.open('PUT', uploadUrl, true);
      xhr.setRequestHeader('Content-Type', contentType);

      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          this.progress = e.loaded / e.total;
          this._renderProgress();
        }
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) resolve();
        else reject(new Error(`B2 rejected upload (HTTP ${xhr.status})`));
      };
      xhr.onerror = () => reject(new Error('Network error during upload'));
      xhr.onabort = () => {
        const err = new Error('aborted');
        err.name = 'AbortError';
        reject(err);
      };

      xhr.send(file);
    });
  }

  _onInputChange(e) {
    const f = e.target.files?.[0];
    if (f) this.selectFile(f);
    e.target.value = ''; // allow re-selecting the same file
  }

  _setState(state, patch = {}) {
    this.state = state;
    Object.assign(this, patch);
    this._render();
    this.onStateChange({ state: this.state, file: this.file, result: this.result, error: this.error, progress: this.progress });
  }

  _render() {
    if (!this.el) return;
    const { drop, fileCard, progress, error } = this.el;
    const showFile = this.file && this.state !== 'idle';
    drop.hidden = showFile;
    fileCard.hidden = !showFile;

    if (error) {
      this.el.error.hidden = false;
      this.el.error.textContent = error;
    } else {
      this.el.error.hidden = true;
      this.el.error.textContent = '';
    }

    if (progress) {
      const showProgress = this.state === 'uploading' || (this.state === 'done' && this.progress > 0 && this.progress < 1);
      progress.hidden = !showProgress;
      if (showProgress) this._renderProgress();
    }
  }

  _renderFileCard() {
    if (!this.el || !this.file) return;
    this.el.fileName.textContent = this.file.name;
    const label = stateLabel(this.state, this.progress);
    this.el.fileMeta.textContent = `${formatBytes(this.file.size)} · ${this.file.type || 'unknown'} · ${label}`;
  }

  _renderProgress() {
    if (!this.el?.progressBar) return;
    this.el.progressBar.style.width = `${Math.round(this.progress * 100)}%`;
  }
}

/* ---------- Helpers ---------- */
function formatBytes(n) {
  if (!Number.isFinite(n)) return '';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

function stateLabel(state, progress) {
  switch (state) {
    case 'requesting': return 'Preparing…';
    case 'uploading':  return `Uploading ${Math.round(progress * 100)}%`;
    case 'done':       return 'Uploaded ✓';
    case 'error':      return 'Failed';
    default:           return '';
  }
}