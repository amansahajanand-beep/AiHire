import { useState } from 'react';
import { Upload, FileText, CheckCircle2, X } from 'lucide-react';
import { formatFileSize } from '../../utils/helpers';

const MAX_FILE_SIZE = 2 * 1024 * 1024;
const MAX_TOTAL_SIZE = 20 * 1024 * 1024;

const DEFAULT_EXTENSIONS = ['.pdf'];
const isPdf = (f) => f.name.toLowerCase().endsWith('.pdf') && (!f.type || f.type === 'application/pdf');
const isDoc = (f) => /\.(doc|docx)$/i.test(f.name);
const hashFile = async (file) => {
  if (!globalThis.crypto?.subtle) return null;
  const bytes = await file.arrayBuffer();
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
};

/**
 * Keeps real File objects so they can be uploaded to the FastAPI backend.
 * Accepts the plan's `allowedExtensions` (PDF by default): max `maxFiles` files, `maxFileSize` per file,
 * `maxTotalSize` overall.
 */
export default function FileUploadZone({
  files,
  onFilesChange,
  allowedExtensions = DEFAULT_EXTENSIONS,
  maxFiles = 10,
  maxFileSize = MAX_FILE_SIZE,
  maxTotalSize = MAX_TOTAL_SIZE,
  allowDocs = false, // plans with "PDF + Docs" resume format
  onLimitReached, // called when the user tries to add more files than the plan allows
  notice = '', // a message from the page (e.g. a duplicate resume), shown above the uploaded list so it is seen without scrolling
  blocked = false, // true when nothing may be added at all (e.g. the monthly allowance is used up): every attempt calls onLimitReached
}) {
  const [errors, setErrors] = useState([]);
  // Word files are accepted when the plan says so (`allowDocs`) or its `allowedExtensions` list them.
  const docsOk = allowDocs || allowedExtensions.some((e) => e === '.doc' || e === '.docx');

  const handleDrop = (e) => {
    e.preventDefault();
    addFiles(Array.from(e.dataTransfer.files));
  };

  const handleSelect = (e) => {
    addFiles(Array.from(e.target.files));
    e.target.value = '';
  };

  const addFiles = async (newFiles) => {
    if (blocked) {
      onLimitReached?.();
      return;
    }
    const accepted = [];
    const problems = [];
    let overCount = false;
    const limitMb = Number((maxFileSize / (1024 * 1024)).toFixed(1)); // 2 -> "2", so the message states the limit, not a rounded file size
    let totalSize = files.reduce((sum, f) => sum + f.size, 0);

    const hashedFiles = await Promise.all(newFiles.map(async (f) => ({
      file: f,
      hash: await hashFile(f),
    })));
    const selectedHashes = new Set(files.map((f) => f.hash).filter(Boolean));

    for (const { file: f, hash } of hashedFiles) {
      if (!isPdf(f) && !(docsOk && isDoc(f))) {
        problems.push(docsOk ? `"${f.name}" is not a PDF or Word file.` : `"${f.name}" is not a PDF. Only PDF files are allowed.`);
      } else if (f.size > maxFileSize) {
        problems.push(`"${f.name}" exceeds the ${limitMb} MB limit. Each resume must be ${limitMb} MB or smaller.`);
      } else if (hash && selectedHashes.has(hash)) {
        problems.push(`"${f.name}" was not added. This exact resume has already been selected.`);
      } else if (files.length + accepted.length >= maxFiles) {
        overCount = true;
        problems.push(`"${f.name}" was not added. You can upload a maximum of ${maxFiles} files.`);
      } else if (totalSize + f.size > maxTotalSize) {
        problems.push(`"${f.name}" was not added. Total size cannot exceed ${formatFileSize(maxTotalSize)}.`);
      } else {
        totalSize += f.size;
        accepted.push({
          id: `${f.name}-${f.size}-${f.lastModified}-${Math.random()}`,
          name: f.name,
          size: f.size,
          file: f,
          hash,
          status: 'ready',
        });
      }
      if (hash) selectedHashes.add(hash);
    }

    setErrors(problems);
    if (overCount) onLimitReached?.();
    if (accepted.length > 0) onFilesChange([...files, ...accepted]);
  };

  const removeFile = (id) => {
    onFilesChange(files.filter((f) => f.id !== id));
  };

  return (
    <div>
      <div
        // Anywhere in the box counts as a click: when nothing more can be added it opens the limit popup, otherwise it
        // opens the file picker (the label inside handles its own clicks).
        onClick={(e) => {
          if (e.target.closest('label, input')) return;
          if (blocked || files.length >= maxFiles) onLimitReached?.();
          else document.getElementById('file-upload')?.click();
        }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
        className="relative rounded-2xl border border-dashed border-indigo-200 bg-[radial-gradient(rgba(107,71,230,0.13)_1px,transparent_1px)] [background-size:14px_14px] bg-slate-50/40 px-6 py-16 text-center hover:border-indigo-400 hover:bg-indigo-50/30 focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-300 transition-colors cursor-pointer"
      >
        <input
          type="file"
          multiple
          accept={docsOk ? '.pdf,.doc,.docx,application/pdf' : '.pdf,application/pdf'}
          onChange={handleSelect}
          className="sr-only"
          id="file-upload"
          disabled={blocked || files.length >= maxFiles}
        />
        <label htmlFor="file-upload" onClick={() => (blocked || files.length >= maxFiles) && onLimitReached?.()} className="cursor-pointer block">
          <div className="w-12 h-12 mx-auto mb-4 rounded-2xl bg-white border border-slate-200 shadow-[0_4px_12px_-4px_rgba(18,18,28,0.12)] flex items-center justify-center">
            <Upload className="w-5 h-5 text-indigo-600" strokeWidth={1.8} />
          </div>
          <p className="text-ui font-semibold text-slate-900">Drop resumes here</p>
          <p className="text-meta text-slate-500 mt-1">
            or <span className="font-semibold text-indigo-600">click to browse</span> from your computer
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {[docsOk ? 'PDF + Docs' : 'PDF only', `Max ${maxFiles} files`, `${formatFileSize(maxFileSize)} per file`, `${formatFileSize(maxTotalSize).replace('.0 MB', ' MB')} total`].map((chip) => (
              <span key={chip} className="px-2.5 h-6 inline-flex items-center rounded-md border border-slate-200 bg-white text-meta font-mono text-slate-600">{chip}</span>
            ))}
          </div>
        </label>
      </div>

      {errors.length > 0 && (
        <div className="mt-3 text-ui text-red-600 bg-red-50 border border-red-100 rounded-lg px-4 py-3 space-y-1">
          {errors.map((msg) => (
            <p key={msg}>{msg}</p>
          ))}
        </div>
      )}

      {notice && (
        <div role="alert" data-upload-notice className="mt-3 text-ui text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-3">{notice}</div>
      )}

      {files.length > 0 && (
        <div className="mt-4 divide-y divide-slate-100 border border-slate-200/80 rounded-2xl overflow-hidden bg-white">
          {files.map((file) => (
            <div key={file.id} className="flex items-center justify-between px-4 py-3.5 hover:bg-slate-50">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 bg-red-50 rounded-lg flex items-center justify-center shrink-0">
                  <FileText className="w-4 h-4 text-red-500" />
                </div>
                <div className="min-w-0">
                  <p className="text-ui font-medium text-slate-800 truncate">{file.name}</p>
                  <p className="text-meta text-slate-500">{formatFileSize(file.size)}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                <button onClick={() => removeFile(file.id)} className="p-1 hover:bg-slate-100 rounded" title="Remove">
                  <X className="w-4 h-4 text-slate-400" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
